const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

async function submit(page) {
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button',{name:'交卷',exact:true}).click();
  await page.locator('#mock-result-title').waitFor();
}

test('time marks on distinct first papers suggest one fewer total blank on the next new paper', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#mock');
    await page.evaluate(()=>{
      function paper(id,form,blanks,unopened=[]) {
        const questions=mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase()));
        return {id,form,started:1,finished:2,expired:false,
          choices:questions.map((q,i)=>blanks.includes(i)?null:q.right),
          opened:questions.map((_,i)=>i).filter(i=>!unopened.includes(i))};
      }
      function mark(exam,id,kind,reason='time'){
        const q=byId.get(id), key=blankReviews.key(exam,q.mode,kind);
        localStorage.setItem(key,JSON.stringify({started:true,index:1,responses:[{id,choice:q.right,correct:true}],reasons:{[id]:reason}}));
      }
      const short={id:'short',kind:'short',started:1,finished:2,choices:[null],
        focusChecks:[{type:shortQuestions[0].focusType,questionId:shortQuestions[0].id,drillId:'check'}]};
      const results=[short,paper('repeat','C',[0]),paper('latest','D',[0,4],[4]),
        paper('C','C',[0,6]),paper('B','B',[0,1,6],[1]),paper('outside','A',[0])];
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
      mark('outside','ma01','seenBlank');
      mark('repeat','mc01','seenBlank');
      mark('B','mb01','seenBlank');
      mark('B','mb02','unopened');
      mark('B','mb07','seenBlank');
      mark('C','mc07','seenBlank');
      mark('C','mc01','seenBlank','unclear');
    });
    await page.reload();
    const panel=page.locator('#blank-outcomes');
    await panel.locator(':scope > summary').click();
    assert.equal(await panel.locator('[data-mock="adopt-time-goal"]').count(),0);
    const unclear=panel.locator('#outcomes-L-unclear');
    await unclear.locator('summary').click();
    await unclear.getByRole('radio',{name:'時間用完'}).click();
    const adopt=panel.getByRole('button',{name:'採用聽力留白目標'});
    await adopt.waitFor();
    assert.equal(await panel.getByRole('button',{name:'採用閱讀留白目標'}).count(),0);
    await panel.getByText(/有 2 卷的聽力標過「時間用完」。以 D 卷為基準，下一卷聽力留白從 2 題降至 1 題以內/).waitFor();
    await adopt.press('Enter');
    await panel.getByText('已採用下一卷的節奏目標').waitFor();
    assert.equal(await panel.locator('[data-mock="adopt-time-goal"]').count(),0);
    await page.reload();
    await page.locator('[data-mock="start-D"]').click();
    await submit(page);
    assert.equal(await page.getByRole('heading',{name:'節奏目標驗收'}).count(),0);
    await page.locator('[data-mock="list"]').click();
    await page.locator('[data-mock="start-E"]').click();
    await page.getByText('本卷節奏目標').waitFor();
    const answers=await page.evaluate(()=>mockQuestions.filter(q=>q.id.startsWith('me')).map(q=>q.right));
    for(let i=0;i<5;i++){
      const card=page.locator('#mock-paper[data-index="'+i+'"]');
      await card.getByRole('radio').nth(answers[i]).check();
      if(i<4)await card.getByRole('button',{name:'下一題'}).click();
    }
    await submit(page);
    await page.getByText('已達成目標',{exact:true}).waitFor();
    await page.getByText('聽力留白 2 → 1 題',{exact:true}).waitFor();
    await page.getByText('聽力答對 4 → 5 題（多 1 題）',{exact:true}).waitFor();
  } finally { await browser.close(); }
});

test('both subjects can qualify, a pending goal wins, and a missed target uses the latest first score', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page=await browser.newPage();
    await page.goto(url+'#mock');
    await page.evaluate(()=>{
      const results=['C','B','A'].map(form=>{
        const questions=mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase()));
        const exam={id:form,form,started:1,finished:2,expired:false,
          choices:questions.map((q,i)=>[0,6].includes(i)?null:q.right)};
        if(form==='C')return exam; // Totals are available even on papers saved before visit tracking.
        exam.opened=questions.map((_,i)=>i);
        for(const q of [questions[0],questions[6]]){
          localStorage.setItem(blankReviews.key(form,q.mode,'seenBlank'),JSON.stringify({index:1,started:true,
            responses:[{id:q.id,choice:q.right,correct:true}],reasons:{[q.id]:'time'}}));
        }
        return exam;
      });
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
    });
    await page.reload();
    const panel=page.locator('#blank-outcomes');
    await panel.locator(':scope > summary').click();
    await panel.getByRole('button',{name:'採用聽力留白目標'}).waitFor();
    const reading=panel.getByRole('button',{name:'採用閱讀留白目標'});
    // The still-visible offer must not replace a goal already saved by another tab.
    const existing={sourceId:'B',form:'B',expired:false,mode:'L',metric:'seenBlank',before:1,right:5};
    await page.evaluate(goal=>{
      const key='peakline-timed-mock-v1', record=JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key,JSON.stringify({...record,pacingGoal:goal}));
    },existing);
    await reading.click();
    await panel.getByText(/聽力看過未答從 1 題降至 0 題/).waitFor();
    assert.equal(await panel.locator('[data-mock="adopt-time-goal"]').count(),0);
    await page.evaluate(()=>{
      const key='peakline-timed-mock-v1', record=JSON.parse(localStorage.getItem(key));
      delete record.pacingGoal;
      localStorage.setItem(key,JSON.stringify(record));
    });
    await page.reload();
    await panel.locator(':scope > summary').click();
    await reading.click();
    await panel.getByText(/閱讀留白從 1 題降至 0 題/).waitFor();
    await page.locator('[data-mock="start-D"]').click();
    await submit(page);
    await page.getByText('未達目標',{exact:true}).waitFor();
    await page.getByText('閱讀留白 1 → 6 題',{exact:true}).waitFor();
    await page.getByText('閱讀答對 5 → 0 題（少 5 題）',{exact:true}).waitFor();
  } finally { await browser.close(); }
});

test('one adopted goal survives reload, retakes and short checks, then compares the next new timed paper', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#mock');
    await page.evaluate(()=>{
      // B remains unused but does not cover the pending schedule-change skill.
      const results=Array.from('ACDEFGHIJKLMNOPQRSTUVWXYZ',form=>({
        id:form,form,started:1,finished:480001,expired:true,
        choices:mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase())).map((q,i)=>i<9?q.right:null),
        opened:Array.from({length:10},(_,i)=>i)
      }));
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
      state.history.push({type:'focus-time',day:day(-1),stage:0,drillId:'drill',responses:[]});
      save();
    });
    await page.reload();
    const click = action => page.locator('[data-mock="'+action+'"]').click();
    await click('result-A');
    assert.match(await page.locator('main').innerText(),/閱讀未開啟從 2 題降至 1 題以內/);
    const adopt = page.getByRole('button',{name:'採用這個節奏目標'});
    await adopt.press('Enter');
    await page.getByText('已採用下一卷的節奏目標').waitFor();
    await page.reload();
    await page.getByText('下一份新卷的節奏目標').waitFor();
    await click('result-C');
    assert.equal(await adopt.count(),0);
    await click('list');
    await click('start-A');
    await page.locator('#mock-paper').waitFor();
    assert.equal(await page.getByText('本卷節奏目標').count(),0);
    await submit(page);
    assert.equal(await page.getByRole('heading',{name:'節奏目標驗收'}).count(),0);
    await click('list');
    await click('start-short');
    await submit(page);
    assert.equal(await page.getByRole('heading',{name:'節奏目標驗收'}).count(),0);
    await click('list');
    await page.getByText('下一份新卷的節奏目標').waitFor();
    await click('start-B');
    await page.getByText('本卷節奏目標').waitFor();
    await page.reload();
    await page.getByText('本卷節奏目標').waitFor();
    for (let i=0;i<=10;i++) {
      const card = page.locator('#mock-paper[data-index="'+i+'"]');
      if (i>=6 && i<=9) {
        const right=await page.evaluate(i=>mockQuestions.filter(q=>q.id.startsWith('mb'))[i].right,i);
        await card.getByRole('radio').nth(right).check();
      }
      if(i<10) await card.getByRole('button',{name:'下一題'}).click();
    }
    await submit(page);
    const review=page.locator('section').filter({has:page.getByRole('heading',{name:'節奏目標驗收'})});
    assert.match(await review.innerText(),/已達成目標/);
    assert.match(await review.innerText(),/A 卷（時間到，自動交卷） → B 卷（主動交卷）/);
    assert.match(await review.innerText(),/閱讀未開啟 2 → 1 題/);
    assert.match(await review.innerText(),/看過未答持平。閱讀已作答 3 → 4 題（多 1 題）/);
    assert.match(await review.innerText(),/閱讀答對 3 → 4 題（多 1 題）/);
    await page.reload();
    await page.getByRole('button',{name:'查看檢討'}).first().click();
    assert.match(await review.innerText(),/閱讀答對 3 → 4 題/);
    assert.equal(await adopt.count(),0);
  } finally { await browser.close(); }
});

test('seen but blank fallback, missing data, and a missed goal on a verification paper at timeout', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    await page.clock.install();
    await page.goto(url+'#mock');
    await page.evaluate(()=>{
      const opened=Array.from({length:12},(_,i)=>i);
      const results=['A','B','C'].map(form=>({
        id:form,form,started:1,finished:2,expired:false,
        choices:mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase())).map((q,i)=>form==='B' && i<2?null:q.right)
      }));
      results[1].opened=opened; results[2].opened=opened;
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
      state.history.push({type:'focus-time',day:day(-1),stage:0,drillId:'drill',responses:[]});save();
    });
    await page.reload();
    for (const form of ['A','C']) {
      await page.locator('[data-mock="result-'+form+'"]').click();
      assert.equal(await page.getByRole('button',{name:'採用這個節奏目標'}).count(),0);
      await page.locator('[data-mock="list"]').click();
    }
    await page.locator('[data-mock="result-B"]').click();
    await page.getByRole('button',{name:'採用這個節奏目標'}).click();
    await page.getByText('已採用下一卷的節奏目標').waitFor();
    await page.locator('nav a[href="#home"]').click();
    await page.getByText(/聽力看過未答從 2 題降至 1 題以內/).waitFor();
    await page.getByRole('button',{name:'開始 G 卷 · 驗證 1 項技巧'}).click();
    for(let i=0;i<2;i++) await page.locator('#mock-paper[data-index="'+i+'"] [data-mock="next"]').click();
    await page.locator('#mock-paper[data-index="2"]').waitFor();
    await page.clock.fastForward('08:01');
    await page.getByRole('heading',{name:'節奏目標驗收'}).waitFor();
    await page.getByText('未達目標',{exact:true}).waitFor();
    await page.getByText('聽力看過未答 2 → 3 題').waitFor();
    await page.getByText('未開啟多 3 題。聽力已作答 4 → 0 題（少 4 題）').waitFor();
    await page.getByText('聽力答對 4 → 0 題（少 4 題）').waitFor();
    await page.getByText('B 卷（主動交卷） → G 卷（時間到，自動交卷）').waitFor();
  } finally { await browser.close(); }
});

test('historical goals distinguish fewer blanks from fewer answers in the target section', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#mock');
    await page.evaluate(()=>{
      const attempt = (id, form, opened, answered, right) => ({
        id, form, started:1, finished:2, expired:false,
        opened:Array.from({length:6+opened},(_,i)=>i),
        choices:mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase())).map((q,i)=>
          i<6+right ? q.right : i<6+answered ? (q.right+1)%q.choices.length : null)
      });
      const source = attempt('source','A',6,4,3);
      const goal = {sourceId:source.id,form:'A',expired:false,mode:'R',metric:'seenBlank',before:2,right:3};
      const tradeoff = {...attempt('tradeoff','B',4,3,2),pacingGoal:goal,expired:true};
      const retake = attempt('retake','A',5,4,3);
      const even = {...attempt('even','C',6,4,3),
        pacingGoal:{...goal,sourceId:retake.id,metric:'unopened',before:1}};
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[even,retake,tradeoff,source]}));
    });
    await page.reload();
    const review=page.locator('section').filter({has:page.getByRole('heading',{name:'節奏目標驗收'})});
    await page.locator('[data-mock="result-tradeoff"]').click();
    assert.match(await review.innerText(),/已達成目標/);
    assert.match(await review.innerText(),/閱讀看過未答 2 → 1 題/);
    assert.match(await review.innerText(),/未開啟多 2 題。閱讀已作答 4 → 3 題（少 1 題）/);
    assert.match(await review.innerText(),/閱讀答對 3 → 2 題（少 1 題）/);
    assert.match(await review.innerText(),/A 卷（主動交卷） → B 卷（時間到，自動交卷）/);
    await page.locator('[data-mock="list"]').click();
    await page.locator('[data-mock="result-even"]').click();
    assert.match(await review.innerText(),/看過未答多 1 題。閱讀已作答 4 → 4 題（持平）/);
    assert.match(await review.innerText(),/閱讀答對 3 → 3 題（持平）/);
  } finally { await browser.close(); }
});
