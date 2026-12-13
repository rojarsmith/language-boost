'use strict';
// Shared progress contains curriculum identifiers and scheduling data only.
const coachPlan = (() => {
  const key = 'peakline:coach:v1';
  const gaps = [1,3,7,14];
  const roles = ['Emily','Jessica','Victoria'];
  const skills = {
    past:['過去式','What did you learn yesterday?', 'What did you do last weekend?', 'What did your team finish yesterday?'],
    agreement:['主詞與動詞一致','What does your best friend do every morning?', 'What does your favorite singer do on stage?', 'What does our supplier provide?'],
    articles:['冠詞','Introduce a new object, then describe the same object again.', 'Tell me about a gift you want and where we can buy it.', 'Introduce a new product, then describe the product.'],
    prepositions:['時間與地點介系詞','When and where does your next class start?', 'When and where should we meet for dinner?', 'Give me the day, time and location of the client meeting.'],
    plural:['可數與不可數名詞','What supplies do two students need for class?', 'What should we pack for three days away?', 'How many people and how much equipment do we need?'],
    verb_form:['動詞接法','What do you enjoy doing and hope to learn?', 'What do you feel like doing after dinner?', 'What do you plan to deliver and what should we avoid doing?'],
    word_order:['英文語序','Tell me how much you like studying English.', 'How much do you like our favorite café?', 'How often does your team really need to meet?'],
    tense:['時態選擇','How long have you studied English?', 'What have you been doing lately?', 'What have we completed so far this month?'],
    collocation:['動詞與名詞搭配','Use the word decision to describe a recent choice.', 'Use the word plans to suggest a weekend together.', 'Use the word progress to describe our project.'],
    requests:['委婉請求','Ask me politely to explain a new word again.', 'Ask me gently to change our travel dates.', 'Ask a client politely for two more days.'],
    phrasing:['自然口語','How would you tell a classmate that you did not understand?', 'How would you invite me to dinner in a casual way?', 'How would you politely disagree with a colleague?'],
    grammar:['完整英文句型','In one complete sentence, explain why you study English.', 'In a full sentence, tell me why you like this place.', 'Explain the project delay in one complete sentence.']
  };
  function day(offset=0,now=new Date()) {
    const date = new Date(now);
    date.setDate(date.getDate()+offset);
    return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  }
  function question(id,item) {
    const index = roles.indexOf(item.next);
    const context = [
      ['Imagine we are in class.','Imagine we are in a conversation club.'],
      ['Imagine we are on a walk.','Imagine we are catching up over brunch.'],
      ['We are in a team meeting.','You are briefing a new colleague.']
    ][index][Math.floor(item.attempts/3)%2];
    return context+' '+skills[id][index+1];
  }
  function update(bank,report,now=new Date()) {
    const {role,target,fixes,outcome} = report;
    const counts = {};
    for (const {skill} of fixes) counts[skill]=(counts[skill]||0)+1;
    const rotate = roles[(roles.indexOf(role)+1)%roles.length];
    const reviewed = target && bank[target.id];
    const current = reviewed && reviewed.version===target.version && reviewed.due && reviewed.due<=day(0,now);
    if (current && outcome!=='unclear') {
      const pass = outcome==='pass';
      reviewed.step = pass ? reviewed.step+1 : 0;
      reviewed.attempts++;
      reviewed.next = rotate;
      reviewed.due = reviewed.step===gaps.length ? null : day(gaps[reviewed.step],now);
      reviewed.version = report.id;
      reviewed.last = pass ? 'pass' : 'retry';
    }
    for (const [id,n] of Object.entries(counts)) {
      if (id===target?.id) {
        if (current && outcome==='retry') reviewed.count += n;
        continue;
      }
      const item = bank[id] ||= {count:0,attempts:0};
      item.count += n;
      item.next = rotate;
      item.due = day(1,now);
      item.step = 0;
      item.version = report.id;
      item.last = 'retry';
    }
    return Boolean(current);
  }
  return {day,key,skills,question,update,gaps};
})();
if (typeof module!=='undefined') module.exports=coachPlan;
