import json
import unittest
from unittest.mock import patch
from pydantic import ValidationError
from fastapi import HTTPException

import interview_logs as logs
import room


class LogTests(unittest.TestCase):
    def test_catalog(self):
        catalog=logs.catalog()
        self.assertTrue(all(l['language']=='en' and l['track']=='interview' for l in catalog))
        self.assertEqual(sum(l.get('series')=='mock' for l in catalog),14)
        with self.assertRaises(ValidationError):
            logs.Batch(texts=['sample']*25)

    @patch('engines.tokens')
    def test_classify_and_compare(self,tokens):
        item=logs.Task(task='review',question='Can you hear me?',model='test')
        tokens.return_value=[json.dumps(dict(category='setup',reasonZh='確認收音'))]
        self.assertTrue(logs.process(item,True)['noise'])
        item.task='compare'
        tokens.return_value=['{"match":4}']
        with self.assertRaises(HTTPException):
            logs.process(item,True)

    @patch('room.studio_tools.loaded',return_value={'test':{'context_length':4096}})
    @patch('room.coach.generate',return_value='That sounds challenging.')
    def test_interview_styles_and_mood(self,generate,loaded):
        item=room.Turn(mode='interview',members=['Rachel','Grace'],speaker='Rachel',
                       model='test',history=[],scene='Interview')
        for key,focus in room.STYLES.items():
            item.style=key
            self.assertEqual(room.infer(item)['mood'],'concern')
            self.assertIn(focus,generate.call_args.args[0])
            self.assertEqual(generate.call_args.args[1]['focus'],room.ANGLES[key][0])
        item.expressive=False
        self.assertEqual(room.infer(item)['mood'],'role')
        item.mode='meeting'
        room.infer(item)
        self.assertNotIn(focus,generate.call_args.args[0])
