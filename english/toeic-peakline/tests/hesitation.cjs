const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname,'../dist/index.html')).href;
const stored = page => page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')));

test('flags survive navigation and resume; grouped reviews keep their evidence and scores separate', async()=>{
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:360,height:800}});
    await page.goto(url+'#mock');
    const act = async name=>{
      await page.locator('[data-mock="'+name+'"]').click();
      // Wait behind the app's pending write before reading the next question.
      await page.evaluate(()=>navigator.locks?.request('peakline-timed-mock-v1',()=>{}));
    };
    const flag = page.getByRole('checkbox',{name:'我在猶豫'});
    await act('start-A');
    await flag.waitFor();
    const {deadline,id} = (await stored(page)).active;
    const questions = await page.evaluate(()=>mockQuestions.filter(q=>q.id.startsWith('ma')));
    await flag.check();
    await page.getByRole('radio').nth(questions[0].right).check();
    await act('next');
    await flag.check();
    await page.getByRole('radio').nth((questions[1].right+1)%3).check();
    await act('prev');
    assert(await flag.isChecked());
    await page.locator('nav a[href="#home"]').click();
    await page.reload();
    await page.locator('nav a[href="#mock"]').click();
    assert(await flag.isChecked());
    await act('next');
    await page.reload();
    assert(await flag.isChecked());
    await act('next');
    await flag.check();
    await flag.uncheck();
    for(let n=2;n<11;n++) await page.locator('#mock-paper[data-index="'+n+'"] [data-mock="next"]').click();
    await page.locator('#mock-paper[data-index="11"]').waitFor();
    await flag.check();
    page.once('dialog',d=>d.accept());
    await act('finish');
    const summary = page.locator('#hesitation-summary');
    for (const label of ['答對 1 題','答錯 1 題','留白 1 題']) await summary.getByRole('heading',{name:label}).waitFor();
    const original = (await stored(page)).results[0];
    assert.equal(original.deadline,deadline);
    assert.deepEqual(original.hesitant,[0,1,11]);
    await summary.getByRole('button',{name:/^第 1 題/}).click();
    assert(await page.locator('#detail-ma01').evaluate(el=>el.open));
    const quiz = page.getByRole('dialog');
    for (const index of [1,11]) {
      const q = questions[index];
      const link = summary.getByRole('button',{name:new RegExp('^第 '+(index+1)+' 題')});
      await link.click();
      const boxes = quiz.getByRole('checkbox');
      const submit = quiz.getByRole('button',{name:'送出答案'});
      assert(await submit.isDisabled());
      assert.equal(await quiz.locator('.feedback, blockquote').count(),0);
      if (index===1) {
        assert.equal(await quiz.locator('audio').getAttribute('src'),'audio/ma02.mp3');
        assert(!(await quiz.innerText()).includes(q.material));
        assert.deepEqual(await boxes.evaluateAll(els=>els.map(el=>el.labels[0].textContent.trim())),['A','B','C']);
      } else {
        assert.equal(await quiz.locator('.passage').innerText(),q.material.replaceAll('||','\n'));
      }
      const wrong = q.choices.map((_,i)=>i).filter(i=>i!==q.right);
      const pair = index===1 ? [q.right,wrong[0]] : wrong.slice(0,2);
      await boxes.nth(pair[0]).check();
      assert.equal(await quiz.getByRole('radio').count(),0);
      await boxes.nth(pair[1]).check();
      await quiz.locator('input[name="final-choice"][value="'+pair[0]+'"]').check();
      await submit.click();
      await quiz.getByRole('heading',{name:index===1?'這次答對了':'這次答錯了'}).waitFor();
      if (index===1) await quiz.getByText(q.material,{exact:true}).waitFor();
      else assert.equal(await quiz.locator('blockquote').count(),3);
      await page.keyboard.press('Escape');
      await page.reload();
      await act('result-'+id);
      await link.click();
      await quiz.locator('.feedback').waitFor();
      await quiz.getByRole('button',{name:'再比較一次'}).click();
      assert.equal(await quiz.locator('.feedback, blockquote').count(),0);
      await page.keyboard.press('Escape');
    }
    assert.deepEqual((await stored(page)).results,[original]);
    assert.deepEqual(await page.evaluate(id=>[listeningComparison.answersFor(id,'ma02'),
      readingComparison.answersFor(id,'ma12')],id),[[],[]]);
  } finally {await browser.close()}
});

test('timeout freezes flags, and an older submission has unknown flag history',async()=>{
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    await page.clock.install();
    await page.goto(url+'#mock');
    await page.locator('[data-mock="start-B"]').click();
    await page.getByRole('checkbox',{name:'我在猶豫'}).waitFor();
    const flag = page.getByLabel('我在猶豫');
    await flag.check();
    await page.locator('[data-mock="next"]').click();
    const {deadline} = (await stored(page)).active;
    await page.clock.setSystemTime(new Date(deadline));
    await flag.evaluate(el=>el.click());
    await page.getByText(/時間到，自動交卷/).waitFor();
    const result = (await stored(page)).results[0];
    assert.deepEqual(result.hesitant,[0]);
    assert.equal(result.finished,deadline);
    await page.evaluate(()=>{
      const key='peakline-timed-mock-v1', record=JSON.parse(localStorage.getItem(key));
      delete record.results[0].hesitant;
      localStorage.setItem(key,JSON.stringify(record));
    });
    await page.reload();
    await page.locator('[data-mock="result-'+result.id+'"]').click();
    await page.getByText('無猶豫標記紀錄',{exact:true}).waitFor();
  } finally {await browser.close()}
});
