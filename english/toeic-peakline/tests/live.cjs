const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const base = 'http://127.0.0.1:8765';
const options = {skip:!process.env.PEAKLINE_STUDIO};

async function open(t) {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:360,height:800}});
  page.setDefaultTimeout(100000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.goto(base+'/studio.html');
  return page;
}

test('local memory survives reload, respects role, pause and erasure',options,async t=>{
  const page = await open(t);
  const requests = [];
  await page.route('**/studio/chat',route=>{
    requests.push(route.request().postDataJSON());
    return route.fulfill({json:{text:'Tell me more.',mood:'warm'}});
  });
  await page.route('**/studio/speak',route=>route.fulfill({status:503,json:{detail:'test'}}));
  const say = async text=>{
    await page.fill('#answer',text);
    await page.click('#send');
    await page.waitForSelector('#mic:enabled');
  };
  const note = 'I am training for a marathon in Taipei.';
  await say(note);
  await page.reload();
  await page.click('#memory-title');
  await page.locator('#notes li').filter({hasText:note}).waitFor();
  await page.click('#partners button:nth-child(2)');
  await say('What do you remember about me?');
  assert.deepEqual(requests.at(-1).memories,[]);
  await page.click('#partners button:nth-child(1)');
  await say('Which race am I preparing for?');
  assert.deepEqual(requests.at(-1).memories,[note]);
  await page.uncheck('#remember');
  await page.click('#reset');
  await say('Private message.');
  assert.deepEqual(requests.at(-1).memories,[]);
  assert(!(await page.innerText('#notes')).includes('Private'));
  await page.check('#remember');
  await page.locator('#notes button').first().click();
  assert.equal(await page.locator('#notes li').count(),1);
  page.once('dialog',d=>d.accept());
  await page.click('#forget');
  await page.reload();
  assert.equal(await page.locator('#notes li').count(),0);
  await page.click('#partners button:nth-child(2)');
  assert.equal(await page.locator('#notes li').count(),1);
});

test('streaming, speech interruption, second automatic turn and microphone release',options,async t=>{
  const page = await open(t);
  const audio = await fetch(base+'/studio/speak',{method:'POST',
    headers:{'X-Peakline':'studio','Content-Type':'application/json'},
    body:JSON.stringify({voice:'af_heart',text:'I went to the office late yesterday.'})});
  assert(audio.ok);
  const wav = Buffer.from(await audio.arrayBuffer()).toString('base64');
  await page.evaluate(async wav=>{
    const ctx = new AudioContext();
    const input = ctx.createMediaStreamDestination();
    const buffer = await ctx.decodeAudioData(Uint8Array.from(atob(wav),x=>x.charCodeAt(0)).buffer);
    navigator.mediaDevices.getUserMedia = async () => input.stream;
    window.track = input.stream.getAudioTracks()[0];
    window.say = async () => {
      await ctx.resume();
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(input);
      source.start();
    };
  },wav);
  let streams = 0;
  page.on('request',r=>{if(r.url().endsWith('/studio/stream')) streams++});
  await page.click('#call');
  await page.waitForFunction(()=>session.playing.size>0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>{window.oldTurn=session.turn;return say()});
  await page.waitForFunction(()=>oldTurn.signal.aborted && !session.playing.size,null,{timeout:2500});
  await page.waitForFunction(()=>document.querySelectorAll('article').length===3 && session.playing.size>0);
  assert.match(await page.locator('.mine').first().innerText(),/office/i);
  await page.waitForFunction(()=>!session.playing.size && document.querySelector('#status').textContent.includes('請直接'));
  await page.evaluate(()=>say());
  await page.waitForFunction(()=>document.querySelectorAll('article').length===5 && session.playing.size>0);
  assert.equal(streams,3);
  const report = page.waitForRequest(r=>r.url().endsWith('/studio/coach'));
  await page.click('#call');
  assert(await page.evaluate(()=>track.readyState==='ended' && !session));
  assert(await page.isEnabled('#mic'));
  assert.equal((await report).postDataJSON().samples.length,2);
  await page.waitForSelector('.coach-entry h3');
  assert.match(await page.innerText('#results'),/2 次發言/);
});
