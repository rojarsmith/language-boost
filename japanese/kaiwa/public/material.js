let clips=[],clipIndex=0,bookUrl,bookVersion=0,playVersion=0,bookTimeout,bookFrame,paintWord,materialAudio;
function bookControls(){
  const captureHere=mic?.lab&&!ui.material.hidden;
  ui.movie.controls=!captureHere;
  for(const el of ui.material.querySelectorAll('button,input,select,textarea')){
    if(!el.classList.contains('word')) el.disabled=!!mic||busy;
  }
  ui.myClip.disabled ||= !recorded;
  if(captureHere) ui.shadow.disabled=false;
  ui.shadow.textContent=captureHere?'停止跟讀':'錄製跟讀';
}
function stopMaterial(){
  playVersion++;
  clearTimeout(bookTimeout);
  cancelAnimationFrame(bookFrame);
  ui.movie.pause();
  ui.movie.controls=true;
  if(!ui.material.hidden) interrupt();
  if(source){source.stop();source=null;}
}
function clearMaterial(){
  stopMaterial();
  bookVersion++;
  if(bookUrl) URL.revokeObjectURL(bookUrl);
  ui.movie.removeAttribute('src');ui.movie.load();
  bookUrl=materialAudio=recorded=paintWord=null;
  clips=[];
  ui.movie.hidden=ui.lessonTools.hidden=true;
  ui.bookState.textContent=ui.clipResult.textContent='';
  ui.reader.replaceChildren();ui.playlist.replaceChildren();
}
function parseSubtitles(text){
  const stamp=value=>value.replace(',','.').split(':').reduce((n,v)=>60*n+Number(v),0);
  const rows=[];
  for(const block of text.replace(/\r/g,'').trim().split(/\n\s*\n/)){
    const lines=block.split('\n');
    const i=lines.findIndex(l=>l.includes('-->'));
    if(i<0) continue;
    const m=lines[i].match(/([\d:. ,]+?)\s*-->\s*([\d:.,]+)/);
    if(!m) continue;
    const start=stamp(m[1].trim()),end=stamp(m[2]);
    const sentence=lines.slice(i+1).join(' ').replace(/<[^>]*>/g,'').trim();
    if(Number.isFinite(start)&&start>=0&&Number.isFinite(end)&&end>start&&sentence) rows.push({start,end,text:sentence});
  }
  if(text.includes('-->')) return rows;
  return text.split(/(?<=[。！？!?])|\n/u).flatMap(s=>s.trim().match(/.{1,200}/gu)||[]).map(text=>({text}));
}
async function transcribeMaterial(file){
  if(file.size>250*1024*1024) throw Error('自動辨識支援 250 MB 以內的影音，長影片請搭配字幕。');
  if(ui.movie.duration>1800&&Number.isFinite(ui.movie.duration)) throw Error('超過 30 分鐘請搭配字幕。');
  ui.bookState.textContent='正在本機解碼…';
  try{materialAudio=await decode(file);}catch{throw Error('無法解碼音軌，請使用帶音訊的 MP3、WAV、MP4 或 WebM。');}
  const rows=[];
  let pos=0;
  while(pos<materialAudio.length){
    ui.bookState.textContent='Whisper 辨識中 · '+Math.round(100*pos/materialAudio.length)+'%';
    let end=Math.min(pos+16000*40,materialAudio.length);
    if(end<materialAudio.length){
      let min=Infinity,cut=end;
      for(let i=end-64000;i<end-1600;i+=800){
        let e=0;
        for(let j=i;j<i+1600;j++) e+=materialAudio[j]**2;
        if(e<min){min=e;cut=i+800;}
      }
      end=cut;
    }
    const batch=await api('transcribe',materialAudio.slice(pos,end));
    rows.push(...batch.map(c=>({...c,start:c.start+pos/16000,end:c.end+pos/16000})));
    pos=end;
  }
  materialAudio=null;
  return rows;
}
async function loadMaterial(files,plain){
  clearMaterial();
  const media=files.find(f=>/\.(mp3|mp4|webm|wav)$/i.test(f.name));
  const sub=files.find(f=>/\.(srt|vtt|txt)$/i.test(f.name));
  if(sub) plain=await sub.text();
  if(media){
    const v=ui.movie;
    bookUrl=URL.createObjectURL(media);
    v.hidden=false;
    await new Promise((resolve,reject)=>{
      v.onloadedmetadata=resolve;
      v.onerror=()=>reject(Error('瀏覽器不支援此影音編碼'));
      v.src=bookUrl;
    });
  }
  clips=plain?.trim()?parseSubtitles(plain):media?await transcribeMaterial(media):[];
  if(!clips.length) throw Error('找不到可練習的句子，請檢查文字、字幕或音軌。');
  if(clips.some(c=>c.text.length>400)) throw Error('單句超過 400 字，請分段再載入。');
  if(bookUrl&&clips.some(c=>c.start==null)) throw Error('影音請搭配有時間碼的 SRT 或 VTT，或單獨載入影音自動辨識。');
  ui.lessonTools.hidden=false;
  ui.bounds.hidden=!bookUrl;
  for(const [i,c] of clips.entries()){
    const button=tag('button',(i+1)+'　'+c.text,ui.playlist);
    button.onclick=()=>run(()=>selectClip(i));
  }
  await selectClip(0);
}
async function selectClip(i){
  stopMaterial();
  clipIndex=i;
  const item=clips[i],version=++bookVersion;
  if(bookUrl&&item.start<ui.movie.duration) ui.movie.currentTime=item.start;
  ui.fromSec.value=item.start??0;
  ui.toSec.value=item.end??0;
  ui.bookState.textContent=(i+1)+' / '+clips.length+'　'+(bookUrl?'原音':'VOICEVOX 示範');
  ui.clipResult.textContent='';
  recorded=paintWord=null;
  for(const [n,b] of [...ui.playlist.children].entries()) b.setAttribute('aria-pressed',String(n===i));
  const update=await studyLine(ui.reader,item.text);
  if(version===bookVersion){
    paintWord=update;
    if(ui.autoNote.checked) ui.reader.querySelector('.row button:last-child').onclick();
  }
}
async function playClip(){
  stopMaterial();
  const ticket=playVersion;
  const v=bookUrl?ui.movie:player;
  const a=Number(ui.fromSec.value),b=Number(ui.toSec.value);
  const speed=Number(ui.slow.value);
  if(bookUrl){
    if(a<0||!(b>a)||a>=v.duration||b>v.duration+.25) throw Error('請確認 A、B 時間在影音長度內，且 B 大於 A。');
    v.currentTime=a;v.playbackRate=speed;await v.play();
  }else{
    const blob=await api('speak',{voice:'voicevox',text:clips[clipIndex].text});
    if(ticket!==playVersion) return;
    await playBlob(blob,speed);
  }
  function check(){
    if(ticket!==playVersion) return;
    const pos=bookUrl?(v.currentTime-a)/(b-a):v.currentTime/v.duration;
    paintWord?.(pos);
    if(pos>=1||v.ended){
      v.pause();
      const next=ui.repeat.value==='next';
      if(ui.repeat.value==='once'||next&&clipIndex===clips.length-1) return;
      bookTimeout=setTimeout(()=>run(async()=>{
        if(ticket!==playVersion) return;
        if(next) await selectClip(clipIndex+1);
        await playClip();
      }),Math.min(30,Math.max(0,Number(ui.gap.value)))*1000);
    }else if(!v.paused) bookFrame=requestAnimationFrame(check);
  }
  check();
}
function setupMaterial(){
  ui.autoNote.onchange=()=>{if(ui.autoNote.checked) ui.reader.querySelector('.row button:last-child')?.click();};
  ui.imports.onchange=()=>{
    const files=Array.from(ui.imports.files);
    ui.imports.value='';
    if(files.length) run(()=>loadMaterial(files));
  };
  ui.clearBook.onclick=()=>{clearMaterial();ui.scriptText.value='';};
  ui.parseText.onclick=()=>run(()=>loadMaterial([],ui.scriptText.value));
  ui.prevClip.onclick=()=>run(()=>selectClip(Math.max(0,clipIndex-1)));
  ui.nextClip.onclick=()=>run(()=>selectClip(Math.min(clips.length-1,clipIndex+1)));
  ui.clip.onclick=()=>run(playClip);
  ui.pauseClip.onclick=stopMaterial;
  ui.slow.onchange=()=>{(bookUrl?ui.movie:player).playbackRate=Number(ui.slow.value);};
  ui.shadow.onclick=()=>mic?mic.node.port.postMessage('stop'):run(async()=>{
    stopMaterial();
    await capture(false,async data=>{
      recorded=data;
      const p=await api('pitch',data);
      const {text}=await api('listen/ja',data);
      ui.clipResult.textContent='辨識文字　'+text+'　'+p.seconds+' 秒 · 停頓候選 '+p.pauses+' 次　'+
        (normalizeAnswer(text)===normalizeAnswer(clips[clipIndex].text)?'文字一致':'請比對原文，漢字與假名可能影響結果。');
    });
  });
  ui.myClip.onclick=()=>{stopMaterial();listenBack();};
  ui.clipCard.onclick=()=>run(async()=>{
    const front=clips[clipIndex].text;
    const {text}=await api('explain',{text:front});
    await api('vocabulary',{front,back:text.slice(0,600)});
    ui.clipResult.textContent='已加入複習　'+text;
  });
  ui.toLab.onclick=()=>run(async()=>{
    const text=clips[clipIndex].text;
    if(text.length>100) throw Error('逐拍分析限 100 字，請選較短的句子。');
    await visit('lab');
    ui.phrase.value=text;ui.phrase.oninput();
    ui.tip.textContent='教材跟讀 · 使用 VOICEVOX 重新示範後，錄製短句比較音拍。';
  });
}
