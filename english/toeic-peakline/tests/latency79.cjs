// Opt-in local hardware benchmark. Run alone, with the dedicated llama.cpp model loaded.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
test('5070 Ti synthetic duplex latency after warmup',{skip:!process.env.PEAKLINE_GPU_BENCH,timeout:480000},async t=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE,
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  t.after(()=>browser.close());
  const p=await browser.newPage();
  p.setDefaultTimeout(120000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:8765/room.html');
  await p.waitForFunction(()=>$('gpu').textContent.includes('預熱'));
  await p.selectOption('#model','llama.cpp/peakline-9b');
  await p.click('#warm');await p.waitForFunction(()=>!busy);
  await p.click('#mic');await p.waitForFunction(()=>node);
  await p.evaluate(()=>{window.accept=node.port.onmessage;node.port.onmessage=null;});
  for(const sentence of ['I tested the driver on three boards.','I verified timing with a logic analyzer.',
    'I measured the signal at the output.','We checked the voltage at three temperatures.']){
    await p.evaluate(async text=>{
      const wav=await request('room/speak',{speaker:'Emily',text});
      const buf=await ctx.decodeAudioData(await wav.arrayBuffer()),a=buf.getChannelData(0),n=ctx.sampleRate/50;
      $('latency').textContent='';
      for(let i=0;i<a.length+n*36;i+=n){
        const data=new Float32Array(n);data.set(a.slice(i,i+n));window.accept({data});
        await new Promise(resolve=>setTimeout(resolve,20));
      }
    },sentence);
    await p.waitForFunction(()=>$('latency').textContent.length,null,{timeout:15000});
    console.log(await p.evaluate(()=>['latency','distribution','synthesisStats','pace','gpuLive'].map(k=>$(k).textContent).join(' ｜ ')));
    await p.waitForFunction(()=>!busy);
  }
  assert.equal(await p.evaluate(()=>timings.length),4);
  assert.ok(await p.evaluate(()=>synthesis.length>=4),'Check Qwen3-TTS availability');
  assert.deepEqual(errors,[]);
});
