"""Build and check the fixed listening examples with local Whisper."""
import io
import os
import re
import wave

import numpy as np
from scipy.signal import resample_poly
import accents


def normalized(text):
    return re.sub(r'[\s。？！、.!?,]', '', text.replace("三","3"))


def transcribe(model, data):
    with wave.open(io.BytesIO(data),"rb") as f:
        samples=np.frombuffer(f.readframes(f.getnframes()),"<i2").astype("f")/32768
        audio=resample_poly(samples,16000,f.getframerate()).astype("<f4")
    lines,_=model.transcribe(audio,language="ja",beam_size=1,temperature=0,vad_filter=True)
    return "".join(s.text for s in lines)


def main():
    os.environ.update(HF_HUB_OFFLINE="1",USE_TF="0")
    from faster_whisper import WhisperModel
    model=WhisperModel("turbo",device="cpu",compute_type="int8",cpu_threads=4,local_files_only=True)
    accents.FOLDER.mkdir(parents=True,exist_ok=True)
    for strength in ("light","strong"):
        for text in accents.SAMPLES:
            for key in accents.PROFILES:
                path=accents.path_for(key,text,strength)
                previous=path.with_name(path.name.replace("-clear-","-strong-"))
                for n in range(5):
                    if n==0 and (path.exists() or previous.exists()):
                        data=(path if path.exists() else previous).read_bytes()
                    else:
                        data,_=accents.render(key,text,strength,retry=n)
                    heard=transcribe(model,data)
                    ok=normalized(heard)==normalized(text)
                    print(key,strength,n,"OK" if ok else "RETRY",heard,flush=True)
                    if ok:
                        path.write_bytes(data)
                        break
                else:
                    raise ValueError(f"Review {path} manually")


if __name__=="__main__":
    main()
