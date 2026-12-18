import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

import providers as p


class Providers(unittest.TestCase):
    def setUp(self):
        temp=self.enterContext(tempfile.TemporaryDirectory())
        for key,value in dict(config=p.Settings(),cooldown={},status={},managed=set(),ratios={},
                              CONFIG=Path(temp)/"settings.json").items():
            self.enterContext(patch.object(p,key,value))
        self.enterContext(patch.object(p,"available",lambda key:{p.engines.DEFAULT[key]:["local"]}))
        self.stream=self.enterContext(patch.object(p.engines,"stream"))

    def chat(self):
        return "".join(p.dispatch("prompt","input",40))

    def test_failover_and_recovery(self):
        self.stream.side_effect=[ConnectionError(),["備援"],["再試"],["恢復"]]
        self.assertEqual(self.chat(),"備援")
        self.assertEqual(p.status["active"],"cpp")
        self.assertEqual(self.chat(),"再試")
        p.cooldown["lm"]=0
        self.assertEqual(self.chat(),"恢復")
        self.assertEqual(p.status,dict(active="lm",reason=""))
        self.assertEqual([c.args[0] for c in self.stream.call_args_list],["lm","cpp","cpp","lm"])

    def test_no_replay(self):
        def partial():
            yield "答"
            raise ConnectionError()
        self.stream.return_value=partial()
        with self.assertRaisesRegex(ValueError,"interrupted"):
            self.chat()
        self.assertEqual(self.stream.call_count,1)
        self.assertEqual(p.running,0)

    def test_manual_only(self):
        p.config.fallback=False
        self.stream.side_effect=ConnectionError()
        with self.assertRaises(ValueError):
            self.chat()
        self.assertEqual(self.stream.call_count,1)

    def test_voice_reserve(self):
        with patch.object(p.audio_tools,"telemetry",return_value={"total":16000,"used":9300}):
            with patch.object(p.runtime,"device","idle"):
                self.assertEqual(p.gpu_ratio(),50)
            with patch.object(p.runtime,"device","cuda"):
                self.assertEqual(p.gpu_ratio(),83)
            p.config.reserve=False
            self.assertEqual(p.gpu_ratio(),85)

    def test_protect_existing_models(self):
        with self.assertRaises(HTTPException) as err:
            p.operate("lm","unload")
        self.assertEqual(err.exception.status_code,409)
        with patch.object(p.engines,"load") as load,patch.object(p.engines,"catalog",p.available):
            p.prepare()
            load.assert_not_called()

    def test_failed_activation_keeps_primary(self):
        with patch.object(p.engines,"load",side_effect=ValueError("offline")):
            with self.assertRaises(HTTPException):
                p.activate(p.Settings(primary="cpp",reserve=False))
        self.assertEqual(p.config.primary,"lm")
        self.assertFalse(p.CONFIG.exists())

    def test_persistence(self):
        with patch.object(p,"state"):
            p.update(p.Settings(primary="cpp",ctx=8192))
            self.assertEqual(p.read().primary,"cpp")
            self.assertEqual(p.read().ctx,8192)
            invalid=p.Settings()
            invalid.models["lm"]="../bad"
            with self.assertRaises(HTTPException):
                p.update(invalid)
            self.assertEqual(p.read().primary,"cpp")
