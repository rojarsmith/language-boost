"""Run one TTS at a time, with generated Japanese prompts only."""
import argparse
import json
import io
import time
import wave
from pathlib import Path
import numpy as np
import server
from audio_tools import telemetry

BASE=server.CACHE/"kaiwa45"
LINES=["今日はいい天気ですね。","駅までどうやって行きますか。","一緒にお茶を飲みませんか。","明日は何時に出発しますか。","もう一度お願いします。"]
REFERENCE="こんにちは。今日は駅の近くにある小さな喫茶店で、一緒に日本語の練習をしましょう。"


def run(key,n):
    BASE.mkdir(exist_ok=True,parents=True)
    report=dict(engine=key,hardware=telemetry(),rows=[])
    if key in ("vv_dml","vv_cuda"):
        server.ENGINE="http://127.0.0.1:"+("50145" if key=="vv_dml" else "50146")
    for i in range(n+1):
        text=LINES[(i-1)%len(LINES)] if i else REFERENCE
        t=time.perf_counter()
        if key in ("voicevox","vv_dml","vv_cuda"):
            data=server.voicevox.__wrapped__("teacher",text)
            device={"voicevox":"cpu","vv_dml":"directml","vv_cuda":"cuda"}[key]
        elif key=="kokoro_cuda":
            if not i:
                from kokoro import KPipeline
                pipeline=KPipeline(lang_code="j",device="cuda",repo_id="hexgrad/Kokoro-82M")
            device=str(next(pipeline.model.parameters()).device)
            samples=[part.audio.cpu().numpy() for part in pipeline(text,voice=str(server.CACHE/"ja-voices/jf_alpha.pt"))]
            data=server.wav_response(np.concatenate(samples),24000,device).body
        elif key in ("style","gpt"):
            import voices45
            if i==0:
                voices45.dependencies()
            data,device=voices45.render(key,text)
        else:
            response=server.speak(server.Speech(voice=key,text=text))
            data=response.body
            device=response.headers["x-device"]
        ms=round((time.perf_counter()-t)*1000)
        with wave.open(io.BytesIO(data)) as w:
            duration=w.getnframes()/w.getframerate()
            signal=np.frombuffer(w.readframes(w.getnframes()),"<i2").astype(float)
            if duration<.3 or np.abs(signal).max()<50:
                raise ValueError("empty audio")
        row=dict(text=text,ms=ms,seconds=round(duration,3),rtf=round(ms/1000/duration,3),
                 device=device,used=telemetry().get("used"))
        print(key,i,row,flush=True)
        if i==0:
            report["cold"]=row
        else:
            report["rows"].append(row)
        (BASE/f"{key}-{i}.wav").write_bytes(data)
        (BASE/f"{key}.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),"utf8")
    if key=="qwen":
        server.emotion._timer.cancel()
        server.emotion.release()


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("key",choices=["vv_dml","vv_cuda","kokoro_cuda","voicevox","jf_alpha","qwen","style","gpt"])
    parser.add_argument("--n",type=int,default=5)
    args=parser.parse_args()
    run(args.key,args.n)
