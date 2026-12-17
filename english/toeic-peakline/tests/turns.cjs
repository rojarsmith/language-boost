const assert = require('node:assert/strict');
const {test} = require('node:test');
const {classify,delay,join} = require('../dist/turn-policy.js');

test('hesitation markers survive ASR punctuation and complete answers stay fast',()=>{
  for (const text of ['Let me think.', 'Well, um...', 'I think…','I was going to.',
    'Maybe we should', 'We need a', 'I left because.', 'How do I put this?', 'One more thing, and']) {
    assert.equal(delay(classify(text),'quick'),Infinity,text);
  }
  for (const text of ['Yes.', 'At the office.', 'How do I say hello in German?', 'I finished yesterday.']) {
    assert.equal(classify(text),'complete',text);
  }
  assert(delay('complete','adaptive')<900);
  assert(delay('uncertain','adaptive')>delay('complete','adaptive'));
  assert.equal(delay('complete','adaptive',400),1120);
  assert(delay('complete','patient')>delay('complete','quick'));
  assert.equal(join('I think we should. Change the schedule.', ['I think we should.']), 'I think we should change the schedule.');
  assert.equal(join('I think so. I went home.', ['I think.']), 'I think so. I went home.');
  assert.equal(join('We went to. London.', ['We went to.']), 'We went to London.');
});

test('thinking, contextual hold, cancellation during synthesis, manual release and memory', {skip:!process.env.PEAKLINE_STUDIO},async t=>{
  const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:360,height:820}});
  p.setDefaultTimeout(6000);
  const errors=[],texts=[],chats=[],sizes=[];
  p.on('pageerror',e=>errors.push(e.message));
  let audioCount=0, unblock, onSecond;
  const secondStream=new Promise(resolve=>{onSecond=resolve;});
  const gate = new Promise(r=>{unblock=r});
  await p.route('**/studio/stream',async route=>{
    if (++audioCount===2) {onSecond();await gate;}
    await route.fulfill({body:Buffer.alloc(4800),contentType:'application/octet-stream'});
  });
  await p.route('**/studio/listen',route=>{
    sizes.push(route.request().postDataBuffer().length);
    return route.fulfill({json:{text:texts.shift()}});
  });
  await p.route('**/studio/chat',route=>{
    const req=route.request().postDataJSON();
    chats.push(req);
    const wait=req.check_end && req.history.at(-1)==='My biggest problem was.';
    return route.fulfill({json:wait ? {wait:true} : {mood:'warm',text:'What happened next?'}});
  });
  await p.route('**/studio/coach',r=>r.fulfill({json:{fixes:[],tip:'OK',outcome:'unclear',assessment:''}}));
  await p.route('**/studio/opening',r=>r.fulfill({json:{text:'How was your day?',mood:'warm'}}));
  await p.goto('http://127.0.0.1:8765/studio.html');
  await p.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const ctx=new AudioContext();
      window.input=ctx.createMediaStreamDestination();
      return input.stream;
    };
  });
  await p.click('#call');
  await p.waitForFunction(()=>session?.playing.size);
  // Drive the same 20 ms frame handler as the worklet, with simulated silence.
  await p.evaluate(()=>{
    const port=session.mic.port;
    const accept=port.onmessage;
    port.onmessage=null;
    window.framesFor=(count,amp=0)=>{
      const data=new Float32Array(session.ctx.sampleRate/50).fill(amp);
      while(count--) accept({data});
    };
  });
  const say=async (text,pause=300)=>{
    texts.push(text);
    await p.evaluate(n=>{framesFor(26,0.08);framesFor(n)},pause);
    await p.waitForFunction(t=>session.clip?.text===t || historyLines.includes(t),text);
  };
  await say('I think...',600);
  assert.equal(chats.length,0);
  assert.equal(await p.locator('.mine').count(),0);
  await say('I think we can finish today.');
  // A request event may arrive before the Playwright route callback counts it.
  await Promise.race([secondStream,p.waitForTimeout(6000)]);
  assert.equal(audioCount,2);
  assert(sizes[1]>sizes[0]);
  await say('I think we can finish today if we get help.');
  unblock();
  await p.waitForFunction(()=>historyLines.length===3);
  assert.equal(await p.locator('.mine').count(),1);
  assert.deepEqual(await p.evaluate(()=>readMemory().lines),['I think we can finish today if we get help.']);
  await say('My biggest problem was.');
  await p.waitForFunction(()=>statusLine.textContent.includes('等你繼續'));
  assert.equal(await p.locator('.mine').count(),1);
  await p.click('#done-speaking');
  await p.waitForFunction(()=>historyLines.length===5);
  assert.equal(chats.at(-1).check_end,false);
  await p.click('#hold');
  await p.evaluate(()=>{framesFor(30,0.07);framesFor(700)});
  assert.equal(sizes.length,4);
  texts.push('I need help.');
  await p.click('#hold');
  await p.waitForFunction(()=>historyLines.length===7);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.click('#call');
  assert.deepEqual(errors,[]);
});
