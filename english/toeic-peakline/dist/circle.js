'use strict';
// Shared by the journey view and the multiplayer room. No profile or interview text is imported.
const circle=(()=>{
  const store='peakline.circle.v1';
  const scenes=[
    ['08:10','街角咖啡店','Jessica Lucy','cafe','聊聊週末的社區科技展，邀朋友一起參加。','Invite the learner to a community tech fair. Negotiate a meeting time. One friend has a tight budget.','邀請朋友','確認時間','免費場次','含餐套票','free admission','a ticket including lunch'],
    ['09:00','轉乘月台','Lucy Sophie','station','班車取消，向同行者說明替代路線。','The train to the fair was canceled. Ask for a new route and a backup if it rains.','說明延誤','提出替代方案','改搭公車','共乘計程車','take the bus','share a taxi'],
    ['10:20','志工碰面','Sophie Olivia Emily','office','第一次見面，用英文爭取一個志工任務。','Welcome the learner to the fair. Ask which volunteer role fits them and how they would handle a visitor who needs help.','介紹專長','舉具體例子','接待訪客','支援展示','greet visitors','help with demos'],
    ['11:30','展示工作站','Rachel Grace Chloe','office','裝置讀值不穩，和工程師釐清原因。','At the fair a sensor shows intermittent spikes. Ask for a diagnostic step. Discuss evidence and a safe fallback for the demo.','提出假設','說明驗證','換備用板','播放預錄展示','use a spare board','play a recorded demo'],
    ['13:00','遠端協作','Nora Lily Mia','online','現場網路斷線，和遠端團隊協商。','The fair Wi-Fi is unreliable. Debate offline mode versus a retry queue. Ask about a failure mode and testing.','比較方案','說明風險','離線運作','稍後重送','work offline','queue retries'],
    ['14:40','訪客服務台','Emma Zoe Ava','phone','訪客錯過展示，安撫對方並提供補救。','A visitor missed the live demo. One speaker is the visitor and the others coordinate support. Ask for an apology and a realistic remedy.','表達同理','協調補救','再開一場','寄送摘要','run another session','send a summary'],
    ['17:10','主辦方簡報','Victoria Ella Ava','office','向主管報告進度，說服她接受下一步。','Review the fair. Challenge one assumption and ask for a next step with a clear owner. No invented metrics.','簡述成果','提出下一步','擴大試辦','先收集回饋','expand the pilot','collect feedback first'],
    ['19:30','晚餐小聚','Jessica Emily Victoria','bar','和朋友回顧今天，約定下次活動。','Over dinner, recall one choice from the fair, ask about a surprising moment and plan a future get-together.','分享感受','約下次見面','下次當講者','下次當觀眾','present at the next fair','attend as a guest']
  ].map(([time,place,people,space,summary,brief,first,second,a,b,x,y],i)=>({i,time,place,people:people.split(' '),space,summary,brief,first,second,choices:[a,b],outcomes:[x,y]}));
  const read=()=>JSON.parse(localStorage.getItem(store)||'{"events":[]}');
  const save=state=>localStorage.setItem(store,JSON.stringify(state));
  const day=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
  function story(state){
    const n=state.events.length,scene=scenes[n%scenes.length];
    const latest=state.events.at(-1);
    const past=state.events.findLast((e,i)=>e.note&&scene.people.includes(e.friend)&&
      !state.events.slice(i+1).some(step=>scenes[step.i].people.includes(e.friend)));
    const context=latest?'Previous decision: '+scenes[latest.i].outcomes[latest.choice]+'. ':'';
    const memory=past?'Only '+past.friend+' recalls this learner-approved note: '+JSON.stringify(past.note)+'. ':'';
    const complication=['','The schedule just moved up by 20 minutes.','Unexpected rain changes the plan.','A first-time visitor needs extra help.'][Math.floor(n/scenes.length)%4];
    const sceneText=('Roleplay at a fictional community tech fair. '+scene.brief+' '+complication+' '+context+memory+
      'Use one concrete detail from the context naturally. Ask one short question at a time. Offer choices: '+scene.outcomes.join(' or ')+'. Use '+state.level+' English. Practice '+state.focus+'.').slice(0,800);
    return {...scene,n,sceneText,complication,past};
  }
  let episode=null;
  function enter(resume=null){
    const state=read();
    if(!state.level||resume&&(resume.id!==state.id||resume.n!==state.events.length))return;
    episode={...story(state),id:state.id};
    const e=episode;
    if(!resume){
      $('preset').value=e.i<3||e.i===7?'11':'2';preset();
      members=e.people.slice();$('scene').value=e.sceneText;
      $('title').value='生活圈 · '+(e.n+1)+' · '+e.place;
    }
    $('environment').value=e.space;$('environment').dispatchEvent(new Event('change'));
    $('flow').value='natural';panel(2);
    $('circleCard').hidden=false;
    $('circleTitle').textContent=e.time+' · '+e.place+'　'+state.level;
    $('circleGoal').textContent=e.summary+'　第一輪「'+e.first+'」，第二輪「'+e.second+'」。'+e.complication;
    $('circleFriend').replaceChildren(...members.map(m=>new Option(m,m)));
    $('circleChoice').replaceChildren(...e.choices.map((v,i)=>new Option(v,i)));
    $('circleNote').value='';$('circleMessage').textContent='按「請主持人開場」開始，也可以直接用英文回答。';
    $('circleFinish').onclick=finish;
    if(resume){
      $('circleNote').value=resume.note;$('circleFriend').value=resume.friend;
      $('circleChoice').value=resume.choice;$('circleMessage').textContent='已回到上次的對話。';
    }
    $('circleCard').scrollIntoView({block:'start'});
    update();
  }
  function update(){
    if(!episode)return;
    const count=lines.filter(l=>l.speaker==='You'&&/[a-z]/i.test(l.text)).length;
    $('circleProgress').textContent='已回答 '+count+' / 2 輪 · '+members.join(' · ');
    $('circleFinish').disabled=!!busy||count<2||!lines.some(l=>l.speaker!=='You');
    $('setup').disabled=$('preset').disabled=true;
  }
  function finish(){
    try{
      const state=read();
      if(state.events.length!==episode.n||state.id!==episode.id)return $('circleMessage').textContent='進度已變更，請回到生活圈重新開啟。';
      const responses=lines.filter(l=>l.speaker==='You');
      const spoken=responses.filter(l=>l.duration>0);
      state.events.push({date:day(),i:episode.i,choice:+$('circleChoice').value,friend:$('circleFriend').value,
        note:$('circleNote').value.trim(),turns:responses.length,totalWords:responses.reduce((n,l)=>n+l.text.split(/\s+/).length,0),seconds:spoken.reduce((n,l)=>n+l.duration,0),
        words:spoken.reduce((n,l)=>n+l.text.split(/\s+/).length,0),waits:spoken.map(l=>l.wait).filter(Number.isFinite)});
      save(state);closeMic();location.href='journey.html#circle';
    }catch{$('circleMessage').textContent='無法保存，請檢查瀏覽器儲存空間。';}
  }
  function leave(){
    episode=null;$('circleCard').hidden=true;
  }
  function checkpoint(){
    return episode?{id:episode.id,n:episode.n,friend:$('circleFriend').value,
      choice:$('circleChoice').value,note:$('circleNote').value}:null;
  }
  return {read,save,scenes,story,enter,leave,update,store,day,checkpoint};
})();
