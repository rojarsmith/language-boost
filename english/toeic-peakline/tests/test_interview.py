import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException

import room


class InterviewTests(unittest.TestCase):
    def setUp(self):
        self.data = dict(mode="interview",scene="Technical screen",members=["Rachel","Chloe"],
                         history=[dict(speaker="Rachel",text="What changed?"),
                                  dict(speaker="You",text="I wrote a driver.")],
                         model="test",prior="Initial screen: 30% gain",resume="UART",jd="SPI")

    def test_evidence_is_selected_from_learner_only(self):
        row = dict(answer=1,score=65,why="缺基準",tip="說明比較方式")
        payload=dict(depth=row,grammar=dict(row, answer=2),revision="I implemented a driver.",next="What was the baseline?")
        lines=room.Session(**self.data).history
        result=room.assess(json.dumps(payload),lines,['grammar','depth'])
        self.assertEqual(len(result['scores']),1)
        self.assertEqual(result['scores'][0]['answer'],'I wrote a driver.')
        with self.assertRaises(HTTPException):
            room.assess(json.dumps(payload),lines,['grammar'])

    @patch("room.studio_tools.loaded",return_value={"test":dict(context_length=4096)})
    @patch("room.coach.generate")
    def test_target_and_stage(self,generate,loaded):
        generate.return_value=json.dumps(dict(depth=dict(answer=1,score=75,why="xxx",tip="yyy"),
                                               revision="A",next="B"))
        for target in ('','depth'):
            room.infer(room.Assessment(**self.data,stage=2,target=target),True)
            data=generate.call_args.args[1]
            self.assertIn("30%",data['prior_answers'])
            self.assertEqual(list(data["required_skills"]),["depth"] if target else ["depth","fit","impact"])
            self.assertEqual(data['transcript'][1]['answer_number'],1)

    @patch("engines.tokens")
    def test_stream_sentences_and_metadata(self,tokens):
        tokens.return_value=iter(["Your gain was 30.", "5 percent.", " What was the", " baseline?\n[firm|You]"])
        item=room.Turn(**self.data,speaker="Rachel")
        stream=room.live_reply(item,"",{"available":{}},True,True)
        self.assertEqual(json.loads(next(stream))['first'],'Your gain was 30.5 percent.')
        final=json.loads(next(stream))
        self.assertNotIn("firm",final["text"])
        self.assertEqual(final["mood"],"firm")
        self.assertEqual(final["next"],"You")
