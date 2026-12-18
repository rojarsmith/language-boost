import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from types import SimpleNamespace

from fastapi import HTTPException
import career
import preparation
import project_evidence


class Projects(unittest.TestCase):
    def test_committed_snapshot(self):
        with tempfile.TemporaryDirectory() as root:
            def git(*args):
                subprocess.run(['git','-C',root,*args],check=True,capture_output=True)
            git('init')
            src=Path(root)/'driver.c'
            src.write_text('int read_uart(void) {return 42;}\npassword="hidden"\n')
            (Path(root)/'credentials.py').write_text('hidden')
            git('add','.')
            git('-c','user.name=Fixture','-c','user.email=local@example.org','-c','commit.gpgsign=false','commit','-m','Test UART')
            src.write_text('private change')
            result=project_evidence.snapshot(root,'UART')['body']
            for expected in ['driver.c:L1','Test UART','read_uart','Fixture']:
                self.assertIn(expected,result)
            for absent in ['hidden','private change','@example.org','credentials.py']:
                self.assertNotIn(absent,result)

    @patch('engines.tokens')
    def test_rewrite_no_invented_metrics(self,tokens):
        item=SimpleNamespace(answer='I fix the driver.',question='What changed?',model='test',sources=[],resume='')
        data=dict(grammar='I fixed the driver.',natural='I fixed it.',senior='I improved it 40%.',feedback='Test')
        tokens.return_value=[json.dumps(data)]
        with self.assertRaises(HTTPException):
            preparation.rebuild(item,True)
        data['senior']='I fixed the driver.'
        tokens.return_value=[json.dumps(data)]
        self.assertEqual(preparation.rebuild(item,True)['senior'],data['senior'])
        self.assertNotIn('pcm',tokens.call_args.args[2])
        data['senior']='I led the team.'
        tokens.return_value=[json.dumps(data)]
        self.assertNotIn('senior',preparation.rebuild(item,True))
