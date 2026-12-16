"""V3 practice data. Existing V2 sessions remain readable."""
import json
import re
from datetime import date, timedelta

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

import practice as p
import journey

router = APIRouter()
# Each goal includes an example and lexical hints. Learners can override the estimate.
MISSIONS = {
    "cafe": ("teacher", "咖啡店點餐", "店員告知熱咖啡售完，請客人改選飲品", [
        ("選飲料", "コーヒーをください。", "コーヒー|ラテ|紅茶|お茶|ジュース"),
        ("指定冷熱", "アイスでお願いします。", "アイス|ホット|冷た|温か|あたたか"),
        ("說明內用或外帶", "持ち帰りでお願いします。", "持ち帰|テイクアウト|店内|ここで")]),
    "trip": ("partner", "東京週末約會", "下午可能會下雨，請對方改提室內方案", [
        ("提出時間", "土曜日の午後はどう？", "曜日|午前|午後|時|週末"),
        ("提議地點", "美術館に行こう。", "美術館|映画|公園|水族館|カフェ|博物館"),
        ("確認碰面方式", "駅で待ち合わせよう。", "駅|集合|待ち合わせ|迎え")]),
    "osaka": ("aoi","大阪美食散步","第一家店要排一小時，詢問替代方案",[
        ("選一道菜","たこ焼きが食べたい。","焼き|たこ焼|串カツ|うどん"),
        ("詢問等候時間","何分待ちですか？","待|何分|どれくらい"),
        ("決定下一站","別の店にしよう。","別|他の|次|行こう")]),
    "deadline": ("manager","專案延期協商","客戶堅持週五要看到成果，要求折衷方案",[
        ("交代進度","テスト中です。","完了|進捗|テスト|まで|終わ"),
        ("解釋風險","不具合が原因です。","不具合|問題|原因|遅れ|ため"),
        ("承諾新期限","金曜日までに提出します。","曜日|日まで|週|明日|本日")]),
    "code": ("engineer","程式碼審查","發現舊版本可能不相容，要求回退計畫",[
        ("說明變更","処理を変更しました。","変更|修正|追加"),
        ("說明測試","単体テストを実施しました。","テスト|検証|確認"),
        ("提出回退方案","旧版に戻せます。","戻|切り戻|ロールバック|復元")]),
    "quote": ("client","客戶議價","預算突然減少兩成，詢問能否縮小範圍",[
        ("確認需求","どの機能が必要ですか？","必要|機能|要件"),
        ("說明價格","十万円です。","円|価格|料金|費用"),
        ("提出替代方案","機能を減らす案があります。","代わり|減ら|案|割引|調整")]),
    "interview": ("hr","日本軟體工程師面試","追問一個失敗案例和從中學到的事",[
        ("自我介紹","陳と申します。","申します|名前|といいます|と言います|出身"),
        ("描述經驗","開発を担当しました。","経験|担当|開発|設計"),
        ("說明收穫","協力の大切さを学びました。","学|教訓|改善|気づ")]),
    "exchange": ("emily","交換學習心得","請學員舉一個最近用錯日文的例子",[
        ("學習動機","日本で働きたいです。","たい|ため|好き|から"),
        ("描述困難","敬語が難しいです。","難し|苦手|大変"),
        ("反問對方","そちらはどうですか？","どう|何|ですか|ますか")])
}
STEPS = [1, 3, 7, 14, 30]
ERRORS = [
    ("行くました", "行きました", "いく 的丁寧過去式"),
    ("食べるました", "食べました", "食べる 的丁寧過去式"),
    ("昨日は楽しいでした", "昨日は楽しかったです", "い形容詞的過去式"),
    ("すいませんでしたです", "すみませんでした", "避免重複使用丁寧語尾"),
    ("飲むました", "飲みました", "飲む 的丁寧過去式"),
]


def profile(role, lang):
    with p.database() as db:
        row = db.execute("SELECT note,style FROM profiles WHERE role=? AND lang=?", (role,lang)).fetchone()
    return dict(row) if row else {"note":"","style":""}


class Profile(BaseModel):
    note: str = Field(max_length=240)
    style: str = Field(max_length=120)


@router.get("/profile/{role}/{lang}")
def get_profile(role: str, lang: str):
    return profile(role,lang)


@router.post("/profile/{role}/{lang}")
def save_profile(role: str, lang: str, data: Profile):
    if role not in p.ROLES or lang not in ("ja","en"):
        raise HTTPException(400)
    with p.database() as db:
        db.execute("INSERT OR REPLACE INTO profiles VALUES (?,?,?,?)",(role,lang,data.note,data.style))
    return data


@router.get("/journey")
def itinerary():
    with p.database() as db:
        state=journey.progress(db)
    return [dict(key=k, title=d["title"], actor=d["actor"], env=d["env"],
                 chapter=d.get("chapter"), branches=[v[0] for v in d.get("paths",[])] if k==d.get("root") else [],
                 path=journey.routes.route(journey.DAYS,k,state,state.get(k,{}).get("decision"))[0],
                 goals=[g[0] for g in d["goals"]], **state.get(k,{}))
            for k,d in journey.DAYS.items()]


@router.get("/missions")
def missions():
    return {k:dict(role=v[0], title=v[1], goals=[g[0] for g in v[3]]) for k,v in MISSIONS.items()}


def task(sid, lines):
    with p.database() as db:
        row = db.execute("SELECT * FROM tasks WHERE sid=?", (sid,)).fetchone()
    if not row:
        return None
    story=row["name"] in journey.DAYS
    _, title, twist, goals = journey.spec(row["name"]) if story else MISSIONS[row["name"]]
    overrides = json.loads(row["overrides"])
    spoken = "\n".join(lines[1::2])
    items = [dict(goal=g, example=e, done=overrides.get(str(i),bool(re.search(pattern,spoken))))
             for i,(g,e,pattern) in enumerate(goals)]
    return dict(id=row["name"], title=title, items=items, twist=twist if spoken else "",
                complete=bool(spoken) and all(i["done"] for i in items))


class Check(BaseModel):
    index: int = Field(ge=0, le=2)
    done: bool


@router.post("/goal/{sid}")
def goal(sid: str, data: Check):
    session = p.record(sid)
    with p.database() as db:
        row = db.execute("SELECT overrides FROM tasks WHERE sid=?", (sid,)).fetchone()
        if not row or session["report"]:
            raise HTTPException(409)
        values = json.loads(row[0])
        values[str(data.index)] = data.done
        db.execute("UPDATE tasks SET overrides=? WHERE sid=?", (json.dumps(values),sid))
    return task(sid,json.loads(session["lines"]))


def suggestions(lines):
    return [dict(front=s, back=s.replace(err,fix)+" · "+note)
            for err,fix,note in ERRORS for s in lines[1::2] if err in s][:10]


class Card(BaseModel):
    front: str = Field(min_length=1,max_length=400)
    back: str = Field(min_length=1,max_length=600)


class Rewrite(BaseModel):
    text: str = Field(min_length=1,max_length=400)


@router.post("/rewrite/{sid}")
def rewrite(sid: str, data: Rewrite):
    row = p.record(sid)
    language = "日語" if row["lang"]=="ja" else "英語"
    if row["lang"] == "ja":
        matches = suggestions(["", data.text])
        if matches:
            return {"text": matches[0]["back"]}
    prompt = f"你是{language}校對老師。保留原意、時態、語氣與主詞，僅修正必要的語法錯誤，不得加入未提及的意願或情節。給一個自然的{language}改寫，再用繁體中文簡短解釋。原句正確時請肯定，若有歧義請指出，不要猜測。只回覆兩行純文字。"
    return {"text":p.generate(prompt,dict(scene=row["scene"],sentence=data.text))}


@router.post("/cards/{sid}")
def add_card(sid: str, data: Card):
    with p.database() as db:
        if not db.execute("SELECT 1 FROM sessions WHERE id=?",(sid,)).fetchone():
            raise HTTPException(404)
        db.execute("""INSERT INTO cards VALUES(NULL,?,?,?,0,?)
          ON CONFLICT(sid,front) DO UPDATE SET back=excluded.back""",
                   (sid,data.front,data.back,date.today().isoformat()))
    return {"ok":True}


@router.post("/rate/{cid}/{rating}")
def rate(cid: int, rating: str):
    with p.database() as db:
        row = db.execute("SELECT * FROM cards WHERE id=?", (cid,)).fetchone()
        if not row:
            raise HTTPException(404)
        if rating=="delete":
            db.execute("DELETE FROM cards WHERE id=?", (cid,))
            return {"ok":True}
        if rating not in ("again","pass") or row["due"]>date.today().isoformat():
            raise HTTPException(409,"尚未到複習時間")
        stage = min(row["stage"]+1,len(STEPS)) if rating=="pass" else 0
        due = date.today()+timedelta(days=STEPS[stage-1] if stage else 0)
        db.execute("UPDATE cards SET stage=?,due=? WHERE id=?", (stage,due.isoformat(),cid))
        if row["sid"]=="studio":
            db.execute("INSERT INTO outcomes VALUES(?,4,?,1)",(str(date.today()),int(rating=="pass")))
    return {"due":due.isoformat()}


@router.get("/dashboard")
def dashboard():
    with p.database() as db:
        rows=db.execute("SELECT id,created,lines,role,report FROM sessions ORDER BY rowid DESC").fetchall()
        cards=[dict(r) for r in db.execute("SELECT * FROM cards ORDER BY due,id")]
        tasks={r[0] for r in db.execute("SELECT sid FROM tasks")}
    days={}
    total=completed=0
    for row in rows:
        lines=json.loads(row["lines"])
        day=row["created"][:10]
        days[day]=days.get(day,0)+len(lines)//2
        total+=len(lines)//2
        if row["id"] in tasks and row["report"] and task(row["id"],lines)["complete"]:
            completed+=1
    return dict(turns=total, days=days, missions=completed, cards=cards, today=date.today().isoformat(),
                sessions=sum(bool(r["report"]) for r in rows))
