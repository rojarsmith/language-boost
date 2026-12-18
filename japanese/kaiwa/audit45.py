"""Aggregate bench45 artifacts locally. Only generated fixtures belong in this report."""
import server,runtime,wave,json,numpy as np,statistics,unicodedata,re
from pathlib import Path
from difflib import SequenceMatcher
from scipy.signal import resample_poly
base=server.CACHE/'kaiwa45'
result={}
for k in ['voicevox','vv_cuda','vv_dml','kokoro_cuda','jf_alpha','qwen','style','gpt']:
 d=json.loads((base/(k+'.json')).read_text('utf8'))
 result[k]=d
 for i,row in enumerate([d['cold']]+d['rows']):
  with wave.open(str(base/f'{k}-{i}.wav')) as w:
   pcm=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype('float32')/32768
   pcm=resample_poly(pcm,16000,w.getframerate())
  row['heard']=runtime.recognize(pcm,'ja')
  norm=lambda t:re.sub(r'[^\w]','',unicodedata.normalize('NFKC',t))
  row['match']=round(SequenceMatcher(None,norm(row['text']),norm(row['heard'])).ratio(),3)
 d['median_ms']=statistics.median(x['ms'] for x in d['rows'])
 d['median_rtf']=statistics.median(x['rtf'] for x in d['rows'])
 d['p95_ms']=round(float(np.percentile([x['ms'] for x in d['rows']],95)),1)
 d['matches']=sum(x['match']==1 for x in d['rows'])
 print(k,runtime.device,d['cold']['ms'],d['median_ms'],d['p95_ms'],d['median_rtf'],d['matches'])
Path('benchmarks/tts45.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n','utf8',newline='\n')
