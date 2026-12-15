"""Per-browser report archive outside the web root and repository."""
import json
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel


DATABASE = Path.home() / ".peakline" / "reports.sqlite3"


class Archive(BaseModel):
    profile: UUID
    action: Literal["list", "save", "delete", "read"]
    id: UUID | None = None
    report: dict | None = None


def archive(request: Archive):
    profile, key = str(request.profile), str(request.id)
    if request.action != "list" and not request.id:
        raise HTTPException(400)
    try:
        DATABASE.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(DATABASE)) as db, db:
            db.execute("""CREATE TABLE IF NOT EXISTS reports(
                profile TEXT, id TEXT, summary TEXT, body TEXT, PRIMARY KEY(profile,id))""")
            if request.action == "list":
                return [json.loads(row[0]) for row in db.execute(
                    "SELECT summary FROM reports WHERE profile=?", (profile,))]
            if request.action == "read":
                row = db.execute("SELECT body FROM reports WHERE profile=? AND id=?",
                                 (profile, key)).fetchone()
                if not row:
                    raise HTTPException(404, "找不到這份報告。")
                return json.loads(row[0])
            if request.action == "delete":
                db.execute("DELETE FROM reports WHERE profile=? AND id=?", (profile, key))
            else:
                report = request.report or {}
                if report.get("id") != key or not isinstance(report.get("stats"), dict):
                    raise HTTPException(400)
                summary = {field: report.get(field) for field in
                           ("id", "role", "title", "date", "ended", "level", "stats")}
                db.execute("INSERT OR REPLACE INTO reports VALUES(?,?,?,?)",
                           (profile, key, json.dumps(summary), json.dumps(report)))
            return {"ok": True}
    except (OSError, sqlite3.Error) as exc:
        raise HTTPException(500, "無法存取本機報告，請檢查磁碟空間及權限。") from exc
