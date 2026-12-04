const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

test('blank follow-up counts original questions once and opens the matching group or retry explanation', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#mock');
    const paper = await page.evaluate(() => {
      const bank = form => mockQuestions.filter(q => q.id.startsWith('m'+form.toLowerCase()));
      const exam = (form,id,blanks,unopened=[]) => ({
        id,form,started:1,finished:2,choices:bank(form).map((q,i)=>blanks.includes(i)?null:q.right),
        opened:bank(form).map((_,i)=>i).filter(i=>!unopened.includes(i))
      });
      const old = exam('B','old',[0,6]); delete old.opened;
      const short = {id:'short',kind:'short',started:1,finished:2,choices:[null],
        focusChecks:[{type:shortQuestions[0].focusType,questionId:shortQuestions[0].id,drillId:'check'}]};
      const results = [short,exam('O','retake',[1]),old,exam('O','original',[0,1,4,11],[4,11]),
        exam('A','other',[0,7,11],[11]),exam('C','outside',[0,1,6])];
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
      function answer(id,correct) {
        const q=byId.get(id);
        return {id,correct,choice:correct?q.right:(q.right+1)%q.choices.length};
      }
      function saveGroup(id, mode, kind, index, responses) {
        localStorage.setItem(blankReviews.key(id,mode,kind),JSON.stringify({started:true,index,responses}));
      }
      saveGroup('original','L','seenBlank',0,[answer('mo01',true)]);
      saveGroup('original','R','unopened',1,[answer('mo12',false)]);
      saveGroup('other','L','seenBlank',1,[answer('ma01',false),answer('ma01',true),answer('ma02',true)]);
      saveGroup('other','R','seenBlank',1,[answer('ma08',true)]);
      saveGroup('retake','L','seenBlank',1,[answer('mo02',true)]);
      return bank('O');
    });
    await page.reload();
    const panel=page.locator('#blank-outcomes');
    const summary=panel.locator(':scope > summary');
    assert.equal(await panel.getAttribute('open'),null);
    await summary.focus();
    await page.keyboard.press('Enter');
    await panel.getByText('B 卷 · 無複習紀錄',{exact:true}).waitFor();
    const section = name => panel.locator('section').filter({has:page.getByRole('heading',{name,exact:true})});
    const listening=section('聽力'), reading=section('閱讀');
    const checkCounts = async (region,values) => {
      for(const [index,label] of ['重做答對','重做答錯','尚未重做'].entries()) {
        await region.getByText(label+' '+values[index]+' 題',{exact:true}).waitFor();
      }
    };
    await checkCounts(listening,[1,1,2]);
    await checkCounts(reading,[1,1,1]);
    await listening.getByText('未標記 4 題',{exact:true}).waitFor();
    await reading.getByText('未標記 3 題',{exact:true}).waitFor();
    const before=await page.evaluate(()=>({...localStorage}));
    await listening.getByText('重做答對 1 題',{exact:true}).click();
    await listening.locator('#outcomes-L-right').getByText(paper[0].why,{exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(()=>({...localStorage})),before);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await listening.getByText('尚未重做 2 題',{exact:true}).click();
    await listening.locator('#outcomes-L-pending').getByRole('button',{name:'接續複習：O 卷 · 聽力 · 看過未答'}).click();
    const quiz=page.getByRole('dialog');
    await quiz.getByText(paper[0].why,{exact:true}).waitFor();
    await quiz.getByRole('radio',{name:'沒聽清楚'}).check();
    assert.equal(await quiz.getByRole('radio',{name:'沒讀懂題意'}).count(),0);
    await quiz.locator('[data-act="next"]').click();
    await quiz.locator('.quiz-tag').filter({hasText:'2 / 2'}).waitFor();
    assert.equal(await quiz.getByRole('radio').count(),0);
    const wrong=(paper[1].right+1)%paper[1].choices.length;
    await quiz.locator('.choice').nth(wrong).click();
    await quiz.getByText(paper[1].why,{exact:true}).waitFor();
    await page.keyboard.press('Escape');
    await checkCounts(listening,[1,2,1]);
    await listening.getByText('未標記 3 題',{exact:true}).waitFor();
    await listening.getByText('沒聽清楚 1 題',{exact:true}).click();
    const unclear=listening.locator('#outcomes-L-unclear');
    await unclear.getByText(paper[0].why,{exact:true}).waitFor();
    assert.equal(await unclear.locator('audio').getAttribute('src'),'audio/mo01.mp3');
    await unclear.getByRole('radio',{name:'時間用完'}).click();
    await listening.getByText('沒聽清楚 0 題',{exact:true}).waitFor();
    await listening.getByText('時間用完 1 題',{exact:true}).waitFor();
    assert(await listening.locator('#outcomes-L-time').getByRole('radio',{name:'時間用完'}).isChecked());
    await listening.getByText('未標記 3 題',{exact:true}).waitFor();
    const readingWrong=reading.locator('#outcomes-R-wrong');
    await reading.getByText('重做答錯 1 題',{exact:true}).click();
    await readingWrong.getByRole('radio',{name:'讀懂但選不出'}).click();
    await reading.getByText('讀懂但選不出 1 題',{exact:true}).click();
    await reading.locator('#outcomes-R-unsure').getByRole('radio',{name:'未標記'}).click();
    await reading.getByText('未標記 3 題',{exact:true}).waitFor();
    await reading.getByText('讀懂但選不出 0 題',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('peakline-timed-mock-v1')),before['peakline-timed-mock-v1']);
    await listening.getByRole('button',{name:/尚未重做 1 題.*開始複習/}).click();
    assert.equal(await quiz.locator('audio').getAttribute('src'),'audio/mo05.mp3');
    await page.keyboard.press('Escape');
    await listening.getByText('重做答錯 2 題',{exact:true}).click();
    const original = listening.locator('#outcomes-L-wrong .outcome-group').filter({hasText:'O 卷 · 看過未答'});
    await original.getByText(paper[1].why,{exact:true}).waitFor();
    await original.getByText('你的答案：'+paper[1].choices[wrong],{exact:true}).waitFor();
    assert.equal(await original.locator('audio').getAttribute('src'),'audio/mo02.mp3');
    await original.getByRole('button',{name:/接續複習/}).click();
    await quiz.getByRole('button',{name:'查看練習結果'}).click();
    await quiz.getByRole('button',{name:'回到留白題後續'}).click();
    await original.getByRole('button',{name:/查看原題組結果/}).click();
    await quiz.getByText('回看解析與留白原因',{exact:true}).click();
    const completed=quiz.locator('.lesson').filter({hasText:paper[1].why});
    assert(await completed.getByRole('radio',{name:'未標記'}).isChecked());
    await completed.getByRole('radio',{name:'聽懂但選不出'}).check();
    await quiz.getByRole('button',{name:'加練間接回應（3 題）'}).click();
    assert.deepEqual(await page.evaluate(()=>state.drafts['focus-reply'].blankSources),
      ['peakline-blank-review-v1:original:L:seenBlank']);
    await page.reload();
    await summary.click();
    await checkCounts(listening,[1,2,1]);
    await checkCounts(reading,[1,1,1]);
    await listening.getByText('時間用完 1 題',{exact:true}).click();
    assert(await listening.locator('#outcomes-L-time').getByRole('radio',{name:'時間用完'}).isChecked());
    await listening.getByText('聽懂但選不出 1 題',{exact:true}).click();
    await listening.locator('#outcomes-L-unsure').getByText(paper[1].why,{exact:true}).waitFor();
    await listening.getByText('未標記 2 題',{exact:true}).waitFor();
    await page.evaluate(()=>{
      const key='peakline-timed-mock-v1';
      const record=JSON.parse(localStorage.getItem(key));
      record.results=record.results.filter(r=>r.id==='old');
      localStorage.setItem(key,JSON.stringify(record));
    });
    await page.reload();
    await summary.click();
    await panel.getByText('B 卷 · 無複習紀錄',{exact:true}).waitFor();
    assert.equal(await panel.getByText(/尚未重做/).count(),0);
    assert.equal(await panel.getByText(/未標記/).count(),0);
  } finally { await browser.close(); }
});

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
