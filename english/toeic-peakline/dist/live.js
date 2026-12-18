'use strict';
const call = byId('call');
let session;

function interrupt(s) {
  opener?.abort();
  s.turn?.abort();
  s.turn = null;
  s.gate = null;
  for (const source of s.playing) source.stop();
  s.playing.clear();
}

function hangup(message='對話已結束，麥克風已關閉。',leaving=false) {
  const s = session;
  if (!s) return;
  session = null;
  turnControls(null);
  interrupt(s);
  s.mic?.port.close();
  s.stream?.getTracks().forEach(track=>track.stop());
  ambience.stop();
  s.ctx.close();
  call.textContent = '開始免按鍵對話';
  call.setAttribute('aria-pressed','false');
  document.body.classList.remove('live');
  send.form.hidden = player.hidden = false;
  updateHelp();
  if(leaving&&immersion.saved)return;
  coach.end(true);
  if (historyLines.length>1) reset();
  lock(false,message);
}

const pace = byId('pace'), hold = byId('hold'), doneSpeaking = byId('done-speaking');
const draft = byId('draft-speech');
const preference = 'peakline:turn-pace:v1';
try {
  const saved = localStorage.getItem(preference);
  if (['adaptive','patient','quick'].includes(saved)) pace.value = saved;
} catch { /* Use the default when browser storage is unavailable. */ }
pace.onchange = () => {
  try { localStorage.setItem(preference,pace.value); } catch {}
  updateHelp();
};

function turnControls(s) {
  const repeat=byId('repeat-live');
  repeat.hidden=!s;
  repeat.disabled=!s||!!s.clip||!!s.held||!s.mic;
  hold.hidden = doneSpeaking.hidden = !s;
  hold.disabled = !s || !!s.clip?.full;
  hold.textContent = s?.held ? '恢復自動接話' : '我還在想';
  hold.setAttribute('aria-pressed',String(!!s?.held));
  doneSpeaking.disabled = !s?.clip;
  draft.textContent = s?.clip?.text || '';
  draft.hidden = !draft.textContent;
}

function thinking() {
  statusLine.textContent = '我會等你繼續說。已經講完時可按「我說完了」。';
}

function updateHelp() {
  const hint = {adaptive:'依句意和停頓調整等待時間。',patient:'完整句也至少等 1.6 秒。',quick:'完整句優先快速回應。'};
  byId('call-help').textContent = hint[pace.value]+(session
    ? '麥克風開啟中，可直接插話。'
    : '可說「Let me think」讓 AI 等你繼續。選 VoiceDesign 可套用口音，建議戴耳機。');
}
updateHelp();

hold.onclick = () => {
  const s = session;
  if (!s) return;
  s.held = !s.held;
  if (s.held) {
    interrupt(s);
    thinking();
  } else {
    statusLine.textContent = '正在聆聽，請直接說英文。';
    if (s.clip && s.quiet>=18) preview(s);
  }
  turnControls(s);
};

doneSpeaking.onclick = () => {
  const s = session;
  if (!s?.clip) return;
  interrupt(s);
  s.quiet = Math.max(18,s.quiet);
  s.held = false;
  turnControls(s);
  preview(s,true);
};

// Network reads may split a little-endian PCM sample anywhere, including mid-byte.
async function playStream(s,signal,line,tone,commit,started=0,pausedAt=null,staged=null) {
  if (!commit) statusLine.textContent = person.name+' 正在準備語音，首次載入約需半分鐘。';
  const delivery = mood.value==='auto' ? tone : mood.value;
  const body = await (staged||post('stream',{engine:'fixed',voice:person.voice,text:line,mood:delivery,...s.accent},signal));
  let next = 0, carry = null;
  for await (const bytes of body) {
    if (signal.aborted) return;
    let data = bytes;
    if (carry !== null) {
      data = new Uint8Array(bytes.length+1);
      data[0] = carry;
      data.set(bytes,1);
    }
    carry = data.length%2 ? data.at(-1) : null;
    const count = Math.floor(data.length/2);
    if (!count) continue;
    if (!next && commit) {
      // If a new onset is being confirmed, do not commit the old reply yet.
      if (s.resuming) {
        await new Promise(resolve=>{
          s.gate = () => {if (!s.resuming) resolve()};
          signal.addEventListener('abort',resolve,{once:true});
        });
        if (signal.aborted) return;
        s.gate=null;
      }
      commit();
    }
    const view = new DataView(data.buffer,data.byteOffset,data.byteLength);
    const buffer = s.ctx.createBuffer(1,count,24000);
    const channel = buffer.getChannelData(0);
    for (let i=0;i<count;i++) channel[i] = view.getInt16(i*2,true)/32768;
    const src = s.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = s.rate;
    src.connect(s.output);
    s.playing.add(src);
    src.onended = () => {
      s.playing.delete(src);
      if (!signal.aborted && !s.playing.size) statusLine.textContent = '正在聆聽，請直接說英文。';
    };
    const first=!next;
    next = Math.max(next,s.ctx.currentTime + (first ? 0.06 : 0.01));
    if(first&&started)immersion.latency(performance.now()-started+60,pausedAt==null?null:performance.now()-pausedAt+60);
    src.start(next);
    next += buffer.duration/src.playbackRate.value;
    statusLine.textContent = person.name+' 正在說話 · '+tones[delivery]+' · 可直接插話';
  }
  if (!next || carry !== null) throw Error('語音不完整，請再試一次。');
  const row=log.lastElementChild;
  setTimeout(()=>{if(!signal.aborted&&session===s)immersion.listened(row)},Math.max(0,(next-s.ctx.currentTime)*1000));
}

function failure(s,signal,error) {
  if (signal.aborted || session!==s) return;
  if (error.status===422) {
    if (s.clip?.prefix) {
      s.clip.text=s.clip.prefix;
      turnControls(s);
      return thinking();
    }
    s.clip = null;
    turnControls(s);
    statusLine.textContent = '沒聽清楚，請再說一次。';
  } else hangup('通話已停止。'+error.message);
}

async function opening(s) {
  s.turn = new AbortController();
  const {signal} = s.turn;
  try {
    if(openingTask) {
      await Promise.race([openingTask,new Promise(resolve=>setTimeout(resolve,2200))]);
      if(signal.aborted || session!==s || s.held) return;
      opener?.abort();
    }
    s.rate=journal.rate();
    await playStream(s,signal,historyLines.at(-1),log.lastElementChild.dataset.tone);
  } catch (e) { failure(s,signal,e); }
}

byId('repeat-live').onclick=()=>{
  const s=session;
  if(!s||s.held||s.clip||!s.mic)return;
  interrupt(s);
  coach.replay();
  opening(s);
};

async function recognize(s,frames,signal) {
  const count = frames.length * frames[0].length;
  const offline = new OfflineAudioContext(1,Math.ceil(count*16000/s.ctx.sampleRate),16000);
  const input = offline.createBuffer(1,count,s.ctx.sampleRate);
  const channel = input.getChannelData(0);
  frames.forEach((f,i)=>channel.set(f,i*f.length));
  const src = offline.createBufferSource();
  src.buffer = input;
  src.connect(offline.destination);
  src.start();
  const audio = await offline.startRendering();
  signal.throwIfAborted();
  return (await post('listen',audio.getChannelData(0),signal,'live')).text;
}

// Transcription and reply planning overlap silence. No speculative text goes to
// the coach, conversation or role memory until the first audible chunk is ready.
async function preview(s,force=false) {
  const clip = s.clip;
  s.turn = new AbortController();
  const {signal} = s.turn;
  try {
    if (!clip.text) {
      const text = ((clip.prefix || '')+' '+await recognize(s,clip.frames,signal)).trim();
      signal.throwIfAborted();
      if (text.length>600) throw Error('這段話太長，請分成幾句再說。');
      clip.text = turnPolicy.join(text,clip.ends);
    }
    turnControls(s);
    const kind = turnPolicy.classify(clip.text);
    if (!force && turnPolicy.delay(kind,pace.value)===Infinity) return thinking();
    statusLine.textContent = '正在聆聽，還可以繼續說…';
    const started=performance.now();
    const reply = await post('chat',{...turnRequest(clip.text),check_end:!force},signal);
    signal.throwIfAborted();
    if (reply.wait) return thinking();
    const staged=kind==='complete'&&!force?post('stream',{engine:'fixed',voice:person.voice,text:reply.text,
      mood:mood.value==='auto'?reply.mood:mood.value,...s.accent},signal):null;
    staged?.catch(()=>{});
    // Audio frame time, not a wall timer: a stalled microphone can't count as silence.
    const ready = () => !s.resuming && (force || s.quiet*20>=turnPolicy.delay(kind,pace.value,s.extra));
    if (!ready()) {
      await new Promise(resolve=>{
        s.gate = () => {if (ready()) resolve()};
        signal.addEventListener('abort',resolve,{once:true});
      });
      signal.throwIfAborted();
      s.gate = null;
    }
    await playStream(s,signal,reply.text,reply.mood,()=>{
      s.clip = null;
      s.extra = Math.round(s.extra*0.65);
      turnControls(s);
      acceptTurn(clip.text,reply,clip.voiced*0.02);
      if(!interviewing()&&scene.value!=='review')byId('pause-save').disabled=false;
      log.querySelectorAll('button').forEach(b=>b.disabled=true);
      immersion.controls();
    },started,force?null:clip.pausedAt,staged);
  } catch (e) { failure(s,signal,e); }
}

// Each frame is 20 ms. Retain the pre-roll across a pause, without accumulating
// minutes of silence when the learner asks for thinking time.
function detector(s) {
  let pre = [], loud = 0, floor = 0.002;
  return ({data}) => {
    if (session!==s) return;
    let power = 0;
    for (const x of data) power += x*x;
    const volume = Math.sqrt(power/data.length);
    const threshold = Math.max(s.playing.size ? 0.023 : 0.011, floor*3);
    const clip = s.clip;
    if (clip?.full) return;
    if (!clip || s.quiet>=18) {
      pre.push(data);
      if (pre.length>14) pre.shift();
      if (volume > threshold) loud++;
      else {
        loud = Math.max(0,loud-2);
        floor = Math.min(0.018,0.97*floor + 0.03*volume);
      }
      s.resuming = loud>0;
      if (loud<(clip ? 3 : 5)) {
        if (clip) {
          s.quiet++;
          s.gate?.();
        }
        return;
      }
      interrupt(s);
      if (clip) {
        if (s.quiet>=30) s.extra=Math.min(1400,s.extra+400);
        if (clip.text && (turnPolicy.classify(clip.text)==='unfinished' ||
            /\b(should|would|could|to|think|guess)\.*$/i.test(clip.text))) clip.ends.push(clip.text);
        // Keep long answers bounded without treating thinking time as speech.
        if (clip.frames.length>=900 && clip.text) {
          clip.prefix=clip.text;
          clip.frames=pre;
        } else clip.frames.push(...pre);
        clip.text = '';
      } else s.clip = {frames:pre,text:'',ends:[],voiced:0};
      s.clip.voiced+=loud;
      pre = [];
      loud = s.quiet = 0;
      s.resuming = false;
      turnControls(s);
      statusLine.textContent = s.held ? '自動接話已暫停，請慢慢說。' : '正在聆聽你的回答…';
      return;
    }
    clip.frames.push(data);
    if(volume>=threshold*0.65) clip.voiced++;
    s.quiet = volume < threshold*0.65 ? s.quiet+1 : 0;
    if(s.quiet===1)clip.pausedAt=performance.now()-20;
    if (clip.frames.length>=2000) {
      // Never force a reply over an active speaker or override an explicit hold.
      clip.full=true;
      s.quiet=18;
      s.held=true;
      turnControls(s);
      statusLine.textContent='已錄滿 40 秒，暫停收音。請按「我說完了」送出這一段。';
    } else if (s.quiet===18 && !s.held && !s.turn) preview(s);
  };
}

call.onclick = async () => {
  if (session) return hangup();
  if (busy) return;
  if (!window.AudioContext || !window.AudioWorkletNode || !navigator.mediaDevices?.getUserMedia) {
    statusLine.textContent = '此瀏覽器無法連續通話，請使用新版 Chrome 或手動錄音。';
    return;
  }
  const accent=engine.value==='qwen'&&dialect.value!=='role'?{accent:dialect.value,strength:byId('strength').value}:{};
  if(engine.value==='kokoro')engine.value='fixed';
  updateVoice();
  const s = session = {ctx:new AudioContext(),playing:new Set(),quiet:0,extra:0,held:false,rate:journal.rate()};
  s.accent=accent;
  s.output=ambience.start(s.ctx);
  lock(true,'請允許麥克風。',true);
  if(historyLines.length>1&&!interviewing()&&scene.value!=='review')byId('pause-save').disabled=false;
  call.disabled = false;
  turnControls(s);
  call.textContent = '結束對話';
  call.setAttribute('aria-pressed','true');
  document.body.classList.add('live');
  send.form.hidden = player.hidden = true;
  try {
    await s.ctx.resume();
    await s.ctx.audioWorklet.addModule('mic-worklet.js');
    if (session!==s) return;
    const stream = await navigator.mediaDevices.getUserMedia({audio:{
      channelCount:1, echoCancellation:true, noiseSuppression:true, autoGainControl:true
    }});
    if (session!==s) return stream.getTracks().forEach(track=>track.stop());
    s.stream = stream;
    stream.getAudioTracks()[0].onended = () => {if (session===s) hangup('麥克風連線已中斷。')};
    s.mic = new AudioWorkletNode(s.ctx,'mic-frames');
    turnControls(s);
    s.mic.port.onmessage = detector(s);
    s.ctx.createMediaStreamSource(stream).connect(s.mic).connect(s.ctx.destination);
    updateHelp();
    if (s.held) thinking();
    else if (historyLines.length===1) opening(s);
    else statusLine.textContent = '正在聆聽，請直接說英文。';
  } catch {
    if (session===s) hangup('無法啟用通話，請檢查麥克風權限。');
  }
};
window.addEventListener('pagehide',()=>hangup('',true));
