const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync,statSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const dist=resolve(__dirname,'../dist');
const url=process.env.PEAKLINE_URL || pathToFileURL(resolve(dist,'index.html')).href;

test('each Part 2 recording has three transcripts and a distinct reason for each response',()=>{
  const bank=name=>readFileSync(resolve(dist,name+'.js'),'utf8');
  const qs=runInNewContext(bank('mock-bank')+';mockQuestions.filter(q=>q.mode==="L" && q.part===2)');
  const reasons=runInNewContext(bank('listening-reasons')+';listeningReasons');
  assert.equal(Object.keys(reasons).length,qs.length);
  for(const q of qs){
    assert(statSync(resolve(dist,'audio',q.id+'.mp3')).size>0);
    assert(q.material.trim() && q.choices.length===3 && q.choices.every(c=>c.trim()),q.id);
    assert.equal(reasons[q.id].length,3);
    const notes=q.choices.map((_,i)=>i===q.right ? q.why : reasons[q.id][i]);
    assert(notes.every(note=>note?.trim()) && new Set(notes).size===3,q.id);
  }
});

test('Part 2 comparison withholds transcripts, replays audio, explains the shortlist and resumes deferred questions',async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page=await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#mock');
    const q=await page.evaluate(()=>{
      function exam(form,id){
        const qs=mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase()));
        const blanks=[0,1,2,10];
        for(const [mode,kind,indices] of [['L','seenBlank',[0,2]],['L','unopened',[1]],['R','seenBlank',[10]]]){
          const responses=indices.map(i=>({id:qs[i].id,choice:qs[i].right,correct:true}));
          const reasons=Object.fromEntries(indices.map(i=>[qs[i].id,form==='D'||(form==='C'&&i===0)||(form==='B'&&i===1)?'unclear':'unsure']));
          localStorage.setItem(blankReviews.key(id,mode,kind),JSON.stringify({index:responses.length,started:true,responses,reasons}));
        }
        return {form,id,started:1,finished:2,opened:[0,2,10],choices:qs.map((q,i)=>blanks.includes(i)?null:q.right)};
      }
      const short={id:'short',kind:'short',started:1,finished:2,choices:[null],
        focusChecks:[{type:shortQuestions[0].focusType,questionId:shortQuestions[0].id,drillId:'check'}]};
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[
        short,exam('A','retake'),exam('D','D'),exam('C','C'),exam('B','B'),exam('A','outside')]}));
      return byId.get('mc02');
    });
    const panel=page.locator('#blank-outcomes'), region=panel.locator('.lesson').filter({has:page.locator('#reply-title')});
    const start=region.getByRole('button'), quiz=page.getByRole('dialog');
    const checks=quiz.getByRole('checkbox'), radios=quiz.getByRole('radio'), send=quiz.getByRole('button',{name:'送出答案'});
    const reload=async()=>{await page.reload();await panel.locator(':scope > summary').click()};
    const otherRecords=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>!k.startsWith(listeningComparison.prefix))));
    const snapshot=async()=>{for(const text of [q.material,...q.choices,q.why])assert(!(await quiz.textContent()).includes(text),text)};
    await reload();
    const before=await otherRecords();
    await region.getByText(/尚未重選 2 題/).waitFor();
    await start.press('Enter');
    const audio=quiz.locator('audio');
    assert.equal(await audio.getAttribute('src'),'audio/mc02.mp3');
    await snapshot();
    for(const name of ['A','B','C'])assert.equal(await quiz.getByRole('checkbox',{name,exact:true}).count(),1);
    await checks.nth(0).check();
    assert(await send.isDisabled());
    await checks.nth(1).check();
    assert(await checks.nth(2).isDisabled());
    await quiz.getByRole('radio',{name:'A',exact:true}).check();
    await checks.nth(1).uncheck();await checks.nth(1).check();
    assert(await send.isDisabled());
    await radios.first().check();
    await audio.evaluate(async a=>{await a.play();a.pause();a.currentTime=a.duration/2});
    await quiz.getByRole('button',{name:'重播原音'}).click();
    await page.waitForFunction(()=>{const a=document.querySelector('#quiz audio');return !a.paused && a.currentTime<a.duration/2});
    assert(await radios.first().isChecked());
    await snapshot(); await send.click();
    const feedback=quiz.locator('.feedback'), cards=feedback.locator('.lesson');
    await feedback.getByText('這次答錯了',{exact:true}).waitFor();
    await feedback.getByText(q.material,{exact:true}).waitFor();
    assert.equal(await cards.count(),3);
    const notes=await page.evaluate(()=>listeningReasons.mc02);
    for(const [i,choice] of q.choices.entries()){
      await cards.nth(i).getByText(String.fromCharCode(65+i)+'. '+choice,{exact:true}).waitFor();
      await cards.nth(i).getByText(notes[i]||q.why,{exact:true}).waitFor();
    }
    await reload(); await start.click(); await feedback.getByText('這次答錯了').waitFor();
    await quiz.getByRole('button',{name:'下次再比'}).click();await quiz.waitFor({state:'hidden'});
    assert.deepEqual(await otherRecords(),before);
    await page.evaluate(()=>blankReviews.setReason(blankReviews.key('D','L','seenBlank'),byId.get('md01'),'unsure'));
    await reload(); const afterMark=await otherRecords();
    await start.click();assert.equal(await audio.getAttribute('src'),'audio/mc02.mp3');
    await snapshot();await checks.nth(0).check();await checks.nth(2).check();await radios.last().check();await send.click();
    await feedback.getByText('這次答對了').waitFor();assert.equal(await cards.count(),2);
    assert(!(await feedback.textContent()).includes(q.choices[1]));
    await quiz.getByRole('button',{name:'下次再比'}).click();await quiz.waitFor({state:'hidden'});
    await region.getByText(/下次再比 1 題/).waitFor();await region.getByText(/答對 1 題 · 答錯 0 題/).waitFor();
    await start.click();await checks.nth(0).check();await checks.nth(1).check();await radios.first().check();await send.click();
    await quiz.getByRole('button',{name:'已能分辨'}).click();await quiz.waitFor({state:'hidden'});
    await reload();await region.getByText(/已能分辨 1 題/).waitFor();await region.getByText(/答對 0 題 · 答錯 1 題/).waitFor();
    assert.deepEqual(await otherRecords(),afterMark);
    await start.click();assert.equal(await audio.getAttribute('src'),'audio/md01.mp3');
  }finally{await browser.close()}
});
