'use strict';
const people = [
  {name:'Emily', title:'美語老師', voice:'af_heart', scenes:[
    ['談昨天的行程', 'Let’s practice the past tense. What did you do after work yesterday?'],
    ['電話改約', 'Imagine you need to reschedule a meeting. How would you ask me politely?']]},
  {name:'Jessica', title:'女朋友', voice:'af_bella', scenes:[
    ['下班後聊天', 'Hey, you sounded a little tired earlier. How was your day?'],
    ['週末出遊', 'We finally have a free weekend! Where should we go together?']]},
  {name:'Victoria', title:'女主管', voice:'bf_emma', scenes:[
    ['專案進度會議', 'We have five minutes before the client calls. What is the biggest risk to our deadline?'],
    ['協商人力', 'You asked for another engineer on your team. What would that help us deliver?']]}
];
const byId = id => document.getElementById(id);
const scene = byId('scene'), player = byId('player'), answer = byId('answer');
const log = byId('dialogue'), mic = byId('mic'), send = byId('send'), statusLine = byId('status');
let person, historyLines, recorder, timer, busy = false;
const voices = new Map();

function lock(value, message) {
  busy = value;
  statusLine.textContent = message;
  document.querySelectorAll('button,#scene,#answer').forEach(el => el.disabled = value);
  send.disabled = value || !answer.value.trim();
}
answer.oninput = () => send.disabled = busy || !answer.value.trim() || answer.value.length > 500;
function append(line, mine=false) {
  const row = document.createElement('article');
  const speaker = document.createElement('strong');
  speaker.textContent = mine ? '你' : person.name;
  row.append(speaker);
  if (mine) row.className = 'mine';
  else {
    const replay = document.createElement('button');
    replay.textContent = '▶ 朗讀';
    replay.onclick = () => speak(line);
    row.append(replay);
  }
  const p = document.createElement('p');
  p.lang = 'en';
  p.textContent = line;
  row.append(p);
  log.append(row);
  log.scrollTop = log.scrollHeight;
  historyLines.push(line);
}
function reset() {
  player.pause();
  player.removeAttribute('src');
  player.load();
  voices.forEach(url => URL.revokeObjectURL(url));
  voices.clear();
  historyLines = [];
  log.replaceChildren();
  answer.value = '';
  const [title, greeting] = person.scenes[scene.selectedIndex];
  byId('topic').textContent = title;
  byId('accent').textContent = person.name + (person.voice.startsWith('a') ? ' · 美式英語' : ' · 英式英語');
  append(greeting);
  lock(false, '按「朗讀」聽開場白，再錄音或打字回答。首次載入模型需要一些時間。');
}
function choose(next) {
  person = next;
  Array.from(byId('partners').children).forEach((btn,i) => btn.setAttribute('aria-pressed', people[i] === next));
  scene.replaceChildren(...next.scenes.map(([label]) => new Option(label)));
  reset();
}
for (const item of people) {
  const b = document.createElement('button');
  b.textContent = item.name;
  const title = document.createElement('small');
  title.textContent = item.title;
  b.append(title);
  b.onclick = () => { if (item !== person) choose(item) };
  byId('partners').append(b);
}
scene.onchange = byId('reset').onclick = reset;
choose(people[0]);

async function post(path, payload) {
  const raw = path === 'listen';
  const response = await fetch('/studio/'+path, {
    method:'POST', headers:{'X-Peakline':'studio','Content-Type':raw?'application/octet-stream':'application/json'},
    body:raw ? payload : JSON.stringify(payload), signal:AbortSignal.timeout(100000)
  }).catch(() => {throw Error('本機服務未回應，請確認已執行 start-studio.cmd。')});
  if (!response.ok) {
    const detail = (await response.json().catch(()=>({}))).detail;
    throw Error(typeof detail === 'string' ? detail : '處理失敗，請查看本機服務視窗後再試。');
  }
  return path === 'speak' ? response.blob() : response.json();
}
const speed = byId('speed');
speed.onchange = () => player.playbackRate = Number(speed.value);
async function speak(line) {
  lock(true,'正在合成語音…');
  player.pause();
  try {
    if (!voices.has(line)) voices.set(line,URL.createObjectURL(await post('speak',{voice:person.voice,text:line})));
    player.src = voices.get(line);
    speed.onchange();
    await player.play().catch(()=>{throw Error('請按播放器的播放鍵聆聽。')});
    lock(false,'輪到你了。可錄音或直接輸入英文。');
  } catch (e) {lock(false,e.message)}
}
send.form.onsubmit = async event => {
  event.preventDefault();
  const text = answer.value.trim();
  if (busy || !text || answer.value.length > 500) return;
  player.pause();
  lock(true,person.name+' 正在回答…');
  try {
    const reply = await post('chat',{role:person.name,history:[...historyLines.slice(-9),text]});
    append(text,true);
    answer.value = '';
    append(reply.text);
    await speak(reply.text);
  } catch (e) {lock(false,e.message)}
};

function stop() {
  clearTimeout(timer);
  if (recorder?.state === 'recording') recorder.stop();
  recorder?.stream.getTracks().forEach(track => track.stop());
  mic.classList.remove('recording');
  mic.textContent = '開始錄音';
  lock(true,'正在辨識英文…');
}
async function transcribe(chunks) {
  try {
    const audio = new OfflineAudioContext(1,1,16000);
    const decoded = await audio.decodeAudioData(await new Blob(chunks).arrayBuffer());
    const result = await post('listen',decoded.getChannelData(0));
    const draft = (answer.value.trim()+' '+result.text).trim();
    answer.value = draft;
    lock(false,draft.length > 500 ? '請縮短到 500 字元再送出。' : '請確認辨識文字，可修改後再送出。');
    answer.oninput();
    answer.focus();
  } catch (e) {lock(false,e.name==='EncodingError'?'錄音太短，請再試一次。':e.message)}
}
mic.onclick = async () => {
  if (recorder?.state === 'recording') return stop();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    lock(false,'此瀏覽器無法錄音，請使用新版 Chrome 或直接打字。');
    return;
  }
  player.pause();
  lock(true,'請允許瀏覽器使用麥克風。');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true}});
    recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      clearTimeout(timer);
      stream.getTracks().forEach(track=>track.stop());
      mic.classList.remove('recording');
      mic.textContent = '開始錄音';
      transcribe(chunks);
    };
    recorder.start();
    mic.disabled = false;
    mic.textContent = '停止錄音';
    mic.classList.add('recording');
    statusLine.textContent = '錄音中，說完請按停止。最長 40 秒。';
    timer = setTimeout(stop,40000);
  } catch {
    stream?.getTracks().forEach(track=>track.stop());
    lock(false,'無法使用麥克風，請檢查權限或改用打字。');
  }
};
window.addEventListener('pagehide',()=>{
  if (recorder?.state === 'recording') {
    recorder.onstop = null;
    stop();
    lock(false,'錄音已取消。');
  }
  player.pause();
});
