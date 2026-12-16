"""Expose generated listening sets only, never mount the private directory."""
import json
import re
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

router = APIRouter()
ROOT = Path.home() / ".peakline"


def libraries():
    folders = {"recordings": ROOT / "listening"}
    for folder in sorted((ROOT / "lessons").glob("*")):
        if re.fullmatch(r"[a-f0-9]{32}", folder.name):
            folders["lesson-" + folder.name] = folder
    for folder in sorted((ROOT / "interviews").glob("*")):
        if re.fullmatch(r"[\w-]+", folder.name):
            folders["interview-" + folder.name] = folder
    for key, folder in folders.items():
        audio = folder / "audio"
        index = audio / "practice-data.js"
        if index.is_file() and index.resolve().is_relative_to(ROOT.resolve()):
            yield key, audio


def manifest(audio):
    # Legacy exports use a JavaScript assignment. Decode the JSON only.
    raw = (audio / "practice-data.js").read_text(encoding="utf-8-sig")
    return json.loads(raw.strip().removeprefix("window.PRACTICE = ").removesuffix(";"))


@router.post("/studio/listening")
def catalog():
    sets = []
    for key, audio in libraries():
        try:
            data = manifest(audio)
            data["id"] = key
            sets.append(data)
        except (OSError, ValueError, TypeError):
            continue
    return sets


class Clip(BaseModel):
    library: str = Field(max_length=300)
    file: str = Field(max_length=600)


@router.post("/studio/listening/clip")
def clip(request: Clip):
    return FileResponse(clip_path(request), media_type="audio/mpeg")


def clip_path(request: Clip):
    audio = dict(libraries()).get(request.library)
    if audio is not None:
        files = {track["file"] for group in manifest(audio)["tracks"].values() for track in group.values()}
        if request.file in files:
            path = (audio.parent / request.file).resolve()
            if (path.suffix.lower() == ".mp3" and path.is_relative_to(audio.resolve())
                    and path.is_relative_to(ROOT.resolve()) and path.is_file()):
                return path
    raise HTTPException(404, "找不到此練習音檔。")
