const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

test('retry the selected attempt’s blank groups and retain the original skill recheck', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const context = await browser.newContext({viewport:{width:320,height:800}});
    const page = await context.newPage();
    await page.clock.install();
    await page.goto(url + '#mock');
    const paper = await page.evaluate(() => {
      const bank = mockQuestions.filter(q => q.id.startsWith('mo'));
      const check = {type:'focus-reply', drillId:'drill'};
      state.history.push({...check, day:day(), stage:0, responses:[]});
      save();
      const now = Date.now();
      const first = {form:'O', id:'first', started:now-3000, finished:now-2000,
        opened:bank.slice(0,10).map((_,i) => i), focusChecks:[check],
        choices:bank.map((q,i) => [0,1,6,9,10,11].includes(i) ? null : (q.right+1)%q.choices.length)};
      const retake = {form:'O', id:'retake', started:now-1000, finished:now,
        opened:[0,1,2,3,4], choices:bank.map((q,i) => i<5 ? q.right : null)};
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[retake,first]}));
      return bank;
    });
    await page.reload();
    const snapshot = () => page.evaluate(() => Object.entries(localStorage).filter(([key]) =>
      !key.startsWith('peakline-blank-review-v1:')).sort());
    const before = await snapshot();
    const act = name => page.locator('[data-mock="'+name+'"]').click();
    const quiz = page.getByRole('dialog');
    async function redo(group, indices, checkResume=false) {
      const action = (name,tab=page) => tab.getByRole('button',{name:name+'：'+group,exact:true});
      await action('重做').click();
      assert.match(await quiz.locator('.quiz-tag').innerText(),/不限時/);
      await page.clock.fastForward('09:00');
      let other;
      if (checkResume) {
        await page.reload();
        await action('繼續').click();
        await quiz.waitFor();
        other = await context.newPage();
        await other.goto(url+'#mock');
        await other.locator('[data-mock="result-first"]').click();
        await action('繼續',other).click();
      }
      for (const [position,index] of indices.entries()) {
        const q = paper[index];
        await quiz.locator('.quiz-tag').filter({hasText:(position+1)+' / '+indices.length+' 題'}).waitFor();
        await quiz.getByRole('heading',{name:q.prompt,exact:true}).waitFor();
        assert.equal(await quiz.locator('.feedback, details').count(),0);
        if (q.mode === 'L') {
          assert.equal(await quiz.locator('audio').getAttribute('src'),'audio/'+q.id+'.mp3');
          if (q.part===2) assert.deepEqual(await quiz.locator('.choice [lang=en]').allTextContents(),q.choices.map(()=>''));
        } else if (q.material) {
          assert.equal(await quiz.locator('.passage').textContent(),q.material.replaceAll('||','\n'));
        }
        const choice = position===indices.length-1 ? q.right : (q.right+1)%q.choices.length;
        await quiz.locator('.choice').nth(choice).click();
        await quiz.locator('.feedback').waitFor();
        if (checkResume) {
          if (position===0) {
            // An already open tab tries to answer the same question differently.
            await other.getByRole('dialog').locator('.choice').nth(q.right).click();
            await other.locator('dialog .choice.wrong').waitFor();
            await other.close();
            await page.keyboard.press('Escape');
          } else await page.reload();
          const trigger = action('繼續');
          const cell = trigger.locator('..');
          assert.equal(await cell.locator('.pacing-count').textContent(),String(indices.length));
          assert.equal(await cell.locator('small').textContent(),'已複習 '+(position+1)+'／'+indices.length+' 題');
          await trigger.click();
          assert.equal(await quiz.locator('.choice:disabled').count(),q.choices.length);
          assert.match(await quiz.locator('.choice').nth(choice).getAttribute('class'),/correct|wrong/);
        }
        assert.equal(await quiz.locator('.feedback p').first().textContent(),q.why);
        assert.deepEqual(await quiz.locator('.choice [lang=en]').allTextContents(),q.choices);
        await quiz.locator('[data-act="next"]').click();
        if (checkResume && position===0) {
          await quiz.locator('.feedback').waitFor({state:'hidden'});
          await page.reload();
          await action('繼續').click();
        }
      }
      await quiz.getByText('本次答對 1 / '+indices.length+' 題',{exact:true}).waitFor();
      await quiz.getByRole('button',{name:'回到作答節奏回顧'}).click();
      const results = action('查看結果');
      await page.waitForFunction(name => document.activeElement?.getAttribute('aria-label')===name,'查看結果：'+group);
      assert.equal(await results.locator('..').locator('small').textContent(),'已完成 · 答對 1／'+indices.length+' 題');
      await page.reload();
      await results.click();
      await quiz.getByText('本次答對 1 / '+indices.length+' 題',{exact:true}).waitFor();
      await quiz.getByRole('button',{name:'回到作答節奏回顧'}).click();
    }

    await act('result-first');
    assert.equal(await page.locator('.pacing button').count(),3);
    await redo('聽力看過未答的 2 題',[0,1],true);
    await redo('閱讀看過未答的 2 題',[6,9]);
    await redo('閱讀未開啟的 2 題',[10,11]);
    await act('list');
    await act('result-retake');
    const reading = page.getByRole('button',{name:'重做：閱讀未開啟的 6 題'}).locator('..');
    assert.equal(await reading.locator('small').textContent(),'已複習 0／6 題');
    await redo('聽力未開啟的 1 題',[5]);
    assert.deepEqual(await snapshot(),before);

    await page.getByRole('link',{name:'學習總覽',exact:true}).click();
    await act('recheck-focus-reply');
    await page.locator('[data-mock^="verify-"]').first().click();
    await page.locator('#mock-paper').waitFor();
    const active = await page.evaluate(() => JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).active);
    assert.notEqual(active.form,'O');
    assert.deepEqual(active.focusChecks,[{type:'focus-reply',drillId:'drill',retryOf:'first'}]);
  } finally {
    await browser.close();
  }
});
