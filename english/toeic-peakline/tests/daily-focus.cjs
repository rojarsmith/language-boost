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
