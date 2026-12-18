"""Optional isolated Japanese synthesizers, loaded only on demand."""
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import threading
import wave
import numpy as np

BASE=Path(__file__).resolve().parents[2]/".tmp/kaiwa45"
REFERENCE="こんにちは。今日は駅の近くにある小さな喫茶店で、一緒に日本語の練習をしましょう。"


def style(device):
    from style_bert_vits2.constants import Languages
    from style_bert_vits2.nlp import bert_models
    from style_bert_vits2.tts_model import TTSModel
    bert_models.load_model(Languages.JP,str(BASE/"bert"))
    bert_models.load_tokenizer(Languages.JP,str(BASE/"bert"))
    root=BASE/"sb/jvnv-F1-jp"
    model=TTSModel(next(root.glob("*.safetensors")),root/"config.json",root/"style_vectors.npy",device)
    return lambda text:model.infer(text=text,language=Languages.JP)


def gpt(device):
    import torch
    from module.models import SynthesizerTrn
    from AR.models.t2s_model import Text2SemanticDecoder
    from text import cleaned_text_to_sequence
    from text.japanese import text_normalize,g2p
    from transformers import HubertModel
    from scipy.signal import resample_poly
    def ids(t):
        from text.symbols2 import symbols
        return cleaned_text_to_sequence([p if p in symbols else "UNK" for p in g2p(text_normalize(t))],"v2")
    root=BASE/"gpt/gsv-v2final-pretrained"
    d=torch.load(next(root.glob("*.ckpt")),map_location="cpu",weights_only=True)
    ar=Text2SemanticDecoder(d["config"])
    ar.load_state_dict({k[6:]:v for k,v in d["weight"].items() if k.startswith("model.")},strict=False)
    ar.to(device).eval()
    d=torch.load(root/"s2G2333k.pth",map_location="cpu",weights_only=True)
    cfg=d["config"]
    data=cfg["data"]
    hop=data["hop_length"]
    n=data["filter_length"]
    rate=data["sampling_rate"]
    cfg["model"].update(version="v2",semantic_frame_rate="25hz")
    net=SynthesizerTrn(n//2+1,cfg["train"]["segment_size"]//hop,n_speakers=data["n_speakers"],**cfg["model"])
    net.load_state_dict(d["weight"],strict=False)
    net.to(device).eval()
    with wave.open(str(BASE/"qwen-0.wav")) as f:
        ref=np.frombuffer(f.readframes(f.getnframes()),"<i2").astype("float32")/32768
        sr=f.getframerate()
    def samples(r):
        return torch.tensor(resample_poly(ref,r,sr),device=device)[None,:]
    hubert=HubertModel.from_pretrained(BASE/"gpt/chinese-hubert-base",local_files_only=True).to(device).eval()
    features=hubert(torch.nn.functional.pad(samples(16000),(0,4800))).last_hidden_state.transpose(1,2)
    codes=net.extract_latent(features)[:,0]
    window=torch.hann_window(data["win_length"],device=device)
    x=torch.nn.functional.pad(samples(rate),((n-hop)//2,)*2,"reflect")
    spec=torch.stft(x,n,hop,window=window,win_length=len(window),center=False,return_complex=True).abs()
    ref_ids=ids(REFERENCE)
    def infer(text):
        target=ids(text)
        phones=torch.tensor([ref_ids+target],device=device)
        length=phones.shape[1]
        sem,count=ar.infer_panel(phones,torch.tensor([length],device=device),codes,
            torch.zeros((1,1024,length),device=device),top_k=5,top_p=1,temperature=1,early_stop_num=600)
        y=net.decode(sem[:,-count:].unsqueeze(0),torch.tensor([target],device=device),[spec])[0,0]
        return rate,(y/y.abs().max().clamp(min=1)*32767).short().cpu().numpy()
    return infer


def render(key,text):
    global model
    import torch
    with torch.no_grad():
        if model is None:
            model=(style if key=="style" else gpt)(device)
        torch.manual_seed(45)
        rate,audio=model(text)
    buf=io.BytesIO()
    with wave.open(buf,"wb") as w:
        w.setparams((1,2,int(rate),0,"NONE",""))
        w.writeframes(np.asarray(audio,dtype="<i2").tobytes())
    return buf.getvalue(),device


model=None
device=os.getenv("KAIWA_VITS_DEVICE","cuda")
def dependencies():
    sys.path.extend(str(BASE/k) for k in ("libs","../ja-deps","../jp-tts-engine","v2","v2/GPT_SoVITS"))


import atexit
import base64
worker=None
current=None
timer=None
guard=threading.RLock()


def release(expired=False):
    global worker
    with guard:
        if expired and threading.current_thread()!=timer:
            return
        if worker:
            worker.stdin.close()
            try:
                worker.wait(timeout=12)
            except subprocess.TimeoutExpired:
                worker.terminate()
            worker.stdout.close()
            worker=None


def synth(key,text):
    global worker,current,timer
    with guard:
        if timer:
            timer.cancel()
        if not worker or worker.poll() is not None or current!=key:
            release()
            import audio_tools
            mem=audio_tools.telemetry()
            free=mem.get("total",0)-mem.get("used",0)
            env=os.environ.copy()
            env.setdefault("KAIWA_VITS_DEVICE","cuda" if free>(2500 if key=="style" else 3200) else "cpu")
            BASE.mkdir(exist_ok=True,parents=True)
            with (BASE/"worker.log").open("ab") as log:
                worker=subprocess.Popen([sys.executable,"-B","-u",__file__,key],stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,stderr=log,env=env,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
            current=key
        process=worker
        def expire():
            process.stdin.close()
            process.kill()
        watchdog=threading.Timer(150,expire)
        watchdog.daemon=True
        watchdog.start()
        try:
            process.stdin.write(json.dumps(text).encode()+b"\n")
            process.stdin.flush()
            while True:
                data=process.stdout.readline()
                if not data:
                    raise RuntimeError("VITS offline")
                if data.startswith(b"WAV45 "):
                    _,backend,wav=data.split()
                    return base64.b64decode(wav),backend.decode()
        finally:
            watchdog.cancel()
            timer=threading.Timer(120,release,args=(True,))
            timer.daemon=True
            timer.start()


atexit.register(release)
if __name__=="__main__":
    dependencies()
    import torch
    torch.set_num_threads(5)
    for line in sys.stdin.buffer:
        audio,backend=render(sys.argv[1],json.loads(line))
        print("\nWAV45",backend,base64.b64encode(audio).decode(),flush=True)
