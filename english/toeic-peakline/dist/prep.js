'use strict';
const prep=(()=>{
  const f=id=>document.getElementById(id);
  const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
  const local=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const day=s=>Math.floor(Date.parse(s+'T00:00:00Z')/86400000);
  const date=n=>new Date(n*86400000).toISOString().slice(0,10);
  const note=text=>f('prepStatus').textContent=text;
  const angles=[
    ['Sophie','對應經歷','What interests you about the role’s focus on @?','Which experience best prepares you for @?','What would be your first learning goal for @?'],
    ['Rachel','技術細節','How would you demonstrate your knowledge of @ in a short technical exercise?','Which aspect of @ would you test first?','What would a failed test for @ tell you?'],
    ['Olivia','合作經驗','Describe a team situation that could prepare you for @.','What was your own responsibility in that situation?','How would you apply that lesson to @?'],
    ['Nora','架構權衡','What tradeoffs would you discuss before choosing a solution for @?','What alternative would you consider for @?','How would a tighter budget affect that decision?'],
    ['Victoria','量化成果','How would you measure success in @?','What baseline would be fair for @?','How would you isolate your contribution to those results?'],
    ['Mia','除錯驗證','Suppose a release involving @ fails. How would you investigate?','How would you reproduce the issue with @?','How would you verify the fix before release?'],
    ['Chloe','整合風險','What integration risks would you flag for @?','Which dependency matters most for @?','How would you recover if that dependency failed?'],
    ['Ava','客戶價值','How would you explain the value of @ to a customer?','What customer outcome would justify investing in @?','What would you cut if the deadline moved up?'],
    ['Ella','交付管理','How would you plan your first month working on @?','What milestone would you set for @?','Who would need to know if that milestone slipped?'],
    ['Victoria','主管追問','Why should we trust you with responsibility for @?','What evidence supports your readiness for @?','What support would you need from your manager?']
  ];
  let plan=null,review=null,practice='',activeCard=null,lastKey='',lastReview=null;
  function build(data){
    const topics=data.topics.slice(0,5);
    for(const skill of data.phrases){
      if(topics.length===5)break;
      if(!topics.some(t=>t.skill.toLowerCase()===skill.toLowerCase()))topics.push({skill});
    }
    const facets=['performance','reliability','delivery','teamwork','technical ownership'];
    while(topics.length<5)topics.push({skill:topics[0].skill+' ('+facets[topics.length]+')'});
    return angles.flatMap(([speaker,title,...parts],i)=>topics.map((t,j)=>{
      const questions=parts.map(s=>s.replace('@',()=>t.skill));
      if(!i&&t.question)questions[0]=t.question;
      // Keep follow-ups independently usable when playing them out of context.
      for(const k of [1,2])if(!questions[k].includes(t.skill))questions[k]='Regarding '+t.skill+', '+questions[k][0].toLowerCase()+questions[k].slice(1);
      return {id:i*5+j,speaker,title,skill:t.skill,tip:t.tip,questions};
    }));
  }
  function scoped(){
    return [f('resume').value,f('jd').value,career.selectedIds().slice().sort().join(',')].join('\n');
  }
  function changed(){
    if((plan||review)&&lastKey!==scoped()){
      plan=review=null;practice='';activeCard=null;render();note('資料已變更，請重新產生教材。');
    }
  }
  function update(){
    const days=day(plan?.date)-day(local());
    f('leaveFocus').hidden=!practice;
    f('leaveFocus').disabled=!!busy;
    const usable=mode()==='interview'&&members.length;
    f('prep').hidden=!usable;
    f('createPlan').disabled=!!busy||!usable;
    f('pressure').disabled=f('deadline').disabled=!!busy;
    f('audit').disabled=!!busy||!lines.some(l=>l.speaker==='You');
    f('pressureNote').textContent=+f('pressure').value>=4?'每輪由不同角色交叉追問。可隨時降低強度或按停止。':'壓力等級只改變追問方式，不縮短你的思考時間。';
    if(plan)f('countdown').textContent=(days<0?'面試日期已過':days===0?'今天面試':'倒數 '+days+' 天')+' · 已練 '+plan.done.length+' / 50';
    for(const b of f('prep').querySelectorAll('article button,#notes button'))b.disabled=!!busy||(b.classList.contains('train')&&!!interview.state?.done);
  }
  function details(title){
    const box=el('details','');box.append(el('summary',title));return box;
  }
  function train(question,card=null){
    if(!ready()||busy||interview.state?.done)return;
    practice=question;activeCard=card?.id??null;
    if(card&&members.includes(card.speaker))f('next').value=card.speaker;
    respond();
    f('log').scrollIntoView({block:'center'});
  }
  function panelLines(card){
    return card.questions.map((text,i)=>({speaker:[card.speaker,card.speaker==='Rachel'?'Olivia':'Rachel',card.speaker==='Victoria'?'Sophie':'Victoria'][i],text}));
  }
  async function download(card,signal){
    const chunks=[];
    for(const l of panelLines(card)){
      const blob=await request('room/speak',l,signal);
      const bytes=new Uint8Array(await blob.arrayBuffer());
      if(String.fromCharCode(...bytes.slice(36,40))!=='data')throw Error('無法讀取語音格式。');
      chunks.push(bytes,new Uint8Array(24000));
    }
    const wav=new Blob(chunks.map((c,i)=>i&&i%2===0?c.slice(44):c));
    const raw=await wav.arrayBuffer(),view=new DataView(raw);
    view.setUint32(4,raw.byteLength-8,true);view.setUint32(40,raw.byteLength-44,true);
    signal.throwIfAborted();
    const a=el('a','');a.download='panel-'+(card.id+1)+'.wav';a.href=URL.createObjectURL(new Blob([raw],{type:'audio/wav'}));a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),15000);status('已產生多人練習音檔。');
  }
  function cardView(card){
    const box=el('article',''),b=button('練這題',()=>train(card.questions.join(' Then probe: '),card));
    b.className='train';
    box.append(el('strong',(plan.done.includes(card.id)?'✓ ':'')+(card.id+1)+' · '+card.title+' · '+card.speaker),
      el('p',card.questions[0]),b,button('多人試聽',()=>{closeMic();replay(panelLines(card));}),
      button('下載 WAV',()=>{closeMic();run(signal=>download(card,signal));}));
    const more=details('兩道追問與提示');
    for(const q of card.questions.slice(1))more.append(el('p',q));
    if(card.tip)more.append(el('p',card.tip));
    box.append(more);
    return box;
  }
  function daily(){
    if(!plan)return;
    const start=day(plan.start),end=day(plan.date),which=+f('studyDay').value;
    const n=+f('quota').value,idx=which-start,left=end-which;
    const all=plan.cards;
    const weak=Object.values(interview.state?.weak||{}).filter(w=>w.due&&w.due<=date(which));
    // Step by 11 to rotate topic and perspective without repeats over 50 slots.
    const ids=left<=1&&plan.done.length?plan.done.slice(-3):
      Array.from({length:left<=1?3:n},(_,i)=>((idx*n+i)*11)%50);
    const themes={depth:1,fit:0,impact:4,consistency:9,relevance:7,star:2,grammar:3};
    if(left>1)for(const [i,w] of weak.slice(0,n-1).entries()){
      const target=all.find(c=>Math.floor(c.id/5)===themes[w.id]&&!ids.includes(c.id)&&!plan.done.includes(c.id));
      if(target)ids[ids.length-1-i]=target.id;
    }
    const host=f('daily');
    host.replaceChildren(el('p',left===0?'面試當天 · 自介、確認成果數據、反問與設備檢查。':left===1?'最後複習 · 重聽錄音，核對數據與個人貢獻。':'先用英文回答，再請面試官追問。完成的題目會自動打勾。'));
    for(const w of weak)host.append(el('p','到期弱點 · '+w.tip));
    for(const id of ids)host.append(cardView(all[id]));
    update();
  }
  function schedule(){
    if(!plan)return;
    const start=day(plan.start),end=day(plan.date),select=f('studyDay');
    select.replaceChildren();
    for(let d=start;d<=end;d++)select.add(new Option(date(d)+(date(d)===local()?' · 今天':''),d));
    select.value=Math.max(start,Math.min(day(local()),end));daily();
  }
  function render(){
    f('study').hidden=!plan;
    if(plan){
      f('completed').value=plan.done.length;
      schedule();
      f('bank').replaceChildren(...plan.cards.map(cardView));
      const notes=f('notes');notes.replaceChildren(el('h3','專案簡報草稿'),el('p',plan.pitch),el('h3','職缺術語'));
      for(const s of plan.terms)notes.append(el('p',s));
      if(plan.refs?.length)notes.append(career.citations(plan.refs));
      for(const [seconds,text] of Object.entries(plan.intros)){
        const box=details(seconds+' 秒自介草稿');
        box.append(el('p',text));notes.append(box);
      }
      f('checklist').replaceChildren(el('h3','反問面試官'),...plan.ask.map(x=>el('p',x)),el('h3','面試前一天'),...[
        ...plan.risks,'確認自我介紹時間與關鍵例子。','確認面試時間、時區、網路及麥克風。','複習待佐證數據和想問對方的問題。'
      ].map(x=>el('p','• '+x)));
    }else for(const id of ['notes','daily','bank','checklist'])f(id).replaceChildren();
    drawReview();update();
  }
  function drawReview(){
    const box=f('reviewClaims');box.replaceChildren();
    if(!review)return;
    const more=details('回答核對 · '+review.checks.length+' 項');more.open=true;
    more.append(el('p','只核對文字和文件，未找到證據不等於說謊。請確認數據是否來自同一專案、時期及測量口徑。'));
    for(const c of review.checks){
      const row=el('article','');row.append(el('strong',c.kind),el('blockquote',c.answer));
      const source=c.source==='CV'?'履歷':c.source==='prior'?'先前階段':c.source.startsWith('A')?'另一段回答':'專案資料';
      if(c.quote)row.append(el('p',source+' · '+c.quote));
      const b=button('針對這點追問',()=>train(c.question));b.className='train';
      row.append(el('p',c.reason),el('p',c.question),b);more.append(row);
    }
    if(review.refs?.length)more.append(career.citations(review.refs));
    box.append(more);
  }
  async function audit(signal){
    note('正在核對最近八次回答及專案資料…');
    try{
      review=await request('room/audit',session(),signal);
      lastKey=scoped();drawReview();note('核對完成，儲存後可回看。');
      return review.checks;
    }catch(e){
      if(!signal.aborted)note(e.message);
    }
  }
  f('audit').onclick=()=>{if(ready()){closeMic();run(audit);}};
  f('leaveFocus').onclick=()=>{practice='';activeCard=null;update();note('已回到一般面試。');};
  f('deadline').min=local();
  f('deadline').onchange=()=>{
    if(plan&&!validDate()){f('deadline').value=plan.date;return;}
    if(plan){
      plan.date=f('deadline').value;plan.start=local();schedule();update();
    }
  };
  function validDate(){
    const delta=day(f('deadline').value)-day(local());
    if(!Number.isInteger(delta)||delta<0||delta>3650){note('請選今天至未來十年內的面試日期。');return false;}
    return true;
  }
  f('pressure').onchange=()=>{
    if(+f('pressure').value>=4){f('flow').value='natural';f('count').value=Math.min(+f('pressure').value-2,members.length);}
    update();
  };
  f('studyDay').onchange=daily;f('quota').onchange=daily;
  f('createPlan').onclick=()=>{
    if(!validDate())return;
    const data=session();
    if(!data.jd?.trim()||!data.resume?.trim())return note('請先匯入履歷及 JD。');
    if(!ready())return;
    if(plan?.done.length&&!confirm('重新產生將重設題庫進度，原面試紀錄會保留。'))return;
    closeMic();
    run(async signal=>{
      note('正在依照 JD、履歷和所選專案編排課表…');
      try{
        const result=await request('room/plan',data,signal);
        const current=plan={...result,cards:build(result),date:f('deadline').value,start:local(),done:[],intros:{}};
        lastKey=scoped();activeCard=null;practice='';render();
        for(const seconds of [30,60,90]){
          note('題庫已建立，正在撰寫 '+seconds+' 秒自介…');
          try{
            const draft=await request('career/gaps',{...data,seconds},signal);
            current.intros[seconds]=draft.intro;
          }catch(e){if(signal.aborted)throw e;}
        }
        const missing=[30,60,90].filter(s=>!current.intros[s]);
        render();note('已建立 50 題與 100 道追問。'+(missing.length?'未完成 '+missing.join('、')+' 秒自介，可在缺口分析重試。':'')+'請核對草稿並按儲存保留進度。');
      }catch(e){if(!signal.aborted){note(e.message);render();}}
    });
  };
  function answered(){
    if(activeCard!==null&&plan&&!plan.done.includes(activeCard)){
      plan.done.push(activeCard);render();
    }
    activeCard=null;
  }
  function restore(item){
    plan=item?.plan||null;review=item?.review||null;
    activeCard=null;practice='';lastKey=scoped();note('');
    f('deadline').value=item?.date||'';f('pressure').value=item?.level||2;
    f('quota').value=item?.quota||5;render();
  }
  function interviewQuestion(question,probe,level){
    if(!ready()||busy||interview.state?.done)return;
    closeMic();takes.release();takes.discard();
    activeCard=null;practice=(level+' practice. The interviewer just asked: '+question+' Follow up on the learner response. Possible probe: '+probe).slice(0,700);
    const line={speaker:f('next').value||members[0],text:question.slice(0,600),round:++round,mood:f('expressive').checked?'warm':'role'};
    lines.push(line);report='';f('next').value='';draw();
    if(f('sound').checked)replay([line]);
    f('log').scrollIntoView({block:'center'});
  }
  return {update,restore,changed,answered,audit,daily,train,interviewQuestion,clearFocus(){practice='';activeCard=null;review=null;drawReview();},
    options:()=>({pressure:+f('pressure').value,practice:practice.slice(0,700)}),
    save:()=>({plan,review,level:+f('pressure').value,date:f('deadline').value,quota:f('quota').value})};
})();
