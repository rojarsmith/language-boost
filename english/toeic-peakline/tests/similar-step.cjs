const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname,'../dist/index.html')).href;

for (const stage of ['missed','wrong']) {
  test('all six saved '+stage+' comparisons keep their first decision after step practice',async()=>{
    const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
    try {
      const page = await browser.newPage({viewport:{width:360,height:800}});
      await page.goto(url+'#mock');
      const bank = await page.evaluate(stage=>{
        const qs=mockQuestions.filter(q=>q.id.startsWith('ma'));
        const opened=[1,11];
        const exam={id:'first:A',form:'A',started:1,finished:2,opened,choices:qs.map((q,i)=>opened.includes(i)?null:q.right)};
        localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[exam]}));
        // A later correction on the source must not change which step the new item offers.
        for (const index of opened) {
          const q=qs[index], review=q.part===2?listeningComparison:readingComparison;
          localStorage.setItem(review.prefix+'first%3AA:'+q.id,JSON.stringify({
            answers:[{pair:[q.right,(q.right+1)%q.choices.length],choice:q.right,correct:true}],rated:1,understanding:'understood'
          }));
        }
        return similarQuestions.map(q=>{
          const wrong=q.choices.map((_,i)=>i).filter(i=>i!==q.right);
          const pair=stage==='missed'?wrong.slice(0,2):[q.right,wrong.at(-1)];
          const record={pair,choice:pair[1],correct:false,source:'first%3AA:'+qs[q.part===2?1:11].id,originalStage:stage};
          localStorage.setItem(similarPractice.prefix+q.id,JSON.stringify(record));
          return {...q,record};
        });
      },stage);
      const firstRecords=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>!key.startsWith(similarPractice.stepPrefix))));
      const before=await firstRecords();
      async function openHistory() {
        await page.reload();
        await page.locator('#blank-outcomes > summary').click();
        for (const part of [2,7]) await page.locator('#comparison-'+part+'-right > summary').click();
      }
      await openHistory();
      const dialog=page.getByRole('dialog');
      for (const q of bank) {
        const trigger=page.locator('#step-'+q.id);
        await trigger.press('Enter');
        const form=dialog.getByRole('form');
        const groups=form.getByRole('group');
        const submit=form.getByRole('button',{name:'送出判斷'});
        await submit.click();
        assert(await form.isVisible());
        assert.equal(await dialog.locator('blockquote, [data-step-feedback]').count(),0);
        for (const reason of q.reasons) assert(!(await dialog.innerText()).includes(reason));
        if (q.part===2) {
          assert(!(await dialog.innerText()).includes(q.material));
          const audio=dialog.getByLabel('重聽問句');
          assert.equal(await audio.getAttribute('src'),'audio/'+q.id+'-question.mp3');
          assert(await audio.evaluate(async el=>{await el.play(); el.pause(); return el.duration>2 && el.duration<3.2}));
        } else {
          for (const doc of q.material.split('\n')) await dialog.getByText(doc,{exact:false}).waitFor();
        }
        const count=stage==='missed'?q.clues.length:1;
        assert.equal(await groups.count(),count);
        if (stage==='wrong') {
          const choices=groups.getByRole('radio');
          assert.equal(await choices.count(),2);
          for (const i of q.record.pair) await groups.getByRole('radio',{name:String.fromCharCode(65+i)+'. '+q.choices[i],exact:true}).waitFor();
        }
        // Leaving after making a selection is not a completed step.
        await groups.first().getByRole('radio').first().check();
        await page.keyboard.press('Escape');
        assert.equal(await trigger.innerText(),'回練這一步');
        await trigger.click();
        for (let i=0;i<count;i++) {
          await groups.nth(i).getByRole('radio').first().check();
          if (i===0 && count===2) {
            await submit.click();
            assert(await form.isVisible());
          }
        }
        await submit.click();
        await dialog.getByRole('heading',{name:'回練已完成'}).waitFor();
        await dialog.getByText(q.reasons[q.right],{exact:true}).waitFor();
        if (stage==='wrong') {
          await dialog.getByText(q.reasons[q.record.choice],{exact:true}).waitFor();
          await dialog.getByText('正確判斷：'+String.fromCharCode(65+q.record.choice)+'. '+q.choices[q.record.choice],{exact:true}).waitFor();
        }
        if (q.part===7) assert.equal(await dialog.locator('blockquote').innerText(),q.evidence);
        await page.keyboard.press('Escape');
        await openHistory();
        assert.equal(await trigger.innerText(),'已完成回練 · 查看依據');
        await trigger.click();
        await dialog.getByRole('heading',{name:'回練已完成'}).waitFor();
        assert.equal(await dialog.getByRole('form').count(),0);
        await page.keyboard.press('Escape');
      }
      assert.deepEqual(await firstRecords(),before);
      assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith(similarPractice.stepPrefix)).length),6);
    } finally { await browser.close(); }
  });
}
