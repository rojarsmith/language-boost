const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');

test('verification history keeps the last three qualifying first attempts per skill, as of submission', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
    const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;
    await page.goto(url+'#mock');
    await page.evaluate(()=>{
      // Without focusChecks a legacy first attempt is ordinary, even if a later retake carries checks.
      const attempts = [
        ['A'], ['G',['time'],['mg06']], ['O',['time','word'],[],['mo05']],
        ['P',['time']], ['O',['time']], ['Q',['docs']], ['D',['time','docs'],[],['md12']],
        ['A',['docs']], ['R',['time'],['mr06']], ['X',['time']]
      ];
      const results = attempts.map(([form,types,wrong=[],blank=[]],i)=>{
        const paper = mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase()));
        const choices = paper.map(q=>blank.includes(q.id)?null:wrong.includes(q.id)?(q.right+1)%q.choices.length:q.right);
        return {id:'history-'+i,form,started:i*20000,finished:i*20000+10000,choices,
          focusChecks:types?.map(type=>({type:'focus-'+type,drillId:i+'-'+type}))};
      });
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:results.reverse()}));
    });
    await page.reload();
    const open = async i => {
      await page.locator('[data-mock="result-history-'+i+'"]').click();
      await page.locator('#mock-result-title').waitFor();
    };
    const list = () => page.locator('[data-mock="list"]').click();
    const history = page.locator('section').filter({has:page.getByRole('heading',{name:'加練成效紀錄'})});
    const rows = name => history.getByRole('list',{name:name+'驗證紀錄'}).getByRole('listitem').allTextContents();
    await open(8);
    assert.deepEqual(await rows('時間變更'),['R 卷 · 答錯','P 卷 · 答對','O 卷 · 未作答']);
    assert.deepEqual(await rows('詞性判斷'),['O 卷 · 答對']);
    assert.deepEqual(await rows('跨文件核對'),['D 卷 · 未作答','Q 卷 · 答對']);
    assert.deepEqual(await rows('間接回應'),[]);
    assert.equal(await history.getByText('尚無驗證紀錄',{exact:true}).count(),1);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await list(); await open(9);
    assert.deepEqual(await rows('時間變更'),['X 卷 · 答對','R 卷 · 答錯','P 卷 · 答對']);
    await list(); await open(2);
    assert.deepEqual(await rows('時間變更'),['O 卷 · 未作答','G 卷 · 答錯']);
    assert.deepEqual(await rows('跨文件核對'),[]);
    await list(); await open(4);
    assert.equal(await history.count(),0);
    await list(); await open(0);
    assert.equal(await history.count(),0);
  } finally { await browser.close(); }
});

test('saved drill and mistake-book answers rank unseen, missed and corrected questions', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;
    await page.goto(url+'#mock');
    const ids = (...numbers) => numbers.map(n=>'focus-word-'+n);
    async function saveSession(type, correct, wrong) {
      await page.evaluate(({type,correct,wrong})=>{
        const responses = [...correct,...wrong].sort((a,b)=>a-b).map(n=>({
          id:'focus-word-'+n, correct:correct.includes(n)
        }));
        state.history.push({day:day(),stage:0,type,responses});
        save();
      },{type,correct,wrong});
      await page.reload();
    }
    const next = () => page.evaluate(()=>idsFor('focus-word'));
    // Original three-question sets use the same IDs after upgrading the bank.
    await saveSession('focus-word',[2],[1,3]);
    assert.deepEqual(await next(),ids(4,5,6));
    await saveSession('focus-word',[4,5,6],[]);
    await saveSession('focus-word',[],[7]);
    await saveSession('review',[1],[2]);
    assert.deepEqual(await next(),ids(8,9,3));
    await saveSession('focus-word',[3,8,9],[]);
    assert.deepEqual(await next(),ids(7,2,4));
    await saveSession('review',[2,7],[]);
    assert.deepEqual(await next(),ids(4,5,6));
    assert.deepEqual(await page.evaluate(()=>idsFor('focus-time')),['focus-time-1','focus-time-2','focus-time-3']);
  } finally { await browser.close(); }
});

test('recommend the best unseen verification paper, start from the drill, and retry a missed skill', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
    const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;
    await page.goto(url+'#mock');
    const mock = name => page.locator('[data-mock="'+name+'"]').click();
    const quiz = page.locator('#quiz');
    async function completeDrill() {
      for (let i=0; i<3; i++) {
        await quiz.locator('[data-act="answer-0"]').click();
        await quiz.locator('[data-act="next"]').click();
      }
      await quiz.getByRole('heading',{name:'加練完成'}).waitFor();
    }
    async function submit() {
      page.once('dialog', d=>d.accept());
      await mock('finish');
      await page.locator('#mock-result-title').waitFor();
    }
    assert.equal(await page.locator('[data-mock^="verify-"]').count(),0);
    await mock('start-A');
    await submit();
    await page.getByRole('button',{name:'加練詞性判斷（3 題）'}).click();
    await completeDrill();
    await quiz.getByRole('button',{name:'開始 E 卷 · 驗證 1 項技巧'}).waitFor();
    await quiz.getByRole('button',{name:'回到模測檢討'}).click();
    await page.getByRole('button',{name:'加練時間變更（3 題）'}).click();
    const firstTimeIds = await page.evaluate(()=>state.drafts['focus-time'].ids);
    await completeDrill();
    assert.match(await quiz.innerText(),/本卷可驗證：詞性判斷、時間變更/);
    const start = quiz.getByRole('button',{name:'開始 G 卷 · 驗證 2 項技巧'});
    await start.press('Enter');
    await page.waitForFunction(()=>!document.querySelector('#quiz').open && document.activeElement.id==='mock-question-title');
    const readMock = () => page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')));
    const {active} = await readMock();
    assert.equal(active.form,'G');
    assert.equal(active.deadline-active.started,480000);
    await page.reload();
    assert.equal((await readMock()).active.id,active.id);
    for (let i=0; i<8; i++) {
      const card = page.locator('#mock-paper[data-index="'+i+'"]');
      await card.waitFor();
      if (i===5 || i===7) {
        const choice = await page.evaluate(i=>{
          const q=mockQuestions.find(q=>q.id===(i===5?'mg06':'mg08'));
          return i===5?(q.right+1)%q.choices.length:q.right;
        },i);
        await card.getByRole('radio').nth(choice).check();
      }
      if (i<7) await card.getByRole('button',{name:'下一題'}).click();
    }
    await submit();
    const outcome = page.locator('section').filter({has:page.getByRole('heading',{name:'加練後的同技巧表現'})});
    assert.match(await outcome.innerText(),/時間變更 · 答對 0 \/ 1 題/);
    assert.match(await outcome.innerText(),/詞性判斷 · 答對 1 \/ 1 題/);
    assert.equal(await page.getByRole('list',{name:'時間變更驗證紀錄'}).innerText(),'G 卷 · 答錯');
    assert.equal(await page.getByRole('list',{name:'詞性判斷驗證紀錄'}).innerText(),'G 卷 · 答對');
    assert.equal(await outcome.getByRole('button').count(),1);
    await outcome.getByRole('button',{name:'再加練時間變更'}).click();
    const retryIds = await page.evaluate(()=>state.drafts['focus-time'].ids);
    assert.equal(retryIds.length,3);
    assert(retryIds.every(id=>!firstTimeIds.includes(id)));
    await completeDrill();
    await quiz.getByRole('button',{name:'開始 K 卷 · 驗證 1 項技巧'}).waitFor();
    await page.reload();
    await page.getByRole('button',{name:'開始 K 卷 · 驗證 1 項技巧'}).click();
    await page.locator('#mock-paper').waitFor();
    assert.equal((await readMock()).active.form,'K');
  } finally { await browser.close(); }
});

test('partial coverage and exhausted papers preserve unmatched checks across reloads', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;
    await page.goto(url+'#mock');
    await page.evaluate(()=>{
      for (const type of ['focus-docs','focus-time']) {
        state.history.push({day:day(),type,stage:0,drillId:type,responses:[]});
      }
      save();
      const results = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ').filter(f=>f!=='B' && f!=='D').map(form=>({
        form,id:form,started:1,finished:2,choices:Array(12).fill(null)
      }));
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results}));
    });
    await page.reload();
    assert.match(await page.locator('main').innerText(),/本卷可驗證：跨文件核對/);
    assert.match(await page.locator('main').innerText(),/留待下次驗證：時間變更/);
    await page.getByRole('button',{name:'開始 B 卷 · 驗證 1 項技巧'}).click();
    await page.locator('#mock-paper').waitFor();
    page.once('dialog',d=>d.accept());
    await page.locator('[data-mock="finish"]').click();
    await page.locator('#mock-result-title').waitFor();
    const outcome = page.locator('section').filter({has:page.getByRole('heading',{name:'加練後的同技巧表現'})});
    assert.match(await outcome.innerText(),/跨文件核對 · 答對 0 \/ 1 題/);
    assert.match(await outcome.innerText(),/時間變更 · 本卷未出題/);
    assert.equal(await outcome.getByRole('button').count(),0);
    await page.reload();
    await page.getByText(/目前沒有合適的新卷。已保留待驗證技巧：時間變更/).waitFor();
    assert.equal(await page.locator('[data-mock^="verify-"]').count(),0);
    await page.locator('[data-mock="start-D"]').click();
    await page.locator('#mock-paper').waitFor();
    page.once('dialog',d=>d.accept());
    await page.locator('[data-mock="finish"]').click();
    await page.locator('#mock-result-title').waitFor();
    await page.reload();
    await page.getByText(/目前沒有合適的新卷。已保留待驗證技巧：時間變更/).waitFor();
  } finally { await browser.close(); }
});

test('papers O through Z report all four practiced skills from their own scored questions', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage();
    const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;
    await page.goto(url + '#mock');
    const mock = name => page.locator('[data-mock="'+name+'"]').click();
    async function submit() {
      page.once('dialog', d => d.accept());
      await mock('finish');
      await page.locator('#mock-result-title').waitFor();
    }
    await mock('start-A');
    await submit();
    const scenarios = [
      {form:'O', blank:'mo02', wrong:'mo12', missedSkills:['間接回應','跨文件核對']},
      {form:'P', blank:'mp08', wrong:'mp03', missedSkills:['詞性判斷','時間變更']},
      {form:'Q', blank:'mq04', wrong:'mq12', missedSkills:['時間變更','跨文件核對']},
      {form:'R', blank:'mr02', wrong:'mr08', missedSkills:['間接回應','詞性判斷']},
      {form:'S', blank:'ms07', wrong:'ms03', missedSkills:['詞性判斷','時間變更']},
      {form:'T', blank:'mt12', wrong:'mt02', missedSkills:['跨文件核對','間接回應']},
      {form:'U', blank:'mu02', wrong:'mu05', missedSkills:['間接回應','時間變更']},
      {form:'V', blank:'mv08', wrong:'mv12', missedSkills:['詞性判斷','跨文件核對']},
      {form:'W', blank:'mw08', wrong:'mw04', missedSkills:['詞性判斷','時間變更']},
      {form:'X', blank:'mx12', wrong:'mx02', missedSkills:['跨文件核對','間接回應']},
      {form:'Y', blank:'my12', wrong:'my03', missedSkills:['跨文件核對','時間變更']},
      {form:'Z', blank:'mz02', wrong:'mz08', missedSkills:['間接回應','詞性判斷']}
    ];
    const seen = new Set();
    for (const {form, blank, wrong, missedSkills} of scenarios) {
      for (const type of ['focus-time','focus-reply','focus-word','focus-docs']) {
        const drills = page.locator('section').filter({has:page.getByRole('heading',{name:'弱項加練',exact:true})});
        await drills.locator('[data-act="start-'+type+'"]').click();
        const ids = await page.evaluate(type=>state.drafts[type].ids,type);
        assert.equal(new Set(ids).size,3);
        for (let i=0; i<3; i++) {
          if (['O','P','Q'].includes(form)) {
            assert(ids[i].startsWith(type+'-') && !seen.has(ids[i]),ids[i]);
            seen.add(ids[i]);
            if (type==='focus-time' || type==='focus-reply') {
              const audio = page.locator('#quiz audio');
              assert.equal(await audio.getAttribute('src'),'audio/'+ids[i]+'.mp3');
              await audio.evaluate(async el => { await el.play(); el.pause(); if (!(el.duration>0)) throw Error(el.src); });
            }
          }
          await page.locator('#quiz [data-act="answer-0"]').click();
          await page.locator('#quiz [data-act="next"]').click();
        }
        await page.getByRole('button',{name:'回到模測檢討'}).click();
      }
      await mock('list');
      await mock('start-'+form);
      const paper = await page.evaluate(form => mockQuestions.filter(q => q.id.startsWith('m'+form.toLowerCase())),form);
      for (const [i,q] of paper.entries()) {
        const card = page.locator('#mock-paper[data-index="'+i+'"]');
        await card.waitFor();
        if (q.id!==blank) await card.getByRole('radio').nth(q.id===wrong?(q.right+1)%q.choices.length:q.right).check();
        if (i<11) await card.getByRole('button',{name:'下一題'}).click();
      }
      await submit();
      const outcome = page.locator('section').filter({has:page.getByRole('heading',{name:'加練後的同技巧表現'})});
      const expected = ['時間變更','間接回應','詞性判斷','跨文件核對'].map(skill =>
        skill+' · 答對 '+(missedSkills.includes(skill)?0:1)+' / 1 題');
      assert.deepEqual((await outcome.locator('li > span').allTextContents()).sort(),expected.sort(),form+' 卷技巧計分');
    }
  } finally { await browser.close(); }
});

test('first-attempt window, four resumable drills, and verification on unseen papers', async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:320,height:800}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(()=>{
      document.addEventListener('load',e=>{
        if (e.target.matches?.('script[src="mock.js"]')) document.dispatchEvent(new Event('visibilitychange'));
      },true);
    });
    const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname, '../dist/index.html')).href;
    await page.goto(url + '#mock');
    const mock = name => page.locator('[data-mock="'+name+'"]').click();
    const act = name => page.locator('[data-act="'+name+'"]:visible').click();
    const focusPanel = page.locator('section').filter({has:page.getByRole('heading',{name:'弱項加練',exact:true})});
    const outcome = page.locator('section').filter({has:page.getByRole('heading',{name:'加練後的同技巧表現'})});
    await page.evaluate(() => {
      const attempts = ['A','B','G','A','C'].map((form,index) => {
        const choices = mockQuestions.filter(q => q.id.startsWith('m'+form.toLowerCase())).map(q => {
          if (index === 3) return null;
          if (['ma02','mg06','mc12'].includes(q.id)) return (q.right+1)%q.choices.length;
          if (q.id === 'mg02') return null;
          return q.right;
        });
        return {form,id:'old-'+index,choices,started:index*10000,finished:index*10000+8000};
      });
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:attempts.reverse()}));
    });
    await page.reload();
    await mock('result-old-3');
    assert.match(await focusPanel.innerText(), /A、B、G/);
    assert.match(await focusPanel.locator('.focus-row').filter({hasText:'間接回應'}).innerText(), /答錯 1 題 · 未作答 1 題/);
    await mock('list');
    await mock('result-old-4');
    assert.match(await focusPanel.innerText(), /B、G、C/);
    assert.match(await focusPanel.innerText(), /優先加練「時間變更」、「跨文件核對」/);
    assert.match(await focusPanel.locator('.focus-row').filter({hasText:'間接回應'}).innerText(), /答錯 0 題 · 未作答 1 題/);
    const bank = await page.evaluate(() => focusQuestions);
    assert.equal(bank.length,36);
    assert.equal(new Set(bank.map(q => q.id)).size,36);
    assert(await page.evaluate(() => Object.values(focusSkills).every(skill =>
      skill.mockIds.every(id => mockQuestions.some(q => q.id === id))) &&
      focusQuestions.every(q => ![...questions,...mockQuestions].some(old => old.id===q.id || old.material && old.material===q.material) && q.choices[q.right])));
    for (const type of ['focus-time','focus-reply','focus-word','focus-docs']) {
      await act('start-'+type);
      assert.equal(bank.filter(q => q.id.startsWith(type+'-')).length,9);
      const ids = await page.evaluate(type=>state.drafts[type].ids,type);
      assert.equal(ids.length,3);
      const group = ids.map(id=>bank.find(q=>q.id===id));
      for (const [i,q] of group.entries()) {
        if (q.mode === 'L') await page.locator('#quiz audio').evaluate(async audio => {
          await audio.play(); audio.pause(); if (!(audio.duration>0)) throw Error('Empty drill audio');
        });
        if (q.part === 2) assert.equal(await page.locator('#quiz .choice').first().innerText(),'A');
        await act('answer-'+(i===0?(q.right+1)%q.choices.length:q.right));
        assert.match(await page.locator('#quiz .feedback').innerText(),new RegExp(q.skill));
        if (i===0 && type==='focus-time') {
          await page.reload();
          await mock('result-old-4');
          await act('start-'+type);
          assert.equal(await page.locator('#quiz .wrong').count(),1);
          assert.equal(await page.evaluate(() => state.history.filter(h=>h.drillId).length),0);
        }
        await act('next');
      }
      assert.match(await page.locator('#quiz').innerText(),/2\s*\/ 3 題答對/);
      await page.getByRole('button',{name:'回到模測檢討'}).click();
    }
    assert.equal(await page.evaluate(()=>Object.keys(state.review).filter(id=>id.startsWith('focus-')).length),4);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    async function finish(form, answerLast = false) {
      await mock('list');
      await mock('start-'+form);
      if (answerLast) {
        for (let i=0; i<11; i++) await mock('next');
        const right = await page.evaluate(form=>byId.get('m'+form.toLowerCase()+'12').right,form);
        await page.getByRole('radio').nth(right).check();
      }
      page.once('dialog', d => d.accept());
      await mock('finish');
      await page.locator('#mock-result-title').waitFor();
    }
    await finish('A');
    assert.equal(await outcome.count(),0);
    await finish('D',true);
    assert.match(await outcome.innerText(),/跨文件核對 · 答對 1 \/ 1 題/);
    assert.match(await outcome.innerText(),/時間變更 · 本卷未出題/);
    const dId = await page.evaluate(()=>JSON.parse(localStorage.getItem('peakline-timed-mock-v1')).results[0].id);
    await finish('K');
    assert.equal(await outcome.locator('li').count(),3);
    assert.match(await outcome.innerText(),/時間變更 · 答對 0 \/ 1 題/);
    await finish('H');
    assert.equal(await outcome.count(),0);
    await page.reload();
    await mock('result-'+dId);
    assert.equal(await outcome.locator('li').count(),4);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
