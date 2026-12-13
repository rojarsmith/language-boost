// Run with the local service started and Playwright installed.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base='http://127.0.0.1:8766';
(async()=>{
  const file=path.resolve(__dirname,'../../.tmp/kaiwa-test.wav');
  const r=await fetch(base+'/speak',{method:'POST',headers:{'X-Kaiwa':'1','Content-Type':'application/json'},
    body:JSON.stringify({voice:'jf_alpha',text:'昨日は友達と映画を見に行きました。'})});
  assert.ok(r.ok);
  fs.writeFileSync(file,Buffer.from(await r.arrayBuffer()));
  const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+file]});
  try{
    const p=await browser.newPage({viewport:{width:375,height:820}});
    p.on('pageerror',console.error);
    await p.goto(base);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    async function click(id){
      await p.click('#'+id);
      await p.waitForSelector('#start:enabled',{timeout:110000});
      assert.equal(await p.textContent('#status'),'');
    }
    await click('start');
    await click('show');
    console.log(await p.textContent('#log'));
    await click('help');
    assert.ok(await p.textContent('#hint'));
    await p.click('#mic');
    await p.waitForSelector('#mic:has-text("停止錄音")');
    await p.waitForTimeout(4200);
    await click('mic');
    assert.match(await p.inputValue('#answer'),/映画/);
    await click('send');
    assert.equal(await p.locator('#log p').count(),3);
    for(const role of ['partner','manager']){
      await p.selectOption('#role',role);
      await click('start');
      await click('show');
      console.log(await p.textContent('#log'));
    }
    await p.selectOption('#lang','en');
    await click('start');
    await click('show');
    assert.match(await p.textContent('#log'),/[a-z]/i);
    console.log('OK');
  }finally{await browser.close();}
})();
