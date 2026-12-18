// All coordinates use one 314 x 314 atlas cell. Separate eye, mouth and clothing layers.
const venues=[
 ['東京咖啡廳','cafe',/咖啡|點餐|下午茶|甜點/],['辦公室','office',/工作|報告|主管|進度|公司|部門|入職/],
 ['企業會議室','office',/會議|簡報|談判|協商|面試/],['居酒屋','bar',/聚餐|居酒屋|乾杯/],
 ['東京車站','station',/車站|轉乘|月台|購票/],['電車','train',/電車|列車|新幹線/],
 ['日式住宅','quiet',/租屋|家|住宅|房況/],['日語教室','quiet',/老師|教室|日語練習|上課/],
 ['成田機場','station',/機場|入境|搭機|航班/],['飯店','quiet',/旅館|飯店|住宿|退房|入住/],
 ['東京街道','rain',/散步|逛街|街道|問路/],['視訊會議','online',/遠端|視訊|線上|オンライン/]
];
const anchors=[[162,205,135],[161,197,128],[162,208,138],[162,206,135],
 [162,204,133],[161,202,133],[162,201,132],[163,195,130],
 [160,210,137],[161,206,137],[160,206,134],[162,206,136],
 [163,204,134],[160,207,136],[158,201,133],[162,205,134]];
const wardrobe=['#f8e7cd','#bc594c','#c48a49','#283454','#435569','#a78774','#53505b','#779bc0',
  '#9c81a5','#bd8658','#275d84','#94675c','#873648','#363846','#166069','#dbccc0'];
const artSheets={};
let venue=0,tiles=[],stageKey='',activeClip=null,lastFrame=0,frames=0,fps=0,frameStart=0,analyzer,audioBins;
function chooseVenue(){
  if(ui.place.value!=='auto') return Number(ui.place.value);
  const text=ui.scene.value;
  if(/遠端|視訊|線上/.test(text)||grouped()&&ui.environment.value==='online') return 11;
  if(grouped()&&ui.preset.value==='office') return 2;
  const match=venues.findIndex(v=>v[2].test(text));
  if(match>=0) return match;
  if(grouped()) return ui.preset.value==='dinner'?3:ui.environment.value==='online'?11:2;
  const env=venues.findIndex(v=>v[1]===ui.environment.value&&v[1]!=='quiet');
  return env>=0?env:ui.role.value==='teacher'?7:6;
}
function stage(force=false){
  if(!roles||!ui.role.value||ui.talk.hidden) return;
  const keys=grouped()?members:[ui.role.value];
  venue=chooseVenue();
  const signature=[ui.art.value,venue,...keys].join('/');
  if(!force&&stageKey===signature) return;
  stageKey=signature;tiles=[];
  ui.stage.replaceChildren();
  ui.stage.hidden=ui.art.value==='none'||!keys.length;
  if(ui.stage.hidden) return;
  ui.stage.style.setProperty('--count',keys.length);
  ui.stage.className=keys.length>1?'meeting':'';
  for(const role of keys){
    const index=Object.keys(roles).indexOf(role);
    const el=tag('button','',ui.stage);
    el.className='person';
    el.title=grouped()?'指定下一位發言者':'試聽角色';
    const canvas=tag('canvas','',el);
    canvas.width=640;canvas.height=keys.length>1?430:300;
    const title=tag('span',nickname(role),el);
    const state=tag('small','聆聽中',el);
    if(!grouped()) title.append('　·　'+venues[venue][0]);
    el.onclick=()=>{
      if(busy) return;
      if(grouped()) ui.target.value=role;
      else if(!mic&&ui.lang.value==='ja') run(()=>preview(role));
    };
    tiles.push({el,role,index,state,g:canvas.getContext('2d')});
  }
}
function expression(text){
  if(/困|心配|大丈夫|残念|ごめん/.test(text)) return '關心';
  if(/怒|許せ|いけません|だめ|ダメ/.test(text)) return '嚴肅';
  if(/びっくり|驚|本当|まさか|えっ/.test(text)) return '驚訝';
  if(/うーん|考え|そうですね/.test(text)) return '思考';
  if(/嬉|ありがと|いいね|楽し|素敵|！/.test(text)) return '微笑';
  return /[？?]/.test(text)?'疑惑':'平靜';
}
function oval(g,x,y,w,h,color){
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();
}
function portrait(tile,t,active,mouth,mood){
  const {g,index:i}=tile,W=g.canvas.width,H=g.canvas.height;
  const sheet=artSheets[ui.art.value],bg=artSheets.tokyo;
  if(!sheet?.naturalWidth||!bg.naturalWidth) return;
  const bw=bg.width/3-4,bh=bg.height/4-4,sw=Math.min(bw,bh*W/H);
  g.drawImage(bg,(venue%3)*(bw+4)+2+(bw-sw)/2,Math.floor(venue/3)*(bh+4)+2,sw,bh,0,0,W,H);
  g.fillStyle='rgba(16,38,40,.16)';g.fillRect(0,0,W,H);
  g.save();
  const phase=t/1000+i*1.73;
  const breath=2*Math.sin(phase*1.8);
  const nod=active?3*Math.sin(phase*6):2*Math.sin(phase*2.4);
  g.translate(W/2,H*.055);g.scale(H/360,H/360);g.translate(-157,breath);
  const suit=[1,2,8,11].includes(venue);
  const jacket=suit?['#293c53','#504857','#3c5258'][i%3]:wardrobe[i];
  oval(g,157,375,210,101,jacket);
  g.save();g.translate(active?1.5*Math.sin(phase*1.2):0,nod);
  g.translate(157,anchors[i][2]);g.rotate((active ? .012 : .005)*Math.sin(phase*.9));g.translate(-157,-anchors[i][2]);
  const size=sheet.width/4;
  g.drawImage(sheet,(i%4)*size+1,Math.floor(i/4)*size+3,size-2,sheet.height/4-6,0,0,314,314);
  const [x,y,eye]=anchors[i];
  const illustrated=ui.art.value==='illustration';
  const skin=i===14?(illustrated?'#d89a69':'#ad7251'):(illustrated?'#ffdec4':'#e7bba4');
  const blink=(t+i*571)%(3220+i*75)<115;
  for(const d of [-1,1]){
    const xx=x+32*d;
    const lift=mood==='疑惑'&&d===1?-6:mood==='驚訝'?-5:0;
    if(blink){
      oval(g,xx,eye+1,19,10,skin);
      g.strokeStyle='#452f2d';g.lineWidth=2;
      g.beginPath();g.moveTo(xx-15,eye);g.quadraticCurveTo(xx,eye+7,xx+15,eye);g.stroke();
    }
    if(['嚴肅','關心','疑惑','驚訝','思考'].includes(mood)){
      const slant=mood==='嚴肅'?6:mood==='關心'?-6:1;
      g.strokeStyle='#4b3029';g.lineWidth=3;
      g.beginPath();g.moveTo(xx-d*16,eye-18+slant+lift);g.quadraticCurveTo(xx,eye-27+lift,xx+d*16,eye-19+lift);g.stroke();
    }
    if(mood==='微笑') oval(g,xx+d*11,eye+31,17,7,'#e1796350');
  }
  if(mouth){
    const [w,h]=({a:[20,11],i:[23,4],u:[10,6],e:[20,7],o:[12,11]})[mouth];
    oval(g,x,y+1,w+2,h+2,'#aa504e');
    oval(g,x,y+1,w,h,'#53262b');
    if('aie'.includes(mouth)) oval(g,x,y-h*.45,w*.82,h*.32,'#fff1de');
    if(h>=7) oval(g,x,y+h*.68,w*.6,h*.28,'#c17477');
  }
  g.restore();
  g.fillStyle=jacket;
  g.beginPath();g.moveTo(-32,334);g.lineTo(81,277);g.lineTo(157,326);g.lineTo(233,277);g.lineTo(346,334);g.lineTo(346,380);g.lineTo(-32,380);g.fill();
  if(suit){
    for(const d of [-1,1]){
      g.fillStyle='#ecede6';g.beginPath();g.moveTo(157,323);g.lineTo(157+d*66,276);g.lineTo(157+d*40,337);g.fill();
    }
  }
  g.restore();
}
function animateStage(t){
  requestAnimationFrame(animateStage);
  if(document.hidden||ui.talk.hidden||!tiles.length||ui.call.open&&ui.camera45.hidden||t-lastFrame<30) return;
  if(t-lastFrame>500){frameStart=t;frames=0;}
  lastFrame=t;
  if(t-frameStart>1000){fps=Math.round(frames*1000/(t-frameStart));frames=0;frameStart=t;}
  frames++;
  const clip=activeClip;
  const playing=clip&&!player.paused&&player.duration>0;
  let vowel='';
  if(playing){
    const pos=player.currentTime/player.duration;
    if(clip.timeline) vowel=clip.timeline.findLast(c=>c[0]<=pos)?.[1]||'';
    else if(analyzer){
      analyzer.getByteTimeDomainData(audioBins);
      const amp=Math.max(...audioBins)-128;
      vowel=amp>18?'a':amp>5?'e':'';
    }
  }
  for(const tile of tiles){
    const active=playing&&tile.role===clip.role;
    const mood=active?clip.mood:busy&&!playing?'思考':playing&&clip.mood==='微笑'?'微笑':'聆聽';
    const state=active?'發言 · '+mood:mood;
    if(tile.state.textContent!==state) tile.state.textContent=state;
    tile.el.classList.toggle('live',!!active);
    tile.el.classList.toggle('chosen',grouped()&&ui.target.value===tile.role);
    portrait(tile,t,active,active?vowel:'',mood);
  }
}
function setupVisual(){
  for(const key of ['tokyo','portraits','illustration']){
    const im=artSheets[key]=new Image();
    im.src='/'+key+'.png';
  }
  venues.forEach(([label],i)=>ui.place.add(new Option(label,i)));
  ui.art.value=readLocal('style','illustration');
  ui.art.onchange=()=>{writeLocal('style',ui.art.value);stage();};
  ui.place.onchange=()=>{stage();sceneSound(venues[venue][1]);};
  requestAnimationFrame(animateStage);
}
