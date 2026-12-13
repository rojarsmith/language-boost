'use strict';
const call = byId('call');
let session;

function interrupt(s) {
  s.turn?.abort();
  s.turn = null;
  for (const source of s.playing) source.stop();
  s.playing.clear();
}

function hangup(message='對話已結束，麥克風已關閉。') {
  const s = session;
  if (!s) return;
  session = null;
  interrupt(s);
  s.mic?.port.close();
  s.stream?.getTracks().forEach(track=>track.stop());
  s.ctx.close();
  call.textContent = '開始免按鍵對話';
  call.setAttribute('aria-pressed','false');
  document.body.classList.remove('live');
  send.form.hidden = player.hidden = false;
  updateHelp();
  coach.end(true);
  if (historyLines.length>1) reset();
  lock(false,message);
}

function updateHelp() {
  byId('call-help').textContent = session
    ? '麥克風開啟中 · 說話可打斷回覆，停頓約一秒自動送出。'
    : '使用固定音色。說完停頓約一秒就會送出，可直接插話。建議戴耳機。';
}

// Network reads may split a little-endian PCM sample anywhere, including mid-byte.
async function playStream(s,signal,line,tone) {
  statusLine.textContent = person.name+' 正在準備語音，首次載入約需半分鐘。';
  const delivery = mood.value==='auto' ? tone : mood.value;
  const body = await post('stream',{engine:'fixed',voice:person.voice,text:line,mood:delivery},signal);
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
    const view = new DataView(data.buffer,data.byteOffset,data.byteLength);
    const buffer = s.ctx.createBuffer(1,count,24000);
    const channel = buffer.getChannelData(0);
    for (let i=0;i<count;i++) channel[i] = view.getInt16(i*2,true)/32768;
    const src = s.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = Number(speed.value);
    src.connect(s.ctx.destination);
    s.playing.add(src);
    src.onended = () => {
      s.playing.delete(src);
      if (!signal.aborted && !s.playing.size) statusLine.textContent = '正在聆聽，請直接說英文。';
    };
    next = Math.max(next,s.ctx.currentTime + (next ? 0.01 : 0.09));
    src.start(next);
    next += buffer.duration/src.playbackRate.value;
    statusLine.textContent = person.name+' 正在說話 · '+tones[delivery]+' · 可直接插話';
  }
  if (!next || carry !== null) throw Error('語音不完整，請再試一次。');
}

async function respond(s,frames) {
  const controller = new AbortController();
  s.turn = controller;
  const signal = controller.signal;
  try {
    if (!frames) return await playStream(s,signal,historyLines.at(-1),log.lastElementChild.dataset.tone);
    statusLine.textContent = '正在辨識英文…';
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
    if (signal.aborted) return;
    const {text} = await post('listen',audio.getChannelData(0),signal);
    if (signal.aborted) return;
    if (text.length>600) throw Error('這段話太長，請分成幾句再說。');
    statusLine.textContent = person.name+' 正在回答…';
    const reply = await post('chat',turnRequest(text),signal);
    if (signal.aborted) return;
    acceptTurn(text,reply);
    log.querySelectorAll('button').forEach(b=>b.disabled=true);
    await playStream(s,signal,reply.text,reply.mood);
  } catch (e) {
    if (signal.aborted) return;
    if (e.status===422) statusLine.textContent = '沒聽清楚，請再說一次。';
    else hangup('通話已停止。'+e.message);
  }
}

// 20 ms frames. Keep the lead-in so the first consonant survives speech detection.
function detector(s) {
  let pre = [], active = null, loud = 0, quiet = 0, floor = 0.002;
  return ({data}) => {
    if (session!==s) return;
    let power = 0;
    for (const x of data) power += x*x;
    const volume = Math.sqrt(power/data.length);
    const threshold = Math.max(s.playing.size ? 0.023 : 0.011, floor*3);
    if (!active) {
      pre.push(data);
      if (pre.length>14) pre.shift();
      if (volume > threshold) loud++;
      else {
        loud = Math.max(0,loud-2);
        floor = Math.min(0.018,0.97*floor + 0.03*volume);
      }
      if (loud<5) return;
      interrupt(s);
      active = pre;
      pre = [];
      loud = quiet = 0;
      statusLine.textContent = '正在聆聽你的回答…';
    } else {
      active.push(data);
      quiet = volume < threshold*0.65 ? quiet+1 : 0;
      if (quiet>=45 || active.length>=2000) {
        const frames = active;
        active = null;
        respond(s,frames);
      }
    }
  };
}

call.onclick = async () => {
  if (session) return hangup();
  if (busy) return;
  if (!window.AudioContext || !window.AudioWorkletNode || !navigator.mediaDevices?.getUserMedia) {
    statusLine.textContent = '此瀏覽器無法連續通話，請使用新版 Chrome 或手動錄音。';
    return;
  }
  engine.value = 'fixed';
  updateVoice();
  const s = session = {ctx:new AudioContext(),playing:new Set()};
  lock(true,'請允許麥克風。');
  call.disabled = false;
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
    s.mic.port.onmessage = detector(s);
    s.ctx.createMediaStreamSource(stream).connect(s.mic).connect(s.ctx.destination);
    updateHelp();
    if (historyLines.length===1) respond(s,null);
    else statusLine.textContent = '正在聆聽，請直接說英文。';
  } catch {
    if (session===s) hangup('無法啟用通話，請檢查麥克風權限。');
  }
};
window.addEventListener('pagehide',()=>hangup());
