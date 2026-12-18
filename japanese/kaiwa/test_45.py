import asyncio
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock,Mock,patch

import audio_tools
import coach
import practice as p


class Recall(unittest.TestCase):
    def setUp(self):
        root=self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(p,"DB",Path(root)/"test.sqlite3"))
        self.enterContext(patch.object(p,"generate",return_value="報告"))
        self.setup=p.Setup(role="teacher",lang="ja",level="beginner",scene=p.ROLES["teacher"][1][0])

    def session(self):
        sid=p.begin(self.setup)["id"]
        p.reply(sid,p.Answer(text="来週は京都へ行く予定です。",count=1))
        p.finish(sid)
        return sid

    def test_automatic_and_isolated(self):
        sid=self.session()
        p.finish(sid)
        notes=p.notes45("teacher","ja")
        self.assertEqual(len(notes["notes"]),1)
        self.assertEqual(notes["notes"][0]["kind"],"待續")
        self.assertFalse(p.notes45("aoi","ja")["notes"])
        self.assertFalse(p.notes45("teacher","en")["notes"])
        data=p.instructions(self.setup.model_dump(),[])[1]
        self.assertIn("京都",data["personal_notes"][0][1])
        p.forget(sid)
        self.assertFalse(p.notes45("teacher","ja")["notes"])

    def test_disabled(self):
        self.session()
        p.change45("teacher","ja",p.Note45(enabled=False))
        sid=self.session()
        self.assertIsNone(p.record(sid)["memory"])
        data=p.instructions(self.setup.model_dump(),[])[1]
        self.assertNotIn("personal_notes",data)
        self.assertEqual(data["prior"],[])
        self.assertEqual(data["profile"],{})
        self.assertEqual(len(p.notes45("teacher","ja")["notes"]),1)

    def test_replace_and_remove(self):
        sid=self.session()
        note=p.notes45("teacher","ja")["notes"][0]
        p.change45("aoi","ja",p.Note45(id=note["id"],body="wrong"))
        self.assertEqual(note,p.notes45("teacher","ja")["notes"][0])
        p.change45("teacher","ja",p.Note45(id=note["id"],body="東京"))
        self.assertEqual("東京",p.notes45("teacher","ja")["notes"][0]["body"])
        coach.update(sid,coach.Note(text=""))
        self.assertFalse(p.notes45("teacher","ja")["notes"])
        self.assertTrue(p.record(sid)["report"])

    def test_workplace(self):
        row=dict(scene="職場｜交期",level="advanced",members=["manager","engineer"],turns=[])
        first=p.room_prompt(row,[],"manager",[],True)[0]
        reply=p.room_prompt(row,[],"manager",[dict(role="engineer",text="報告")],True)[0]
        self.assertIn("制約",first)
        self.assertIn("反論",reply)


class Pause(unittest.IsolatedAsyncioTestCase):
    async def run_vad(self,word):
        data=[]
        ws=SimpleNamespace(url=SimpleNamespace(scheme="ws"),headers={"host":"local","origin":"http://local"},
            query_params={"pause":"adaptive"},accept=AsyncMock(),send_text=AsyncMock(side_effect=data.append),
            send_bytes=AsyncMock(side_effect=data.append),send_json=AsyncMock(side_effect=data.append))
        count=0
        async def receive():
            nonlocal count
            count+=1
            if count>75:
                raise audio_tools.WebSocketDisconnect()
            await asyncio.sleep(.002)
            return bytes(2048)
        ws.receive_bytes=receive
        with patch("faster_whisper.vad.get_vad_model",return_value=Mock()),patch("runtime.recognize",return_value=word),patch.object(audio_tools.Detector,"score",side_effect=lambda x:float(count<=20)):
            await audio_tools.detect(ws,"local")
        return data

    async def test_hesitation(self):
        data=await self.run_vad("えっと…")
        self.assertIn("thinking",data)
        self.assertEqual(data[-1]["pause"],1472)

    async def test_complete(self):
        data=await self.run_vad("お茶です。")
        self.assertNotIn("thinking",data)
        self.assertEqual(data[-1]["pause"],352)

    async def test_uncertain(self):
        data=await self.run_vad("")
        self.assertIsInstance(data[-1],bytes)
