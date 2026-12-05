/* ================= 第108轮：卡牌战斗音效（NekoSFX） =================
 * 来源：claude 大小姐的《卡牌战斗音效补丁_NekoSFX-A1917.md》块 B。
 * 22 个音效全部 WebAudio 现场合成，不用音频文件、不依赖本体。
 * 链路：振荡器/噪声 → 包络 → 滤波 → 总线 → 压缩器 → 总音量 → 输出。
 * 调用：NekoSFX.play('名字', {strength, pitch, delay, volume, gap})
 *
 * 琉璃接入改动（相对原块 B）：
 *  ① settingsVol 确认为本体的 'sfx'（neko_settings_v1.sfx，0~100），
 *     ext() 里 /100 —— 与本体/商店/地牢同一根音量滑条，拉到 0 就整体静音。
 *  ② 自带 prefs（neko_audio_v1）不再作为主音量：本体设置存在时以本体为准，
 *     F8 面板调音量时两边一起写，避免两套音量打架。
 *  ③ ownMKey 保持 false（卡牌页没有 M 键静音，静音走设置里的音效滑条=0）。
 *  ④ 不再引用块 C 的 NekoBGM：BGM 复用第107轮已有的 NekoBgm（成品 ogg），
 *     unlock() 里改成 kick 它。
 *  ⑤ 末尾挂上块 D 的 F8 试听面板（同一个文件里，方便整块摘掉）。
 */
'use strict';
const NekoSFX = (() => {
/* ---------- SFX_CFG：音色参数全在这里 ---------- */
const SFX_CFG = {
  vol:0.7, bus:0.6, jitter:0.03,
  gap:0.04, poly:2, maxVoices:20,
  softCut:5000, noiseHold:2,
  comp:{threshold:-20,knee:18,ratio:6,attack:0.003,release:0.15},
  settingsKey:'neko_settings_v1',
  settingsVol:'sfx',                /* 本体音效音量字段（0~100） */
  ownMKey:false,
  prefsKey:'neko_audio_v1',
  draw:{vol:.34,f0:900,f1:3200,q:1.4,dur:.14,gap:.06,poly:3},
  shuffle:{vol:.22,n:6,step:.055,f0:1200,f1:2400,q:.9,gap:.3,poly:1},
  hover:{vol:.10,f0:1500,f1:1900,dur:.03,gap:.07},
  select:{vol:.22,type:'triangle',seq:[[660,0,.06],[990,.05,.09]],gap:.05},
  play:{vol:.5,f0:190,f1:60,dur:.15,gap:.05},
  deny:{vol:.45,f0:150,f1:80,dur:.16,gap:.12,poly:1},
  hit:{vol:.45,f0:340,f1:80,dur:.1,nf:2500,gap:.05,poly:3},
  crit:{vol:.55,boom:100,dur:.4,sw0:300,sw1:1800,f0:700,f1:150,gap:.1},
  hurt:{vol:.45,f0:420,f1:110,dur:.24,gap:.08},
  block:{vol:.34,f0:1250,dur:.14,gap:.06},
  shatter:{vol:.4,n:8,dur:.32,lo:2200,hi:6500,gap:.1,poly:1},
  heal:{vol:.28,type:'triangle',seq:[[523,0,.09],[659,.07,.09],[784,.14,.09],[1047,.21,.22]],harm:['sine',2,.3],gap:.15,poly:1},
  buff:{vol:.26,type:'square',seq:[[440,0,.07],[660,.06,.07],[880,.12,.2]],cut:3200,gap:.15,poly:1},
  debuff:{vol:.28,type:'sawtooth',seq:[[392,0,.1],[311,.09,.1],[233,.18,.26]],cut:1300,gap:.15,poly:1},
  energy:{vol:.26,f0:330,f1:990,dur:.16,gap:.12,poly:1},
  turnStart:{vol:.28,type:'square',seq:[[523,0,.08],[659,.09,.08],[784,.18,.08],[1047,.27,.28]],cut:3600,harm:['triangle',.5,.8],gap:.4,poly:1},
  enemyTurn:{vol:.3,type:'sawtooth',seq:[[196,0,.16],[147,.15,.3]],cut:900,gap:.4,poly:1},
  enemyDown:{vol:.42,f0:520,f1:50,dur:.45,gap:.1},
  win:{vol:.3,type:'square',seq:[[523,0,.1],[659,.11,.1],[784,.22,.1],[1047,.33,.14],[784,.5,.1],[1047,.61,.5]],cut:3800,harm:['triangle',.5,.9],gap:1,poly:1},
  lose:{vol:.3,type:'triangle',seq:[[392,0,.2],[370,.2,.2],[330,.4,.2],[262,.6,.6]],harm:['sawtooth',.5,.25],cut:1500,gap:1,poly:1},
  click:{vol:.18,f0:1100,f1:700,dur:.04,gap:.05},
  coin:{vol:.26,type:'square',seq:[[988,0,.06],[1319,.06,.32]],cut:4200,gap:.05,poly:3}
};

let AC=null,bus,comp,master,NB=null,unlocked=false,cur=null,ownMute=false;
const last={},act={};let all=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rnd=(a,b)=>a+Math.random()*(b-a);
const prefs={sfx:SFX_CFG.vol,bgm:0.5};
try{ const d=JSON.parse(localStorage.getItem(SFX_CFG.prefsKey)||'null');
  if(d){ if(typeof d.sfx==='number') prefs.sfx=clamp(d.sfx,0,1); if(typeof d.bgm==='number') prefs.bgm=clamp(d.bgm,0,1); } }catch(e){}
const savePrefs=()=>{ try{ localStorage.setItem(SFX_CFG.prefsKey,JSON.stringify(prefs)); }catch(e){} };

const hook={isMuted:null};
let sc=null,sct=-1e9;
function settings(){ const n=performance.now();
  if(n-sct>500){ sct=n; try{ sc=JSON.parse(localStorage.getItem(SFX_CFG.settingsKey)||'null'); }catch(e){ sc=null; } }
  return (sc&&typeof sc==='object')?sc:null; }
function muted(){
  if(ownMute) return true;
  try{ if(typeof hook.isMuted==='function') return !!hook.isMuted(); }catch(e){}
  const s=settings();
  /* 本体口径：音效滑条 = 0 就是静音（没有独立的 mute 布尔） */
  return !!s && typeof s.sfx==='number' && s.sfx<=0;
}
/* 本体音量 0~100 → 0~1；没有设置项时按 1（prefs.sfx 自己兜） */
function ext(){ const s=settings(), k=SFX_CFG.settingsVol;
  return (s&&k&&typeof s[k]==='number')?clamp(s[k]/100,0,1):1; }
function setVol(){ if(master) master.gain.setTargetAtTime(muted()?0:prefs.sfx*ext(),AC.currentTime,0.02); }

function ensure(){
  if(AC) return true; if(!unlocked) return false;
  const C=window.AudioContext||window.webkitAudioContext; if(!C) return false;
  try{
    AC=new C(); const q=SFX_CFG.comp;
    comp=AC.createDynamicsCompressor(); for(const k in q) comp[k].value=q[k];
    master=AC.createGain(); bus=AC.createGain(); bus.gain.value=SFX_CFG.bus;
    bus.connect(comp); comp.connect(master); master.connect(AC.destination);
    const n=AC.sampleRate*2, b=AC.createBuffer(1,n,AC.sampleRate), d=b.getChannelData(0), h=Math.max(1,SFX_CFG.noiseHold);
    for(let i=0;i<n;i++) d[i]=(i%h)?d[i-1]:Math.random()*2-1;
    NB=b; master.gain.value=muted()?0:prefs.sfx*ext(); return true;
  }catch(e){ console.warn('[NekoSFX] AudioContext 创建失败',e); AC=null; return false; }
}
function unlock(){
  unlocked=true;
  if(ensure()&&AC.state==='suspended') AC.resume().catch(()=>{});
  /* BGM 复用第107轮的 NekoBgm（成品 ogg），它自己也挂了首次交互解锁 */
  try{ if(typeof NekoBgm!=='undefined') NekoBgm.unlock(); }catch(e){}
}
['pointerdown','keydown','touchstart','click'].forEach(ev=>addEventListener(ev,unlock,{capture:true,passive:true}));

function env(g,t,v,dur,atk){ g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(Math.max(0.0002,v),t+atk); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); }
function tone(type,f0,f1,dur,vol,x){
  x=x||{}; const t=cur.t+(x.at||0), k=cur.k, os=AC.createOscillator(), g=AC.createGain();
  os.type=type; os.frequency.setValueAtTime(f0*k,t);
  if(f1!==f0) os.frequency.exponentialRampToValueAtTime(Math.max(20,f1*k),t+dur);
  if(x.det) os.detune.value=x.det;
  env(g,t,vol*cur.v,dur,Math.min(x.atk||0.004,dur*0.5));
  const cut=x.cut||((type==='square'||type==='sawtooth')?SFX_CFG.softCut:0); let n=os;
  if(cut){ const f=AC.createBiquadFilter(); f.type='lowpass'; f.frequency.value=cut; os.connect(f); n=f; }
  n.connect(g); g.connect(bus); os.start(t); os.stop(t+dur+0.03);
}
function noise(dur,vol,ft,f0,f1,q,x){
  x=x||{}; const t=cur.t+(x.at||0), s=AC.createBufferSource(), f=AC.createBiquadFilter(), g=AC.createGain();
  s.buffer=NB; f.type=ft; f.Q.value=q||1; f.frequency.setValueAtTime(f0*cur.k,t);
  if(f1!==f0) f.frequency.exponentialRampToValueAtTime(Math.max(20,f1*cur.k),t+dur);
  env(g,t,vol*cur.v,dur,Math.min(0.005,dur*0.4));
  s.connect(f); f.connect(g); g.connect(bus); s.start(t,Math.random()*0.9); s.stop(t+dur+0.03);
}
function seq(P){
  let end=0;
  for(const [f,at,d] of P.seq){
    tone(P.type,f,f,d,P.vol,{at,cut:P.cut});
    if(P.harm) tone(P.harm[0],f*P.harm[1],f*P.harm[1],d,P.vol*P.harm[2],{at});
    end=Math.max(end,at+d);
  }
  return end+0.05;
}

const FN={
  draw(P){ noise(P.dur,P.vol,'bandpass',P.f0,P.f1,P.q); noise(0.02,P.vol*.5,'highpass',4000,4000,.7,{at:P.dur*.85}); return P.dur+.05; },
  shuffle(P){ for(let i=0;i<P.n;i++) noise(.07,P.vol*rnd(.7,1),'bandpass',P.f0*rnd(.9,1.2),P.f1,P.q,{at:i*P.step+rnd(0,.012)}); return P.n*P.step+.1; },
  hover(P){ tone('square',P.f0,P.f1,P.dur,P.vol); return P.dur+.02; },
  play(P){ tone('sine',P.f0,P.f1,P.dur,P.vol); noise(P.dur*.8,P.vol*.9,'lowpass',2400,250,.8); tone('square',1300,900,.025,P.vol*.35); return P.dur+.05; },
  deny(P){ tone('triangle',P.f0,P.f1,P.dur,P.vol); tone('triangle',P.f0*.8,P.f1*.8,P.dur,P.vol*.8,{at:P.dur*.7}); noise(.05,P.vol*.4,'lowpass',500,200,1); return P.dur*1.7+.05; },
  hit(P){ const S=cur.s, w=.55+.45*S, d=P.dur*(.8+.3*S);
    tone('square',P.f0/Math.pow(S,.3),P.f1,d,P.vol*w); noise(d,P.vol*w*.8,'bandpass',P.nf,P.nf*.4,.9);
    if(S>1.3) tone('sine',120,45,.18,P.vol*Math.min(1,S-1)); return d+.08; },
  crit(P){ const S=cur.s, w=.7+.3*Math.min(S,1.5);
    tone('sine',P.boom,40,P.dur,P.vol*.9*w); tone('sawtooth',P.sw0,P.sw1,P.dur*.5,P.vol*.5*w,{cut:3000});
    tone('square',P.f0,P.f1,.12,P.vol*.5*w,{at:.03}); noise(P.dur,P.vol*.7*w,'bandpass',3000,300,.7); noise(.35,P.vol*.35,'highpass',5000,7000,.7,{at:.05});
    return P.dur+.1; },
  hurt(P){ const S=cur.s, w=.6+.4*S;
    tone('sawtooth',P.f0,P.f1,P.dur,P.vol*w,{cut:1800}); tone('square',P.f0*1.5,P.f1*1.4,P.dur*.8,P.vol*.25*w,{det:30}); noise(P.dur*.6,P.vol*.5*w,'lowpass',1800,300,.8);
    return P.dur+.05; },
  block(P){ tone('square',P.f0,P.f0*.98,P.dur,P.vol,{cut:4500}); tone('square',P.f0*1.504,P.f0*1.5,P.dur*.8,P.vol*.6,{cut:4500}); noise(.05,P.vol*.6,'highpass',3000,3000,.7); return P.dur+.05; },
  shatter(P){ tone('square',1800,400,.06,P.vol*.7); noise(P.dur,P.vol*.6,'highpass',P.lo,P.hi,.7);
    for(let i=0;i<P.n;i++){ const f=rnd(P.lo,P.hi); tone('sine',f,f*.8,rnd(.05,.1),P.vol*.35,{at:rnd(0,P.dur)}); } return P.dur+.15; },
  energy(P){ tone('triangle',P.f0,P.f1,P.dur,P.vol); tone('sine',P.f1,P.f1,.1,P.vol*.5,{at:P.dur*.9}); return P.dur+.15; },
  enemyDown(P){ tone('square',P.f0,P.f1,P.dur,P.vol,{cut:2500}); tone('square',P.f0*.5,P.f1,P.dur,P.vol*.4,{at:.05}); noise(P.dur,P.vol*.7,'lowpass',2500,150,.8); return P.dur+.1; },
  click(P){ tone('square',P.f0,P.f1,P.dur,P.vol); return P.dur+.02; }
};
for(const n of ['select','heal','buff','debuff','turnStart','enemyTurn','win','lose','coin']) FN[n]=seq;

function play(name,o){
  o=o||{}; const P=SFX_CFG[name], f=FN[name];
  if(!P||!f){ if(!play.w) play.w={}; if(!play.w[name]){ play.w[name]=1; console.warn('[NekoSFX] 没有这个音效：'+name); } return false; }
  if(muted()||!ensure()) return false;
  if(AC.state==='suspended') AC.resume().catch(()=>{});
  const t=AC.currentTime, ts=t+(o.delay||0);
  const gap=o.gap!==undefined?o.gap:(P.gap!==undefined?P.gap:SFX_CFG.gap);
  if(last[name]!==undefined&&Math.abs(ts-last[name])<gap) return false;
  all=all.filter(e=>e>t); if(all.length>=SFX_CFG.maxVoices) return false;
  const list=(act[name]=(act[name]||[]).filter(v=>v.e>t));
  if(list.filter(v=>v.s<=ts+0.001&&v.e>ts).length>=(P.poly||SFX_CFG.poly)) return false;
  last[name]=ts;
  cur={t:ts,k:(o.pitch||1)*(1+rnd(-1,1)*SFX_CFG.jitter),s:clamp(o.strength===undefined?1:+o.strength,.3,2),v:o.volume===undefined?1:+o.volume};
  try{ const d=f(P)||.3; list.push({s:ts,e:ts+d}); all.push(ts+d); }catch(e){ console.warn('[NekoSFX] '+name+' 出错',e); }
  return true;
}
function strengthOf(dmg,ref){ return clamp(.5+(dmg||0)/(ref||10)*.5,.5,2); }

function hookFn(name,cb,o){
  o=o||{}; const own=o.owner||window, old=own[name];
  if(typeof old!=='function'){ console.warn('[NekoSFX] 找不到函数 '+name+'，请手动接入'); return false; }
  own[name]=function(){ const a=arguments;
    if(o.before){ try{ cb.call(this,a); }catch(e){ console.warn(e); } }
    const r=old.apply(this,a);
    if(!o.before){ try{ cb.call(this,a,r); }catch(e){ console.warn(e); } }
    return r; };
  return true;
}
const api={CFG:SFX_CFG,prefs,hook,play,unlock,hookFn,strengthOf,savePrefs,ext,
  list:()=>Object.keys(FN),
  setVolume(v){
    prefs.sfx=clamp(+v||0,0,1); savePrefs(); setVol();
    /* 与本体设置同步（0~100），这样菜单里的音效滑条不会显示成另一个值 */
    try{ const s=JSON.parse(localStorage.getItem(SFX_CFG.settingsKey)||'{}');
      s.sfx=Math.round(prefs.sfx*100); sc=null;
      localStorage.setItem(SFX_CFG.settingsKey,JSON.stringify(s)); }catch(e){}
  },
  getVolume:()=>prefs.sfx,
  mute(b){ ownMute=(b===undefined)?!ownMute:!!b; setVol(); return ownMute; },
  isMuted:muted,
  /* 第110轮：refresh 连读取时间戳一起清 —— 否则 500ms 缓存窗口里 ext()/muted()
   * 会读到 null（音量按 1、静音判成没静音），光剑音在滑条归零后仍响半秒。 */
  refresh(){ sc=null; sct=-1e9; setVol(); },        /* 本体滑条改过后立刻生效（不等 500ms 缓存） */
  get unlocked(){ return unlocked; },
  get ctx(){ return AC; }
};
/* 第110轮（A1938）：光剑音效增量（neko_saber.js）要用内部合成工具，
 * 在 return api 前把它们暴露成一个 kit —— 补丁步骤 1 的那一行。 */
api.kit={FN,rnd,clamp,ensure,muted,get AC(){return AC;},get bus(){return bus;},get NB(){return NB;},get cur(){return cur;}};   /* 光剑增量用：暴露合成工具 */
if(SFX_CFG.ownMKey) addEventListener('keydown',e=>{ if(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey) api.mute(); },true);
return api;
})();

/* ================= 块 D：F8 试听面板（调试用） =================
 * 正式版把这一段和 #nsfx-panel 的 CSS 一起删掉即可，不影响战斗音效。
 * BGM 按钮改成第107轮的 NekoBgm 曲库（成品 ogg）。 */
(() => {
const KEY='F8';
const LABEL={draw:'抽牌',shuffle:'洗牌',hover:'悬停',select:'选中',play:'出牌落桌',deny:'无法出牌',hit:'普通攻击',crit:'暴击/大招',hurt:'受击',
  block:'格挡',shatter:'护盾破碎',heal:'回血',buff:'增益',debuff:'减益',energy:'费用恢复',turnStart:'我方回合',enemyTurn:'敌方回合',
  enemyDown:'敌人倒下',win:'胜利',lose:'失败',click:'按钮点击',coin:'金币'};
let box=null,st=1,pt=1;
const el=(t,c,p,x)=>{ const e=document.createElement(t); if(c) e.className=c; if(x!==undefined) e.textContent=x; if(p) p.appendChild(e); return e; };
function slider(p,name,min,max,step,val,fn){
  const r=el('div','row',p); el('b','',r,name); const s=el('input','',r), v=el('i','',r,String(val));
  s.type='range'; s.min=min; s.max=max; s.step=step; s.value=val;
  s.oninput=()=>{ v.textContent=(+s.value).toFixed(2); fn(+s.value); };
}
function build(){
  /* 第110轮：面板样式自带（本体/地牢没像卡牌页那样在 CSS 里写一遍）。
   * 已经存在就跳过，和 cards.html 里的同名规则不冲突。 */
  if(!document.getElementById('nsfx-style')){
    const css=document.createElement('style'); css.id='nsfx-style';
    css.textContent='#nsfx-panel{position:fixed;right:8px;top:8px;z-index:100000;width:270px;max-height:92vh;overflow:auto;padding:8px 10px;display:none;'+
      'background:rgba(14,18,32,.94);color:#dfe8ff;font:12px/1.5 "Microsoft YaHei",monospace;border:2px solid #6c8cff;border-radius:6px}'+
      '#nsfx-panel.on{display:block}#nsfx-panel h4{margin:8px 0 4px;font-size:12px;color:#ffd98a}'+
      '#nsfx-panel .row{display:flex;gap:6px;align-items:center;margin:3px 0}#nsfx-panel .row b{width:54px;font-weight:400}'+
      '#nsfx-panel .row input{flex:1;min-width:0}#nsfx-panel .row i{width:34px;text-align:right;font-style:normal;color:#9fb4ff}'+
      '#nsfx-panel .btns{display:flex;flex-wrap:wrap;gap:4px}'+
      '#nsfx-panel button{font:inherit;color:#fff;background:#2a3566;border:1px solid #5a70c8;border-radius:3px;padding:2px 7px;cursor:pointer}'+
      '#nsfx-panel button:hover{background:#3b4a8a}';
    document.head.appendChild(css);
  }
  box=el('div','',document.body); box.id='nsfx-panel';
  el('h4','',box,'音效试听（'+KEY+' 开关）');
  slider(box,'SFX音量',0,1,.01,NekoSFX.getVolume(),v=>NekoSFX.setVolume(v));
  slider(box,'BGM音量',0,100,5,(typeof NekoBgm!=='undefined'?Math.round(NekoBgm.volume*100):70),
    v=>{ if(typeof NekoBgm!=='undefined'){ NekoBgm.setVolume(v);
      try{ const s=JSON.parse(localStorage.getItem('neko_settings_v1')||'{}'); s.bgm=v;
        localStorage.setItem('neko_settings_v1',JSON.stringify(s)); }catch(e){} } });
  slider(box,'力度',.3,2,.05,1,v=>{ st=v; });
  slider(box,'音高',.7,1.4,.01,1,v=>{ pt=v; });
  const m=el('button','',box,'静音：关'); m.onclick=()=>{ m.textContent='静音：'+(NekoSFX.mute()?'开':'关'); };
  el('h4','',box,'音效');
  const g=el('div','btns',box);
  for(const n of NekoSFX.list()){ const b=el('button','',g,LABEL[n]||n); b.title=n; b.onclick=()=>NekoSFX.play(n,{strength:st,pitch:pt,gap:0}); }
  el('h4','',box,'BGM（第107轮成品曲）');
  const h=el('div','btns',box);
  for(const n of ['title','town','home','tavern','spring','shop','wild','boss']){
    const b=el('button','',h,'▶ '+n);
    b.onclick=()=>{ if(typeof NekoBgm!=='undefined') NekoBgm.setTrack(n); };
  }
  el('button','',h,'■ 停').onclick=()=>{ if(typeof NekoBgm!=='undefined') NekoBgm.setTrack(null); };
  box.addEventListener('pointerdown',e=>e.stopPropagation());
}
addEventListener('keydown',e=>{ if(e.code!==KEY||e.repeat) return; e.preventDefault(); if(!box) build(); box.classList.toggle('on'); },true);
})();