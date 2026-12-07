const readingComparison = (() => {
  function optionLabel(q,index,type) {
    return '<label><input type="'+type+'" name="'+(type==='checkbox'?'candidate':'final-choice')+'" value="'+index+'"> '+
      '<span lang="en">'+String.fromCharCode(65+index)+'. '+q.choices[index]+'</span></label>';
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
      const q = byId.get(view.dataset.compareQuestion);
      finals.hidden = pair.length !== 2;
      finals.querySelector('div').innerHTML = pair.length === 2 ? pair.map(i => optionLabel(q,i,'radio')).join('') : '';
    }
    view.querySelector('button').disabled = !view.querySelector('input[name="final-choice"]:checked');
  });

  function body(q,answer) {
    if (!answer) return '<div data-compare-question="'+q.id+'"><fieldset class="compare-options"><legend>先圈出最猶豫的兩個選項</legend>'+
      q.choices.map((_,i) => optionLabel(q,i,'checkbox')).join('')+'</fieldset>'+
      '<fieldset class="compare-options" data-final-choices hidden><legend>從這兩個選項選定答案</legend><div></div></fieldset>'+
      '<button type="button" class="action" data-mock="compare-answer" disabled>送出答案</button></div>';
    const indices = new Set([...answer.pair,q.right]);
    const comparisons = Array.from(indices,i => {
      const [excerpt,reason] = readingEvidence[q.id][i];
      const label = [i === answer.choice ? '你的選擇' : '', i === q.right ? '正解' : '可排除'].filter(Boolean).join(' · ');
      return '<div class="lesson"><h4>'+label+' · <span lang="en">'+String.fromCharCode(65+i)+'. '+q.choices[i]+'</span></h4>'+
        '<p>原文證據</p><blockquote lang="en">'+excerpt+'</blockquote><p>'+ (reason || q.why)+'</p></div>';
    }).join('');
    return '<div class="feedback"><h3 tabindex="-1">'+(answer.correct?'這次答對了':'這次答錯了')+'</h3>'+comparisons+'</div>';
  }

  return createReadingReview({
    prefix:'peakline-reading-comparison-v1:', command:'compare', title:'比較最後猶豫的兩個選項',
    heading:'讀懂但選不出，比較 Part 7 選項', later:'下次再比', understood:'已能分辨', verb:'比較', body,
    getAnswer(control,q) {
      const view = control.closest('[data-compare-question]');
      const selected = view.querySelector('input[name="final-choice"]:checked');
      const pair = checkedPair(view);
      if (!selected || pair.length !== 2 || pair[0] === pair[1] || pair.some(i=>!Number.isInteger(i) || q.choices[i] == null)) return null;
      const choice = Number(selected.value);
      return pair.includes(choice) ? {pair,choice} : null;
    }
  });
})();
