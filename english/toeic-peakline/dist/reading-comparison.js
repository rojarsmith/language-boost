const {readingComparison, listeningComparison, comparisonHistory, shortlist} = (() => {
  const labels = {missed:'沒圈到正解',wrong:'圈到但選錯',right:'最後選對'};
  function stage(q,answer) {
    return answer.choice === q.right ? 'right' : answer.pair.includes(q.right) ? 'wrong' : 'missed';
  }
  function optionLabel(q,index,type) {
    return '<label><input type="'+type+'" name="'+(type==='checkbox'?'candidate':'final-choice')+'" value="'+index+'"> '+
      '<span lang="en">'+String.fromCharCode(65+index)+(q.mode==='L' ? '' : '. '+q.choices[index])+'</span></label>';
  }

  function checkedPair(view) {
    return Array.from(view.querySelectorAll('input[name="candidate"]:checked'), input => Number(input.value));
  }

  document.addEventListener('change',event => {
    const input = event.target;
    const view = input.closest('[data-compare-question]');
    if (!view) return;
    const pair = checkedPair(view);
    if (input.name === 'candidate') {
      for (const box of view.querySelectorAll('input[name="candidate"]')) box.disabled = !box.checked && pair.length === 2;
      const finals = view.querySelector('[data-final-choices]');
      const id = view.dataset.compareQuestion;
      const q = byId.get(id) || similarQuestions.find(q=>q.id===id) || stepVerificationQuestions.find(q=>q.id===id);
      finals.hidden = pair.length !== 2;
      finals.querySelector('div').innerHTML = pair.length === 2 ? pair.map(i => optionLabel(q,i,'radio')).join('') : '';
    }
    view.querySelector('button').disabled = !view.querySelector('input[name="final-choice"]:checked');
  });

  function body(q,answer,command = q.mode === 'L' ? 'reply-answer' : 'compare-answer') {
    const listening = q.mode === 'L';
    if (!answer) return '<div data-compare-question="'+q.id+'"><fieldset class="compare-options"><legend>先圈出最猶豫的兩個'+(listening?'回應':'選項')+'</legend>'+
      q.choices.map((_,i) => optionLabel(q,i,'checkbox')).join('')+'</fieldset>'+
      '<fieldset class="compare-options" data-final-choices hidden><legend>從這兩個選項選定答案</legend><div></div></fieldset>'+
      '<button type="button" class="action" data-mock="'+command+'" disabled>送出答案</button></div>';
    const transcript = listening ? '<h4>問句逐字稿</h4><p class="passage" lang="en">'+q.material+'</p><h4>回應逐字稿與理由</h4>' : '';
    const evidence = q.evidence ? '<h4>原文證據</h4><blockquote lang="en">'+q.evidence+'</blockquote>' : '';
    return '<div class="feedback"><h3 tabindex="-1">'+(answer.correct?'這次答對了':'這次答錯了')+'</h3>'+transcript+evidence+comparisonChoices(q,answer)+'</div>';
  }

  function comparisonChoices(q,answer) {
    const indices = new Set([...answer.pair,q.right]);
    return Array.from(indices,i => {
      const reason = q.reasons?.[i] || (q.mode === 'L' && (listeningReasons[q.id][i] || q.why));
      const explanation = reason ? '<p>'+reason+'</p>' : readingExplanation(q,i);
      const label = [i === answer.choice ? '你的選擇' : '', i === q.right ? '正解' : '可排除'].filter(Boolean).join(' · ');
      return '<div class="lesson"><h4>'+label+' · <span lang="en">'+String.fromCharCode(65+i)+'. '+q.choices[i]+'</span></h4>'+
        explanation+'</div>';
    }).join('');
  }

  function readingExplanation(q,i) {
    const [excerpt,reason] = readingEvidence[q.id][i];
    return '<p>原文證據</p><blockquote lang="en">'+excerpt+'</blockquote><p>'+(reason || q.why)+'</p>';
  }

  function validPair(q,pair,choice) {
    return Array.isArray(pair) && pair.length === 2 && pair[0] !== pair[1] && pair.includes(choice) &&
      pair.every(i=>Number.isInteger(i) && q.choices[i] != null);
  }

  function getAnswer(control,q) {
    const view = control.closest('[data-compare-question]');
    const selected = view.querySelector('input[name="final-choice"]:checked');
    const pair = checkedPair(view);
    if (!selected) return null;
    const choice = Number(selected.value);
    return validPair(q,pair,choice) ? {pair,choice} : null;
  }

  function comparisonHistory(recent,questionsFor,disclosure) {
    const groups = [
      {part:2,title:'Part 2 聽力',review:listeningComparison},
      {part:7,title:'Part 7 閱讀',review:readingComparison}
    ];
    const sections = groups.map(({part,title,review}) => {
      const buckets = {missed:[],wrong:[],right:[]};
      for (const exam of recent) {
        questionsFor(exam).forEach((q,index) => {
          if (q.part !== part) return;
          const answer = review.answersFor(exam.id,q.id).findLast(a=>a && validPair(q,a.pair,a.choice));
          if (!answer) return;
          const category = stage(q,answer);
          buckets[category].push({q,answer,form:exam.form,number:index+1,examId:exam.id});
        });
      }
      const counts = Object.entries(buckets).map(([category,rows]) => {
        const count = labels[category]+' '+rows.length+' 題';
        if (!rows.length) return '<p class="meta">'+count+'</p>';
        return disclosure('comparison-'+part+'-'+category)+'<summary>'+count+'</summary>'+rows.map(comparisonRecall).join('')+'</details>';
      }).join('');
      return '<div><h4>'+title+'</h4>'+counts+'</div>';
    }).join('');
    return '<section id="comparison-history"><h3>看出卡在哪一步</h3><p class="meta">每題採計最近一次送出的比較。</p>'+
      '<div class="outcome-sections">'+sections+'</div></section>';
  }

  function comparisonRecall({q,answer,form,number,examId}) {
    const letter = i => String.fromCharCode(65+i);
    const prompt = q.mode === 'L' ? '<audio class="audio" controls preload="none" aria-label="'+form+' 卷第 '+number+' 題原音" src="audio/'+q.id+'.mp3"></audio><p lang="en">'+q.material+'</p>' :
      '<p lang="en">'+q.prompt+'</p>';
    return '<article class="outcome-group"><h5>'+form+' 卷 · 第 '+number+' 題</h5>'+prompt+
      '<p>當時圈選：'+answer.pair.map(letter).join('、')+'　最後答案：'+letter(answer.choice)+'</p>'+comparisonChoices(q,answer)+
      similarPractice.panel(q,examId,stage(q,answer))+'</article>';
  }
  const common = {later:'下次再比', understood:'已能分辨', verb:'比較', body, getAnswer};
  return {
    comparisonHistory,
    shortlist:{labels,stage,body,getAnswer},
    readingComparison:createQuestionReview({...common, part:7, prefix:'peakline-reading-comparison-v1:', command:'compare',
      title:'比較最後猶豫的兩個選項', heading:'讀懂但選不出，比較 Part 7 選項'}),
    listeningComparison:createQuestionReview({...common, part:2, prefix:'peakline-listening-comparison-v1:', command:'reply',
      title:'比較兩個可能的回應', heading:'聽懂但選不出，比較 Part 2 回應'})
  };
})();
