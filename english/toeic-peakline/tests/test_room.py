import io
import unittest
import zipfile
from unittest.mock import patch

from pydantic import ValidationError

import room


class PanelTests(unittest.TestCase):
    @patch("room.studio_tools.loaded", return_value={"fixture":{"context_length":4096}})
    @patch("room.coach.generate", return_value="Rachel: What happened?")
    def test_relationship_scope(self, generate, loaded):
        self.item.relationship=room.Relationship(speaker="Rachel",lane="meeting",visits=3,memories=["promise: bring coffee"])
        for mode,speaker,expected in [("interview","Rachel",False),("social","Rachel",False),
                                      ("meeting","Grace",False),("meeting","Rachel",True)]:
            self.item.mode=mode
            self.item.speaker=speaker
            room.infer(self.item)
            self.assertEqual("relationship" in generate.call_args.args[1],expected)

    def setUp(self):
        self.item = room.Turn(mode="interview", scene="Debug a sensor", members=["Rachel", "Grace"],
                              speaker="Rachel", history=[{"speaker":"You","text":"I used UART."}],
                              model="fixture", resume="UART developer", jd="Requires SPI")

    @patch("room.studio_tools.loaded", return_value={"fixture":{"context_length":4096}})
    @patch("room.coach.generate", return_value="Rachel: Can you explain?")
    def test_prompt_scope(self, generate, loaded):
        self.assertEqual(room.infer(self.item)["text"], "Can you explain?")
        prompt, data, _ = generate.call_args.args
        self.assertEqual(data["resume"], self.item.resume)
        self.assertEqual(data["jd"], self.item.jd)
        self.assertIn("Technical lead", data["focus"])
        room.infer(self.item, True)
        self.assertIn("STAR", generate.call_args.args[0])
        self.item.mode = "meeting"
        room.infer(self.item, True)
        prompt, data, _ = generate.call_args.args
        self.assertNotIn("resume", data)
        self.assertNotIn("jd", data)
        self.assertIn("action items", prompt)

    def test_social_self_address(self):
        self.item.mode="social"
        text,_=room.panel_reply("That's fine, Rachel, what next?",self.item,{"available":[]},False)
        self.assertEqual(text,"That's fine, what next?")

    def test_documents(self):
        self.assertEqual(room.document("txt", b"demo")["text"], "demo")
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as archive:
            archive.writestr("word/document.xml", '<doc xmlns:w="urn:w"><w:p><w:t>Test</w:t></w:p></doc>')
        self.assertEqual(room.document("docx", data.getvalue())["text"], "Test")
        self.assertIn("debugging",room.excerpt("a "*4000+"debugging", "debugging", 2000))

    def test_voices(self):
        from pathlib import Path
        import hashlib
        anchors = set()
        for name in room.ROLES:
            key = room.voice_key(name)
            args = room.voice_design.voice_options("Testing", key, "happy")
            self.assertEqual(args["ref_audio"],room.voice_design.voice_options("Testing", key, "firm")["ref_audio"])
            anchors.add(hashlib.sha256(Path(args["ref_audio"]).read_bytes()).digest())
        self.assertEqual(len(anchors),16)

    @patch("room.llama_api")
    def test_local_chat_completions(self, api):
        self.item.model = "llama.cpp/local"
        self.item.remaining = ["Grace"]
        api.side_effect = [{"data":[{"id":"local"}]},
                           {"choices":[{"message":{"content":"Rachel: Grace, any ideas?\n[concern|Grace]"}}]}]
        result = room.infer(self.item)
        self.assertEqual(result["mood"],"concern")
        self.assertEqual(result["next"],"Grace")
        self.assertEqual(result["text"],"Grace, any ideas?")
        self.assertEqual(api.call_args.args[1]["model"],"local")

    def test_malformed_direction(self):
        text, meta = room.dialogue("I agree. Chloe, can you verify it?\n[firm|Chloe]", "Grace", ["Grace","Chloe"], [], True)
        self.assertEqual((text,meta["next"]),("I agree. Can you verify it?","You"))
        text, meta = room.dialogue("What timing margin?\n[mood|firm]You","Grace",["Chloe","Grace"],[])
        self.assertEqual(text,"What timing margin?")
        self.assertEqual(meta,{"mood":"firm","next":"You"})

    def test_panel(self):
        with self.assertRaises(ValidationError):
            room.Turn(**{**self.item.model_dump(),"members":["Rachel","Rachel"]})
        with self.assertRaises(ValidationError):
            room.Turn(**{**self.item.model_dump(),"history":[dict(speaker="Sophie",text="Hi")]})
