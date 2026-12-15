"""Local synthetic accent trials. No identity or nationality classification."""
import hashlib
import io
import os
import wave
from pathlib import Path

import numpy as np
import emotion

PROFILES = {
    "us": ("美國英語", "General American English"),
    "uk": ("英國英語", "southern British English"),
    "tw": ("台灣華語", "Taiwanese Mandarin"),
    "cn": ("中國普通話", "mainland Mandarin"),
    "kr": ("韓語", "Korean"),
    "vn": ("越南語", "Vietnamese"),
    "in": ("印度英語", "Indian English"),
    "fr": ("法語", "French"),
    "es": ("西班牙語", "Castilian Spanish"),
}
SAMPLES = ["明日は何時に駅で会いますか？","会議は午後三時からです。"]
FOLDER = Path(__file__).resolve().parents[2]/".tmp"/"kaiwa-accents"


def path_for(key, text, strength):
    digest = hashlib.sha256(text.encode()).hexdigest()[:16]
    variant="clear" if strength=="strong" else "light"
    return FOLDER / f"{key}-{variant}-{digest}.wav"


def render(key, text, strength, *, retry=False):
    _, origin = PROFILES[key]
    direction = (f"An adult woman whose native language is {origin}. Speak the provided Japanese text "
                 f"in Japanese, with a {'distinct' if strength=='strong' else 'subtle'} {origin} accent. "
                 "Preserve every word. Conversational, clear and natural. Do not translate.")
    seed = 712+list(PROFILES).index(key)*47+int(retry)
    data, rate, device = emotion.design(text,"","warm",seed, direction=direction,
                                       language="Japanese")
    if not np.isfinite(data).all() or np.max(abs(data))<.002:
        raise ValueError("Invalid TTS output")
    buf = io.BytesIO()
    with wave.open(buf,"wb") as f:
        f.setparams((1,2,rate,0,"NONE",""))
        f.writeframes((np.clip(data,-1,1)*32767).astype("<i2").tobytes())
    return buf.getvalue(),device


def sample(key,text,strength):
    path=path_for(key,text,strength)
    if text in SAMPLES and path.is_file():
        return path.read_bytes()
    data,_=render(key,text,strength)
    if text in SAMPLES:
        FOLDER.mkdir(parents=True,exist_ok=True)
        path.write_bytes(data)
    return data


if __name__=="__main__":
    os.environ.update(HF_HUB_OFFLINE="1",USE_TF="0")
    for text in SAMPLES:
        for key in PROFILES:
            for strength in ("light","strong"):
                print(key,strength,text,len(sample(key,text,strength)),flush=True)
