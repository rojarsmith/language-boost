import {applyLevel,validateAI} from './ai.js';
const words = s => s.toLowerCase().match(/[a-z0-9+#]+/g) || [];
const seconds = time => time.split(':').reduce((total,n)=>total*60+Number(n),0);
const questionStart = /\b(?:how|what|why|when|where|which|could you|can you|would you|do you|have you|tell me|describe|walk me|give me|is there)\b/i;
const noise = /test completed|hear (?:me|my)|ready to (?:start|begin|jump)|end (?:the )?(?:call|interview)|visible on camera|feedback (?:for|from) me|save interview|wrap up|before we finish|are you ready|how (?:is|was) your day|can you see|stay on|proctoring|camera on|riemann|how do you know you work with|(?:cta sprint|cpa?script|colon colon)|\b(\w+)(?:[ ,.!?]+\1){2}\b/i;
export function clean(raw){
  if(raw.length>600 || /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|https?:|@|\d{7,}/u.test(raw))return '';
  let q=raw.trim().replace(/\s+/g,' ')
    .replace(/^(?:(?:thank you(?: for explaining)?|understood|meanwhile|first|i see|okay|of course|when you're ready|please|now)[.,! ]+)+/i,'')
    .replace(/\b(?:cd|sde|s[ct]d|seti|ced|scd) colon colon /gi,'')
    .replace(/unordered underscore map/gi,'unordered map').replace(/by cost reference/gi,'by const reference')
    .replace(/\b[\w.-]+ (?:million|billion) (?:dollars|in revenue)/gi,'substantial revenue');
  const pieces=q.split(/(?<=[.!])\s+(?=[A-Z])/);
  if(pieces.length>1 && questionStart.test(pieces.at(-1)) && /^(?:you (?:mentioned|described)|i |that's|thanks|let's|that |we've)/i.test(q))q=pieces.at(-1);
  q=q.replace(/^(?:what|no)\?\s+/i,'').replace(/\bRei mean in C\+\+/i,'RAII mean in C++')
    .replace(/instead of Q\?/i,'instead of a queue?').replace(/sorting vector/i,'sorting a vector')
    .replace(/what techniques or algorithms is it used/i,'What techniques or algorithms does it use');
  if(/end this interview|quarter of the year|before you go|born in the first|final feedback|how.s your day|give me a moment|where a null pointer|within your domain\?$|ready for the interview/i.test(q))return '';
  if(q.includes('?'))q=q.slice(0,q.lastIndexOf('?')+1);
  const tokens=words(q);
  if(q.length>500 || tokens.length<6 || new Set(tokens).size<Math.max(5,tokens.length*0.55) || noise.test(q))return '';
  if(!questionStart.test(q) || !/\?|^(walk me through|tell me about|describe |give me an example)/i.test(q))return '';
  return q[0].toUpperCase()+q.slice(1);
}

export function keyFor(q){
  return words(q.replace(/^(?:could|can|would) you (?:please )?(?:briefly )?(?:tell me |explain |share |describe )?/i,'')
    .replace(/^(?:please |briefly )/i,'')).filter(w=>!['usually','typically','please','briefly','specifically','also'].includes(w)).join(' ');
}

export function candidates(source,seen=new Set()){
  const rows=[];
  let segments=0, duplicates=0, previous;
  for(const line of source.split(/\r?\n/)){
    const match=line.match(/^\[(\d+:\d+:\d+(?:\.\d+)?) --> ([\d:.]+)\]\s*(.+)/);
    if(!match)continue;
    segments++;
    const [,start,end,raw]=match;
    let question=raw, time=start;
    const gap=previous && seconds(start)-seconds(previous.end);
    if(previous && gap>=0 && gap<2 && /[,;:]$/.test(previous.raw)){
      question=previous.raw+' '+question;
      time=previous.start;
    }
    // Resolve ambiguous technical terms from a nearby cue without copying the
    // surrounding transcript (which can include names or other private speech).
    if(previous && gap>=0 && gap<3 && /\bdrivers?\b/i.test(previous.raw)
      && /industrial protocols?/i.test(previous.raw)){
      question=question.replace(/\b(one|single|a) driver\b(?: for all needs)?(?! for (?:industrial|all industrial))/i,
        '$1 software driver for industrial protocols');
    }
    previous={start,end,raw:raw.trim()};
    question=clean(question);
    if(!question)continue;
    const key=keyFor(question);
    if(seen.has(key)){duplicates++;continue;}
    seen.add(key);
    rows.push({time,question});
  }
  return {segments,duplicates,rows};
}

const patterns=[
  [/trade.off|difference|differ|instead|rather than|versus|compared|choose between|whereas/i,'比較取捨',
   'The main difference is how they handle the same task.',
   'I would compare both options under the same conditions. For a small project, I would favor simplicity. At a larger scale, I would measure performance first.',
   'What would make you switch to the other option?','Compare two tools for a team with a tight budget.'],
  [/fail|crash|rollback|risk|trouble|issues?|problem|challenge|bug|debug/i,'分析問題',
   'First, I would check what went wrong.',
   'I would start by checking what changed. For example, I could compare two versions under the same conditions and use the results to narrow down the cause.',
   'What evidence would confirm your explanation?','A customer reports a recurring problem. Explain your first two checks.'],
  [/why|interest|motiv|led you|reason/i,'解釋原因',
   'One reason is that it solves a real problem.',
   'What matters to me is the impact on users. For example, saving a minute on a task people repeat every day can make a real difference.',
   'Which experience shaped that view?','Tell a recruiter why you would choose one role over another.'],
  [/experience|background|proud|responsib|personally|worked on|contribut|project you|your role/i,'描述經驗',
   'Let me give you an example from a recent project.',
   'On a recent project, we needed a faster way to check our work. I wrote a small test and showed the team how to run it. That helped us catch mistakes earlier.',
   'Which part did you handle on your own?','Introduce one achievement to a new colleague in two sentences.'],
  [/how|walk me|process|step|approach|strategy|strategies/i,'說明步驟',
   'Let me break that down into two steps.',
   'First, I would define what success looks like. Then I would try a small example and compare the result with what I expected.',
   'How would you check whether that worked?','Teach a new teammate a two-step process and explain how to check the result.'],
  [/./,'舉例說明',
   'Let me explain that with a concrete example.',
   'For example, imagine a team building a new feature. The first thing I would ask is who will use it and what they need to do.',
   'Can you give a specific example from your own work?','Explain the same idea to someone outside your field without technical terms.']
];

function hash(s){
  let n=2166136261;
  for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);
  return n>>>0;
}

// Use a related curated example only when the question has a clear topic cue.
const topics=[
  [/hobbies|free time|projects at home/i,'warmup'],
  [/primary (?:coding |programming )?language|strongest programming|libraries|frameworks/i,'stack'],
  [/personally|your responsibilities|your role/i,'ownership'],
  [/export|javascript layer|generate.{0,8}code|compiler pipeline/i,'pipeline'],
  [/deadline|time pressure|limited time|little time/i,'deadline'],
  [/draft plan|single driver|this plan/i,'review'],
  [/crash analysis|diagnostic|logs?\b|logging/i,'diagnostics'],
  [/roll ?back|firmware update/i,'rollback'],
  [/ai agent.{0,40}validat|validat.{0,40}ai agent/i,'validation'],
  [/test fails|test itself|test failure/i,'testing'],
  [/(?:binary|linear) search/i,'search'],
  [/urgent tasks|incoming tasks|queue/i,'queue'],
  [/smart pointer|lifetime|raii|owning pointer/i,'memory'],
  [/interests you|this opportunity/i,'motivation']
];

export function makeLesson(scene,catalog=[]){
  const [,category,simple,sample,probe,transfer]=patterns.find(([re])=>re.test(scene));
  const topic=topics.find(([re])=>re.test(scene))?.[1];
  const model=topic && catalog.find(l=>l.id==='en-mock-'+topic);
  const seed=hash(keyFor(scene));
  const tokens=scene.replace(/[.,!?:;"()]/g,'').split(/\s+/).filter(Boolean);
  const phrases=tokens.slice(2).map((_,i)=>tokens.slice(i,i+3).join(' '));
  const phrase=phrases.reduce((a,b)=>words(b).join('').length>=words(a).join('').length?b:a);
  const correct=seed%3;
  const alternatives=['under time pressure','in the next release','in your previous role','after the last update','during the first week','on a smaller team','during a live demo','at the design stage'];
  const choices=alternatives.slice(seed%6).concat(alternatives.slice(0,seed%6))
    .filter(s=>!scene.toLowerCase().includes(s)).slice(0,2);
  while(choices.length<2)choices.push('after '+(seed+choices.length)+' trials');
  choices.splice(correct,0,phrase);
  const lesson={id:'en-log-'+seed.toString(36)+'-'+hash([...scene].reverse().join('')).toString(36),
    language:'en',track:'interview',series:'logs',icon:'↗',title:category+' · '+phrase,
    goal:scene,scene,question:'Which phrase did you hear?',choices,correct,simple,sample,
    chinese:'先聽出「'+phrase+'」前後的意思。示範只練回答結構，請依原題換成自己的內容。',
    vocab:[{term:phrase,definition:'Listen for this group of words as one unit. Repeat the entire question.',example:scene},
      {term:'for example',definition:'Introduce a specific case that illustrates your point.',example:'For example, we tried it on a smaller team.'}],
    grammar:{rule:'Use would plus a base verb to explain a possible action.',example:'I would start with a small example.'},
    culture:{insight:'A short opening gives the interviewer room to ask for detail.',action:'Answer the question directly before adding an example.'},
    followups:[probe,'You heard “'+phrase+'”. Could you explain that part in your own words?','How would you summarize your answer in one sentence?'],
    transfer,feedback:'Did you answer the original question and support your point with one concrete detail?'};
  if(model){
    for(const key of ['simple','sample','grammar','vocab','culture','transfer'])lesson[key]=model[key];
    lesson.followups=[model.followups[0],probe,lesson.followups[1]];
    lesson.chinese='相關示範課「'+model.title+'」。示範用來練句型，請依本題調整內容。';
  }
  return lesson;
}

export function unpackLogs(list=[],catalog=[]){
  if(!Array.isArray(list))throw Error('匯入題庫格式錯誤。');
  const seen=new Set(),ids=new Set();
  return list.map(entry=>{
    const q=typeof entry==='string'?entry:entry?.source;
    if(typeof q!=='string'||!q.trim()||q.length>500||words(q).length<3||seen.has(keyFor(q)))throw Error('匯入問題格式錯誤或重複。');
    const lesson=makeLesson(q,catalog);
    if(ids.has(lesson.id))throw Error('題目識別碼重複。');
    seen.add(keyFor(q));ids.add(lesson.id);
    if(typeof entry==='string')return lesson;
    const originalKey=typeof entry.originalKey==='string'&&/^[a-z0-9]{1,7}$/.test(entry.originalKey)?entry.originalKey:undefined;
    return applyLevel({...lesson,source:q,originalKey,ai:validateAI(entry.ai)},'starter');
  });
}
