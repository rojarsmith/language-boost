import json
import unittest
from types import SimpleNamespace as Item
from unittest.mock import patch

import preparation
import room


class PreparationTests(unittest.TestCase):
    def setUp(self):
        self.session=Item(model='test',sources=[],resume='Team cut latency by 20%.',jd='UART, SPI',
                          prior='I tested SPI.',history=[Item(speaker='You',text='I alone cut latency by 50%.')],
                          pressure=5,natural=True,practice='How?')

    @patch('engines.tokens')
    def test_quotes(self,tokens):
        row=dict(answer='A1',kind='conflict',source='CV',quote='Team cut latency by 20%.',
                 reason='Check baseline',question='What did you measure?')
        tokens.return_value=[json.dumps(dict(checks=[row,dict(row,quote='invented'),
                                                     dict(row,source='A1',quote='alone')]))]
        checks=preparation.audit(self.session,True)['checks']
        self.assertEqual([r['source'] for r in checks],['CV','',''])
        self.assertEqual(checks[1]['kind'],'待佐證')
        self.assertIn('I tested SPI.',tokens.call_args.args[2])

    @patch('engines.tokens')
    def test_only_distinct_jd_topics(self,tokens):
        tokens.return_value=[json.dumps(dict(topics=[dict(skill=s,question=str(i)+'?')
                                  for i,s in enumerate(['UART','uart','unknown','SPI'])]))]
        self.assertEqual([t['skill'] for t in preparation.prepare(self.session,True)['topics']],['UART','SPI'])

    def test_panel(self):
        self.session.speaker='Rachel'
        self.session.members=['Rachel','Olivia']
        self.session.mode='interview'
        self.session.expressive=True
        text,_=room.panel_reply('I clarified that my code improved it.',self.session,{'available':[]},True)
        self.assertTrue(text.endswith('?'))
        text,_=room.panel_reply('The baseline differs. Why?',self.session,{'available':['Olivia']},False)
        self.assertEqual(text,'The baseline differs.')
        self.assertIn('Hand off',preparation.direction(self.session,False))
        self.assertNotIn('Hand off',preparation.direction(self.session,True))
        self.assertEqual(room.dialogue('Rachel, What changed?', 'Rachel',['Rachel'],[])[0],'What changed?')
