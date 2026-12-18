"""Loopback-only text generation and reproducible, document-free timing probes."""
import json
import statistics
import time
import urllib.request


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def local(url, body=None, timeout=1):
    req = urllib.request.Request("http://127.0.0.1:" + url,
        None if body is None else json.dumps(body, ensure_ascii=False).encode(),
        {"Content-Type":"application/json"})
    return urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect()).open(req, timeout=timeout)


def ollama_models():
    try:
        with local("11434/api/ps", timeout=.4) as response:
            return {"ollama/"+m["name"]:{"context_length":m.get("context_length")}
                    for m in json.load(response)["models"]}
    except (ValueError, OSError, KeyError, TypeError):
        return {}


def tokens(model, prompt, text, limit=160, disable=True, schema=None):
    messages = [dict(role="system",content=prompt),dict(role="user",content=text)]
    if model.startswith("llama.cpp/"):
        url = "8080/v1/chat/completions"
        body = dict(model=model.split('/',1)[1], messages=messages, temperature=.15, max_tokens=limit,cache_prompt=True,
                    chat_template_kwargs={"enable_thinking":False})
        if schema:
            body["response_format"]={"type":"json_schema","json_schema":{"name":"result","schema":schema}}
    elif model.startswith("ollama/"):
        url = "11434/api/chat"
        body = dict(model=model[7:],messages=messages,think=False,options=dict(temperature=.15,num_predict=limit))
        if schema:
            body["format"]=schema
    else:
        url = "1234/api/v1/chat"
        body = dict(model=model,input=text,system_prompt=prompt,store=False,temperature=.15,max_output_tokens=limit)
        if disable:
            body["reasoning"]="off"
    with local(url,dict(body,stream=True),timeout=240 if limit>200 else 90) as response:
        for raw in response:
            if url.startswith("11434"):
                event=json.loads(raw)
                if "error" in event:
                    raise ValueError("Ollama error")
                chunk=event["message"]["content"]
                if chunk:
                    yield chunk
                if event.get("done"):
                    return
            elif raw.startswith(b"data:"):
                line=raw[5:].strip()
                if line==b"[DONE]":
                    return
                event=json.loads(line)
                if event.get("type")=="chat.end":
                    return
                if event.get("type")=="message.delta":
                    yield event["content"]
                elif event.get("choices"):
                    chunk=event["choices"][0]["delta"].get("content")
                    if chunk:
                        yield chunk
    raise ValueError("Incomplete response")


def probe(model, disable=True):
    samples=[]
    for topic in ("network", "sensor", "memory", "storage"):
        start=time.monotonic()
        reply=tokens(model,"Interview an engineer. Ask one short English question about the baseline. No preamble.",
                     "I reduced "+topic+" latency by 30 percent.",48,disable)
        first=next(reply,"")
        delay=time.monotonic()-start
        output=first+"".join(reply)
        if not output.strip():
            raise ValueError("Empty response")
        samples.append([round(delay*1000),round((time.monotonic()-start)*1000),len(output)])
    return dict(model=model, samples=samples[1:], median=[statistics.median(v) for v in zip(*samples[1:])])


if __name__=="__main__":
    import sys
    print(json.dumps(probe(sys.argv[1])))
