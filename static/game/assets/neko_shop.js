/* ================= 第111轮：便利店打工音效（NekoSFX 增量 shop_*） =================
 * 来源：claude 大小姐的《便利店音效补丁_shop-A1951.md》块 S（21 个音 + 可选冰柜底噪）。
 * 依赖：neko_sfx.js（块 B 的 NekoSFX、块 D 的 F8 面板）已经先装载。
 * 全部 WebAudio 现场合成，不用音频文件。分工：
 *   FN['shop_xxx']  合成函数      CFG.shop.xxx  音色参数（控制台可实时改）
 *   CFG['shop_xxx'] 同一份配置对象的别名（F8 列表靠 FN 的键生成）
 *   快捷函数 NekoSFX.shopFx.{scan,pick,tip,star,stars,comboUp,comboStrength}
 *   冰柜底噪 NekoSFX.shopAmbience(true/false)  默认关，不存档
 * 接入在 town/job_store.html 里（SND 对象，逐条挂在真实函数上）。
 * ===================================================== */
(()=>{
if(typeof NekoSFX==='undefined'||!NekoSFX.kit){ console.error('[shop sfx] 缺少 NekoSFX 或 NekoSFX.kit，请先改块 B'); return; }
if(NekoSFX.shopFx) return;                      // 防止重复粘贴
const K=NekoSFX.kit, FN=K.FN, CFG=NekoSFX.CFG, rnd=K.rnd, clamp=K.clamp;
const any=a=>a[(Math.random()*a.length)|0];

/* ---------- SFX_CFG.shop：音色参数全在这（控制台可实时改，如 NekoSFX.CFG.shop.scan.vol=.2）----------
 seq=[[频率,开始秒,时长秒],…]  bell=true 用铃音  harm=叠高八度的倍数  gap=同名最短间隔  poly=同名最多同时几个 */
const S=CFG.shop={
  doorIn:{vol:.3,bell:true,bright:.22,seq:[[784,0,.3],[1175,.15,.32],[988,.32,.95]],gap:.9,poly:1},   // 原创三音：G5→D6→B5，先上后落
  doorOut:{vol:.3,f0:150,f1:70,dur:.12,gap:.4,poly:1},
  scan:{vol:.26,f:1175,semi:1,cap:8,dur:.09,gap:.03,poly:2},          // 连击每级升 semi 个半音，最多升 cap 级
  scanFail:{vol:.3,f0:210,f1:165,dur:.16,gap:.12,poly:1},
  drawer:{vol:.34,ding:1976,gap:.4,poly:1},
  coin:{vol:.24,f:[2400,2000,2800],ring:[.1,.15,.08],gap:.04,poly:4}, // 三种硬币声，随机且不连续重复
  changeOk:{vol:.26,seq:[[1047,0,.09],[1568,.08,.26]],harm:2,gap:.2,poly:1},
  changeBad:{vol:.3,gap:.3,poly:1},
  pick:{vol:.3,step:2,pop:520,rustle:1600,dur:.14,gap:.04,poly:3},    // 第 N 件升 (N-1)*step 个半音
  pickFull:{vol:.26,seq:[[1175,0,.08],[784,.075,.26]],harm:2,gap:.3,poly:1},
  restock:{vol:.34,f0:360,f1:760,dur:.09,gap:.05,poly:3},
  outOfStock:{vol:.24,seq:[[587,0,.13],[466,.17,.3]],cut:1800,gap:1.2,poly:1},   // 柔和两声，gap 防刷屏
  wait:{vol:.2,f0:330,f1:470,gap:.8,poly:1},
  angry:{vol:.3,f0:430,f1:150,dur:.24,gap:.25,poly:2},
  happy:{vol:.26,bell:true,bright:.25,seq:[[1319,0,.45],[1976,.1,.75]],gap:.3,poly:2},
  tip:{vol:.22,n:4,f:[2637,3136,3520,4186],ref:5,gap:.2,poly:2},       // ref：多少元算「力度 1.0」
  combo:{vol:.26,root:523,min:2,every:1,gap:.12,poly:1},               // min：从几连击开始响；every：每几级响一次
  tick30:{vol:.3,f0:1500,drop:.73,gap:2,poly:1},
  shiftEnd:{vol:.3,bell:true,bright:.2,seq:[[1319,0,.5],[1047,.24,.5],[784,.48,.6],[1047,.74,1.3]],gap:3,poly:1},
  star:{vol:.3,f:1047,semis:[0,2,4,7,12],gap:.1,poly:3},               // 第 i 颗星升的半音数
  hot:{vol:.26,f:1760,gap:1,poly:1},
  ambience:{vol:.06,f:110,beat:.7,cut:380,hiss:.5,hissF:700,lfo:.13,depth:.15,fade:1.5}   // 冰柜底噪（不是 FN，不进 F8 的音效按钮）
};

/* ---------- 合成原语（和块 B 同款，经 kit 取 AC/bus/NB/cur）---------- */
function env(g,t,v,dur,atk,flat){
  v=Math.max(.0002,v); g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(v,t+atk);
  if(flat){ const rel=Math.min(.03,dur*.3); g.gain.setValueAtTime(v,t+dur-rel); g.gain.linearRampToValueAtTime(.0001,t+dur); }   // flat：平顶「哔」
  else g.gain.exponentialRampToValueAtTime(.0001,t+dur);
}
function tone(type,f0,f1,dur,vol,x){        // x:{at 延迟秒, atk 起音, cut 低通, flat 平顶包络}
  x=x||{}; const AC=K.AC, c=K.cur, t=c.t+(x.at||0), os=AC.createOscillator(), g=AC.createGain();
  os.type=type; os.frequency.setValueAtTime(f0*c.k,t);
  if(f1!==f0) os.frequency.exponentialRampToValueAtTime(Math.max(20,f1*c.k),t+dur);
  env(g,t,vol*c.v,dur,Math.min(x.atk||.004,dur*.5),x.flat);
  let n=os; const cut=x.cut||((type==='square'||type==='sawtooth')?CFG.softCut:0);
  if(cut){ const f=AC.createBiquadFilter(); f.type='lowpass'; f.frequency.value=cut; os.connect(f); n=f; }
  n.connect(g); g.connect(K.bus); os.start(t); os.stop(t+dur+.03);
}
function noise(dur,vol,ft,f0,f1,q,x){
  x=x||{}; const AC=K.AC, c=K.cur, t=c.t+(x.at||0), s=AC.createBufferSource(), f=AC.createBiquadFilter(), g=AC.createGain();
  s.buffer=K.NB; f.type=ft; f.Q.value=q||1; f.frequency.setValueAtTime(f0*c.k,t);
  if(f1!==f0) f.frequency.exponentialRampToValueAtTime(Math.max(20,f1*c.k),t+dur);
  env(g,t,vol*c.v,dur,Math.min(.005,dur*.4));
  s.connect(f); f.connect(g); g.connect(K.bus); s.start(t,Math.random()*.9); s.stop(t+dur+.03);
}
function bell(f,at,dur,vol,br){             // 铃音：基音 + 2.76 倍、5.4 倍非整数泛音
  br=br===undefined?.25:br;
  tone('sine',f,f,dur,vol,{at,atk:.003});
  tone('sine',f*2.76,f*2.76,dur*.45,vol*br,{at,atk:.002});
  if(f*5.4<9000) tone('sine',f*5.4,f*5.4,dur*.22,vol*br*.4,{at,atk:.002});
}
function seq(P){                            // 音符表：bell=true 用铃音，否则三角波 + 可选高八度
  let end=0;
  for(const [f,at,d] of P.seq){
    if(P.bell) bell(f,at,d,P.vol,P.bright);
    else{ tone(P.type||'triangle',f,f,d,P.vol,{at,cut:P.cut}); if(P.harm) tone('sine',f*P.harm,f*P.harm,d*.8,P.vol*.25,{at}); }
    end=Math.max(end,at+d);
  }
  return end+.05;
}

/* ---------- 各音效：返回「大约持续多久」 ---------- */
let lastCoin=-1;
const F={
  doorIn:seq, happy:seq, shiftEnd:seq, changeOk:seq, pickFull:seq, outOfStock:seq,
  doorOut(P){ tone('sine',P.f0,P.f1,P.dur,P.vol); noise(.09,P.vol*.7,'lowpass',1400,300,.8);       // 轻轻关上：闷响 + 一声锁舌「嗒」
    noise(.015,P.vol*.5,'highpass',3500,3500,.7,{at:.1}); tone('sine',2300,2000,.05,P.vol*.1,{at:.11}); return .25; },
  scan(P){ tone('sine',P.f,P.f,P.dur,P.vol,{flat:true}); tone('square',P.f,P.f,P.dur,P.vol*.3,{flat:true,cut:2600}); return P.dur+.05; },   // 音高由 pitch 参数决定（见 shopFx.scan）
  scanFail(P){ tone('triangle',P.f0,P.f1,P.dur,P.vol,{flat:true,cut:900}); tone('square',P.f0*.5,P.f1*.5,P.dur,P.vol*.25,{flat:true,cut:500}); return P.dur+.05; },
  drawer(P){ noise(.14,P.vol*.35,'bandpass',500,1400,1.2);                                          // 抽屉滑出
    bell(P.ding,0,.55,P.vol*.7,.2);                                                                  // 叮
    for(const f of [1180,1870,2930,4120]) tone('sine',f*rnd(.98,1.02),f*.98,.24,P.vol*.16,{at:.08,atk:.002});   // 锵：几个不和谐泛音叠一下
    noise(.12,P.vol*.4,'highpass',3500,3500,.7,{at:.08}); tone('sine',140,60,.09,P.vol*.5,{at:.1}); return .7; },
  coin(P){ let i; do{ i=(Math.random()*P.f.length)|0; }while(i===lastCoin&&P.f.length>1); lastCoin=i;
    const f=P.f[i], r=P.ring[i];
    noise(.02,P.vol*.5,'highpass',5000,5000,.7);                                                     // 落下的「嗒」
    tone('sine',f,f*.97,r,P.vol,{atk:.001}); tone('sine',f*1.51,f*1.5,r*.6,P.vol*.45,{atk:.001});
    if(i===2) tone('sine',f*.96,f*.94,r*.8,P.vol*.4,{at:.075,atk:.001});                              // 第三种带一下小弹跳
    return r+.12; },
  changeBad(P){ tone('sine',880,860,.12,P.vol*.5); tone('sine',1230,1200,.09,P.vol*.3);             // 钝钝的「当」
    tone('triangle',200,150,.2,P.vol,{at:.07,cut:900,flat:true}); return .35; },
  pick(P){ noise(P.dur,P.vol*.8,'bandpass',P.rustle,P.rustle*.5,.9);                                 // 纸箱沙沙
    noise(P.dur*.6,P.vol*.5,'highpass',3500,3000,.8,{at:P.dur*.35});
    tone('sine',P.pop,P.pop*1.6,.06,P.vol*.8,{at:P.dur*.5}); return P.dur+.1; },                    // 轻 pop；第 N 件的音高由 shopFx.pick 控制
  restock(P){ tone('sine',P.f0,P.f1,P.dur,P.vol); noise(.05,P.vol*.5,'lowpass',1500,300,.8,{at:P.dur*.6}); return P.dur+.1; },   // 啵 + 落架轻碰
  wait(P){ const o={flat:true,cut:1400,atk:.015};                                                    // 「嗯?」：两段上扬
    tone('triangle',P.f0,P.f0*1.04,.09,P.vol,o); tone('triangle',P.f0*1.06,P.f1,.12,P.vol,Object.assign({at:.09},o)); return .3; },
  angry(P){ tone('sawtooth',P.f0,P.f1,P.dur,P.vol,{cut:1100}); tone('square',P.f0*.5,P.f1*.5,P.dur,P.vol*.3,{cut:700});
    noise(.13,P.vol*.8,'lowpass',1100,200,.8,{at:P.dur*.8}); tone('sine',130,60,.1,P.vol*.7,{at:P.dur*.8}); return P.dur+.2; },   // 下滑 + 噗
  tip(P){ const n=clamp(Math.round(P.n*(.6+.4*K.cur.s)),2,6); let t=0;                              // 力度越大，硬币越多
    for(let i=0;i<n;i++){ const f=any(P.f)*rnd(.985,1.015), v=P.vol*rnd(.65,1);
      tone('sine',f,f*.99,.14,v,{at:t,atk:.001}); if(f<3300) tone('sine',f*2.41,f*2.4,.05,v*.2,{at:t,atk:.001}); t+=rnd(.04,.08); }
    bell(2093,t+.02,.45,P.vol*.5,.15); return t+.5; },
  combo(P){ const b=clamp((K.cur.s-.3)/1.7,0,1), root=P.root*Math.pow(2,Math.round(b*7)/12), n=3+Math.round(b*2), st=.075-.025*b, M=[0,4,7,12,16];   // 级数越高：音越多、越快、越亮
    for(let i=0;i<n;i++){ const f=root*Math.pow(2,M[i]/12), d=(i===n-1)?.34+.2*b:.12;
      tone('triangle',f,f,d,P.vol,{at:i*st,cut:3200+3800*b}); tone('sine',f*2,f*2,d*.8,P.vol*(.15+.5*b),{at:i*st}); }
    if(b>.55) noise(.25,P.vol*.25*b,'highpass',6000,8000,.7,{at:(n-1)*st}); return (n-1)*st+.6; },
  tick30(P){ [0,.24].forEach((at,i)=>{ const f=P.f0*(i?P.drop:1); tone('sine',f,f*.7,.05,P.vol,{at,atk:.001}); noise(.02,P.vol*.5,'bandpass',f*2,f*2,2,{at}); }); return .4; },   // 滴（高）答（低）
  star(P){ bell(P.f,0,.5,P.vol,.3); tone('sine',600,1300,.05,P.vol*.6); noise(.12,P.vol*.3,'highpass',7000,9000,.7,{at:.02}); return .6; },
  hot(P){ tone('sine',P.f,P.f,.9,P.vol,{atk:.002}); tone('sine',P.f*1.004,P.f*1.004,.9,P.vol*.6,{atk:.002}); tone('sine',P.f*2.01,P.f*2.01,.25,P.vol*.12,{atk:.002}); return 1; }   // 两个略失谐的正弦 → 微波炉式轻微颤音
};
for(const k in F){ if(!S[k]) continue; CFG['shop_'+k]=S[k]; FN['shop_'+k]=F[k]; }   // 登记：名字 shop_xxx，同一个配置对象（CFG.shop.xxx 和 CFG.shop_xxx 是同一个）

/* ---------- 快捷函数 NekoSFX.shopFx（注意：和配置 NekoSFX.CFG.shop 不是一个东西）---------- */
const play=(n,o)=>NekoSFX.play(n,o);
const fx=NekoSFX.shopFx={
  scan(combo,o){ const P=S.scan, lv=clamp((combo|0)-1,0,P.cap); return play('shop_scan',Object.assign({pitch:Math.pow(2,lv*P.semi/12)},o)); },   // 传当前连击数
  pick(n,o){ const P=S.pick; return play('shop_pick',Object.assign({pitch:Math.pow(2,(clamp(n|0,1,9)-1)*P.step/12)},o)); },                        // 传「拿到第几件」
  comboStrength(n){ return clamp(.3+(n-2)*.2,.3,2); },
  comboUp(n,o){ const P=S.combo; if(n<P.min||(n-P.min)%P.every) return false; return play('shop_combo',Object.assign({strength:fx.comboStrength(n)},o)); },
  tip(amount,o){ return play('shop_tip',Object.assign({strength:NekoSFX.strengthOf(amount,S.tip.ref)},o)); },
  star(i,o){ const P=S.star, m=P.semis[clamp((i|0)-1,0,P.semis.length-1)]; return play('shop_star',Object.assign({pitch:Math.pow(2,m/12)},o)); },     // i 从 1 开始
  stars(n,o){ o=o||{}; const st=o.start===undefined?1.4:o.start, sp=o.step===undefined?.4:o.step; for(let i=1;i<=n;i++) fx.star(i,{delay:st+(i-1)*sp}); return n; }   // 一次排好 n 颗的时间
};

/* ---------- 可选：冰柜嗡嗡底噪（默认关）NekoSFX.shopAmbience(true/false)；不传参=切换；返回当前开/关 ---------- */
let ambWant=false, amb=null, ambIv=0, ambBuf=null, ambBufAC=null;
function ambBuffer(AC){                     // 3 秒噪声，首尾 0.4 秒等功率交叉淡化，循环时不会「咔」
  if(ambBuf&&ambBufAC===AC) return ambBuf;
  const sr=AC.sampleRate, n=(sr*3)|0, xf=(sr*.4)|0, L=n-xf, src=new Float32Array(n);
  for(let i=0;i<n;i++) src[i]=Math.random()*2-1;
  const b=AC.createBuffer(1,L,sr), d=b.getChannelData(0);
  for(let i=0;i<L;i++) d[i]=src[i];
  for(let i=0;i<xf;i++){ const a=i/xf*Math.PI/2; d[i]=src[i]*Math.sin(a)+src[L+i]*Math.cos(a); }
  ambBuf=b; ambBufAC=AC; return b;
}
function ambSync(){                         // 每 250ms：跟着静音/切后台走（本体 M 键不会通知 master，所以这里自己查）
  if(!amb) return; const A=S.ambience, on=ambWant&&!document.hidden&&!K.muted();
  amb.out.gain.setTargetAtTime(on?A.vol:0,K.AC.currentTime,A.fade/3);
}
function ambStart(){
  if(amb||!ambWant||!K.ensure()) return;    // 还没用户交互就先等，首次交互后会重试
  const AC=K.AC, A=S.ambience, nodes=[], srcs=[];
  const out=AC.createGain(); out.gain.value=0; out.connect(K.bus);
  const mod=AC.createGain(); mod.gain.value=1; mod.connect(out);
  const lp=AC.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=A.cut; lp.connect(mod);
  [[A.f,'triangle',1],[A.f+A.beat,'triangle',.8],[A.f*2.01,'sine',.25]].forEach(([f,ty,v])=>{     // 两个差 0.7Hz 的低音 → 缓慢「呜~呜~」拍音
    const o=AC.createOscillator(), g=AC.createGain(); o.type=ty; o.frequency.value=f; g.gain.value=v*.6; o.connect(g); g.connect(lp); o.start(); srcs.push(o); nodes.push(g); });
  const ns=AC.createBufferSource(); ns.buffer=ambBuffer(AC); ns.loop=true;                            // 极轻的「呼」气流声
  const bp=AC.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=A.hissF; bp.Q.value=.6;
  const ng=AC.createGain(); ng.gain.value=A.hiss; ns.connect(bp); bp.connect(ng); ng.connect(mod); ns.start(); srcs.push(ns);
  const lfo=AC.createOscillator(), ld=AC.createGain(); lfo.frequency.value=A.lfo; ld.gain.value=A.depth; lfo.connect(ld); ld.connect(mod.gain); lfo.start(); srcs.push(lfo);   // 慢速起伏
  nodes.push(out,mod,lp,bp,ng,ld);
  amb={out,srcs,nodes}; ambIv=setInterval(ambSync,250); ambSync();
}
function ambStop(){
  if(!amb) return; const a=amb; amb=null; clearInterval(ambIv); ambIv=0;
  try{ a.out.gain.setTargetAtTime(0,K.AC.currentTime,.3); }catch(e){}
  setTimeout(()=>{ a.srcs.forEach(s=>{ try{s.stop();}catch(e){} }); a.nodes.forEach(n=>{ try{n.disconnect();}catch(e){} }); },2000);   // 淡出后彻底释放
}
NekoSFX.shopAmbience=function(on){ ambWant=(on===undefined)?!ambWant:!!on; if(ambWant) ambStart(); else ambStop(); return ambWant; };
['pointerdown','keydown','touchstart','click'].forEach(ev=>addEventListener(ev,()=>{ if(ambWant&&!amb) ambStart(); },{capture:true,passive:true}));
document.addEventListener('visibilitychange',ambSync);

/* ---------- F8 面板：把 shop_ 按钮归到「便利店」分组 + 几个阶梯试听按钮 ---------- */
const LABEL={shop_doorIn:'进门铃',shop_doorOut:'客人离开(关门)',shop_scan:'扫码哔',shop_scanFail:'扫码失败',shop_drawer:'收银抽屉',shop_coin:'放硬币(随机)',
  shop_changeOk:'找零正确',shop_changeBad:'找零错误',shop_pick:'拿货',shop_pickFull:'拿满',shop_restock:'补货上架',shop_outOfStock:'缺货警告',shop_wait:'客人等待嗯?',
  shop_angry:'客人生气',shop_happy:'客人满意',shop_tip:'小费(力度=金额)',shop_combo:'连击升级(力度=级数)',shop_tick30:'剩30秒',shop_shiftEnd:'下班铃',shop_star:'结算星',shop_hot:'热食柜叮'};
function decorate(){
  const box=document.getElementById('nsfx-panel'); if(!box||box.querySelector('#shop-sec')) return;
  const h=document.createElement('h4'); h.textContent='便利店（shop_）· 力度滑条=小费/连击强度'; const g=document.createElement('div'); g.className='btns'; g.id='shop-sec';
  box.appendChild(h); box.appendChild(g);
  for(const b of Array.from(box.querySelectorAll('button'))){ const n=b.title; if(n&&n.indexOf('shop_')===0){ b.textContent=LABEL[n]||n; g.appendChild(b); } }
  const add=(t,fn)=>{ const b=document.createElement('button'); b.textContent=t; b.onclick=fn; g.appendChild(b); };
  add('扫码连击1→10',()=>{ for(let i=1;i<=10;i++) fx.scan(i,{delay:(i-1)*.14,gap:0}); });
  add('拿货1→3+满',()=>{ for(let i=1;i<=3;i++) fx.pick(i,{delay:(i-1)*.2,gap:0}); play('shop_pickFull',{delay:.55,gap:0}); });
  add('连击 2/4/7/10',()=>{ [2,4,7,10].forEach((n,i)=>play('shop_combo',{strength:fx.comboStrength(n),delay:i*.9,gap:0})); });
  add('小费 ¥1/¥5/¥20',()=>{ [1,5,20].forEach((a,i)=>fx.tip(a,{delay:i*.8,gap:0})); });
  add('星级 1→5',()=>fx.stars(5,{start:0,step:.4}));
  add('冰柜底噪 开/关',function(){ this.textContent='冰柜底噪：'+(NekoSFX.shopAmbience()?'开':'关'); });
}
addEventListener('keydown',e=>{ if(e.code==='F8'&&!e.repeat) setTimeout(decorate,0); },true);
})();
