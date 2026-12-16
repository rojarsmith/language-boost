const {test}=require('node:test');
const assert=require('node:assert/strict');
const plan=require('../dist/coach-plan.js');
const shadow=require('../dist/shadow-plan.js');
const base='http://127.0.0.1:8765';
const clean={rows:[{word:'private',heard:'private',flags:[]}],matches:1,count:1,
  reference:{ending:2},take:{ending:2}};
test('speech review scheduling, early practice, retry, privacy, unresolved pitch',()=>{
  const bank={},now=new Date(2026,11,16,10);
  const update=data=>shadow.update(bank,'set',0,data,plan,now);
  const wrong={...clean,take:{ending:-4}};
  update(wrong);
  const item=bank['set:0'];
  assert.equal(item.due,'2026-12-17');
  assert(!JSON.stringify(item).includes('private'));
  update(clean);
  assert.equal(item.step,0);
  now.setDate(17);
  update({...clean,take:{ending:null}});
  assert.equal(item.step,0);
  for(const gap of [3,7,14,null]){
    update(clean);
    assert.equal(item.due,gap?plan.day(gap,now):null);
    if(gap) now.setDate(now.getDate()+gap);
  }
  update(wrong);
  assert.equal(item.step,0);
  assert.equal(item.due,plan.day(1,now));
});

test('local text import, real voice comparison, history and deletion',{skip:!process.env.PEAKLINE_V6,timeout:200000},async t=>{
  const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:360,height:820}});
  page.setDefaultTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/listening.html');
  await page.click('#maker summary');
  await page.setInputFiles('#source',{name:'v6-test.txt',mimeType:'text/plain',buffer:Buffer.from(
    'C: Could you give me twenty minutes to check the report?\nY: Yes, I can call you later today.')});
  await page.click('#make');
  await page.waitForSelector('#job a');
  await page.click('#job a');
  await page.waitForSelector('#practice:enabled');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const id=new URL(page.url()).searchParams.get('set');
  assert.match(id,/^lesson-[0-9a-f]{32}$/);
  const data=await page.evaluate(async id=>{
    const post=async (path,body)=>fetch('/studio/'+path,{method:'POST',headers:{'X-Peakline':'studio','Content-Type':'application/json'},body:JSON.stringify(body)});
    const set=(await (await post('listening',{})).json()).find(d=>d.id===id);
    const track=set.tracks.original.lesson;
    const raw=await (await post('listening/clip',{library:id,file:track.file})).arrayBuffer();
    const ctx=new OfflineAudioContext(1,1,16000);
    const samples=(await ctx.decodeAudioData(raw)).getChannelData(0);
    const use=async (index)=>{
      const [,a,b]=track.cues[index];
      const pcm=samples.slice(Math.round(a*16000),Math.round(b*16000));
      const res=await fetch('/studio/shadow?library='+id+'&line=0',{method:'POST',headers:{'X-Peakline':'studio','Content-Type':'application/octet-stream'},body:pcm});
      if(!res.ok) throw Error(await res.text());
      return res.json();
    };
    const good=await use(0),bad=await use(1);
    const bank={};
    shadowPlan.update(bank,id,0,bad,coachPlan);
    bank[id+':0'].due=coachPlan.day();
    localStorage.setItem(shadowPlan.key,JSON.stringify(bank));
    return {good,bad,zh:set.lines[0].zh};
  },id);
  assert(data.zh);
  assert(data.good.matches>=7);
  assert(data.good.rows.some(r=>r.take&&r.reference&&r.distance<.15));
  assert(data.good.reference.curve.length>0);
  assert(data.bad.rows.some(r=>r.flags.length));
  await page.reload();
  await page.waitForSelector('#practice:enabled');
  assert.match(await page.innerText('#due-summary'),/今日 1 句/);
  await page.click('#due-summary');
  await page.click('#practice-history a');
  await page.waitForURL(/line=0/);
  await page.waitForSelector('#practice:enabled');
  await page.evaluate(async()=>{
    const audio=new AudioContext();
    const stream=audio.createMediaStreamDestination();
    const osc=audio.createOscillator();
    osc.connect(stream);
    osc.start();
    navigator.mediaDevices.getUserMedia=async()=>stream.stream;
  });
  await page.route('**/studio/shadow?*',route=>route.fulfill({json:data.good}));
  await page.click('#record');
  await page.waitForFunction(()=>document.getElementById('record').textContent==='停止錄音');
  await page.waitForTimeout(600);
  await page.click('#record');
  await page.waitForSelector('#analysis tbody tr');
  await page.locator('.word-replay').first().click();
  await page.waitForFunction(()=>document.querySelector('.word-feedback').textContent.includes('原音'));
  await page.locator('.word-replay').nth(1).click();
  await page.waitForFunction(()=>document.querySelector('.word-feedback').textContent.includes('跟讀'));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  page.once('dialog',dialog=>dialog.accept());
  await page.click('#delete-lesson');
  await page.waitForURL(base+'/listening.html');
  assert.equal(await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem(shadowPlan.key))).length),0);
  assert.deepEqual(errors,[]);
});
