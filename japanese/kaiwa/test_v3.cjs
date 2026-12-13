// Start the isolated test service per README before running. Requires Node, Chrome and FFmpeg.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const base='http://127.0.0.1:8767';
(async()=>{
  const file=path.resolve(__dirname,'../../.tmp/v3lab.wav');
  const result=await fetch(base+'/speak',{method:'POST',headers:{'X-Kaiwa':'1','Content-Type':'application/json'},
    body:JSON.stringify({text:'今日は何をしましたか？',voice:'voicevox'})});
  assert.ok(result.ok);
  fs.writeFileSync(file,Buffer.from(await result.arrayBuffer()));
  execFileSync('ffmpeg',['-y','-loglevel','error','-i',file,'-af','adelay=300,apad=pad_dur=3','-ar','48000',file+'.mic.wav']);
  const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+file+'.mic.wav']});
  const page=await browser.newPage({viewport:{width:1366,height:910}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(100000);
  async function click(query){
    await page.click(query);
    await page.waitForFunction(()=>!busy);
    assert.equal(await page.evaluate(()=>error),'');
  }
  try{
    await page.goto(base);
    await page.waitForSelector('#start:enabled');
    assert.equal(await page.locator('#mission option').count(),9);
    await page.selectOption('#mission','cafe');
    await page.click('aside summary');
    await page.fill('#note','抹茶が好きです。');
    await page.fill('#style','一度に一つだけ質問してください。');
    await click('#save');
    await page.reload();
    await page.waitForFunction(()=>ui.note.value.includes('抹茶'));
    await page.selectOption('#mission','cafe');
    await click('#start');
    await page.fill('#answer','アイスコーヒーを持ち帰りでお願いします。');
    await click('#send');
    console.log('timing',await page.textContent('#timing'));
    assert.equal(await page.locator('#goals input:checked').count(),3);
    await click('#goals input');
    assert.equal(await page.locator('#goals input:checked').count(),2);
    await click('#goals input');
    if(await page.isEnabled('#stop')) await click('#stop');
    await page.click('#addPanel summary');
    const msg='行くました '+Date.now();
    await page.fill('#front',msg);
    await page.fill('#back','行きました');
    await click('#add');
    await click('[data-page="cards"]');
    const card=page.locator('#deck details').filter({hasText:msg});
    await card.locator('summary').click();
    await card.getByText('答對了').click();
    await page.waitForFunction(()=>!busy);
    assert.ok(!(await card.textContent()).includes('今天'));
    await click('[data-page="stats"]');
    console.log(await page.textContent('#gpu'));
    assert.match(await page.textContent('#gpu'),/5070/);
    await click('[data-page="lab"]');
    await page.selectOption('#example','4');
    await click('#sample');
    await click('#echo');
    await page.waitForTimeout(3100);
    await click('#echo');
    await page.waitForFunction(()=>!busy&&ui.diagnosis.textContent.includes('辨識結果'));
    console.log(await page.textContent('#diagnosis'));
    await click('#mineAudio');
    if(process.env.TEST_EMOTION){
      await page.click('#lab summary');
      await click('#compare');
      assert.equal(await page.locator('#samples audio').count(),3);
      console.log(await page.textContent('#samples'));
    }
    await page.setViewportSize({width:375,height:812});
    for(const tab of ['lab','cards','stats','talk']){
      await click('[data-page="'+tab+'"]');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab);
    }
    assert.deepEqual(errors,[]);
    console.log('V3 OK');
  }catch(e){
    console.log(errors,await page.textContent('#notice'),await page.textContent('#status'));
    throw e;
  }finally{await browser.close();}
})();
