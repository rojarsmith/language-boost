"""Local inference lifecycle. Keep only one recognizer resident."""
from contextlib import contextmanager
import gc
import os
import json
import time
import threading
import urllib.request

from fastapi import HTTPException

model=None
device="idle"
fallback=""
timer=None
lock=threading.Lock()


queue=threading.Condition()
active=False
waiting=0


@contextmanager
def speech_slot(background):
    """Prioritize completed utterances between non-preemptible Whisper jobs."""
    global waiting,active
    with queue:
        if not background:
            waiting+=1
        try:
            queue.wait_for(lambda:not active and (not background or not waiting))
            active=True
        finally:
            if not background:
                waiting-=1
    try:
        yield
    finally:
        with queue:
            active=False
            queue.notify_all()


def release(expired=False):
    global model,device
    with lock:
        if expired and timer is not threading.current_thread():
            return
        model=None
        device="idle"
        gc.collect()


def recognize(samples,lang,warm=False,timed=False,preview=False):
    global model,device,timer,fallback
    with speech_slot(warm or timed or preview),lock:
        if timer:
            timer.cancel()
        try:
            if model is None:
                device="cpu"
                fallback=""
                if os.getenv("KAIWA_ASR","auto")!="cpu":
                    try:
                        import torch
                        if torch.cuda.is_available() and torch.cuda.mem_get_info()[0]>3*2**30:
                            device="cuda"
                        else:
                            fallback="CUDA 不可用或可用顯存不足 3 GiB"
                    except (ImportError,OSError,RuntimeError):
                        fallback="無法初始化 CUDA"
            from faster_whisper import WhisperModel
            for attempt in range(2):
                try:
                    if model is None:
                        model=WhisperModel("turbo",device=device,compute_type="int8_float16" if device=="cuda" else "int8",
                                           cpu_threads=6,local_files_only=True)
                    chunks,_=model.transcribe(samples.copy(),language=lang,vad_filter=not warm,beam_size=1,temperature=0,word_timestamps=timed)
                    if timed:
                        from studio import split_words
                        return split_words(chunks)
                    return (" " if lang=="en" else "").join(s.text.strip() for s in chunks)
                except (RuntimeError,OSError,ValueError) as exc:
                    if device=="cpu":
                        raise HTTPException(503,"Whisper 無法運作，請檢查本機模型") from exc
                    model=None
                    device="cpu"
                    fallback="GPU 推論失敗，已切換 CPU"
        finally:
            timer=threading.Timer(300,release,args=(True,))
            timer.daemon=True
            timer.start()


def capabilities():
    try:
        with urllib.request.urlopen("http://127.0.0.1:1234/api/v1/models",timeout=4) as res:
            return {i["id"]:m.get("capabilities",{}) for m in json.load(res)["models"]
                    if m["type"]=="llm" for i in m["loaded_instances"]}
    except (OSError,ValueError,KeyError):
        return {}


def loaded():
    return list(capabilities())


def benchmark(name):
    available=capabilities()
    if name not in available:
        raise HTTPException(400,"請先在 LM Studio 載入選定的模型")
    payload=dict(model=name,input="納期を一日延ばしたいと、取引先に日本語の一文で丁寧に伝えてください。",
                 temperature=0,max_output_tokens=160,store=False)
    if "off" in (available[name].get("reasoning") or {}).get("allowed_options",[]):
        payload["reasoning"]="off"
    req=urllib.request.Request("http://127.0.0.1:1234/api/v1/chat",json.dumps(payload).encode(),
                               {"Content-Type":"application/json"})
    start=time.perf_counter()
    try:
        with urllib.request.urlopen(req,timeout=90) as res:
            response=json.load(res)
            items=response["output"]
            answer=next((x["content"] for x in items if x["type"]=="message"),"")
            if not answer.strip():
                raise ValueError("no message")
        return dict(model=name,ms=round(1000*(time.perf_counter()-start)),answer=answer,limited=response.get("stats",{}).get("total_output_tokens",0)>=160)
    except (OSError,ValueError,KeyError,IndexError) as exc:
        raise HTTPException(502,"模型測試失敗") from exc
