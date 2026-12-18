"""Optional, explicit setup for the two VITS adapters. Never called by the web app."""
import argparse
import hashlib
import importlib.metadata as metadata
import json
from pathlib import Path
import subprocess
import sys
import urllib.request

HERE=Path(__file__).resolve().parent
BASE=HERE.parents[1]/".tmp/kaiwa45"
REVISION="a7e38f93f1ad8d263093ca26ce0dea3fb7080ea2"


def check(path,digest):
    if not path.is_file():
        return False
    with path.open("rb") as file:
        return hashlib.file_digest(file,"sha256").hexdigest()==digest


def obtain(folder,model,name,digest,install):
    dest=BASE/folder/name
    if check(dest,digest):
        return
    if not install or dest.exists():
        raise ValueError(f"Missing or modified model file: {dest}")
    dest.parent.mkdir(parents=True,exist_ok=True)
    part=dest.with_name(dest.name+".part")
    with urllib.request.urlopen(f"https://huggingface.co/{model}/resolve/main/{name}",timeout=180) as res:
        with part.open("wb") as out:
            while chunk:=res.read(1024**2):
                out.write(chunk)
    if not check(part,digest):
        raise ValueError(f"Model revision changed, please verify {part}")
    part.replace(dest)


def setup(install):
    manifest=json.loads((HERE/"voice45-models.json").read_text("utf8"))
    for folder,entry in manifest.items():
        for name,digest in entry["files"].items():
            obtain(folder,entry["model"],name,digest,install)
    code=BASE/"v2"
    if install and not code.exists():
        subprocess.run(["git","clone","--depth","1","--branch","20240821v2",
            "https://github.com/RVC-Boss/GPT-SoVITS.git",str(code)],check=True)
    revision=subprocess.check_output(["git","-C",str(code),"rev-parse","HEAD"],text=True).strip()
    if revision!=REVISION:
        raise ValueError("Unexpected GPT-SoVITS code revision")
    # PyTorch 2.7 no longer re-exports typing.Tuple from torch.nn.functional.
    source=code/"GPT_SoVITS/AR/modules/patched_mha_with_cache.py"
    old=source.read_text("utf8")
    if "# from typing import Callable" in old:
        if not install:
            raise ValueError("Run --install to enable PyTorch 2.7 compatibility")
        source.write_text(old.replace("# from typing import Callable","from typing import Callable"),"utf8")
    libs=BASE/"libs"
    req=HERE/"requirements-vits45.txt"
    have={d.metadata["Name"].lower()+"=="+d.version for d in metadata.distributions(path=[str(libs)])}
    needed=set(req.read_text("utf8").splitlines())-have
    if needed:
        if not install:
            raise ValueError(f"Missing VITS dependencies {sorted(needed)}")
        subprocess.run([sys.executable,"-m","pip","install","--target",str(libs),"--no-deps",*sorted(needed)],check=True)
    print("VITS model file hashes and GPT-SoVITS revision verified")
    if not (BASE/"qwen-0.wav").is_file():
        print("Generate a synthetic Japanese reference with bench45.py qwen before using GPT-SoVITS")


if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--install",action="store_true",help="download missing files into .tmp/kaiwa45")
    setup(cli.parse_args().install)
