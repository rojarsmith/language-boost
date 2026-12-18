"""Fixed loopback providers. Never forward model requests to external URLs."""
import json
import os
import secrets
import shutil
from functools import lru_cache
import subprocess
import time
import urllib.request
from pathlib import Path
from threading import RLock

ROOT=Path(__file__).resolve().parents[2]/".tmp"
URL={"lm":"http://127.0.0.1:1234","cpp":"http://127.0.0.1:18086","ollama":"http://127.0.0.1:11434"}
DEFAULT={"lm":"qwen/qwen3.5-9b","cpp":"kaiwa44","ollama":"kaiwa44-qwen:9b"}
GGUF=Path(os.getenv("KAIWA_GGUF","D:/data/ai/models/llm/lmstudio-community/Qwen3.5-9B-GGUF/Qwen3.5-9B-Q4_K_M.gguf"))
lock=RLock()
native=None
api_key=secrets.token_urlsafe(32)
hidden=getattr(subprocess,"CREATE_NO_WINDOW",0)


@lru_cache(maxsize=1)
def listener_name(interval):
    try:
        import psutil
    except ImportError:
        return ""
    try:
        for sock in psutil.net_connections(kind="tcp"):
            if sock.status=="LISTEN" and sock.laddr.port==1234 and sock.pid:
                name=psutil.Process(sock.pid).name().lower()
                return {"bionic.exe":"Bionic","lm studio.exe":"LM Studio","llmster.exe":"llmster"}.get(name,"")
    except (OSError,psutil.Error):
        pass
    return ""


def owner():
    return listener_name(int(time.monotonic()/10))


def headers(engine):
    result={"Content-Type":"application/json"}
    if engine=="cpp" and native and native.poll() is None:
        result["Authorization"]="Bearer "+api_key
    return result


def http(engine,path,data=None,timeout=5):
    req=urllib.request.Request(URL[engine]+path,None if data is None else json.dumps(data).encode(),
                               headers(engine))
    with urllib.request.urlopen(req,timeout=timeout) as r:
        return json.load(r)


def catalog(engine):
    if engine=="lm":
        items=http(engine,"/api/v1/models")["models"]
        return {m["key"]:[i["id"] for i in m.get("loaded_instances",[])]
                for m in items if m["type"]=="llm" and m.get("format")=="gguf"}
    if engine=="ollama":
        running={i["name"] for i in http(engine,"/api/ps")["models"]}
        return {m["name"]:([m["name"]] if m["name"] in running else [])
                for m in http(engine,"/api/tags")["models"] if not (m["name"].endswith("-cloud") or m.get("remote_host") or m.get("remote_model"))}
    return {m["id"]:[m["id"]] for m in http(engine,"/v1/models")["data"] if m["id"]==DEFAULT["cpp"]}


def cpp_command():
    root=Path.home()/".lmstudio/extensions/backends"
    packages=sorted(root.glob("llama.cpp-win-x86_64-nvidia-cuda13-avx2-*/llama-server.exe"),
                    key=lambda f:tuple(map(int,f.parent.name.rsplit("-",1)[-1].split("."))),reverse=True)
    executable=os.getenv("KAIWA_LLAMA") or shutil.which("llama-server") or (str(packages[0]) if packages else "")
    if not executable or not GGUF.is_file():
        raise ValueError("請指定 KAIWA_LLAMA 和 KAIWA_GGUF")
    env=os.environ.copy()
    env["PATH"]=os.pathsep.join([str(d) for d in (root/"vendor").glob("win-llama-cuda13-*")]+[env["PATH"]])
    return executable,env


def lms(*args):
    cli=shutil.which("lms") or str(Path.home()/".lmstudio/bin/lms.exe")
    proc=subprocess.run([cli,*args],capture_output=True,timeout=210,creationflags=hidden)
    if proc.returncode:
        raise ValueError("LM Studio 操作失敗，請確認模型或可用記憶體。")


def load(engine,name,ctx=4096,gpu=100):
    global native
    with lock:
        if engine=="cpp":
            if native and native.poll() is None:
                raise ValueError("請先卸載目前的 llama.cpp 模型")
            if name!=DEFAULT["cpp"]:
                raise ValueError("請使用本機 GGUF 別名")
            exe,env=cpp_command()
            ROOT.mkdir(parents=True,exist_ok=True)
            layers="99" if gpu==100 else str(round(32*gpu/100))
            with (ROOT/"kaiwa44-llama.log").open("ab") as log:
                native=subprocess.Popen([exe,"-m",str(GGUF),"--alias",DEFAULT["cpp"],"--host","127.0.0.1",
                    "--port","18086","--api-key",api_key,"-c",str(ctx),"-np","1","-ngl",layers,"--reasoning","off"],
                    env=env,stdout=log,stderr=log,creationflags=hidden)
            for _ in range(300):
                time.sleep(.5)
                if native.poll() is not None:
                    break
                try:
                    if http("cpp","/health",timeout=1).get("status")=="ok":
                        return
                except OSError:
                    pass
            unload(engine,name)
            raise ValueError("llama.cpp 啟動失敗，請檢查模型與 18086 連接埠")
        models=catalog(engine)
        if name not in models:
            raise ValueError("找不到本地模型")
        if models[name]:
            raise ValueError("模型已載入，調整參數前請先卸載")
        if engine=="lm":
            lms("load",name,"--context-length",str(ctx),"--gpu","max" if gpu==100 else str(gpu/100),
                "--parallel","1","--ttl","5400","--yes")
        else:
            http("ollama","/api/generate",dict(model=name,keep_alive="90m",stream=False,
                 options=options(ctx,gpu,name)),timeout=180)


@lru_cache(maxsize=16)
def layers(name):
    info=http("ollama","/api/show",{"model":name})["model_info"]
    return next(int(v) for k,v in info.items() if k.endswith(".block_count"))


def options(ctx,gpu,name):
    return dict(num_ctx=ctx,num_gpu=999 if gpu==100 else round(layers(name)*gpu/100))


def unload(engine,name):
    global native
    with lock:
        if engine=="cpp":
            if not native:
                raise ValueError("只能關閉由本程序啟動的 llama.cpp")
            if native.poll() is None:
                native.terminate()
                native.wait(timeout=20)
            native=None
        elif engine=="lm":
            lms("unload",name)
        else:
            http("ollama","/api/generate",dict(model=name,keep_alive=0,stream=False),timeout=60)


def stream(engine,name,system,text,limit=180,temperature=.45,ctx=4096,gpu=100,stats=None,timeout=100):
    messages=[dict(role="system",content=system),dict(role="user",content=text)]
    if engine=="lm":
        path="/api/v1/chat"
        body=dict(model=name,system_prompt=system,input=text,stream=True,store=False,
                  max_output_tokens=limit,temperature=temperature)
        if "qwen3" in name.lower():
            body["reasoning"]="off"
    elif engine=="cpp":
        path="/v1/chat/completions"
        body=dict(model=name,messages=messages,stream=True,temperature=temperature,max_tokens=limit,
                  stream_options={"include_usage":True},chat_template_kwargs=dict(enable_thinking=False))
    else:
        path="/api/chat"
        body=dict(model=name,messages=messages,stream=True,think=False,keep_alive="90m",
                  options=dict(options(ctx,gpu,name),temperature=temperature,num_predict=limit))
    req=urllib.request.Request(URL[engine]+path,json.dumps(body).encode(),headers(engine))
    with urllib.request.urlopen(req,timeout=timeout) as response:
        for raw in response:
            if engine!="ollama" and not raw.startswith(b"data:"):
                continue
            data=raw.strip() if engine=="ollama" else raw[5:].strip()
            if data==b"[DONE]":
                return
            if not data:
                continue
            item=json.loads(data)
            if "error" in item:
                raise ValueError("模型推論失敗")
            if engine=="lm":
                if item["type"]=="message.delta":
                    yield item["content"]
                if item["type"]=="chat.end":
                    if stats is not None:
                        stats.update(tokens=item["result"]["stats"]["total_output_tokens"])
                    return
            elif engine=="cpp":
                if item.get("usage") and stats is not None:
                    stats.update(tokens=item["usage"]["completion_tokens"])
                for c in item.get("choices",[]):
                    if c.get("delta",{}).get("content"):
                        yield c["delta"]["content"]
            else:
                if item.get("message",{}).get("content"):
                    yield item["message"]["content"]
                if item.get("done"):
                    if stats is not None:
                        stats.update(tokens=item.get("eval_count",0))
                    return
    raise ValueError("Incomplete stream")
