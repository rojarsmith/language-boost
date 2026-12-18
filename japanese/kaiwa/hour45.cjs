// Isolated site only. Feed five synthesized utterances to a real Chrome audio pipeline.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base='http://127.0.0.1:8775',dir=path.resolve(__dirname,'../../.tmp/kaiwa45');
const get=async p=>(await fetch(base+p)).json();
(async()=>{
  assert.deepEqual((await get('/lan')).ips,['127.0.0.1']);
  const file=path.join(dir,'hour-mic.wav');
  const args=['-loglevel','error','-y'];
  for(let i=1;i<=5;i++)args.push('-i',path.join(dir,'voicevox-'+i+'.wav'));
  const filter=[0,1,2,3,4].map(i=>'['+i+':a]adelay=1400,apad,atrim=duration=20[a'+i+']').join(';');
  execFileSync('ffmpeg',[...args,'-filter_complex',filter+';[a0][a1][a2][a3][a4]concat=n=5:v=0:a=1','-ar','48000',file]);
  const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+file,'--disable-background-timer-throttling']});
  const report={errors:[],samples:[],hardware:await get('/gpu'),runtime:await get('/runtime'),reconnects:0};
  const output=path.join(dir,'hour-'+Date.now()+'.json');
  console.log(output,report.runtime);
  try{
    const p=await browser.newPage();
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('websocket',()=>report.reconnects++);
    p.on('response',r=>{if(r.status()>=400) report.errors.push([r.status(),new URL(r.url()).pathname.split('/')[1]]);});
    await p.goto(base);
    await p.waitForSelector('#start:enabled');
    await p.selectOption('#focus45','video');
    await p.selectOption('#pause','adaptive');
    await p.selectOption('#tutor','immersive');
    await p.click('#start');
    await p.waitForSelector('#phone:enabled');
    await p.click('#phone');
    await p.waitForFunction(()=>mic?.ws?.readyState===1&&ui.call.open);
    report.reconnects--;
    report.intervalSeconds=20;
    report.config=await p.evaluate(()=>({mode:ui.focus45.value,pause:ui.pause.value,voice:ui.voice.value}));
    const start=Date.now(),duration=Number(process.argv[2]||3600);
    let count=0;
    while(true){
      await p.waitForTimeout(2000);
      const s=await p.evaluate(()=>({connected:!!mic&&ui.call.open,turn:(lines.length-1)/2,
        sample:metrics.at(-1),error,playing:!player.paused}));
      report.elapsed=(Date.now()-start)/1000;
      if(s.error&&report.errors.at(-1)!==s.error)report.errors.push(s.error);
      if(s.turn>count&&s.sample?.audio!=null){
        report.samples.push({at:report.elapsed,turn:s.turn,...s.sample,mem:(await get('/gpu')).used});
        count=s.turn;
        if(count%10===0||count===1)console.log(count,report.elapsed,s.sample);
      }
      fs.writeFileSync(output,JSON.stringify(report,null,2));
      assert(s.connected,'unexpected hangup');
      if(report.elapsed>45&&count===0)throw Error('no audio captured');
      if(report.elapsed>=duration)break;
    }
    report.provider=await get('/health44');
    await p.click('#hang');
    const row=await get('/records/'+await p.evaluate(()=>sid));
    report.saved=(JSON.parse(row.lines).length-1)/2;
    fs.writeFileSync(output,JSON.stringify(report,null,2));
    console.log('saved',report.saved,'errors',report.errors.length);
    assert(report.saved>=Math.floor(duration/20));
    assert.equal(report.errors.length,0);
    assert.equal(report.reconnects,0);
    assert.equal(report.samples.length,report.saved);
  }finally{await browser.close();}
})();
