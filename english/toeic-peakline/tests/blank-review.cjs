const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;

test('retry misses recommend one skill, rotate into a three-question drill, then verify directly', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    await page.goto(url+'#mock');
    const {original, seen, ranking} = await page.evaluate(() => {
      const paper = mockQuestions.filter(q=>q.id.startsWith('mo'));
      const exam = {form:'O',id:'retry',started:Date.now()-1000,finished:Date.now(),opened:paper.map((_,i)=>i),
        choices:paper.map((q,i)=>[1,4,7,11].includes(i)?null:q.right)};
      const original = JSON.stringify({active:null,results:[exam]});
      localStorage.setItem('peakline-timed-mock-v1',original);
      const seen = focusQuestions.filter(q=>q.skill==='間接回應').slice(0,3).map(q=>q.id);
      state.history.push({type:'review',day:day(),stage:0,responses:seen.map(id=>({id,choice:0,correct:false}))});
      save();
      // Current papers have at most one tagged item per skill. Exercise a higher count and
      // missing responses independently of how many items a particular paper contains.
      const ids = ['mo02','mo05','mp03','mo08','mo12'];
      const ranking = blankReviewWeakness(ids,[{id:'mo08',choice:null,correct:false},
        ...ids.slice(0,3).map(id=>({id,choice:0,correct:false}))]);
      return {original,seen,ranking};
    });
    assert.deepEqual(ranking,{type:'focus-time',wrong:2});
    await page.reload();
    await page.locator('[data-mock="result-retry"]').click();
    const quiz = page.getByRole('dialog');
    await page.locator('[data-mock="redo-L-seenBlank"]').click();
    for (const id of ['mo02','mo05']) {
      const wrong = await page.evaluate(id=>(byId.get(id).right+1)%byId.get(id).choices.length,id);
      await quiz.locator('.choice').nth(wrong).click();
      await quiz.locator('[data-act="next"]').click();
      await quiz.locator('.feedback').waitFor({state:'hidden'});
    }
    await quiz.getByText('間接回應 · 重做答錯 1 題',{exact:true}).waitFor();
    assert.equal(await quiz.locator('[data-act^="start-focus-"]').count(),1);
    await quiz.getByRole('button',{name:'加練間接回應（3 題）'}).click();
    const ids = await page.evaluate(()=>state.drafts['focus-reply'].ids);
    assert.equal(new Set(ids).size,3);
    assert(ids.every(id=>!seen.includes(id)));
    for (const [i,id] of ids.entries()) {
      const right = await page.evaluate(id=>byId.get(id).right,id);
      const choice = i===0 ? (right+1) % await quiz.locator('.choice').count() : right;
      await quiz.locator('.choice').nth(choice).click();
      await quiz.locator('[data-act="next"]').click();
    }
    await quiz.getByRole('heading',{name:'加練完成'}).waitFor();
    await quiz.getByRole('button',{name:'回到模測檢討'}).click();
    await page.locator('[data-mock="redo-L-seenBlank"]').click();
    await quiz.getByText('加練答對 2／3 題',{exact:true}).waitFor();
    await quiz.getByText('待驗證',{exact:true}).waitFor();
    assert.equal(await quiz.locator('[data-act^="start-focus-"]').count(),0);
    assert.equal(await page.evaluate(()=>localStorage.getItem('peakline-timed-mock-v1')),original);
    await quiz.getByRole('button',{name:/前往驗證/}).click();
    await page.locator('#mock-paper').waitFor();
    assert(await page.evaluate(()=>{
      const record=JSON.parse(localStorage.getItem('peakline-timed-mock-v1'));
      return paperTestsSkill(record.active.form,'focus-reply') && record.active.focusChecks.length===1 &&
        record.active.focusChecks[0].type==='focus-reply' && state.history.filter(h=>h.drillId).length===1;
    }));
    async function submitAndReopen() {
      page.once('dialog',d=>d.accept());
      await page.locator('[data-mock="finish"]').click();
      await page.locator('[data-mock="list"]').click();
      await page.locator('[data-mock="result-retry"]').click();
      await page.locator('[data-mock="redo-L-seenBlank"]').click();
      await quiz.getByRole('heading',{name:'加練與新題驗證'}).waitFor();
    }
    await submitAndReopen();
    await quiz.getByText('A 卷 · 答對 0 題 · 答錯 0 題 · 未作答 1 題',{exact:true}).waitFor();
    // A newer pending drill of the same skill must never replace the linked drill.
    const firstDrill=await page.evaluate(()=>{
      const id=state.history.at(-1).drillId;
      state.history.push({type:'focus-reply',drillId:'unrelated',day:day(),stage:0,responses:[]});
      save();
      return id;
    });
    await quiz.getByRole('button',{name:'補驗間接回應'}).click();
    await quiz.getByText('補驗 · 待驗證',{exact:true}).waitFor();
    await quiz.getByRole('button',{name:/前往驗證/}).click();
    await page.locator('#mock-paper').waitFor();
    const retry=await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).active);
    assert.equal(retry.focusChecks.find(c=>c.type==='focus-reply').drillId,firstDrill);
    assert(retry.focusChecks[0].retryOf);
    await page.locator('[data-mock="next"]').click();
    const wrong=await page.evaluate(form=>{
      const q=byId.get('m'+form.toLowerCase()+'02'); return (q.right+1)%q.choices.length;
    },retry.form);
    await page.locator('#mock-paper[data-index="1"]').getByRole('radio').nth(wrong).check();
    await submitAndReopen();
    await quiz.getByText('A 卷 · 答對 0 題 · 答錯 0 題 · 未作答 1 題',{exact:true}).waitFor();
    await quiz.getByText('補驗 · '+retry.form+' 卷 · 答對 0 題 · 答錯 1 題 · 未作答 0 題',{exact:true}).waitFor();
    await quiz.getByRole('button',{name:'再加練間接回應（3 題）'}).click();
    await quiz.locator('.choice').first().click();
    await quiz.locator('[data-act="next"]').click();
    await page.reload();
    await page.locator('[data-mock="redo-L-seenBlank"]').click();
    await quiz.getByRole('button',{name:'繼續加練間接回應'}).click();
    await quiz.locator('.quiz-tag').filter({hasText:'2 / 3'}).waitFor();
    assert.deepEqual(await page.evaluate(()=>state.drafts['focus-reply'].blankSources),
      ['peakline-blank-review-v1:retry:L:seenBlank']);
  } finally { await browser.close(); }
});

test('legacy scores stay unlinked until verification is chosen, including an already pending recheck', async () => {
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page=await browser.newPage();
    await page.goto(url+'#mock');
    await page.evaluate(()=>{
      const type='focus-reply', drillId='prior-drill';
      const source={id:'source',form:'O',opened:[0,1],started:1,finished:2,choices:Array(12).fill(null)};
      const older={id:'initial-check',form:'A',started:3,finished:4,choices:Array(12).fill(null),focusChecks:[{type,drillId}]};
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[older,source]}));
      localStorage.setItem(blankReviews.key('source','L','seenBlank'),JSON.stringify({started:true,index:2,
        responses:[{id:'mo01',choice:0,correct:true},{id:'mo02',choice:0,correct:false}]}));
      state.history.push({type,drillId,day:day(),stage:0,responses:focusQuestions.filter(q=>q.skill==='間接回應').slice(0,3)
        .map((q,i)=>({id:q.id,choice:q.right,correct:i===0}))});
      save();
      localStorage.setItem('peakline-focus-recheck-v1:'+type+':initial-check','1');
    });
    await page.reload();
    const openOriginal=async()=>{
      await page.locator('[data-mock="result-source"]').click();
      await page.locator('[data-mock="redo-L-seenBlank"]').click();
    };
    await openOriginal();
    const quiz=page.getByRole('dialog');
    await quiz.getByText('本次答對 1 / 2 題',{exact:true}).waitFor();
    assert.equal(await quiz.getByRole('heading',{name:'加練與新題驗證'}).count(),0);
    await quiz.getByRole('button',{name:/前往驗證/}).click();
    await page.locator('#mock-paper').waitFor();
    const active=await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).active);
    assert.deepEqual(active.focusChecks,[{type:'focus-reply',drillId:'prior-drill',retryOf:'initial-check'}]);
    page.once('dialog',d=>d.accept());
    await page.locator('[data-mock="finish"]').click();
    await page.locator('[data-mock="list"]').click();
    await openOriginal();
    await quiz.getByText('加練答對 1／3 題',{exact:true}).waitFor();
    await quiz.getByText('補驗 · '+active.form+' 卷 · 答對 0 題 · 答錯 0 題 · 未作答 1 題',{exact:true}).waitFor();
    assert.equal(await quiz.getByText(/^A 卷 · 答對/).count(),0);
  } finally { await browser.close(); }
});

test('a pending retry skill opens short verification when the remaining paper only covers another skill', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    await page.goto(url+'#home');
    await page.evaluate(() => {
      const results = [...'BCDEFGHIJKLMNOPQRSTUVWXYZ'].map(form=>{
        const bank=mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase()));
        return {form,id:form,started:Date.now()-1000,finished:Date.now(),opened:bank.map((_,i)=>i),
          choices:bank.map(q=>['mo05','mp03'].includes(q.id)?null:q.right)};
      });
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
      for (const [form,id,updatedAt] of [['O','mo05',2],['P','mp03',1]]) {
        const q=byId.get(id);
        localStorage.setItem(blankReviews.key(form,'L','seenBlank'),JSON.stringify({started:true,index:0,updatedAt,
          responses:[{id,choice:(q.right+1)%q.choices.length,correct:false}]}));
      }
      for(const type of ['focus-time','focus-reply']) state.history.push({type,day:day(),stage:0,drillId:type,responses:[]});
      save();
    });
    await page.reload();
    const quiz=page.getByRole('dialog');
    await page.getByRole('button',{name:'繼續複習',exact:true}).click();
    await quiz.locator('[data-act="next"]').click();
    await quiz.getByRole('button',{name:/前往驗證 · 短版驗證/}).click();
    await page.locator('#mock-paper').waitFor();
    const active=await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).active);
    assert.equal(active.kind,'short');
    assert.deepEqual(active.focusChecks.map(c=>c.type),['focus-time']);
    await page.getByRole('link',{name:'學習總覽',exact:true}).click();
    await page.getByRole('button',{name:'繼續複習',exact:true}).click();
    await quiz.locator('[data-act="next"]').click();
    await quiz.getByRole('button',{name:'前往驗證 · 繼續作答 短版驗證'}).click();
    await page.locator('#mock-paper').waitFor();
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).active),active);
    const right=await page.evaluate(id=>shortQuestions.find(q=>q.id===id).right,active.focusChecks[0].questionId);
    await page.getByRole('radio').nth(right).check();
    page.once('dialog',d=>d.accept());
    await page.locator('[data-mock="finish"]').click();
    for(const form of ['O','P']){
      await page.locator('[data-mock="list"]').click();
      await page.locator('[data-mock="result-'+form+'"]').click();
      await page.locator('[data-mock="redo-L-seenBlank"]').click();
      await quiz.getByText('短版驗證 · 答對 1 題 · 答錯 0 題 · 未作答 0 題',{exact:true}).waitFor();
      assert.equal(await quiz.locator('[data-act^="start-focus-"],[data-mock]').count(),0);
      await quiz.getByRole('button',{name:'回到作答節奏回顧'}).click();
    }
  } finally { await browser.close(); }
});

test('home resumes the last touched blank group, rotates after completion and keeps the daily plan', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const context = await browser.newContext({viewport:{width:320,height:800}});
    const mock = await context.newPage();
    await mock.goto(url+'#mock');
    const papers = await mock.evaluate(() => {
      const bank = form => mockQuestions.filter(q => q.id.startsWith('m'+form.toLowerCase()));
      const older = bank('O'), newer = bank('P');
      const now = Date.now();
      const results = [
        {form:'P',id:'newer',started:now-2000,finished:now-1000,opened:newer.slice(0,10).map((_,i)=>i),
          choices:newer.map((q,i)=>i>=10 ? null : q.right)},
        {form:'O',id:'older',started:now-4000,finished:now-3000,opened:older.map((_,i)=>i),
          choices:older.map((q,i)=>i<2 ? null : q.right)}
      ];
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
      // Existing installs already have review progress but no recorded activity time.
      for (const [attempt,mode,kind] of [['older','L','seenBlank'],['newer','R','unopened']]) {
        localStorage.setItem(blankReviews.key(attempt,mode,kind), JSON.stringify({started:true,index:0,responses:[]}));
      }
      state.history.push({type:'focus-time',drillId:'pending',day:day(),stage:0,responses:[]});
      save();
      return {older,newer};
    });
    await mock.reload();
    const home = await context.newPage();
    await home.goto(url); // default route, including cross-tab updates
    const resume = home.getByRole('button',{name:'繼續複習',exact:true});
    const info = home.locator('#home-blank-progress');
    const quiz = home.getByRole('dialog');
    const daily = () => home.locator('.row[data-act="start-L"],.row[data-act="start-R"],[data-mock^="verify-"]').allTextContents();
    const initialPlan = await daily();
    assert.equal(initialPlan.length,3);
    async function card(text) {
      await info.filter({hasText:text}).waitFor();
      assert.equal(await resume.count(),1);
    }
    await card('P 卷 · 閱讀 · 未開啟 · 已複習 0／2 題');
    await resume.click();
    await quiz.locator('.choice').nth(papers.newer[10].right).click();
    await quiz.locator('.feedback').waitFor();
    await home.keyboard.press('Escape');
    await card('P 卷 · 閱讀 · 未開啟 · 已複習 1／2 題');

    await mock.locator('[data-mock="result-older"]').click();
    await mock.locator('[data-mock="redo-L-seenBlank"]').click();
    await card('O 卷 · 聽力 · 看過未答 · 已複習 0／2 題');
    const mockQuiz = mock.getByRole('dialog');
    await mockQuiz.locator('.choice').nth(papers.older[0].right).click();
    await mockQuiz.locator('[data-act="next"]').click();
    await mockQuiz.locator('.quiz-tag').filter({hasText:'2 / 2'}).waitFor();
    await mock.keyboard.press('Escape');
    await home.reload();
    await card('O 卷 · 聽力 · 看過未答 · 已複習 1／2 題');
    await resume.click();
    assert.equal(await quiz.locator('audio').getAttribute('src'),'audio/'+papers.older[1].id+'.mp3');
    assert.equal(await quiz.locator('.feedback').count(),0);
    await quiz.locator('.choice').nth(papers.older[1].right).click();
    await quiz.locator('[data-act="next"]').click();
    await quiz.getByText('本次答對 2 / 2 題',{exact:true}).waitFor();
    assert.equal(await quiz.locator('[data-act^="start-focus-"],[data-mock]').count(),0);
    await quiz.getByRole('button',{name:'回到今日訓練'}).click();

    await card('P 卷 · 閱讀 · 未開啟 · 已複習 1／2 題');
    await resume.click();
    assert.equal(await quiz.locator('.feedback p').first().textContent(),papers.newer[10].why);
    assert.equal(await quiz.locator('.choice:disabled').count(),papers.newer[10].choices.length);
    await quiz.locator('[data-act="next"]').click();
    await quiz.locator('.quiz-tag').filter({hasText:'2 / 2'}).waitFor();
    await quiz.locator('.choice').nth(papers.newer[11].right).click();
    await quiz.locator('[data-act="next"]').click();
    await quiz.getByRole('button',{name:'回到今日訓練'}).click();
    await resume.waitFor({state:'detached'});
    await home.reload();
    assert.equal(await info.count(),0);
    assert.deepEqual(await daily(),initialPlan);
    await home.locator('[data-mock^="verify-"]').click();
    await home.locator('#mock-paper').waitFor();
    const active = await home.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).active);
    assert.deepEqual(active.focusChecks,[{type:'focus-time',drillId:'pending'}]);
  } finally {
    await browser.close();
  }
});

test('retry the selected attempt’s blank groups and retain the original skill recheck', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const context = await browser.newContext({viewport:{width:320,height:800}});
    const page = await context.newPage();
    await page.clock.install();
    await page.goto(url + '#mock');
    const paper = await page.evaluate(() => {
      const bank = mockQuestions.filter(q => q.id.startsWith('mo'));
      const check = {type:'focus-reply', drillId:'drill'};
      state.history.push({...check, day:day(), stage:0, responses:[]});
      save();
      const now = Date.now();
      const first = {form:'O', id:'first', started:now-3000, finished:now-2000,
        opened:bank.slice(0,10).map((_,i) => i), focusChecks:[check],
        choices:bank.map((q,i) => [0,1,6,9,10,11].includes(i) ? null : (q.right+1)%q.choices.length)};
      const retake = {form:'O', id:'retake', started:now-1000, finished:now,
        opened:[0,1,2,3,4], choices:bank.map((q,i) => i<5 ? q.right : null)};
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[retake,first]}));
      return bank;
    });
    await page.reload();
    const snapshot = () => page.evaluate(() => Object.entries(localStorage).filter(([key]) =>
      !key.startsWith('peakline-blank-review-v1:')).sort());
    const before = await snapshot();
    const act = name => page.locator('[data-mock="'+name+'"]').click();
    const quiz = page.getByRole('dialog');
    async function redo(group, indices, checkResume=false) {
      const action = (name,tab=page) => tab.getByRole('button',{name:name+'：'+group,exact:true});
      await action('重做').click();
      assert.match(await quiz.locator('.quiz-tag').innerText(),/不限時/);
      await page.clock.fastForward('09:00');
      let other;
      if (checkResume) {
        await page.reload();
        await action('繼續').click();
        await quiz.waitFor();
        other = await context.newPage();
        await other.goto(url+'#mock');
        await other.locator('[data-mock="result-first"]').click();
        await action('繼續',other).click();
      }
      for (const [position,index] of indices.entries()) {
        const q = paper[index];
        await quiz.locator('.quiz-tag').filter({hasText:(position+1)+' / '+indices.length+' 題'}).waitFor();
        await quiz.getByRole('heading',{name:q.prompt,exact:true}).waitFor();
        assert.equal(await quiz.locator('.feedback, details').count(),0);
        if (q.mode === 'L') {
          assert.equal(await quiz.locator('audio').getAttribute('src'),'audio/'+q.id+'.mp3');
          if (q.part===2) assert.deepEqual(await quiz.locator('.choice [lang=en]').allTextContents(),q.choices.map(()=>''));
        } else if (q.material) {
          assert.equal(await quiz.locator('.passage').textContent(),q.material.replaceAll('||','\n'));
        }
        const choice = position===indices.length-1 ? q.right : (q.right+1)%q.choices.length;
        await quiz.locator('.choice').nth(choice).click();
        await quiz.locator('.feedback').waitFor();
        if (checkResume) {
          if (position===0) {
            // An already open tab tries to answer the same question differently.
            await other.getByRole('dialog').locator('.choice').nth(q.right).click();
            await other.locator('dialog .choice.wrong').waitFor();
            await other.close();
            await page.keyboard.press('Escape');
          } else await page.reload();
          const trigger = action('繼續');
          const cell = trigger.locator('..');
          assert.equal(await cell.locator('.pacing-count').textContent(),String(indices.length));
          await cell.getByText('已複習 '+(position+1)+'／'+indices.length+' 題',{exact:true}).waitFor();
          await trigger.click();
          await quiz.locator('.feedback').waitFor();
          assert.equal(await quiz.locator('.choice:disabled').count(),q.choices.length);
          assert.match(await quiz.locator('.choice').nth(choice).getAttribute('class'),/correct|wrong/);
        }
        assert.equal(await quiz.locator('.feedback p').first().textContent(),q.why);
        assert.deepEqual(await quiz.locator('.choice [lang=en]').allTextContents(),q.choices);
        await quiz.locator('[data-act="next"]').click();
        if (checkResume && position===0) {
          await quiz.locator('.feedback').waitFor({state:'hidden'});
          await page.reload();
          await action('繼續').click();
        }
      }
      await quiz.getByText('本次答對 1 / '+indices.length+' 題',{exact:true}).waitFor();
      if (indices[0]===0) assert.equal(await quiz.locator('[data-act^="start-focus-"],[data-mock]').count(),0);
      await quiz.getByRole('button',{name:'回到作答節奏回顧'}).click();
      const results = action('查看結果');
      await page.waitForFunction(name => document.activeElement?.getAttribute('aria-label')===name,'查看結果：'+group);
      assert.equal(await results.locator('..').locator('small').textContent(),'已完成 · 答對 1／'+indices.length+' 題');
      await page.reload();
      await results.click();
      await quiz.getByText('本次答對 1 / '+indices.length+' 題',{exact:true}).waitFor();
      await quiz.getByRole('button',{name:'回到作答節奏回顧'}).click();
    }

    await act('result-first');
    assert.equal(await page.locator('.pacing button').count(),3);
    await redo('聽力看過未答的 2 題',[0,1],true);
    await redo('閱讀看過未答的 2 題',[6,9]);
    await redo('閱讀未開啟的 2 題',[10,11]);
    await act('list');
    await act('result-retake');
    const reading = page.getByRole('button',{name:'重做：閱讀未開啟的 6 題'}).locator('..');
    assert.equal(await reading.locator('small').textContent(),'已複習 0／6 題');
    await redo('聽力未開啟的 1 題',[5]);
    assert.deepEqual(await snapshot(),before);

    await page.getByRole('link',{name:'學習總覽',exact:true}).click();
    await act('recheck-focus-reply');
    await page.locator('[data-mock^="verify-"]').first().click();
    await page.locator('#mock-paper').waitFor();
    const active = await page.evaluate(() => JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).active);
    assert.notEqual(active.form,'O');
    assert.deepEqual(active.focusChecks,[{type:'focus-reply',drillId:'drill',retryOf:'first'}]);
  } finally {
    await browser.close();
  }
});
