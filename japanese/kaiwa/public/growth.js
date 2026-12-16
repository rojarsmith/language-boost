const axes=['聽力','口語','發音','文法','字彙','商務'];
const tests={
 N5:[
 ['朝は七時に起きます。','幾點起床？','七點','六點','八點'],
 ['机の下に猫がいます。','貓在哪裡？','桌下','椅子上','門外'],
 ['パンを二つください。','要買幾個麵包？','兩個','一個','三個']],
 N4:[
 ['雨が降ったら、駅まで迎えに行きます。','什麼情況會去接人？','下雨','車子故障','遲到'],
 ['この本は来週の水曜日までに返してください。','最遲何時歸還？','下週三','本週三','下週四'],
 ['切符を買ってから、東口で待っていてください。','買票後要去哪？','東口','月台','西口']],
 N3:[
 ['予約していた店が休みだったので、向かいの店に入りました。','為何換餐廳？','原店休息','沒有預約','座位客滿'],
 ['今から出れば、急がなくても間に合いますよ。','對方怎麼建議？','現在出發即可','要跑步才來得及','明天再去'],
 ['薬のせいか、今日は眠くて仕方がありません。','說話者目前如何？','很想睡覺','毫無睡意','忘了服藥']],
 N2:[
 ['予算が足りないわけではありませんが、今は見送るべきでしょう。','對方主張什麼？','暫緩執行','增加預算','立即簽約'],
 ['納期を守るには、仕様の一部を変更せざるを得ません。','想要如期交付必須怎麼做？','更改部分規格','取消訂單','維持規格'],
 ['急な依頼にもかかわらず、当日中に対応していただきました。','對方如何處理？','當日就完成處理','拒絕臨時要求','要求另約日期']],
 N1:[
 ['反対意見が相次いだとはいえ、計画そのものが白紙に戻ったわけではない。','計畫目前如何？','尚未撤銷','已經作廢','全體同意'],
 ['採算はともかく、地域にとっての意義は疑うべくもありません。','說話者肯定什麼？','地方價值','短期獲利','成本降低'],
 ['現場の苦労をよそに、上層部はさらなる効率化を求めている。','說話者如何看待高層？','忽略現場困難','體恤基層','已同意增員']],
 'J-TEST 商務':[
 ['お手数ですが、修正箇所を赤字で示した上で、再度ご送付願えますか。','寄出前應做什麼？','用紅字標明更動','刪除註記','轉成紙本'],
 ['先方の承認が下り次第、量産に移る段取りです。','量產的前提是什麼？','客戶批准','收到尾款','設備更新'],
 ['本日の打ち合わせは、担当者の都合により、明日の同じ時刻に延期となりました。','會議改到哪時？','明天同一時間','今天稍後','下週同一天']]
};
const pendingScores=new Set();
function logOutcome(axis,fraction){
  const req=api('outcome',{axis,fraction}).catch(()=>ui.notice.textContent='本次練習指標未儲存').finally(()=>pendingScores.delete(req));
  pendingScores.add(req);
}
function drawRadar(axesData){
  const g=ui.radar.getContext('2d');
  g.clearRect(0,0,560,460);
  const point=(i,r)=>[280+Math.sin(i*Math.PI/3)*r,230-Math.cos(i*Math.PI/3)*r];
  function polygon(radii,color){
    g.beginPath();
    radii.forEach((r,i)=>g.lineTo(...point(i,r)));
    g.closePath();g.strokeStyle=color;g.lineWidth=2;g.stroke();
  }
  for(let i=1;i<=5;i++) polygon(axes.map(()=>i*34),'#c6d7d0');
  const radii=axesData.map(a=>1.7*(a.score??0));
  if(axesData.every(a=>a.n)){
    polygon(radii,'#18594e');g.fillStyle='#20887232';g.fill();
  }
  axes.forEach((label,i)=>{
    g.beginPath();g.moveTo(280,230);g.lineTo(...point(i,170));g.strokeStyle='#afcbbb';g.stroke();
    g.textAlign='center';g.font='bold 19px sans-serif';g.fillStyle='#17473e';
    g.fillText(label+' '+(axesData[i].score??'—'),...point(i,208));
    if(axesData[i].n){
      g.beginPath();g.moveTo(280,230);g.lineTo(...point(i,radii[i]));g.strokeStyle='#168570';g.lineWidth=5;g.stroke();
      g.beginPath();g.arc(...point(i,radii[i]),7,0,Math.PI*2);g.fill();
    }
  });
}
async function growthReport(){
  await Promise.all(pendingScores);
  const data=await api('growth'),p=ui.period.value;
  const {now,previous}=data[p];
  const target=readLocal('turns'+p,p==='7'?35:150);
  ui.targetTurns.value=ui.goalBar.max=target;
  ui.goalBar.value=now.turns;
  ui.reviewPeriod.textContent='近 '+p+' 天 · 完成 '+now.sessions+' 場，回答 '+now.turns+' / '+target+' 次，前期 '+previous.turns+' 次 · 累積教材與字幕卡 '+data.vocab+' 張';
  drawRadar(now.axes);
  ui.ranking.replaceChildren();
  tag('strong','優先練習 · 依指標由低至高',ui.ranking);
  const rank=now.axes.map((a,i)=>({...a,i})).sort((a,b)=>(a.score??101)-(b.score??101));
  for(const {i,n,score} of rank){
    const prev=previous.axes[i].score;
    tag('div',axes[i]+'　'+(n?score+'% · '+n+' 筆'+(prev==null?'':' · 前期 '+prev+'%'):'尚無紀錄'),ui.ranking);
  }
}
async function adaptLevel(){
  const axesData=(await api('growth'))['30'].now.axes;
  const reliable=axesData.filter((a,i)=>[0,2,3,5].includes(i)&&a.n>=3);
  if(!reliable.length) return;
  const mean=reliable.reduce((n,a)=>n+a.score,0)/reliable.length;
  ui.level.value=mean>=85?'advanced':mean>=60?'intermediate':'beginner';
}
function challenge(level,i=0,correct=0){
  interrupt();
  const root=ui.challenge;
  root.replaceChildren();
  for(const b of ui.levels.children) b.setAttribute('aria-pressed',String(b.textContent===level));
  const questions=tests[level];
  if(i===questions.length){
    tag('strong',level+' · 答對 '+correct+' / '+i,root);
    tag('button','再練一次',root).onclick=()=>challenge(level);
    return;
  }
  const [text,prompt,...choices]=questions[i];
  tag('h3',(i+1)+' / '+questions.length+'　'+prompt,root);
  const listen=tag('button','▷ 播放題目',root);
  const options=tag('div','',root);options.className='row';
  const order=choices.slice();
  for(let j=order.length-1;j>0;j--){
    const k=Math.floor(Math.random()*(j+1));[order[k],order[j]]=[order[j],order[k]];
  }
  let answered=false;
  listen.onclick=()=>run(async()=>{
    interrupt();
    const ticket=generation;
    const audio=await api('speak',{voice:'voicevox',text,role:level.startsWith('J-')?'manager':'teacher'});
    if(ticket!==generation) return;
    await playBlob(audio,1);
    if(!answered) for(const b of options.children) b.disabled=false;
  });
  for(const option of order){
    const b=tag('button',option,options);b.disabled=true;
    b.onclick=()=>{
      if(answered) return;
      answered=true;
      const hit=option===choices[0];
      for(const other of options.children) other.disabled=true;
      logOutcome(level.startsWith('J-')?5:0,Number(hit));
      tag('p',(hit?'答對了':'請再聽一次')+'　'+text+'　正解 · '+choices[0],root);
      tag('button',i+1===questions.length?'結果':'下一題',root).onclick=()=>challenge(level,i+1,correct+Number(hit));
      growthReport().catch(e=>ui.notice.textContent=e.message);
    };
  }
}
function setupGrowth(){
  ui.period.onchange=()=>run(growthReport);
  ui.saveGoal.onclick=()=>run(async()=>{
    if(!ui.targetTurns.checkValidity()||!ui.targetTurns.value) throw Error('請輸入 1 到 9999 的整數');
    writeLocal('turns'+ui.period.value,Number(ui.targetTurns.value));
    await growthReport();
  });
  ui.adapt.checked=readLocal('adapt',false);
  ui.adapt.onchange=()=>writeLocal('adapt',ui.adapt.checked);
  for(const level of Object.keys(tests)) tag('button',level,ui.levels).onclick=()=>challenge(level);
}
function latencyReport(){
  for(const [label,key] of [['辨識','asr'],['首字','token'],['合成','tts'],['含停頓估計','total']]){
    const arr=metrics.map(m=>m[key]).filter(Number.isFinite).sort((a,b)=>a-b);
    if(arr.length){
      const pct=p=>Math.round(arr[Math.ceil(p*arr.length)-1]);
      tag('div',label+'　P50 '+pct(.5)+' ms · P95 '+pct(.95)+' ms　'+arr.length+' 次',ui.speed);
    }
  }
  tag('small','角色動畫最近取樣 '+fps+' FPS · 目標 30 FPS',ui.speed);
}
