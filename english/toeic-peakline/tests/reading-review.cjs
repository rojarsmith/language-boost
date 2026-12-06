const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

test('Part 7 hints, retries and understanding use the eligible first submissions and independent progress', async () => {
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page=await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#mock');
    const q=await page.evaluate(()=>{
      function paper(form,id) {
        const qs=mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase()));
        const blanks=[0,6,10,11];
        const exam={form,id,started:1,finished:2,opened:[0,6,10],choices:qs.map((q,i)=>blanks.includes(i)?null:q.right)};
        for(const [mode,kind,indices] of [['L','seenBlank',[0]],['R','seenBlank',[6,10]],['R','unopened',[11]]]){
          const responses=indices.map(i=>({id:qs[i].id,choice:qs[i].right,correct:true}));
          const reasons=Object.fromEntries(indices.map(i=>[qs[i].id,
            (form==='C' && i===10) || (form==='B' && i===11) || (form==='D' && i>=10) ? 'time':'unclear']));
          localStorage.setItem(blankReviews.key(id,mode,kind),JSON.stringify({started:true,index:responses.length,responses,reasons}));
        }
        return exam;
      }
      const short={id:'short',kind:'short',started:1,finished:2,choices:[null],
        focusChecks:[{type:shortQuestions[0].focusType,questionId:shortQuestions[0].id,drillId:'check'}]};
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[
        short,paper('A','repeat'),paper('D','D'),paper('C','C'),paper('B','B'),paper('A','old')]}));
      return byId.get('mc12');
    });
    assert(await page.evaluate(()=>mockQuestions.filter(q=>q.part===7).every(q=>
      readingHints[q.id]?.length===2 && readingHints[q.id].every(h=>h.trim().length && !h.includes(q.choices[q.right])))));
    const panel=page.locator('#blank-outcomes'), summary=panel.locator(':scope > summary');
    const start=panel.getByRole('button',{name:/^(開始|接續)拆解$/}), quiz=page.getByRole('dialog');
    const records=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>
      key.startsWith(blankReviews.prefix)||key==='peakline-timed-mock-v1')));
    const reload=async()=>{await page.reload(); await summary.click()};
    await reload();
    await panel.getByText('下次再讀 0 題 · 已讀懂 0 題 · 尚未重選 2 題').waitFor();
    const before=await records();
    await start.press('Enter');
    await quiz.getByText(q.prompt,{exact:true}).waitFor();
    await quiz.getByText(q.material.replaceAll('||','\n'),{exact:true}).waitFor();
    const first=quiz.getByText('題目要找什麼',{exact:true}), second=quiz.getByText('回原文找哪個線索',{exact:true});
    const hints=await page.evaluate(()=>readingHints.mc12);
    assert.equal(await second.isVisible(),false);
    await first.press('Enter');
    await quiz.getByText(hints[0],{exact:true}).waitFor();
    assert.equal(await quiz.getByText(hints[1],{exact:true}).isVisible(),false);
    await second.click();
    await quiz.getByText(hints[1],{exact:true}).waitFor();
    assert.equal(await quiz.getByText(q.why,{exact:true}).count(),0);
    assert.equal(await quiz.getByRole('button',{name:'已讀懂'}).count(),0);
    await quiz.getByRole('button',{name:q.choices[q.right],exact:false}).click();
    await quiz.getByText(q.why,{exact:true}).waitFor();
    await reload();
    await start.click();
    await quiz.getByText('這次答對了',{exact:true}).waitFor();
    await quiz.getByRole('button',{name:'下次再讀'}).click();
    await panel.getByText('各題最近一次重選：答對 1 題 · 答錯 0 題').waitFor();
    assert.deepEqual(await records(),before);
    // A new eligible question on a newer form must wait for the deferred item.
    await page.evaluate(()=>blankReviews.setReason(blankReviews.key('D','R','seenBlank'),byId.get('md11'),'unclear'));
    await reload();
    await start.click();
    await quiz.getByText(q.prompt,{exact:true}).waitFor();
    assert.equal(await quiz.getByText(q.why,{exact:true}).count(),0);
    await quiz.locator('.choice').nth((q.right+1)%q.choices.length).click();
    await quiz.getByText('這次答錯了',{exact:true}).waitFor();
    await quiz.getByRole('button',{name:'已讀懂'}).click();
    await panel.getByText('下次再讀 0 題 · 已讀懂 1 題 · 尚未重選 2 題').waitFor();
    await panel.getByText('各題最近一次重選：答對 0 題 · 答錯 1 題').waitFor();
    const afterMark=await records();
    for(const id of ['md11','mb11']){
      await start.click();
      const prompt=await page.evaluate(id=>byId.get(id).prompt,id);
      await quiz.getByText(prompt,{exact:true}).waitFor();
      await quiz.locator('.choice').first().click();
      await quiz.getByRole('button',{name:'已讀懂'}).click();
      await quiz.waitFor({state:'hidden'});
    }
    await reload();
    await panel.getByText('下次再讀 0 題 · 已讀懂 3 題 · 尚未重選 0 題').waitFor();
    assert.equal(await start.count(),0);
    assert.deepEqual(await records(),afterMark);
  } finally { await browser.close(); }
});
