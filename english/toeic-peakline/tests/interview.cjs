const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
test('seven stages, evidence, saved role drills and isolated jobs',{skip:!process.env.PEAKLINE_STUDIO},async t=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:360,height:800}});
  const errors=[],turns=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  p.setDefaultTimeout(7000);
  await p.route('**/studio/room',async r=>{
    const info=await (await r.fetch()).json();
    await r.fulfill({json:{...info,models:['test']}});
  });
  await p.route('**/studio/room/turn',r=>{
    const data=r.request().postDataJSON();turns.push(data);
    return r.fulfill({contentType:'application/x-ndjson',body:'{"first":"I see your point.","mood":"warm"}\n{"text":"I see your point. What changed?","next":"You","mood":"warm"}\n'});
  });
  await p.route('**/studio/room/assess',r=>{
    const data=r.request().postDataJSON();
    return r.fulfill({json:{scores:[{id:'depth',answer:data.history[0].text,score:data.target?86:65,why:'缺基準',tip:'補說測量方法'}],revision:'My baseline was 40 ms.',next:'How did you measure it?'}});
  });
  await p.route('**/studio/room/auto',r=>r.fulfill({json:{models:['test'],gpu:{free:0}}}));
  await p.goto('http://127.0.0.1:8765/room.html');
  await p.waitForSelector('#stage button');
  await p.uncheck('#sound');
  await p.fill('#resume','Sensor project');await p.fill('#jd','Firmware testing');
  await p.click('#beginCourse');
  const round=async()=>{
    await p.fill('#answer','I reduced latency by 30 percent.');
    await p.click('#send');
    await p.waitForSelector('#log button');
    await p.click('#report');
    await p.waitForFunction(()=>interview.state.done&&!busy);
  };
  for(let i=0;i<7;i++){
    if(i)await p.click('#advance');
    await round();
    assert.equal(turns[i].speaker,['Sophie','Olivia','Rachel','Nora','Rachel','Victoria','Sophie'][i]);
    assert.equal(turns[i].jd,'Firmware testing');
    if(i)assert.match(turns[i].prior,/30 percent/);
    assert.equal(await p.locator('#archive details').count(),i+1);
  }
  assert.match(await p.textContent('#phase'),/已完成/);
  assert.match(await p.textContent('#metrics'),/缺基準/);
  assert.match(await p.textContent('#practice'),/Emily/);
  await p.click('#save');
  const id=await p.inputValue('#saved');
  await p.click('#reset');
  assert.equal(await p.isVisible('#dashboard'),false);
  await p.selectOption('#saved',id);
  await p.click('#practice button');
  await round();
  assert.equal(turns[7].speaker,'Emily');
  assert.match(await p.textContent('#practice'),/Jessica/);
  await p.click('#advance');
  assert.equal(await p.locator('#archive details').count(),8);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.click('#remove');
  assert.equal(await p.inputValue('#resume'),'');
  assert.deepEqual(errors,[]);
});
