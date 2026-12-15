// Isolated local test instance only. Uses Chrome's virtual microphone.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const base='http://127.0.0.1:8767';
(async()=>{
  const file=path.resolve(__dirname,'../../.tmp/kaiwa41.wav');
  const res=await fetch(base+'/speak',{method:'POST',headers:{'X-Kaiwa':'1','Content-Type':'application/json'},
      body:JSON.stringify({voice:'voicevox',text:'会議は午後三時からです。'})});
  fs.writeFileSync(file,Buffer.from(await res.arrayBuffer()));
  execFileSync('ffmpeg',['-y','-loglevel','error','-i',file,'-af','adelay=300,apad=pad_dur=3','-ar','48000',file+'.mic.wav']);
  const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+file+'.mic.wav']});
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(90000);
  const click=async selector=>{
    await page.click(selector);
    await page.waitForFunction(()=>!busy);
    assert.equal(await page.evaluate(()=>error),'');
  };
  try{
    await page.goto(base);
    await page.waitForSelector('#start:enabled');
    await click('[data-page="ear"]');
    assert.equal(await page.locator('#origin option').count(),10);
    for(const key of ['rain','office','station','cafe','train','bar','phone','online']){
      await page.selectOption('#environment',key);
      assert(await page.evaluate(()=>bed.buffer.getChannelData(0).some(v=>Math.abs(v)>.001)));
      if(key==='phone') assert.equal(await page.evaluate(()=>low.frequency.value),3300);
    }
    await page.selectOption('#environment','quiet');
    for(let i=0;i<=8;i++){
      await click('#drills button[value="'+i+'"]');
      await click('#hear');
      if(i===0){
        await click('#follow');
        await page.waitForTimeout(3600);
        await click('#follow');
        await page.waitForFunction(()=>!busy&&graded);
        assert.match(await page.textContent('#feedback'),/辨識結果/);
      }else if(i===1){
        await page.fill('#dictation','明日は何時に駅で会いますか？');
        await click('#checkEar');
      }else{
        const correct=await page.evaluate(()=>question.correct);
        await page.getByRole('button',{name:correct,exact:true}).last().click();
      }
      console.log(i,await page.textContent('#feedback'));
      assert(await page.evaluate(()=>graded));
      if(i===8) await click('#compareJa');
    }
    await page.reload();
    await click('[data-page="ear"]');
    assert.match(await page.textContent('#earScore'),/\/ 1/);
    await click('[data-page="life"]');
    assert.equal(await page.evaluate(()=>itinerary.length),30);
    await page.setViewportSize({width:375,height:812});
    for(const tab of ['ear','life']){
      await click('[data-page="'+tab+'"]');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab);
    }
    await page.setViewportSize({width:1280,height:900});
    await click('#chapters button:first-child');
    await click('#days>div:first-child button');
    assert.equal(await page.evaluate(()=>ui.environment.value),'station');
    assert.equal(await page.locator('#goals input').count(),3);
    assert.equal(await page.inputValue('#role'),'hr');
    if(process.env.STORY_TEST){
      await page.fill('#answer','仕事で来ました。一年の予定です。東京のホテルに泊まります。');
      await click('#send');
      assert.equal(await page.locator('#goals input:checked').count(),3);
      await click('#end');
      await click('[data-page="life"]');
      assert(await page.evaluate(()=>itinerary[0].won));
      await click('#chapters button:first-child');
      assert.match(await page.textContent('#days'),/ホテル/);
    }
    assert.deepEqual(errors,[]);
    console.log('V4.1 OK');
  }catch(e){
    console.error(errors,await page.textContent('#notice'),await page.textContent('#status'));
    throw e;
  }finally{await browser.close();}
})();
