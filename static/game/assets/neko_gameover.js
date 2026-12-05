/* ===== NekoGameOver（A1910 块B）：通用游戏结束演出 =====
 * 第106轮接入本体与地牢。独立模块：CSS 见 neko_gameover.css。
 * 【琉璃改】已按本体落名：CG 路径 ../assets/gameover_cg.webp（town/ 页面相对路径）；
 * 静音判断由 play({isMuted}) 传入（本体 SETTINGS.sfx / 地牢 muted 变量）。 */
const NekoGameOver=(()=>{
const CFG={
  slowSecs:0.6, slowScale:0.3, flashMs:280,            // 倒下慢放
  grayMs:350, vlineMs:250, hlineMs:200, dotMs:220,     // 关机：褪灰/压成线/缩成点/熄灭（约 1 秒）
  blackMs:500, cgFadeMs:1200, kbScale:1.06, kbSecs:24, // 黑屏、CG 淡入、推近
  typeCps:11, quipDelayMs:250, penDelayMs:500, menuDelayMs:1000,
  lockMs:1000, lockSkipMs:400, skipGraceMs:800,        // 选项出现后多久不认确认键 / 开场多久不认快进键
  cg:'../assets/gameover_cg.webp',                      // 【琉璃改】素材 gameover.webp → assets/gameover_cg.webp
  title:'GAME OVER', mark:'face',                      // mark: 'face'×_× / 'noise'雪花 / 'none'
  seenKey:'neko_gameover_seen_v1', seenStore:'session',// 同标签页小镇↔地牢互跳不丢；读档不清（不在快照键名单里）
  skipKeys:['KeyJ','Enter'], okKeys:['KeyJ','Enter'], upKeys:['KeyW','ArrowUp'], downKeys:['KeyS','ArrowDown'],
  labels:{town:'回到小镇',retry:'重新挑战',load:'读取存档',ok:'继续'},
  hint:'W / S 选择　　J 确认', skipHint:'按 J 快进',
  sound:{on:true,vol:0.12,typeTick:true,key:'neko_settings_v1'},
  penalty:{coinMode:'fixed',coinFixed:20,coinPct:0.1,hpFrac:[0.2,0.3],staMode:'zero'}, // staMode: zero/half/none
  quips:{
    zh:['……悠怡？醒醒，该回城了。','电量 0%。请立即充电，顺便吃点东西。','别担心，只是睡着了，不是重启失败。……大概。',
        '喂喂，地板不是充电座啊。','我把手柄捡起来了，你先睡会儿。','（戳戳）没反应。要不要拍拍主机？','检测到你趴在地上。已自动开启「假装没看见」模式。'],
    en:['...Yuyi? Wake up. Time to go home.','Battery 0%. Please recharge. Snacks recommended.','Relax, she is just napping. Probably.']
  }
};
let S=null, AC=null, lastQ=-1;
const mk=(t,c,p)=>{ const e=document.createElement(t); if(c) e.className=c; if(p) p.appendChild(e); return e; };
const now=()=>performance.now();
const store=()=>CFG.seenStore==='local'?localStorage:sessionStorage;
const seenFlag=()=>{ try{ return store().getItem(CFG.seenKey)==='1'; }catch(e){ return false; } };
const markSeen=()=>{ try{ store().setItem(CFG.seenKey,'1'); }catch(e){} };

/* ---- 音效（WebAudio 合成，尊重静音）---- */
function muted(){   // 【琉璃改】play({isMuted}) 传本体真实静音判断；缺省读 neko_settings_v1.sfx===0
  try{
    const o=S&&S.o; if(o&&typeof o.isMuted==='function') return !!o.isMuted();
    const s=JSON.parse(localStorage.getItem(CFG.sound.key)||'null');
    if(s&&typeof s==='object') return s.mute===true||s.muted===true||s.sound===false||s.sfx===false||s.sfx===0||s.volume===0;
  }catch(e){}
  return false;
}
function tone(f0,f1,sec,k,type){
  if(!CFG.sound.on||muted()) return;
  try{
    AC=AC||(S&&S.o.audioCtx)||new (window.AudioContext||window.webkitAudioContext)();
    if(AC.state==='suspended') AC.resume();
    const t=AC.currentTime, os=AC.createOscillator(), g=AC.createGain();
    os.type=type||'triangle'; os.frequency.setValueAtTime(f0,t); os.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+sec);
    g.gain.setValueAtTime(CFG.sound.vol*k,t); g.gain.exponentialRampToValueAtTime(0.0001,t+sec);
    os.connect(g); g.connect(AC.destination); os.start(t); os.stop(t+sec+0.02);
  }catch(e){}
}

/* ---- 工具 ---- */
function pickCanvas(){   // 取页面上最大的可见 canvas 当游戏画布；找错了就 play({canvas:...}) 手动传
  let best=null, ba=0;
  document.querySelectorAll('canvas').forEach(c=>{ if(c.closest('#ngo')) return; const r=c.getBoundingClientRect(), a=r.width*r.height; if(a>ba){ ba=a; best=c; } });
  return best;
}
function canvasToScreen(cv,x,y){   // 画布像素坐标 → 屏幕坐标，给 anchor 用
  if(!cv) return null; const r=cv.getBoundingClientRect();
  return {x:r.left+x*r.width/cv.width, y:r.top+y*r.height/cv.height};
}
function snow(cv,a){ const c=cv.getContext('2d'), im=c.createImageData(cv.width,cv.height), d=im.data;
  for(let i=0;i<d.length;i+=4){ d[i]=d[i+1]=d[i+2]=Math.random()*255|0; d[i+3]=a*255; } c.putImageData(im,0,0); }
function wait(ms){ const s=S; return new Promise(r=>{ if(!s||s.skip) return r();
  const f=()=>{ clearTimeout(t); s.w.delete(f); r(); }; const t=setTimeout(f,ms); s.w.add(f); }); }
function pickQuip(o){
  const lang=String(o.lang||document.documentElement.lang||'zh').slice(0,2).toLowerCase();
  const q=o.quips||CFG.quips[lang]||CFG.quips.zh; let i; do{ i=Math.floor(Math.random()*q.length); }while(q.length>1&&i===lastQ);
  lastQ=i; return q[i];
}

/* ---- 惩罚：st={coins,hp,maxHp,stamina}，直接改 st，返回 {lost,hp,stamina,text} ---- */
function applyPenalty(st,over){
  const P=Object.assign({},CFG.penalty,over||{}), have=Math.max(0,+st.coins||0), mh=Math.max(1,+st.maxHp||100);
  const lost=Math.min(have,P.coinMode==='pct'?Math.floor(have*P.coinPct):P.coinFixed);
  const f=Array.isArray(P.hpFrac)?P.hpFrac[0]+Math.random()*(P.hpFrac[1]-P.hpFrac[0]):P.hpFrac;
  st.coins=have-lost; st.hp=Math.max(1,Math.min(mh,Math.round(mh*f)));
  if(P.staMode==='zero') st.stamina=0; else if(P.staMode==='half') st.stamina=Math.floor((+st.stamina||0)/2);
  const parts=[lost>0?'金币 -'+lost:'钱包早就空了，这次不扣金币'];
  if(P.staMode==='zero') parts.push('体力清零'); else if(P.staMode==='half') parts.push('体力减半');
  return {lost,hp:st.hp,stamina:st.stamina,text:parts.join('　')};
}

/* ---- 搭界面 ---- */
function build(o){
  const R=S.root=mk('div'); R.id='ngo';
  const cg=S.cg=mk('div','ngo-cg',R), img=S.img=mk('img','',cg), fb=mk('div','fb',cg);
  fb.textContent='🪫'; img.alt=''; img.draggable=false;
  img.onerror=()=>{ img.style.display='none'; fb.style.display='flex'; };   // CG 没找到就用占位
  img.src=o.cg||CFG.cg;
  mk('div','ngo-shade',cg); S.scan=mk('div','ngo-scan',R);
  const box=mk('div','ngo-box',R);
  S.title=mk('div','ngo-title',box); S.quip=mk('div','ngo-quip',box); S.pen=mk('div','ngo-pen',box);
  S.mel=mk('div','ngo-menu',box); S.hint=mk('div','ngo-hint',box); S.hint.textContent=CFG.hint;
  S.quip.textContent=o.quip||pickQuip(o);
  S.pen.textContent=o.penaltyText||''; if(!o.penaltyText) S.pen.style.display='none';
  for(const [k,f] of [['town','onTown'],['retry','onRetry'],['load','onLoad']])
    if(typeof o[f]==='function') S.items.push({k,cb:o[f],label:(o.labels&&o.labels[k])||CFG.labels[k]});
  if(!S.items.length) S.items.push({k:'ok',cb:null,label:CFG.labels.ok});
  S.items.forEach((it,i)=>{
    const e=it.el=mk('div','ngo-item',S.mel); e.textContent=it.label;
    e.onmouseenter=()=>{ if(S&&S.menu) setSel(i); };
    e.onclick=()=>{ if(S&&S.menu){ setSel(i,true); pick(i); } };
  });
  S.items[0].el.classList.add('sel');
  if(S.seen){ S.skipEl=mk('div','ngo-skip',R); S.skipEl.textContent=CFG.skipHint; }
  R.addEventListener('click',()=>{ if(S&&!S.menu&&S.seen&&now()-S.t0>CFG.skipGraceMs) skip(); });
  (o.parent||document.body).appendChild(R);
}
const fx=e=>{ S.fx.push(e); return e; };
function flash(){ const f=fx(mk('div','ngo-flash',S.root)); f.animate([{opacity:.9},{opacity:0}],{duration:CFG.flashMs,easing:'ease-out',fill:'forwards'}); }
function mark(o){
  const a=o.anchor, kind=o.mark||CFG.mark; if(!a||kind==='none') return;
  const ms=CFG.slowSecs*1000+150, kf=(y0,y1)=>[{opacity:0,transform:'translate(-50%,'+y0+'%) scale(.5)'},{opacity:1,transform:'translate(-50%,-100%) scale(1.15)',offset:.2},
    {opacity:1,transform:'translate(-50%,'+y1+'%) scale(1)',offset:.8},{opacity:0,transform:'translate(-50%,'+y1+'%) scale(1)'}];
  let e;
  if(kind==='noise'){ e=mk('canvas','ngo-markcv',S.root); e.width=40; e.height=30; const iv=setInterval(()=>snow(e,.9),60); S.tm.push(iv); }
  else{ e=mk('div','ngo-mark',S.root); e.textContent='×_×'; }
  fx(e); e.style.left=a.x+'px'; e.style.top=a.y+'px';
  e.animate(kf(-60,-130),{duration:ms,fill:'forwards'});
}

/* ---- 关机：褪灰 → 压成横线 → 缩成光点 ---- */
function crt(o){
  const R=S.root, cv=o.canvas||pickCanvas(); R.classList.add('black');
  let r={left:0,top:0,width:innerWidth,height:innerHeight}, s;
  if(cv){ r=cv.getBoundingClientRect(); s=mk('canvas','ngo-snap',R); s.width=cv.width; s.height=cv.height;
    try{ s.getContext('2d').drawImage(cv,0,0); }catch(e){} }          // 截一帧当「显示器画面」（HUD 的 DOM 不在里面）
  else{ s=mk('div','ngo-snap',R); s.style.background='linear-gradient(#26324a,#10141f)'; }   // 找不到画布就用纯色屏
  const place=e=>Object.assign(e.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
  place(fx(s)); S.snap=s;
  const g=CFG.grayMs, v=CFG.vlineMs, h=CFG.hlineMs, f0='grayscale(1) blur(2px) brightness(.85)', fl='grayscale(1) blur(0) brightness(3.2)';
  const A=(kf,opt)=>S.an.push(s.animate(kf,Object.assign({fill:'forwards'},opt)));
  A([{filter:'none'},{filter:f0}],{duration:g,easing:'ease-out'});
  A([{transform:'scale(1,1)',filter:f0},{transform:'scale(1,.012)',filter:fl}],{delay:g,duration:v,easing:'cubic-bezier(.7,0,.9,.5)'});
  A([{transform:'scale(1,.012)'},{transform:'scale(0,.012)'}],{delay:g+v,duration:h,easing:'ease-in'});
  const d=fx(mk('div','ngo-dot',R)); d.style.left=(r.left+r.width/2)+'px'; d.style.top=(r.top+r.height/2)+'px';
  S.an.push(d.animate([{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'scale(1)',offset:.25},{opacity:0,transform:'scale(.1)'}],{delay:g+v+h-50,duration:CFG.dotMs,fill:'both'}));
  const sn=fx(mk('canvas','ngo-snow',R)); sn.width=160; sn.height=90; place(sn);
  const until=now()+g+v, me=S, loop=()=>{ if(S!==me||S.skip||now()>until){ sn.remove(); return; } snow(sn,.2); S.raf=requestAnimationFrame(loop); }; loop();
  tone(900,45,.6,1,'triangle');
  S.tm.push(setTimeout(()=>tone(2400,1200,.07,.6,'square'),g+v+h-50));
}
function startKB(){ if(!S.kb) S.kb=S.img.animate([{transform:'scale(1)'},{transform:'scale('+CFG.kbScale+')'}],{duration:CFG.kbSecs*1000,fill:'forwards',easing:'linear'}); }
/* 【琉璃改·时序】画面被盖满的通知：宿主在 onCovered 里才把悠怡挪去复活点。
 * 之前是倒下当帧就挪人，慢放段（0.6s）镜头还没关机就看得见瞬移——小破绽。
 * 现在等 CG 淡入完成（不透明）再挪；快进/异常兜底走 final 也补发一次（幂等）。 */
function fireCovered(){
  if(!S||S.covered) return; S.covered=true;
  try{ if(typeof S.o.onCovered==='function') S.o.onCovered(); }
  catch(e){ console.error('[NekoGameOver] onCovered 出错',e); }
}
function showCg(){
  const a=S.cg.animate([{opacity:0},{opacity:1}],{duration:CFG.cgFadeMs,fill:'forwards',easing:'ease-out'});
  S.an.push(a);
  a.finished.then(()=>{ fireCovered(); }).catch(()=>{});   /* 快进时 cancel → catch，由 final 补发 */
  S.scan.style.opacity=1; startKB();
}
async function type(el,txt,cps){
  const me=S, t=document.createTextNode(''); el.textContent=''; el.appendChild(t); mk('span','ngo-cur',el);
  for(const ch of [...txt]){
    if(S!==me||S.skip) return;
    t.data+=ch; if(CFG.sound.typeTick&&ch!==' ') tone(1500,1500,.02,.25,'square');
    await wait(1000/cps);
  }
}

/* ---- 选项 ---- */
function setSel(i,quiet){
  if(i===S.sel) return; S.items[S.sel].el.classList.remove('sel'); S.sel=i; S.items[i].el.classList.add('sel');
  if(!quiet) tone(660,660,.04,.5,'square');
}
function pick(i){
  const it=S&&S.menu&&S.items[i]; if(!it||now()<S.lockAt) return;   // 锁定期内不认确认
  tone(520,900,.12,.8,'square'); end(it.cb);
}
function final(fast){   // 一次性摆到最终画面（正常播完和快进都走这里）
  if(S.done) return; S.done=true; S.skip=true; S.phase='done';
  fireCovered();        /* 快进直达选项：CG 立即不透明，同样先把人挪好再让人选 */
  S.w.forEach(f=>f()); S.cg.style.opacity=1;
  S.an.forEach(a=>{ try{ a.cancel(); }catch(e){} }); S.fx.forEach(e=>e.remove());
  S.root.classList.add('black'); S.scan.style.opacity=1; startKB();
  S.title.textContent=S.o.title||CFG.title; mk('span','ngo-cur',S.title);
  S.quip.classList.add('on'); S.pen.classList.add('on'); S.hint.classList.add('on'); S.mel.classList.add('on','lock');
  if(S.skipEl) S.skipEl.remove();
  S.menu=true; S.lockAt=now()+(fast?CFG.lockSkipMs:CFG.lockMs);
  const m=S.mel; S.tm.push(setTimeout(()=>m.classList.remove('lock'),fast?CFG.lockSkipMs:CFG.lockMs));
  markSeen();
}
function skip(){ if(S&&!S.done) final(true); }
function end(cb){
  const s=S; if(!s) return; fireCovered();   /* 中途 close()（取证/异常）也保证宿主先把人挪去安全点 */
  S=null; removeEventListener('keydown',onKey,true);
  /* 第107轮：演出结束恢复 BGM（从暂停处续播，不重头） */
  try{ if(typeof NekoBgm!=='undefined') NekoBgm.resume(); }catch(e){}
  s.skip=true; s.w.forEach(f=>f()); s.tm.forEach(t=>{ clearTimeout(t); clearInterval(t); }); cancelAnimationFrame(s.raf);
  s.root.classList.add('out');
  try{ if(cb) cb(); }catch(e){ console.error('[NekoGameOver] 回调出错',e); }
  setTimeout(()=>s.root.remove(),450);
}
function onKey(e){
  if(!S||e.ctrlKey||e.metaKey||e.altKey||/^F\d+$/.test(e.code)) return;   // 放行 F5/F12 等浏览器快捷键
  e.preventDefault(); e.stopImmediatePropagation();                         // 演出期间游戏收不到任何按键
  if(e.repeat) return;
  const c=e.code;
  if(!S.menu){ if(S.seen&&CFG.skipKeys.includes(c)&&now()-S.t0>CFG.skipGraceMs) skip(); return; }
  const n=S.items.length;
  if(CFG.upKeys.includes(c)) setSel((S.sel+n-1)%n);
  else if(CFG.downKeys.includes(c)) setSel((S.sel+1)%n);
  else if(CFG.okKeys.includes(c)) pick(S.sel);
}

/* ---- 主流程 ---- */
async function run(o){
  const me=S, ok=()=>S===me&&!S.skip;
  flash(); mark(o);
  await wait(CFG.slowSecs*1000); if(!ok()) return;
  S.phase='off'; crt(o); await wait(CFG.grayMs+CFG.vlineMs+CFG.hlineMs+CFG.dotMs); if(!ok()) return;
  S.phase='cg'; S.snap&&S.snap.remove(); await wait(CFG.blackMs); if(!ok()) return;
  showCg(); await wait(CFG.cgFadeMs*0.6); if(!ok()) return;
  await type(S.title,S.o.title||CFG.title,CFG.typeCps); if(!ok()) return;
  await wait(CFG.quipDelayMs); if(!ok()) return; S.quip.classList.add('on');
  await wait(CFG.penDelayMs); if(!ok()) return; S.pen.classList.add('on');
  await wait(CFG.menuDelayMs); if(!ok()) return;
  final(false);
}
function play(o){
  o=o||{}; if(S) return false;     // 已经在演就不重复
  S={o,t0:now(),phase:'slow',skip:false,done:false,covered:false,menu:false,sel:0,lockAt:0,seen:seenFlag(),w:new Set(),an:[],tm:[],fx:[],items:[],raf:0};
  /* 第107轮：倒下瞬间暂停场景 BGM（演出自己有合成音），选完选项再续 */
  try{ if(typeof NekoBgm!=='undefined') NekoBgm.suspend(); }catch(e){}
  try{ if(o.clearKeys) o.clearKeys(); }catch(e){}   // 【琉璃改】本体传 held/fired 清空函数
  build(o); addEventListener('keydown',onKey,true);
  run(o).catch(e=>{ console.error('[NekoGameOver]',e); if(S&&!S.done) final(true); });
  return true;
}
return {CFG,play,close:()=>end(null),applyPenalty,pickCanvas,canvasToScreen,resetSeen:()=>{ try{ store().removeItem(CFG.seenKey); }catch(e){} },
  get active(){ return !!S; },
  get menu(){ return !!(S&&S.menu); },          /* 第106轮取证：选项是否已亮 */
  get phase(){ return S?S.phase:'idle'; },      /* 第106轮取证：slow/off/cg/done */
  get sel(){ return S?S.sel:-1; },
  get labels(){ return S?S.items.map(i=>i.label):[]; },
  get timeScale(){ return S?(S.phase==='slow'?CFG.slowScale:0):1; }   // 主循环里 dt 乘上它
};
})();
