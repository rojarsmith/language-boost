"""Provider selection, model lifecycle and failover for Kaiwa."""
import atexit
import json
import os
import re
import subprocess
import threading
from http.client import HTTPException as ProtocolError
import time
from pathlib import Path
from typing import Literal

from fastapi import APIRouter,HTTPException
from pydantic import BaseModel,Field

import audio_tools
import engines
import runtime

router=APIRouter()
Engine=Literal["lm","cpp","ollama"]
base=Path(os.getenv("LOCALAPPDATA",Path.home()))/"Kaiwa"
CONFIG=Path(os.getenv("KAIWA_DB",base/"practice.sqlite3")).with_suffix(".engines.json")


class Settings(BaseModel):
    primary:Engine="lm"
    fallback:bool=True
    ctx:Literal[2048,4096,8192,16384]=4096
    gpu:int=Field(default=85,ge=1,le=100)
    reserve:bool=True
    models:dict[Engine,str]=Field(default_factory=lambda:engines.DEFAULT.copy())


def read():
    try:
        result=Settings.model_validate_json(CONFIG.read_text("utf-8"))
        if set(result.models)==set(engines.URL):
            return result
    except (ValueError,OSError):
        pass
    return Settings()


config=read()
status={"active":None,"reason":""}
cooldown={}
guard=threading.RLock()
running=0
managed=set()
ratios={}


def prepare():
    key=config.primary
    name=config.models[key]
    try:
        if key!="cpp":
            try:
                models=engines.catalog(key)
            except OSError:
                if key=="lm":
                    engines.lms("server","start","--port","1234")
                else:
                    subprocess.Popen(["ollama","serve"],creationflags=engines.hidden)
                for _ in range(20):
                    time.sleep(.5)
                    if available(key):
                        break
                models=engines.catalog(key)
            if models.get(name):
                return
        ratio=gpu_ratio()
        if not CONFIG.exists() and "KAIWA_GPU" in os.environ:
            ratio=min(100,max(1,round(float(os.environ["KAIWA_GPU"])*100)))
        engines.load(key,name,config.ctx,ratio)
        managed.add((key,name))
        ratios[key,name]=ratio
    except (OSError,ValueError,KeyError,ProtocolError,subprocess.SubprocessError) as exc:
        print("Primary model unavailable:",exc,flush=True)
        status.update(reason="啟動模型失敗，請檢查引擎與裝置")


def cleanup():
    if engines.native is not None:
        engines.unload("cpp",engines.DEFAULT["cpp"])


atexit.register(cleanup)


def available(key):
    try:
        return engines.catalog(key)
    except (OSError,KeyError,TypeError,ValueError,ProtocolError):
        return {}


def dispatch(prompt,content,limit):
    global running
    with guard:
        current=config
        running+=1
    keys=[current.primary]
    if current.fallback:
        keys.extend(k for k in engines.URL if k!=current.primary)
    keys.sort(key=lambda k:cooldown.get(k,0)>time.monotonic())
    failed=[]
    try:
        for key in keys:
            name=current.models[key]
            emitted=False
            try:
                models=available(key) if key=="ollama" or key!=current.primary else {}
                if key=="ollama" and name not in models:
                    raise ValueError("Local model unavailable")
                if key!=current.primary:
                    if not models.get(name):
                        # No automatic downloads or surprise launch of a second large model.
                        if key=="cpp" or name!=engines.DEFAULT[key] or name not in models:
                            continue
                        mem=audio_tools.telemetry()
                        if mem.get("total",0)-mem.get("used",0)<7000:
                            continue
                ratio=ratios.get((key,name),current.gpu)
                if key=="ollama" and not models.get(name):
                    ratio=gpu_ratio()
                    ratios[key,name]=ratio
                for part in engines.stream(key,name,prompt,content,limit,ctx=current.ctx,gpu=ratio,timeout=45):
                    if not part:
                        continue
                    if not emitted:
                        status.update(active=key,reason="" if key==current.primary else "主引擎暫時無法使用，改由備援回覆")
                    emitted=True
                    yield part
                if not emitted:
                    raise ValueError("empty")
                cooldown.pop(key,None)
                return
            except (OSError,ValueError,KeyError,TypeError,IndexError,ProtocolError) as exc:
                cooldown[key]=time.monotonic()+30
                failed.append(key)
                if emitted:
                    raise ValueError("interrupted after first token") from exc
        status.update(active=None,reason="無法連線 · "+", ".join(failed))
        raise ValueError("No provider available")
    finally:
        with guard:
            running-=1


def reports():
    folder=Path(__file__).parent/"benchmarks"
    files={f.name:f for base in (engines.ROOT,folder) for f in base.glob("kaiwa44-bench-*.json")}
    for name in sorted(files,reverse=True)[:12]:
        try:
            report=json.loads(files[name].read_text("utf-8"))
            results=[]
            for key,row in report["engines"].items():
                if not row.get("duration") or key not in engines.URL:
                    continue
                results.append(dict(provider=key,owner=row.get("owner") or ("LM Studio API" if key=="lm" else key),
                    summary=row["summary"],load=row["load_ms"],duration=row["duration"],
                    errors=len(row["errors"]),samples=len(row["rows"])))
            if len(results)==len(engines.URL):
                yield dict(name=name[14:-5],seconds=report["seconds"],model=report["sha256"][:12],
                           hardware=report["hardware"]["name"],results=results)
        except (OSError,ValueError,KeyError,TypeError,AttributeError):
            continue


@router.get("/engines")
def state():
    return dict(reports=list(reports())[:3],owner=engines.owner(),settings=config.model_dump(),status=status,gpu=audio_tools.telemetry(),asr=runtime.device,
                running=running,managed=list(managed),models={k:available(k) for k in engines.URL})


@router.post("/engines")
def update(data:Settings):
    save(data)
    return state()


def validate(data):
    if set(data.models)!=set(engines.URL):
        raise HTTPException(422,"缺少引擎")
    for key,name in data.models.items():
        if not re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_./:@+-]{0,190}",name) or ".." in name:
            raise HTTPException(422,"無效的模型名稱")
        if name!=engines.DEFAULT[key] and name!=config.models[key] and name not in available(key):
            raise HTTPException(422,"只能使用本機已安裝模型")
    if running:
        raise HTTPException(409,"正在回覆，請稍後切換")


def save(data):
    global config
    with guard:
        validate(data)
        CONFIG.parent.mkdir(parents=True,exist_ok=True)
        temp=CONFIG.with_suffix(".tmp")
        temp.write_text(data.model_dump_json(),encoding="utf-8")
        temp.replace(CONFIG)
        config=data
        cooldown.clear()
        status.update(active=None,reason="")


@router.post("/engines/activate")
def activate(data:Settings):
    with guard:
        validate(data)
        result=load_model(data.primary,data)
        save(data)
        return result


def load_model(key,settings):
    name=settings.models[key]
    ratio=gpu_ratio(settings)
    try:
        engines.load(key,name,settings.ctx,ratio)
    except (OSError,ValueError,KeyError,RuntimeError,ProtocolError,subprocess.SubprocessError) as exc:
        raise HTTPException(503,"載入失敗，請確認服務、模型及可用顯存。"+str(exc)[:130]) from exc
    managed.add((key,name))
    ratios[key,name]=ratio
    cooldown.clear()
    return dict(message=f"已載入 {name}，請求 GPU 分擔比例 {ratio}%")


def gpu_ratio(settings=None):
    settings=settings or config
    mem=audio_tools.telemetry()
    if not settings.reserve or not mem.get("total"):
        return settings.gpu
    free=mem["total"]-mem["used"]
    reserve=1200 if runtime.device=="cuda" else 3400
    # Conservative weight budget for the default 9B Q4 model.
    return min(settings.gpu,max(1,int((free-reserve)*100/6600)))


@router.post("/engines/{key}/{action}")
def operate(key:Engine,action:Literal["load","unload","probe","bench"]):
    name=config.models[key]
    try:
        if action in ("load","unload"):
            with guard:
                name=config.models[key]
                if running:
                    raise HTTPException(409,"正在回覆，請稍後操作")
                if action=="load":
                    return load_model(key,config)
                if (key,name) not in managed:
                    raise HTTPException(409,"只卸載本次由聲日和載入的模型")
                engines.unload(key,name)
                managed.discard((key,name))
                ratios.pop((key,name),None)
                return dict(message="已卸載")
        if action=="probe":
            models=engines.catalog(key)
            if name not in models:
                raise ValueError("model unavailable")
            return dict(message="已連線 · "+("模型已載入" if models[name] else "模型待機"))
        if not available(key).get(name):
            raise HTTPException(409,"請先載入此引擎的模型")
        import compare44
        with guard:
            if running:
                raise HTTPException(409,"正在回覆，請稍後測試")
            sample=compare44.fixture(compare44.LINES[0])
            runtime.recognize(sample,"ja")
            rows=[compare44.measure(key,name,sample,[],config.ctx,ratios.get((key,name),config.gpu)) for _ in range(5)]
        return dict(message="完成五次暖機後測量",summary=compare44.summarize(rows),sample=rows[-1])
    except (OSError,ValueError,KeyError,RuntimeError,ProtocolError,subprocess.SubprocessError) as exc:
        raise HTTPException(503,"請確認本機服務、模型及可用顯存。"+str(exc)[:130]) from exc
