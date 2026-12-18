const sectors45=[
  ['軟體工程','engineer',[
    ['API 相容性','後方互換性','新版回應格式破壞舊客戶端，提出遷移與回滾方案'],
    ['程式審查','可読性','兩位同事對抽象層有歧見，拿案例說明取捨'],
    ['線上故障','再現手順','支付偶發失敗，說明目前證據與止血方式'],
    ['延遲超標','応答時間','尖峰延遲增加三倍，討論量測與分批上線'],
    ['資料遷移','移行作業','停機時間僅十分鐘，提出驗證與復原流程'],
    ['版本凍結','仕様凍結','發版前追加需求，協商範圍與測試責任'],
    ['技術債','保守性','核心模組缺測試，爭取下個迭代的重構時間']]],
  ['硬體工程','engineer',[
    ['PCB 佈局','基板配線','板面縮小一成，協調走線與散熱限制'],
    ['電源雜訊','電源雑音','示波器量測與模擬不符，制定交叉驗證計畫'],
    ['EMI 複測','放射ノイズ','預掃出現超標頻段，討論屏蔽與複測成本'],
    ['熱設計','放熱対策','樣機長時間運作過熱，評估機構修改'],
    ['替代料','代替部品','原零件停產，說明替代料驗證範圍'],
    ['可靠度','耐久試験','溫循後出現裂紋，協商樣本數與失效分析'],
    ['試產良率','歩留まり','焊接異常造成返工，提出治具改善方案']]],
  ['專案管理','manager',[
    ['里程碑延期','進捗の遅れ','供應商延誤兩週，重新安排關鍵路徑'],
    ['資源衝突','人員配置','兩個專案搶同一名工程師，排定優先順序'],
    ['預算削減','予算削減','預算減少兩成，說明保留與延後項目'],
    ['風險登錄','影響範囲','發現規格未定，定義追蹤指標與負責人'],
    ['跨時區合作','引き継ぎ','台日美三地協作，建立交接與回覆規則'],
    ['驗收條件','受入基準','客戶與研發認知不同，寫出可測試的門檻']]],
  ['品質管理','client',[
    ['客訴初報','不具合報告','客戶退回十台設備，區分已知事實與待查事項'],
    ['根因檢討','真因分析','故障無法重現，說明假設與排除步驟'],
    ['矯正措施','再発防止','同一缺陷再次發生，訂出責任與效果確認日'],
    ['稽核回應','是正処置','作業紀錄漏填，與稽核員確認改善期限'],
    ['抽樣爭議','抜取検査','批次風險上升，協商全檢或加嚴抽樣'],
    ['出貨判定','出荷判定','外觀瑕疵不影響功能，協商特採條件']]],
  ['商務談判','sales',[
    ['首次報價','見積書','數量仍未確定，提出階梯價格'],
    ['價格重談','値引き','客戶要求降價一成，換取年度採購承諾'],
    ['急單交期','分納','客戶要求提前一週，協商分批交貨'],
    ['成本上漲','価格改定','原料成本增加，解釋新價格與生效時間'],
    ['維保範圍','保守契約','釐清免費維護界線與夜間支援費'],
    ['付款條件','支払条件','雙方帳期不同，提出折衷方案']]],
  ['日本職場','manager',[
    ['報連相','報告・連絡・相談','發現延遲跡象，先報事實再請主管決策'],
    ['婉拒加班','お断り','今晚已有約定，提出替代的交付安排'],
    ['會議改期','日程調整','向客戶致歉並提供兩個備選時段'],
    ['請求指導','ご教示','新人遇到工具問題，說明已嘗試方法再請教'],
    ['跨部門催辦','ご確認','文件遲未核准，禮貌說明對時程的影響'],
    ['出差交接','代理対応','出差前說明窗口與緊急狀況的處理權限']]],
  ['求職面試','hr',[
    ['自我介紹','自己紹介','用一分鐘連結過往經驗與職缺'],
    ['技術白板','設計方針','設計高流量通知服務，說明瓶頸及取捨'],
    ['衝突處理','意見の相違','舉例說明如何化解與同事的分歧'],
    ['失敗經驗','反省点','分享一次錯誤及後續可驗證的改變'],
    ['薪資協商','希望年収','提出期望待遇，回應預算不足的反問'],
    ['反向提問','評価制度','詢問前三個月目標與考核方式']]],
  ['技術簡報','director',[
    ['產品介紹','導入効果','向非技術主管說明新功能帶來的具體價值'],
    ['效能數據','測定条件','解釋基準、樣本與誤差，回應數據質疑'],
    ['架構決策','選定理由','比較兩種設計，說明採用理由與限制'],
    ['展示失敗','代替案','現場網路中斷，切換備案並說明後續'],
    ['競品比較','差別化','說明可驗證的差異並承認尚未量測的項目'],
    ['現場問答','持ち帰り','面對未知問題，確認需求並承諾回覆時點']]]
];
const levels45=['N5','N4','N3','N2','N1','進階'];
const syllabus45=[
  ['自介、點餐與時間','です／ます、助詞 は・を','注文・時間・毎朝','朝ご飯は何を食べますか。'],
  ['旅行訂房與邀約','〜てもいい、〜たことがある','予約・乗換・宿泊','窓側の席に変えてもいいですか。'],
  ['工作協調與朋友交流','〜ようにする、〜ことになった','相談・変更・約束','来週出張することになりました。'],
  ['商務委託與敬語','〜に伴い、〜ていただけますか','納期・調整・見直し','仕様の変更に伴い、納期を調整していただけますか。'],
  ['立場與抽象議題','〜とは限らない、〜を踏まえて','根拠・妥協・懸念','現状を踏まえても、最適とは限りません。'],
  ['婉轉拒絕與話外之意','省略、言いさし、含み','差し支え・見送り・折り合い','その日程ですと、ちょっと難しいかと。']
];
function setupAcademy45(){
  ui.sector45.add(new Option('全部領域',''));
  for(const [sector] of sectors45)ui.sector45.add(new Option(sector,sector));
  ui.sector45.onchange=ui.find45.oninput=jobs45;
  jobs45();
  ui.jlpt45.add(new Option('自動分級','auto'));
  levels45.forEach((v,i)=>ui.jlpt45.add(new Option(v,i)));
  ui.jlpt45.value=readLocal('class45','auto');
  ui.jlpt45.onchange=()=>{writeLocal('class45',ui.jlpt45.value);run(course45);};
}
function jobs45(){
  ui.jobs45.replaceChildren();
  let index=0;
  for(const [sector,lead,rows] of sectors45){
    for(const [title,word,goal] of rows){
      const id=++index;
      if(ui.sector45.value&&ui.sector45.value!==sector)continue;
      if(![sector,title,word,goal].join(' ').toLowerCase().includes(ui.find45.value.trim().toLowerCase()))continue;
      const card=tag('article','',ui.jobs45);
      tag('small',String(id).padStart(2,'0')+'　'+sector,card);
      tag('h3',title,card);
      tag('p',goal,card);
      const actions=tag('div','',card);actions.className='row';
      tag('button','＋ '+word,actions).onclick=()=>run(async()=>{
        await api('vocabulary',{front:word,back:title+' · '+goal});
        ui.notice.textContent='已加入複習 · '+word;
      });
      tag('button','進入會議',actions).onclick=()=>run(async()=>{
        await visit('talk');clearSession();
        const key='job'+id;
        presets[key]=['職場｜'+title+' · '+goal+'。請用日語討論「'+word+'」並達成具體結論。',
          [...new Set([lead,'manager','engineer',sector==='求職面試'?'director':'client','meiling'])].slice(0,4)];
        if(![...ui.preset.options].some(o=>o.value===key))ui.preset.add(new Option(title,key));
        ui.focus45.value='board';mode45();ui.preset.value=key;ui.preset.onchange();
        ui.level.value='advanced';ui.voices.value='3';
        await startPractice();
      });
    }
  }
  if(!ui.jobs45.children.length)tag('p','沒有符合的任務，請換個關鍵字。',ui.jobs45);
}
async function course45(){
  const performance45=Object.values(stats),speech=readLocal('speech',[]).slice(-8);
  const history=(await api('records')).filter(r=>r.done&&r.lang==='ja').slice(0,6);
  const rows=await Promise.all(history.map(r=>api('records/'+r.id)));
  const lengths=rows.map(r=>JSON.parse(r.lines).filter((s,i)=>i%2).map(s=>s.length)).reverse();
  const turns=lengths.flat(),avg=turns.length?Math.round(turns.reduce((a,b)=>a+b)/turns.length):0;
  const spent=performance45.reduce((a,b)=>a+(b?.[1]||0),0);
  const correct=performance45.reduce((a,b)=>a+(b?.[0]||0),0);
  const accuracy=spent?correct/spent:0;
  const weak=speech.filter(x=>x.difference>=80||x.pauses>1).length;
  let level=Number(ui.jlpt45.value);
  if(ui.jlpt45.value==='auto'){
    level=readLocal('auto45',0);
    const stamp=history[0]?.id;
    if(stamp&&stamp!==readLocal('stamp45','')){
      if(turns.length>=6&&spent>=5&&accuracy>=.8&&avg>=8+level*4&&weak<=2)level=Math.min(5,level+1);
      else if(spent>=5&&accuracy<.5||speech.length>=4&&weak>speech.length*.7)level=Math.max(0,level-1);
      writeLocal('stamp45',stamp);writeLocal('auto45',level);
    }
  }
  const [topic,grammar,words,sample]=syllabus45[level];
  const root=ui.path45;root.replaceChildren();
  tag('h3',levels45[level]+' · '+topic,root);
  tag('p',grammar+'　／　'+words,root);
  tag('p',sample,root).lang='ja';
  tag('small','近六場口說 '+turns.length+' 次回答，平均 '+avg+' 字 · 聽力 '+(spent?Math.round(100*accuracy)+'%':'尚無紀錄')+' · 需重聽的跟讀 '+weak+' 次。每完成一場後依這些指標調整一級。',root);
  const row=tag('div','',root);row.className='row';
  tag('button','練習本級例句',row).onclick=()=>run(async()=>{await visit('lab');ui.phrase.value=sample;ui.tip.textContent=grammar;});
  tag('button','加入本級複習',row).onclick=()=>run(async()=>{await api('vocabulary',{front:sample,back:topic+' · '+grammar});ui.notice.textContent='已加入複習';});
  ui.launch45.dataset.title=levels45[level]+' · '+topic;
  ui.launch45.onclick=()=>run(async()=>{
    await visit('talk');clearSession();ui.focus45.value='coach';mode45();
    ui.role.value='teacher';configure();
    ui.adapt.checked=false;ui.level.value=['beginner','beginner','intermediate','advanced','advanced','advanced'][level];
    ui.rate.value=['0.75×','0.9×','1×','1×','1×','1.2×'][level];
    ui.scene.value=levels45[level]+' · '+topic+'。用自然日語引導學員練習 '+grammar+'，使用 '+words;
    await startPractice();
  });
}
const drills45={
  '促音':['きってときてを言い分けます。','促音留一拍空白，先不要加母音。'],
  '撥音':['ほんとにほんを読みます。','ん 單獨佔一拍，避免直接併入前一音。'],
  '長音':['おばさんとおばあさんです。','華語使用者容易用重音代替延長，請數滿兩拍。'],
  '拗音':['きょうはきゅうに休みです。','きゃ、きゅ、きょ 各一拍，別拆成兩拍。'],
  '無聲化':['好きな靴です。','注意清音之間的 す 和 く，輕讀母音，保留節拍。'],
  '音高':['雨の日に飴を買います。','跟著示範的音高轉折，避免套用華語四聲。'],
  '短音':['すしを少しください。','放慢一點，以均勻的拍子練習。']
};
function analyze45(units,result){
  const root=ui.coach45;root.replaceChildren();
  const valid=units.filter(u=>u.tone!=null);
  const reliable=valid.length>=3&&valid.length>=units.length*.45;
  tag('strong',reliable?'逐拍音高與節奏':'穩定音高不足，先比較節奏並重新錄音',root);
  const strip=tag('div','',root);strip.className='moras45';
  for(const u of units){
    const kana=u.name.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
    const a=u.a==null?'–':u.a>0?'高':'低',b=u.b==null?'–':u.b>0?'高':'低';
    const cell=tag('button',kana,strip);
    tag('small',reliable?a+' / '+b:u.kind,cell);
    cell.title='示範 / 自己 · 點選交替聽';
    cell.onclick=()=>alternate45(u);
  }
  const pitch=valid.find(u=>Math.abs(u.tone)>=3);
  const worst=units.filter(u=>u.kind!=='停頓').sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))[0];
  const kind=worst&&Math.abs(worst.delta)>=80?worst.kind:pitch&&reliable?'音高':units.find(u=>u.unvoiced)?.kind||'短音';
  const [sample,tip]=drills45[kind]||drills45['短音'];
  tag('p','建議複習 · '+kind+'　'+tip,root);
  tag('small','高低為相對各自中位數，左為示範，右為跟讀。無聲化依示範推估，無法由音高單獨判斷正誤。',root);
  tag('button','下一題 · '+sample,root).onclick=()=>{clearLab();ui.phrase.value=sample;ui.tip.textContent=tip;};
  tag('button','整句交替播放',root).onclick=()=>alternate45({ref:[0,demoSamples.length/16000],own:[0,recorded.length/16000]});
}
function alternate45(unit){
  interrupt();source?.stop();ctx??=new AudioContext({sampleRate:16000});ctx.resume();
  const a=demoSamples.slice(unit.ref[0]*16000,unit.ref[1]*16000);
  const b=recorded.slice(unit.own[0]*16000,unit.own[1]*16000);
  source=ctx.createBufferSource();source.buffer=ctx.createBuffer(1,a.length+b.length+4800,16000);
  source.buffer.copyToChannel(a,0);source.buffer.copyToChannel(b,0,a.length+4800);
  source.connect(ctx.destination);source.start();
}
