const drills=['跟讀','聽寫','限時理解','關鍵資訊','多人辨識','快速語音','噪音挑戰','電話日語','口音對照'];
// Transcript, listening prompt, correct choice followed by distractors.
const items=[
 ['会議は午後三時からです。','會議幾點開始？','下午三點','上午三點','下午四點'],
 ['明日は何時に駅で会いますか？','對方在確認什麼？','明天在車站見面的時間','今天公車的班次','明天的天氣'],
 ['次の電車は四番線から出ます。','下一班車在哪個月台？','四號','三號','七號'],
 ['受付は九時半に始まります。','幾點開始報到？','九點半','八點半','九點整'],
 ['お会計は千二百円です。','總共多少錢？','1,200 日圓','1,020 日圓','2,100 日圓'],
 ['今夜は雨なので、散歩はやめましょう。','對方建議做什麼？','取消散步','帶傘去散步','明早去跑步'],
 ['納期を金曜日から月曜日に変更しました。','新的交期是星期幾？','一','五','三'],
 ['荷物はホテルの入口に置いてください。','行李要放哪裡？','飯店入口','房間裡','車站旁'],
 ['予約は二名で、窓側の席をお願いします。','客人希望坐哪裡？','靠窗','吧台','包廂'],
 ['午前の便は欠航です。午後の便に振り替えます。','航空公司如何處理？','改搭下午班機','提前出發','只接受退票'],
 ['面接は木曜日の十時、場所は六階です。','面試在幾樓？','六樓','十樓','四樓'],
 ['お名前と電話番号をお願いします。','需要提供哪些資料？','姓名與電話','地址與郵遞區號','電話與生日'],
 ['ただいま席を外しております。折り返しお電話します。','接下來會怎麼處理？','稍後回電','立即轉接','寄送文件'],
 ['すみません、もう少しゆっくり話していただけますか。','對方希望你怎麼做？','放慢速度','提高音量','改用英文'],
 ['来週の火曜日までに見積書を送ってください。','何時以前要寄報價單？','下週二','本週五','下週四'],
 ['恐れ入りますが、内線の二百三番にお願いします。','要轉哪個分機？','203','230','302']
];
const scenes=[
 [['manager','今日は誰がテストを担当しますか？'],['engineer','私がテストをします。'],['mayu','では、私は資料を作ります。'],'誰負責測試？',1],
 [['partner','週末は何をしようか？'],['aoi','映画はどう？'],['hina','私は水族館に行きたいな。'],'誰想去水族館？',2],
 [['client','月曜日までにお願いできますか？'],['sales','社内で確認します。'],['manager','金曜日に返事をします。'],'誰要求週一前交付？',0],
 [['rin','駅で会いましょう。'],['emily','三時でいいですか？'],['teacher','四時なら行けます。'],'誰提議三點見面？',1]
];
const sequences=[[0,1,5,13,6,10,8,4],[1,3,2,0,4,8,11,13],[5,7,9,12,13,1,6,8],[2,3,4,6,10,14,15,0],[0,1,2,3],[6,9,12,14,10,15],[3,5,7,8,11,2],[12,15,14,11,13],[1,0]];
let drill=0,offset=0,question,heard=false,graded=false,timer,earRun=0,playing=false,stats={},variants;
function saveStats(){
  try{localStorage.setItem('kaiwa-listening-v1',JSON.stringify(stats));}catch{}
}
function scoring(){
  const data=stats[drill]||[0,0];
  ui.earScore.textContent='答對 '+data[0]+' / '+data[1];
  ui.earHistory.textContent='本機瀏覽器 · '+drills.map((name,i)=>name+' '+(stats[i]||[0,0]).join('/')).join('　');
}
let pendingSpeech;
function leaveEar(){
  pendingSpeech?.abort();
  earRun++;
  clearInterval(timer);
  interrupt();
  recorded=null;
  if(source){source.stop();source=null;}
  playing=false;
}
function earControls(){
  const recording=!!mic?.lab&&!ui.ear.hidden;
  for(const b of ui.drills.children) b.disabled=busy||recording;
  for(const key of ['origin','degree','tempo','hear','nextEar','compareJa','relisten','revealEar','resetEar']){
    ui[key].disabled=busy||recording;
  }
  ui.follow.disabled=(!heard||busy||playing)&&!recording;
  ui.follow.textContent=recording?'停止跟讀':'錄製跟讀';
  ui.checkEar.disabled=ui.dictation.disabled=busy||!heard||graded;
  for(const b of ui.choices.children) b.disabled=busy||!heard||graded||playing;
  ui.revealEar.disabled ||= !heard||graded;
}
function newQuestion(){
  leaveEar();
  heard=graded=false;
  const seq=sequences[drill],i=seq[offset%seq.length];
  const multi=drill===4;
  if(multi){
    const [a,b,c,prompt,target]=scenes[i];
    const turns=[a,b,c];
    const options=turns.map(t=>nickname(t[0]));
    question={prompt,turns,options,correct:options[target]};
  }else{
    const [line,prompt,...options]=items[i];
    question={turns:[['teacher',line]],prompt,options,correct:options[0]};
  }
  ui.earIndex.textContent=drills[drill]+'　'+(offset%seq.length+1)+' / '+seq.length;
  ui.question.textContent=drill===0?'先聽，再用麥克風跟讀':drill===1?'寫下你聽到的日文':question.prompt;
  ui.writeIn.hidden=drill!==1;
  ui.dictation.value=ui.timer.textContent=ui.feedback.textContent='';
  ui.follow.hidden=drill!==0;
  ui.relisten.hidden=true;
  ui.choices.replaceChildren();
  if(drill>=2){
    const choices=question.options.slice();
    for(let j=choices.length-1;j>0;j--){
      const k=Math.floor(Math.random()*(j+1));
      [choices[j],choices[k]]=[choices[k],choices[j]];
    }
    for(const option of choices){
      const button=tag('button',option,ui.choices);
      button.onclick=()=>grade(option===question.correct);
    }
  }
  if(multi){
    ui.timer.textContent='可先點姓名熟悉聲線，再播放完整對話。';
    for(const [k] of question.turns){
      const name=tag('button','▷ '+nickname(k),ui.timer);
      name.onclick=()=>run(()=>preview(k));
    }
  }
  for(const b of ui.drills.children) b.setAttribute('aria-pressed',String(Number(b.value)===drill));
  ui.origin.disabled=multi;
  ui.origin.parentElement.hidden=multi;
  ui.degreeLabel.hidden=ui.compareJa.hidden=multi||!ui.origin.value;
  ui.sourceNote.textContent=multi?'三位不同的 VOICEVOX 角色，請辨識說話者。':ui.origin.value?
    'Qwen3-TTS 模擬母語背景。強度是合成指示，未經母語者盲測。自訂組合需即時合成，可能等候較久。':'VOICEVOX:冥鳴ひまり · 可切換九種模擬口音比較。';
  scoring();
  earControls();
}
function normalizeAnswer(text){
  return text.normalize('NFKC').replace(/[\s。、？！!?.,]/g,'').replace(/三時/g,'3時').replace(/四番/g,'4番').replace(/九時/g,'9時').replace(/千二百/g,'1200');
}
let heardAt;
function grade(correct,extra=''){
  if(graded) return;
  clearInterval(timer);
  graded=true;
  if(drill>=2&&heardAt&&!extra) writeLocal('reactions',[...readLocal('reactions',[]),Math.round(performance.now()-heardAt)].slice(-30));
  const data=stats[drill]??=[0,0];
  data[1]++;if(correct) data[0]++;
  if(drill!==0) logOutcome(0,Number(correct));
  saveStats();
  scoring();
  const transcript=question.turns.map(([k,t])=>(drill===4?nickname(k)+'　':'')+t).join('\n');
  ui.feedback.textContent=(correct?'✓ 答對了':'再聽一次，留意關鍵詞')+(extra?'\n'+extra:'')+'\n'+transcript+(drill>=2?'\n答案　'+question.correct:'');
  earControls();
}
async function hear(standard){
  interrupt();
  stopBed();
  clearInterval(timer);
  const ticket=++earRun;
  pendingSpeech=new AbortController();
  if(mixer||ui.environment.value!=='quiet') initMix();
  playing=true;
  ui.timer.textContent='正在準備音訊…';
  try{
    const accent=standard||drill===4?'':ui.origin.value;
    const clips=await Promise.all(question.turns.map(([role,text])=>api('speak',{role,text,voice:'voicevox',accent,strength:ui.degree.value},pendingSpeech.signal)));
    if(ticket!==earRun) return;
    ui.timer.textContent='播放中…';
    for(const blob of clips){
      if(ticket!==earRun) return;
      await playBlob(blob,Number(ui.tempo.value));
      await waitEnded();
    }
    if(ticket!==earRun) return;
    heardAt=performance.now();
    heard=true;
    ui.timer.textContent='';
    if(drill===2&&!graded){
      const deadline=performance.now()+6000;
      ui.timer.textContent='剩下 6 秒';
      timer=setInterval(()=>{
        const left=Math.ceil((deadline-performance.now())/1000);
        ui.timer.textContent=left>0?'剩下 '+left+' 秒':'時間到';
        if(left<=0) grade(false,'超時');
      },100);
    }
  }catch(e){
    if(e.name!=='AbortError') throw e;
  }finally{
    pendingSpeech=null;
    playing=false;
    if(ui.timer.textContent==='正在準備音訊…') ui.timer.textContent='';
  }
}
async function setupEar(){
  variants=await api('accents');
  for(const [key,name] of Object.entries(variants.options)) ui.origin.add(new Option(name+' · 模擬',key));
  drills.forEach((name,i)=>{
    const b=tag('button',name,ui.drills);
    b.value=i;
    b.onclick=()=>{
      drill=i;offset=0;
      ui.tempo.value=i===5?'1.25':'1';
      ui.origin.value=i===8?'us':'';
      sceneSound(i===6?'cafe':i===7?'phone':'quiet');
      newQuestion();
    };
  });
  ui.hear.onclick=()=>run(()=>hear(false));
  ui.compareJa.onclick=()=>run(()=>hear(true));
  ui.halt.onclick=()=>{
    earRun++;
    pendingSpeech?.abort();
    clearInterval(timer);
    interrupt();
    stopBed();
    ui.timer.textContent='已停止';
  };
  ui.origin.onchange=ui.degree.onchange=newQuestion;
  ui.nextEar.onclick=()=>{offset++;newQuestion();};
  ui.revealEar.onclick=()=>grade(false,'已查看原文');
  ui.checkEar.onclick=()=>grade(normalizeAnswer(ui.dictation.value)===normalizeAnswer(question.turns[0][1]),'聽寫只比對文字，漢字與假名可能有差別。');
  ui.dictation.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing) ui.checkEar.click();};
  ui.follow.onclick=()=>mic?mic.node.port.postMessage('stop'):run(async()=>{
    await capture(false,async data=>{
      recorded=data;
      ui.relisten.hidden=false;
      const r=await api('listen/ja',data);
      const note='辨識結果　'+r.text+'（僅比對文字，不評分發音）';
      if(!graded) grade(normalizeAnswer(r.text)===normalizeAnswer(question.turns[0][1]),note);
      else ui.timer.textContent=note;
    });
  });
  ui.relisten.onclick=()=>{interrupt();listenBack();};
  ui.resetEar.onclick=()=>{
    if(confirm('清除本瀏覽器的全部聽力成績？')){stats={};saveStats();writeLocal('reactions',[]);scoring();}
  };
  try{stats=JSON.parse(localStorage.getItem('kaiwa-listening-v1'))||{};}catch{}
}
