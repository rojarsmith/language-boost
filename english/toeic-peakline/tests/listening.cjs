const {test}=require('node:test');
const assert=require('node:assert/strict');
const url='http://127.0.0.1:8765';
const options={skip:!process.env.PEAKLINE_LISTENING};

test('local-only library serves indexed MP3s, never arbitrary files',options,async()=>{
  const post=(path,data,headers={})=>fetch(url+'/studio/listening'+path,{method:'POST',
    headers:{'Content-Type':'application/json','X-Peakline':'studio',...headers},body:JSON.stringify(data)});
  assert.equal((await post('',{},{Origin:'https://example.org'})).status,403);
  const sets=await (await post('',{})).json();
  assert(sets.some(s=>s.id==='recordings'));
  assert(sets.some(s=>s.id==='interview-phone-screen'));
  for(const s of sets){
    for(const tracks of Object.values(s.tracks)){
      for(const track of Object.values(tracks)){
        const response=await post('/clip',{library:s.id,file:track.file});
        assert.equal(response.status,200);
        assert.equal(response.headers.get('content-type'),'audio/mpeg');
        assert((await response.arrayBuffer()).byteLength>1000);
        assert(track.cues.every(([id,a,b])=>s.lines[id].en && b>=a));
      }
    }
  }
  assert.equal((await post('/clip',{library:'recordings',file:'../reports.sqlite3'})).status,404);
});

test('listen, reveal, change track, roleplay, hand off and resume',options,async t=>{
  const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE,
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:360,height:780}});
  p.setDefaultTimeout(9000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    const Native=window.Audio;
    window.Audio=function(){return window.track=new Native()};
  });
  await p.goto(url);
  await p.click('a[href="listening.html"]');
  const ready=()=>p.waitForFunction(()=>window.track?.readyState>=1 && !document.querySelector('#practice').disabled);
  await ready();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert(await p.locator('.row').count()>0);
  await p.locator('.eye').first().click();
  assert(await p.locator('.row .en').first().isVisible());
  await p.keyboard.press('3');
  await p.locator('.sentence').nth(1).click();
  await p.waitForFunction(()=>!track.paused && track.currentTime>0);
  await p.keyboard.press('l');
  assert(await p.isChecked('#loop'));
  await p.getByText('電話音質',{exact:true}).click();
  await ready();
  await p.waitForFunction(()=>track.currentTime>0 && !track.paused);
  await p.keyboard.press('p');
  assert(await p.isChecked('#pauseEach'));
  await p.selectOption('#library','interview-phone-screen');
  await p.waitForURL(/set=interview-phone-screen/);
  await ready();
  await p.click('#record');
  await p.waitForFunction(()=>document.querySelector('#record').textContent==='停止錄音');
  await p.waitForTimeout(600);
  await p.click('#record');
  await p.click('#compare');
  await p.waitForFunction(()=>document.querySelector('#take').currentTime>0 && track.paused);
  await p.getByText('對答練習',{exact:true}).click();
  await ready();
  await p.locator('.sentence').nth(1).click();
  await p.waitForSelector('.turnmsg');
  await p.click('#nowtext button');
  await p.waitForSelector('#nowtext .en');
  await p.click('#practice');
  await p.waitForURL(/studio.html\?interview/);
  assert(await p.isHidden('#memory'));
  assert(await p.evaluate(()=>turnRequest('Yes').interview && turnRequest('Yes').memories.length===0));
  assert.match(await p.innerText('#dialogue'),/good time/i);
  await p.click('#listening-link');
  await p.waitForURL(/listening.html.*line=/);
  await ready();
  assert.equal(await p.inputValue('#library'),'interview-phone-screen');
  assert.deepEqual(errors,[]);
});
