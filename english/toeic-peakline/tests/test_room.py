import io
import unittest
import zipfile
from unittest.mock import patch

from pydantic import ValidationError

import room


class PanelTests(unittest.TestCase):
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

    def test_documents(self):
        self.assertEqual(room.document("txt", b"demo")["text"], "demo")
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as archive:
            archive.writestr("word/document.xml", '<doc xmlns:w="urn:w"><w:p><w:t>Test</w:t></w:p></doc>')
        self.assertEqual(room.document("docx", data.getvalue())["text"], "Test")
        self.assertIn("debugging",room.excerpt("a "*4000+"debugging", "debugging", 2000))

    def test_panel(self):
        with self.assertRaises(ValidationError):
            room.Turn(**{**self.item.model_dump(),"members":["Rachel","Rachel"]})
        with self.assertRaises(ValidationError):
            room.Turn(**{**self.item.model_dump(),"history":[dict(speaker="Sophie",text="Hi")]})
