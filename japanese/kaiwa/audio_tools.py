"""Local speech boundaries (Silero v6), pitch traces and hardware telemetry."""
import asyncio
import subprocess
from collections import deque

import numpy as np
from fastapi import WebSocketDisconnect, HTTPException


class Detector:
    def __init__(self, session):
        self.session = session
        self.h = np.zeros((1,1,128),np.float32)
        self.c = self.h.copy()
        self.tail = np.zeros(64,np.float32)

    def score(self, samples):
        data = np.concatenate((self.tail,samples))[None,:]
        out,self.h,self.c = self.session.run(None,dict(input=data,h=self.h,c=self.c))
        self.tail = samples[-64:]
        return float(out.item())


async def detect(ws, host):
    import mobile
    secure=ws.url.scheme=="wss"
    allowed=(mobile.origin_ok(ws) and mobile.permitted(ws) and ws.headers.get("origin")=="https://"+mobile.address
             if secure else ws.headers.get("host")==host and ws.headers.get("origin")=="http://"+host)
    if not allowed:
        await ws.close(code=1008)
        return
    from faster_whisper.vad import get_vad_model
    detector = Detector((await asyncio.to_thread(get_vad_model)).session)
    await ws.accept()
    pause={"quick":14,"normal":24,"relaxed":45}.get(ws.query_params.get("pause"),24)
    adaptive=ws.query_params.get("pause")=="adaptive"
    lang="en" if ws.query_params.get("lang")=="en" else "ja"
    partial=None
    def transcribe(raw):
        import runtime,time
        start=time.perf_counter()
        try:
            value=runtime.recognize(np.frombuffer(raw,dtype="<f4"),lang)
            return value,round((time.perf_counter()-start)*1000)
        except Exception:
            return "",0
    lead = deque(maxlen=11)
    speech = []
    loud = quiet = 0
    try:
        while True:
            packet = await ws.receive_bytes()
            if secure and not mobile.permitted(ws):
                await ws.close(code=1008)
                return
            if len(packet)!=2048:
                await ws.close(code=1003)
                return
            samples = np.frombuffer(packet,dtype="<f4")
            if not np.isfinite(samples).all():
                await ws.close(code=1003)
                return
            probability = detector.score(samples)
            if not speech:
                lead.append(packet)
                loud = loud+1 if probability>.53 else 0
                if loud>=2:
                    await ws.send_text("speech")
                    speech = list(lead)
                    lead.clear()
                continue
            speech.append(packet)
            quiet = quiet+1 if probability<.32 else 0
            if adaptive:
                if quiet==0:
                    partial=None
                if quiet==4 and len(speech)>=12:
                    partial=asyncio.create_task(asyncio.to_thread(transcribe,b"".join(speech)))
                text,ms=partial.result() if partial and partial.done() else ("",0)
                import re
                hesitating=bool(re.search(r"(えっと|えーと|あの|その|うーん|それで|けど|から|は|を|が|and|um|well)[、。,.… ]*$",text,re.I))
                pause=46 if hesitating else (11 if text else 20)
                if hesitating and quiet==20:
                    await ws.send_text("thinking")
                if quiet>=pause and text:
                    await ws.send_json(dict(final=text,pause=quiet*32,asr=ms))
                    speech=[]
                    quiet=loud=0
                    partial=None
                    continue
            if len(speech) % 96 == 0 and quiet < 5:
                await ws.send_text("preview")
                await ws.send_bytes(b"".join(speech))
            # 32 ms frames. Cut long turns at a short natural pause or at 30 seconds.
            if quiet>=pause or (len(speech)>830 and quiet>=12) or len(speech)>=937:
                await ws.send_bytes(b"".join(speech))
                speech = []
                partial=None
                quiet = loud = 0
    except WebSocketDisconnect:
        pass


def pitch(samples):
    """Estimate F0 from normalized autocorrelation at 16 kHz, 40 ms windows."""
    if len(samples)<640 or not np.isfinite(samples).all():
        raise HTTPException(422,"錄音太短")
    values = []
    for start in range(0,len(samples)-639,160):
        x = samples[start:start+640].astype(float)
        x -= x.mean()
        if np.mean(x*x)<.000015:
            values.append(None)
            continue
        corr = np.correlate(x,x,'full')[639:890]
        energy = np.r_[0,np.cumsum(x*x)]
        lag = np.arange(len(corr))
        corr /= np.sqrt(energy[640-lag]*(energy[-1]-energy[lag])+1e-16)
        peaks = np.flatnonzero((corr[1:-1]>corr[:-2]) & (corr[1:-1]>=corr[2:]))+1
        peaks = peaks[(peaks>=32)&(peaks<=246)]
        if not peaks.size or corr[peaks].max()<.58:
            values.append(None)
            continue
        i = peaks[corr[peaks]>=.94*corr[peaks].max()][0]
        values.append(round(16000/i,1))
    voiced = [v for v in values if v]
    if len(voiced)<4:
        raise HTTPException(422,"找不到穩定音高，請靠近麥克風再試")
    onset = next(i for i,v in enumerate(values) if v)
    end = len(values)-next(i for i,v in enumerate(reversed(values)) if v)
    gaps="".join("1" if v else "0" for v in values[onset:end]).split("1")
    return dict(offset=onset*.01, pauses=sum(len(g)>=22 for g in gaps),hz=values[onset:end], median=round(float(np.median(voiced)),1),
                seconds=round((end-onset)*.01+.03,2))


def telemetry():
    try:
        result = subprocess.check_output(["nvidia-smi",
            "--query-gpu=name,memory.total,memory.used,utilization.gpu",
            "--format=csv,noheader,nounits"],timeout=4,
            creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0)).decode()
        name,total,used,load = result.splitlines()[0].split(", ")
        return dict(name=name,total=int(total),used=int(used),load=int(load))
    except (OSError,ValueError,subprocess.SubprocessError,IndexError):
        return {"name":"無法讀取 GPU"}
