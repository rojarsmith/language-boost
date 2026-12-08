const assert = require('node:assert/strict');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');
const {resolve} = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname,'../dist/index.html')).href;

async function seededPage(browser) {
  const context = await browser.newContext({timezoneId:'Asia/Taipei'});
  const page = await context.newPage();
  await page.clock.install({time:new Date('2030-03-01T23:57:00+08:00')});
  await page.goto(url+'#mock');
  await page.evaluate(()=>{
    const qs=mockQuestions.filter(q=>q.id.startsWith('ma')), opened=[1,11];
    const exam={id:'first:A',form:'A',started:1,finished:2,opened,choices:qs.map((q,i)=>opened.includes(i)?null:q.right)};
    localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[exam]}));
    function missed(q) {return q.choices.map((_,i)=>i).filter(i=>i!==q.right).slice(0,2)}
    for (const index of opened) {
      const q=qs[index],pair=missed(q),review=q.part===2?listeningComparison:readingComparison;
      localStorage.setItem(review.prefix+'first%3AA:'+q.id,JSON.stringify({answers:[{pair,choice:pair[0],correct:false}],rated:1,understanding:'later'}));
    }
    for (const [i,q] of similarQuestions.entries()) {
      const wrong=missed(q), originalStage=i%2?'wrong':'missed';
      const pair=originalStage==='missed'?wrong:[q.right,wrong[0]];
      localStorage.setItem(similarPractice.prefix+q.id,JSON.stringify({originalStage,pair,choice:wrong[0],correct:false,
        source:'first%3AA:'+qs[q.part===2?1:11].id}));
    }
  });
  await page.reload();
  return page;
}

test('local midnight unlocks one unseen check across skills; six checks link to immutable original records',async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page=await seededPage(browser);
    const daily=page.locator('#daily-step-check'), quiz=page.getByRole('dialog');
    const bank=await page.evaluate(()=>stepVerificationQuestions);
    const original=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>
      k.startsWith('peakline-timed-mock') || k.includes('comparison-v1:'))));
    const before=await original();
    await page.locator('#blank-outcomes > summary').click();
    await page.locator('#comparison-2-missed > summary').click();
    await page.locator('#step-similar-reply-1').click();
    await quiz.getByRole('radio').first().check();
    await quiz.getByRole('button',{name:'送出判斷'}).click();
    await quiz.getByRole('heading',{name:'回練已完成'}).waitFor();
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{
      for (const q of similarQuestions.slice(1)) {
        localStorage.setItem(similarPractice.stepPrefix+q.id,JSON.stringify({completedDay:day(),answers:q.clues.map(()=>0)}));
      }
    });
    await page.locator('nav a[href="#home"]').click();
    assert.equal(await daily.count(),0);
    const completedSteps=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith(similarPractice.stepPrefix))));
    const previousSteps=await completedSteps();
    await page.clock.fastForward('04:00');
    for (const [i,q] of bank.entries()) {
      await page.getByRole('button',{name:'開始今日驗證'}).waitFor();
      await daily.press('Enter');
      await quiz.locator('[data-compare-question]').waitFor();
      if (i===0) {
        await page.reload();
        await page.getByRole('button',{name:'繼續今日驗證'}).click();
        await quiz.locator('[data-compare-question]').waitFor();
        // Carry an unfinished check into the next day without offering a second one.
        await page.clock.fastForward('24:00:00');
        await page.reload();
        await page.getByRole('button',{name:'繼續今日驗證'}).click();
      }
      assert.equal(await quiz.locator('[data-compare-question]').getAttribute('data-compare-question'),q.id);
      assert.equal(await quiz.locator('.feedback, blockquote').count(),0);
      if (q.mode==='L') {
        for (const hidden of [q.material,...q.choices]) assert(!(await quiz.innerText()).includes(hidden));
        const audio=quiz.getByLabel('驗證題錄音');
        assert(await audio.evaluate(async el=>{await el.play();el.pause();return el.duration>3}));
      } else {
        for (const doc of q.material.split('\n')) await quiz.getByText(doc,{exact:false}).waitFor();
      }
      const wrong=q.choices.map((_,j)=>j).filter(j=>j!==q.right);
      const stage=['wrong','right','missed','missed','right','wrong'][i];
      const pair=stage==='missed'?wrong.slice(0,2):[wrong[0],q.right];
      const choice=stage==='right'?q.right:wrong[0];
      const boxes=quiz.getByRole('checkbox');
      await boxes.nth(pair[0]).check();
      assert.equal(await quiz.getByRole('radio').count(),0);
      await boxes.nth(pair[1]).check();
      const submit=quiz.getByRole('button',{name:'送出答案'});
      assert(await submit.isDisabled());
      await quiz.locator('input[type="radio"][value="'+choice+'"]').check();
      await submit.click();
      await quiz.getByText(q.reasons[q.right],{exact:true}).waitFor();
      if (q.mode==='L') await quiz.getByText(q.material,{exact:true}).waitFor();
      else assert.equal(await quiz.locator('blockquote').innerText(),q.evidence);
      const feedback=['這次已把正解留在最後兩項','這次成功排除干擾項','這次仍在圈選時漏掉正解','上次圈到了正解','這次已把正解圈進兩項','能把正解圈進兩項'][i];
      await quiz.getByText(feedback,{exact:false}).waitFor();
      await page.keyboard.press('Escape');
      await page.reload();
      await page.getByRole('button',{name:'查看今日驗證結果'}).waitFor();
      if (i===0) {
        await page.locator('nav a[href="#mock"]').click();
        await page.locator('#blank-outcomes > summary').click();
        await page.locator('#comparison-2-missed > summary').click();
        await page.locator('#history-'+q.id).click();
        await quiz.getByText('首次判斷：沒圈到正解',{exact:false}).waitFor();
        await quiz.getByText('回練內容：找線索',{exact:true}).waitFor();
        await quiz.getByText('隔天新題驗證：圈到但選錯',{exact:false}).waitFor();
        await page.keyboard.press('Escape');
        await page.locator('nav a[href="#home"]').click();
      }
      await page.clock.fastForward('24:00:00');
    }
    assert.equal(await daily.count(),0);
    assert.deepEqual(await original(),before);
    assert.deepEqual(await completedSteps(),previousSteps);
  } finally { await browser.close(); }
});

test('undated steps wait a local day; an exhausted skill stays pending while the other is offered',async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page=await seededPage(browser);
    await page.evaluate(()=>{
      for (const id of ['similar-reply-1','similar-docs-1']) localStorage.setItem(similarPractice.stepPrefix+id,JSON.stringify({answers:[0,0]}));
      for (const q of stepVerificationQuestions.filter(q=>q.part===2)) {
        localStorage.setItem(similarPractice.verification.prefix+q.id,JSON.stringify({item:'older-'+q.id,finishedDay:day(-2),answer:{pair:[0,1],choice:1}}));
      }
    });
    await page.goto(url+'#home'); await page.reload();
    const daily=page.locator('#daily-step-check');
    assert.equal(await daily.count(),0);
    await page.clock.fastForward('04:00');
    await daily.waitFor();
    assert.equal(await daily.getAttribute('data-item'),'similar-docs-1');
    await page.locator('nav a[href="#mock"]').click();
    await page.locator('#blank-outcomes > summary').click();
    await page.locator('#comparison-2-missed > summary').click();
    await page.getByText('隔天新題驗證：同技巧驗證題已用完，保留待驗證紀錄。',{exact:true}).waitFor();
    assert(await page.evaluate(()=>JSON.parse(localStorage.getItem(similarPractice.stepPrefix+'similar-reply-1')).answers.length>0));
  } finally { await browser.close(); }
});

test('two home tabs share one daily question and keep the first submitted judgment',async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const first=await seededPage(browser);
    await first.evaluate(()=>{
      for (const id of ['similar-reply-1','similar-docs-1']) localStorage.setItem(similarPractice.stepPrefix+id,JSON.stringify({completedDay:day(-1),answers:[0,0]}));
    });
    await first.goto(url+'#home');
    const second=await first.context().newPage();
    await second.goto(url+'#home');
    for (const page of [first,second]) {
      await page.locator('#daily-step-check').click();
      const quiz=page.getByRole('dialog');
      await quiz.locator('[data-compare-question="step-check-reply-1"]').waitFor();
      await quiz.getByRole('checkbox').nth(0).check();
      await quiz.getByRole('checkbox').nth(1).check();
      await quiz.getByRole('radio').nth(page===first?0:1).check();
    }
    for (const page of [first,second]) {
      const quiz=page.getByRole('dialog');
      await quiz.getByRole('button',{name:'送出答案'}).click();
      await quiz.getByText('這次答對了',{exact:true}).waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('button',{name:'查看今日驗證結果'}).waitFor();
    }
    assert.equal(await second.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith(similarPractice.verification.prefix)).length),1);
  } finally { await browser.close(); }
});
