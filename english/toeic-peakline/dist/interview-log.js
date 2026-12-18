import {bindLogs,importPanel} from '/studio/context/log-import.js';
import {applyLevel,packLog,validateAI} from '/studio/context/ai.js';
import {keyFor,unpackLogs} from '/studio/context/logs.js';

const bankKey='peakline.interview.logs.v1';
const host=$('importBox'),shelf=$('lessonShelf');
const note=s=>$('lessonStatus').textContent=s;
const el=(tag,text='')=>{const node=document.createElement(tag);node.textContent=text;return node;};
let catalog=[],bank=[],current='',difficulty='starter';
function speak(items){
  if(busy)return note('請先停止對話。');
  closeMic();takes.release();
  const linesToRead=items.flatMap(({speaker,text})=>Array.from(text.matchAll(/[\s\S]{1,590}(?:\s|$)|[\s\S]{1,590}/g),m=>({speaker,text:m[0].trim()}))).filter(l=>l.text);
  replay(linesToRead);
}
async function local(payload,signal){
  if(payload.task==='models')return ['面試室目前模型','E5 embedding'];
  if(payload.task==='embed')return request('context/embed',{texts:payload.texts},signal);
  const model=$('model').value;
  if(!model)throw Error('請先在上方選擇已載入的本機模型。');
  const result=await request('room/log-task',{...payload,model},signal);
  return payload.task==='lesson'?validateAI(result):result;
}
function persist(next){
  try{localStorage.setItem(bankKey,JSON.stringify(next.map(packLog)));}
  catch{throw Error('題庫儲存空間不足，請先匯出備份。');}
  bank=next;
}
function save(added,refresh=true){
  if(added.length){
    const ids=new Set(added.map(l=>l.id));
    persist([...added,...bank.filter(l=>!ids.has(l.id))]);
    current=added[0].id;
  }
  if(refresh){
    bind();note('已儲存 '+bank.length+' 題。可切換教材難度或直接用原題面試。');
  }
  display();
}
function bind(){
  host.innerHTML=importPanel;
  host.querySelector('summary').textContent='選擇逐字稿、資料夾或教材包';
  host.querySelector('#ai-config p').textContent='使用上方本機模型與本機 E5 向量。只比對已勾選的提問、已存題目和內建面試題。';
  host.querySelector('#ai-config .log-actions').hidden=true;
  bindLogs(host,[...catalog,...bank],save,local);
}
function exportLessons(){
  const lessons=bank.filter(l=>l.ai).map(packLog);
  if(!lessons.length)return note('請先產生 AI 分級教材。');
  const a=el('a');a.download='peakline-lessons.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'context-lab-lessons-v1',lessons})],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function display(){
  shelf.replaceChildren();
  if(!bank.length)return;
  const choose=el('select');choose.id='lessonSelect';choose.setAttribute('aria-label','我的面試題');
  for(const l of bank)choose.add(new Option((l.ai?'分級 · ':'規則 · ')+(l.source||l.scene),l.id));
  if(bank.some(l=>l.id===current))choose.value=current;
  current=choose.value;choose.onchange=()=>{current=choose.value;display();};
  const raw=bank.find(l=>l.id===current),item=applyLevel(raw,difficulty);
  const original=raw.source||raw.scene,answer=difficulty==='starter'?item.simple:item.sample;
  const level=difficulty==='starter'?'A2–B1':'B2–C1';
  const controls=el('div');controls.className='bar';
  const read=(text,speaker=members[0]||'Rachel')=>speak([{speaker,text}]);
  const drill=(question,probe)=>{
    if(interview.state?.done||busy)return note('請先進入下一階段或另開面試。');
    if($('answer').value.trim()||stream)return note('請先送出回答並關閉麥克風，再開始新題。');
    prep.interviewQuestion(question,probe,level);
  };
  for(const [value,label] of [['starter','初階 A2–B1'],['stretch','進階 B2–C1']]){
    const b=button(label,()=>{difficulty=value;display();});
    b.setAttribute('aria-pressed',String(difficulty===value));controls.append(b);
  }
  shelf.append(choose,el('h3',item.title),controls,el('p',item.ai?'聽面試官與示範者的問答，選出符合內容的答案。':'規則題共用原題，切換難度可查看不同回答範例。'));
  const sample=el('details');sample.append(el('summary','檢視原題、示範與句型'),el('p','原題 · '+original));
  if(item.ai)sample.append(el('p',item.scene));
  sample.append(el('p',answer),button('跟讀示範',()=>read(answer,'Emily')),el('p',item.chinese),
    el('p',item.grammar.rule),el('p',item.grammar.example));
  for(const w of item.vocab)sample.append(el('p',w.term+' · '+w.definition+' '+w.example));
  const play=button('播放聽力題',()=>speak([{speaker:members[0]||'Rachel',text:item.scene},
    ...(item.ai?[{speaker:members[0]==='Emily'?'Jessica':'Emily',text:answer}]:[])]));
  const feedback=el('p');feedback.setAttribute('role','status');
  shelf.append(play,el('p',item.question));
  item.choices.forEach((choice,i)=>shelf.append(button(choice,()=>{feedback.textContent=i===item.correct?'答對了，試著用自己的案例回答。':'再聽一次，留意限制條件。';})));
  shelf.append(feedback,sample,button('原題實戰',()=>drill(original,item.followups[0])));
  if(item.ai)shelf.append(button('分級面試',()=>drill(item.scene,item.followups[0])));
  const extra=el('details');extra.append(el('summary','延伸追問與新情境'));
  for(const q of item.followups)extra.append(button(q,()=>drill(q,item.probe||item.transfer)));
  extra.append(el('p',item.transfer),el('p',item.feedback));
  shelf.append(extra,button('匯出 AI 教材包',exportLessons),button('移除此題',()=>{
    if(host.querySelector('#log-rows').childElementCount)return note('請先完成或取消匯入。');
    if(!confirm('移除此題？已儲存的練習紀錄仍會保留。'))return;
    try{persist(bank.filter(l=>l.id!==current));bind();display();note('已移除題目。');}
    catch(e){note(e.message);}
  }));
}
async function init(){
  catalog=await request('context/catalog');
  bank=unpackLogs(JSON.parse(localStorage.getItem(bankKey)||'[]'),catalog);
  bind();display();note(bank.length?'已載入 '+bank.length+' 題。':'支援含時間戳的 UTF-8 TXT，亦可匯入 Context Lab 分級教材包。');
}
$('contextBackup').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  try{
    if(file.size>5*1024*1024)throw Error('備份上限 5 MiB。');
    const data=JSON.parse(await file.text());
    if(data?.version!==1||!Array.isArray(data.logQuestions))throw Error('請選擇含面試題的 Context Lab 備份。');
    if(!host.querySelector('#log-rows')||host.querySelector('#log-rows').childElementCount)throw Error('請先完成或取消目前的匯入。');
    const known=new Set([...catalog,...bank].map(l=>keyFor(l.source||l.scene)));
    const incoming=unpackLogs(data.logQuestions,catalog).filter(l=>!known.has(keyFor(l.source||l.scene)));
    if(!incoming.length)return note('備份沒有新題目。');
    if(confirm('只加入 '+incoming.length+' 題及附帶教材？不匯入帳號、偏好或練習紀錄。'))save(incoming);
  }catch(err){note('無法匯入。'+err.message);}
};
init().catch(e=>note('題庫無法載入，原資料保留。'+e.message));
