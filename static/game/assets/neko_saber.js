/* ================= 第110轮（A1938）：光剑 / 能量刃音效增量（NekoSaber） =================
 * 来源：claude 大小姐的《光剑音效补丁_NekoSaber-A1938.md》步骤 2，原样落地。
 * 依赖：assets/neko_sfx.js（块 B 的 NekoSFX.kit / 块 D 的 F8 面板），顺序必须是
 *        neko_sfx.js → neko_bgm.js → 本文件。
 *
 * 六个音效挂进 NekoSFX 的 FN 表，所以静音、防叠音、随机抖动音高、strength/pitch/delay
 * 全部沿用 play()，不用另写一套：
 *   saber_swing  挥空（三种变体随机，不连续重复；力度越大越短越尖）
 *   saber_hit    命中（「滋」+ 非谐和金属 + 低频一击 + 电火花）
 *   saber_crit   重击命中（更亮、上扫、长电弧）
 *   saber_clash  兵器/护盾相撞（失谐拍频 + 长电弧）
 *   saber_on / saber_off  拔剑 / 收剑
 * 另有待机嗡鸣 NekoSFX.saberHum(true/false)（默认总开关关着，与 BGM 低频不抢频段）
 * 与便捷函数 saberStrike / saberClash；参数全在 NekoSFX.CFG.saber。
 *
 * 琉璃接入说明：
 *  · 本体/地牢的挥剑有出手动画（先挥、几帧后才结算），所以走「出手瞬间 saber_swing、
 *    命中结算 saber_hit/saber_crit」两段式，不用 saberStrike 的一体式。
 *  · 卡牌页没加载本文件（那边的武器是星光法杖，沿用第108轮 NekoSFX 22 音口径）。
 *  · 合成音不读任何音频文件，file:// 下也能出声；首次交互后解锁。
 */
/* ===== NekoSaber：光剑/能量刃音效增量（依赖 NekoSFX.kit）===== */
(()=>{
const K=NekoSFX.kit, CFG=NekoSFX.CFG;
if(!K){ console.warn('[Saber] 没找到 NekoSFX.kit：请先在块 B 的 return api; 前加那一行'); return; }
const {FN,rnd,clamp}=K;

/* ---------- SFX_CFG.saber：参数全在这里，控制台实时改，再用 F8 听 ----------
 label 面板按钮名  vol 音量  gap 同名最短间隔(秒)  poly 同名并发
 metal 金属泛音：f 基频 r 频率倍数 g 音量比 t 波形 dec 衰减秒 | sp 电火花：n 基础个数 k 每多1力度加几个 max 上限 tail 持续秒 hi 频段 */
const S=CFG.saber={
  hitDelay:.14,    // saberStrike：挥空到命中的间隔，约等于挥空音的峰值时刻
  swing:{label:'光剑·挥空',vol:.42,gap:.12,poly:3,
    wind:1.0,      // 风声音量比
    buzz:.5,       // 挥动时嗡鸣音量比
    duck:.6,       // 待机嗡鸣开着时，挥空自带嗡鸣压到这个比例，免得叠厚
    forceVariant:null,   // null=随机且不连续重复；0/1/2=固定变体
    // 变体：dur 时长 pm 嗡鸣最大升调倍率 pk 峰值位置(0~1) nf/cut=[起,峰,末] 风声中心频率/嗡鸣低通 tail 峰后「嗡」尾巴 q 风声Q
    v:[{dur:.36,pm:2.4,pk:.38,nf:[500,2600,900],cut:[300,2200,500],tail:.25,q:1.1},
       {dur:.30,pm:3.0,pk:.30,nf:[800,3600,1200],cut:[400,3000,700],tail:.15,q:1.6},
       {dur:.42,pm:2.0,pk:.45,nf:[400,2000,600],cut:[250,1600,400],tail:.40,q:.8}]},
  hit:{label:'光剑·命中',vol:.5,gap:.05,poly:3,
    zz:{f:[5200,2200],dur:.09,vol:.8},                    // 「滋」噪声爆发
    metal:{f:420,r:[1,2.76,5.4],g:[1,.55,.3],t:['sine','square','sine'],dec:[.16,.1,.06]},   // 「咑」非谐和金属
    thump:{f0:170,f1:55,dur:.09,vol:.6},                  // 低频一击
    bz:{vol:.5,dur:.22},                                  // 命中瞬间嗡鸣一涌
    sp:{n:3,k:3,max:14,tail:.28,vol:.5,hi:[3500,9000]}},
  crit:{label:'光剑·暴击',vol:.62,gap:.1,poly:2,
    zz:{f:[7000,2500],dur:.12,vol:1},
    metal:{f:620,r:[1,2.76,5.4,8.93],g:[1,.6,.4,.2],t:['sine','square','sine','sine'],dec:[.3,.2,.12,.08]},
    thump:{f0:130,f1:38,dur:.2,vol:1},
    zap:{f0:300,f1:3600,dur:.14,vol:.45},                 // 上扫「咻」，更亮
    arc:{f:[7000,3500],dur:.4,vol:.5,hz:48},              // 电弧嘶声
    bz:{vol:.6,dur:.3},
    sp:{n:5,k:4,max:16,tail:.45,vol:.5,hi:[3500,10000]}},
  clash:{label:'光剑·格挡碰撞',vol:.55,gap:.1,poly:2,
    zz:{f:[6000,3000],dur:.1,vol:.7},
    metal:{f:800,r:[1,1.012,2.76,5.4,8.93],g:[1,.7,.6,.35,.2],t:['sine','sine','square','sine','sine'],dec:[.4,.4,.25,.15,.1]},   // 1.012 是故意失谐，产生拍频闪烁
    thump:{f0:200,f1:70,dur:.08,vol:.5},
    arc:{f:[6500,3000],dur:.55,vol:.5,hz:42},             // 较长的电弧嘶声
    bz:{vol:.6,dur:.45,hz:34,depth:.6},                   // 两股嗡鸣撞在一起，颤动更深
    sp:{n:5,k:4,max:16,tail:.5,vol:.5,hi:[3500,9000]}},
  on:{label:'光剑·开剑',vol:.45,gap:.3,poly:1,dur:.6,bz:1,ig:.5,
    mul:[[0,.5],[.34,1.25],[.55,1]],cut:[[0,200],[.34,2400],[.58,1200]],   // 嗡鸣由低到高展开
    clang:{f:760,at:.22,r:[1,2.76,5.4],g:[1,.45,.25],t:['sine','square','sine'],dec:[.4,.25,.14]},   // 「锵」
    sp:{n:3,k:0,max:6,tail:.2,vol:.4,hi:[3500,8000]}},
  off:{label:'光剑·收剑',vol:.42,gap:.3,poly:1,dur:.5,bz:1,ig:.4,
    mul:[[0,1.05],[.42,.4]],cut:[[0,1800],[.42,150]],       // 反向下沉
    thump:{f0:260,f1:60,dur:.14,vol:.6},
    sp:{n:2,k:0,max:4,tail:.15,vol:.4,hi:[3000,7000]}},
  hum:{enabled:false,    // 待机嗡鸣总开关，默认关（取舍见接入说明）。panel 试听不受限
    vol:.09,base:90,det:8,cut:650,q:1.2,   // base 基频Hz；det 第二根(180Hz)失谐音分
    am:{hz:6.5,depth:.1},wob:{hz:.4,depth:160},   // am 幅度颤动；wob 截止频率慢漂移
    motionPitch:.5,motionVol:.8,motionCut:1.2,    // 运动量 1 时：音高 +50%，音量 +80%，截止 +120%
    motionHold:150,        // 超过这么多毫秒没人调 setSaberMotion，运动量自动回落
    fadeIn:.35,fadeOut:.4}
};
for(const n of ['swing','hit','crit','clash','on','off']) CFG['saber_'+n]=S[n];   // 别名：让 play('saber_xxx') 找得到，且和 SFX_CFG.saber 是同一对象

/* ---------- 合成原语（比 1215 的 tone/noise 多了「多点路径」，才能做上扬再回落）---------- */
function path(p,t,pts,m){ p.setValueAtTime(Math.max(.01,pts[0][1]*m),t+pts[0][0]);   // 参数路径 [[秒,值],…]，指数过渡
  for(let i=1;i<pts.length;i++) p.exponentialRampToValueAtTime(Math.max(.01,pts[i][1]*m),t+pts[i][0]); }
function envG(g,t,pts,vol){ g.gain.setValueAtTime(.0001,t+pts[0][0]); let pv=.0001;   // 包络 [[秒,0~1],…]：升用线性，降用指数
  for(let i=1;i<pts.length;i++){ const v=Math.max(.0001,pts[i][1]*vol), tt=t+pts[i][0];
    if(v>=pv) g.gain.linearRampToValueAtTime(v,tt); else g.gain.exponentialRampToValueAtTime(v,tt); pv=v; } }
function am(from,hz,d,t,end,type){ const A=K.AC,m=A.createGain(),l=A.createOscillator(),lg=A.createGain();   // 幅度调制：增益在 1-d~1 之间抖
  m.gain.value=1-d/2; l.type=type||'sine'; l.frequency.value=hz; lg.gain.value=d/2; l.connect(lg); lg.connect(m.gain);
  l.start(t); if(end) l.stop(end); from.connect(m); m.l=l; return m; }
function osc(type,pts,env,vol,o){ o=o||{}; const A=K.AC,c=K.cur,t=c.t+(o.at||0),end=t+env[env.length-1][0]+.04;
  const os=A.createOscillator(),g=A.createGain(); os.type=type; path(os.frequency,t,pts,c.k); envG(g,t,env,vol*c.v); let n=os;
  if(o.cut){ const f=A.createBiquadFilter(); f.type='lowpass'; f.Q.value=o.q||1;
    if(Array.isArray(o.cut)) path(f.frequency,t,o.cut,c.k); else f.frequency.value=o.cut; os.connect(f); n=f; }
  n.connect(g); g.connect(K.bus); os.start(t); os.stop(end); }
function nz(ft,pts,q,env,vol,o){ o=o||{}; const A=K.AC,c=K.cur,t=c.t+(o.at||0),end=t+env[env.length-1][0]+.04;
  const s=A.createBufferSource(),f=A.createBiquadFilter(),g=A.createGain(); s.buffer=K.NB; f.type=ft; f.Q.value=q; path(f.frequency,t,pts,c.k); envG(g,t,env,vol*c.v);
  s.connect(f); let n=f; if(o.am) n=am(f,o.am.hz,o.am.depth,t,end,o.am.type); n.connect(g); g.connect(K.bus); s.start(t,Math.random()*1.2); s.stop(end); }

/* 嗡鸣层：两个失谐锯齿(90/180Hz) → 低通 → 颤动 → 包络。o:{mul 音高倍率路径, cut 截止路径, env 包络, amHz, amDepth, at} */
function buzz(d,vol,o){ const A=K.AC,c=K.cur,H=S.hum,t=c.t+(o.at||0),end=t+d+.05,f=A.createBiquadFilter(),g=A.createGain();
  f.type='lowpass'; f.Q.value=H.q; path(f.frequency,t,o.cut,c.k);
  [[1,0],[2,H.det]].forEach(([m,det])=>{ const os=A.createOscillator(); os.type='sawtooth'; path(os.frequency,t,o.mul.map(p=>[p[0],p[1]*H.base*m]),c.k); os.detune.value=det; os.connect(f); os.start(t); os.stop(end); });
  const a=am(f,o.amHz||H.am.hz,o.amDepth===undefined?H.am.depth:o.amDepth,t,end); envG(g,t,o.env,vol*.5*c.v); a.connect(g); g.connect(K.bus); }

function ring(M,vol,at,ds){ M.r.forEach((r,i)=>{ const f=M.f*r,d=M.dec[i]*ds;   // 非谐和金属泛音，快速衰减
  osc(M.t[i]||'sine',[[0,f],[d,f*.985]],[[0,0],[.003,1],[d,0]],vol*M.g[i]*.5,{at,cut:7000}); }); }
function spk(Q,s,at0,vol){ const n=Math.min(Q.max,Math.max(1,Math.round(Q.n+Q.k*(s-.5)))),tl=Q.tail*(.8+.3*s);   // 随机劈啪电火花：越靠后越稀越轻
  for(let i=0;i<n;i++){ const r=Math.random(),at=at0+tl*Math.pow(r,1.6),a=vol*Q.vol*rnd(.4,1)*(1-.7*r),f=rnd(Q.hi[0],Q.hi[1]);
    if(Math.random()<.3) osc('square',[[0,f],[.012,f*.6]],[[0,0],[.002,1],[.012,0]],a*.5,{at,cut:6000});
    else nz('highpass',[[0,f],[.01,f]],.8,[[0,0],[.002,1],[.012,0]],a,{at}); } return at0+tl; }

/* ---------- 待机嗡鸣（先声明，挥空要用）---------- */
let HU=null,want=false,mT=0,mC=0,mAt=0,mSt=false;
function motion(m,sticky){ mT=clamp(+m||0,0,1); mAt=performance.now(); mSt=!!sticky; }

/* ---------- 各音效 ---------- */
let lastV=-1;
FN.saber_swing=P=>{ const s=K.cur.s,sw=.55+.45*s; let i=P.forceVariant;
  if(i==null){ do{ i=Math.floor(Math.random()*P.v.length); }while(i===lastV&&P.v.length>1); } lastV=i;   // 随机变体，不连续重复
  const v=P.v[clamp(i|0,0,P.v.length-1)], d=v.dur*(1.12-.12*s), pk=d*v.pk, pm=1+(v.pm-1)*(.5+.5*s), up=.8+.2*s;   // strength 越大：越短、越尖、扫得越高
  buzz(d,P.vol*P.buzz*sw*(HU?P.duck:1),{mul:[[0,1],[pk,pm],[d,1.05]],cut:[[0,v.cut[0]],[pk,v.cut[1]*up],[d,v.cut[2]]],env:[[0,0],[pk,1],[d*.8,v.tail],[d,0]]});   // 「嗡」：上扬再回落(多普勒)
  nz('bandpass',[[0,v.nf[0]],[pk,v.nf[1]*up],[d,v.nf[2]]],v.q,[[0,0],[pk*.9,1],[d*.9,0]],P.vol*P.wind*sw);   // 「呼」：带通风声
  if(HU) motion(.55+.35*s);   // 待机嗡鸣开着时，挥一下顺带抬一下音高
  return d+.1; };

function strike(P){ const s=K.cur.s,w=.6+.4*s,z=P.zz,ds=.8+.3*s,T=P.thump,B=P.bz;   // 命中/暴击/碰撞共用
  nz('bandpass',[[0,z.f[0]],[z.dur,z.f[1]]],1.2,[[0,0],[.004,1],[z.dur,0]],P.vol*z.vol*w);      // 「滋」
  ring(P.metal,P.vol*w,z.dur*.5,ds);                                                             // 「咑」
  osc('sine',[[0,T.f0],[T.dur,T.f1]],[[0,0],[.004,1],[T.dur,0]],P.vol*T.vol*clamp(s,.4,1.6),{at:z.dur*.5});
  buzz(B.dur,P.vol*B.vol*w,{mul:[[0,1.6],[B.dur,.95]],cut:[[0,2200],[B.dur,500]],env:[[0,0],[.01,1],[B.dur,0]],amHz:B.hz,amDepth:B.depth});
  if(P.zap) osc('sawtooth',[[0,P.zap.f0],[P.zap.dur,P.zap.f1]],[[0,0],[.01,1],[P.zap.dur,0]],P.vol*P.zap.vol*w,{cut:5000});
  if(P.arc){ const A=P.arc; nz('bandpass',[[0,A.f[0]],[A.dur,A.f[1]]],1.5,[[0,0],[.02,1],[A.dur*.4,.5],[A.dur,0]],P.vol*A.vol*w,{at:z.dur*.5,am:{hz:A.hz*rnd(.9,1.1),depth:.8,type:'square'}}); }   // 电弧「滋滋滋」
  const e=spk(P.sp,s,z.dur*.6,P.vol);                                                            // 尾巴：劈啪火花
  return Math.max(e,P.arc?P.arc.dur:0,.3)+.15; }
FN.saber_hit=FN.saber_crit=FN.saber_clash=strike;

FN.saber_on=P=>{ const d=P.dur;
  buzz(d,P.vol*P.bz,{mul:P.mul,cut:P.cut,env:[[0,0],[.08,1],[d*.8,.8],[d,0]]});
  nz('bandpass',[[0,1500],[d*.6,4000]],.9,[[0,0],[.05,1],[d*.5,0]],P.vol*P.ig);                 // 点燃的「呲」
  ring(P.clang,P.vol,P.clang.at,1); spk(P.sp,1,.05,P.vol); return d+.4; };                       // 「锵」+火花
FN.saber_off=P=>{ const d=P.dur,T=P.thump;
  buzz(d,P.vol*P.bz,{mul:P.mul,cut:P.cut,env:[[0,0],[.02,1],[d*.55,.5],[d,0]]});
  nz('bandpass',[[0,3500],[d*.5,800]],1,[[0,0],[.03,1],[d*.5,0]],P.vol*P.ig);
  osc('sine',[[0,T.f0],[T.dur,T.f1]],[[0,0],[.005,1],[T.dur,0]],P.vol*T.vol,{at:d*.55});        // 收束的一声「吭」
  spk(P.sp,1,0,P.vol); return d+.2; };

/* ---------- 待机嗡鸣：持续音，淡入淡出，随运动量实时变化 ---------- */
function humOn(){ if(HU) return true; if(!K.ensure()) return false;
  const A=K.AC,c=S.hum,t=A.currentTime,f=A.createBiquadFilter(),g=A.createGain(),oa=A.createOscillator(),ob=A.createOscillator();
  f.type='lowpass'; f.Q.value=c.q; f.frequency.value=c.cut; oa.type=ob.type='sawtooth'; oa.frequency.value=c.base; ob.frequency.value=c.base*2; ob.detune.value=c.det;
  oa.connect(f); ob.connect(f); const a=am(f,c.am.hz,c.am.depth,t); g.gain.value=.0001; a.connect(g); g.connect(K.bus);
  const wl=A.createOscillator(),wg=A.createGain(); wl.frequency.value=c.wob.hz; wg.gain.value=c.wob.depth; wl.connect(wg); wg.connect(f.frequency);   // 截止频率慢漂移
  wl.start(t); oa.start(t); ob.start(t);
  const h=HU={f,g,oa,ob,a,wl,alive:true,iv:setInterval(()=>tick(h),50)}; tick(h); return true; }
function tick(h){ const A=K.AC,c=S.hum,t=A.currentTime;   // 每 50ms 一次：读 CFG(所以能实时调)、查静音、平滑运动量
  if(h===HU){ if(!mSt&&performance.now()-mAt>c.motionHold) mT*=.82; mC+=(mT-mC)*.4; }
  const m=h===HU?mC:0, off=!h.alive||K.muted()||document.hidden;   // 静音/切后台/已关闭 → 淡到 0
  h.g.gain.setTargetAtTime(off?.0001:c.vol*(1+m*c.motionVol),t,(h.alive?c.fadeIn:c.fadeOut)/3);
  const p=1+m*c.motionPitch; h.oa.frequency.setTargetAtTime(c.base*p,t,.05); h.ob.frequency.setTargetAtTime(c.base*2*p,t,.05);
  h.f.frequency.setTargetAtTime(c.cut*(1+m*c.motionCut),t,.05); }
function humOff(){ const h=HU; if(!h) return; HU=null; h.alive=false; tick(h);
  setTimeout(()=>{ clearInterval(h.iv); [h.oa,h.ob,h.wl,h.a.l].forEach(n=>{ try{ n.stop(); }catch(e){} }); try{ h.g.disconnect(); }catch(e){} },(S.hum.fadeOut+.3)*1000); }
['pointerdown','keydown','touchstart','click'].forEach(ev=>addEventListener(ev,()=>{ if(want&&!HU) humOn(); },{capture:true,passive:true}));   // 首次交互前要求开嗡鸣的，交互后补上

/* ---------- 对外 API ---------- */
NekoSFX.saberHum=(on,force)=>{ if(on===undefined) on=!want;   // 不传参=切换
  if(!on){ want=false; humOff(); return false; }
  if(!S.hum.enabled&&!force){ want=false; return false; }    // 总开关没开：静默忽略
  want=true; return humOn(); };
NekoSFX.setSaberMotion=(m,sticky)=>{ if(HU) motion(m,sticky); };   // m=0~1；sticky=true 则不自动回落（面板用）
NekoSFX.saberStrike=o=>{ o=o||{}; const sw=o.swing!==false;       // 挥空 + 延迟命中，伤害瞬间结算的场合一行搞定
  if(sw) NekoSFX.play('saber_swing',{strength:o.strength,pitch:o.pitch});
  NekoSFX.play(o.crit?'saber_crit':'saber_hit',{strength:o.strength,pitch:o.pitch,delay:(sw?S.hitDelay:0)+(o.delay||0)}); };
NekoSFX.saberClash=o=>{ o=o||{}; NekoSFX.play('saber_clash',{strength:o.strength,pitch:o.pitch,delay:o.delay}); };

/* ---------- F8 面板：主列表自动有新音效；这里只改中文名 + 加专项区（删面板时连这段一起删）---------- */
(()=>{
const el=(t,c,p,x)=>{ const e=document.createElement(t); if(c) e.className=c; if(x!==undefined) e.textContent=x; if(p) p.appendChild(e); return e; };
function attach(){ const box=document.getElementById('nsfx-panel'); if(!box||box.querySelector('#nsfx-saber')) return;
  box.querySelectorAll('button[title^="saber_"]').forEach(b=>{ const P=CFG[b.title]; if(P&&P.label) b.textContent=P.label; });
  const st=()=>{ const r=box.querySelectorAll('input[type=range]')[2]; return r?+r.value:1; };   // 借用面板的「力度」滑条
  const sec=el('div','',box); sec.id='nsfx-saber'; el('h4','',sec,'光剑 · 专项试听');
  const g=el('div','btns',sec), B=(t,fn)=>{ el('button','',g,t).onclick=fn; };
  [0,1,2].forEach(i=>B('挥空变体'+(i+1),()=>{ const P=S.swing,o=P.forceVariant; P.forceVariant=i; NekoSFX.play('saber_swing',{gap:0,strength:st()}); P.forceVariant=o; }));
  B('挥+命中',()=>NekoSFX.saberStrike({strength:st()}));
  B('挥+暴击',()=>NekoSFX.saberStrike({strength:st(),crit:true}));
  B('整套演示',()=>{ const p=NekoSFX.play; p('saber_on'); p('saber_swing',{delay:.9,gap:0}); p('saber_hit',{delay:1.05,gap:0}); p('saber_clash',{delay:1.8,gap:0}); p('saber_off',{delay:2.7}); });
  let hv=false; const hb=el('button','',g,'待机嗡鸣：关');
  hb.onclick=()=>{ hv=!hv; NekoSFX.saberHum(hv,true); hb.textContent='待机嗡鸣：'+(hv?'开':'关'); };
  const r=el('div','row',sec); el('b','',r,'挥动速度'); const s=el('input','',r); s.type='range'; s.min=0; s.max=1; s.step=.01; s.value=0;
  s.oninput=()=>NekoSFX.setSaberMotion(+s.value,true);
  el('div','',sec,'调参：控制台 NekoSFX.CFG.saber.hum.vol=0.12 之类，嗡鸣实时生效；其余音效下次触发生效。'); }
addEventListener('keydown',()=>setTimeout(attach,0),true);   // 面板在第一次按 F8 时才建，建完补上
})();
})();
