const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

test('trend keeps the last three first submissions and reopens their original answers', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#mock');
    const table = page.getByRole('table',{name:'最近 3 份新卷的聽讀趨勢'});
    async function submit(form, answers, legacy=false) {
      await page.evaluate(({form, answers, legacy}) => {
        const key = 'peakline-timed-mock-v1';
        const record = JSON.parse(localStorage.getItem(key)) || {active:null,results:[]};
        const n = record.results.length+1;
        const exam = {id:'submission-'+n, form, started:n*10000, finished:n*10000+1000};
        if (form === 'short') {
          const q=shortQuestions[0];
          Object.assign(exam,{kind:'short',focusChecks:[{type:q.focusType,questionId:q.id,drillId:'short'}],choices:[q.right]});
        } else {
          exam.choices = mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase())).map((q,i)=>
            answers[i]==='+' ? q.right : answers[i]==='-' ? (q.right+1)%q.choices.length : null);
          if (!legacy) exam.opened = exam.choices.flatMap((choice,i)=>choice===null ? [] : [i]);
        }
        record.results.unshift(exam);
        localStorage.setItem(key,JSON.stringify(record));
      },{form,answers,legacy});
      await page.reload();
    }
    const trendRows = () => table.locator('tbody tr').evaluateAll(rows =>
      rows.map(row=>Array.from(row.cells,cell=>cell.textContent)));
    const allRight='++++++++++++', allWrong='------------', allBlank='............';
    await submit('short');
    await page.getByText('完成第一份限時模測後，即可查看聽力與閱讀的題數。').waitFor();
    assert.equal(await table.count(),0);
    await submit('A',allRight);
    await submit('A',allBlank);
    assert.deepEqual(await trendRows(),[['回看 A 卷','6','0','0','6','0','0']]);
    await submit('B','++--..+++-+-',true);
    await submit('short');
    assert.equal((await trendRows()).length,2);
    await submit('C',allBlank);
    await submit('D','+--...++++-.');
    await submit('B',allRight);
    await submit('A',allWrong);
    const expected=[
      ['回看 D 卷','1','2','3','4','1','1'],
      ['回看 C 卷','0','0','6','0','0','6'],
      ['回看 B 卷','2','2','2','4','2','0']
    ];
    assert.deepEqual(await trendRows(),expected);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    for (const [form,score] of [['B',6],['C',0],['D',5]]) {
      await table.getByRole('button',{name:'回看 '+form+' 卷'}).click();
      await page.getByRole('heading',{name:'聽讀短模測 '+form+' 卷'}).waitFor();
      assert.match(await page.locator('main .result-number').innerText(),new RegExp('^'+score+'\\s*/ 12'));
      if (form==='B') await page.getByText('無作答節奏紀錄',{exact:true}).waitFor();
      if (form==='D') {
        await page.locator('[data-mock="redo-R-unopened"]').click();
        const quiz=page.getByRole('dialog');
        await quiz.locator('.choice').first().click();
        await quiz.locator('[data-act="next"]').click();
        await quiz.getByRole('button',{name:'回到作答節奏回顧'}).click();
      }
      await page.getByRole('button',{name:'返回模測清單'}).click();
      assert.deepEqual(await trendRows(),expected);
    }
  } finally { await browser.close(); }
});
