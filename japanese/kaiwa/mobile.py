"""Optional second listener, private IPv4 + TLS + one-time pairing.

The local controller remains on loopback. No inbound firewall or trust-store edits.
"""
import datetime as dt
import hashlib
import ipaddress
import os
from pathlib import Path
import secrets
import socket
import threading
import time

import uvicorn
from fastapi import APIRouter,HTTPException,Request,Response
from fastapi.responses import HTMLResponse,FileResponse
from pydantic import BaseModel,Field

import providers

router=APIRouter()
port=int(os.getenv("KAIWA_TLS_PORT","8768"))
directory=providers.CONFIG.parent/"kaiwa-tls"
listener=None
address=""
issued=""
expires=0
attempts=0
devices={}
mutex=threading.RLock()
application=None
cookie="__Host-kaiwa"
test=os.getenv("KAIWA_TEST_LOOPBACK")=="1"
networks=tuple(ipaddress.ip_network(n) for n in ("10.0.0.0/8","172.16.0.0/12","192.168.0.0/16"))


def addresses():
    if test:
        return ["127.0.0.1"]
    return sorted({ip for ip in socket.gethostbyname_ex(socket.gethostname())[2]
                   if any(ipaddress.ip_address(ip) in net for net in networks)})


def certificates(ip):
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes,serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.x509.oid import NameOID,ExtendedKeyUsageOID
    directory.mkdir(parents=True,exist_ok=True)
    root=directory/(ip+".cer")
    cert=directory/(ip+".pem")
    key=directory/(ip+".key")
    now=dt.datetime.now(dt.timezone.utc)
    if root.exists() and key.exists() and cert.exists():
        leaf=x509.load_pem_x509_certificate(cert.read_bytes())
        if (leaf.not_valid_after_utc>now+dt.timedelta(days=1) and
                any(isinstance(ext.value,x509.AuthorityKeyIdentifier) for ext in leaf.extensions)):
            return cert,key,root
    ca=ec.generate_private_key(ec.SECP256R1())
    pair=ec.generate_private_key(ec.SECP256R1())
    def make(subject,issuer,public,is_ca):
        return (x509.CertificateBuilder()
                .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,subject)]))
                .issuer_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,issuer)]))
                .public_key(public).serial_number(x509.random_serial_number())
                .not_valid_before(now-dt.timedelta(minutes=5))
                .not_valid_after(now+dt.timedelta(days=180 if is_ca else 175))
                .add_extension(x509.BasicConstraints(ca=is_ca,path_length=0 if is_ca else None),True)
                .add_extension(x509.SubjectKeyIdentifier.from_public_key(public),False)
                .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca.public_key()),False)
                .add_extension(x509.KeyUsage(not is_ca,False,False,False,False,is_ca,is_ca,False,False),True))
    name="Kaiwa "+ip
    authority=make(name,name,ca.public_key(),True).sign(ca,hashes.SHA256())
    leaf=(make(ip,name,pair.public_key(),False)
          .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address(ip))]),False)
          .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]),False)
          .sign(ca,hashes.SHA256()))
    root.write_bytes(authority.public_bytes(serialization.Encoding.DER))
    cert.write_bytes(leaf.public_bytes(serialization.Encoding.PEM))
    key.write_bytes(pair.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,
                                       serialization.NoEncryption()))
    # Never persist the CA signing key.
    return cert,key,root


def permitted(request):
    token=request.cookies.get(cookie,"")
    return devices.get(token,0)>time.time()


def allowed_path(path):
    return not path.startswith(("/engines","/lan","/benchmark","/release","/runtime","/gpu","/prime"))


def origin_ok(request):
    return (address and listener and listener.started and not listener.should_exit
            and request.headers.get("host")==address
            and request.headers.get("origin","https://"+address)=="https://"+address)


def gate(request):
    if not origin_ok(request) or not allowed_path(request.url.path):
        return Response(status_code=403)
    if request.url.path=="/pair" or permitted(request):
        return None
    if request.url.path=="/" and request.method=="GET":
        return HTMLResponse(PAGE,headers={"Cache-Control":"no-store","X-Frame-Options":"DENY"})
    return Response(status_code=401)


class Address(BaseModel):
    ip:str


class Code(BaseModel):
    code:str=Field(pattern=r"^[0-9]{8}$")


@router.get("/lan")
def state():
    active=bool(listener and listener.started and not listener.should_exit)
    root=directory/(address.split(":")[0]+".cer")
    return dict(ips=addresses(),url="https://"+address if active else "",
                devices=sum(t>time.time() for t in list(devices.values())),
                fingerprint=hashlib.sha256(root.read_bytes()).hexdigest() if active else "")


@router.get("/lan/certificate")
def certificate():
    if not state()["url"]:
        raise HTTPException(409)
    return FileResponse(directory/(address.split(":")[0]+".cer"),filename="Kaiwa.cer",
                        media_type="application/pkix-cert")


@router.post("/lan/start")
def start(data:Address):
    global listener,address
    with mutex:
        if data.ip not in addresses() or state()["url"]:
            raise HTTPException(409,"請選擇本機私有網路位址，或先停止原連線")
        cert,key,_=certificates(data.ip)
        address=f"{data.ip}:{port}"
        config=uvicorn.Config(application,host=data.ip,port=port,ssl_certfile=str(cert),
                              ssl_keyfile=str(key),lifespan="off",proxy_headers=False,access_log=False)
        listener=uvicorn.Server(config)
        worker=threading.Thread(target=listener.run,daemon=True)
        worker.start()
        for _ in range(100):
            if listener.started:
                return state()
            if not worker.is_alive():
                break
            time.sleep(.05)
        listener.should_exit=True
        raise HTTPException(503,"無法啟用 HTTPS，請確認連接埠可用")


@router.post("/lan/code")
def code():
    global issued,expires,attempts
    with mutex:
        if not state()["url"]:
            raise HTTPException(409)
        issued=f"{secrets.randbelow(10**8):08d}"
        expires=time.monotonic()+120
        attempts=0
        return {"code":issued}


@router.post("/lan/{action}")
def stop(action:str):
    global issued
    if action not in ("stop","revoke"):
        raise HTTPException(404)
    with mutex:
        devices.clear()
        issued=""
        if action=="stop" and listener:
            listener.should_exit=True
        return state()


@router.post("/pair")
def pair(data:Code,request:Request,response:Response):
    global issued,attempts
    with mutex:
        if request.url.scheme!="https" or not origin_ok(request) or not issued or attempts>=5 or time.monotonic()>expires:
            raise HTTPException(403)
        attempts+=1
        if not secrets.compare_digest(issued,data.code):
            raise HTTPException(403)
        issued=""
        token=secrets.token_urlsafe(32)
        devices[token]=time.time()+86400
        response.set_cookie(cookie,token,max_age=86400,secure=True,httponly=True,samesite="strict",path="/")
        return {"ok":True}


PAGE="""<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>聲日和 · 裝置配對</title><style>
body{font:17px system-ui;background:#f6f4ee;color:#17453b;margin:14vh auto;width:min(85%,380px)}
input,button{padding:14px;width:100%;box-sizing:border-box;font:inherit;border-radius:16px;border:1px solid #c4d6ce}
input{letter-spacing:6px;text-align:center}button{background:#17453b;color:white;margin-top:14px}</style>
<small>KAIWA　/　04.4</small><h1>連接這台電腦</h1><p>請在電腦的「引擎與裝置」產生一次性配對碼。</p>
<form><input required pattern="[0-9]{8}" maxlength="8" autocomplete="one-time-code" inputmode="numeric" aria-label="八位數配對碼">
<button>配對並開啟練習</button></form><p id="msg"></p>
<script>document.querySelector('form').onsubmit=async e=>{
e.preventDefault();const r=await fetch('/pair',{method:'POST',headers:{'X-Kaiwa':'1','Content-Type':'application/json'},
body:JSON.stringify({code:document.querySelector('input').value})});
if(r.ok)location.reload();else document.querySelector('#msg').textContent='無法配對，請核對或重新產生配對碼。';};</script></html>"""
