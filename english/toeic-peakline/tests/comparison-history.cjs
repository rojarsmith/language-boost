const assert = require('node:assert/strict');
const {test} = require('node:test');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const url = process.env.PEAKLINE_URL || pathToFileURL(resolve(__dirname,'../dist/index.html')).href;

test('latest submitted shortlist per original question has read-only evidence and keeps retry priority',async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE});
  try {
    const page=await browser.newPage({viewport:{width:320,height:800}});
    await page.goto(url+'#mock');
    const saved=await page.evaluate(()=>{
      function paper(form,id){
        const qs=mockQuestions.filter(q=>q.id.startsWith('m'+form.toLowerCase()));
        const blanks=[0,1,10,11];
        return {form,id,started:1,finished:2,opened:blanks,choices:qs.map((q,i)=>blanks.includes(i)?null:q.right)};
      }
      function comparison(attempt,id,outcomes,understanding){
        const q=byId.get(id), wrong=q.choices.map((_,i)=>i).filter(i=>i!==q.right);
        const answers=outcomes.map(outcome=>{
          const pair=outcome==='missed'?wrong.slice(0,2):[wrong[0],q.right];
          const choice=outcome==='right'?q.right:wrong[0];
          return {pair,choice,correct:choice===q.right};
        });
        const review=q.mode==='L'?listeningComparison:readingComparison;
        localStorage.setItem(review.prefix+encodeURIComponent(attempt)+':'+id,JSON.stringify({
          answers,understanding,rated:understanding?answers.length:0
        }));
        return {...q,...answers.at(-1)};
      }
      const short={id:'short',kind:'short',started:1,finished:2,choices:[null],
        focusChecks:[{type:shortQuestions[0].focusType,questionId:shortQuestions[0].id,drillId:'check'}]};
      localStorage.setItem('peakline-timed-mock-v1',JSON.stringify({active:null,results:[
        short,paper('C','retake'),paper('D','D'),paper('C','first:C'),paper('B','B'),paper('A','old')]}));
      const listen=comparison('first:C','mc02',['right','wrong','missed'],'later');
      const read=comparison('D','md11',['wrong','right'],null); // submitted without a self-rating
      comparison('D','md01',['wrong'],'understood');
      comparison('B','mb01',['right'],'understood');
      comparison('B','mb11',['wrong'],'later');
      comparison('B','mb12',['wrong'],'understood');
      for (const [attempt,q] of [['retake','mc01'],['old','ma11'],['short','mc02']]) comparison(attempt,q,['missed'],'later');
      // Only the deferred question and a newer, never-compared question remain marked.
      for (const [attempt,id,reason] of [['first:C','mc02','unsure'],['D','md02','unsure'],['D','md11','time']]){
        const q=byId.get(id);
        localStorage.setItem(blankReviews.key(attempt,q.mode,'seenBlank'),JSON.stringify({
          started:true,index:1,responses:[{id,choice:q.right,correct:true}],reasons:{[id]:reason}
        }));
      }
      return {listen,read,evidence:readingEvidence[read.id][read.choice][0]};
    });
    const reload=async()=>{await page.reload();await page.locator('#blank-outcomes > summary').click()};
    const history=page.locator('#comparison-history');
    const subject=part=>history.locator('.outcome-sections > div').filter({has:page.getByRole('heading',{name:part})});
    const listening=subject('Part 2 聽力'), reading=subject('Part 7 閱讀');
    const counts=async (region,values)=>{
      for(const [i,label] of ['沒圈到正解','圈到但選錯','最後選對'].entries()){
        await region.getByText(label+' '+values[i]+' 題',{exact:true}).waitFor();
      }
    };
    const storage=()=>page.evaluate(()=>({...localStorage}));
    await reload();
    await counts(listening,[1,1,1]); await counts(reading,[0,2,1]);
    const before=await storage();
    const letters=a=>a.pair.map(i=>String.fromCharCode(65+i)).join('、');
    const choice=a=>String.fromCharCode(65+a.choice);
    for(const [region,label,q] of [[listening,'沒圈到正解',saved.listen],[reading,'最後選對',saved.read]]){
      await region.getByText(label+' 1 題',{exact:true}).press('Enter');
      await region.getByText('當時圈選：'+letters(q)+'　最後答案：'+choice(q),{exact:true}).waitFor();
    }
    const audio=listening.locator('details[open] audio');
    assert.equal(await audio.getAttribute('src'),'audio/mc02.mp3');
    assert(await audio.evaluate(async a=>{await a.play();a.pause();return a.duration>0}));
    await reading.getByText(saved.evidence,{exact:true}).first().waitFor();
    await reading.getByText('圈到但選錯 2 題',{exact:true}).click();
    assert.equal(await reading.locator('#comparison-7-wrong article').count(),2);
    assert.deepEqual(await storage(),before);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));

    // Re-submit the deferred item. Its old count moves as soon as the answer is saved.
    await page.locator('#reply-start').click();
    const quiz=page.getByRole('dialog');
    assert.equal(await quiz.locator('audio').getAttribute('src'),'audio/mc02.mp3');
    const right=saved.listen.right, other=saved.listen.pair[0];
    await quiz.getByRole('checkbox').nth(other).check();
    await quiz.getByRole('checkbox').nth(right).check();
    await quiz.getByRole('radio',{name:String.fromCharCode(65+right),exact:true}).check();
    await quiz.getByRole('button',{name:'送出答案'}).click();
    await quiz.getByText('這次答對了',{exact:true}).waitFor();
    await page.keyboard.press('Escape');
    await counts(listening,[0,1,2]); await counts(reading,[0,2,1]);
    await reload(); await counts(listening,[0,1,2]);
    const after=await storage();
    for(const key of Object.keys(before).filter(k=>!k.startsWith('peakline-listening-comparison-v1:'))){
      assert.equal(after[key],before[key]);
    }
  } finally {await browser.close()}
});
