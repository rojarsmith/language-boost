// All text, including generated explanations, is inserted as text nodes.
let captionToken=0,captionTimer,captionLine;
const listens=new Map(),delays=new Map();
async function studyLine(root,text){
  root.replaceChildren();
  const wordsBox=tag('div','',root);
  const gloss=tag('div','',root);
  const tools=tag('div','',root);tools.className='row';
  const note=tag('div','',root);
  const details=tag('div','',root);
  const romaji=tag('button','拼音',tools);
  const kana=tag('button','假名',tools);
  const translate=tag('button','翻譯與文法',tools);
  gloss.hidden=true;
  romaji.onclick=()=>gloss.hidden=!gloss.hidden;
  kana.onclick=()=>wordsBox.classList.toggle('noKana');
  async function explain(value,output,base){
    output.textContent='本機老師查詢中…';
    try{
      const r=await api('explain',{text:value});
      output.textContent=(base?base+'　':'')+r.text;
      const add=tag('button','加入複習',output);
      add.onclick=()=>run(async()=>{
        await api('vocabulary',{front:value,back:r.text.slice(0,600)});
        add.textContent='已加入';
      });
    }catch(e){output.textContent=e.message;}
  }
  translate.onclick=()=>explain(text,note);
  wordsBox.textContent=text;
  const list=await api('words',{text});
  wordsBox.replaceChildren();
  gloss.textContent=list.map(w=>w.romaji).join(' ');
  let total=0;
  const elements=list.map(w=>{
    const b=tag('button','',wordsBox);b.className='word';
    const ruby=tag('ruby',w.text,b);
    tag('rt',w.kana===w.text?'':w.kana,ruby);
    b.onclick=()=>explain(w.text,details,w.base+' · '+w.pos);
    total+=w.beats;
    return {b,end:total};
  });
  let last;
  return p=>{
    const el=elements.find(a=>a.end>total*p)?.b;
    if(last!==el){
      last?.classList.remove('reading');el?.classList.add('reading');last=el;
    }
  };
}
function resetCaption(){
  clearTimeout(captionTimer);
  captionToken++;
  captionLine=null;
  ui.caption.hidden=true;
  ui.caption.replaceChildren();
}
function revealCaption(clip){
  if(clip!==activeClip||ui.talk.hidden||ui.subs.value==='blind') return;
  ui.caption.hidden=false;
  captionLine=clip;
  const version=++captionToken;
  studyLine(ui.caption,clip.text).then(update=>{
    if(version===captionToken) clip.update=update;
  }).catch(e=>{if(version===captionToken) ui.caption.textContent=e.message;});
}
function playingClip(blob,data){
  if(ui.talk.hidden||!data) return;
  const index=blob?.turnIndex??lines.length-1;
  const key=JSON.stringify([sid,data.role,index]);
  const clip=activeClip={...data,key,index,timeline:blob?.timeline,mood:expression(data.text)};
  resetCaption();
  ui.cueInfo.textContent=ui.art.value==='none'?'':clip.timeline?'口型 · VOICEVOX 母音時間':'口型 · 音量估計';
  if(!clip.timeline&&ui.art.value!=='none') initMix();
  if(ui.subs.value==='now') revealCaption(clip);
  if(ui.subs.value==='delay'){
    const start=delays.get(key)??performance.now();
    delays.set(key,start);
    captionTimer=setTimeout(()=>revealCaption(clip),Math.max(0,3000-performance.now()+start));
  }
}
function setupCaption(){
  ui.subs.onchange=()=>{
    delays.clear();
    ui.hide.checked=ui.subs.value!=='now';
    ui.show.disabled=!sid||ui.subs.value==='blind';
    ui.hide.disabled=ui.subs.value==='blind';
    revealed=-1;resetCaption();draw();
    if(activeClip&&ui.subs.value==='now') revealCaption(activeClip);
  };
  player.addEventListener('timeupdate',()=>{
    if(captionLine&&captionLine===activeClip&&player.duration) captionLine.update?.(player.currentTime/player.duration);
  });
  player.addEventListener('ended',()=>{
    if(!activeClip||ui.talk.hidden) return;
    const {key,index,role,text}=activeClip;
    const full=grouped()?turns[index/2]?.find(t=>t.role===role)?.text:lines[index];
    if(!full?.trim().endsWith(text.trim())) return;
    listens.set(key,(listens.get(key)||0)+1);
    delays.delete(key);
    if(ui.subs.value==='twice'&&listens.get(key)>=2) revealCaption(activeClip);
  });
}
function meetingReport(row){
  ui.meeting.replaceChildren();
  if(!row.report||!row.members) return;
  const details=tag('details','',ui.meeting);
  tag('summary','會議逐字稿',details);
  lines.forEach((line,i)=>tag('p',(i%2?'我　':'')+line,details));
  const b=tag('button','整理摘要、待辦與技術詞彙',ui.meeting);
  const notes=tag('div','',ui.meeting);
  b.onclick=()=>run(async()=>{
    status('整理會議中…');
    notes.textContent=(await api('minutes/'+row.id,{})).text;
  });
}
