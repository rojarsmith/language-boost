"""Loopback-only conversation practice."""
import io
import json
import os
import sys
import threading
import urllib.request
import wave
from functools import lru_cache
from pathlib import Path
from typing import Literal

import numpy as np
import uvicorn
from fastapi import FastAPI, HTTPException, Request, Response, Body
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
CACHE = ROOT.parents[1] / ".tmp"
sys.path.extend(str(CACHE / name) for name in ("ja-deps", "jp-tts-engine"))
os.environ.update(HF_HUB_OFFLINE="1", USE_TF="0")
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
lock = threading.Lock()
host = "127.0.0.1:8766"


@app.middleware("http")
async def local(request: Request, call_next):
    headers = request.headers
    if headers.get("host") != host or headers.get("origin", "http://" + host) != "http://" + host:
        return Response(status_code=403)
    if request.method == "POST":
        if headers.get("x-kaiwa") != "1":
            return Response(status_code=403)
        if not headers.get("content-length", "").isdigit() or int(headers["content-length"]) > 3000000:
            return Response(status_code=413)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Frame-Options"] = "DENY"
    return response


class Speech(BaseModel):
    voice: Literal["jf_alpha", "jf_tebukuro", "jf_gongitsune", "jf_nezumi",
                   "af_heart", "af_bella", "bf_emma"]
    text: str = Field(min_length=1, max_length=400)


@lru_cache
def pipeline(code):
    import torch
    from kokoro import KPipeline
    torch.set_num_threads(4)
    return KPipeline(lang_code=code, device="cpu", repo_id="hexgrad/Kokoro-82M",
                     model=True if code == "j" else pipeline("j").model)


@app.post("/speak")
def speak(data: Speech):
    code = data.voice[0]
    voice = str(CACHE / "ja-voices" / (data.voice + ".pt")) if code == "j" else data.voice
    with lock:
        audio = [part.audio.numpy() for part in pipeline(code)(data.text, voice=voice)]
    if not audio:
        raise HTTPException(422, "無法朗讀這句話")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav:
        wav.setparams((1, 2, 24000, 0, "NONE", ""))
        wav.writeframes((np.clip(np.concatenate(audio), -1, 1) * 32767).astype("<i2").tobytes())
    return Response(buf.getvalue(), media_type="audio/wav")


@lru_cache
def whisper():
    from faster_whisper import WhisperModel
    return WhisperModel("turbo", device="cpu", compute_type="int8", cpu_threads=6, local_files_only=True)


@app.post("/listen/{lang}")
def listen(lang: Literal["ja", "en"], data: bytes = Body(media_type="application/octet-stream")):
    if not data or len(data) % 4:
        raise HTTPException(400)
    samples = np.frombuffer(data, dtype="<f4")
    if not np.isfinite(samples).all() or np.max(np.abs(samples)) < .003:
        raise HTTPException(422, "沒有聽見聲音，請檢查麥克風")
    with lock:
        segments, _ = whisper().transcribe(samples.copy(), language=lang, vad_filter=True,
                                            beam_size=1, temperature=0)
        text = (" " if lang == "en" else "").join(s.text.strip() for s in segments)
    if not text:
        raise HTTPException(422, "沒有辨識到語句，請再說一次")
    return {"text": text}


class Turn(BaseModel):
    lang: Literal["ja", "en"]
    role: Literal["teacher", "partner", "manager"]
    level: Literal["beginner", "intermediate", "advanced"]
    scene: str = Field(min_length=1, max_length=120)
    history: list[str] = Field(max_length=10)
    hint: bool = False


@app.post("/chat")
def chat(turn: Turn):
    if len(turn.history) % 2 != int(turn.hint) or any(not s.strip() or len(s) > 400 for s in turn.history):
        raise HTTPException(400, "對話格式錯誤")
    role = {
        "teacher": "a supportive female language teacher. Briefly model one correction when needed",
        "partner": "the adult learner's girlfriend. Be warm, casual and playful",
        "manager": "the learner's female manager. Be professional, ask for concrete details",
    }[turn.role]
    language = "standard Japanese" if turn.lang == "ja" else "English"
    prompt = f"You are {role}. Roleplay with a {turn.level} learner in {language}. "
    if turn.hint:
        prompt += f"Explain the last line in Traditional Chinese, then give one possible learner reply in {language}. Under 120 characters."
    else:
        prompt += f"Speak ONLY {language}. Start or continue the scene naturally. Give only your next spoken line, 1-2 short sentences including one question. No labels, narration, translation or markdown."
    lines = [{"speaker": "learner" if i % 2 else turn.role, "text": s}
             for i, s in enumerate(turn.history)]
    payload = dict(model="qwen/qwen3.5-9b", system_prompt=prompt, store=False, reasoning="off",
                   max_output_tokens=180, temperature=.6,
                   input=json.dumps(dict(scene=turn.scene, conversation=lines), ensure_ascii=False))
    req = urllib.request.Request("http://127.0.0.1:1234/api/v1/chat", json.dumps(payload).encode(),
                                 {"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=100) as response:
            items = json.load(response)["output"]
        reply = next(i["content"] for i in items if i["type"] == "message").strip()
        if not 0 < len(reply) <= 400:
            raise ValueError()
        return {"text": reply}
    except (OSError, ValueError, KeyError, StopIteration) as exc:
        raise HTTPException(502, "請確認 LM Studio 可載入 Qwen3.5-9B，然後再試一次") from exc


app.mount("/", StaticFiles(directory=ROOT / "public", html=True))
if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8766)
