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
    assert.match(await review.innerText(),/閱讀答對 3 → 4 題/);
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
    await page.getByText('聽力答對 4 → 0 題').waitFor();
    await page.getByText('B 卷（主動交卷） → G 卷（時間到，自動交卷）').waitFor();
  } finally { await browser.close(); }
});
