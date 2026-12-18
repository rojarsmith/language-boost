"""Sequential, real-time GPU benchmark. Uses only generated speech, no user records."""
import argparse
import hashlib
import io
import json
import re
import time
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from scipy.signal import resample_poly

import engines
import runtime
import sys

server=sys.modules["__main__"]
if not hasattr(server,"voicevox"):
    import server
from audio_tools import telemetry

PROMPT="日本語会話の練習です。学習者の最後の発言に自然に応じ、具体的な質問を一つ返してください。日本語だけで二文以内。"
LINES=["週末に京都へ行きたいです。","新幹線の切符を買いたいです。","金曜日に設計を確認します。",
       "明日の会議は何時ですか。","すみません、もう一度お願いします。","新しい機能を紹介します。",
       "このホテルに二泊します。","駅までどうやって行きますか。","昨日は友達と映画を見ました。","納期を一日延ばしたいです。"]


def fixture(text):
    with wave.open(io.BytesIO(server.voicevox("teacher",text))) as wav:
        pcm=np.frombuffer(wav.readframes(wav.getnframes()),"<i2").astype(float)/32768
        return resample_poly(pcm,16000,wav.getframerate()).astype("float32")


def synth(text):
    server.voicevox.__wrapped__("teacher",text)
    return time.perf_counter()


def measure(key,name,pcm,history,ctx=4096,gpu=100):
    clock=time.perf_counter
    start=clock()
    transcript=runtime.recognize(pcm,"ja")
    if not transcript:
        raise ValueError("empty ASR")
    text=json.dumps(dict(previous=history,learner=transcript),ensure_ascii=False)
    answer=""
    stats={}
    first=voice=None
    with ThreadPoolExecutor(1) as pool:
        sent=clock()
        for token in engines.stream(key,name,PROMPT,text,96,0,ctx,gpu,stats):
            if not token.strip() and not answer:
                continue
            first=first or clock()
            answer+=token
            if not voice:
                part=re.match(r"(.+?[。？！!?\n]|.{2,}?[、，])",answer)
                if part:
                    voice=pool.submit(synth,part[0])
        done=clock()
        if not first or not stats.get("tokens") or not re.search("[ぁ-んァ-ン一-龥]",answer):
            raise ValueError("empty or non-Japanese output")
        ready=(voice or pool.submit(synth,answer)).result()
        if not re.search("[。？！!?、，]",answer):
            raise ValueError("incomplete utterance")
    usage=telemetry()
    return dict(asr_ms=round(1000*(sent-start)),ttft_ms=round(1000*(first-sent)),
                tokens=stats["tokens"],tokens_s=round((stats["tokens"]-1)/max(.0001,done-first),2),
                voice_ms=round(1000*(ready-start)),total_ms=round(1000*(ready-start)+448),
                vram_mib=usage.get("used"),asr_device=runtime.device,input=transcript,reply=answer)


def summarize(rows):
    if not rows:
        return {}
    return {k:[round(float(p),2) for p in np.percentile([r[k] for r in rows],[50,95,99])]
            for k in ("asr_ms","ttft_ms","tokens_s","voice_ms","total_ms","vram_mib") if all(r.get(k)!=None for r in rows)}


def compare(seconds,keys):
    engines.ROOT.mkdir(exist_ok=True)
    target=engines.ROOT/("kaiwa44-bench-"+time.strftime("%Y%m%d-%H%M%S")+".json")
    print(target,flush=True)
    with engines.GGUF.open("rb") as f:
        checksum=hashlib.file_digest(f,"sha256").hexdigest()
    report=dict(sha256=checksum,hardware=telemetry(),seconds=seconds,context=4096,engines={})
    if "ollama" in keys:
        meta=engines.http("ollama","/api/show",dict(model=engines.DEFAULT["ollama"]))
        if checksum not in meta["modelfile"]:
            raise ValueError("Ollama model digest does not match KAIWA_GGUF")
    fixtures=[fixture(t) for t in LINES]
    runtime.recognize(fixtures[0],"ja")
    if runtime.device!="cuda":
        raise RuntimeError("CUDA ASR unavailable")
    for key in keys:
        name=engines.DEFAULT[key]
        entry=report["engines"][key]=dict(owner=engines.owner() if key=="lm" else key,rows=[],errors=[],before=telemetry())
        print("Loading",key,entry["before"],flush=True)
        start=time.perf_counter()
        engines.load(key,name)
        try:
            entry["load_ms"]=round(1000*(time.perf_counter()-start))
            entry["loaded"]=telemetry()
            entry["cold"]=measure(key,name,fixtures[0],[])
            print(key,entry["load_ms"],entry["loaded"],entry["cold"],flush=True)
            start=time.perf_counter()
            n=0
            while n<10 or time.perf_counter()-start<seconds:
                i=n%len(fixtures)
                try:
                    history=[LINES[j%len(fixtures)] for j in range(max(0,n-4),n)]
                    row=measure(key,name,fixtures[i],history)
                    row["turn"]=n
                    entry["rows"].append(row)
                except Exception as exc:
                    entry["errors"].append([n,str(exc)])
                    if key=="cpp" and engines.native:
                        entry["exit_code"]=engines.native.poll()

                n+=1
                entry["elapsed"]=round(time.perf_counter()-start,2)
                entry["summary"]=summarize(entry["rows"])
                temp=target.with_suffix(".part")
                temp.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
                temp.replace(target)
                if len(entry["errors"])>=4:
                    raise RuntimeError(f"{key} stopped after four failed turns")
                if n%10==0:
                    print(key,n,entry["elapsed"],entry["summary"],flush=True)
                if seconds:
                    time.sleep(max(0,min(seconds,n*15)-(time.perf_counter()-start)))
            entry["duration"]=round(time.perf_counter()-start,2)
            target.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
        finally:
            if key!="cpp" or engines.native:
                engines.unload(key,name)
            time.sleep(4)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--seconds",type=int,default=0)
    parser.add_argument("keys",nargs="*",default=list(engines.URL))
    args=parser.parse_args()
    if args.seconds<0 or not set(args.keys)<=engines.URL.keys():
        parser.error("Specify nonnegative seconds and lm, cpp or ollama")
    compare(args.seconds,args.keys)
