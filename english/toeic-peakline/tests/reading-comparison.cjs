const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

test('every Part 7 option has verbatim evidence and a rationale', () => {
  const {readFileSync}=require('node:fs');
  const {runInNewContext}=require('node:vm');
  const bank=name=>readFileSync(resolve(__dirname,'../dist/'+name+'.js'),'utf8');
  const questions=runInNewContext(bank('mock-bank')+';mockQuestions.filter(q=>q.part===7)');
  const evidence=runInNewContext(bank('reading-evidence')+';readingEvidence');
  for(const q of questions){
    assert.equal(evidence[q.id].length,q.choices.length,q.id);
    for(const [i,[quote,reason]] of evidence[q.id].entries()){
      const fragments=quote.split(' … ');
      let from=0;
      for(const fragment of fragments){
        const index=q.material.indexOf(fragment,from);
        assert(fragment.length && index>=0,q.id+' '+fragment);
        from=index+fragment.length;
      }
      assert((i===q.right ? q.why : reason)?.trim(),q.id+' '+i);
    }
  }
});

test('compare two original options, restore feedback, and prioritize deferred comparisons independently of correctness',async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page=await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#mock');
    const q=await page.evaluate(()=>{
      function exam(form,id) {
        const qs=mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase()));
        const blanks=[0,6,9,10,11];
        for(const [mode,kind,indices] of [['L','seenBlank',[0]],['R','seenBlank',[6,9,10]],['R','unopened',[11]]]){
          const responses=indices.map(i=>({id:qs[i].id,choice:qs[i].right,correct:true}));
          const reasons=Object.fromEntries(indices.map(i=>[qs[i].id,
            (form==='D' && i>=10)||(form==='C' && i===10)||(form==='B' && i===11) ? 'unclear':'unsure']));
          localStorage.setItem(blankReviews.key(id,mode,kind),JSON.stringify({started:true,index:responses.length,responses,reasons}));
        }
        return {form,id,started:1,finished:2,opened:[0,6,9,10],choices:qs.map((q,i)=>blanks.includes(i)?null:q.right)};
      }
      const short={id:'short',kind:'short',started:1,finished:2,choices:[null],
        focusChecks:[{type:shortQuestions[0].focusType,questionId:shortQuestions[0].id,drillId:'check'}]};
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[
        short,exam('A','repeat'),exam('D','D'),exam('C','C'),exam('B','B'),exam('A','old')]}));
      return byId.get('mc12');
    });
    const panel=page.locator('#blank-outcomes'), region=panel.locator('.lesson').filter({has:page.locator('#compare-title')});
    const start=region.getByRole('button'), quiz=page.getByRole('dialog'), checks=quiz.getByRole('checkbox');
    const radios=quiz.getByRole('radio'), send=quiz.getByRole('button',{name:'送出答案'});
    const reload=async()=>{await page.reload();await panel.locator(':scope > summary').click()};
    const inherited=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>!k.startsWith(readingComparison.prefix))));
    await reload();
    const before=await inherited();
    await region.getByText(/尚未重選 2 題/).waitFor();
    await start.press('Enter');
    await quiz.getByText(q.prompt,{exact:true}).waitFor();
    const wrong=[0,1,2,3].filter(i=>i!==q.right);
    await checks.nth(wrong[0]).check();
    assert(await send.isDisabled());
    assert.equal(await radios.count(),0);
    await checks.nth(q.right).check();
    assert(await checks.nth(wrong[1]).isDisabled());
    await radios.first().check();
    await checks.nth(q.right).uncheck();
    await checks.nth(wrong[1]).check();
    assert(await send.isDisabled());
    assert.equal(await quiz.locator('.feedback').count(),0);
    await radios.first().check(); await send.click();
    const feedback=quiz.locator('.feedback'), cards=feedback.locator('.lesson');
    await feedback.getByText('這次答錯了').waitFor();
    assert.equal(await cards.count(),3);
    const notes=await page.evaluate(id=>readingEvidence[id],q.id);
    for(const [n,i] of [...wrong.slice(0,2),q.right].entries()){
      await cards.nth(n).getByText(notes[i][0],{exact:true}).waitFor();
      await cards.nth(n).getByText(notes[i][1]||q.why,{exact:true}).waitFor();
    }
    await reload(); await start.click();
    await feedback.getByText('這次答錯了').waitFor();
    await quiz.getByRole('button',{name:'下次再比'}).click(); await quiz.waitFor({state:'hidden'});
    assert.deepEqual(await inherited(),before);
    await page.evaluate(()=>blankReviews.setReason(blankReviews.key('D','R','seenBlank'),byId.get('md11'),'unsure'));
    await reload(); await start.click();
    await quiz.getByText(q.prompt,{exact:true}).waitFor();
    await checks.nth(wrong[0]).check(); await checks.nth(q.right).check();
    await radios.nth(1).check(); await send.click();
    await feedback.getByText('這次答對了').waitFor();
    assert.equal(await cards.count(),2);
    await quiz.getByRole('button',{name:'下次再比'}).click(); await quiz.waitFor({state:'hidden'});
    await region.getByText(/下次再比 1 題/).waitFor();
    await start.click(); await checks.nth(wrong[0]).check(); await checks.nth(wrong[1]).check();
    await radios.first().check(); await send.click();
    await quiz.getByRole('button',{name:'已能分辨'}).click(); await quiz.waitFor({state:'hidden'});
    await reload();
    await region.getByText(/已能分辨 1 題/).waitFor();
    await region.getByText(/答對 0 題 · 答錯 1 題/).waitFor();
    await start.click();
    const prompt=await page.evaluate(()=>byId.get('md11').prompt);
    await quiz.getByText(prompt,{exact:true}).waitFor();
  } finally {await browser.close()}
});
