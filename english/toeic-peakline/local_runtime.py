"""Manage only the dedicated loopback process spawned by Peakline."""
import atexit
import json
import os
from pathlib import Path
import socket
import subprocess
import threading
import time

from fastapi import HTTPException

import engines
import studio_tools

guard=threading.Lock()
child=None
last_used=0
layers=None
alias="llama.cpp/peakline-9b"


def touch():
    global last_used
    last_used=time.monotonic()
    studio_tools.touch()


def owned():
    return child is not None and child.poll() is None


def shutdown():
    with guard:
        if owned():
            child.terminate()
            try:
                child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                child.kill()


def monitor(proc):
    while proc.poll() is None:
        time.sleep(15)
        with guard:
            if child is not proc:
                return
            if time.monotonic()-last_used>600 and proc.poll() is None:
                proc.terminate()
                return


def allocation(free):
    # Reserve ~4.6 GiB for voice cloning. Prefer keeping most of the text
    # model on the GPU when only a few layers need to stay on the CPU.
    return 33 if free>=10600 else 29 if free>=9900 else 18 if free>=8400 else 0


def launch(free):
    global child,layers
    exe=Path(os.environ.get('PEAKLINE_LLAMA_SERVER',str(Path(os.environ.get('LOCALAPPDATA',''))/'Programs/Ollama/lib/ollama/llama-server.exe')))
    try:
        if os.environ.get('PEAKLINE_GGUF'):
            model=Path(os.environ['PEAKLINE_GGUF'])
        else:
            cfg=json.loads((Path.home()/'.lmstudio/settings.json').read_text('utf-8-sig'))
            model=Path(cfg['downloadsFolder'])/'llm/lmstudio-community/Qwen3.5-9B-GGUF/Qwen3.5-9B-Q4_K_M.gguf'
        if not exe.is_file() or not model.is_file():
            raise FileNotFoundError()
        env=os.environ.copy()
        cuda=exe.parent/'cuda_v13'
        if (cuda/'ggml-cuda.dll').is_file():
            env['PATH']=os.pathsep.join([str(exe.parent),str(cuda),env['PATH']])
            env['GGML_BACKEND_PATH']=str(cuda/'ggml-cuda.dll')
        layers=allocation(free)
        child=subprocess.Popen([str(exe),'-m',str(model),'--alias','peakline-9b','--host','127.0.0.1',
            '--port','8080','-ngl',str(layers),'-c','4096','-np','1','--jinja','--reasoning','off'],
            env=env,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),
            stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        threading.Thread(target=monitor,args=(child,),daemon=True).start()
    except (OSError,ValueError,KeyError) as exc:
        raise HTTPException(503,'找不到專用推論服務或模型，請載入 LM Studio 或 Ollama 模型後重新整理。') from exc


def ensure(standalone):
    with guard:
        touch()
        gpu=studio_tools.gpu_info() or {}
        models=list(standalone())+list(studio_tools.loaded())+list(engines.ollama_models())
        if not models and not owned():
            with socket.socket() as sock:
                sock.settimeout(.3)
                if sock.connect_ex(('127.0.0.1',8080))==0:
                    raise HTTPException(409,'8080 已在使用，暫不重複啟動。')
            launch(gpu.get('free',0))
        if owned() and alias not in models:
            for _ in range(90):
                if not owned():
                    raise HTTPException(503,'專用模型啟動失敗，請檢查設定。')
                if alias in standalone():
                    models.insert(0,alias)
                    break
                time.sleep(.5)
            else:
                raise HTTPException(503,'模型仍在載入，請稍後重新整理。')
            gpu=studio_tools.gpu_info() or {}
        return dict(models=models,managed=owned(),layers=layers if owned() else None,gpu=gpu)


atexit.register(shutdown)
