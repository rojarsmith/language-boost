'use strict';
(()=>{
  const {$,el,btn,date,read,api,weekKey,dashboard}=journey;
  const monday=ability.monday(date()),seed=Math.floor(Date.parse(monday)/604800000);
  const times=['nine fifteen','ten thirty','eleven forty','one twenty','two fifty','three ten','four thirty','five fifteen'];
  const places=['library','café','front desk','main hall','bus stop','ticket office','bookstore','hotel lobby','studio'];
  const objects=['a printed map','a laptop','a visitor badge','a charger','an umbrella','a notebook','a projector','a camera','a schedule','a speaker'];
  const pick=(a,n)=>a[(seed+n)%a.length];
  const items=[
    ['The briefing was set for '+pick(times,3)+', but it will now begin at '+pick(times,0)+'.','When does the briefing start?',times,3,5],
    ['Meet me at the '+pick(places,0)+' instead of the '+pick(places,2)+' before the tour.','Where should you meet?',places,2,4],
    ['We already have '+pick(objects,4)+'. Could you bring '+pick(objects,0)+' for the team?','What do you need to bring?',objects,4,6]
  ];
  const target='Please meet us at the '+pick(places,0)+' and bring '+pick(objects,0)+'.';
  const root=$('challenge'),history=$('weekHistory');
  let index=0,correct=0,audio,url,mic,recorder,cancelled=false;
  const rows=()=>read(weekKey,[]);
  function release(){
    audio?.pause();if(url)URL.revokeObjectURL(url);
    mic?.getTracks().forEach(t=>t.stop());
  }
  window.addEventListener('pagehide',()=>{cancelled=true;release();});
  function list(){
    history.replaceChildren(...rows().slice(-8).reverse().map(r=>el('p',r.date+' · 聽辨 '+r.correct+'/3 · '+(r.total?'跟讀吻合 '+r.matches+'/'+r.total+' 字 · 長停頓 '+r.pauses+' 次':'未跟讀'))));
  }
  async function play(text,done){
    release();
    const blob=await api('room/speak',{speaker:'Emily',text});
    if(cancelled)return;
    audio=new Audio(url=URL.createObjectURL(blob));audio.onended=done;await audio.play();
  }
  function question(){
    const [text,prompt,choices,a,b]=items[index],buttons=el('div'),info=el('p','第 '+(index+1)+' / 3 題');
    const listen=btn('播放英文',async()=>{
      listen.disabled=true;
      buttons.querySelectorAll('button').forEach(n=>n.disabled=true);
      try{await play(text,()=>{listen.disabled=false;buttons.querySelectorAll('button').forEach(n=>n.disabled=false);});}
      catch{listen.disabled=false;info.textContent='無法播放，請確認本機語音服務再試。';}
    });
    const options=[0,a,b],pos=(seed+index*2)%3;
    for(let i=0;i<3;i++){
      const offset=options[(i+pos)%3];
      const option=btn(pick(choices,offset),()=>{
        release();correct+=Number(offset===0);index++;
        if(index<items.length)question();else finish();
      });
      option.disabled=true;buttons.append(option);
    }
    root.replaceChildren(info,listen,el('h3',prompt),buttons);
  }
  function finish(){
    const all=rows();
    if(!all.some(r=>r.week===monday)){
      all.push({week:monday,date:date(),correct});localStorage.setItem(weekKey,JSON.stringify(all));
    }
    dashboard();list();show();
  }
  function show(){
    const result=rows().find(r=>r.week===monday);
    if(!result){question();return;}
    root.replaceChildren(el('h3','本週聽辨 '+result.correct+' / 3'));
    const review=el('details');review.append(el('summary','核對三句原文'),...items.map(t=>el('p',t[0])));root.append(review);
    if(result.total){root.append(el('p','本週跟讀句 · '+target),el('p','已完成本週跟讀，下週一開放下一組。'));return;}
    const msg=el('p','跟讀可略過。錄音最長 20 秒，說完後按停止。');
    const demo=btn('播放示範',async()=>{
      try{await play(target,()=>{});}catch{msg.textContent='無法播放示範，請重試。';}
    });
    const record=btn('錄下跟讀',async()=>{
      if(recorder?.state==='recording'){recorder.stop();return;}
      release();record.disabled=demo.disabled=true;
      try{
        mic=await navigator.mediaDevices.getUserMedia({audio:true});
        if(cancelled){release();return;}
        const rec=recorder=new MediaRecorder(mic),chunks=[];
        rec.ondataavailable=e=>chunks.push(e.data);
        rec.onstop=async()=>{
          release();if(cancelled)return;
          record.disabled=true;msg.textContent='正在本機比對…';
          try{
            const ctx=new OfflineAudioContext(1,16000,16000);
            const decoded=await ctx.decodeAudioData(await new Blob(chunks).arrayBuffer());
            const pcm=Int16Array.from(decoded.getChannelData(0),x=>Math.max(-1,Math.min(1,x))*32767);
            let raw='';const bytes=new Uint8Array(pcm.buffer);
            for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
            const r=await api('room/acoustics',{text:target,pcm:btoa(raw)});
            if(cancelled)return;
            const all=rows(),entry=all.find(x=>x.week===monday);
            if(!entry.total)Object.assign(entry,{total:r.count,matches:r.matches,pauses:r.pauses,spokenDate:date()});
            localStorage.setItem(weekKey,JSON.stringify(all));list();show();dashboard();
          }catch{msg.textContent='未能比對，請確認錄音內容及本機服務後再試。';record.disabled=demo.disabled=false;record.textContent='錄下跟讀';}
        };
        rec.start();record.disabled=false;record.textContent='停止並分析';msg.textContent='錄音中…';
        setTimeout(()=>{if(rec.state==='recording')rec.stop();},20000);
      }catch{release();msg.textContent='請允許麥克風存取後再試。';record.disabled=demo.disabled=false;}
    });
    root.append(el('p',target),demo,record,msg);
  }
  list();show();
})();
