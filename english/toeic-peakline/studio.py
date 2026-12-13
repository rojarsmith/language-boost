"""Local-only Peakline speech service. Run with the Kokoro environment."""
import io
import json
import os
import threading
import urllib.request
import wave
from functools import lru_cache
from pathlib import Path
from typing import Literal

import numpy as np
import uvicorn
from fastapi import Body, FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

os.environ.update(HF_HUB_OFFLINE="1", USE_TF="0")
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
host = "127.0.0.1:8765"
speech_lock = threading.Lock()


@app.middleware("http")
async def local_only(request: Request, call_next):
    if request.headers.get("host") != host or request.headers.get("origin", "http://" + host) != "http://" + host:
        return Response(status_code=403)
    if request.method == "POST" and request.headers.get("x-peakline") != "studio":
        return Response(status_code=403)
    if int(request.headers.get("content-length", 0)) > 3_000_000:
        return Response(status_code=413)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Frame-Options"] = "DENY"
    return response


roles = {
    "Emily": "You are Emily, a friendly American English teacher. Model one corrected phrase if needed, briefly explain it in simple English and invite the learner to try it in context.",
    "Jessica": "You are Jessica, the adult learner's caring American girlfriend. Use casual contractions, everyday expressions and warmth. Stay in the scene without teaching.",
    "Victoria": "You are Victoria, the learner's British manager. Be direct but constructive. Ask for specifics about decisions, owners or deadlines. Stay in the meeting."
}


class Turn(BaseModel):
    role: Literal["Emily", "Jessica", "Victoria"]
    history: list[str] = Field(min_length=2, max_length=10)


@app.post("/studio/chat")
def chat(turn: Turn):
    if len(turn.history) % 2 or any(not line.strip() or len(line) > 600 for line in turn.history):
        raise HTTPException(400)
    lines = [{"speaker": "Learner" if i % 2 else turn.role, "text": line}
             for i, line in enumerate(turn.history)]
    payload = dict(model="qwen/qwen3.5-9b", reasoning="off", store=False,
                   max_output_tokens=150, temperature=0.55,
                   system_prompt=roles[turn.role] + " Continue the supplied conversation. Reply ONLY with your next spoken line in English, under 40 words at B1 level. Ask one follow-up question. No labels, markdown or stage directions.",
                   input=json.dumps(lines, ensure_ascii=False))
    request = urllib.request.Request("http://127.0.0.1:1234/api/v1/chat",
                                     json.dumps(payload).encode(), {"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=80) as response:
            output = json.load(response)["output"]
        reply = next(item["content"] for item in output if item["type"] == "message").strip()
        if not reply or len(reply) > 600:
            raise ValueError()
        return {"text": reply}
    except (OSError, ValueError, KeyError, StopIteration) as error:
        raise HTTPException(502, "請確認 LM Studio 已啟動並可載入 Qwen3.5-9B，再送出一次。") from error


@lru_cache
def recognizer():
    import torch
    os.environ["PATH"] = str(Path(torch.__file__).parent / "lib") + os.pathsep + os.environ["PATH"]
    from faster_whisper import WhisperModel
    return WhisperModel("turbo", device="cuda", compute_type="float16", local_files_only=True)


@app.post("/studio/listen")
def listen(data: bytes = Body(media_type="application/octet-stream")):
    if not data or len(data) % 4:
        raise HTTPException(400)
    samples = np.frombuffer(data, dtype="<f4")
    if not np.isfinite(samples).all() or np.max(np.abs(samples)) < 0.003:
        raise HTTPException(422, "沒有聽到聲音，請確認麥克風後再試。")
    with speech_lock:
        segments, _ = recognizer().transcribe(samples.copy(), language="en", beam_size=1,
                                              vad_filter=True, temperature=0)
        text = " ".join(segment.text.strip() for segment in segments).strip()
    if not text:
        raise HTTPException(422, "沒有辨識到英文，請再說一次。")
    return {"text": text}


@lru_cache
def pipeline(lang):
    import torch
    from kokoro import KPipeline
    torch.set_num_threads(4)
    return KPipeline(lang_code=lang, device="cpu", repo_id="hexgrad/Kokoro-82M",
                     model=True if lang == "a" else pipeline("a").model)


class Speech(BaseModel):
    voice: Literal["af_heart", "af_bella", "bf_emma"]
    text: str = Field(min_length=1, max_length=600)


@app.post("/studio/speak")
def speak(speech: Speech):
    with speech_lock:
        chunks = [result.audio.numpy() for result in pipeline(speech.voice[0])(speech.text, voice=speech.voice)]
    if not chunks:
        raise HTTPException(422, "無法朗讀此段文字。")
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav:
        wav.setparams((1, 2, 24000, 0, "NONE", ""))
        wav.writeframes((np.clip(np.concatenate(chunks), -1, 1) * 32767).astype("<i2").tobytes())
    return Response(buffer.getvalue(), media_type="audio/wav")


app.mount("/", StaticFiles(directory=Path(__file__).parent / "dist", html=True))
if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8765)
