// Only keep the fields needed to reconstruct lessons from local storage and backups.
function fields(obj,names,max=1000){
  const out={};
  for(const name of names.split(' ')){
    let value=obj?.[name];
    if(typeof value==='string'&&['quiz','followup','probe','feedback'].includes(name)){
      // Constrained decoders sometimes continue a string with the next field.
      value=value.replace(/^(?:question|quiz|followup)\d*\s*:\s*["“]?/i,'')
        .replace(/\?["”]?[.,;\s]*(?:word[12]|grammar|correct|wrong[12]|options|choices|probe|transfer|feedback|advanced|followup)\s*:[\s\S]*$/i,'?');
    }
    if(typeof value!=='string'||!value.trim()||value.length>max)throw Error('AI 欄位無效：'+name+'，請重試。');
    out[name]=value.trim();
  }
  return out;
}
export function validateAI(raw){
  const out=fields(raw,'titleZh tipZh grammar example probe transfer feedback');
  for(const key of ['word1','word2'])out[key]=fields(raw[key],'term definition example');
  for(const key of ['basic','advanced']){
    const level=fields(raw[key],'listen answer quiz correct wrong1 wrong2 followup');
    if(/^question\s*\d*$/i.test(level.quiz))throw Error('聽力題缺少題幹，請重試。');
    if(!level.quiz||/\b(?:wrong[12]|correct|options|choices)\s*:/i.test(level.quiz))throw Error('聽力題混入解答，請重試。');
    if(new Set([level.correct,level.wrong1,level.wrong2].map(s=>s.toLowerCase())).size!==3)throw Error('AI 聽力選項重複，請重試。');
    if(!/[a-z]/i.test(level.listen)||!/[a-z]/i.test(level.answer))throw Error('缺少英文示範。');
    out[key]=level;
  }
  if(out.basic.listen===out.advanced.listen)out.advanced.listen='Could you walk me through your reasoning? '+out.advanced.listen;
  if(out.basic.answer===out.advanced.answer)throw Error('模型未區分難度，請重試。');
  if(/(?:exact_phrase|explanation)\s*:/i.test(out.grammar)){
    out.grammar='Notice how the speaker uses “'+out.word1.term+'” in context. '+out.word1.definition;
    out.example=out.word1.example;
  }
  const used=new Set();
  for(const [item,key,replacement] of [[out.basic,'followup'],[out.advanced,'followup','How would you explain this to a colleague who is new to the topic?'],[out,'probe','Which part of your answer would change in a different situation?']]){
    const normalized=item[key].toLowerCase();
    if(used.has(normalized))item[key]=replacement;
    used.add(item[key].toLowerCase());
  }
  return out;
}
export function applyLevel(lesson,level){
  if(!lesson.ai)return lesson;
  const a=lesson.ai;
  const basic=level==='starter';
  const item=basic?a.basic:a.advanced;
  const correct=(lesson.id.charCodeAt(8)+(basic?0:1))%3;
  const choices=[item.wrong1,item.wrong2];
  choices.splice(correct,0,item.correct);
  return {...lesson,level,title:a.titleZh,goal:'A2–B1 / B2–C1 · 聽懂面試問題，再用自己的經歷回答',
    scene:item.listen,simple:a.basic.answer,sample:a.advanced.answer,question:item.quiz,choices,correct,
    chinese:a.tipZh,vocab:[a.word1,a.word2],grammar:{rule:a.grammar,example:a.example},
    culture:{insight:a.feedback,action:'Give an example from your own experience.'},
    followups:[item.followup,a.probe,basic?a.advanced.followup:a.basic.followup],
    transfer:a.transfer,feedback:a.feedback};
}
export function packLog(l){
  return l.ai?{source:l.source,ai:l.ai,originalKey:l.originalKey}:l.scene;
}
export function fingerprint(key){
  let h=2166136261;
  for(const c of key)h=Math.imul(h^c.charCodeAt(0),16777619);
  return (h>>>0).toString(36);
}

export async function requestAI(payload,signal){
  const res=await fetch('/api/local-ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal});
  if(!res.headers.get('content-type')?.includes('application/json'))throw Error('請從本機 Node 網站使用 AI 功能。');
  const result=await res.json();
  if(!res.ok)throw Error(result.error||'本機模型無法使用。');
  return result;
}
function unit(vec){
  if(!Array.isArray(vec)||!vec.length||!vec.every(Number.isFinite))throw Error('向量格式錯誤。');
  const norm=Math.sqrt(vec.reduce((s,x)=>s+x*x,0));
  if(!norm)throw Error('無效向量。');
  return vec.map(x=>x/norm);
}
// A second check for close paraphrases. Preserve negation, numbers and
// changes of constraint. A shared topic on its own is insufficient.
function constraints(q){
  return (q.toLowerCase().replace(/n['’]t\b/g,' not').match(/\bc(?:\+\+|#)|\b(?:without|not|never|no|unless|except|only|before|after|instead|at least|at most|under|over|python|java|javascript|rust|sql|uart|spi|i2c)\b|\d+(?:\.\d+)?%?/g)||[]).sort().join('|');
}
export function closeParaphrase(a,b){
  if(constraints(a)!==constraints(b))return false;
  const terms=s=>new Set((s.toLowerCase()
    .replace(/^with ([a-z0-9+#]+) as your (?:primary|main) (?:programming )?language,?\s*/,'$1 ')
    .replace(/^(?:could|can|would) you (?:please )?(?:tell me |share |explain )?/,'')
    .replace(/\b(?:usually|typically)\b/g,'')
    .replace(/\bwork with\b/g,'use')
    .replace(/\balongside\b/g,'with')
    .replace(/\bcode changes?\b/g,'change').match(/[a-z0-9+#]+/g)||[])
    .filter(w=>!['how','do','you','a','an','the','to','of','that','whether','if','is','i','can','be','should','could','would','currently','perform','it','your','again','after','later','whenever','future','for','run'].includes(w))
    .map(w=>({manually:'manual',checks:'check',automating:'automate',automation:'automate',automated:'automate',tests:'test',changes:'change'})[w]||w));
  const left=terms(a),right=terms(b);
  return left.size>=5 && left.size===right.size && [...left].every(w=>right.has(w));
}
const setup=/\b(?:which|what) (?:other )?language (?:would you like|do you want) to (?:use|speak) (?:in|during|for) (?:this|the) interview\b/i;
const dangling=/\b(?:why (?:that|this|it) (?:would|could|might) cause trouble|how (?:would|does) (?:that|this) change your approach|where might it run into trouble)\b[^?]{0,18}\?$/i;

export async function screen(questions,existing,config,progress,signal,call=requestAI){
  const texts=[...existing,...questions];
  const vectors=[];
  for(let i=0;i<texts.length;i+=24){
    progress('比對題意 '+i+' / '+texts.length);
    const batch=texts.slice(i,i+24);
    const data=await call({task:'embed',model:config.embedding,texts:batch},signal);
    if(data.length!==batch.length)throw Error('向量筆數不符。');
    vectors.push(...data.map(unit));
  }
  const pool=existing.map((_,i)=>i),results=[];
  for(const [i,question] of questions.entries()){
    progress('清洗與語意去重 '+(i+1)+' / '+questions.length);
    const index=existing.length+i,vec=vectors[index];
    const refs=pool.map(j=>({text:texts[j],score:vec.reduce((n,x,k)=>n+x*vectors[j][k],0)}))
      .sort((a,b)=>b.score-a.score).slice(0,4).map(r=>r.text);
    if(setup.test(question)||dangling.test(question)){
      results.push({decision:'noise',question,reason:setup.test(question)?'面試語言設定':'缺少前文，請補上指涉的內容再練習'});
      continue;
    }
    const raw=await call({task:'review',model:config.model,question},signal);
    if(typeof raw?.noise!=='boolean')throw Error('無效的分類結果。');
    const near=refs.find(ref=>closeParaphrase(question,ref));
    const compared=raw.noise||!refs.length?null:near?{match:refs.indexOf(near)+1,reasonZh:'關鍵詞及條件相同，僅問法不同'}:
      await call({task:'compare',model:config.model,question,refs},signal);
    if(compared&&!Number.isInteger(compared.match))throw Error('無效的比對結果。');
    const candidate=refs[compared?.match-1];
    const match=candidate&&constraints(question)===constraints(candidate)?candidate:undefined;
    const decision=raw.noise?'noise':match?'duplicate':'keep';
    if(decision==='keep')pool.push(index);
    // Keep the reviewed transcript intact, including trade-offs and warm-up topics.
    results.push({decision,match,question,reason:String((decision==='duplicate'?compared?.reasonZh:raw.reasonZh)||'').slice(0,150)});
  }
  return results;
}
