"""Loopback-only conversation practice."""
import io
import json
import os
import sys
import threading
import subprocess
import urllib.request
import urllib.parse
from practice import router, ROLES
import wave
import learning
import audio_tools
import emotion
import voices45
import accents
import coach
import runtime
import prosody
from fastapi import WebSocket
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
import studio
import providers
import mobile
mobile.application=app
app.include_router(providers.router)
app.include_router(mobile.router)
import growth
app.include_router(growth.router)
app.include_router(studio.router)
app.include_router(router)
app.include_router(coach.router)
app.include_router(learning.router)
lock = threading.Lock()
CPU_ENGINE="http://127.0.0.1:50021"
CUDA_ENGINE="http://127.0.0.1:50146"
ENGINE=CPU_ENGINE


def prepare_tts():
    """Prefer the local NVIDIA binary when installed, retaining the original CPU listener."""
    global ENGINE
    import time
    exe=voices45.BASE/"vv/windows-nvidia/run.exe"
    if os.getenv("KAIWA_VV","auto")=="cpu" or not exe.is_file():
        return
    def ready():
        try:
            with urllib.request.urlopen(CUDA_ENGINE+"/supported_devices",timeout=1) as r:
                return json.load(r).get("cuda")
        except (OSError,ValueError):
            return False
    if not ready():
        mem=audio_tools.telemetry()
        if mem.get("total",0)-mem.get("used",0)<1100:
            return
        with (voices45.BASE/"cuda.log").open("ab") as log:
            proc=subprocess.Popen([str(exe),"--host","127.0.0.1","--port","50146","--use_gpu",
                "--disable_mutable_api"],cwd=exe.parent,stdout=log,stderr=log,
                creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        for _ in range(30):
            if proc.poll() is not None:
                return
            if ready():
                break
            time.sleep(.3)
    if ready():
        ENGINE=CUDA_ENGINE


@lru_cache
def speakers():
    with urllib.request.urlopen(ENGINE + "/speakers", timeout=3) as res:
        return {style["id"]: person["name"] for person in json.load(res) for style in person["styles"]}


@app.get("/roles")
def roles():
    try:
        names = speakers()
    except (OSError, ValueError):
        names = {}
    return {key: dict(name=r[0], scenes=r[1], speaker=names.get(r[4])) for key, r in ROLES.items()}


@lru_cache(maxsize=96)
def voice_query(role, text):
    _, _, _, _, style, speed, intonation = ROLES[role]
    query = urllib.parse.urlencode(dict(text=text, speaker=style))
    try:
        with urllib.request.urlopen(ENGINE+"/audio_query?"+query,data=b"",timeout=15) as res:
            params=json.load(res)
    except OSError:
        if ENGINE!=CUDA_ENGINE:
            raise
        with urllib.request.urlopen(CPU_ENGINE+"/audio_query?"+query,data=b"",timeout=15) as res:
            params=json.load(res)
    params.update(speedScale=speed, intonationScale=intonation)
    return params


@lru_cache(maxsize=128)
def voicevox(role,text):
    style=ROLES[role][4]
    params=voice_query(role,text)
    req = urllib.request.Request(f"{ENGINE}/synthesis?speaker={style}", json.dumps(params).encode(),
                                 {"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=45) as res:
            return res.read()
    except OSError:
        if ENGINE!=CUDA_ENGINE:
            raise
        req.full_url=req.full_url.replace(CUDA_ENGINE,CPU_ENGINE)
        with urllib.request.urlopen(req,timeout=45) as res:
            return res.read()

host = "127.0.0.1:" + os.getenv("KAIWA_PORT", "8766")


@app.middleware("http")
async def local(request: Request, call_next):
    headers = request.headers
    if request.url.scheme=="https":
        denied=mobile.gate(request)
        if denied is not None:
            return denied
    elif headers.get("host") != host or headers.get("origin", "http://" + host) != "http://" + host:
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
    role: str = "teacher"
    pitch:int=Field(default=0,ge=-4,le=4)
    accent: str = ""
    strength: Literal["light","strong"] = "strong"
    mood: Literal["warm","firm","happy","concern"] = "warm"
    voice: Literal["style","gpt","qwen","voicevox", "jf_alpha", "jf_tebukuro", "jf_gongitsune", "jf_nezumi",
                   "af_heart", "af_bella", "bf_emma"]
    text: str = Field(min_length=1, max_length=400)


@lru_cache
def pipeline(code):
    import torch
    from kokoro import KPipeline
    torch.set_num_threads(4)
    return KPipeline(lang_code=code, device=os.getenv("KAIWA_KOKORO","cpu"), repo_id="hexgrad/Kokoro-82M",
                     model=True if code == "j" else pipeline("j").model)


@app.get("/accents")
def accent_list():
    return dict(options={k:v[0] for k,v in accents.PROFILES.items()},samples=accents.SAMPLES)


@app.post("/speak")
def speak(data: Speech):
    response=render45(data)
    if not data.pitch:
        return response
    with wave.open(io.BytesIO(response.body)) as w:
        rate=w.getframerate()
    ratio=2**(data.pitch/12)
    try:
        pcm=subprocess.run(["ffmpeg","-loglevel","error","-i","pipe:0","-af",
            f"asetrate={round(rate*ratio)},aresample={rate},atempo={1/ratio}",
            "-ac","1","-f","s16le","pipe:1"],input=response.body,capture_output=True,timeout=15,
            creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),check=True).stdout
    except (OSError,subprocess.SubprocessError) as exc:
        raise HTTPException(503,"音高調整需要 FFmpeg") from exc
    result=wav_response(np.frombuffer(pcm,"<i2").astype(float)/32768,rate,response.headers.get("x-device","cpu"))
    if "x-mouth" in response.headers:
        result.headers["X-Mouth"]=response.headers["x-mouth"]
    return result


def render45(data: Speech):
    if data.role not in ROLES:
        raise HTTPException(400)
    if data.accent:
        if data.accent not in accents.PROFILES or len(data.text)>120:
            raise HTTPException(422,"請選擇支援的口音與 120 字以內的日語句子")
        try:
            return Response(accents.sample(data.accent,data.text,data.strength),media_type="audio/wav")
        except (OSError,RuntimeError,ValueError,ImportError) as exc:
            raise HTTPException(503,"口音合成失敗，請確認 Qwen3-TTS 或改選標準日語") from exc
    if data.voice in ("style","gpt"):
        try:
            data45,device=voices45.synth(data.voice,data.text)
            return Response(data45,media_type="audio/wav",headers={"X-Device":device})
        except (OSError,RuntimeError,ValueError) as exc:
            raise HTTPException(503,"請檢查本機 VITS 模型或改選角色原聲") from exc
    if data.voice == "qwen":
        role = ROLES[data.role]
        try:
            audio,rate,device = emotion.design(data.text,role[3],data.mood,role[4])
        except (OSError,RuntimeError,ImportError,ValueError) as exc:
            raise HTTPException(503,"情感模型無法載入，請改選角色原聲或檢查顯存") from exc
        return wav_response(audio,rate,device)
    if data.voice == "voicevox":
        if data.role not in ROLES:
            raise HTTPException(400)
        try:
            audio=voicevox(data.role,data.text)
            timeline=studio.timing(voice_query(data.role,data.text))
            return Response(audio,media_type="audio/wav",headers={"X-Mouth":json.dumps(timeline,separators=(",",":"))})
        except (OSError, ValueError) as exc:
            raise HTTPException(502, "VOICEVOX 未就緒，請改選 Kokoro 或重新啟動引擎") from exc
    code = data.voice[0]
    voice = str(CACHE / "ja-voices" / (data.voice + ".pt")) if code == "j" else data.voice
    with lock:
        pipe=pipeline(code)
        audio = [part.audio.cpu().numpy() for part in pipe(data.text, voice=voice)]
    if not audio:
        raise HTTPException(422, "無法朗讀這句話")
    return wav_response(np.concatenate(audio),24000,str(next(pipe.model.parameters()).device))


def wav_response(audio,rate,device):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav:
        wav.setparams((1, 2, rate, 0, "NONE", ""))
        wav.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
    return Response(buf.getvalue(), media_type="audio/wav",headers={"X-Device":device})


@app.post("/prosody")
def analyze(request: Request, data: bytes=Body(media_type="application/octet-stream")):
    text=urllib.parse.unquote(request.headers.get("X-Phrase",""))
    if len(data)%4 or not 0<len(text)<=100:
        raise HTTPException(422)
    from scipy.signal import resample_poly
    try:
        with wave.open(io.BytesIO(voicevox("teacher",text))) as wav:
            samples=np.frombuffer(wav.readframes(wav.getnframes()),dtype="<i2").astype(float)/32768
            ref=resample_poly(samples,16000,wav.getframerate())
        return prosody.analyze(ref,np.frombuffer(data,dtype="<f4"),voice_query("teacher",text))
    except (OSError,ValueError) as exc:
        raise HTTPException(502,"無法取得示範音訊") from exc


@app.get("/engines/tts45")
def tts_report():
    src=ROOT/"benchmarks/tts45.json"
    if not src.exists():
        return []
    data=json.loads(src.read_text("utf8"))
    return sorted([dict(key=k,cold=v["cold"]["ms"],median=v["median_ms"],tail=v["p95_ms"],
                        rtf=v["median_rtf"],matches=v["matches"],count=len(v["rows"]))
                   for k,v in data.items()],key=lambda r:r["median"])


@app.get("/runtime")
def performance():
    return dict(voiceEngine="NVIDIA" if ENGINE==CUDA_ENGINE else "CPU",device=runtime.device,fallback=runtime.fallback,models=runtime.loaded(),
                voice=voicevox.cache_info()._asdict(),emotion=emotion._model is not None)


@app.post("/release")
def release():
    voices45.release()
    runtime.release()
    if emotion._model is not None:
        emotion.release()
    voicevox.cache_clear()
    voice_query.cache_clear()
    return performance()


@app.post("/benchmark")
def benchmark(name: str):
    return runtime.benchmark(name)


@app.post("/listen/{lang}")
def listen(lang: Literal["ja", "en"], preview: bool=False, data: bytes = Body(media_type="application/octet-stream")):
    if not data or len(data) % 4:
        raise HTTPException(400)
    samples = np.frombuffer(data, dtype="<f4")
    if not np.isfinite(samples).all() or np.max(np.abs(samples)) < .003:
        raise HTTPException(422, "沒有聽見聲音，請檢查麥克風")
    text=runtime.recognize(samples,lang,preview=preview)
    if not text:
        raise HTTPException(422, "沒有辨識到語句，請再說一次")
    return {"text": text}


_warming = threading.Lock()
_ready = False


def warm_audio():
    global _ready
    if not _warming.acquire(blocking=False):
        return
    try:
        if not _ready:
            with lock:
                from faster_whisper.vad import get_vad_model
                get_vad_model()
                runtime.recognize(np.zeros(8000,np.float32),"ja",warm=True)
                _ready = True
    finally:
        _warming.release()


@app.post("/warm")
def warm():
    global _ready
    if runtime.device=="idle":
        _ready=False
    if not _ready and not _warming.locked():
        threading.Thread(target=warm_audio,daemon=True).start()
    return {"ready":_ready}


@app.post("/prime/{key}/{index}")
def prime(key: str,index: int):
    if key not in ROLES or index not in range(6):
        raise HTTPException(404)
    # A browser issues these one at a time only while idle.
    try:
        voicevox(key,(ROLES[key][2],"はい、","なるほど、","そうですね、","うん。","ごめんなさい、もう一度お願いします。")[index])
        return {"ready":True}
    except (OSError,ValueError):
        return {"ready":False}


@app.post("/prepare-voice/{key}")
def prepare_voice(key: str):
    if key not in ROLES:
        raise HTTPException(400)
    style = ROLES[key][4]
    try:
        with urllib.request.urlopen(
                f"{ENGINE}/initialize_speaker?speaker={style}&skip_reinit=true", data=b"",timeout=15):
            return {"ready":True}
    except OSError:
        return {"ready":False}


@app.websocket("/vad")
async def vad(ws: WebSocket):
    await audio_tools.detect(ws,host)


@app.post("/pitch")
def pitch(data: bytes = Body(media_type="application/octet-stream")):
    if len(data)%4:
        raise HTTPException(400)
    return audio_tools.pitch(np.frombuffer(data,dtype="<f4"))


@app.get("/health44")
def health44():
    return dict(owner=providers.engines.owner(),primary=providers.config.primary,**providers.status)


@app.get("/gpu")
def gpu():
    return audio_tools.telemetry()


app.mount("/", StaticFiles(directory=ROOT / "public", html=True))
if __name__ == "__main__":
    import sys
    if "--prepare" in sys.argv:
        providers.prepare()
    if "--prepare" in sys.argv or os.getenv("KAIWA_VV")=="cuda":
        prepare_tts()
    uvicorn.run(app, proxy_headers=False, host="127.0.0.1", port=int(host.split(":")[1]))
