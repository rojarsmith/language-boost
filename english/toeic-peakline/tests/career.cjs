const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
test('career retrieval, evidence, recording alignment, snapshot deletion',{skip:!process.env.PEAKLINE_CAREER},async t=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE,
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});

  const p=await browser.newPage({viewport:{width:360,height:840}});
  p.setDefaultTimeout(40000);
  p.on('response',r=>{if(r.status()>=400)console.log(r.url(),r.status());});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  const url='http://127.0.0.1:8765/room.html';
  const title='Synthetic-'+Date.now();
  t.after(async()=>{
    if(!p.isClosed())await p.evaluate(async title=>{
      const doc=(await request('career/list',{})).find(d=>d.title===title);
      if(doc)await request('career/delete',{sources:[doc.id]});
    },title);
  });
  t.after(()=>browser.close());
  await p.goto(url);await p.waitForSelector('#stage button');
  await p.waitForFunction(()=>document.getElementById('gpu').textContent.includes('服務')||document.getElementById('gpu').textContent.includes('層'));
  await p.click('#library summary');
  await p.fill('#sourceTitle',title);
  await p.fill('#sourceBody','我的韌體專案中使用 C++ 與 UART 診斷工具分析感測器的錯誤。');
  await p.click('#addSource');
  const source=p.locator('#sources>div').filter({hasText:title});
  await source.locator('input').check();
  await p.fill('#query','firmware debugging');await p.click('#searchSource');
  await p.waitForSelector('#matches blockquote');
  assert.match(await p.textContent('#matches'),/UART/);
  await p.fill('#resume','I wrote a C++ driver for UART sensors.');
  await p.fill('#jd','Embedded C++ and SPI experience required.');
  await p.click('#gaps');
  await p.waitForFunction(()=>!busy);
  console.log('JD', (await p.textContent('#evidence')).slice(0,190));
  assert.match(await p.textContent('#evidence'),/SPI/i);
  await p.uncheck('#sound');
  await p.click('#reviewTakes summary');await p.check('#capture');
  await p.click('#mic');await p.waitForFunction(()=>node);
  await p.evaluate(async()=>{
    const accept=node.port.onmessage;node.port.onmessage=null;
    const r=await fetch('/studio/room/speak',{method:'POST',headers:{'Content-Type':'application/json','X-Peakline':'studio'},body:JSON.stringify({speaker:'Jessica',text:'I tested the driver and fixed the timing issue.'})});
    const buf=await ctx.decodeAudioData(await r.arrayBuffer());
    const a=buf.getChannelData(0),n=ctx.sampleRate/50;
    for(let i=0;i<a.length+n*38;i+=n){
      const data=new Float32Array(n);data.set(a.slice(i,i+n));accept({data});
    }
  });
  await p.waitForSelector('#log details');
  await p.waitForFunction(()=>!busy);
  console.log('retrieved',await p.textContent('#log'));
  await p.click('#mic');
  assert.match(await p.textContent('#log'),/UART/);
  await p.locator('#clips button').first().click();
  await p.getByRole('button',{name:'逐字分析與示範'}).click();
  await p.waitForSelector('#compare .word',{timeout:90000});
  assert.ok(await p.locator('#compare .word').count()>=5);
  assert.equal(await p.locator('#compare audio').count(),2);
  await p.locator('#compare .word button').first().click();
  await p.click('#save');await p.waitForFunction(()=>saved);
  const id=await p.inputValue('#saved');
  assert.ok(!await p.evaluate(id=>localStorage[id].includes('pcm'),id));
  await p.click('#reset');
  await p.selectOption('#saved',id);await p.waitForSelector('#clips button');
  await p.click('#forgetAudio');await p.waitForFunction(()=>!takes.count());
  await p.click('#remove');await p.waitForFunction(()=>!saved);
  await source.locator('button').click();
  await source.waitFor({state:'detached'});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
});
