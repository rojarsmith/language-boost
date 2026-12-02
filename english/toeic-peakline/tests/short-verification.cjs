const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

test('short verification reserves unseen questions, resumes, records outcomes and preserves exhausted skills', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#home');
    const bank = await page.evaluate(()=>shortQuestions);
    assert.equal(new Set(bank.map(q=>q.id)).size,12);
    for (const type of ['time','reply','word','docs']) {
      assert.equal(bank.filter(q=>q.focusType==='focus-'+type).length,3);
    }
    assert(await page.evaluate(()=>shortQuestions.every(q=>q.choices[q.right] && q.why &&
      ![...questions,...mockQuestions,...focusQuestions].some(other=>other.id===q.id ||
        (q.material ? q.material===other.material : q.prompt===other.prompt)))));
    for (const q of bank.filter(q=>q.mode==='L')) {
      assert(await page.evaluate(async id=>{
        const audio=new Audio('audio/'+id+'.mp3');
        await audio.play(); audio.pause();
        return audio.duration>1;
      },q.id),q.id);
    }
    await page.evaluate(()=>{
      for(const type of Object.keys(focusSkills)) {
        state.history.push({type,stage:0,day:day(-1),drillId:type,responses:[]});
      }
      save();
      const results=Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',form=>({
        id:'full-'+form,form,started:1,finished:2,
        choices:mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase())).map(q=>q.mode==='L'?null:q.right)
      }));
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
    });
    await page.reload();
    const plan = () => page.evaluate(()=>({counts:dailyCounts(),latest:timedMock.feedback().latest}));
    const originalPlan = await plan();
    assert.deepEqual(originalPlan.counts,{L:4,R:2});
    const read = () => page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')));
    const used = new Set();
    async function start(size) {
      await page.getByRole('button',{name:'開始短版驗證 · '+size+' 題'}).click();
      await page.locator('#mock-paper').waitFor();
      const {active}=await read();
      assert.equal(active.kind,'short');
      assert.equal(active.focusChecks.length,size);
      assert.equal(new Set(active.focusChecks.map(c=>c.type)).size,size);
      for (const check of active.focusChecks) {
        assert(!used.has(check.questionId)); used.add(check.questionId);
        assert.equal(bank.find(q=>q.id===check.questionId).focusType,check.type);
      }
      return active;
    }
    async function submit() {
      page.once('dialog',d=>d.accept());
      await page.getByRole('button',{name:'交卷',exact:true}).click();
      await page.getByRole('heading',{name:'短版驗證結果'}).waitFor();
    }
    async function home() {
      await page.getByRole('link',{name:'查看今日訓練'}).click();
      await page.getByRole('heading',{name:'今日訓練'}).waitFor();
      assert.deepEqual(await plan(),originalPlan);
    }
    const recheck=name=>page.getByRole('button',{name:'下次再驗證'+name}).click();
    await start(4);
    await submit(); await home();
    await recheck('時間變更'); await recheck('詞性判斷');
    await start(2);
    await submit(); await home();
    await recheck('時間變更');
    await start(1);
    await submit(); await home();
    await recheck('時間變更');
    await page.getByText('專用題已用完。已保留待驗證技巧：時間變更。').waitFor();
    assert.equal(await page.locator('[data-mock="start-short"]').count(),0);
    await recheck('詞性判斷'); await recheck('間接回應'); await recheck('跨文件核對');
    await page.getByText('專用題已用完，保留待驗證：時間變更。').waitFor();
    const exam=await start(3);
    for (const [i,check] of exam.focusChecks.entries()) {
      const card=page.locator('#mock-paper[data-index="'+i+'"]');
      const q=bank.find(q=>q.id===check.questionId);
      if (check.type!=='focus-docs') {
        const choice=check.type==='focus-reply'?q.right:(q.right+1)%q.choices.length;
        await card.getByRole('radio').nth(choice).check();
        if(i===0){
          await page.locator('nav a[href="#home"]').click();
          await page.reload();
          await page.getByRole('link',{name:'繼續作答 短版驗證'}).click();
          await card.waitFor();
          assert.equal((await read()).active.id,exam.id);
          assert(await card.getByRole('radio').nth(choice).isChecked());
        }
      }
      if (i+1<exam.choices.length) await card.getByRole('button',{name:'下一題'}).click();
    }
    await submit();
    const history=page.getByRole('list',{name:'詞性判斷驗證紀錄'});
    assert.deepEqual(await history.getByRole('listitem').allTextContents(),[
      '短版驗證 · 答錯（補驗）','短版驗證 · 未作答（補驗）','短版驗證 · 未作答'
    ]);
    await home();
    assert.equal(await page.getByRole('button',{name:'下次再驗證間接回應'}).count(),0);
    await page.getByText('間接回應 · 短版驗證 · 答對').waitFor();
    await page.getByRole('button',{name:'再加練詞性判斷'}).click();
    await page.locator('#quiz[open]').waitFor();
    await page.getByRole('button',{name:'關閉',exact:true}).click();
    await recheck('跨文件核對');
    await page.reload();
    await page.getByRole('button',{name:'開始短版驗證 · 1 題'}).waitFor();
    assert.deepEqual(await page.evaluate(()=>timedMock.focusTracking().filter(c=>!c.exam).map(c=>c.type)),['focus-time','focus-docs']);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  } finally { await browser.close(); }
});
