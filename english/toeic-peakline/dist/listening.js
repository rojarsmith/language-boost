(async function () {
  'use strict';
  const notice=document.getElementById('notice');
  const library=document.getElementById('library');
  const practice=document.getElementById('practice');
  const nowtext=document.getElementById('nowtext');
  async function request(path,body,signal) {
    const response=await fetch('/studio/listening'+path,{
      method:'POST',headers:{'X-Peakline':'studio','Content-Type':'application/json'},
      body:JSON.stringify(body),signal
    });
    if(!response.ok) throw Error('讀取教材失敗');
    return response;
  }
  let sets;
  try {sets=await (await request('',{})).json()}
  catch {notice.textContent='無法讀取教材，請先啟動本機 Peakline 服務。';return}
  shadowUI.init(sets);
  if(!sets.length) {
    notice.textContent='請先製作第一份私人教材。';
    document.getElementById('maker').open=true;
    document.querySelector('.layout').hidden=true;
    return;
  }
  for(const item of sets) library.add(new Option(item.title,item.id));
  const selected=new URLSearchParams(location.search).get('set');
  const D=sets.find(item=>item.id===selected)||sets[0];
  library.value=D.id;
  library.onchange=()=>location.assign('listening.html?set='+encodeURIComponent(library.value));
  notice.textContent=D.sections.length+' 個段落 · '+D.lines.length+' 句 · 僅在本機練習';
  const loadingNotice=notice.textContent;
  let download,objectURL;
  var KINDS = D.kinds || [['normal', '正常'], ['slow', '慢速'], ['phone', '電話音質'], ['roleplay', '對答練習']];
  var SUBS = [['en', '英文'], ['zh', '中文'], ['both', '中英'], ['none', '隱藏']];
  var RATES = [0.75, 0.9, 1, 1.1];
  var NAME = { C: D.caller || '對方', Y: '你' };
  var ALL = '00-all';
  var PREFIX = 'peakline:practice.' + D.id + '.';

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(PREFIX + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  function firstSection(k) {
    if (D.tracks[k][ALL]) return ALL;
    for (var i = 0; i < D.sections.length; i++) if (D.tracks[k][D.sections[i].name]) return D.sections[i].name;
    return null;
  }
  function secLabel(s) {
    var m = /^(\d+)[-_ ]/.exec(s.name);
    return (m ? m[1] + '　' : '') + (s.zh || s.title);
  }
  var kind = store.get('kind', KINDS[0][0]);
  var sec = store.get('section', ALL);
  var sub = store.get('sub', 'none');
  var rate = store.get('rate', 1);
  var pauseEach = store.get('pauseEach', false);
  if (!D.tracks[kind]) kind = KINDS[0][0];
  if (!D.tracks[kind][sec]) sec = firstSection(kind);
  const jump=new URLSearchParams(location.search).get('line');
  if(jump!==null && D.lines[Number(jump)]){
    const target=D.sections[D.lines[Number(jump)].s].name;
    if(!D.tracks[kind][target]) kind=KINDS[0][0];
    sec=target;
    store.set('section',sec);
    store.set('kind',kind);
  }
  if (RATES.indexOf(rate) < 0) rate = 1;

  var track = null, starts = [], pauseById = {}, onMeta = null;
  var cur = -1, curPause = null, loop = false, loopIdx = -1, pausedFor = -1;
  var revealed = {}, hint = false, rows = [], countdownEl = null;
  var audio = new Audio();
  ambience.attach(audio);
  audio.preload = 'auto';
  const take=document.getElementById('take');
  const record=document.getElementById('record');
  const compare=document.getElementById('compare');
  const feedback=document.getElementById('record-status');
  const analysis=shadowUI.connect(D,()=>{audio.pause();take.pause()});
  let recorder,recordTimer,comparing=false,recordedIndex=-1,generation=0;
  function stopRecording() {
    clearTimeout(recordTimer);
    if(recorder?.state==='recording') recorder.stop();
    recorder?.stream.getTracks().forEach(t=>t.stop());
    record.textContent='錄下跟讀';
  }
  record.onclick=async()=>{
    if(recorder?.state==='recording') return stopRecording();
    audio.pause();
    take.pause();
    comparing=false;
    const target=Math.max(cur,0),ticket=++generation;
    const line=track.cues[target][0];
    analysis.reset();
    record.disabled=true;
    feedback.textContent='等待麥克風授權…';
    let stream;
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(generation!==ticket) {stream.getTracks().forEach(t=>t.stop());return}
      audio.pause();
      recorder=new MediaRecorder(stream);
      const chunks=[];
      recorder.ondataavailable=e=>chunks.push(e.data);
      recorder.onstop=()=>{
        if(generation!==ticket) return;
        if(take.src) URL.revokeObjectURL(take.src);
        const blob=new Blob(chunks,{type:chunks[0]?.type});
        take.src=URL.createObjectURL(blob);
        take.hidden=false;
        recordedIndex=target;
        compare.disabled=false;
        feedback.textContent='已錄下第 '+(target+1)+' 句。比對時會先播原句，再播你的聲音。';
        analysis.ready(blob,line);
      };
      recorder.start();
      record.textContent='停止錄音';
      compare.disabled=true;
      feedback.textContent='正在錄音，說完請按停止。';
      recordTimer=setTimeout(stopRecording,40000);
    } catch {
      stream?.getTracks().forEach(t=>t.stop());
      feedback.textContent='無法錄音，請確認瀏覽器允許使用麥克風。';
    } finally {if(generation===ticket) record.disabled=false}
  };
  compare.onclick=()=>{
    take.pause();
    comparing=true;
    audio.currentTime=track.cues[recordedIndex][1];
    audio.play().catch(()=>{comparing=false;feedback.textContent='無法播放原句。'});
  };
  take.onplay=()=>{comparing=false;audio.pause();stopRecording()};
  function finishComparison() {
    comparing=false;
    audio.pause();
    take.currentTime=0;
    take.play().catch(()=>{feedback.textContent='請按播放鍵聆聽跟讀。'});
  }

  function el(parent, tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function fmt(t) {
    if (!isFinite(t)) t = 0;
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  document.title = D.title + ' · 聽力練習';
  document.getElementById('title').textContent = D.title;
  document.getElementById('subtitle').textContent = D.note ||
    NAME.C + '：英國口音　你：美國口音　' + NAME.C + ' 的台詞是練習稿，實際通話不一定這樣說。';

  function segment(box, items, get, set) {
    var buttons = items.map(function (it) {
      var b = el(box, 'button', '', it[1]);
      b.type = 'button';
      b.addEventListener('click', function () { set(it[0]); refresh(); b.blur(); });
      return b;
    });
    function refresh() {
      buttons.forEach(function (b, i) { b.setAttribute('aria-pressed', String(items[i][0] === get())); });
    }
    refresh();
    return refresh;
  }

  var refreshKinds = segment(document.getElementById('kinds'), KINDS, function () { return kind; }, setKind);
  var refreshSubs = segment(document.getElementById('subs'), SUBS, function () { return sub; }, setSub);
  segment(document.getElementById('rates'), RATES.map(function (r) { return [r, r + '×']; }), function () { return rate; }, function (r) {
    rate = r; store.set('rate', r); audio.playbackRate = r;
  });

  var sectionSel = document.getElementById('section');
  function fillSections() {
    sectionSel.innerHTML = '';
    if (D.tracks[kind][ALL]) el(sectionSel, 'option', '', '全部').value = ALL;
    D.sections.forEach(function (s) {
      if (!D.tracks[kind][s.name]) return;
      el(sectionSel, 'option', '', secLabel(s)).value = s.name;
    });
    sectionSel.value = sec;
  }
  sectionSel.addEventListener('change', function () {
    sec = sectionSel.value; store.set('section', sec); loadTrack(null, !audio.paused); sectionSel.blur();
  });

  var loopBox = document.getElementById('loop');
  var pauseBox = document.getElementById('pauseEach');
  pauseBox.checked = pauseEach;
  loopBox.addEventListener('change', function () { setLoop(loopBox.checked); loopBox.blur(); });
  pauseBox.addEventListener('change', function () { pauseEach = pauseBox.checked; store.set('pauseEach', pauseEach); pausedFor = -1; pauseBox.blur(); });
  function setLoop(on) {
    loop = on; loopBox.checked = on;
    loopIdx = on ? Math.max(cur, 0) : -1;
  }

  function setKind(k) {
    var keep = (track && cur >= 0) ? track.cues[cur][0] : null;
    kind = k; store.set('kind', k);
    if (!D.tracks[kind][sec]) { sec = firstSection(kind); store.set('section', sec); }
    fillSections();
    loadTrack(keep, !audio.paused);
  }
  function setSub(s) {
    sub = s; store.set('sub', s); hint = false;
    renderList(); renderNow();
  }

  async function loadTrack(keepId, resume) {
    generation++;
    comparing=false;
    stopRecording();
    recorder=null;
    take.pause();
    if(take.src) URL.revokeObjectURL(take.src);
    take.removeAttribute('src');
    take.hidden=record.disabled=compare.disabled=true;
    analysis.reset();
    feedback.textContent='最長 40 秒，跟讀錄音不寫入磁碟。';
    audio.pause();
    download?.abort();
    download=new AbortController();
    const signal=download.signal;
    if(objectURL) URL.revokeObjectURL(objectURL);
    practice.disabled=true;
    notice.textContent='正在準備音檔…';
    track = D.tracks[kind][sec];
    pauseById = {};
    track.pauses.forEach(function (p) { pauseById[p[0]] = p; });
    starts = track.cues.map(function (c) { return pauseById[c[0]] ? pauseById[c[0]][1] : c[1]; });
    cur = -1; curPause = null; pausedFor = -1; revealed = {}; hint = false;
    if (loop) setLoop(false);
    if (onMeta) audio.removeEventListener('loadedmetadata', onMeta);
    onMeta = function () {
      audio.removeEventListener('loadedmetadata', onMeta);
      onMeta = null;
      audio.playbackRate = rate;
      seek.max = audio.duration;
      if (keepId != null) {
        for (var i = 0; i < track.cues.length; i++) {
          if (track.cues[i][0] === keepId) { audio.currentTime = starts[i]; break; }
        }
      }
      if (resume) audio.play();
      tick();
    };
    audio.addEventListener('loadedmetadata', onMeta);
    try {
      const blob=await (await request('/clip',{library:D.id,file:track.file},signal)).blob();
      if(signal.aborted) return;
      audio.src=objectURL=URL.createObjectURL(blob);
      renderList(); renderNow();
      notice.textContent=loadingNotice;
      practice.disabled=record.disabled=false;
    } catch {
      if(!signal.aborted) notice.textContent='無法開啟音檔，請確認教材已產生。';
    }
  }

  function indexAt(t) {
    var i = -1;
    for (var k = 0; k < starts.length; k++) { if (starts[k] <= t + 0.02) i = k; else break; }
    return i;
  }
  function pauseAt(t) {
    for (var k = 0; k < track.pauses.length; k++) {
      var p = track.pauses[k];
      if (t >= p[1] && t < p[2]) return p;
    }
    return null;
  }

  // The speaker's name, or for an unlabelled real recording the time the sentence starts.
  function whoEl(parent, ln, i) {
    if (ln.w) el(parent, 'div', 'who ' + ln.w, NAME[ln.w]);
    else el(parent, 'div', 'who t', (ln.speaker?'講者 '+ln.speaker+' · ':'')+fmt(track.cues[i][1]));
  }

  function textBlock(parent, ln, mode) {
    if (mode === 'en' || mode === 'both') el(parent, 'div', 'en', ln.en);
    if (mode === 'zh' || (mode === 'both' && ln.zh)) el(parent, 'div', 'zh', ln.zh || ln.en);  // untranslated: English once
  }

  function renderNow() {
    var box = nowtext;
    box.innerHTML = '';
    countdownEl = null;
    document.getElementById('now').classList.toggle('turn', !!curPause);
    if (curPause) {
      var ans = D.lines[curPause[0]];
      el(box, 'div', 'turnmsg', '輪到你回答');
      countdownEl = el(box, 'div', 'time', '');
      if (hint) {
        textBlock(box, ans, sub === 'none' ? 'both' : sub);
      } else {
        var h = el(box, 'button', 'linkbtn', '看參考答案');
        h.type = 'button';
        h.addEventListener('click', function () { hint = true; renderNow(); });
      }
      return;
    }
    if (cur < 0) {
      el(box, 'div', 'muted', '按「播放」開始。字幕預設隱藏：先用聽的，聽完再看。');
      return;
    }
    var ln = D.lines[track.cues[cur][0]];
    whoEl(box, ln, cur);
    var mode = (sub === 'none' && revealed[cur]) ? 'both' : sub;
    if (mode === 'none') {
      el(box, 'div', 'muted', '字幕已隱藏，先用聽的。');
      var b = el(box, 'button', 'linkbtn', '看這句字幕');
      b.type = 'button';
      var idx = cur;
      b.addEventListener('click', function () { revealed[idx] = true; renderNow(); renderRow(idx); });
    } else {
      textBlock(box, ln, mode);
      if (ln.phrase && mode==='both') el(box,'p','phrase',ln.phrase+' · '+ln.meaning);
      if (ln.suggestion && mode!=='zh') el(box,'p','muted','校對建議 · '+ln.suggestion);
    }
  }

  function renderRow(i) {
    var row = rows[i];
    var ln = D.lines[track.cues[i][0]];
    row.innerHTML = '';
    whoEl(row, ln, i);
    var body = el(row, 'button', 'sentence');
    body.type='button';
    body.setAttribute('aria-label','播放第 '+(i+1)+' 句');
    var shown = sub !== 'none' || revealed[i];
    if (shown) textBlock(body, ln, sub === 'none' ? 'both' : sub);
    else el(body, 'div', 'dots', '• • • • •');
    if (sub === 'none') {
      var eye = el(row, 'button', 'eye', revealed[i] ? '隱藏' : '顯示');
      eye.type = 'button';
      eye.addEventListener('click', function (e) {
        e.stopPropagation();
        if (revealed[i]) delete revealed[i]; else revealed[i] = true;
        renderRow(i);
        if (i === cur) renderNow();
      });
    } else {
      el(row, 'span', '');
    }
  }

  function renderList() {
    var list = document.getElementById('list');
    list.innerHTML = '';
    rows = [];
    var lastSec = -1;
    track.cues.forEach(function (c, i) {
      var ln = D.lines[c[0]];
      if (ln.s !== lastSec) {
        var s = D.sections[ln.s];
        el(list, 'div', 'sechead', secLabel(s));
        lastSec = ln.s;
      }
      var row = el(list, 'div', 'row');
      row.addEventListener('click', function () { goTo(i); });
      rows.push(row);
      renderRow(i);
    });
    highlight(false);
  }

  function highlight(scroll) {
    rows.forEach(function (r, i) { r.classList.toggle('cur', i === cur); });
    if (scroll && cur >= 0 && rows[cur]) {
      const list=document.getElementById('list');
      const row=rows[cur].getBoundingClientRect(), bounds=list.getBoundingClientRect();
      if(row.top<bounds.top || row.bottom>bounds.bottom) list.scrollTop+=row.top-bounds.top-list.clientHeight/3;
    }
  }

  function goTo(i) {
    if (!track || !track.cues.length) return;
    comparing=false;
    i = Math.max(0, Math.min(track.cues.length - 1, i));
    audio.currentTime = starts[i];
    pausedFor = cur===i ? -1 : cur;
    if (loop) loopIdx = i;
    audio.play();
    tick();
  }

  var playBtn = document.getElementById('play');
  function togglePlay() { comparing=false; if (audio.paused) {ambience.beforePlay();audio.play()} else audio.pause(); }
  playBtn.addEventListener('click', function () { togglePlay(); playBtn.blur(); });
  document.getElementById('prev').addEventListener('click', function (e) { goTo(cur - 1); e.currentTarget.blur(); });
  document.getElementById('next').addEventListener('click', function (e) { goTo(cur + 1); e.currentTarget.blur(); });
  document.getElementById('again').addEventListener('click', function (e) { goTo(Math.max(cur, 0)); e.currentTarget.blur(); });
  audio.addEventListener('play', function () { take.pause();stopRecording();playBtn.textContent = '⏸ 暫停'; });
  audio.addEventListener('pause', function () { playBtn.textContent = '▶ 播放'; });
  audio.addEventListener('error', function () {
    nowtext.innerHTML = '';
    el(nowtext, 'p', 'error', '無法載入音檔：' + track.file);
  });

  var seek = document.getElementById('seek');
  var timeEl = document.getElementById('time');
  seek.addEventListener('input', function () { comparing=false;audio.currentTime = Number(seek.value); pausedFor = -1; tick(); });

  function tick() {
    if (!track) return;
    var t = audio.currentTime;
    if(comparing && t>=track.cues[recordedIndex][2]) return finishComparison();
    if (!comparing && loop && loopIdx >= 0 && !audio.paused) {
      var lc = track.cues[loopIdx];
      if (t >= Math.min(lc[2]+0.35,starts[loopIdx+1]??Infinity) || t < starts[loopIdx] - 0.5) { audio.currentTime = starts[loopIdx]; t = starts[loopIdx]; }
    }
    if(!comparing && pauseEach && !loop && !audio.paused && cur>=0 && pausedFor!==cur &&
        t>=track.cues[cur][2] && t-track.cues[cur][2]<0.25) {
      pausedFor=cur;
      audio.pause();
      audio.currentTime=Math.max(starts[cur],track.cues[cur][2]-0.03);
      return;
    }
    var i = indexAt(t);
    if (!comparing && pauseEach && !loop && !audio.paused && i >= 0 && t >= track.cues[i][2] && pausedFor !== i) {
      pausedFor = i;
      audio.pause();
    }
    var p = pauseAt(t);
    if (i !== cur || p !== curPause) {
      cur = i; curPause = p; hint = false;
      renderNow(); highlight(true);
    }
    if (curPause && countdownEl) countdownEl.textContent = '還有 ' + Math.max(0, Math.ceil(curPause[2] - t)) + ' 秒，之後播放參考答案';
    if (document.activeElement !== seek) seek.value = t;
    timeEl.textContent = fmt(t) + ' / ' + fmt(audio.duration);
  }
  audio.addEventListener('ended',()=>{if(comparing) finishComparison();else if(loop && loopIdx>=0) goTo(loopIdx)});
  audio.addEventListener('timeupdate', tick);
  setInterval(function () { if (!audio.paused) tick(); }, 50);

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = e.target && e.target.tagName;
    if (e.key===' ' && ['BUTTON','INPUT','SUMMARY','A'].includes(tag)) return;
    if (['SELECT','INPUT','AUDIO','TEXTAREA'].includes(tag)) return;
    var k = e.key;
    if (k === ' ') { e.preventDefault(); togglePlay(); }
    else if (k === 'ArrowLeft') { e.preventDefault(); goTo(cur - 1); }
    else if (k === 'ArrowRight') { e.preventDefault(); goTo(cur + 1); }
    else if (k === 'r' || k === 'R') goTo(Math.max(cur, 0));
    else if (k === 'l' || k === 'L') setLoop(!loop);
    else if (k === 'p' || k === 'P') { pauseBox.checked = !pauseBox.checked; pauseBox.dispatchEvent(new Event('change')); }
    else if (k >= '1' && k <= '4') { setSub(SUBS[Number(k) - 1][0]); refreshSubs(); }
  });

  practice.onclick=()=>{
    audio.pause();
    let index=Math.max(0,cur);
    while(index>0 && D.lines[track.cues[index][0]].w==='Y') index--;
    const line=D.lines[track.cues[index][0]];
    try {
      sessionStorage.setItem('peakline:interview',JSON.stringify({
        text:line.en.slice(0,600),set:D.id,section:sec,id:track.cues[index][0]
      }));
      location.assign('studio.html?interview=1');
    } catch {notice.textContent='請允許瀏覽器使用工作階段儲存空間。'}
  };
  window.addEventListener('pagehide',()=>{generation++;stopRecording();audio.pause();take.pause()});
  fillSections();
  refreshKinds();
  const resume=new URLSearchParams(location.search).get('line');
  loadTrack(resume===null?null:Number(resume),false);
})();
