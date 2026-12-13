import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

import practice as api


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

    def test_long_session(self):
        for i in range(100):
            api.reply(self.sid, api.Answer(text=f'回答 {i}', count=i*2+1))
        self.assertEqual(len(json.loads(api.record(self.sid)['lines'])), 201)
        self.assertLess(len(self.model.call_args.args[1]['conversation']), 201)
        self.assertIn('回答 100 次', api.finish(self.sid)['report'])
        sample = self.model.call_args.args[1]['answers']
        self.assertEqual((len(sample), sample[0], sample[-1]), (10, '回答 0', '回答 99'))

    def test_each_role(self):
        self.assertEqual(len(set(r[4] for r in api.ROLES.values())), 8)
        for key, role in api.ROLES.items():
            setup = self.setup.model_copy(update={'role': key, 'scene': role[1][0]})
            row = api.begin(setup)
            self.assertEqual(row['text'], role[2])
            api.reply(row['id'], api.Answer(text='こんにちは', count=1))
            self.assertIn(role[3], self.model.call_args.args[0])

    def test_empty_and_stale(self):
        with self.assertRaises(HTTPException):
            api.reply(self.sid, api.Answer(text='hi', count=3))
        self.assertIsNone(api.finish(self.sid)['memory'])
        self.model.assert_not_called()


if __name__ == '__main__':
    unittest.main()
