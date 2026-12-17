import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np

import career
import local_runtime
import room


def vectors(texts,prefix):
    return [np.array([1,0] if "driver" in text.lower() else [0,1],dtype="<f4") for text in texts]


class CareerTests(unittest.TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        for p in (patch.object(career,'DB',Path(folder.name)/"test.db"),patch.object(career,'embed',vectors)):
            p.start()
            self.addCleanup(p.stop)
        self.doc=career.add(career.Source(title="A",body="I wrote a UART driver in C++."))['id']
        self.other=career.add(career.Source(title="B",body="A different driver."))['id']

    def test_isolation_and_delete(self):
        self.assertEqual(career.retrieve([],"driver"),[])
        found=career.retrieve([self.doc],"driver")
        self.assertEqual([d['id'] for d in found],[self.doc])
        career.delete(career.Scope(sources=[self.doc]))
        self.assertEqual(career.retrieve([self.doc],"driver"),[])
        self.assertEqual(len(career.documents()),1)

    @patch("engines.tokens")
    def test_unsupported_evidence(self,tokens):
        items=[dict(skill="SPI",source="1",quote="I know SPI",tip="確認",question="Invented?",follow="Example?"),
               dict(skill="I2C",source="CV",quote="I2C",tip="",question="",follow="")]
        tokens.return_value=iter([json.dumps(dict(items=items))])
        result=career.gaps("test","SPI is required","UART",[self.doc],True,0)
        self.assertEqual(len(result["items"]),1)
        self.assertEqual(result["items"][0]["quote"],"")
        self.assertIn("Have you worked",result["items"][0]["question"])

    @patch("room.available",return_value={"test":{"context_length":4096}})
    @patch("room.coach.generate",return_value="Can you explain the design?")
    def test_inference_scope(self,generate,models):
        t=room.Turn(mode="meeting",members=["Grace","Rachel"],speaker="Rachel",
                    model="test",scene="driver",history=[],sources=[self.doc])
        self.assertEqual(room.infer(t)["refs"],[])
        self.assertNotIn("project_excerpts",generate.call_args.args[1])
        t.mode="interview"
        self.assertEqual(room.infer(t)["refs"][0]["title"],"A")
        self.assertIn("UART",generate.call_args.args[1]["project_excerpts"][0])

    @patch("local_runtime.launch")
    @patch("studio_tools.gpu_info",return_value={"free":12000})
    @patch("engines.ollama_models",return_value={})
    @patch("studio_tools.loaded",return_value={"model":{}})
    def test_reuse(self,models,ollama,gpu,launch):
        self.assertEqual(local_runtime.ensure(lambda:{})["models"],["model"])
        launch.assert_not_called()
        self.assertEqual([local_runtime.allocation(n) for n in [2000,9000,11500]],[0,18,33])
