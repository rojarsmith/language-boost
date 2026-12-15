"""Optional local Japanese VoiceDesign. Free model memory after inactivity."""
import gc
import os
import sys
import threading
from pathlib import Path

CACHE = Path(__file__).resolve().parents[2] / ".tmp"
MODEL = Path(os.getenv("KAIWA_TTS", CACHE / "peakline-voice-design"))
EXTRA = CACHE / "peakline-qwen/Lib/site-packages"
MOODS = {
    "warm": "Gentle and reassuring, with soft, patient pauses.",
    "happy": "Delighted, smiling and energetic, with bright pitch changes.",
    "concern": "Concerned, quiet and sympathetic, with a hesitant onset.",
    "firm": "Serious, decisive delivery with precise articulation.",
}
_model = None
_timer = None
_lock = threading.Lock()


def release():
    global _model
    with _lock:
        import torch
        _model = None
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()


def design(text, persona, mood, seed, *, direction=None, language="Japanese"):
    global _model, _timer
    if not (MODEL / "model.safetensors").exists():
        raise FileNotFoundError(MODEL)
    with _lock:
        if str(EXTRA) not in sys.path:
            sys.path.append(str(EXTRA))
        import torch
        from qwen_tts import Qwen3TTSModel
        if _timer:
            _timer.cancel()
        if _model is None:
            torch.set_num_threads(6)
            gpu = torch.cuda.is_available() and torch.cuda.mem_get_info()[0] > 6 * 2**30
            device = os.getenv("KAIWA_TTS_DEVICE") or ("cuda:0" if gpu else "cpu")
            _model = Qwen3TTSModel.from_pretrained(str(MODEL), device_map=device,
                                                    dtype=torch.bfloat16, attn_implementation="sdpa")
        try:
            with torch.random.fork_rng(devices=[0] if torch.cuda.is_available() else []):
                torch.manual_seed(seed)
                waves, rate = _model.generate_voice_design(
                    text=text, language=language, temperature=.65,
                    instruct=direction or ("Natural Japanese, an adult female voice. " + persona.split(".")[0] + ". " + MOODS[mood]),
                    max_new_tokens=min(650, max(95, len(text)*5+40)))
                return waves[0], rate, str(_model.device)
        finally:
            _timer = threading.Timer(180, release)
            _timer.daemon = True
            _timer.start()
