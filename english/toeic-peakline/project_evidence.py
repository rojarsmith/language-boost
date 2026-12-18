"""Read committed text only. No checkout, working-tree filters or browser-supplied paths."""
import argparse
from collections import defaultdict
from pathlib import Path
import re
import subprocess
import sys

ALLOWED={'.c','.h','.cpp','.cc','.hpp','.rs','.go','.java','.kt','.cs','.py','.ts','.tsx',
         '.js','.jsx','.dart','.swift','.sql','.md','.v','.sv','.vhd','.sh','.ps1','.cmake'}
SKIP=re.compile(r'(?i)(^|/)(?:\.|node_modules/|vendor/|build/|dist/|generated/|third_party/)|(?:\.min\.|\.generated\.|credential|secret|password|private.key|token|lockfile)')
SENSITIVE=re.compile(r'(?i)-----BEGIN|(?:api[_-]?key|token|secret|password|authorization|passwd)\s*[\x22\x27]?\s*[:=]|://[^/\s]+@|[\w.+-]+@[\w.-]+\.\w+|[a-z0-9_+/=-]{36,}')
MARK='@@ Peakline '


def snapshot(root,focus=''):
    root=Path(root).resolve()
    def git(*args):
        return subprocess.run(['git','--no-pager','--no-optional-locks','--no-lazy-fetch','-c','core.fsmonitor=false',
            '-C',str(root),*args],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
            timeout=15,check=True).stdout
    if not (root/'.git').exists():
        raise ValueError('Select a repository root')
    head=git('rev-parse','--verify','HEAD').decode().strip()
    tracked={}
    for entry in git('ls-tree','-rlz',head).split(b'\0'):
        if not entry:
            continue
        info,name=entry.split(b'\t',1)
        mode,kind,oid,size=info.split()
        path=name.decode('utf8','replace')
        if (mode in (b'100644',b'100755') and 0<int(size)<=180000 and len(path)<145
                and Path(path).suffix.lower() in ALLOWED and not SKIP.search(path)
                and not SENSITIVE.search(path) and path.isprintable()):
            tracked[path]=oid.decode()
    history=defaultdict(list)
    logs=git('-c','core.quotePath=false','log','--no-show-signature','--no-renames','-40',
             '--format=%x1e%h %as %an %s','--name-only',head).decode('utf8','replace')
    for entry in logs.split('\x1e'):
        lines=entry.strip().splitlines()
        if not lines or SENSITIVE.search(lines[0]):
            continue
        for path in lines[1:]:
            if path in tracked and len(history[path])<2:
                history[path].append(lines[0][:120])
    keys=set(re.findall(r'[\w+#.-]+',focus.lower()))
    def rank(text):
        return sum(k in text.lower() for k in keys)
    paths=sorted(tracked,key=lambda p:(-rank(p),p not in history,p.endswith('.md'),p))
    segments=[]
    for path in paths[:48]:
        raw=git('cat-file','blob',tracked[path])
        if b'\0' in raw:
            continue
        lines=raw.decode('utf8','replace').splitlines()
        blocks=[]
        start=1
        while start<=len(lines):
            body=[]
            for n in range(start,min(start+16,len(lines)+1)):
                line=lines[n-1]
                line='[redacted]' if SENSITIVE.search(line) else line[:155]
                if body and sum(map(len,body))+len(line)>410:
                    break
                body.append(line)
            text='\n'.join(body)
            if text.strip():
                blocks.append((rank(text),start,text))
            start+=len(body)
        for offset,(score,start,text) in enumerate(sorted(blocks,key=lambda x:-x[0])[:4]):
            heading=f'{MARK}{path}:L{start} @ {head[:10]}'
            if history[path]:
                heading+='\nGit: '+' | '.join(history[path])
            segments.append((rank(path)+score,offset,heading+'\n'+text))
    result=[]
    for _,_,chunk in sorted(segments,key=lambda s:(-s[0],s[1])):
        if sum(len(x)+2 for x in result)+len(chunk)>57000:
            break
        result.append(chunk)
    if not result:
        raise ValueError('No supported text files')
    return dict(title=(root.name[:85]+' · Git '+head[:10]),body='\n\n'.join(result),count=len(result))


def choose():
    import tkinter as tk
    from tkinter import filedialog
    window=tk.Tk()
    window.withdraw()
    window.attributes('-topmost',True)
    try:
        return filedialog.askdirectory(parent=window,title='Peakline · 選擇 Git 專案根目錄，預覽 HEAD 程式碼與最近提交')
    finally:
        window.destroy()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',nargs='?')
    parser.add_argument('--focus',default='')
    args=parser.parse_args()
    selected=args.root or choose()
    if selected:
        sys.stdout.buffer.write(snapshot(selected,args.focus)['body'].encode('utf8'))
