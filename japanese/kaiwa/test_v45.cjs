const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base='http://127.0.0.1:8767';
(async()=>{
  assert.deepEqual((await (await fetch(base+'/lan')).json()).ips,['127.0.0.1']);
  const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const page=await browser.newPage({viewport:{width:375,height:820}});
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  async function ready(){
    await page.waitForFunction(()=>!busy);
    assert.equal(await page.evaluate(()=>error),'');
    assert.deepEqual(errors,[]);
  }
  async function checkWidth(){
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(x=>x.getBoundingClientRect().right>innerWidth+2).slice(0,6).map(x=>x.id||x.tagName).join(',')));
  }
  async function click(s){await page.click(s);await ready();}
  try{
    await page.goto(base);await page.waitForSelector('#start:enabled');
    await ready();await checkWidth();
    assert.equal(await page.locator('#actor45 option').count(),16);
    await click('#night45');await click('#devices45');await checkWidth();
    await click('#timbre45 summary');
    await page.selectOption('#synth45','gpt');
    await page.locator('#tone45').fill('2');await click('#store45');
    assert.equal(await page.inputValue('#voice'),'gpt');
    await page.reload();await page.waitForSelector('#start:enabled');
    assert.equal(await page.inputValue('#voice'),'gpt');
    await page.locator('#timbre45').evaluate(el=>el.open=true);
    await page.selectOption('#synth45','voicevox');await click('#store45');
    await click('#hear45');await click('#reset45');
    await page.locator('#notes45').evaluate(el=>el.closest('details').open=true);
    await click('#notes45');const prior=await page.locator('#notebook45 textarea').count();await page.fill('#notebook45 textarea','来週は京都へ。');
    await click('#notebook45 div button');assert.equal(await page.locator('#notebook45 textarea').count(),prior+1);
    await click('#notebook45 > button');assert.equal(await page.textContent('#notebook45 > button'),'啟用記憶');
    await click('#notebook45 > button');await click('#notebook45 div:nth-of-type(2) button:last-child');
    assert.equal(await page.locator('#notebook45 textarea').count(),prior);await checkWidth();
    await click('#engineNav');assert.equal(await page.locator('#tts45 > div:not(.row)').count(),8);
    await click('[data-page="daily"]');assert.equal(await page.locator('#jlpt45 option').count(),7);
    for(let i=0;i<6;i++){
      await page.selectOption('#jlpt45',String(i));await ready();
      assert((await page.textContent('#path45')).includes(i===5?'進階':'N'+(5-i)));
    }
    await checkWidth();
    await click('#path45 button');assert((await page.inputValue('#phrase')).includes('日程'));
    await click('[data-page="career45"]');
    assert.equal(await page.locator('#jobs45 article').count(),50);
    await page.fill('#find45','EMI');assert.equal(await page.locator('#jobs45 article').count(),1);
    await checkWidth();
    console.log('Voice, memory, course, work scenarios OK');
    await click('#jobs45 article button:last-child');
    assert.equal(await page.locator('#cast button').count(),4);
    await page.fill('#answer','まず測定条件を確認します。');
    await click('#send');
    assert.equal(await page.evaluate(()=>turns.at(-1).length),3);
    await click('#end');await click('#meeting > button');
    assert((await page.textContent('#meeting')).includes('測定'));
    await page.reload();await page.waitForSelector('#start:enabled');
    await page.selectOption('#focus45','blind');assert.equal(await page.inputValue('#subs'),'blind');
    await page.selectOption('#focus45','video');await page.selectOption('#subs','now');
    await click('#start');await click('#phone');await page.waitForSelector('#camera45 canvas');
    await checkWidth();await click('#audio45');assert(await page.isHidden('#camera45'));
    await click('#audio45');await click('#hang');await page.waitForSelector('#talk #stage');
    await ready();
    console.log('Meeting, modes, mobile, video, audio OK');
  }catch(e){console.error(errors,await page.evaluate(()=>document.querySelector('#notice')?.textContent));throw e;}
  finally{await browser.close();}
})();
