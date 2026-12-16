"""Evidence from dated exercises, sessions and reviews, never formal test scores."""
from datetime import date,timedelta
import json

from fastapi import APIRouter,HTTPException
from pydantic import BaseModel,Field

import practice as p
import learning

router=APIRouter()


class Outcome(BaseModel):
    axis:int=Field(ge=0,le=5)
    fraction:float=Field(ge=0,le=1)


@router.post("/outcome")
def outcome(data:Outcome):
    with p.database() as db:
        db.execute("INSERT INTO outcomes VALUES(?,?,?,1)",(date.today().isoformat(),data.axis,data.fraction))
    return {"ok":True}


@router.post("/vocabulary")
def vocabulary(data:learning.Card):
    if not data.front.strip() or not data.back.strip():
        raise HTTPException(422,"需要日文與解釋")
    with p.database() as db:
        db.execute("""INSERT INTO cards VALUES(NULL,'studio',?,?,0,?)
            ON CONFLICT(sid,front) DO UPDATE SET back=excluded.back""",
            (data.front.strip(),data.back.strip(),date.today().isoformat()))
    return {"ok":True}


def period(db,start,end):
    scores=[[0.,0] for _ in range(6)]
    for axis,points,n in db.execute("""SELECT axis,sum(points),sum(total) FROM outcomes
            WHERE day>=? AND day<? GROUP BY axis""",(start,end)):
        scores[axis]=[points,n]
    for detail, in db.execute("""SELECT detail FROM feedback JOIN sessions ON sid=id
           WHERE created>=? AND created<? AND lang='ja'""",(start,end)):
        severity=json.loads(detail)["severity"]
        if severity!="unclear":
            scores[3][0]+=dict(ok=1,minor=.5,major=0)[severity]
            scores[3][1]+=1
    sessions=turns=0
    for row in db.execute("""SELECT role,lines FROM sessions WHERE lang='ja'
            AND created>=? AND created<? AND report IS NOT NULL""",(start,end)):
        n=len(json.loads(row["lines"]))//2
        turns+=n
        sessions+=1
        if n:
            scores[1][0]+=min(n/5,1)
            scores[1][1]+=1
    return dict(sessions=sessions,turns=turns,axes=[
        dict(score=round(100*pts/n) if n else None,n=n) for pts,n in scores])


@router.get("/growth")
def growth():
    end=date.today()+timedelta(days=1)
    result={}
    with p.database() as db:
        for days in (7,30):
            first=end-timedelta(days=days)
            result[str(days)]=dict(now=period(db,str(first),str(end)),
                                   previous=period(db,str(first-timedelta(days=days)),str(first)))
        result["vocab"]=db.execute("SELECT COUNT(*) FROM cards WHERE sid='studio'").fetchone()[0]
    return result
