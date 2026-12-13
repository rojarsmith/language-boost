const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const base = 'http://127.0.0.1:8765';

test('local speech round trip with synthetic microphone', {skip:!process.env.PEAKLINE_STUDIO}, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'peakline-'));
  const wav = path.join(dir,'prompt.wav');
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const body = JSON.stringify({text:'I went to the office late yesterday.',voice:'af_heart'});
  const headers = {'Content-Type':'application/json','X-Peakline':'studio'};
  const request = {method:'POST',headers,body};
  assert.equal((await fetch(base+'/studio/speak',{...request,headers:{...headers,Origin:'https://example.org'}})).status,403);
  const audio = await fetch(base+'/studio/speak',request);
  assert.equal(audio.status,200);
  fs.writeFileSync(wav,Buffer.from(await audio.arrayBuffer()));
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE,
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+wav]});
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:360,height:800}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(90000);
  await page.goto(base);
  await page.locator('a[href="studio.html"]').click();
  await page.waitForSelector('#mic');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.click('#mic');
  await page.waitForSelector('.recording');
  await page.waitForTimeout(3400);
  await page.click('#mic');
  await page.waitForSelector('#answer:enabled');
  assert.match(await page.inputValue('#answer'),/office/i,await page.textContent('#status'));
  await page.fill('#answer','I go to the office yesterday.');
  await page.click('#send');
  await page.waitForSelector('#answer:enabled');
  assert.equal(await page.locator('article').count(),3,await page.textContent('#status'));
  await page.waitForFunction(()=>document.querySelector('audio').currentTime>0);
  await page.setViewportSize({width:1200,height:850});
  for(const name of ['Jessica','Victoria']){
    await page.getByRole('button',{name:new RegExp(name)}).click();
    assert.equal(await page.locator('article').count(),1);
    await page.selectOption('#scene',{index:1});
    await page.click('article button');
    await page.waitForFunction(()=>document.querySelector('audio').currentTime>0);
    await page.waitForSelector('#mic:enabled');
  }
  assert.deepEqual(errors,[]);
});
