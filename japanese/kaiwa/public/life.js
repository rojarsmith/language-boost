let itinerary=[],chapter=0;
const environments={talk:'quiet',ear:'quiet'};
const chapters=['初到東京','安頓生活','入職第一週','工作實戰','朋友與約會','臨時狀況','專業挑戰','月末回顧'];
const breaks=[1,4,8,13,18,22,26,30,31];
async function visit(id){
  for(const page of ['talk','ear']) if(!ui[page].hidden) environments[page]=ui.environment.value;
  interrupt();
  stopMaterial();
  resetCaption();
  activeClip=null;
  clearLab();
  stopBed();
  leaveEar();
  clearInterval(gpuTimer);
  for(const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed',String(b.dataset.page===id));
  for(const page of document.querySelectorAll('.page')) page.hidden=page.id!==id;
  ui.mix.hidden=!['ear','talk'].includes(id);
  sceneSound(environments[id]||'quiet');
  if(id==='life'){
    itinerary=await api('journey');
    for(let i=breaks.at(-1)-1;i<itinerary.length;i+=5){
      chapters.push(itinerary[i].chapter);
      breaks.push(i+6);
    }
    const next=itinerary.findIndex(d=>!d.won);
    chapter=next<0?chapters.length-1:breaks.findIndex(day=>day>next+1)-1;
    showDays();
  }
  if(id==='growth') await growthReport();
  if(id==='talk') stage(true);
  if(id==='daily') await dailyPlan();
  if(id==='ear') newQuestion();
  if(id==='cards'||id==='stats') await dashboard();
  if(id==='engines') await refreshEngines();
  if(id==='stats'&&!remoteDevice){
    await gpu();
    engineState(await api("runtime"));
    latencyReport();
    gpuTimer=setInterval(()=>gpu().catch(()=>ui.gpu.textContent='無法取得顯卡資訊'),5000);
  }
}
function showDays(){
  ui.road.max=itinerary.length;
  const completed=itinerary.filter(d=>d.won).length;
  ui.xp.textContent=completed+' / '+itinerary.length+' 天　'+completed*100+' XP';
  ui.road.value=completed;
  ui.chapters.replaceChildren();
  chapters.forEach((label,i)=>{
    const button=tag('button',label,ui.chapters);
    button.setAttribute('aria-pressed',String(i===chapter));
    button.onclick=()=>{chapter=i;showDays();};
  });
  ui.days.replaceChildren();
  for(let i=breaks[chapter]-1;i<breaks[chapter+1]-1;i++){
    const d=itinerary[i],box=tag('div','',ui.days);
    tag('small','DAY '+String(i+1).padStart(2,'0')+'　'+spaces[d.env]+'　'+nickname(d.actor),box);
    tag('h3',d.title,box);
    tag('div',d.goals.join(' → '),box);
    if(itinerary[i-1]?.outcome) tag('p','昨日回顧　'+itinerary[i-1].outcome,box).className='tip';
    if(d.won) tag('b','✓ 已達成',box);
    else if(d.sid) tag('b','已達成 '+d.points+' / 3',box);
    if(d.path) tag('small','已選路線 · '+d.path,box);
    let branch;
    if(d.branches.length&&!d.active){
      branch=tag('select','',box);
      branch.setAttribute('aria-label',d.title+'的選擇');
      d.branches.forEach((label,n)=>branch.add(new Option(label,n)));
      branch.value=String(d.decision??0);
    }
    const start=tag('button',d.active?'繼續練習':d.sid?'重練':'開始任務',box);
    start.className='primary';
    start.onclick=()=>run(async()=>{
      await visit('talk');
      ui.place.value='auto';
      sceneSound(d.env);
      if(d.active) return openPractice(d.sid);
      clearSession();
      restoreRoom({});
      ui.mission.value='';
      ui.lang.value='ja';
      ui.role.value=d.actor;
      configure();
      ui.level.value=i<7?'beginner':i<25?'intermediate':'advanced';
      ui.scene.value=d.title;
      if(i===29) ui.hide.checked=true;
      await startPractice(d.key,branch?Number(branch.value):null);
    });
  }
}
function showChapter(key){
  if(!key?.startsWith('day')) return;
  const i=Number(key.slice(3))-1;
  if(itinerary[i]) sceneSound(itinerary[i].env);
  ui.mission.value='';
  ui.session.textContent='日本生活 · Day '+(i+1);
}
