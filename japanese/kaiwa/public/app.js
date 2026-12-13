const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(e => [e.id,e]));
const voices = {
  ja: {jf_alpha:'日語 · Alpha',jf_tebukuro:'日語 · Tebukuro',jf_gongitsune:'日語 · Gongitsune',jf_nezumi:'日語 · Nezumi'},
  en: {af_heart:'美式 · Heart',af_bella:'美式 · Bella',bf_emma:'英式 · Emma'}
};
const scenes = [
  ['在咖啡店練習點餐','聊昨天做了什麼','車站問路與轉車'],
  ['週末一起安排旅行','下班後討論晚餐','約會遲到後道歉'],
  ['晨會報告專案進度','交期延誤，協商新期限','一對一討論職涯發展']
];
const openings = [
  ['いらっしゃいませ。お飲み物は何になさいますか？','昨日は何をしましたか？','すみません、東京駅に行きたいんですが、何番線ですか？'],
  ['週末、一緒にどこに行こうか？','今日もお疲れさま。晩ご飯、何が食べたい？','ずっと待ってたよ。何かあったの？'],
  ['おはようございます。昨日の作業はどこまで進みましたか？','納期に間に合いそうですか？','次はどんな仕事に挑戦したいですか？']
];
const player = new Audio();
let historyLines = [], recording, busy = false, url, key, revealed;
function controls(){
  for(const name of ['start','lang','role','scene','level','voice','answer','send','mic','play','show','help']){
    ui[name].disabled = busy || (!!recording && name !== 'mic') ||
      (!historyLines.length && ['answer','send','mic','play','show','help'].includes(name));
  }
  ui.mic.textContent = recording ? '■ 停止錄音' : '● 錄音';
}
function draw(){
  ui.log.replaceChildren();
  if(!historyLines.length) ui.log.innerHTML='<div id="empty"><b>今日も、話そう。</b>選好角色和情境，開始新對話。<br>先聽一句，再用自己的話回答。</div>';
  historyLines.forEach((line,i)=>{
    const p = document.createElement('p');
    if(i%2) p.className='mine';
    p.textContent = i%2 || !ui.hide.checked || i===revealed ? line : '♫　聽一聽，再回答';
    ui.log.append(p);
  });
  ui.log.scrollTop = ui.log.scrollHeight;
  controls();
}
function reset(){
  player.pause();
  historyLines=[];
  ui.hint.textContent=ui.status.textContent=ui.answer.value='';
  revealed=-1;
  draw();
}
function configure(){
  ui.voice.replaceChildren(...Object.entries(voices[ui.lang.value]).map(([k,v])=>new Option(v,k)));
  ui.voice.selectedIndex=ui.role.selectedIndex;
  const list=scenes[ui.role.selectedIndex];
  ui.ideas.replaceChildren(...list.map(s=>new Option(s,s)));
  ui.scene.value=list[0];
  reset();
}
async function run(fn){
  if(busy) return;
  busy=true;
  controls();
  try{await fn();ui.status.textContent='';}
  catch(e){ui.status.textContent=e.message;}
  finally{busy=false;controls();}
}
async function post(path,data){
  const raw=data instanceof Float32Array;
  const res=await fetch('/'+path,{method:'POST',headers:{'X-Kaiwa':'1','Content-Type':raw?'application/octet-stream':'application/json'},
    body:raw?data:JSON.stringify(data)});
  if(!res.ok){
    const detail=(await res.json().catch(()=>({}))).detail;
    throw Error(typeof detail==='string'?detail:'本機服務無法處理，請重試');
  }
  return path==='speak'?res.blob():(await res.json()).text;
}
function chat(lines,hint=false){
  ui.status.textContent='正在思考…';
  return post('chat',{role:ui.role.value,lang:ui.lang.value,level:ui.level.value,
    scene:ui.scene.value.trim(),history:lines.slice(hint?-9:-10),hint});
}
async function play(){
  player.pause();
  const data={voice:ui.voice.value,text:historyLines.at(-1)};
  if(key!==JSON.stringify(data)){
    ui.status.textContent='正在合成語音，首次載入較久…';
    const blob=await post('speak',data);
    if(url) URL.revokeObjectURL(url);
    player.src=url=URL.createObjectURL(blob);
    key=JSON.stringify(data);
  }
  player.currentTime=0;
  player.playbackRate=parseFloat(ui.rate.value);
  try{await player.play();}catch{throw Error('請點「重播」播放聲音');}
}
async function turn(first){
  const answer=ui.answer.value.trim();
  if(!ui.scene.value.trim()) throw Error('請輸入練習情境');
  if(!first && !answer) throw Error('請錄音或輸入回答');
  player.pause();
  const lines=first?[]:[...historyLines,answer];
  const role=ui.role.selectedIndex;
  const opening=first && ui.lang.value==='ja' && ui.level.value==='beginner'
    && openings[role][scenes[role].indexOf(ui.scene.value)];
  const reply=opening || await chat(lines);
  historyLines=[...lines,reply];
  revealed=-1;
  ui.answer.value=ui.hint.textContent='';
  draw();
  await play();
}
ui.start.onclick=()=>run(()=>turn(true));
ui.send.onclick=()=>run(()=>turn(false));
ui.answer.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing) ui.send.click();};
ui.rate.onchange=()=>player.playbackRate=parseFloat(ui.rate.value);
ui.lang.onchange=ui.role.onchange=configure;
ui.scene.oninput=reset;
ui.voice.onchange=()=>{player.pause();if(historyLines.length) run(play);};
ui.hide.onchange=()=>{revealed=-1;draw();};
ui.play.onclick=()=>run(play);
ui.show.onclick=()=>{revealed=historyLines.length-1;draw();};
ui.help.onclick=()=>run(async()=>{ui.hint.textContent=await chat(historyLines,true);});
ui.mic.onclick=()=>{
  if(recording){recording.stop();return;}
  run(async()=>{
    player.pause();
    let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true}});
      const rec=new MediaRecorder(stream);
      const chunks=[];
      rec.ondataavailable=e=>chunks.push(e.data);
      rec.onstop=()=>{
        clearTimeout(timer);
        stream.getTracks().forEach(t=>t.stop());
        recording=null;
        run(async()=>{
          ui.status.textContent='辨識中，完成後請確認文字再送出…';
          const ctx=new OfflineAudioContext(1,1,16000);
          const audio=await ctx.decodeAudioData(await new Blob(chunks).arrayBuffer());
          ui.answer.value=await post('listen/'+ui.lang.value,audio.getChannelData(0));
        });
      };
      rec.start();
      recording=rec;
      const timer=setTimeout(()=>{if(rec.state==='recording') rec.stop();},30000);
    }catch{
      stream?.getTracks().forEach(t=>t.stop());
      throw Error('無法錄音，請允許麥克風權限或改用打字');
    }
  });
};
configure();
