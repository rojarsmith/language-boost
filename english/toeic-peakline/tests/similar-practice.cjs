const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname,'../dist/index.html')).href;

test('new paired-choice practice snapshots the original stage and exhausts each skill independently',async()=>{
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    await page.goto(url+'#mock');
    const bank = await page.evaluate(()=>{
      const questions = mockQuestions.filter(q=>q.id.startsWith('ma'));
      const rows = [[0,'missed'],[1,'missed'],[10,'right'],[11,'wrong']];
      const opened = rows.map(([index])=>index);
      const exam = {form:'A',id:'first:A',started:1,finished:2,opened,choices:questions.map((q,i)=>opened.includes(i)?null:q.right)};
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[exam]}));
      for (const [i,stage] of rows) {
        const q=questions[i],wrong=q.choices.map((_,i)=>i).filter(i=>i!==q.right);
        const pair=stage==='missed'?wrong.slice(0,2):[wrong[0],q.right];
        const choice=stage==='right'?q.right:wrong[0];
        const review=q.mode==='L'?listeningComparison:readingComparison;
        localStorage.setItem(review.prefix+'first%3AA:'+q.id,JSON.stringify({
          answers:[{pair,choice,correct:choice===q.right}],understanding:'later',rated:1
        }));
      }
      const q=questions[1];
      localStorage.setItem(blankReviews.key(exam.id,'L','seenBlank'),JSON.stringify({
        started:true,index:1,responses:[{id:q.id,choice:q.right,correct:true}],reasons:{[q.id]:'unsure'}
      }));
      return similarQuestions;
    });
    const originalStorage = ()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>!k.startsWith(similarPractice.prefix))));
    const original = await originalStorage();
    async function openGroups(){
      await page.reload();
      await page.locator('#blank-outcomes > summary').click();
      await page.locator('#comparison-2-missed > summary').click();
      await page.locator('#comparison-7-wrong > summary').click();
    }
    await openGroups();
    const start = group=>page.locator('#comparison-'+group).getByRole('button',{name:'練一題同類新題'});
    assert.equal(await start('2-missed').count(),1); // The other Part 2 question does not test indirect responses.
    assert.equal(await page.locator('#comparison-7-right [data-mock="similar-start"]').count(),0);
    const quiz = page.getByRole('dialog');
    async function exercise(q,stage) {
      const listening=q.part===2, group=listening?'2-missed':'7-wrong';
      await start(group).press('Enter');
      const boxes=quiz.getByRole('checkbox');
      assert.equal(await boxes.count(),q.choices.length);
      assert.equal(await quiz.getByRole('radio').count(),0);
      assert.equal(await quiz.locator('.feedback, blockquote').count(),0);
      if (listening) {
        assert(!(await quiz.innerText()).includes(q.material));
        for (const option of q.choices) assert(!(await quiz.innerText()).includes(option));
        const audio=quiz.locator('audio');
        assert.equal(await audio.getAttribute('src'),'audio/'+q.id+'.mp3');
        assert(await audio.evaluate(async a=>{await a.play(); a.pause(); return a.duration>0}));
      } else {
        await quiz.getByText(q.prompt,{exact:true}).waitFor();
        await quiz.getByText(q.material.split('\n')[0],{exact:false}).waitFor();
      }
      const wrong=q.choices.map((_,i)=>i).filter(i=>i!==q.right);
      const pair=stage==='missed'?wrong.slice(0,2):[wrong[0],q.right];
      const choice=stage==='right'?q.right:wrong[0];
      await boxes.nth(pair[0]).check();
      assert.equal(await quiz.getByRole('radio').count(),0);
      await boxes.nth(pair[1]).check();
      assert.equal(await quiz.getByRole('radio').count(),2);
      const submit=quiz.getByRole('button',{name:'送出答案'});
      assert(await submit.isDisabled());
      await quiz.locator('input[type="radio"][value="'+choice+'"]').check();
      await submit.click();
      const label={right:'最後選對',missed:'沒圈到正解',wrong:'圈到但選錯'}[stage];
      const summary='原題：'+(listening?'沒圈到正解':'圈到但選錯')+' ／ 新題：'+label;
      await quiz.getByText(summary,{exact:true}).waitFor();
      if (listening) await quiz.getByText(q.material,{exact:true}).waitFor();
      else assert.equal(await quiz.locator('blockquote').innerText(),q.evidence);
      for (const i of new Set([...pair,q.right])) await quiz.getByText(q.reasons[i],{exact:true}).waitFor();
      const sameStep = stage===(listening?'missed':'wrong');
      if (listening && stage==='wrong') await quiz.getByText('這次已經把正解留在最後兩項',{exact:true}).waitFor();
      const retrain = quiz.getByRole('button',{name:'回練這一步'});
      assert.equal(await retrain.count(),sameStep?1:0);
      if (sameStep) {
        await retrain.click();
        await quiz.getByRole('form').waitFor();
      }
      await page.keyboard.press('Escape');
      await page.locator('#comparison-'+group).getByText(summary,{exact:true}).first().waitFor();
    }
    // Closing before submitting leaves the first item available.
    await start('2-missed').click();
    await quiz.getByRole('checkbox').first().check();
    await page.keyboard.press('Escape');
    const listening=bank.filter(q=>q.part===2),reading=bank.filter(q=>q.part===7);
    for (const [i,stage] of ['wrong','missed','right'].entries()) await exercise(listening[i],stage);
    await openGroups();
    await page.locator('#comparison-2-missed').getByText('這類新題已練完').waitFor();
    assert.equal(await start('2-missed').count(),0);
    for (const [i,stage] of ['missed','right','wrong'].entries()) await exercise(reading[i],stage);
    await page.locator('#comparison-7-wrong').getByText('這類新題已練完').waitFor();
    assert.deepEqual(await originalStorage(),original);
    assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith(similarPractice.prefix)).length),6);
    await page.locator('#reply-start').click();
    assert.equal(await quiz.locator('audio').getAttribute('src'),'audio/ma02.mp3');
    const right=await page.evaluate(()=>byId.get('ma02').right);
    await quiz.getByRole('checkbox').nth(right).check();
    await quiz.getByRole('checkbox').nth((right+1)%3).check();
    await quiz.locator('input[type="radio"][value="'+right+'"]').check();
    await quiz.getByRole('button',{name:'送出答案'}).click();
    await quiz.getByText('這次答對了',{exact:true}).waitFor();
    await page.keyboard.press('Escape');
    const corrected=page.locator('#comparison-2-right');
    await corrected.locator('summary').click();
    await corrected.getByText('原題：沒圈到正解 ／ 新題：圈到但選錯',{exact:true}).waitFor();
    assert.equal(await corrected.getByRole('button',{name:'練一題同類新題'}).count(),0);
  } finally { await browser.close(); }
});

test('two source papers share one new-item pool without claiming each other’s result',async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const context=await browser.newContext();
    const first=await context.newPage(),second=await context.newPage();
    await first.goto(url+'#mock');
    await first.evaluate(()=>{
      const papers=['C','A'].map(form=>{
        const qs=mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase()));
        const q=qs[11],pair=q.choices.map((_,i)=>i).filter(i=>i!==q.right).slice(0,2);
        localStorage.setItem(readingComparison.prefix+form+':'+q.id,JSON.stringify({
          answers:[{pair,choice:pair[0],correct:false}],rated:0
        }));
        return {form,id:form,started:1,finished:2,opened:[11],choices:qs.map((q,i)=>i===11?null:q.right)};
      });
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:papers}));
    });
    for (const [page,form] of [[first,'A'],[second,'C']]) {
      await page.goto(url+'#mock');
      await page.reload();
      await page.locator('#blank-outcomes > summary').click();
      await page.locator('#comparison-7-missed > summary').click();
      await page.locator('article').filter({has:page.getByRole('heading',{name:form+' 卷 · 第 12 題'})})
        .getByRole('button',{name:'練一題同類新題'}).click();
      const quiz=page.getByRole('dialog');
      await quiz.getByRole('checkbox').nth(0).check();
      await quiz.getByRole('checkbox').nth(1).check();
      await quiz.getByRole('radio').first().check();
    }
    await first.getByRole('button',{name:'送出答案'}).click();
    await first.locator('[data-stage-result]').waitFor();
    await second.getByRole('button',{name:'送出答案'}).click();
    await second.getByText('這題已在其他分頁完成').waitFor();
    await second.keyboard.press('Escape');
    const other=second.locator('#comparison-7-missed article').filter({has:second.getByRole('heading',{name:'C 卷 · 第 12 題'})});
    assert.equal(await other.getByText('原題：沒圈到正解 ／ 新題：沒圈到正解').count(),0);
    await other.getByRole('button',{name:'練一題同類新題'}).click();
    await second.locator('[data-compare-question="similar-docs-2"]').waitFor();
  } finally { await browser.close(); }
});
