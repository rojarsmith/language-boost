const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
test('combined skills, weekly first score and eight linked stations',{skip:!process.env.PEAKLINE_STUDIO,timeout:110000},async t=>{
  const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  t.after(()=>b.close());
  const p=await b.newPage({viewport:{width:390,height:844}});
  const errors=[],turns=[];
  p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  const url='http://127.0.0.1:8765/';
  const mock=(path,json)=>p.route('**/studio/'+path,r=>r.fulfill({json}));
  await mock('room/auto',{models:['fixture'],gpu:{free:0}});await mock('room/warm-asr',{});
  await p.route('**/studio/room',async r=>r.fulfill({json:{...await (await r.fetch()).json(),models:['fixture']}}));
  await p.route('**/studio/room/turn',r=>{
    turns.push(r.request().postDataJSON());return r.fulfill({json:{text:'Tell me more.',next:'You',mood:'warm'}});
  });
  await p.goto(url+'journey.html');
  const today=await p.evaluate(()=>circle.day());
  await mock('archive',[{date:today,stats:{words:100,turns:8,spoken:50,seconds:30,grammar:2,skills:{},replays:0,help:0}}]);
  await p.evaluate(date=>{
    localStorage.setItem('peakline:archive:profile',crypto.randomUUID());
    localStorage.setItem('peakline:shadow:v1',JSON.stringify({a:{history:[{date,total:10,matches:8}]}}));
    const r={id:questions.find(q=>q.mode==='L').id,correct:true};
    localStorage.setItem('peakline-toeic-v1',JSON.stringify({history:[{day:date,responses:[r,{...r,correct:false}]}]}));
    localStorage.setItem('peakline.rooms.v1.test',JSON.stringify({resume:'private example',course:{done:true,history:[{day:date,scores:[{id:'depth',score:73}],lines:[{speaker:'You',duration:3,wait:1500,text:'one two three four five'}]}]}}));
  },today);
  await p.reload();await p.waitForSelector('#skillsGrid strong');
  const values=await p.locator('#skillsGrid strong').allTextContents();
  assert.deepEqual(values.slice(0,5),['50 %','—','2 次／百字','80 %','73 分']);
  assert.equal(values[7],'1.5 秒');
  assert.equal(await p.evaluate(()=>ability.monday('2026-12-20')),'2026-12-14');
  await p.click('#goals');await p.locator('#goalsForm input').first().fill('92');await p.click('#goalsForm button');
  assert.match(await p.textContent('#skillsGrid'),/92/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const wav=Buffer.alloc(3244);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(3200,40);
  await p.route('**/studio/room/speak',r=>r.fulfill({body:wav,contentType:'audio/wav'}));
  for(let i=0;i<3;i++){
    await p.click('#challenge>button');await p.locator('#challenge div button').first().click();
  }
  await p.reload();await p.waitForSelector('#challenge h3');
  assert.match(await p.textContent('#challenge'),/本週聽辨 1/);
  for(let i=0;i<8;i++){
    await p.click('#mission button');await p.waitForSelector('#circleTitle');
    await p.uncheck('#sound');
    for(const answer of ['Can we do it tomorrow?','We should check first.']){
      await p.fill('#answer',answer);await p.click('#send');await p.waitForFunction(()=>!busy);
    }
    if(!i){
      await p.selectOption('#circleChoice','1');await p.selectOption('#circleFriend','Lucy');
      await p.fill('#circleNote','Remember the piano.');
      await p.click('#save');const id=await p.inputValue('#saved');
      await p.click('#reset');await p.selectOption('#saved',id);
      assert.equal(await p.inputValue('#circleNote'),'Remember the piano.');
      assert.ok(await p.isEnabled('#circleFinish'));
    }
    await p.click('#circleFinish');await p.waitForSelector('#mission button');
  }
  assert.match(turns[2].scene,/ticket including lunch/);
  assert.match(turns[2].scene,/piano/);
  assert.doesNotMatch(turns[4].scene,/piano/);
  assert.equal(new Set(turns.flatMap(r=>r.members)).size,16);
  assert.ok(turns.every(r=>!r.resume&&!r.jd&&!r.sources));
  assert.equal(await p.locator('#events p').count(),8);
  assert.match(await p.textContent('#mission'),/第 2 回/);
  await p.click('#circle details summary');await p.click('#clear');await p.waitForSelector('#mission button');
  assert.equal(await p.locator('#events p').count(),0);
  assert.deepEqual(errors,[]);
});
