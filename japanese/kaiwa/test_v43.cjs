// Local integration. Requires a disposable database, Chrome, LM Studio and VOICEVOX.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const base='http://127.0.0.1:8767';
(async()=>{
  const file=path.resolve(__dirname,'../../.tmp/v43sample');
  const res=await fetch(base+'/speak',{method:'POST',headers:{'Content-Type':'application/json','X-Kaiwa':'1'},
    body:JSON.stringify({voice:'voicevox',text:'明日の会議は午後三時です。よろしくお願いします。'})});
  assert(res.ok);
  assert(JSON.parse(res.headers.get('x-mouth')).length>10);
  fs.writeFileSync(file+'.wav',Buffer.from(await res.arrayBuffer()));
  const encode=args=>execFileSync('ffmpeg',['-loglevel','error','-y','-i',file+'.wav',...args]);
  encode([file+'.mp3']);
  encode(['-af','adelay=250,apad=pad_dur=3','-ar','48000',file+'.mic.wav']);
  for(const ext of ['mp4','webm']) encode(['-f','lavfi','-i','color=blue:s=320x180:r=10','-shortest',file+'.'+ext]);
  const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+file+'.mic.wav']});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(60000);
  const wait=async()=>{
    await page.waitForFunction(()=>!busy);
    assert.equal(await page.evaluate(()=>error),'');
    assert.deepEqual(errors,[]);
  };
  const click=async selector=>{await page.click(selector);await wait();};
  const tab=id=>click('[data-page="'+id+'"]');
  try{
    await page.goto(base);
    await page.waitForSelector('#start:enabled');
    await page.waitForFunction(()=>Object.values(artSheets).every(s=>s.naturalWidth));
    assert.equal(await page.locator('#place option').count(),13);
    for(const style of ['illustration','portraits']){
      await page.selectOption('#art',style);
      assert(await page.evaluate(()=>{
        const fingerprints=new Set();
        for(let index=0;index<16;index++){
          venue=index%12;
          portrait({...tiles[0],index},500,true,'a','微笑');
          fingerprints.add(tiles[0].g.canvas.toDataURL());
        }
        return fingerprints.size===16;
      }));
    }
    await page.selectOption('#art','none');
    assert(await page.isHidden('#stage'));
    await page.selectOption('#art','illustration');
    await page.selectOption('#subs','now');
    await click('#start');
    await page.waitForSelector('#caption .word');
    assert(await page.evaluate(()=>activeClip.timeline.length>5));
    await click('#caption .word');
    await page.waitForSelector('#caption>div:last-child button');
    await click('#caption>div:last-child button');
    await page.selectOption('#subs','blind');
    assert(await page.isDisabled('#show'));
    await page.selectOption('#subs','delay');
    await click('#play');
    assert(await page.isHidden('#caption'));
    await page.waitForSelector('#caption .word');
    await click('#end');
    console.log('portraits, timing, subtitles, glossary OK');
    await tab('material');
    for(const ext of ['wav','mp3','mp4','webm']){
      await page.setInputFiles('#imports',file+'.'+ext);
      await wait();
      assert((await page.locator('#playlist button').count())>=1);
      console.log(ext,await page.textContent('#playlist'));
    }
    await page.selectOption('#repeat','loop');
    await page.fill('#gap','0');
    await page.fill('#toSec','0.6');
    await click('#clip');
    const old=await page.evaluate(()=>playVersion);
    await page.waitForFunction(n=>playVersion>n,old);
    await click('#pauseClip');
    await click('#shadow');
    await page.waitForTimeout(5100);
    await click('#shadow');
    await page.waitForFunction(()=>!mic&&!busy);
    assert.match(await page.textContent('#clipResult'),/辨識文字/);
    for(const ext of ['srt','vtt']){
      const content=ext==='srt'?'1\n00:00:00,000 --> 00:00:01,000\nこんにちは。':'WEBVTT\n\n00:00.000 --> 00:02.000\nお元気ですか。';
      fs.writeFileSync(file+'.'+ext,content);
      await page.setInputFiles('#imports',[file+'.mp4',file+'.'+ext]);
      await wait();
      assert.equal(await page.locator('#playlist button').count(),1);
    }
    await page.fill('#scriptText','東京へ行きます。駅で待ちます。');
    await click('#parseText');
    assert.equal(await page.locator('#playlist button').count(),2);
    await click('#nextClip');
    await click('#clip');
    await click('#pauseClip');
    console.log('media/AB/shadowing/subtitle imports OK');
    await tab('growth');
    for(const level of await page.locator('#levels button').all()){
      await level.click();await click('#challenge>button');
      await click('#challenge .row button');
      await page.waitForFunction(()=>!pendingScores.size);
    }
    await page.selectOption('#period','30');
    await wait();
    await page.fill('#targetTurns','55');
    await click('#saveGoal');
    assert.equal(await page.evaluate(()=>ui.goalBar.max),55);
    await page.setViewportSize({width:375,height:812});
    for(const id of ['material','growth','talk']){
      await tab(id);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id);
    }
    await page.setViewportSize({width:1280,height:960});
    await page.selectOption('#mode','group');
    await click('#start');
    assert.equal(await page.locator('.person').count(),4);
    await click('.person:nth-child(2)');
    assert.equal(await page.inputValue('#target'),'engineer');
    await page.fill('#answer','金曜日にテスト結果を報告します。');
    await click('#send');
    await click('#end');
    await click('#meeting button');
    assert((await page.textContent('#meeting>div')).length>10);
    console.log('growth + meeting OK',await page.evaluate(()=>fps),'fps');
    console.log('V4.3 OK');
  }catch(e){
    console.error(errors,await page.textContent('#notice'),await page.textContent('#status'),await page.textContent('#bookState'));
    throw e;
  }finally{await browser.close();}
})();
