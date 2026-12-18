import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

import practice as api
import learning
import audio_tools
import journey
import accents
import growth
import studio
from types import SimpleNamespace
import coach
import prosody
import numpy as np
from datetime import date, timedelta


class PracticeTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.enterContext(patch.object(api, 'DB', Path(temp.name) / 'practice.db'))
        self.model = self.enterContext(patch.object(api, 'generate', return_value='それから？'))
        self.setup = api.Setup(role='teacher', lang='ja', level='beginner', scene=api.ROLES['teacher'][1][0])
        self.sid = api.begin(self.setup)['id']

    def test_memory_and_correction(self):
        api.reply(self.sid, api.Answer(text='前朝', count=1))
        api.correct(self.sid, 1, api.Answer(text='毎朝', count=3))
        report = api.finish(self.sid)
        self.assertEqual(self.model.call_args.args[1]['answers'], ['毎朝'])
        self.assertEqual(api.finish(self.sid), report)
        with self.assertRaises(HTTPException):
            api.correct(self.sid, 1, api.Answer(text='test', count=3))
        new = api.begin(self.setup)
        api.reply(new['id'], api.Answer(text='はい', count=1))
        prior = self.model.call_args.args[1]['prior']
        self.assertIn('毎朝', prior[0])
        self.assertNotIn('前朝', prior[0])
        self.assertFalse(api.memories('teacher', 'en'))
        self.assertFalse(api.memories('manager', 'ja'))
        api.forget(self.sid)
        self.assertFalse(api.memories('teacher', 'ja'))

    def test_room(self):
        group=["hr","engineer","manager"]
        setup=self.setup.model_copy(update=dict(members=group,role="hr",scene="面試"))
        sid=api.begin(setup)["id"]
        row,lines=api.prepare(sid,api.Answer(text="こんにちは",count=1))
        self.assertEqual(row["order"],["engineer","manager"])
        with patch.object(api,"tokens",side_effect=[iter(["設計です。"]),iter(["いつですか？"])]) as model:
            result=json.loads(list(api.events(row,lines))[-1])
            second={"input":model.call_args.args[0]["content"]}
            self.assertIn("設計です。", second["input"])
        self.assertEqual([r["role"] for r in result["parts"]],row["order"])
        self.assertEqual(api.read(sid)["turns"][1],result["parts"])
        row,_=api.prepare(sid,api.Answer(text="高橋さん",count=3,voices=1))
        self.assertEqual(row["order"],["engineer"])
        api.finish(sid)
        self.assertFalse(api.memories("hr","ja"))
        api.forget(sid)
        with api.database() as db:
            self.assertFalse(db.execute("SELECT * FROM rooms").fetchall())

    def test_invalid_group(self):
        for sample,expected in [(["莉","子","：","納期は？"],"納期は？"),
                                (["莉子","さん、","どうですか？"],"莉子さん、どうですか？")]:
            self.assertEqual("".join(api.spoken_tokens(iter(sample),["sales","hr"])),expected)
        for members in [["teacher"],["teacher","teacher"],["teacher","bad"]]:
            with self.assertRaises(HTTPException):
                api.begin(self.setup.model_copy(update={"members":members}))

    def test_long_session(self):
        for i in range(100):
            api.reply(self.sid, api.Answer(text=f'回答 {i}', count=i*2+1))
        self.assertEqual(len(json.loads(api.record(self.sid)['lines'])), 201)
        self.assertLess(len(self.model.call_args.args[1]['conversation']), 201)
        self.assertIn('回答 100 次', api.finish(self.sid)['report'])
        sample = self.model.call_args.args[1]['answers']
        self.assertEqual((len(sample), sample[0], sample[-1]), (10, '回答 0', '回答 99'))

    def test_each_role(self):
        self.assertEqual(len(set(r[4] for r in api.ROLES.values())), 16)
        for key, role in api.ROLES.items():
            setup = self.setup.model_copy(update={'role': key, 'scene': role[1][0]})
            row = api.begin(setup)
            self.assertEqual(row['text'], role[2])
            api.reply(row['id'], api.Answer(text='こんにちは', count=1))
            self.assertIn(role[3], self.model.call_args.args[0])

    def test_profile_isolation_and_recall(self):
        profile=learning.Profile(note="大阪が好き",style="丁寧に")
        learning.save_profile("teacher","ja",profile)
        self.assertEqual(learning.profile("teacher","ja"),profile.model_dump())
        self.assertEqual(learning.profile("teacher","en")["note"],"")
        self.assertEqual(learning.profile("partner","ja")["note"],"")
        for i in range(7):
            sid=api.begin(self.setup)["id"]
            api.reply(sid,api.Answer(text="空港の切符" if i==0 else "お茶",count=1))
            api.finish(sid)
        self.assertIn("空港の切符","".join(api.memories("teacher","ja","空港")))
        self.assertEqual(len(api.memories("teacher","ja","空港")),4)

    def test_tasks(self):
        for name,(role,title,twist,goals) in learning.MISSIONS.items():
            setup=self.setup.model_copy(update=dict(mission=name,role=role))
            sid=api.begin(setup)["id"]
            for i,(_,example,_) in enumerate(goals):
                result=api.reply(sid,api.Answer(text=example,count=i*2+1))
                if not i:
                    self.assertEqual(self.model.call_args.args[1]["complication"],twist)
            self.assertTrue(result["task"]["complete"],name)
            self.assertFalse(learning.goal(sid,learning.Check(index=0,done=False))["complete"])
            learning.goal(sid,learning.Check(index=0,done=True))
            api.finish(sid)
        self.assertEqual(learning.dashboard()["missions"],8)

    def test_cards_and_deletion(self):
        correction=learning.rewrite(self.sid,learning.Rewrite(text="昨日、会社に行くました。"))
        self.assertIn("昨日、会社に行きました。",correction["text"])
        api.reply(self.sid,api.Answer(text="行くました",count=1))
        suggestion=api.finish(self.sid)["suggestions"][0]
        self.assertIn("行きました",suggestion["back"])
        for _ in range(2):
            learning.add_card(self.sid,learning.Card(**suggestion))
        cards=learning.dashboard()["cards"]
        self.assertEqual(len(cards),1)
        cid=cards[0]["id"]
        self.assertEqual(learning.rate(cid,"again")["due"],str(date.today()))
        for interval in [1,3,7,14,30,30]:
            with api.database() as db:
                db.execute("UPDATE cards SET due=?",(str(date.today()),))
            self.assertEqual(learning.rate(cid,"pass")["due"],str(date.today()+timedelta(days=interval)))
            with self.assertRaises(HTTPException):
                learning.rate(cid,"pass")
        api.forget(self.sid)
        self.assertFalse(learning.dashboard()["cards"])

    def test_pitch_and_silence(self):
        for hz in (100,220,350):
            wave=np.sin(np.arange(16000)*2*np.pi*hz/16000)
            self.assertLess(abs(audio_tools.pitch(wave)["median"]-hz),5)
        with self.assertRaises(HTTPException):
            audio_tools.pitch(np.zeros(16000))

    def test_stream_failure_does_not_save_half_a_turn(self):
        import io
        r=api.record(self.sid)
        with patch.object(api.urllib.request,"urlopen",return_value=io.BytesIO(
                b'data: {"type":"message.delta","content":"ok"}\\n')):
            chunks=list(api.events(r,["hi","test"]))
        self.assertIn("error",json.loads(chunks[-1]))
        self.assertEqual(api.record(self.sid)["lines"],r["lines"])

    def test_journey(self):
        self.assertEqual(len(journey.DAYS),90)
        last=""
        for key,d in journey.DAYS.items():
            self.assertIn(d["actor"],api.ROLES)
            self.assertEqual(len(d["goals"]),3)
            data=self.setup.model_copy(update=dict(role=d["actor"],mission=key))
            start=api.begin(data)
            self.assertEqual(start["text"],d["opening"])
            sid=start["id"]
            for i,(_,line,_) in enumerate(d["goals"]):
                result=api.reply(sid,api.Answer(text=line,count=1+i*2))
                self.assertEqual(self.model.call_args.args[1]["previous_day"],last)
            self.assertTrue(result["task"]["complete"],key)
            api.finish(sid)
            last=line
        itinerary=learning.itinerary()
        self.assertEqual(sum(bool(d.get("won")) for d in itinerary),90)
        api.forget(sid)
        self.assertNotIn("won",learning.itinerary()[-1])

    def test_story_partial_and_retry(self):
        data=self.setup.model_copy(update=dict(role="hr",mission="day1"))
        sid=api.begin(data)["id"]
        api.reply(sid,api.Answer(text="仕事です。",count=1))
        self.assertTrue(learning.itinerary()[0]["active"])
        api.finish(sid)
        self.assertFalse(learning.itinerary()[0]["won"])
        sid=api.begin(data)["id"]
        api.reply(sid,api.Answer(text="一年の仕事です。ホテルに泊まります。",count=1))
        api.finish(sid)
        api.begin(data)
        self.assertTrue(learning.itinerary()[0]["won"])

    def test_accent_keys(self):
        paths={accents.path_for(k,t,s) for k in accents.PROFILES for t in accents.SAMPLES for s in ("strong","light")}
        self.assertEqual(len(paths),36)

    def test_branch_consequences(self):
        for i in range(31,91,5):
            day=journey.DAYS[f"day{i}"]
            for n,(name,effect) in enumerate(day["paths"]):
                setup=self.setup.model_copy(update=dict(role=day["actor"],mission=f"day{i}",branch=n))
                start=api.begin(setup)
                self.assertIn(name,start["text"])
                text="".join(goal[1] for goal in day["goals"])
                api.reply(start["id"],api.Answer(text=text,count=1))
                api.finish(start["id"])
                nxt=api.begin(setup.model_copy(update=dict(mission=f"day{i+4}",branch=None)))
                self.assertIn(effect,nxt["text"])
                self.assertEqual(learning.itinerary()[i+3]["path"],name)

    def test_feedback_and_memory(self):
        api.reply(self.sid,api.Answer(text="行くました",count=1))
        self.model.return_value=json.dumps(dict(severity="major",topic="動詞變化",corrected="行きました",
            casual="行った",business="参りました",reason="test"))
        self.assertIn("丁寧",coach.review(self.sid,1)["reason"])
        self.assertEqual(coach.lesson()["topics"],{"動詞變化":1})
        api.correct(self.sid,1,api.Answer(text="行きました",count=3))
        self.assertEqual(coach.history(self.sid),[])
        api.finish(self.sid)
        coach.update(self.sid,coach.Note(text="日曜日"))
        self.assertEqual(api.memories("teacher","ja"),["日曜日"])
        self.assertEqual(coach.memories("manager","ja"),[])
        coach.update(self.sid,coach.Note(text=""))
        self.assertEqual(api.memories("teacher","ja"),[])
        self.assertEqual(len(coach.memories("teacher","ja")),1)
        api.forget(self.sid)
        self.assertEqual(coach.memories("teacher","ja"),[])

    def test_alignment(self):
        x=np.sin(np.arange(16000)*.1)
        query={"accent_phrases":[{"moras":[dict(text=k,vowel=v,vowel_length=.2)
            for k,v in zip("バーッン","aaqN")]}]}
        result=prosody.analyze(x,x,query)
        self.assertEqual([r["kind"] for r in result["units"]],["短音","長音","促音","撥音"])
        self.assertTrue(all(r["delta"]==0 for r in result["units"]))
        with self.assertRaises(HTTPException):
            prosody.analyze(x,x*0,query)

    def test_growth_and_card(self):
        report=growth.growth()["7"]["now"]
        self.assertTrue(all(a["score"] is None for a in report["axes"]))
        growth.outcome(growth.Outcome(axis=0,fraction=.75))
        growth.vocabulary(learning.Card(front="仕事",back="工作"))
        growth.vocabulary(learning.Card(front="仕事",back="工作、職務"))
        self.assertEqual(growth.growth()["vocab"],1)
        learning.rate(learning.dashboard()["cards"][0]["id"],"pass")
        report=growth.growth()["30"]
        self.assertEqual(report["now"]["axes"][4]["score"],100)
        self.assertEqual(report["now"]["axes"][0]["score"],75)
        self.assertIsNone(report["previous"]["axes"][0]["score"])

    def test_timeline(self):
        params=dict(speedScale=1.2,prePhonemeLength=.1,postPhonemeLength=.1,
                    accent_phrases=[dict(moras=[dict(vowel=c,vowel_length=.15)
                                                 for c in "aiueoN"])])
        timeline=studio.timing(params)
        self.assertEqual([v for t,v in timeline],["","a","i","u","e","o","",""])
        self.assertEqual(timeline,sorted(timeline))
        self.assertLess(timeline[-1][0],1)

    def test_material_timestamps(self):
        chunks=[SimpleNamespace(words=[SimpleNamespace(start=i,end=i+.8,word=w)
            for i,w in enumerate(["明日","です。","こんにちは！","また"])])]
        self.assertEqual(studio.split_words(chunks),[
            dict(text="明日です。",start=0,end=1.8),dict(text="こんにちは！",start=2,end=2.8),
            dict(text="また",start=3,end=3.8)])

    def test_minutes_require_closed_room(self):
        with self.assertRaises(HTTPException):
            studio.minutes(self.sid)
        setup=self.setup.model_copy(update=dict(members=["teacher","engineer"]))
        sid=api.begin(setup)["id"]
        with self.assertRaises(HTTPException):
            studio.minutes(sid)
        row,lines=api.prepare(sid,api.Answer(text="明日",count=1))
        api.save_reply(row,lines,"はい。",[dict(role="teacher",text="はい。")])
        api.finish(sid)
        studio.minutes(sid)
        before=self.model.call_count
        studio.minutes(sid)
        self.assertEqual(before,self.model.call_count)
        api.forget(sid)
        with api.database() as db:
            self.assertFalse(db.execute("SELECT * FROM minutes").fetchall())

    def test_empty_and_stale(self):
        with self.assertRaises(HTTPException):
            api.reply(self.sid, api.Answer(text='hi', count=3))
        self.assertIsNone(api.finish(self.sid)['memory'])
        self.model.assert_not_called()


if __name__ == '__main__':
    unittest.main()
