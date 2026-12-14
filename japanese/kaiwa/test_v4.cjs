// Run against the isolated :8767 test instance only.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:8767';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage({viewport:{width:1366,height:940}});
  page.setDefaultTimeout(90000);
  const errors=[], requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url()===base+'/speak') requests.push(r.postDataJSON());});
  async function click(selector){
    await page.click(selector);
    await page.waitForFunction(()=>!busy);
    assert.equal(await page.evaluate(()=>error),'');
  }
  try{
    await page.goto(base);
    await page.waitForSelector('#start:enabled');
    await page.selectOption('#mode','group');
    assert.equal(await page.locator('#roster button').count(),16);
    await page.selectOption('#preset','panel');
    await page.click('#roster button',{strict:false});
    await page.locator('#roster button').filter({hasText:'美玲'}).click();
    assert.equal(await page.locator('#cast button').count(),5);
    await page.selectOption('#voices','2');
    await click('#start');
    const id=await page.evaluate(()=>sid);
    assert.equal(requests.at(-1).role,'hr');
    await page.fill('#answer','台湾でソフトウェアを開発しています。');
    await click('#send');
    const parts=await page.evaluate(()=>turns.at(-1));
    console.log('5 participants',parts,await page.textContent('#timing'));
    assert.deepEqual(parts.map(p=>p.role),['engineer','director']);
    assert.equal(await page.locator('.who').count(),3);
    assert.ok(requests.every(r=>r.voice==='voicevox'));
    await page.waitForFunction(()=>document.querySelector('#cast button.active')?.dataset.role==='director');
    await click('#stop');
    await page.reload();
    await page.waitForSelector('#open:enabled');
    await page.selectOption('#records',id);
    await click('#open');
    assert.deepEqual(await page.evaluate(()=>turns.at(-1)),parts);
    await page.selectOption('#target','meiling');
    await page.selectOption('#voices','1');
    await page.fill('#answer','日本での開発経験について教えてください。');
    await click('#send');
    assert.equal(requests.at(-1).role,'meiling');
    console.log('direct',await page.evaluate(()=>turns.at(-1)),await page.textContent('#timing'));
    await page.locator('#log .who').first().click();
    await page.waitForFunction(()=>!busy);
    assert.equal(requests.at(-1).role,'hr');
    await page.setViewportSize({width:375,height:812});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:require('node:path').resolve(__dirname,'../../.tmp/v4-mobile.png'),fullPage:true});
    await page.setViewportSize({width:1366,height:940});
    await page.screenshot({path:require('node:path').resolve(__dirname,'../../.tmp/v4-desktop.png')});
    await click('#help');
    assert.ok(await page.textContent('#hint'));
    await click('#end');
    assert.match(await page.textContent('#review'),/回答 2 次/);
    page.on('dialog',d=>d.accept());
    await click('#forget');
    assert.equal((await fetch(base+'/records/'+id)).status,404);
    assert.deepEqual(errors,[]);
    console.log('V4 OK');
  }catch(e){
    console.log(errors,await page.textContent('#status'),await page.textContent('#log'));
    throw e;
  }finally{await browser.close();}
})();
