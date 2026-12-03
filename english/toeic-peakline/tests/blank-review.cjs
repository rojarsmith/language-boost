const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

test('retry the selected attempt’s blank groups and retain the original skill recheck', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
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
    const snapshot = () => page.evaluate(() => ({...localStorage}));
    const before = await snapshot();
    const act = name => page.locator('[data-mock="'+name+'"]').click();
    const quiz = page.getByRole('dialog');
    async function redo(label, indices) {
      const trigger = page.getByRole('button',{name:label,exact:true});
      await trigger.click();
      assert.match(await quiz.locator('.quiz-tag').innerText(),/不限時/);
      await page.clock.fastForward('09:00');
      for (const [position,index] of indices.entries()) {
        const q = paper[index];
        assert.equal(await quiz.locator('h3').innerText(),q.prompt);
        assert.equal(await quiz.locator('.feedback, details').count(),0);
        if (q.mode === 'L') {
          assert.equal(await quiz.locator('audio').getAttribute('src'),'audio/'+q.id+'.mp3');
          if (q.part===2) assert.deepEqual(await quiz.locator('.choice [lang=en]').allTextContents(),q.choices.map(()=>''));
        } else if (q.material) {
          assert.equal(await quiz.locator('.passage').textContent(),q.material.replaceAll('||','\n'));
        }
        const choice = position===indices.length-1 ? q.right : (q.right+1)%q.choices.length;
        await quiz.locator('.choice').nth(choice).click();
        assert.equal(await quiz.locator('.feedback p').first().textContent(),q.why);
        assert.deepEqual(await quiz.locator('.choice [lang=en]').allTextContents(),q.choices);
        await quiz.locator('[data-act="next"]').click();
      }
      await quiz.getByText('本次答對 1 / '+indices.length+' 題',{exact:true}).waitFor();
      await quiz.getByRole('button',{name:'回到作答節奏回顧'}).click();
      await page.waitForFunction(name => document.activeElement?.getAttribute('aria-label')===name,label);
    }

    await act('result-first');
    assert.equal(await page.locator('.pacing button').count(),3);
    await redo('重做聽力看過未答的 2 題',[0,1]);
    await redo('重做閱讀看過未答的 2 題',[6,9]);
    await redo('重做閱讀未開啟的 2 題',[10,11]);
    await act('list');
    await act('result-retake');
    const lastListening = '重做聽力未開啟的 1 題';
    await page.getByRole('button',{name:lastListening}).click();
    await quiz.locator('.choice').first().click();
    await page.keyboard.press('Escape');
    await quiz.waitFor({state:'hidden'});
    await redo(lastListening,[5]);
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
