# Listening practice from real recordings, made on this PC: each recording is transcribed by Whisper
# (faster-whisper, turbo by default), split into sentences with their times for Peakline.
#
#   C:\my\build\toolchain\kokoro-venv\Scripts\python.exe real_audio.py [folder]
#
# folder defaults to ~/.peakline/listening. Put recordings (mp3, m4a, wav, mp4, ...) in
# <folder>\錄音\. A recording with no transcript yet gets one beside it, <name>.txt:
#   @title English title          (defaults to the file name)
#   @zh 中文標題
#   [0:00:01.20 --> 0:00:04.85] One English sentence.
#   = 這句的中文字幕（空著就只顯示英文）
# The English can be corrected by hand; leave the times alone. Running again keeps every transcript as it
# is and rebuilds, in <folder>:
#   audio/original/<name>.mp3  the recording, mono, loudness-normalised
#   audio/phone/<name>.mp3     the same through a phone line (300-3400 Hz, 8 kHz, compressed, faint hiss)
#   (each with .en.srt and .zh.srt beside it)
#   audio/practice-data.js     every sentence with its times, for the player
#
# Environment: the Kokoro venv (see practice_audio.py) plus `python -m pip install faster-whisper`.
# CTranslate2 uses the cuBLAS and cuDNN DLLs that ship with torch. ffmpeg must be on PATH; it decodes the
# audio, because faster-whisper 1.2.1's own decoder fails with PyAV 19.
import json
import os
import re
import subprocess
import sys

import numpy as np

MODEL = os.environ.get('PEAKLINE_ASR', 'turbo')
AUDIO_EXT = {'.mp3', '.m4a', '.aac', '.wav', '.flac', '.ogg', '.opus', '.wma', '.mp4', '.m4v', '.mkv', '.webm', '.mov'}
KINDS = [['original', '原音'], ['phone', '電話音質']]
ABBREV = {'mr.', 'mrs.', 'ms.', 'dr.', 'st.', 'vs.', 'e.g.', 'i.e.'}
TIME = r'(\d+):(\d\d):(\d\d(?:\.\d+)?)'
CUE = re.compile(rf'\[\s*{TIME}\s*-->\s*{TIME}\s*\]\s*(.*)$')
LOUDNORM = 'loudnorm=I=-16:TP=-1.5:LRA=11'
PHONE = ('[0:a]aformat=channel_layouts=mono,highpass=f=300,highpass=f=300,lowpass=f=3400,lowpass=f=3400,'
         'aresample=8000,aresample=24000,acompressor=threshold=0.125:ratio=4[v];'
         'anoisesrc=color=pink:amplitude=0.003:sample_rate=24000[n];'
         f'[v][n]amix=inputs=2:duration=first:normalize=0,{LOUDNORM}[out]')


def decode(path, rate=16000):
    pcm = subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-i', path, '-vn',
                          '-f', 'f32le', '-ac', '1', '-ar', str(rate), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(pcm, np.float32)


_model = None


def model():
    global _model
    if _model is None:
        import torch  # noqa: F401  loads cuBLAS / cuDNN for CTranslate2
        os.environ['PATH'] = os.path.join(os.path.dirname(torch.__file__), 'lib') + os.pathsep + os.environ['PATH']
        import ctranslate2
        from faster_whisper import WhisperModel
        cuda = ctranslate2.get_cuda_device_count() > 0 and torch.cuda.mem_get_info()[0] > 4 * 2**30
        print(f'Loading Whisper {MODEL} on the {"GPU" if cuda else "CPU (slow)"} ...')
        _model = WhisperModel(MODEL, local_files_only=True, device='cuda' if cuda else 'cpu', compute_type='float16' if cuda else 'int8')
    return _model


def sentences(words):
    """Words with times -> [start, end, text], one sentence (or a breath-sized piece of a long one) each."""
    out, cur = [], []

    def flush():
        if cur:
            out.append([cur[0].start, cur[-1].end, ''.join(w.word for w in cur).strip()])
            cur.clear()

    for w in words:
        if cur and w.start - cur[-1].end > 1.0 and len(cur) >= 3:
            flush()
        cur.append(w)
        t = w.word.strip().lower().rstrip('"\'”’)')
        n, dur = len(cur), cur[-1].end - cur[0].start
        if t.endswith(('.', '?', '!')) and t not in ABBREV and (n >= 3 or dur >= 1.0):
            flush()
        elif t.endswith((',', ';', ':')) and (n >= 25 or dur >= 10):
            flush()
        elif n >= 45 or dur >= 16:
            flush()
    flush()
    for i, c in enumerate(out):  # a little air either side, without overlapping the neighbours
        lo = out[i - 1][1] if i else 0.0
        hi = out[i + 1][0] if i + 1 < len(out) else c[1] + 0.3
        c[0], c[1] = max(lo, c[0] - 0.1), min(hi, c[1] + 0.2)
    return out


def transcribe(path):
    # No VAD: Silero VAD throws away most of a phone-quality voice. Long silences are guarded against
    # made-up text by hallucination_silence_threshold instead, and each window is decoded on its own.
    segments, _ = model().transcribe(decode(path), language='en', word_timestamps=True, vad_filter=False,
                                     condition_on_previous_text=False, hallucination_silence_threshold=2.0)
    return sentences([w for s in segments for w in (s.words or [])])


def stamp(t):
    h, rest = divmod(t, 3600)
    m, s = divmod(rest, 60)
    return f'{int(h)}:{int(m):02}:{s:05.2f}'


def seconds(h, m, s):
    return int(h) * 3600 + int(m) * 60 + float(s)


def default_title(stem):
    return re.sub(r'^\d+[-_ ]+', '', stem) or stem  # the player shows the leading number on its own


def write_transcript(path, recording, cues):
    stem = os.path.splitext(os.path.basename(recording))[0]
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'# 逐字稿：{os.path.basename(recording)}\n'
                f'# Whisper {MODEL} 在這台電腦自動辨識，英文可能聽錯，可以直接改。中括號裡的時間不要改。\n'
                '# 「= 」後面是上一句的中文字幕，空著就只顯示英文。改完重新執行 real_audio.py。\n'
                f'@title {default_title(stem)}\n@zh \n\n')
        for s, e, en in cues:
            f.write(f'[{stamp(s)} --> {stamp(e)}] {en}\n= \n')


def parse(path, stem):
    sec, last = {'name': stem, 'title': default_title(stem), 'zh': '', 'lines': []}, None
    with open(path, encoding='utf-8-sig') as f:
        for n, raw in enumerate(f, 1):
            line = raw.strip()
            if not line or line.startswith('#'):
                continue
            if line.startswith('@title'):
                sec['title'] = line[len('@title'):].strip() or default_title(stem)
            elif line.startswith('@zh'):
                sec['zh'] = line[len('@zh'):].strip()
            elif line.startswith('='):
                if last is None:
                    sys.exit(f'{os.path.basename(path)} line {n}: a Chinese line with no English line above it')
                last['zh'] = line[1:].strip()
            else:
                m = CUE.match(line)
                if not m:
                    sys.exit(f'{os.path.basename(path)} line {n}: cannot read: {line}')
                g = m.groups()
                last = {'start': seconds(*g[0:3]), 'end': seconds(*g[3:6]), 'en': g[6].strip(), 'zh': ''}
                if last['en']:
                    sec['lines'].append(last)
    sec['lines'].sort(key=lambda ln: ln['start'])
    return sec


def convert(src, dst, kind, title):
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
        return
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    cmd = ['ffmpeg', '-nostdin', '-y', '-loglevel', 'error', '-i', src, '-vn', '-map_metadata', '-1',
           '-metadata', f'title={title}']
    if kind == 'phone':
        cmd += ['-filter_complex', PHONE, '-map', '[out]']
    else:
        cmd += ['-af', LOUDNORM, '-ac', '1']
    subprocess.run(cmd + ['-ar', '24000', '-b:a', '96k', dst], check=True)


def srt_time(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f'{h:02}:{m:02}:{s:02},{ms:03}'


def write_srt(mp3, lines):
    for lang in ('en', 'zh'):
        with open(mp3[:-4] + f'.{lang}.srt', 'w', encoding='utf-8') as f:
            for n, ln in enumerate(lines, 1):
                f.write(f"{n}\n{srt_time(ln['start'])} --> {srt_time(ln['end'])}\n{ln[lang] or ln['en']}\n\n")


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    FOLDER = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.expanduser('~'), '.peakline', 'listening'))
    SRC = os.path.join(FOLDER, '錄音')
    os.makedirs(SRC, exist_ok=True)
    recordings = sorted(os.path.join(SRC, f) for f in os.listdir(SRC)
                        if os.path.splitext(f)[1].lower() in AUDIO_EXT)
    if not recordings:
        sys.exit(f'No recordings yet. Put mp3, m4a, wav or mp4 files in {SRC} and run this again.')

    new = []
    for rec in recordings:
        txt = os.path.splitext(rec)[0] + '.txt'
        if not os.path.exists(txt):
            print(f'Transcribing {os.path.basename(rec)} ...')
            write_transcript(txt, rec, transcribe(rec))
            new.append(txt)

    sections, LINES, tracks, used = [], [], {k: {} for k, _ in KINDS}, set()
    for rec in recordings:
        stem = os.path.splitext(os.path.basename(rec))[0]
        sec = parse(os.path.splitext(rec)[0] + '.txt', stem)
        if not sec['lines']:
            sys.exit(f'No timed sentences in transcript: {stem}')
        safe = re.sub(r'[\\/:*?"<>|#%&{}\s]+', '_', stem).strip('_') or 'recording'
        while safe in used:
            safe += '_'
        used.add(safe)
        n = len(sections)
        for ln in sec['lines']:
            ln['id'], ln['sec'] = len(LINES), n
            LINES.append(ln)
        sections.append(sec)
        for kind, _ in KINDS:
            rel = f'audio/{kind}/{safe}.mp3'
            convert(rec, os.path.join(FOLDER, rel), kind, f"{sec['title']} ({kind})")
            write_srt(os.path.join(FOLDER, rel), sec['lines'])
            tracks[kind][stem] = {'file': rel, 'pauses': [],
                                  'cues': [[ln['id'], round(ln['start'], 3), round(ln['end'], 3)] for ln in sec['lines']]}
        print(f"  {stem}: {len(sec['lines'])} sentences")

    data = {
        'id': 'listening',
        'title': '英語聽力：真人錄音',
        'note': '真人錄音。英文字幕由 Whisper 自動辨識，可能有錯字；中文字幕另外翻譯。',
        'kinds': KINDS,
        'sections': [{'name': s['name'], 'title': s['title'], 'zh': s['zh']} for s in sections],
        'lines': [{'s': ln['sec'], 'w': '', 'en': ln['en'], 'zh': ln['zh']} for ln in LINES],
        'tracks': tracks,
    }
    with open(os.path.join(FOLDER, 'audio', 'practice-data.js'), 'w', encoding='utf-8') as f:
        f.write('window.PRACTICE = ' + json.dumps(data, ensure_ascii=False) + ';\n')
    missing = sum(1 for ln in LINES if not ln['zh'])
    print(f'{len(recordings)} recordings, {len(LINES)} sentences, {missing} without Chinese')
    for txt in new:
        print(f'New transcript: {txt}')


if __name__ == '__main__':
    main()
