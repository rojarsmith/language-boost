const {test}=require('node:test');
const assert=require('node:assert/strict');
const g=require('../dist/growth');
const base='http://127.0.0.1:8765';

test('dated role priorities, support and speech-only metrics',()=>{
  const notes=['I will send my report tomorrow.','I felt excited.','I prefer slower questions.',
    'I like music.','I practice grammar.','I went home.','I moved.','One more.'].map(t=>g.note(t,'2026-12-12'));
  assert.equal(notes[0].kind,'plan');
  assert.equal(notes[1].kind,'feeling');
  assert(g.recall(notes,'Emily','',[]).includes(notes[2]));
  assert(g.recall(notes,'Victoria','',[]).includes(notes[0]));
  assert(g.recall(notes,'Jessica','music',[]).includes(notes[3]));
  const pinned={...notes[1],pinned:true};
  assert.equal(g.trim([pinned,...Array(110).fill(notes[0])])[0],pinned);
  assert.deepEqual(g.recall([{...pinned,kind:'closed'}],'Jessica','excited',[]),[]);
  const stats=g.stats({fixes:[],samples:[{answer:'I know how to do this.',seconds:6},
    ...Array(4).fill({answer:'Can you repeat?'})],replays:2});
  assert.equal(g.totals([{stats}]).rate,60);
  assert.equal(g.totals([{stats:{...stats,seconds:0}}]).rate,null);
  assert.equal(g.recommend([{stats}]).level,'A1');
  assert.equal(g.recommend([]).level,'B1');
  assert.equal(g.recommend([{stats:{...stats,words:130,help:0,replays:0}}]).level,'C1');
});

test('saved report persists, stays private, and can be deleted or disabled',{skip:!process.env.PEAKLINE_STUDIO},async t=>{
  const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:360,height:800}});
  p.setDefaultTimeout(7000);
  const errors=[],requests=[],openings=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/studio/opening',r=>{
    const data=r.request().postDataJSON();
    openings.push(data);
    return r.fulfill({json:{text:data.role+' asks about '+(data.memories.at(-1)||'today'),mood:'role'}});
  });
  await p.route('**/studio/chat',r=>{
    requests.push(r.request().postDataJSON());
    return r.fulfill({json:{text:'What else?',mood:'warm'}});
  });
  await p.route('**/studio/speak',r=>r.fulfill({status:503,json:{detail:'test'}}));
  await p.route('**/studio/coach',r=>r.fulfill({json:{fixes:[],tip:'Keep going.',outcome:'unclear'}}));
  await p.goto(base+'/studio.html');
  await p.selectOption('#difficulty','A2');
  const say=async text=>{
    await p.fill('#answer',text);
    await p.click('#send');
    await p.waitForSelector('#finish:enabled');
  };
  for(let i=0;i<5;i++) await say('I like music.');
  assert.equal(requests[0].level,'A2');
  await p.selectOption('#difficulty','auto');
  await p.click('#finish');
  await p.waitForSelector('#archive summary');
  const code=await p.inputValue('#profile-code');
  await p.reload();
  await p.waitForSelector('#archive summary');
  await p.waitForFunction(()=>historyLines[0].includes('music'));
  assert.match(await p.innerText('#recommendation'),/A1/);
  assert.match(await p.innerText('#metrics'),/5 次/);
  await p.click('#memory-title');
  await p.getByRole('button',{name:'固定',exact:true}).click();
  await p.selectOption('#notes select','closed');
  assert.deepEqual(await p.evaluate(()=>turnRequest('More music').memories),[]);
  await p.reload();
  assert(await p.evaluate(()=>readMemory().notes[0].pinned));
  assert.deepEqual(await p.evaluate(()=>turnRequest('More music').memories),[]);
  await p.click('#archive summary');
  await p.waitForSelector('#archive h3');
  assert.match(await p.innerText('#archive'),/Keep going/);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const id=await p.evaluate(async profile=>(await post('archive',{profile,action:'list'}))[0].id,code);
  const archived=await p.evaluate(({profile,id})=>post('archive',{profile,id,action:'read'}),{profile:code,id});
  assert(!JSON.stringify(archived).includes('music'));
  assert.equal(await p.evaluate(async id=>{
    try {await post('archive',{profile:crypto.randomUUID(),id,action:'read'})} catch(e){return e.status}
  },id),404);
  await p.click('#partners button:nth-child(2)');
  await p.waitForFunction(()=>historyLines[0].startsWith('Jessica'));
  assert.deepEqual(openings.at(-1).memories,[]);
  await p.uncheck('#retain');
  await say('Can you repeat?');
  assert.equal(requests.at(-1).level,'A1');
  await p.click('#finish');
  await p.waitForSelector('#results h3');
  await p.evaluate(()=>localStorage.removeItem('peakline:archive:profile'));
  await p.reload();
  await p.waitForFunction(()=>document.querySelector('#archive-status').textContent.includes('共 0 份'));
  await p.click('#recovery summary');
  p.once('dialog',async d=>{
    p.once('dialog',confirm=>confirm.accept());
    await d.accept(code);
  });
  await p.click('#recover');
  await p.waitForSelector('#archive summary');
  assert.equal(await p.locator('#archive summary').count(),1);
  await p.click('#archive summary');
  p.once('dialog',d=>d.accept());
  await p.click('#archive button');
  await p.waitForFunction(()=>document.querySelector('#archive-status').textContent.includes('共 0 份'));
  assert.deepEqual(errors,[]);
});

test('late openings cannot overwrite a draft or a different role',{skip:!process.env.PEAKLINE_STUDIO},async t=>{
  const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  t.after(()=>browser.close());
  const p=await browser.newPage();
  p.setDefaultTimeout(5000);
  await p.goto(base+'/studio.html');
  await p.evaluate(()=>{
    window.delayed=[];
    const original=post;
    post=(path,...args)=>path==='opening'?new Promise(resolve=>delayed.push(resolve)):original(path,...args);
  });
  await p.click('#partners button:nth-child(2)');
  await p.click('#partners button:nth-child(3)');
  await p.waitForFunction(()=>delayed.length===2);
  await p.fill('#answer','My deadline is Friday.');
  const before=await p.innerText('#dialogue');
  await p.evaluate(()=>delayed.forEach(resolve=>resolve({text:'Old opening',mood:'role'})));
  assert.equal(await p.innerText('#dialogue'),before);
  assert.equal(await p.inputValue('#answer'),'My deadline is Friday.');
});
