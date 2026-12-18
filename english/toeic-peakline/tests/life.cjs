const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
test('daily stories, per-person consent, continuity, weekly comparisons and cache',{skip:!process.env.PEAKLINE_STUDIO,timeout:60000},async t=>{
  const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  t.after(()=>b.close());
  const page=await b.newPage({viewport:{width:390,height:844}});
  const errors=[],tasks=[],turns=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(6500);
  const url='http://127.0.0.1:8765/';
  await page.route('**/studio/room',async r=>r.fulfill({json:{...await (await r.fetch()).json(),models:['fixture']}}));
  await page.route('**/studio/room/auto',r=>r.fulfill({json:{models:['fixture'],gpu:{free:0}}}));
  await page.route('**/studio/room/warm-asr',r=>r.fulfill({json:{}}));
  await page.route('**/studio/room/companion',r=>{
    const {kind,context}=r.request().postDataJSON();tasks.push({kind,data:JSON.parse(context)});
    return r.fulfill({json:{
      event:{situation:JSON.parse(context).setting+' '+tasks.length,choiceA:'take the bus',choiceB:'walk',goal:'比較'},
      memory:{promise:'bring a tent'},
      analysis:{week:'本週觀察',month:'上月',exercise:'practice',test:'listen',priority:'L'}
    }[kind]});
  });
  await page.route('**/studio/room/turn',r=>{
    turns.push(r.request().postDataJSON());
    return r.fulfill({json:{text:'What about you?',next:'You',mood:'warm'}});
  });
  async function open(){
    await page.goto(url+'room.html#life');await page.waitForSelector('#pair:enabled');
    await page.selectOption('#pair','0');await page.waitForSelector('#pair:enabled');
    await page.uncheck('#sound');
  }
  await open();
  await page.selectOption('#decision','take the bus');
  await page.fill('#answer','I will bring a tent.');await page.click('#send');
  await page.click('#extract');
  await page.locator('#drafts input[type=checkbox]').first().check();
  await page.click('#lifeFinish');await page.waitForURL('**/journey.html#life');
  await page.evaluate(()=>{
    const id=questions.find(q=>q.mode==='L').id;
    localStorage.setItem('peakline-toeic-v1',JSON.stringify({history:[0,-8].map(n=>({day:coachPlan.day(n),responses:Array(4).fill({id,correct:false})}))}));
  });
  await page.reload();await page.click('#scanAnalyst');await page.waitForFunction(()=>document.querySelector('#analyst').options.length===2);
  await page.selectOption('#analyst','fixture');await page.waitForSelector('#analysis p');
  const stats=tasks.at(-1).data;
  assert.ok(stats.week.flat.includes('L'));assert.ok(!JSON.stringify(stats).includes('tent'));
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline.priority.v1')).task),0);
  await page.reload();await page.waitForSelector('#analysis p');
  assert.equal(tasks.filter(t=>t.kind==='analysis').length,1);
  await open();
  assert.match(await page.inputValue('#scene'),/Last decision: take the bus/);
  assert.match(await page.innerText('#plot'),/建立默契/);
  assert.ok(!tasks.filter(t=>t.kind==='event').some(t=>JSON.stringify(t).includes('tent')));
  await page.click('#start');await page.waitForFunction(()=>!busy);
  assert.deepEqual(turns.at(-1).relationship.memories,['promise: bring a tent']);
  assert.deepEqual(await page.evaluate(()=>life.relationship('Lucy','').memories),[]);
  await page.click('#lifeCard summary');await page.getByText('已履約',{exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>life.relationship('Jessica','').memories),[]);
  assert.deepEqual(errors,[]);
});
