'use strict';
const career=(()=>{
  const field=id=>document.getElementById(id);
  const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
  let docs=[],selected=new Set(),epoch=0;
  const note=text=>field('sourceStatus').textContent=text;
  function selectedIds(){return docs.filter(d=>selected.has(d.id)).map(d=>d.id);}
  function clear(){
    prep.changed();
    epoch++;field('matches').replaceChildren();field('evidence').replaceChildren();
    field('scope').textContent='本場可用來源 · '+(docs.filter(d=>selected.has(d.id)).map(d=>d.title).join('、')||'僅履歷和 JD');
  }
  function citations(refs){
    const detail=node('details','');
    detail.append(node('summary','檢索參考 · '+refs.length+' 段'));
    for(const ref of refs){
      if(!docs.some(d=>d.id===ref.id)||!selected.has(ref.id))continue;
      detail.append(node('strong',ref.title+' · 段落 '+ref.part),node('blockquote',ref.body));
    }
    return detail;
  }
  function render(){
    const list=field('sources');list.replaceChildren();
    for(const doc of docs){
      const row=node('div',''),label=node('label',''),box=node('input','');
      box.type='checkbox';box.checked=selected.has(doc.id);
      box.onchange=()=>{
        if(box.checked&&selected.size>=24){box.checked=false;note('每場最多勾選 24 份文件。');return;}
        if(box.checked)selected.add(doc.id);else selected.delete(doc.id);
        clear();draw();
      };
      label.append(box,' '+doc.title+' · '+doc.count+' 段');
      row.append(label,button('刪除',async()=>{
        if(!confirm('從本機知識庫刪除「'+doc.title+'」及向量？已保存的面試回答與報告會保留。'))return;
        try{
          await request('career/delete',{sources:[doc.id]});
          selected.delete(doc.id);docs=docs.filter(d=>d.id!==doc.id);clear();render();draw();
          note('已移除本機文件與向量。');
        }catch(e){note(e.message);}
      }));
      list.append(row);
    }
    lock();
  }
  function lock(){
    for(const el of field('library').querySelectorAll('input,button,textarea'))el.disabled=!!busy;
    for(const el of field('sources').querySelectorAll('input'))el.disabled=!!busy||!!lines.length||!!interview.state;
  }
  async function init(){
    try{
      docs=await request('career/list',{});render();clear();
    }catch(e){note(e.message);}
  }
  function restore(ids=[]){
    selected=new Set(ids.filter(id=>docs.some(d=>d.id===id)));
    for(const name of ['sourceTitle','sourceBody','query'])field(name).value='';
    note('');clear();render();
  }
  field('sourceFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    if(file.size>3000000)return note('檔案須小於 3 MB。');
    const token=epoch;
    try{
      const kind=file.name.split('.').pop().toLowerCase();
      const result=await request('room/document?kind='+encodeURIComponent(kind),file,undefined,true);
      if(token!==epoch)return;
      field('sourceTitle').value=file.name.slice(0,120);field('sourceBody').value=result.text;
      note(result.truncated?'已擷取前 24,000 字元，請分段匯入剩餘內容。':'請檢查內容後再加入。');
    }catch(e){note(e.message);}
  };
  field('useTranscript').onclick=()=>{
    field('sourceBody').value=lines.map(l=>l.speaker+' — '+l.text).join('\n').slice(0,60000);
    field('sourceTitle').value=field('title').value||'面試逐字稿';
    note('請檢查角色與個人資訊後再加入。');
  };
  field('pickRepo').onclick=async()=>{
    if(field('sourceBody').value&&!confirm('使用專案預覽取代未加入的文字？'))return;
    const token=epoch;
    note('請在本機選擇 Git 根目錄，取消可關閉視窗。');
    field('pickRepo').disabled=true;
    try{
      const data=await request('career/project',{focus:field('codeFocus').value});
      if(token!==epoch)return;
      if(!data.body)return note('已取消選擇。');
      field('sourceTitle').value=data.title;field('sourceBody').value=data.body;
      note('已擷取 '+data.count+' 段，請核對下方文字再加入。');
      field('sourceBody').focus();
    }catch(e){note(e.message);}finally{lock();}
  };
  field('codeDrill').onclick=async()=>{
    if(lines.length||interview.state||busy||mode()!=='interview')return note('請先另開新面試，再選擇技術專案。');
    const sources=selectedIds(),topic=field('codeMode').value,focus=field('codeFocus').value.trim();
    if(!sources.length)return note('請先加入並勾選 Git 專案。');
    if(!ready())return note('請確認模型與參與者。');
    const token=epoch;
    try{
      const refs=await request('career/search',{sources,query:focus||topic});
      if(token!==epoch||busy||lines.length)return;
      const hit=refs.find(r=>r.body.startsWith('@@ Peakline '));
      if(!hit)return note('請只勾選已匯入的 Git 專案並指定模組。');
      field('preset').value='1';preset();
      field('scene').value=topic+' interview about '+(focus||hit.body.split('\n')[0])+'. Use actual code and Git context. Ask about one concrete design choice, then follow up on the answer. Confirm personal role first.';
      field('matches').replaceChildren(citations([hit]));
      note('請在每則發言下展開檢索參考，核對原始碼與提交紀錄。');
      respond();field('log').scrollIntoView({block:'center'});
    }catch(e){note(e.message);}
  };
  field('addSource').onclick=async()=>{
    const title=field('sourceTitle').value.trim(),body=field('sourceBody').value.trim();
    if(!title||!body)return note('請輸入來源名稱及內容。');
    const token=epoch;field('addSource').disabled=true;note('正在本機建立多語向量…');
    try{
      await request('career/add',{title,body});
      if(token===epoch){field('sourceTitle').value='';field('sourceBody').value='';}
      await init();note('已加入。請勾選允許本次面試使用的文件。');
    }catch(e){note(e.message);}finally{lock();}
  };
  field('searchSource').onclick=async()=>{
    const query=field('query').value.trim(),sources=selectedIds(),token=epoch;
    if(!query||!sources.length)return note('請勾選文件並輸入查詢。');
    try{
      const refs=await request('career/search',{query,sources});
      if(token!==epoch)return;
      const detail=citations(refs);detail.open=true;field('matches').replaceChildren(detail);note('');
    }catch(e){note(e.message);}
  };
  function analyze(seconds){
    const resume=field('resume').value.trim(),jd=field('jd').value.trim();
    if(!resume||!jd)return field('evidence').replaceChildren(node('p','請提供履歷和 JD。'));
    if(!ready())return;
    closeMic();
    run(async signal=>{
      const view=field('evidence');
      view.replaceChildren(node('p','正在本機核對職缺與證據…'));
      try{
        const result=await request('career/gaps',{resume,jd,model:field('model').value,seconds,sources:selectedIds()},signal);
        view.replaceChildren(node('p','請核對原文。未找到證據不代表沒有經驗。'));
        if(seconds){
          view.append(node('h3',seconds+' 秒自介草稿 · '+result.intro.split(/\s+/).length+' 字'),node('p',result.intro));
          return;
        }
        for(const item of result.items){
          const box=node('article','');
          box.append(node('h3',item.skill+' · '+item.label));
          const doc=result.refs[Number(item.source)-1];
          if(item.quote)box.append(node('blockquote',(doc?doc.title+' §'+doc.part:'履歷')+' — '+item.quote));
          box.append(node('p',item.tip),node('p',item.question),node('p',item.follow),button('針對此項特訓',()=>{
            field('scene').value=('Practice this requirement: '+item.skill+'. First ask: '+item.question+' Follow up when appropriate: '+item.follow).slice(0,800);
            field('next').value=members.includes('Rachel')?'Rachel':members[0];
            field('count').value='1';respond();
          }));
          view.append(box);
        }
        if(result.refs.length)view.append(citations(result.refs));
      }catch(e){if(!signal.aborted)view.replaceChildren(node('p',e.message));}
    });
  }
  field('gaps').onclick=()=>analyze(0);
  field('intro').onclick=()=>analyze(+field('seconds').value);
  field('resume').oninput=field('jd').oninput=clear;
  return {init,lock,restore,selectedIds,citations,clear};
})();
