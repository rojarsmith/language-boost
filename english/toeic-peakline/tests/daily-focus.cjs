const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

async function addAttempt(page, form, outcomes, checked = Object.keys(outcomes)) {
  await page.evaluate(({form, outcomes, checked}) => {
    const key = 'peakline-timed-mock-v1';
    const record = JSON.parse(localStorage.getItem(key)) || {active:null, results:[]};
    const id = 'history-' + record.results.length;
    const choices = mockQuestions.filter(q => q.id.startsWith('m' + form.toLowerCase())).map(q => {
      const type = Object.keys(outcomes).find(type => focusSkills['focus-' + type].mockIds.includes(q.id));
      if (outcomes[type] === 'wrong') return (q.right + 1) % q.choices.length;
      if (outcomes[type] === 'right') return q.right;
      return null;
    });
    record.results.unshift({id, form, choices, started:Date.now()-1000, finished:Date.now(),
      focusChecks:checked.map(type => ({type:'focus-' + type, drillId:id + type}))});
    localStorage.setItem(key, JSON.stringify(record));
  }, {form, outcomes, checked});
  await page.reload();
}

test('return the next day, verify pending skills, resume the same exam and retry only a missed skill', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800},timezoneId:'Asia/Taipei'});
    await page.clock.install({time:new Date('2026-12-02T10:00:00+08:00')});
    await page.goto(url + '#home');
    await addAttempt(page,'O',{time:'wrong',docs:'wrong'});
    await addAttempt(page,'P',{time:'wrong',docs:'wrong'});
    await page.evaluate(() => {
      for (const type of ['focus-reply','focus-word']) {
        state.history.push({type,day:day(),stage:0,drillId:type,responses:[]});
      }
      save();
    });
    await page.locator('.row[data-act="daily-focus-time"]').click();
    const quiz = page.locator('#quiz');
    const finishDrill = async () => {
      for(let i=0;i<3;i++){
        await quiz.locator('[data-act="answer-0"]').click();
        await quiz.locator('[data-act="next"]').click();
      }
      await quiz.getByRole('button',{name:'回到今日訓練'}).click();
    };
    await finishDrill();
    await page.clock.fastForward('14:00:00');
    await page.reload();
    const today = page.locator('section').filter({has:page.getByRole('heading',{name:'今日訓練'})});
    assert.match(await today.innerText(),/本卷可驗證：間接回應、詞性判斷、時間變更/);
    assert.equal(await today.locator('[data-act="daily-focus-time"]').count(),0);
    assert(await today.locator('[data-act="daily-focus-docs"]').isEnabled());
    await today.getByRole('button',{name:'開始 G 卷 · 驗證 3 項技巧'}).press('Enter');
    const record = () => page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')));
    await page.locator('#mock-paper').waitFor();
    const exam = (await record()).active;
    await page.getByRole('button',{name:'下一題'}).click();
    const wrong = await page.evaluate(()=>(byId.get('mg02').right+1)%byId.get('mg02').choices.length);
    await page.getByRole('radio').nth(wrong).check();
    await page.locator('nav a[href="#home"]').click();
    await page.reload();
    assert.equal(await today.locator('[data-mock^="verify-"]').count(),0);
    await today.getByRole('link',{name:'繼續作答 G 卷'}).click();
    await page.locator('#mock-paper[data-index="1"]').waitFor();
    assert(await page.getByRole('radio').nth(wrong).isChecked());
    assert.equal((await record()).active.id,exam.id);
    assert.equal((await record()).active.deadline,exam.deadline);
    for(let i=1;i<5;i++) await page.locator('#mock-paper[data-index="'+i+'"] [data-mock="next"]').click();
    const right = await page.evaluate(()=>byId.get('mg06').right);
    await page.locator('#mock-paper[data-index="5"]').getByRole('radio').nth(right).check();
    page.once('dialog',d=>d.accept());
    await page.getByRole('button',{name:'交卷',exact:true}).click();
    await page.getByRole('link',{name:'查看今日訓練'}).click();
    await today.getByRole('heading',{name:'最近技巧驗證結果'}).waitFor();
    assert.match(await today.innerText(),/時間變更 · G 卷 · 答對/);
    assert.match(await today.innerText(),/詞性判斷 · G 卷 · 未作答/);
    assert.match(await today.innerText(),/間接回應 · G 卷 · 答錯/);
    assert.equal(await today.getByRole('button',{name:/再加練/}).count(),1);
    assert.equal(await today.locator('[data-mock^="verify-"]').count(),0);
    await today.getByRole('button',{name:'再加練間接回應'}).click();
    await finishDrill();
    await today.getByRole('button',{name:'開始 A 卷 · 驗證 1 項技巧'}).waitFor();
    assert.match(await today.innerText(),/本卷可驗證：間接回應。/);
    assert.equal(await today.getByRole('button',{name:'再加練間接回應'}).count(),0);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  } finally { await browser.close(); }
});

test('partial coverage, timeout on the home page and exhausted papers preserve the unmatched drill', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    await page.clock.install();
    await page.goto(url + '#home');
    await page.evaluate(() => {
      for (const type of ['focus-time','focus-docs']) {
        state.history.push({type,day:day(-1),stage:0,drillId:type,responses:[]});
      }
      save();
      const results = Array.from('ACDEFGHIJKLMNOPQRSTUVWXYZ',form=>({
        form,id:form,started:1,finished:2,choices:Array(12).fill(null)
      }));
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
    });
    await page.reload();
    await page.getByText('留待下次驗證：時間變更。').waitFor();
    assert.equal(await page.locator('[data-mock="start-short"]').count(),0);
    await page.getByRole('button',{name:'開始 B 卷 · 驗證 1 項技巧'}).click();
    await page.locator('#mock-paper').waitFor();
    await page.locator('nav a[href="#home"]').click();
    await page.reload();
    await page.getByRole('link',{name:'繼續作答 B 卷'}).waitFor();
    await page.clock.fastForward('08:01');
    await page.getByRole('button',{name:'開始短版驗證 · 1 題'}).waitFor();
    await page.reload();
    await page.getByText('跨文件核對 · B 卷 · 未作答').waitFor();
    assert.equal(await page.locator('[data-mock^="verify-"]').count(),0);
    assert.equal(await page.getByRole('link',{name:/繼續作答/}).count(),0);
    assert.deepEqual(await page.evaluate(()=>timedMock.focusTracking().filter(c=>!c.exam).map(c=>c.drillId)),['focus-time']);
    await page.getByRole('button',{name:'下次再驗證跨文件核對'}).click();
    await page.getByRole('button',{name:'開始短版驗證 · 2 題'}).waitFor();
    await page.reload();
    assert.deepEqual(await page.evaluate(()=>timedMock.focusTracking().filter(c=>!c.exam).map(c=>c.type)),['focus-time','focus-docs']);
    assert.equal(await page.getByRole('button',{name:/下次再驗證/}).count(),0);
  } finally { await browser.close(); }
});

test('opt-in rechecks share a new paper with drills and keep each blank and subsequent outcome', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    await page.goto(url + '#home');
    await page.evaluate(() => {
      for (const type of ['time','reply','word','docs']) {
        state.history.push({type:'focus-'+type, drillId:'history-0'+type, day:day(-1), stage:0, responses:[]});
      }
      save();
    });
    await addAttempt(page,'G',{time:'blank',reply:'blank',word:'blank'});
    const original = await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).results[0]);
    const queue = name => page.getByRole('button',{name:'下次再驗證'+name,exact:true});
    await queue('時間變更').evaluate(button=>{button.click();button.click()});
    await queue('間接回應').press('Enter');
    await queue('詞性判斷').click();
    await page.reload();
    assert.equal(await page.getByRole('button',{name:/下次再驗證/}).count(),0);
    await page.getByRole('button',{name:'開始 K 卷 · 驗證 4 項技巧'}).click();
    await page.locator('#mock-paper').waitFor();
    const active = await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).active);
    assert.deepEqual(active.focusChecks.map(c=>c.type),['focus-time','focus-reply','focus-word','focus-docs']);
    assert.deepEqual(active.focusChecks.filter(c=>c.retryOf===original.id).map(c=>c.type),['focus-time','focus-reply','focus-word']);
    for (let i=0;i<=7;i++) {
      const paper = page.locator('#mock-paper[data-index="'+i+'"]');
      if (i===1 || i===7) {
        const choice = await page.evaluate(i => {
          const q=byId.get(i===1?'mk02':'mk08');
          return i===1?q.right:(q.right+1)%q.choices.length;
        },i);
        await paper.getByRole('radio').nth(choice).check();
      }
      if (i<7) await paper.getByRole('button',{name:'下一題'}).click();
    }
    const submit = async () => {
      page.once('dialog',d=>d.accept());
      await page.getByRole('button',{name:'交卷',exact:true}).click();
      await page.locator('#mock-result-title').waitFor();
    };
    await submit();
    const history = name => page.getByRole('list',{name:name+'驗證紀錄'}).getByRole('listitem').allTextContents();
    assert.deepEqual(await history('間接回應'),['K 卷 · 答對（補驗）','G 卷 · 未作答']);
    assert.deepEqual(await history('詞性判斷'),['K 卷 · 答錯（補驗）','G 卷 · 未作答']);
    assert.deepEqual(await history('時間變更'),['K 卷 · 未作答（補驗）','G 卷 · 未作答']);
    await page.getByRole('link',{name:'查看今日訓練'}).click();
    await queue('時間變更').waitFor();
    assert.equal(await queue('間接回應').count(),0);
    assert.equal(await queue('詞性判斷').count(),0);
    assert.equal(await page.getByRole('button',{name:'再加練詞性判斷'}).count(),1);
    assert.equal(await page.locator('[data-mock^="verify-"]').count(),0);
    assert.deepEqual(await page.evaluate(()=>timedMock.dailyFocusCandidates()),[]);
    await queue('時間變更').click();
    await page.getByRole('button',{name:'開始 M 卷 · 驗證 1 項技巧'}).click();
    for(let i=0;i<4;i++) await page.locator('#mock-paper[data-index="'+i+'"] [data-mock="next"]').click();
    const right = await page.evaluate(()=>byId.get('mm05').right);
    await page.locator('#mock-paper[data-index="4"]').getByRole('radio').nth(right).check();
    await submit();
    assert.deepEqual(await history('時間變更'),['M 卷 · 答對（補驗）','K 卷 · 未作答（補驗）','G 卷 · 未作答']);
    await page.getByRole('link',{name:'查看今日訓練'}).click();
    await page.getByText('時間變更 · M 卷 · 答對').waitFor();
    assert.equal(await queue('時間變更').count(),0);
    assert.equal(await page.locator('[data-mock^="verify-"]').count(),0);
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).results.at(-1)),original);
    assert.equal(await page.evaluate(()=>state.history.length),4);
  } finally { await browser.close(); }
});

test('queueing when a paper expires keeps its original checks and reserves a different paper', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    await page.clock.install();
    await page.goto(url + '#home');
    await page.evaluate(() => {
      state.history.push({type:'focus-time',drillId:'history-0time',day:day(-1),stage:0,responses:[]});
      save();
    });
    await addAttempt(page,'G',{time:'blank'});
    await page.locator('nav a[href="#mock"]').click();
    await page.locator('[data-mock="start-K"]').click();
    await page.locator('#mock-paper').waitFor();
    const deadline = await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).active.deadline);
    await page.locator('nav a[href="#home"]').click();
    const queue = page.getByRole('button',{name:'下次再驗證時間變更'});
    await queue.waitFor();
    await page.clock.setSystemTime(new Date(deadline));
    await queue.evaluate(button=>button.click());
    await page.getByRole('button',{name:'開始 M 卷 · 驗證 1 項技巧'}).waitFor();
    const record = await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')));
    assert.equal(record.results[0].expired,true);
    assert.deepEqual(record.results[0].focusChecks,[]);
    const [pending] = await page.evaluate(()=>timedMock.focusTracking());
    assert.equal(pending.retryOf,record.results[1].id);
  } finally { await browser.close(); }
});

test('today uses actual errors on distinct first verification papers within the last three', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    await page.goto(url + '#home');
    const task = page.locator('.row[data-act^="daily-"]');
    await addAttempt(page,'O',{docs:'wrong'});
    await addAttempt(page,'O',{docs:'wrong'});
    await addAttempt(page,'P',{docs:'wrong'},[]);
    await addAttempt(page,'Q',{docs:'blank'});
    assert.equal(await task.count(),0);
    await addAttempt(page,'R',{docs:'wrong'});
    assert.match(await task.innerText(),/跨文件核對加練[\s\S]*最近 3 次新卷驗證有 2 次答錯，最近一次是 R 卷/);
    await addAttempt(page,'R',{docs:'right'}); // A correct retake cannot clear priority.
    assert.equal(await task.count(),1);
    await addAttempt(page,'S',{docs:'blank'});
    assert.equal(await task.count(),0);
    await addAttempt(page,'T',{docs:'right'});
    await addAttempt(page,'U',{docs:'wrong'}); // Blank, right, wrong.
    assert.equal(await task.count(),0);
    await addAttempt(page,'V',{docs:'wrong'});
    assert.equal(await task.count(),1);
    await addAttempt(page,'W',{docs:'right'},[]); // A subsequent ordinary new paper demonstrates the skill.
    assert.equal(await task.count(),0);
  } finally { await browser.close(); }
});

test('one daily set resumes, rotates questions, opens verification and releases the next day’s slot', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800},timezoneId:'Asia/Taipei'});
    await page.clock.install({time:new Date('2026-12-02T10:00:00+08:00')});
    await page.goto(url + '#home');
    await page.evaluate(() => {
      state.history.push({day:day(-1),type:'focus-time',stage:0,drillId:'history-1time',
        responses:[1,2,3].map(n => ({id:'focus-time-'+n,correct:true}))});
      save();
    });
    await addAttempt(page,'O',{time:'wrong',word:'wrong'});
    await addAttempt(page,'P',{time:'wrong',word:'wrong'});
    const task = page.locator('.row[data-act^="daily-"]');
    assert.equal(await task.count(),1);
    assert.match(await task.innerText(),/開始時間變更加練 · 3 題[\s\S]*最近 2 次新卷驗證有 2 次答錯，最近一次是 P 卷/);
    await addAttempt(page,'Q',{word:'wrong'}); // A stronger candidate cannot replace today's assignment.
    assert.match(await task.innerText(),/時間變更/);
    await task.press('Enter');
    const quiz = page.locator('#quiz');
    const draft = () => page.evaluate(() => state.drafts['focus-time']);
    assert.deepEqual((await draft()).ids,['focus-time-4','focus-time-5','focus-time-6']);
    await quiz.locator('[data-act="answer-0"]').click();
    await quiz.locator('[data-act="next"]').click();
    await page.reload();
    assert.match(await task.innerText(),/繼續時間變更/);
    await task.click();
    assert.equal((await draft()).index,1);
    for(let i=1;i<3;i++){
      await quiz.locator('[data-act="answer-0"]').click();
      await quiz.locator('[data-act="next"]').click();
    }
    await quiz.getByRole('button',{name:'回到今日訓練'}).waitFor();
    assert(await task.isDisabled());
    assert.match(await page.locator('.count').innerText(),/1 \/ 4 完成/);
    await quiz.getByRole('button',{name:'開始 G 卷 · 驗證 1 項技巧'}).click();
    for(let i=0;i<5;i++){
      await page.locator('#mock-paper[data-index="'+i+'"] [data-mock="next"]').click();
    }
    const right = await page.evaluate(() => byId.get('mg06').right);
    await page.locator('#mock-paper[data-index="5"]').getByRole('radio').nth(right).check();
    page.once('dialog', d => d.accept());
    await page.locator('[data-mock="finish"]').click();
    await page.getByRole('list',{name:'時間變更驗證紀錄'}).getByText('G 卷 · 答對').waitFor();
    await page.locator('nav a[href="#home"]').click();
    await page.getByRole('heading',{name:'今日訓練'}).waitFor();
    assert.equal(await task.count(),0);
    await page.reload();
    assert.equal(await task.count(),0);
    await page.clock.fastForward('14:00:00');
    assert.match(await task.innerText(),/詞性判斷加練[\s\S]*3 次答錯，最近一次是 Q 卷/);
    assert(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth));
  } finally { await browser.close(); }
});
