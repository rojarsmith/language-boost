"""Approximate mora boundaries via band-constrained spectral alignment."""
import numpy as np
from scipy.fft import dct
from scipy.spatial.distance import cdist
from fastapi import HTTPException



def features(samples):
    frames=np.lib.stride_tricks.sliding_window_view(samples,480)[::320]
    energy=np.sqrt(np.mean(frames**2,axis=1))
    active=np.flatnonzero(energy>max(.002,energy.max()*.035))
    if len(active)<6:
        raise HTTPException(422,"錄音過短或沒有聲音")
    a,b=active[0],active[-1]+1
    spec=np.abs(np.fft.rfft(frames[a:b]*np.hanning(480),n=512))[:,:240].reshape(b-a,30,8).mean(2)
    cep=dct(np.log(spec+1e-5),norm="ortho")[:,:12]
    return int(a),(cep-cep.mean(0))/(cep.std(0)+.1)


def align(x,y):
    n,m=len(x),len(y)
    dist=cdist(x,y)
    cost=np.full((n+1,m+1),np.inf)
    cost[0,0]=0
    for i in range(1,n+1):
        for j in range(max(1,int((i/n-.24)*m)),min(m,int((i/n+.24)*m)+1)+1):
            cost[i,j]=dist[i-1,j-1]+min(cost[i-1,j-1],cost[i-1,j]+1,cost[i,j-1]+1)
    i,j=n,m
    path=np.zeros(n+1,dtype=int)
    while i and j:
        path[i]=j
        k=np.argmin([cost[i-1,j-1],cost[i-1,j]+1,cost[i,j-1]+1])
        i-=int(k!=2)
        j-=int(k!=1)
    path[-1]=m
    return path


def analyze(ref,own,query):
    if not 1600<=len(own)<=480000 or not np.isfinite(own).all() or np.max(abs(own))>3 or len(ref)>480000:
        raise HTTPException(422,"請使用 30 秒以內的短句跟讀")
    a,x=features(ref)
    b,y=features(own)
    path=align(x,y)
    units=[]
    previous=None
    voiceless=[]
    for phrase in query["accent_phrases"]:
        for mora in phrase["moras"]+[phrase.get("pause_mora")]:
            if mora:
                name=mora["text"]
                if name in ("ア","イ","ウ","エ","オ") and previous==mora["vowel"]:
                    name="ー"
                previous=mora["vowel"]
                voiceless.append(mora.get("vowel") in ("I","U"))
                units.append((name,(mora.get("consonant_length") or 0)+mora["vowel_length"]))
    if not units:
        raise HTTPException(422,"找不到跟讀音拍")
    edges=np.cumsum([0]+[v for _,v in units])
    bounds=np.rint(edges/edges[-1]*len(x)).astype(int)
    rows=[]
    for i,(name,_) in enumerate(units):
        l,r=bounds[i:i+2]
        u,v=path[l],path[r]
        kind={"ッ":"促音","ン":"撥音","ー":"長音","、":"停頓"}.get(name,"短音")
        if i and name in ("ア","イ","ウ","エ","オ") and name==units[i-1][0]:
            kind="長音"
        if any(c in name for c in "ャュョ"):
            kind="拗音"
        elif voiceless[i] and kind=="短音":
            kind="無聲化"
        delta=round(20*((v-u)-(r-l)*len(y)/len(x)))
        rows.append(dict(name=name,kind=kind,delta=delta,unvoiced=voiceless[i],
                         ref=[int(a+l)*.02,int(a+r)*.02],own=[int(b+u)*.02,int(b+v)*.02]))
    return dict(units=rows,rate=round(len(units)/(.02*len(y)),1),
                referenceRate=round(len(units)/(.02*len(x)),1))
