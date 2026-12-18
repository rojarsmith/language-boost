import test from 'node:test';
import assert from 'node:assert/strict';
import {screen,applyLevel,packLog,validateAI} from '../frontend/ai.js';
import {unpackLogs} from '../frontend/logs.js';
import {parseBackup} from '../frontend/backup.js';

const word={term:'test',definition:'a check',example:'Run a test.'};
const basic={listen:'What do you test?',answer:'I test the main flow.',quiz:'What is tested?',correct:'The main flow',wrong1:'Fonts',wrong2:'Icons',followup:'Why?'};
const ai={titleZh:'測試策略',tipZh:'抓住測試重點',grammar:'Use a verb.',example:'I test the main flow.',word1:word,word2:word,
  basic,advanced:{...basic,listen:'Which flow would you prioritize?',answer:'I prioritize the user journey.',correct:'The user journey'},
  probe:'How often?',transfer:'Explain to an intern.',feedback:'Did you give a reason?'};
const entry={source:'Which tests would you prioritize?',originalKey:'abc',ai};

test('levels retain ID, change listening and speaking material, and survive backup',()=>{
  const [l]=unpackLogs([entry]);
  const advanced=applyLevel(l,'stretch');
  assert.equal(advanced.id,l.id);
  assert.equal(advanced.scene,ai.advanced.listen);
  assert.equal(advanced.choices[advanced.correct],ai.advanced.correct);
  assert.equal(l.simple,basic.answer);
  assert.equal(advanced.sample,ai.advanced.answer);
  const exported={version:1,exported_at:new Date().toISOString(),attempts:[],reviews:[{lesson_id:l.id,stage:1,due:new Date().toISOString()}],
    preferences:{name:'Test',language:'en',minutes:30,role:'product',support:true,level:'starter',rate:1,timezone:'UTC'},
    logQuestions:[packLog(advanced),'How would you document the results?']};
  assert.deepEqual(parseBackup(JSON.stringify(exported),[],1).imported[0],l);
  assert.throws(()=>validateAI({...ai,advanced:basic}));
  assert.throws(()=>unpackLogs([{...entry,ai:{}}]));
  assert.throws(()=>validateAI({...ai,basic:{...basic,wrong1:basic.correct}}));
});

test('compare only useful questions against existing and earlier accepted items',async()=>{
  const calls=[];
  const fake=async({task,texts,question,refs})=>{
    if(task==='embed')return texts.map((_,i)=>i===0?[0,1]:[1,0]);
    if(task==='review')return {noise:question==='audio',question};
    calls.push(refs);
    return {match:question==='same'?1:99};
  };
  const r=await screen(['new','audio','same'],['old'],{},()=>{},undefined,fake);
  assert.deepEqual(r.map(x=>x.decision),['keep','noise','duplicate']);
  assert.deepEqual(calls,[['old'],['new','old']]);
  assert.equal(r[2].match,'new');
  await assert.rejects(screen(['one'],[],{},()=>{},undefined,async()=>[[0,0]]));
});

import {closeParaphrase} from '../frontend/ai.js';

test('keep changed constraints even when the model reports a duplicate',async()=>{
  const compare=async({task,texts})=>task==='embed'?texts.map(()=>[1,0]):task==='review'?{noise:false}:{match:1};
  const found=await screen(['How do you test without a reference?','How do you test 3 sensors?','How do you test in C++?'],
    ['How do you test?'],{},()=>{},undefined,compare);
  assert.deepEqual(found.map(r=>r.decision),['keep','keep','keep']);
});
import {candidates} from '../frontend/logs.js';
test('use nearby industrial context without leaking unrelated speech',()=>{
  const q='[0:00:03.00 --> 0:00:08.00] Why would depending on a single driver for all needs be risky?';
  const prefix='[0:00:00.00 --> 0:00:02.50] My private customer needs a driver for several industrial protocols.\n';
  const item=candidates(prefix+q).rows[0].question;
  assert.match(item,/software driver for industrial protocols/);
  assert.doesNotMatch(item,/private customer|protocols for all/);
  assert.doesNotMatch(candidates(q).rows[0].question,/software/);
});
test('paraphrases preserve negation, conditions and question intent',()=>{
  const q='How do you decide whether a manual check should become an automated test after changes?';
  assert(closeParaphrase(q,'How do you decide whether a check you perform manually should become an automated test after future code changes?'));
  assert(!closeParaphrase(q,q.replace('should','should not')));
  assert(!closeParaphrase(q,q.replace('changes','three changes')));
});
test('AI screening does not change the subject of a warm-up',async()=>{
  const question='Have you visited any interesting places lately?';
  const result=await screen([question],[],{},()=>{},undefined,async v=>v.task==='embed'?[[1]]:{noise:false,question:'Tell me about your skills.'});
  assert.equal(result[0].question,question);
});

test('language-specific tool questions are distinct across languages',()=>{
  const q='With C as your primary language, which tools, libraries, or frameworks do you usually work with alongside C?';
  const other='Could you tell me which tools, libraries, or frameworks you typically use with C?';
  assert(closeParaphrase(q,other));
  assert(!closeParaphrase(q,other.replace('with C','with C++')));
});

test('strip leaked option labels and avoid identical followups',()=>{
  const result=validateAI({...ai,basic:{...basic,quiz:'question: Why did she leave? options: {correct: ' }});
  assert.equal(result.basic.quiz,'Why did she leave?');
  assert.notEqual(result.basic.followup,result.advanced.followup);
  assert.throws(()=>validateAI({...ai,basic:{...basic,quiz:'correct: a'}}));
});

test('repair an overlong follow-up and reject an empty quiz placeholder',()=>{
  const basicLong={...basic,followup:'What could go wrong? word1: '+'data '.repeat(300)};
  assert.equal(validateAI({...ai,basic:basicLong}).basic.followup,'What could go wrong?');
  assert.throws(()=>validateAI({...ai,basic:{...basic,quiz:'question2'}}));
});
