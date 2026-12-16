"""Local shadowing. Compare word acoustics, not speaker identity or a CEFR score."""
import re
from functools import lru_cache
from pathlib import Path

import numpy as np
from fastapi import HTTPException

SR = 16000


def words(text):
    return re.findall(r"[a-z]+(?:'[a-z]+)*|\d+", text.lower().replace("’", "'"))


def edits(a, b):
    """Minimum edit alignment with stable indices for repeated words."""
    cost = np.zeros((len(a)+1, len(b)+1), dtype=int)
    cost[:, 0] = range(len(a)+1)
    cost[0, :] = range(len(b)+1)
    for i, x in enumerate(a, 1):
        for j, y in enumerate(b, 1):
            cost[i, j] = min(cost[i-1, j]+1, cost[i, j-1]+1, cost[i-1, j-1]+(x != y))
    pairs = []
    i, j = len(a), len(b)
    while i or j:
        if i and j and cost[i, j] == cost[i-1, j-1]+(a[i-1] != b[j-1]):
            i -= 1
            j -= 1
            pairs.append((i, j))
        elif i and cost[i, j] == cost[i-1, j]+1:
            i -= 1
            pairs.append((i, None))
        else:
            j -= 1
            pairs.append((None, j))
    return pairs[::-1]


@lru_cache(maxsize=1)
def encoder():
    import torch
    import torchaudio
    bundle = torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H
    if not (Path(torch.hub.get_dir()) / 'checkpoints' / 'wav2vec2_fairseq_base_ls960_asr_ls960.pth').exists():
        raise HTTPException(503, '請先執行 setup-coach.ps1 安裝本機發音模型。')
    device = "cuda" if torch.cuda.is_available() and torch.cuda.mem_get_info()[0] > 1.2*2**30 else "cpu"
    return bundle.get_model().eval().to(device), bundle.get_labels(), device


def pitch(samples):
    """Autocorrelation F0, 40 ms windows, 10 ms hops. Ignore unvoiced frames."""
    if len(samples) < 640:
        return np.array([]), np.array([])
    frames = np.lib.stride_tricks.sliding_window_view(samples, 640)[::160]
    frames = frames - frames.mean(1, keepdims=True)
    rms = np.sqrt((frames**2).mean(1))
    corr = np.fft.irfft(abs(np.fft.rfft(frames, 1280))**2)
    corr /= np.maximum(corr[:, :1], 1e-8)
    periods = corr[:, 40:247]
    peaks = (periods > corr[:, 39:246]) & (periods >= corr[:, 41:248])
    peaks &= periods > np.maximum(.42, .88*periods.max(1, keepdims=True))
    keep = peaks.any(1) & (rms > max(.001, rms.max()*.04))
    f0 = SR / (40 + peaks.argmax(1)[keep])
    return (np.where(keep)[0]+2)/100, 12*np.log2(f0)


def measure(samples, tokens):
    import torch
    import torchaudio.functional as audio
    net, labels, device = encoder()
    times, melody = pitch(samples)
    if len(melody) >= 10:
        melody -= np.median(melody)
        use = abs(melody) < 11
        times, melody = times[use], melody[use]
    else:
        times, melody = np.array([]), np.array([])
    tail = melody[times >= times[-1]-.42] if len(times) else []
    delta = float(np.median(tail[-5:])-np.median(tail[:5])) if len(tail) >= 12 else None
    curve = [round(float(np.median(v)), 1) for v in np.array_split(melody, min(len(melody), 32))] if len(melody) else []
    result = dict(curve=curve, ending=round(delta, 1) if delta is not None else None,
                  device=device, spans=[None]*len(tokens))
    if not tokens:
        return result
    from num2words import num2words
    # Keep one source index per numeral even when its spoken form spans several words.
    spelled = ['|'.join(words(num2words(int(w)))) if w.isdigit() and len(w)<13 else w for w in tokens]
    if any(w.isdigit() for w in spelled):
        return result
    target = [labels.index(c) for c in '|'.join(spelled).upper()]
    with torch.inference_mode():
        layers, _ = net.extract_features(torch.from_numpy(samples.copy()).to(device)[None])
        probs = net.aux(layers[-1]).log_softmax(-1).cpu()
        features = torch.nn.functional.normalize(layers[8][0], dim=-1).cpu().numpy()
        if len(target)+sum(a == b for a, b in zip(target, target[1:])) > len(features):
            return result
        path, score = audio.forced_align(probs, torch.tensor([target]), blank=0)
        chars = audio.merge_tokens(path[0], score[0].exp())
    if len(chars) != len(target):
        return result
    step = len(samples)/SR/len(features)
    offset = 0
    data = []
    for token in spelled:
        group = chars[offset:offset+len(token)]
        offset += len(token)+1
        lo, hi = max(0, group[0].start-2), min(len(features), group[-1].end+2)
        start, end = lo*step, hi*step
        section = samples[int(start*SR):int(end*SR)]
        energy = float(10*np.log10(np.mean(section**2)+1e-8))
        f0 = melody[(times >= start) & (times < end)]
        data.append(dict(start=round(start, 3), end=round(end, 3), db=energy,
                         tone=float(np.median(f0)) if len(f0) else None,
                         clarity=float(np.mean([c.score for c in group])),
                         features=features[lo:hi]))
    center = np.median([x['db'] for x in data])
    for x in data:
        x['db'] = round(float(x['db']-center), 1)
    result['spans'] = data
    return result


def distance(a, b):
    # Dynamic time warping of contextual phonetic features, tolerant of speaking rate.
    from scipy.spatial.distance import cdist
    d = cdist(a, b, metric='cosine')
    acc = np.full((len(a)+1, len(b)+1), np.inf)
    acc[0, 0] = 0
    for i in range(len(a)):
        for j in range(len(b)):
            acc[i+1, j+1] = d[i, j]+min(acc[i, j], acc[i+1, j], acc[i, j+1])
    return round(float(acc[-1, -1]/max(len(a), len(b))), 3)


def analyze(reference, take, sentence, model):
    if not (SR//5 <= len(take) <= SR*42 and SR//5 <= len(reference) <= SR*45):
        raise HTTPException(422, '請選擇較短的句子，並錄下完整的一句。')
    if not np.isfinite(take).all() or np.max(np.abs(take)) < .003:
        raise HTTPException(422, '未聽到清楚的聲音，請再錄一次。')
    segments, _ = model.transcribe(take.copy(), language='en', beam_size=3, vad_filter=True,
                                   condition_on_previous_text=False, temperature=0)
    heard = ' '.join(s.text.strip() for s in segments)
    a, b = words(sentence), words(heard)
    if not a or not b or max(len(a), len(b)) > 150:
        raise HTTPException(422, '沒有足夠的英文可對齊，請重錄一句。')
    from num2words import num2words
    def equivalent(t):
        return num2words(int(t)) if t.isdigit() and len(t)<13 else t
    ref, mine = measure(reference, a), measure(take, b)
    ra, rb = ref.pop('spans'), mine.pop('spans')
    rows = []
    for i, j in edits(list(map(equivalent,a)), list(map(equivalent,b))):
        x, y = (ra[i] if i is not None else None), (rb[j] if j is not None else None)
        target, actual = a[i] if i is not None else '', b[j] if j is not None else ''
        flags = []
        row = dict(word=target, heard=actual, flags=flags, matched=equivalent(target)==equivalent(actual))
        if not row['matched']:
            flags.append('extra' if not target else 'missing' if not actual else 'changed')
        elif x and y:
            gap = distance(x['features'], y['features'])
            row['distance'] = gap
            if x['clarity'] >= .55 and y['clarity'] < .40 and gap > .22:
                flags.append('sound')
            if len(a) >= 3 and len(b) >= 3 and min(x['clarity'], y['clarity']) >= .35:
                db = y['db']-x['db']
                diff = y['tone']-x['tone'] if None not in (x['tone'], y['tone']) else 0
                if abs(db) >= 6 and (abs(db) >= 10 or db*diff >= 10):
                    flags.append('strong' if db > 0 else 'weak')
        for name, span in [('reference', x), ('take', y)]:
            if span:
                row[name] = {k: round(v, 3) if v is not None else None for k, v in span.items() if k != 'features'}
        rows.append(row)
    pairs = [(r['reference'],r['take'],r) for r in rows if r['matched'] and 'take' in r and 'reference' in r]
    if len(pairs)>=3:
        def duration(span):
            return max(.04, span['end']-span['start'])
        scale = float(np.median([duration(y)/duration(x) for x,y,_ in pairs]))
        for x,y,row in pairs:
            row['stretch'] = round(duration(y)/duration(x)/scale, 2)
            if min(x['clarity'],y['clarity']) >= .5 and not row['flags']:
                if row['stretch']>1.85 and y['db']-x['db']>3:
                    row['flags'].append('strong')
                if row['stretch']<.55 and y['db']-x['db']< -3:
                    row['flags'].append('weak')
    return dict(rows=rows, reference=ref, take=mine, heard=heard,
                matches=sum(r['matched'] for r in rows), count=len(a))
