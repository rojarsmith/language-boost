"""Local interview lessons using Peakline's existing models and Context Lab's browser modules."""
from pathlib import Path
from typing import Annotated, Literal
import json

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

import career
import preparation
from preparation import fields

router=APIRouter(prefix="/studio/context")
FRONT=Path(__file__).resolve().parents[2]/"web-app"/"frontend"


@router.get("/catalog")
def catalog():
    lessons=json.loads((FRONT/"curriculum.json").read_text(encoding="utf8"))["lessons"]
    return [l for l in lessons if l.get("language")=="en" and l.get("track")=="interview"]


@router.get("/{name}")
def module(name:Literal["ai.js","log-import.js","logs.js"]):
    return FileResponse(FRONT/name,media_type="text/javascript")


Text=Annotated[str,Field(min_length=1,max_length=1200)]


class Batch(BaseModel):
    texts:list[Text]=Field(min_length=1,max_length=24)


@router.post("/embed")
def embeddings(item:Batch):
    return [v.tolist() for v in career.embed(item.texts,"query: ")]


class Task(BaseModel):
    task:Literal["review","compare","lesson"]
    model:Text
    question:Text
    refs:list[Text]=Field(default_factory=list,max_length=4)


LEVEL=fields("listen","answer","quiz","correct","wrong1","wrong2","followup")
WORD=fields("term","definition","example")
LESSON=fields("titleZh","tipZh",basic=LEVEL,advanced=LEVEL,word1=WORD,word2=WORD,
              grammar=dict(type="string"),example=dict(type="string"),probe=dict(type="string"),
              transfer=dict(type="string"),feedback=dict(type="string"))
CATEGORIES=["technical","behavioral","warmup","setup","background","incomplete","statement"]
REVIEW=fields(category=dict(type="string",enum=CATEGORIES),reasonZh=dict(type="string"))
COMPARE=fields(match=dict(type="integer"),reasonZh=dict(type="string"))


def process(item,disable):
    def ask(prompt,schema,limit):
        return preparation.generate(item,prompt,
            dict(question=item.question,references=[dict(number=i,text=t) for i,t in enumerate(item.refs,1)]),
            limit,disable,schema)
    if item.task=="review":
        obj=ask("""Classify an English interview excerpt. Keep questions about technical work, personal
experience and casual warmups. Setup means device checks or logistics. Keep specific questions when unsure.
Return {"category":"technical|behavioral|warmup|setup|background|incomplete|statement","reasonZh":"短繁中理由"}.""",REVIEW,240)
        if obj.get("category") not in CATEGORIES:
            raise HTTPException(502,"分類格式不符，請重試。")
        return dict(noise=obj["category"] not in CATEGORIES[:3],reasonZh=preparation.short(obj.get("reasonZh")))
    if item.task=="compare":
        obj=ask("""You are deduplicating a list of interview QUESTIONS. Compare wording and meaning only.
Each numbered reference is another QUESTION, not an answer. Do not solve the questions.
Return the number of the paraphrase with identical intent, constraints, polarity, numbers and technology.
For example "How do you test X?" versus reference 1 "How do you verify X?" means match 1.
Only use 0 if there is no equivalent question. A different condition or merely related topic is different.
Output JSON with integer match and reasonZh (繁體中文，限二十字).""",COMPARE,240)
        match=obj.get("match")
        if type(match)!=int or not 0<=match<=len(item.refs):
            raise HTTPException(502,"比對結果無效，請重試。")
        return dict(match=match,reasonZh=preparation.short(obj.get("reasonZh")))
    return ask("""Create two English speaking drills about this exact interview question. Preserve all
constraints and intent. Use hypothetical first-person answers, no invented CV, employer or results.
Only titleZh and tipZh in Traditional Chinese (Taiwan). All other fields in English.
Return {"titleZh":"短標題","tipZh":"答題策略","basic":{"listen":"simple rephrased interview question",
"answer":"A2-B1 sample, 20-35 words","quiz":"question about one explicit fact in the answer?",
"correct":"right choice","wrong1":"plausible false choice","wrong2":"different false choice",
"followup":"related question?"},"advanced":{"listen":"different phrasing preserving intent",
"answer":"B2-C1 sample with reasoning, 45-75 words","quiz":"comprehension question?",
"correct":"right choice","wrong1":"false choice","wrong2":"different false choice","followup":"deeper probe?"},
"word1":{"term":"useful phrase","definition":"plain English","example":"example sentence"},
"word2":{"term":"another phrase","definition":"plain English","example":"example sentence"},
"grammar":"explain an actual phrase","example":"quote the sentence","probe":"third followup?",
"transfer":"new speaking scenario","feedback":"self-check question?"}. No option labels. Keep concise.""",LESSON,1550)
