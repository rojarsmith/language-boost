const remoteDevice=location.protocol==='https:';
const names44={lm:'LM Studio',cpp:'llama.cpp',ollama:'Ollama'};
let services,installOffer,codeTimer,online44=true;
function rememberSession(id){
  writeLocal('lastSession',id);
  ui.resume44.hidden=!id||id===sid;
}
function readSettings(){
  const settings=structuredClone(services.settings);
  settings.primary=ui.provider.value;
  settings.models[settings.primary]=ui.model44.value;
  settings.ctx=Number(ui.ctx44.value);
  settings.gpu=Number(ui.gpu44.value);
  settings.reserve=ui.reserve44.checked;
  settings.fallback=ui.fail44.checked;
  return settings;
}
function models44(){
  const key=ui.provider.value;
  const installed=services.models[key];
  const selected=services.settings.models[key];
  ui.model44.replaceChildren(...[...new Set([selected,...Object.keys(installed)])].map(n=>new Option(n,n)));
  ui.model44.value=selected;
  for(const b of ui.engineTiles.children) b.setAttribute('aria-pressed',String(b.dataset.key===key));
}
function paintServices(data){
  services=data;
  names44.lm=data.owner||'LM Studio API';
  ui.provider.options[0].textContent=names44.lm;
  const {settings:s,status,gpu}=data;
  ui.history44.replaceChildren();
  for(const report of data.reports){
    const box=tag('details','',ui.history44);
    tag('summary',report.name+' · '+(report.seconds?report.seconds/60+' 分鐘穩定測試':'短測')+' · 三引擎',box);
    tag('p',report.hardware+' · GGUF '+report.model+'…',box);
    tag('small','依首段語音就緒估計中位數排序，含 448 ms 停頓。以下三個數字為 P50 / P95 / P99。',box);
    for(const row of report.results.sort((a,b)=>a.summary.total_ms[0]-b.summary.total_ms[0])){
      const s=row.summary;
      tag('h3',(row.provider==='lm'?row.owner:names44[row.provider])+' · '+row.samples+' 輪 · 失敗 '+row.errors,box);
      tag('div','載入 '+row.load+' ms · 測試 '+row.duration+' 秒',box);
      for(const [key,title] of Object.entries({total_ms:'語音 ms',ttft_ms:'首字 ms',tokens_s:'tokens/s',vram_mib:'全卡 MiB'})){
        if(s[key]) tag('div',title+'　'+s[key].join(' / '),box);
      }
    }
  }
  ui.engineTiles.replaceChildren();
  for(const [k,label] of Object.entries(names44)){
    const b=tag('button',label,ui.engineTiles);
    b.dataset.key=k;
    const list=Object.values(data.models[k]);
    tag('small',list.flat().length?'已載入 '+list.flat().length+' 個模型':list.length?'服務待機':'未連線或無模型',b);
    if(status.active===k) tag('strong','最近使用',b);
    b.onclick=()=>{ui.provider.value=k;models44();};
  }
  ui.provider.value=s.primary;
  ui.ctx44.value=s.ctx;ui.gpu44.value=s.gpu;ui.percent44.value=s.gpu+'%';
  ui.reserve44.checked=s.reserve;ui.fail44.checked=s.fallback;
  models44();
  ui.engineResult.textContent=[gpu.name,gpu.total?gpu.used+' / '+gpu.total+' MiB':'','Whisper '+data.asr,status.reason].filter(Boolean).join('　');
}
function paintLan(info){
  ui.lanIP.replaceChildren(...info.ips.map(ip=>new Option(ip,ip)));
  const on=!!info.url;
  ui.lanPanel.hidden=!on;
  ui.startLan.disabled=on||!info.ips.length;
  ui.stopLan.disabled=ui.revokeLan.disabled=!on;
  ui.lanStatus.textContent=info.url+'　已配對 '+info.devices+' 台';
  ui.finger44.textContent=' SHA-256　'+info.fingerprint;
  ui.code44.textContent='';
}
async function refreshEngines(){
  if(remoteDevice) return;
  const [data,network]=await Promise.all([api('engines'),api('lan')]);
  paintServices(data);paintLan(network);
  await ttsTable45();
}
async function engineAction(action){
  const key=ui.provider.value;
  const settings=readSettings();
  ui.engineResult.textContent='處理中，模型啟動可能需等待…';
  if(action==='apply') return paintServices(await api('engines',settings));
  if(action!=='load'&&settings.models[key]!==services.settings.models[key]) throw Error('請先儲存模型選擇');
  const result=action==='load'?await api('engines/activate',settings):await api('engines/'+key+'/'+action,{});
  paintServices(await api('engines'));
  ui.provider.value=key;models44();
  ui.engineResult.textContent+='\n'+result.message;
  if(result.summary){
    const box=tag('details','',ui.bench44);box.open=true;
    tag('summary',names44[key]+' · '+settings.models[key],box);
    tag('p','P50 / P95 / P99　五次測量僅供快速比較',box);
    for(const [k,label] of Object.entries({asr_ms:'辨識 ms',ttft_ms:'首字 ms',tokens_s:'tokens/s',total_ms:'含 448 ms 停頓估計 ms',vram_mib:'全卡顯存 MiB'})){
      if(result.summary[k]) tag('div',label+'　'+result.summary[k].join(' / '),box);
    }
    tag('p',result.sample.reply,box);
  }
}
async function checkConnection(){
  try{
    const status=await api('health44');
    names44.lm=status.owner||'LM Studio API';
    ui.linkState.textContent=(remoteDevice?'已配對':'本機')+' · '+names44[status.active||status.primary]+(status.reason?' · '+status.reason:'');
    if(!online44&&sid&&!busy&&!mic) await reconcileTurn(sid,lines.length);
    online44=true;
  }catch{
    online44=false;
    ui.linkState.textContent='連線中斷 · 保留目前練習，等待服務恢復';
  }
}
async function reconcileTurn(id,count){
  const row=await api('records/'+id);
  if(id!==sid||row.id!==id) return;
  const saved=JSON.parse(row.lines);
  if(saved.length>count||row.report){
    lines=saved;turns=row.turns||[];
    if(ui.answer.value.trim()===saved[count]) ui.answer.value='';
    renderReport(row);
    ui.linkState.textContent='已同步最新紀錄';
  }
}
function setupConnection(){
  ui.engineNav.hidden=ui.desktopRuntime.hidden=remoteDevice;
  if(remoteDevice) ui.notice.textContent='';
  ui.provider.onchange=models44;
  ui.gpu44.oninput=()=>ui.percent44.value=ui.gpu44.value+'%';
  for(const action of ['apply','probe','load','unload','compare']){
    ui[action+'44'].onclick=()=>run(()=>engineAction(action==='compare'?'bench':action));
  }
  ui.reload44.onclick=()=>run(refreshEngines);
  for(const action of ['start','stop','revoke']){
    ui[action+'Lan'].onclick=()=>run(async()=>paintLan(await api('lan/'+action,{ip:ui.lanIP.value})));
  }
  ui.makeCode.onclick=()=>run(async()=>{
    const {code}=await api('lan/code',{});
    clearTimeout(codeTimer);
    ui.code44.textContent=code+' · 兩分鐘有效';
    codeTimer=setTimeout(()=>ui.code44.textContent='',120000);
  });
  ui.fullscreen.hidden=!document.fullscreenEnabled;
  ui.fullscreen.onclick=()=>run(()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen());
  ui.install44.onclick=async()=>{if(installOffer) await installOffer.prompt();ui.install44.hidden=true;};
  ui.install44.hidden=!installOffer;
  const last=readLocal('lastSession',null);
  ui.resume44.hidden=!last;
  ui.resume44.onclick=()=>run(async()=>{
    if(mic) return;
    await visit('talk');
    try{await openPractice(last);}catch(e){if(e.message.includes('找不到')) rememberSession(null);throw e;}
  });
  window.addEventListener('online',checkConnection);
  window.addEventListener('offline',()=>{online44=false;ui.linkState.textContent='已離線 · 恢復連線後續練';});
  checkConnection();
  setInterval(()=>{if(!document.hidden) checkConnection();},15000);
  if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
}
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();installOffer=e;
  document.querySelector('#install44').hidden=false;
});
