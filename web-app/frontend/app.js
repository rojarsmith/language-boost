import { openPractice, stopMedia } from './practice.js';
import { parseBackup, MAX_BACKUP_BYTES } from './backup.js';
import {packLog} from './ai.js';
import {unpackLogs} from './logs.js';
import {importPanel,bindLogs} from './log-import.js';
let curriculumVersion;
const logQuestions=()=>state.lessons.filter(l=>l.series==='logs').map(packLog);
function setLogs(imported,changes={},refresh=true){
  const previous={...state};
  const lessons=[...state.lessons.filter(l=>l.series!=='logs'),...imported];
  Object.assign(state,changes,{lessons});
  try{persistGuest();}catch(error){Object.assign(state,previous);throw error;}
  if(refresh)render();
}

export const defaults = {name:'Learner',language:'en',minutes:90,role:'product',support:true,level:'starter',rate:0.85,timezone:'Asia/Taipei'};
const guestKey = 'context-lab-poc-v1';
let guest;
try { guest = JSON.parse(localStorage.getItem(guestKey) || 'null'); } catch { guest = null; }
export const state = { prefs:{...defaults,...guest?.prefs}, lessons:[], attempts:guest?.attempts || [], reviews:guest?.reviews || [], page:'today', filter:'all'};
export const $ = (selector, context=document) => context.querySelector(selector);
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const trackNames = {interview:'科技面試',work:'工作溝通',life:'海外生活',foundation:'對話急救'};
export const bottlenecks = {sound:'聲音辨識',meaning:'意思理解',retrieval:'想得到卻說不出',structure:'句子組織',context:'語氣與情境'};
const roleNames = {product:'產品',project:'專案',sales:'技術業務',engineering:'工程'};
let toastTimer;
export function toast(message) { const el=$('#toast'); el.textContent=message; el.classList.add('visible'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('visible'),4500); }
export function persistGuest() {
  try { localStorage.setItem(guestKey,JSON.stringify({prefs:state.prefs,attempts:state.attempts,reviews:state.reviews,logQuestions:logQuestions()})); }
  catch { throw new Error('瀏覽器無法保存紀錄。請允許網站儲存空間，或先匯出資料。'); }
}
export function localDate(value=new Date()) { return new Intl.DateTimeFormat('en-CA',{timeZone:state.prefs.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value)); }
function languageAttempts(){return state.attempts.filter(a=>a.language===state.prefs.language);}
function dueReviews(){return state.reviews.filter(r=>r.lesson_id.startsWith(state.prefs.language+'-') && new Date(r.due)<=new Date());}
function stats() {
  const attempts=languageAttempts(); const today=localDate(); const recent=attempts.filter(a=>new Date(a.created_at)>new Date(Date.now()-7*86400000));
  return {minutes:Math.floor(attempts.filter(a=>localDate(a.created_at)===today).reduce((sum,a)=>sum+a.seconds,0)/60), week:new Set(recent.map(a=>localDate(a.created_at))).size, tasks:new Set(attempts.map(a=>a.lesson_id)).size};
}
function recommendation() {
  const lang=state.prefs.language; const due=dueReviews().map(r=>state.lessons.find(l=>l.id===r.lesson_id));
  const priorities=state.prefs.role==='sales'?['clarify','value','objection','intro','discovery','timeline','recap','progress','story','order','housing','social']:state.prefs.role==='project'?['clarify','timeline','progress','recap','story','intro','discovery','objection','value','order','housing','social']:['clarify','intro','discovery','value','story','timeline','progress','recap','objection','order','housing','social'];
  const used=new Set(languageAttempts().map(a=>a.lesson_id));
  const catalog=state.lessons.filter(lesson=>lesson.language===lang);
  const preferred=priorities.map(id=>catalog.find(lesson=>lesson.id===`${lang}-${id}`)).filter(Boolean);
  const ordered=[...new Set([...preferred,...catalog])];
  return [...new Set([...due,...ordered.filter(l=>!used.has(l.id)),...ordered])].filter(Boolean).slice(0,3);
}
function card(lesson, extra='') {return `<button class="mission" data-lesson="${escape(lesson.id)}"><span class="mission-icon" aria-hidden="true">${escape(lesson.icon)}</span><span class="mission-body"><span class="tag">${lesson.ai?'AI 分級面試':lesson.series==='logs'?'我的面試題':lesson.series==='mock'?'英語模擬面試':trackNames[lesson.track]} · ${lesson.language==='en'?'ENGLISH':'日本語'} ${escape(extra)}</span><h3>${escape(lesson.title)}</h3><p>${escape(lesson.goal)}</p></span><span class="arrow" aria-hidden="true">↗</span></button>`;}
function statCards(){const s=stats();return `<div class="stats"><div class="stat"><span class="stat-icon">◷</span><div><small>今日已記錄的練習</small><strong>${s.minutes}<em>/ ${state.prefs.minutes} 分鐘目標</em></strong></div></div><div class="stat"><span class="stat-icon">▥</span><div><small>最近 7 天有練習</small><strong>${s.week}<em>天 · ${state.prefs.language==='en'?'英語':'日語'}</em></strong></div></div><div class="stat"><span class="stat-icon">↗</span><div><small>已試過的情境</small><strong>${s.tasks}<em>/ ${state.lessons.filter(l=>l.language===state.prefs.language).length} 個 · 不代表熟練</em></strong></div></div></div>`;}
function heading(title,description,label='YOUR NEXT CHAPTER'){return `<div class="heading-row"><div><span class="eyebrow">${label}</span><h1>${escape(title)}</h1><p>${escape(description)}</p></div><span class="date-pill">${new Intl.DateTimeFormat('zh-TW',{timeZone:state.prefs.timezone,month:'long',day:'numeric',weekday:'short'}).format(new Date())}</span></div>`;}
function today(){const items=recommendation();const m=state.prefs.minutes;const chunks=[Math.round(m*2/9),Math.round(m*5/18),Math.round(m*2/9)];chunks.push(m-chunks.reduce((a,b)=>a+b,0));return `${heading(`${state.prefs.name==='Learner'?'':state.prefs.name+'，'}今天，把語言用起來。`,`${roleNames[state.prefs.role]}情境 · 每天 ${m} 分鐘 · ${state.prefs.language==='en'?'用英語練英語':'日本語で練習する'}`)}<section class="hero"><div><span class="eyebrow">TODAY'S FOCUS / 從這裡開始</span><h2>${escape(items[0].title)}</h2><p>${escape(items[0].goal)}<br>先聽一段、試著說，再讓對方換個方式問。</p><button class="primary" data-lesson="${items[0].id}">開始今天的情境 <span>↗</span></button><span class="hero-caption">6 個練習環節 · 可分段進行 · 用自己的真實經驗</span></div><div class="hero-art" aria-hidden="true">${'<i></i>'.repeat(13)}</div></section>${statCards()}<div class="dashboard-grid"><section><div class="section-head"><h2>你的下一步</h2><a href="#missions">探索全部情境 ↗</a></div><div class="mission-list">${items.map((l,i)=>card(l,i===0?'· 優先練習':'')).join('')}</div><div class="note">POC 的紀錄只存在此瀏覽器。更換裝置、清除網站資料或使用無痕模式，紀錄可能無法保留。<br>先能聽懂與回應，再逐步關閉繁中提示、提高播放速度。</div></section><aside><div class="section-head"><h2>今天的 ${m} 分鐘</h2><span class="chip">可拆成多段</span></div><div class="plan"><span class="tiny-label">A LITTLE, THEN AGAIN</span><h3>四種練習，一起前進</h3><p>輸入、輸出、語言細節、流暢度均衡安排。</p><div class="plan-items">${[['聽懂意思','短音訊先盲聽，再核對。'],['把事情說清楚','回答、重述、接受追問。'],['留意語言細節','把片語與文法換成自己的內容。'],['脫稿再用一次','同一意思用更少提示，換情境再說。']].map((v,i)=>`<div class="plan-item"><span class="step-number">0${i+1}</span><div><strong>${v[0]}</strong><p>${v[1]}</p></div><small>${chunks[i]} 分</small></div>`).join('')}</div></div></aside></div>`;}
function missions(){
  const english=state.prefs.language==='en';
  if(!english && ['mock','logs'].includes(state.filter))state.filter='all';
  const lessons=state.lessons.filter(l=>l.language===state.prefs.language&&(state.filter==='all'||l.track===state.filter||l.series===state.filter));return `${heading('從你會遇到的事開始。','單字、文法與文化，都放在真正需要開口的情境裡。','SCENARIO LIBRARY')}${english?importPanel:''}<div class="filters">${Object.entries({all:'所有情境',...(english?{mock:'英語模擬面試',logs:'我的面試題 ('+logQuestions().length+')'}:{}),foundation:'對話急救',interview:'科技面試',work:'工作溝通',life:'海外生活'}).map(([k,v])=>`<button class="filter ${state.filter===k?'active':''}" data-filter="${k}">${v}</button>`).join('')}</div>${state.filter==="mock"?`<p class="note">共 ${lessons.length} 題 · 先聽面試官問什麼，再用 30 秒錄下自己的答案。示範為改寫情境，請換成真實經歷。</p>`:""}${state.filter==="logs"?`<div class="log-info">${lessons.length?"先聽提問，再練習用自己的經驗回答。AI 課可在聽力頁切換兩種難度。":"從上方「匯入面試 LOG」選擇資料夾，建立第一課。"} ${lessons.length?'<button class="text" id="clear-logs">清除匯入題庫</button>':""}</div>`:""}<div class="catalog">${lessons.map(l=>card(l,languageAttempts().some(a=>a.lesson_id===l.id)?'· 已試過':'')).join('')}</div><div class="note">每個情境都有初階短句與延伸版本。優先練求職與生活任務；職種不同時，請替換成你的產品、專案與客戶經驗。</div>`;}
function reviews(){const reviews=state.reviews.filter(r=>r.lesson_id.startsWith(state.prefs.language+'-'));const due=dueReviews();return `${heading('隔一段時間，再用一次。','不用翻單字卡；換個問法、換個對象，把同一能力拿出來用。','USE IT AGAIN')}<div class="section-head"><h2>現在可以複習 · ${due.length} 個</h2></div>${due.length?`<div class="catalog">${due.map(r=>card(state.lessons.find(l=>l.id===r.lesson_id),'· 到期複習')).join('')}</div>`:`<div class="empty"><h3>現在沒有到期的任務</h3><p>完成情境後，會安排下次複習。第一次從隔天開始。</p><a class="primary" href="#missions">開始一個情境 ↗</a></div>`}<section class="panel"><h3>接下來的複習</h3>${reviews.length?`<div class="table-wrap"><table><thead><tr><th>情境</th><th>下次時間</th><th>進度</th></tr></thead><tbody>${reviews.map(r=>`<tr><td>${escape(state.lessons.find(l=>l.id===r.lesson_id)?.title)}</td><td>${escape(new Date(r.due).toLocaleString('zh-TW',{timeZone:state.prefs.timezone}))}</td><td>第 ${r.stage+1} 輪</td></tr>`).join('')}</tbody></table></div>`:'<p>尚無練習紀錄。</p>'}<p>安排間隔為 1、3、7、14、30 天；聽力答錯或自評不足時回到 1 天。這是第一版的可調整排程，不是研究證明的唯一最佳間隔。</p></section>`;}
function progress(){const attempts=languageAttempts();const counts=Object.fromEntries(Object.keys(bottlenecks).map(k=>[k,attempts.filter(a=>a.bottleneck===k).length]));return `${heading('看見你卡住的地方。','追蹤實際練習與自評，幫下一次選對任務。','YOUR PRACTICE TRAIL')}${statCards()}<section class="panel"><h3>你最常標記的困難</h3><p>這是你的自我觀察，並非系統診斷或能力分數。</p>${Object.entries(counts).map(([k,v])=>`<div class="bar-row"><span>${bottlenecks[k]}</span><progress max="${Math.max(1,attempts.length)}" value="${v}" aria-label="${bottlenecks[k]}"></progress><small>${v} 次</small></div>`).join('')}</section><section class="panel"><h3>最近的練習</h3>${attempts.length?`<div class="table-wrap"><table><thead><tr><th>情境 / 時間</th><th>投入</th><th>觀察</th><th>你的新情境回答</th></tr></thead><tbody>${attempts.slice(0,30).map(a=>`<tr><td>${escape(state.lessons.find(l=>l.id===a.lesson_id)?.title)}<br><small class="muted">${escape(new Date(a.created_at).toLocaleString('zh-TW',{timeZone:state.prefs.timezone}))}</small></td><td>${Math.round(a.seconds/60)} 分<br><small>自評 ${a.confidence}/5</small></td><td>${bottlenecks[a.bottleneck]}<br><small>聽力題${a.listening_correct?'答對':'待重練'}</small></td><td>${escape(a.transfer.slice(0,200))}${a.transfer.length>200?'…':''}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty"><p>完成第一個情境，這裡就會留下你的軌跡。</p></div>'}</section><div class="note">記錄時間只計入練習視窗開啟且分頁可見的時間，儲存後才顯示。長時間暫停時請關閉練習視窗。自評與合成語音題目不能換算 CEFR、JLPT 或面試勝任程度。</div>`;}
const resources=[
  ['課程設計','Paul Nation · The Four Strands','平衡理解訊息、表達訊息、語言細節與流暢度。此系統的時間配置是實作安排。','https://www.wgtn.ac.nz/lals/resources/paul-nations-resources/paul-nations-publications/publications/documents/1996-Four-strands.pdf'],
  ['研究 · 間隔練習','Kim & Webb (2022)','統合分析支持把練習分散；不代表任何人可在固定天數達到流利。','https://onlinelibrary.wiley.com/doi/full/10.1111/lang.12479'],
  ['研究 · 互動與回饋','Loewen & Sato (2018)','透過提問、確認理解、輸出與回饋，把練習變成溝通。','https://www.cambridge.org/core/journals/language-teaching/article/interaction-and-instructed-second-language-acquisition/78A156EE200F744F5978F99BFB073DBE'],
  ['英語 · 真人音訊','British Council Listening','依程度選擇多種情境與口音的真人錄音，搭配外部練習；本網站未轉載音檔。','https://learnenglish.britishcouncil.org/en/listen-and-watch'],
  ['英語 · 開口練習','British Council · Speaking','跟讀、錄音回聽與日常開口練習的實用建議。跟讀後要再用自己的話說。','https://englishonline.britishcouncil.org/blog/articles/8-practical-ways-to-practise-speaking-english/'],
  ['日語 · 生活任務','Japan Foundation · IRODORI','用 Can-do 目標練生活日語，包含聽讀、運用及自我檢查。','https://www.irodori-online.jpf.go.jp/guide/'],
  ['求職 · 企業範例','Amazon · Interview Preparation','官方建議以 STAR 組織真實經驗。只代表此公司的部分面試方式，請查核你的目標職缺。','https://www.amazon.jobs/content/en/how-we-hire/sde-iii-interview-prep'],
  ['工具限制','MDN · SpeechRecognition','瀏覽器辨識支援有限，有些實作會把音訊送到外部服務；逐字稿不是發音評分。','https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition']
];
function evidence(){return `${heading('快速，從選對練法開始。','縮小情境、每天開口、得到回饋，再測試陌生問法。','METHOD & EVIDENCE')}<section class="panel"><h3>一次練習的六個環節</h3><div class="flow"><span>① 先聽</span><span>② 留意用法</span><span>③ 換成自己</span><span>④ 回應追問</span><span>⑤ 陌生情境</span><span>⑥ 反思與重用</span></div><p>以目標語言解釋片語與文法；繁中提示是可逐步撤掉的支架。聽力先關文字，跟讀後改說真實內容，再由新情境檢查是否只記住範本。</p><p>「速成」以能完成特定任務為目標。7／14／30 天可作為訓練階段，不承諾從零變流利或保證录取。完整面試還需要職能、作品與實際互動。</p><p>文化練習要推測對方的目的與限制，再提問確認。國籍不是固定性格；公司、角色、場合與個人偏好都會影響溝通。</p></section><div class="resources">${resources.map(r=>`<a class="resource" href="${r[3]}" target="_blank" rel="noopener noreferrer"><span class="eyebrow">${r[0]}</span><h3>${r[1]}</h3><p>${r[2]}</p><small>閱讀原始來源 ↗</small></a>`).join('')}</div><div class="note">來源查核：2026-10-13。網站內情境皆為原創練習，人物、金額與結果為示例。合成語音適合起步；請用真人音訊、不同口音及真人對話驗證遷移能力。</div>`;}
function settings(){return `${heading('讓練習配合你。','第一階段先驗證練習流程；偏好與紀錄保存在目前瀏覽器。','POC / PERSONAL SETTINGS')}<form id="settings-form" class="panel"><div class="form-grid"><label class="form-field"><span>稱呼</span><input name="name" maxlength="50" required value="${escape(state.prefs.name)}"></label><label class="form-field"><span>主要情境</span><select name="role">${Object.entries(roleNames).map(([k,v])=>`<option value="${k}" ${state.prefs.role===k?'selected':''}>${v}</option>`).join('')}</select></label><label class="form-field"><span>每天練習目標</span><select name="minutes">${[30,60,90,120].map(v=>`<option value="${v}" ${state.prefs.minutes===v?'selected':''}>${v} 分鐘</option>`).join('')}</select></label><label class="form-field"><span>句子支援程度</span><select name="level"><option value="starter" ${state.prefs.level==='starter'?'selected':''}>起步：短句先行</option><option value="stretch" ${state.prefs.level==='stretch'?'selected':''}>延伸：完整情境</option></select></label><label class="form-field"><span>合成語音速度</span><select name="rate">${[0.65,0.85,1,1.15].map(v=>`<option value="${v}" ${state.prefs.rate===v?'selected':''}>${v===1?'一般速度':v+' 倍'}</option>`).join('')}</select></label><label class="form-field"><span>紀錄時區</span><select name="timezone">${['Asia/Taipei','Asia/Tokyo','America/Los_Angeles','America/New_York','Europe/London','UTC'].map(v=>`<option value="${v}" ${state.prefs.timezone===v?'selected':''}>${v}</option>`).join('')}</select></label></div><label class="check-field"><input name="support" type="checkbox" ${state.prefs.support?'checked':''}> 顯示繁中提示（熟悉後可以關閉）</label><button class="primary" type="submit">儲存偏好</button><div class="error" id="settings-error" role="alert"></div></form><section class="panel"><h3>POC 資料與隱私</h3><p>這是純前端試用版，沒有伺服器帳號或跨裝置同步。紀錄、文字回答與設定只存在這個瀏覽器的 localStorage。同一瀏覽器的其他使用者可能看到資料，請勿填寫公司機密或敏感內容。</p><p>錄音只供本次回聽，不會上傳或永久保存。若另行啟用瀏覽器語音辨識，音訊可能由瀏覽器送往外部服務；這不是發音評分。</p><div class="form-actions"><button class="secondary" id="export-data">匯出練習資料 JSON</button><button class="secondary danger" id="clear-guest">清除本機紀錄</button></div></section><form id="import-form" class="panel" aria-labelledby="import-title"><h3 id="import-title">還原 JSON 備份</h3><p id="import-help">選擇本網站匯出的 JSON（上限 5 MiB）。確認後會以備份取代所有本機練習、複習與偏好，不會合併。建議先匯出目前資料；錄音不在備份中。檔案只在此瀏覽器讀取。</p><div class="form-field"><label for="import-file">備份檔案（必填）</label><input id="import-file" name="backup" type="file" accept=".json,application/json" required aria-describedby="import-help import-error"></div><button class="secondary" type="submit">檢查並還原備份</button><div class="error" id="import-error" role="alert" tabindex="-1"></div></form><section class="panel"><h3>計畫式升級</h3><p><strong>01 · 現在：Vercel POC</strong><br>驗證聽、講、換情境與複習是否能持續使用。</p><p><strong>02 · 驗證後：Ubuntu 後端</strong><br>加入正式帳號、多使用者資料隔離、跨裝置同步與備份。</p><p><strong>03 · 再根據卡點升級</strong><br>先評估真人音訊或 AI 追問的價值；付費模型、發音分析與複雜推薦另行驗證。</p><p>第二、三階段是規劃，尚未實作。每階段先通過驗收，再增加功能。</p></section>`;}
export function render(){
  const requested=location.hash.slice(1)||'today'; state.page=['today','missions','reviews','progress','settings','evidence'].includes(requested)?requested:'today';
  const pages={today,missions,reviews,progress,settings,evidence}; $('#main').innerHTML=pages[state.page]();
  document.querySelectorAll('nav a').forEach(a=>{a.classList.toggle('active',a.dataset.page===state.page);if(a.dataset.page===state.page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  $('#language').value=state.prefs.language; $('#review-count').textContent=dueReviews().length;
  $('#account-label').innerHTML=`${escape(state.prefs.name)}<small>POC · 紀錄只在這部裝置</small>`;
  $('#connection').textContent='POC · 本機紀錄';
  $('#breadcrumb').textContent={today:'你的語言工作室',missions:'情境任務',reviews:'間隔複習',progress:'練習軌跡',settings:'個人設定',evidence:'方法與資源'}[state.page];
  if(state.page==='settings') bindSettings();
  if($('.log-panel'))bindLogs($('.log-panel'),state.lessons,(added,refresh=true)=>{
    const replaced=new Set(added.map(l=>l.id));
    setLogs([...added,...state.lessons.filter(l=>l.series==='logs'&&!replaced.has(l.id))],{filter:'logs'},refresh);
    if(!refresh)return;
    toast(added.length?'已加入 '+added.length+' 課，點選題目開始練習。':'分級教材已儲存。');
  });
  if($('#clear-logs'))$('#clear-logs').onclick=()=>{
    if(!confirm('清除所有匯入題目及相關練習、複習？此操作無法復原。'))return;
    const keep=r=>!r.lesson_id.startsWith('en-log-');
    try{setLogs([],{attempts:state.attempts.filter(keep),reviews:state.reviews.filter(keep)});}
    catch(e){toast(e.message);}
  };
}
async function savePrefs(prefs,name=state.prefs.name){
  prefs={...prefs,name};
  const previous=state.prefs;state.prefs=prefs;try{persistGuest();}catch(error){state.prefs=previous;throw error;}render();
}
function download(data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`context-lab-${localDate()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function bindSettings(){
  $('#settings-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;const button=form.querySelector('button');button.disabled=true;const f=new FormData(form);const prefs={...state.prefs,role:f.get('role'),minutes:Number(f.get('minutes')),level:f.get('level'),rate:Number(f.get('rate')),timezone:f.get('timezone'),support:f.has('support')};try{await savePrefs(prefs,String(f.get('name')).trim()||'Learner');toast('偏好已儲存。');}catch(err){$('#settings-error').textContent=err.message;button.disabled=false;}};
  $('#export-data').onclick=()=>download({version:1,curriculum_version:curriculumVersion,exported_at:new Date().toISOString(),preferences:state.prefs,logQuestions:logQuestions(),attempts:state.attempts,reviews:state.reviews});
  const importForm = $('#import-form');
  const input = $('#import-file');
  const errorBox = $('#import-error');
  input.onchange = () => { input.removeAttribute('aria-invalid'); errorBox.textContent = ''; };
  importForm.onsubmit = async event => {
    event.preventDefault();
    const file = input.files[0];
    if (!file) return;
    const button = importForm.querySelector('button');
    button.disabled = true;
    errorBox.textContent = '';
    input.removeAttribute('aria-invalid');
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('檔案超過 5 MiB，請選擇較小的備份。');
      const restored = parseBackup(await file.text(), state.lessons, curriculumVersion);
      // Navigation or another render while reading cancels this pending import.
      if (!importForm.isConnected) return;
      if (!confirm(`備份含 ${restored.imported?.length||0} 道匯入題目，會取代目前 ${logQuestions().length} 道匯入題目。另含 ${restored.attempts.length} 筆練習、${restored.reviews.length} 筆複習排程。\n將取代目前 ${state.attempts.length} 筆練習、${state.reviews.length} 筆複習及偏好。確定還原？`)) return;
      const {imported=[],...changes}=restored;
      setLogs(imported,changes);
      $('#import-file').focus();
      toast('備份已還原，原有資料已由備份取代。');
    } catch (error) {
      if (importForm.isConnected) {
        errorBox.textContent = error.message;
        input.setAttribute('aria-invalid', 'true');
        errorBox.focus();
      }
    } finally { button.disabled = false; }
  };
  $('#clear-guest').onclick=()=>{if(confirm('清除這個瀏覽器的所有練習紀錄？無法復原。')){const old={attempts:state.attempts,reviews:state.reviews};state.attempts=[];state.reviews=[];try{persistGuest();render();toast('本機紀錄已清除，偏好設定保留。');}catch(error){Object.assign(state,old);toast(error.message);}}};
}
document.addEventListener('click',e=>{const lesson=e.target.closest('[data-lesson]');if(lesson)openPractice(state.lessons.find(l=>l.id===lesson.dataset.lesson));const filter=e.target.closest('[data-filter]');if(filter){state.filter=filter.dataset.filter;render();}});
$('#language').onchange=async e=>{const previous=state.prefs.language;try{await savePrefs({...state.prefs,language:e.target.value});}catch(err){e.target.value=previous;toast(err.message);}};
$('#account-button').onclick=()=>{location.hash='settings';};
window.addEventListener('hashchange',()=>{if(state.lessons.length)render();});
window.addEventListener('pagehide',stopMedia);
$('#main').innerHTML='<p class="loading">正在準備你的情境…</p>';
try{
  const response=await fetch('curriculum.json');if(!response.ok)throw new Error('教材未載入');const curriculum=await response.json();state.lessons=[...curriculum.lessons,...unpackLogs(guest?.logQuestions,curriculum.lessons)];curriculumVersion=curriculum.version;
  render();
}catch(error){$('#main').innerHTML='<div class="empty"><h2>教材暫時無法載入</h2><p>請確認網站檔案完整，並重新整理。</p></div>';}
