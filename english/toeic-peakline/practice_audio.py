# Practice audio, subtitles and a player page for a phone call, made on this PC: every line of a
# practice-lines file spoken by Kokoro (hexgrad/Kokoro-82M, Apache-2.0), the other side in a British
# voice and you in an American one.
#
#   C:\my\build\toolchain\kokoro-venv\Scripts\python.exe practice_audio.py <interview-id>
#
# The lines file: "## 01-name | English title | 中文標題" starts a section; "C: ..." is the caller,
# "Y: ..." is you, and a following "= ..." line is that line's Chinese subtitle; "@caller Name" names the
# caller; "# ..." lines and a trailing "  # ..." are notes. Writes, beside the lines file:
#   audio/normal/   every section at normal speed
#   audio/slow/     the same at 0.85 speed
#   audio/phone/    normal speed, the caller's lines filtered like a phone line (300-3400 Hz, hiss)
#   audio/roleplay/ the caller speaks; before each of your lines a beep, a pause to answer, then the model answer
#   (00-all.mp3 in each folder, and every mp3 with .en.srt and .zh.srt subtitles)
#   audio/practice-data.js  every line with its times in every file, for the player
#
# Environment (Kokoro 0.9 asks for Python < 3.13; on 3.13 it runs when installed without its pins):
#   python -m venv --system-site-packages C:\my\build\toolchain\kokoro-venv      (reuses torch)
#   ...\kokoro-venv\Scripts\python -m pip install --ignore-requires-python --no-deps "kokoro>=0.9.4" "misaki>=0.9.4"
#   ...\kokoro-venv\Scripts\python -m pip install --only-binary=:all: "spacy>=3.8,<3.9" num2words phonemizer-fork espeakng-loader addict loguru soundfile
#   ...\kokoro-venv\Scripts\python -m pip install https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
# ffmpeg must be on PATH.
import json
import os
import re
import subprocess
import sys

import numpy as np
os.environ.update(HF_HUB_OFFLINE='1', USE_TF='0')
from kokoro import KPipeline

sys.stdout.reconfigure(encoding='utf-8')

SR = 24000
VOICES = {'C': 'bm_george', 'Y': 'af_heart'}
KINDS = {'normal': 1.0, 'slow': 0.85, 'phone': 1.0, 'roleplay': 1.0}
GAP, SECTION_GAP = 0.7, 1.5
YOUR_TURN = {'en': '(Your turn)', 'zh': '（輪到你回答）'}


def parse(path):
    title, caller, sections, cur, last, first_note = None, 'Caller', [], None, None, True
    with open(path, encoding='utf-8-sig') as f:
        for raw in f:
            line = raw.strip()
            if not line:
                continue
            if line.startswith('##'):
                name, en, zh = (line[2:].split('|') + ['', ''])[:3]
                cur = {'name': name.strip(), 'title': en.strip() or name.strip(), 'zh': zh.strip(), 'lines': []}
                sections.append(cur)
                last = None
            elif line.startswith('#'):
                if first_note and '：' in line:
                    title = line.split('：', 1)[1].strip()
                first_note = False
            elif line.startswith('@caller'):
                caller = line[len('@caller'):].strip() or caller
            elif line.startswith('='):
                if last is None:
                    sys.exit(f'A Chinese line with no English line above it: {line}')
                last['zh'] = line[1:].strip()
            else:
                m = re.match(r'([CY]):\s*(.+)$', line)
                if not m or cur is None:
                    sys.exit(f'Cannot read this line: {line}')
                last = {'who': m.group(1), 'en': re.split(r'\s{2,}#', m.group(2))[0].strip(), 'zh': ''}
                cur['lines'].append(last)
    title = title or os.path.basename(os.path.dirname(path))
    return title, caller, sections


pipes, cache = {}, {}


def speak(who, text, speed):
    key = (who, text, speed)
    if key not in cache:
        voice = VOICES[who]
        lang = voice[0]
        if lang not in pipes:
            pipes[lang] = KPipeline(lang_code=lang, repo_id='hexgrad/Kokoro-82M')
        parts = [r for r in pipes[lang](text, voice=voice, speed=speed) if r.audio is not None]
        cache[key] = np.concatenate([np.asarray(r.audio.detach().cpu(), dtype=np.float32) for r in parts])
    return cache[key]


def silence(seconds):
    return np.zeros(int(seconds * SR), np.float32)


def beep():
    t = np.arange(int(0.15 * SR)) / SR
    return (0.2 * np.sin(2 * np.pi * 880 * t) * np.hanning(len(t))).astype(np.float32)


def bandpass(lo, hi, taps=511):
    n = np.arange(taps) - (taps - 1) / 2
    lowpass = lambda fc: 2 * fc / SR * np.sinc(2 * fc / SR * n)
    return ((lowpass(hi) - lowpass(lo)) * np.hamming(taps)).astype(np.float32)


PHONE = bandpass(300, 3400)
rng = np.random.default_rng(7)


def phone(audio):
    y = np.convolve(audio, PHONE, mode='same')
    y = np.tanh(y * 2.0) / np.tanh(2.0)
    return (y + rng.normal(0, 0.003, len(y))).astype(np.float32)


def track(section, kind):
    """The section's audio, its cues [line id, start, end] and, in role-play, its pauses [line id, start, end]."""
    out, cues, pauses, pos = [], [], [], 0
    for ln in section['lines']:
        a = speak(ln['who'], ln['en'], KINDS[kind])
        if kind == 'roleplay' and ln['who'] == 'Y':
            start = pos
            for part in (beep(), silence(len(a) / SR * 1.2 + 2.0)):
                out.append(part)
                pos += len(part)
            pauses.append([ln['id'], start / SR, pos / SR])
        if kind == 'phone' and ln['who'] == 'C':
            a = phone(a)
        cues.append([ln['id'], pos / SR, (pos + len(a)) / SR])
        out += [a, silence(GAP)]
        pos += len(a) + int(GAP * SR)
    return np.concatenate(out), cues, pauses


def srt_time(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f'{h:02}:{m:02}:{s:02},{ms:03}'


def write_files(path, audio, title, cues, pauses):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = np.clip(audio, -1, 1).astype('<f4').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', str(SR),
                    '-metadata', f'title={title}', '-b:a', '96k', path], input=pcm, check=True)
    for lang in ('en', 'zh'):
        items = [(s, e, f"{NAMES[lang][LINES[i]['who']]}{LINES[i][lang] or LINES[i]['en']}") for i, s, e in cues]
        items += [(s, e, YOUR_TURN[lang]) for i, s, e in pauses]
        with open(path[:-4] + f'.{lang}.srt', 'w', encoding='utf-8') as f:
            for n, (s, e, text) in enumerate(sorted(items), 1):
                f.write(f'{n}\n{srt_time(s)} --> {srt_time(e)}\n{text}\n\n')
    print(f'  {os.path.relpath(path, OUT)}  {len(audio) / SR:.0f} s')


def rounded(rows):
    return [[i, round(s, 3), round(e, 3)] for i, s, e in rows]


from pathlib import Path
root = Path.home() / '.peakline' / 'interviews'
if len(sys.argv) != 2 or not re.fullmatch(r'[\w-]+', sys.argv[1]):
    sys.exit('Usage: python practice_audio.py <interview-id>')
folder = root / sys.argv[1]
folder.mkdir(parents=True, exist_ok=True)
script = folder / 'lines.txt'
if not script.exists():
    script.write_bytes(Path(__file__).with_name('interview-example.txt').read_bytes())
    print(f'Created editable example: {script}')
lines_path = str(script)
FOLDER = os.path.dirname(lines_path)
OUT = os.path.join(FOLDER, 'audio')
title, caller, sections = parse(lines_path)
names = [s['name'].casefold() for s in sections]
if not sections or any(not s['lines'] for s in sections) or len(names) != len(set(names)) or any(
        not re.fullmatch(r'[\w-]+', n) or n == '00-all' for n in names):
    sys.exit('Each section needs lines and a unique safe name such as 01-intro.')
if not any({ln['who'] for ln in s['lines']} == {'C', 'Y'} for s in sections):
    sys.exit('Include at least one exchange with both C: and Y: lines.')
LINES = []
for n, s in enumerate(sections):
    for ln in s['lines']:
        ln['id'], ln['sec'] = len(LINES), n
        LINES.append(ln)
NAMES = {'en': {'C': f'{caller}: ', 'Y': 'You: '}, 'zh': {'C': f'{caller}：', 'Y': '你：'}}

tracks = {}
for kind in KINDS:
    tracks[kind], everything, all_cues, all_pauses, offset = {}, [], [], [], 0.0
    for s in sections:
        if kind == 'roleplay' and {ln['who'] for ln in s['lines']} != {'C', 'Y'}:
            continue
        audio, cues, pauses = track(s, kind)
        rel = f"audio/{kind}/{s['name']}.mp3"
        write_files(os.path.join(FOLDER, rel), audio, f"{s['name']} {s['title']} ({kind})", cues, pauses)
        tracks[kind][s['name']] = {'file': rel, 'cues': rounded(cues), 'pauses': rounded(pauses)}
        all_cues += [[i, a + offset, b + offset] for i, a, b in cues]
        all_pauses += [[i, a + offset, b + offset] for i, a, b in pauses]
        everything += [audio, silence(SECTION_GAP)]
        offset += (len(audio) + int(SECTION_GAP * SR)) / SR
    rel = f'audio/{kind}/00-all.mp3'
    write_files(os.path.join(FOLDER, rel), np.concatenate(everything), f'00 All ({kind})', all_cues, all_pauses)
    tracks[kind]['00-all'] = {'file': rel, 'cues': rounded(all_cues), 'pauses': rounded(all_pauses)}

data = {
    'title': title,
    'caller': caller,
    'voices': VOICES,
    'sections': [{'name': s['name'], 'title': s['title'], 'zh': s['zh']} for s in sections],
    'lines': [{'s': ln['sec'], 'w': ln['who'], 'en': ln['en'], 'zh': ln['zh']} for ln in LINES],
    'tracks': tracks,
}
with open(os.path.join(OUT, 'practice-data.js'), 'w', encoding='utf-8') as f:
    f.write('window.PRACTICE = ' + json.dumps(data, ensure_ascii=False) + ';\n')
missing = [ln['en'] for ln in LINES if not ln['zh']]
print(f'{len(LINES)} lines, {len(missing)} without Chinese' + (f': {missing[:3]}' if missing else ''))
