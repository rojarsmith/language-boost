const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

test('intensive listening replays original audio, resumes deferred items and keeps scoring and retry records intact', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#mock');
    const paper = await page.evaluate(() => {
      function submit(form,id) {
        const questions=mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase()));
        const exam={id,form,started:1,finished:2,opened:[0,6],choices:questions.map((q,i)=>[0,6].includes(i)?null:q.right)};
        for (const i of [0,6]) {
          const q=questions[i], reason=id==='D' && i===0?'time':'unclear';
          const progress={index:1,started:true,responses:[{id:q.id,choice:q.right,correct:true}],reasons:{[q.id]:reason}};
          localStorage.setItem(blankReviews.key(id,q.mode,'seenBlank'),JSON.stringify(progress));
        }
        return exam;
      }
      const short={id:'short',kind:'short',started:1,finished:2,choices:[null],
        focusChecks:[{type:shortQuestions[0].focusType,questionId:shortQuestions[0].id,drillId:'check'}]};
      const results=[short,submit('A','repeat'),submit('D','D'),submit('C','C'),submit('B','B'),submit('A','A')];
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
      return byId.get('mc01');
    });
    const panel=page.locator('#blank-outcomes'), summary=panel.locator(':scope > summary');
    const quiz=page.getByRole('dialog'), audio=quiz.locator('audio');
    const start=panel.getByRole('button',{name:/^(開始|接續)精聽$/});
    const originalRecords=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(
      ([key])=>key==='peakline-timed-mock-v1'||key.startsWith(blankReviews.prefix))));
    await page.reload();
    await summary.click();
    await panel.getByText('下次再聽 0 題 · 尚未精聽 2 題 · 已聽懂 0 題').waitFor();
    await start.press('Enter');
    assert.equal(await audio.getAttribute('src'),'audio/mc01.mp3');
    assert.equal(await quiz.getByText(paper.why,{exact:true}).isVisible(),false);
    await audio.evaluate(async a=>{ await a.play(); a.pause(); a.currentTime=a.duration/2; });
    await quiz.getByRole('button',{name:'重播原音'}).click();
    assert(await audio.evaluate(a=>!a.paused && a.currentTime<a.duration/2));
    await quiz.locator('summary').press('Enter');
    await quiz.getByText(paper.material.replaceAll('||','\n'),{exact:true}).waitFor();
    await quiz.getByText(paper.why,{exact:true}).waitFor();
    const before=await originalRecords();
    await quiz.getByRole('button',{name:'下次再聽'}).click();
    await panel.getByText('下次再聽 1 題 · 尚未精聽 1 題 · 已聽懂 0 題').waitFor();
    assert.deepEqual(await originalRecords(),before);
    // A newer eligible question appears while C is deferred.
    await page.evaluate(()=>blankReviews.setReason(blankReviews.key('D','L','seenBlank'),byId.get('md01'),'unclear'));
    await page.reload();
    await summary.click();
    const updated=await originalRecords();
    await start.click();
    assert.equal(await audio.getAttribute('src'),'audio/mc01.mp3');
    assert.equal(await quiz.locator('details').getAttribute('open'),null);
    await page.keyboard.press('Escape');
    await panel.getByText('下次再聽 1 題 · 尚未精聽 2 題 · 已聽懂 0 題').waitFor();
    await start.click();
    await quiz.getByRole('button',{name:'已聽懂'}).click();
    for(const id of ['md01','mb01']) {
      await start.click();
      assert.equal(await audio.getAttribute('src'),'audio/'+id+'.mp3');
      await quiz.getByRole('button',{name:'已聽懂'}).click();
    }
    await page.reload();
    await summary.click();
    await panel.getByText('下次再聽 0 題 · 尚未精聽 0 題 · 已聽懂 3 題').waitFor();
    assert.equal(await start.count(),0);
    assert.deepEqual(await originalRecords(),updated);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  } finally { await browser.close(); }
});
