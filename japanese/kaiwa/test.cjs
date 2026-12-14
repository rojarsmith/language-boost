// Use a separate KAIWA_DB and KAIWA_PORT=8767. No real microphone.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const base='http://127.0.0.1:8767';
const headers={'X-Kaiwa':'1','Content-Type':'application/json'};
async function post(route,body={}){
  const res=await fetch(base+route,{method:'POST',headers,body:JSON.stringify(body)});
  assert.ok(res.ok,route+' '+res.status);
  return res;
}
(async()=>{
  const file=path.resolve(__dirname,'../../.tmp/kaiwa-test.wav');
  const r=await post('/speak',{voice:'voicevox',role:'partner',text:'毎朝コーヒーを飲みます。'});
  fs.writeFileSync(file,Buffer.from(await r.arrayBuffer()));
  execFileSync('ffmpeg',['-loglevel','error','-y','-i',file,'-af','adelay=350,apad=pad_dur=4','-ar','48000',file+'.mic.wav']);
  const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+file+'.mic.wav']});
  const p=await browser.newPage({viewport:{width:375,height:820}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(95000);
  try{
    await p.goto(base);
    await p.waitForSelector('#start:enabled');
    assert.equal(await p.locator('#role option').count(),16);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.click('#start');
    await p.waitForSelector('#stop:enabled');
    await p.click('#auto');
    await p.waitForFunction(()=>speaking&&player.paused&&player.currentTime<player.duration);
    console.log('barge-in OK');
    await p.waitForFunction(()=>lines.length===3&&!busy);
    console.log(await p.textContent('.mine'));
    assert.match(await p.textContent('.mine'),/コーヒー/);
    await p.waitForFunction(()=>lines.length===5&&!busy);
    console.log('hands-free second turn OK');
    await p.click('#auto');
    for(const b of await p.locator('.edit').all()){
      p.once('dialog',d=>d.accept('私は毎朝コーヒーを飲みます。'));
      await b.click();
      await p.waitForFunction(()=>!busy);
    }
    assert.equal(await p.locator('.mine').first().textContent(),'私は毎朝コーヒーを飲みます。');
    await p.click('#help');
    await p.waitForFunction(()=>ui.hint.textContent.length>0);
    await p.click('#end');
    await p.waitForSelector('#report:visible');
    console.log(await p.textContent('#report'));
    const id=await p.inputValue('#records');
    assert.match(await p.textContent('#review'),/回答 2 次/);
    assert.match(await p.textContent('#memo'),/私は毎朝コーヒーを飲みます/);
    await p.reload();
    await p.waitForSelector('#open:enabled');
    await p.selectOption('#records',id);
    await p.click('#open');
    await p.waitForSelector('#report:visible');
    await p.click('#start');
    await p.waitForSelector('#auto:enabled');
    assert.match(await p.textContent('#session'),/[1-4] 則/);
    console.log('memory OK',await p.evaluate(()=>lines[0]));
    await p.click('#mic');
    await p.waitForSelector('#mic:has-text("停止錄音")');
    await p.waitForTimeout(3500);
    await p.click('#mic');
    await p.waitForFunction(()=>ui.answer.value.length>0);
    assert.match(await p.inputValue('#answer'),/コーヒー/);
    await p.click('#end');
    await p.waitForSelector('#report:visible');
    await p.selectOption('#role','manager');
    await p.click('#start');
    await p.waitForSelector('#auto:enabled');
    assert.match(await p.textContent('#session'),/0 則/);
    await p.click('#end');
    await p.waitForSelector('#report:visible');
    await p.selectOption('#lang','en');
    await p.click('#start');
    await p.waitForSelector('#auto:enabled');
    assert.match(await p.evaluate(()=>lines[0]),/[a-z]/i);
    await p.click('#end');
    await p.waitForSelector('#report:visible');
    p.on('dialog',d=>d.accept());
    await p.selectOption('#records',id);
    await p.click('#forget');
    await p.waitForFunction(id=>![...ui.records.options].some(o=>o.value===id),id);
    assert.equal((await fetch(base+'/records/'+id)).status,404);
    assert.deepEqual(errors,[]);
    console.log('manual, archive, role isolation, English and deletion OK');
  }catch(e){
    console.error(errors,await p.textContent('#status'),await p.textContent('#log'));
    throw e;
  }finally{await browser.close();}
})();
