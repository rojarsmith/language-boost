const {test} = require('node:test');
const assert = require('node:assert/strict');
const plan = require('../dist/coach-plan.js');
const base = 'http://127.0.0.1:8765';
const mistake = {skill:'past',kind:'grammar',turn:1,correction:'I went home yesterday.',natural:'I went home yesterday.',why:'過去式用 went。'};
test('calendar gaps, rotation, retry, unclear, stale reviews and graduation',()=>{
  const bank = {};
  const now = new Date(2026,11,31,23);
  const report = {id:'first',role:'Emily',fixes:[mistake]};
  plan.update(bank,report,now);
  const s = bank.past;
  assert.equal(s.due,'2027-01-01');
  assert.equal(s.next,'Jessica');
  const attempt = (outcome,version=s.version)=>{
    const current = {role:s.next,id:String(s.attempts),target:{id:'past',version},outcome,fixes:[]};
    return plan.update(bank,current,now);
  };
  assert.equal(attempt('pass'),false);
  now.setDate(now.getDate()+1);
  attempt('unclear');
  assert.equal(s.due,'2027-01-01');
  assert.equal(s.step,0);
  attempt('pass');
  assert.equal(s.due,'2027-01-04');
  assert.equal(s.next,'Victoria');
  now.setDate(now.getDate()+3);
  assert.equal(attempt('pass','first'),false);
  attempt('retry');
  assert.equal(s.due,'2027-01-05');
  assert.equal(s.step,0);
  for(const gap of [1,3,7,14]){
    now.setDate(now.getDate()+gap);
    assert.equal(attempt('pass'),true);
  }
  assert.equal(s.due,null);
  plan.update(bank,report,now);
  assert.equal(s.count,2);
  assert.equal(s.step,0);
  assert.equal(s.due,plan.day(1,now));
});

test('manual report, retry without double counting, cross-role due review and privacy',
  {skip:!process.env.PEAKLINE_STUDIO},async t=>{
  const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:360,height:800}});
  page.setDefaultTimeout(5500);
  const errors=[], chats=[], jobs=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/studio/chat',r=>{
    chats.push(r.request().postDataJSON());
    return r.fulfill({json:{text:'Tell me more.',mood:'warm'}});
  });
  await page.route('**/studio/speak',r=>r.fulfill({status:503,json:{detail:'no audio'}}));
  await page.route('**/studio/coach',r=>{
    const data=r.request().postDataJSON();
    jobs.push(data);
    if(jobs.length===1) return r.fulfill({status:502,json:{detail:'retry'}});
    return r.fulfill({json:{fixes:data.target?[]:[mistake],tip:'記得使用過去式',outcome:data.target?'pass':'unclear',assessment:'正確使用 went'}});
  });
  const say = async line=>{
    await page.fill('#answer',line);
    await page.click('#send');
    await page.waitForSelector('#finish:enabled');
    await page.click('#finish');
  };
  await page.goto(base+'/studio.html');
  await say('Yesterday I go home with PRIVATE.');
  await page.getByText('重試分析').click();
  await page.waitForSelector('.fix');
  assert.match(await page.innerText('#results'),/I went home yesterday/);
  const state = await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),plan.key);
  assert.equal(state.past.count,1);
  assert(!JSON.stringify(state).includes('PRIVATE'));
  assert(await page.isHidden('#due'));
  await page.evaluate(key=>{
    const store=JSON.parse(localStorage.getItem(key));
    store.past.due='2000-01-01';
    localStorage.setItem(key,JSON.stringify(store));
  },plan.key);
  await page.goto(base);
  await page.locator('a[href="studio.html"]').filter({hasText:'今日複習 1 項'}).click();
  await page.click('#due');
  assert.match(await page.innerText('#accent'),/Jessica/);
  await say('I went to the beach.');
  await page.getByText('過去式 · 通過').waitFor();
  assert.equal(jobs[2].target,'past');
  assert(!JSON.stringify([chats[1],jobs[2]]).includes('PRIVATE'));
  assert.match(await page.innerText('#schedule'),/Victoria/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
});

test('automatic analysis maps separate sentences to their original turns and resumes after batch failure',
  {skip:!process.env.PEAKLINE_STUDIO},async t=>{
  const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const batches=[];
  await page.route('**/studio/chat',r=>r.fulfill({json:{text:'What else?',mood:'role'}}));
  await page.route('**/studio/speak',r=>r.fulfill({status:503,json:{detail:'no audio'}}));
  await page.route('**/studio/coach',r=>{
    batches.push(r.request().postDataJSON());
    if (batches.length===2) return r.fulfill({status:502,json:{detail:'test retry'}});
    return r.fulfill({json:{fixes:[mistake],tip:'試試過去式',outcome:'unclear',assessment:''}});
  });
  await page.goto(base+'/studio.html');
  for (const line of ['Yesterday I go home. I ate lunch. I slept. I woke up.', 'Yesterday I go out.']) {
    await page.fill('#answer',line);
    await page.click('#send');
    await page.waitForSelector('#finish:enabled');
  }
  await page.click('#partners button:nth-child(3)');
  await page.getByText('重試分析').click();
  await page.waitForSelector('.fix');
  assert.deepEqual(batches.map(b=>b.samples.length),[4,1,1]);
  assert.equal(batches[0].samples[0].answer,'Yesterday I go home.');
  assert.match(await page.locator('.fix').last().innerText(),/第 2 次發言/);
  const state=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),plan.key);
  assert.equal(state.past.count,2);
  assert.equal(state.past.next,'Jessica');
});
