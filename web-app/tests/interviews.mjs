import test from 'node:test';
import assert from 'node:assert/strict';
import {candidates} from '../scripts/interviews.mjs';
import {unpackLogs, keyFor} from '../frontend/logs.js';

test('merge adjacent split prompts, skip noise and deduplicate across files',()=>{
  const seen = new Set();
  const source = `# header
[0:00:01.00 --> 0:00:02.00] If the deadline moves up,
[0:00:02.10 --> 0:00:04.00] what would you change first?
= 中文翻譯
[0:00:05.00 --> 0:00:07.00] TEST COMPLETED Can you hear me now?
[0:00:08.00 --> 0:00:09.00] What what what what what what?
[0:00:10.00 --> 0:00:12.00] Walk me through your last project.`;
  const {segments,rows}=candidates(source,seen);
  assert.equal(segments,5);
  assert.deepEqual(rows,[
    {time:'0:00:01.00',question:'If the deadline moves up, what would you change first?'},
    {time:'0:00:10.00',question:'Walk me through your last project.'}
  ]);
  assert.equal(candidates(source.toUpperCase(),seen).rows.length,0);
});

test('filter setup, contact details and repeated prompts, including previously saved questions',()=>{
  const lines=['Can you hear me clearly now?', 'Can you reach me at test@example.org?',
    'What is your strongest programming language?', 'What is your strongest programming language ?',
    'How do you usually handle a failed update?', 'How do you handle a failed update?'];
  const text=lines.map(q=>'[0:00:01.00 --> 0:00:02.00] '+q).join('\n');
  const result=candidates(text,new Set([keyFor(lines[2])]));
  assert.equal(result.duplicates,3);
  assert.deepEqual(result.rows.map(r=>r.question),[lines[4]]);
});

test('imported lessons have reproducible IDs, audible quiz answers and speaking exercises',()=>{
  const questions=['How would you resolve a technical problem?', 'What would your first week look like?'];
  const lessons=unpackLogs(questions);
  assert.deepEqual(lessons,unpackLogs(questions));
  for(const l of lessons){
    assert(l.scene.includes(l.choices[l.correct]));
    assert.equal(new Set(l.choices).size,3);
    assert.equal(l.followups.length,3);
    assert(l.sample && l.simple && l.transfer && l.feedback);
  }
  assert.throws(()=>unpackLogs([...questions,questions[0]]));
});
