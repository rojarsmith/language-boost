"""Role and delivery presets for local Qwen3-TTS VoiceDesign inference."""
import os
import sys
from functools import lru_cache
from pathlib import Path

CACHE = Path(__file__).resolve().parents[2] / ".tmp"
MODEL = Path(os.environ.get("PEAKLINE_QWEN_MODEL", CACHE / "peakline-voice-design"))
EXTRA = CACHE / "peakline-qwen/Lib/site-packages"
BASE = Path(os.environ.get("PEAKLINE_BASE_MODEL", CACHE / "peakline-voice-base"))
REFERENCES = {
    "af_heart": ("Emily", "Try saying it again. I went to work yesterday."),
    "af_bella": ("Jessica", "Hey, you made it! How was your day?"),
    "bf_emma": ("Victoria", "Before we start, are we still on schedule?"),
}

# Keep the same initial sampling seed and vocal description across each role's turns.
PROFILES = {
    "af_heart": (147, "us", "An adult female English tutor in her thirties, clear mid-register voice with a warm resonance. Articulate the key words and leave a short pause before questions.",
                 "Encouraging and patient, as if helping a student find the right words."),
    "af_bella": (381, "us", "A young adult woman with a soft, bright, lilting voice. Speak conversationally to a loved one, with relaxed contractions and natural connected speech.",
                 "Affectionate, curious, and genuinely interested, with a little smile."),
    "bf_emma": (692, "uk", "A mature female project manager with a lower pitch and a rich, composed voice. Use crisp consonants, measured pauses and decisive sentence endings.",
                "Businesslike and assertive, calmly expecting a specific answer."),
}
# Original synthetic panel voices. Generate their anchors once, outside the live path.
PANEL = {
    "Sophie": (201, "us", "Bright upper middle register, airy smile, brisk, welcoming recruiter.", "What made you interested in joining our team this year?"),
    "Olivia": (302, "ca", "Rounded low alto, softly textured and patient, with a slow reflective cadence.", "Tell me about a time you helped two colleagues reach an agreement."),
    "Rachel": (403, "us", "Mature mid-low voice, slight vocal fry, analytical with sharp precise consonants.", "How did you measure the impact of that design change?"),
    "Grace": (504, "sg", "Rich clear mezzo voice, compact phrasing with a confident steady rhythm.", "Let's check the voltage on the new board before we proceed."),
    "Chloe": (605, "jp", "Light high clear tone, deliberate phrasing and gentle question endings.", "Could we check the timing of the first signal again?"),
    "Mia": (706, "in", "A bright forward ringing voice, quick and articulate with melodic emphasis.", "Can we reproduce this issue on the previous software release?"),
    "Nora": (807, "au", "Deep relaxed contralto with a dry grain and unhurried delivery.", "What would happen if our traffic doubled over the weekend?"),
    "Ava": (908, "uk", "Crisp mid-high voice, energetic, decisive and polished.", "Which feature would make the biggest difference to our customers?"),
    "Lily": (1009, "ie", "Clear youthful mezzo, lilting rhythm and informal quick delivery.", "I can update the code and send you the changes today."),
    "Emma": (1110, "fr", "Mature, soft smoky low register, careful pauses with fluid phrasing.", "Our customers need a reliable solution by the end of this week."),
    "Zoe": (1211, "de", "Firm focused medium register, precise consonants with even measured pacing.", "Please restart the device and tell me what you see."),
    "Ella": (1312, "north", "Mature strong bright voice with a clipped rhythmic delivery.", "Let's agree on the next steps before we finish today."),
    "Lucy": (1413, "ca", "Playful high airy soprano with a little laugh and lively pitch changes.", "Why don't we try that new restaurant around the corner?"),
}
for name, (seed, accent, voice, line) in PANEL.items():
    REFERENCES[name] = (name, line)
    PROFILES[name] = (seed, accent, "Adult female voice. " + voice, "Natural conversational English.")

ACCENTS = {
    "us": "General American English with natural rhotic vowels",
    "uk": "Contemporary standard Southern British English, non-rhotic",
    "au": "General Australian English, relaxed non-rhotic pronunciation",
    "in": "Contemporary Indian English with clear syllable timing",
    "north": "Northern English from Manchester, with short northern vowels",
    "ie": "Irish English from Dublin, with natural rhotic vowels",
    "sg": "Singaporean English with light syllable timing, professional register",
    "jp": "English spoken fluently by a native Japanese speaker",
    "de": "English spoken fluently by a native German speaker",
    "fr": "English spoken fluently by a native French speaker",
    "ca": "Standard Canadian English with natural Canadian raising",
}
MOODS = {
    "warm": "Attentive, gentle conversational onset. A small pause after acknowledging a detail, then a curious rising question.",
    "happy": "Delighted and upbeat, lively pitch changes and a smile in the voice.",
    "concern": "Empathetic, softer and slightly slower, with a short reflective pause. Avoid theatrical sadness.",
    "firm": "Firm and serious, controlled volume with emphatic stress, never shouting.",
}


def direction(voice, accent, mood, strength="light"):
    seed, default, profile, delivery = PROFILES[voice]
    accent = ACCENTS[default if accent == "role" else accent]
    if mood != "role":
        delivery = MOODS[mood]
    degree = "subtle" if strength == "light" else "distinct and readily audible"
    return seed, f"{profile} Speak in {accent}. Keep the accent {degree}, clear and natural. {delivery}"


@lru_cache(maxsize=1)
def load_model():
    if not (MODEL / "model.safetensors").is_file():
        raise FileNotFoundError(MODEL)
    if EXTRA.is_dir() and str(EXTRA) not in sys.path:
        sys.path.append(str(EXTRA))
    import torch
    from qwen_tts import Qwen3TTSModel
    torch.set_num_threads(6)
    device = os.environ.get("PEAKLINE_QWEN_DEVICE", "auto")
    if device == "auto":
        # Leave headroom for the browser and LM Studio on a shared GPU.
        device = "cuda:0" if torch.cuda.is_available() and torch.cuda.mem_get_info()[0] > 6 * 2**30 else "cpu"
    print(f"Qwen3-TTS VoiceDesign: {device}", flush=True)
    return Qwen3TTSModel.from_pretrained(str(MODEL), device_map=device,
                                         dtype=torch.bfloat16, attn_implementation="sdpa")


def design(text, voice, accent, mood, strength="light"):
    import torch
    seed, prompt = direction(voice, accent, mood, strength)
    model = load_model()
    with torch.random.fork_rng(devices=[0] if torch.cuda.is_available() else []):
        torch.manual_seed(seed)
        audio, rate = model.generate_voice_design(
            text=text, language="English", instruct=prompt, temperature=0.75,
            max_new_tokens=min(600, max(100, len(text.split()) * 12 + 48)))
    return audio[0], rate, str(model.device)


@lru_cache(maxsize=1)
def fixed_model():
    """Load once under the studio speech lock. Graphs and reference prompts are reused."""
    if not (BASE / "model.safetensors").is_file():
        raise FileNotFoundError(BASE)
    if EXTRA.is_dir() and str(EXTRA) not in sys.path:
        sys.path.append(str(EXTRA))
    import torch
    from faster_qwen3_tts import FasterQwen3TTS
    torch.set_num_threads(6)
    return FasterQwen3TTS.from_pretrained(str(BASE), device="cuda", max_seq_len=1024)


def voice_options(text, voice, mood, accent="role", strength="light"):
    name, transcript = REFERENCES[voice]
    reference = Path(__file__).with_name("voices") / (name + ".wav")
    if accent != "role":
        # A single synthetic reference per profile keeps VoiceDesign out of the hot path.
        import soundfile as sf
        reference = CACHE / "peakline-accents" / f"{name}-{accent}-{strength}.wav"
        if not reference.is_file():
            samples, rate, _ = design(transcript, voice, accent, "role", strength)
            reference.parent.mkdir(parents=True, exist_ok=True)
            temporary = reference.with_suffix(".tmp")
            sf.write(temporary, samples, rate, format="WAV")
            temporary.replace(reference)
    delivery = MOODS.get(mood, PROFILES[voice][3])
    if text.rstrip().endswith("?"):
        delivery += " Ask conversationally, stressing the key word; avoid an exaggerated rising pitch."
    elif len(text.split()) <= 6:
        delivery += " Give a spontaneous, lightly voiced reaction without announcer emphasis."
    elif "," in text:
        delivery += " Phrase the clauses in one breath with a light pause at the comma."
    return dict(
        text=text, language="English", ref_audio=str(reference), ref_text=transcript,
        instruct=delivery, xvec_only=False, temperature=0.75,
        max_new_tokens=min(600, max(100, len(text.split()) * 12 + 48)))


def fixed_voice(text, voice, mood):
    waves, rate = fixed_model().generate_voice_clone(**voice_options(text, voice, mood))
    return waves[0], rate, "cuda:0"


def stream_voice(text, voice, mood, accent="role", strength="light"):
    options = voice_options(text, voice, mood, accent, strength)
    for samples, rate, _ in fixed_model().generate_voice_clone_streaming(
            **options, chunk_size=5):
        if rate != 24000:
            raise ValueError("Unexpected speech sample rate")
        yield samples


if __name__ == "__main__":
    import soundfile as sf
    for name, (_, _, _, line) in PANEL.items():
        path = Path(__file__).with_name("voices") / (name + ".wav")
        if not path.exists():
            samples, rate, device = design(line, name, "role", "role", "strong")
            if not 1 < len(samples)/rate < 10:
                raise ValueError(name)
            sf.write(path.with_suffix(".tmp"), samples, rate, format="WAV")
            path.with_suffix(".tmp").replace(path)
            print(name, device, len(samples)/rate, flush=True)
