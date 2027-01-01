/* ===== 第120轮（A1999）：战斗道具框 + 背包自定义排序 + 键位设置 =====
 * 来源：E:/猫娘姐妹/林悠怡传说/战斗道具框_背包排序_键位设置补丁-A1999.md（Claude 大小姐）
 * 由琉璃填好块0 适配层并接入本体。
 *
 * 载入位置：必须在页面主脚本 **之前**（键位翻译层要在游戏自己的 keydown 捕获之前注册）。
 * 依赖：HUD 美化补丁的 --nk-* 变量 / #nkHud / NekoFX / NekoToast（缺了自动降级，不报错）。
 * 三块功能：
 *   ① 战斗时右上角日常卡片换成「当前道具 / 下一个道具」，1 使用 2 切换；
 *   ② 背包里用 Space/F 拿起、方向键移动、再按放下（自定义顺序），鼠标拖动沿用本体已有实现；
 *   ③ 菜单「键位」页换成可点击改键的列表，带冲突交换、单组/全部恢复默认、存 localStorage。
 * 键位改了立刻生效：翻译层把新按键转成旧按键再交给游戏，游戏里的硬编码不用改。
 */
(function(){
'use strict';
/* ===== 块0：配置 + 适配层 ===== */
const NKX={
 keysKey:'neko_town_keys_v1', flagKey:'neko_town_invcustom_v1',
 pollMs:120, battleLeaveMs:1200, sortConfirmMs:2500,
 translate:true,   // 键位翻译层：true=旧的硬编码按键也跟着新键位走（过渡期用）
 rarity:['#ff9fbd','#6cc788','#f5a04a','#6aa8f0']   // 粉/绿/橙/蓝，对照背包格描边色改
};
const nkReady=fn=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',fn):fn();
/* 第120轮：HUD 补丁的 NekoFX / NekoToast 在本体 IIFE 里（非全局），
 * 这里按「window 直挂 → __dbg 兜底 → document.body」三级取，哪个都没有也不报错。 */
const nkFx=()=>window.NekoFX || (window.__dbg && window.__dbg.NekoFX) || null;
const nkToast=()=>window.NekoToast || (window.__dbg && window.__dbg.NekoToast) || null;
const nkPlace=el=>{ const f=nkFx(); if(f && f.place) f.place(el); else document.body.appendChild(el); };
const nkSay=(t,type)=>{ const T=nkToast(); try{ if(T && T.push) return T.push(t,{type:type||'info'}); }catch(e){} console.log('[NK]',t); };
const nkEl=(t,c,x)=>{ const e=document.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e; };

const ADAPTER={
 /* ---- 背包 ---- */
 cols:3,
 /* 第120轮：改成 getter，背包扩容（宝石 +1 格）后立刻跟着变；
    页面侧只要给 window.__NKX_UNLOCKED 赋一个返回当前格数的函数。 */
 get unlocked(){ const f=window.__NKX_UNLOCKED; return f?f():9; },
 getInventory(){ return []; },   // 【琉璃改】按「格子顺序」返回数组，空格为 null；元素至少 {id,name,count,rarity}，可选 price/img/type
 swapSlots(i,j){ },              // 【琉璃改】交换第 i、j 格；j 是空格时=把 i 移到 j（紧凑数组就移到末尾）。必须真的改到「会被存档的那份数据」
 getCursor(){ return -1; },      // 【琉璃改】菜单里当前选中的格子下标
 setCursor(i){ },                // 【琉璃改】设置选中格（并让详情卡跟着刷新）
 isMenuOpen(){ return false; },  // 【琉璃改】主菜单是否打开
 isInvPageOpen(){ return false; },// 【琉璃改】菜单是否在「背包」页
 slotSel:'',                     // 【琉璃改】DOM 背包：格子选择器，文档顺序=格子下标，如 '#bagGrid .slot'
 slotAt:null,                    // 【琉璃改】画布背包：(clientX,clientY)=>格子下标或-1（slotSel 为空时才用）
 saveGame(){ },                  // 【琉璃改】排序后立刻存档（调游戏的存档函数；没有就留空）
 /* ---- 战斗 ---- */
 isInBattle(){ return false; },  // 【琉璃改】是否战斗中
 isDialogOpen(){ return false; },// 【琉璃改】是否在对话中（对话里 1-9 是选项，优先级最高）
 isBattleItem(s){ return false; },// 【琉璃改】过滤函数：这个物品能在战斗中用吗（食物/药品等）
 useItem(idx){ },                // 【琉璃改】用掉第 idx 格的 1 个，调原来背包「J 使用」的那个函数。成功返回 true 或 undefined；失败返回 false 或 {ok:false,reason:'…'}
 canUse(s){ return true; },      // 可选：不可用时返回 false 或 {ok:false,reason:'生命已满'}，道具框显示灰色条纹遮罩
 cooldown(s){ return 0; },       // 可选：冷却剩余比例 0~1，道具框画扇形遮罩
 itemKey(s){ return s.id!=null?s.id:s.name; },   // 同一种道具的唯一标识（用来跟踪「当前道具」）
 /* ---- 图标（道具自带图，不用 emoji）---- */
 iconSrc(s){ return (s&&(s.img||s.icon))||''; }, // 【琉璃改】道具图片地址；没有就返回 ''
 drawIcon:null,                  // 【琉璃改·可选】道具是代码画的像素图时：(g,s,x,y,size)=>{...}，画完返回 true
 rarityColor(s){ const r=s&&s.rarity, R=NKX.rarity;
  if(typeof r==='number') return R[r]||R[0];
  const m={common:0,normal:0,uncommon:1,rare:2,epic:3,pink:0,green:1,orange:2,blue:3}[r]; return R[m==null?0:m]; },
 /* ---- 键位页挂载（二选一）---- */
 keysTabActive:null,             // 【琉璃改·画布菜单用】()=>菜单打开且在「键位」页；填了就自动在菜单上盖一层 DOM 面板
 keysRect:null,                  // 可选：()=>{left,top,width,height}（clientX/Y），面板盖在这个区域；不填=屏幕居中
 /* ---- 存取（默认 localStorage；想存进存档就改这两个）---- */
 loadSettings(k){ try{ return JSON.parse(localStorage.getItem(k)||'null'); }catch(e){ return null; } },
 saveSettings(k,o){ try{ localStorage.setItem(k,JSON.stringify(o)); }catch(e){} }
};

/* ===== 块K：Keys ===== */
const Keys=(()=>{
 // 字段：id 动作id，g 分组，n 显示名，d 默认键(e.code)，nw=1 表示新动作（游戏里没有旧的硬编码，不走翻译层）
 const ACT=[
  {id:'moveUp',g:'移动',n:'向上',d:['KeyW','ArrowUp']},{id:'moveDown',g:'移动',n:'向下',d:['KeyS','ArrowDown']},
  {id:'moveLeft',g:'移动',n:'向左',d:['KeyA','ArrowLeft']},{id:'moveRight',g:'移动',n:'向右',d:['KeyD','ArrowRight']},
  {id:'run',g:'移动',n:'跑步（按住）',d:['Shift']},
  {id:'attack',g:'战斗',n:'交互 / 攻击（按住蓄力）',d:['KeyJ']},{id:'shield',g:'战斗',n:'举盾（按住）',d:['KeyK']},
  {id:'barrage',g:'战斗',n:'C酱弹幕',d:['KeyL']},{id:'harp',g:'战斗',n:'掏出口琴',d:['KeyG']},
  {id:'lock',g:'战斗',n:'锁定 / 解除目标',d:['KeyQ']},
  {id:'lockNext',g:'战斗',n:'切换目标（锁定中）',d:['Tab']},
  {id:'itemUse',g:'战斗',n:'使用当前道具',d:['Digit1'],nw:1},{id:'itemNext',g:'战斗',n:'切换下一个道具',d:['Digit2'],nw:1},
  {id:'menu',g:'菜单',n:'主菜单',d:['KeyO']},{id:'menuBag',g:'菜单',n:'直达背包页',d:['KeyU','KeyI']},
  {id:'menuPrev',g:'菜单',n:'上一个页签',d:['KeyQ']},{id:'menuNext',g:'菜单',n:'下一个页签',d:['KeyE']},
  {id:'invUse',g:'菜单',n:'使用选中物品',d:['KeyJ']},{id:'invDrop',g:'菜单',n:'扔1个',d:['KeyX']},
  {id:'invSort',g:'菜单',n:'整理背包',d:['KeyR']},{id:'invPick',g:'菜单',n:'拿起 / 放下（自定义位置）',d:['Space','KeyF'],nw:1},
  {id:'dbgPos',g:'调试',n:'坐标调试',d:['F3']},{id:'dbgHour',g:'调试',n:'+1 小时',d:['KeyT']}
 ];
 const byId={}; ACT.forEach(a=>byId[a.id]=a);
 const scope=a=>a.g==='菜单'?'m':'f';       // 冲突范围：菜单一个场景；移动/战斗/调试同时生效，算一个场景
 const migd=new Set(), hooks=[], down=new Set(), emitted=new Map(), subs=[];
 const pad=a=>[a[0]||'',a[1]||''];
 const norm=e=>(e.code||'').replace(/^(Shift|Control|Alt)(Left|Right)$/,'$1');
 let M={};
 function defaults(){ const o={}; ACT.forEach(a=>o[a.id]=pad(a.d)); return o; }
 function load(){ M=defaults(); const s=ADAPTER.loadSettings(NKX.keysKey);
  if(s&&s.map) for(const k in s.map) if(byId[k]&&Array.isArray(s.map[k])) M[k]=pad(s.map[k].map(x=>typeof x==='string'?x:'')); }
 function save(){ ADAPTER.saveSettings(NKX.keysKey,{v:1,map:M}); }
 function changed(){ subs.forEach(f=>{ try{ f(); }catch(e){ console.error(e); } }); refresh(); }
 function refresh(){ document.querySelectorAll('[data-nk-act]').forEach(k=>{ k.textContent=label(k.dataset.nkAct); }); }

 const is=(e,id)=>{ const c=norm(e); return !!c&&!!M[id]&&M[id].includes(c); };
 const held=id=>!!M[id]&&M[id].some(c=>c&&down.has(c));
 function text(c){ if(!c) return ''; let m=/^Key(.)$/.exec(c)||/^Digit(\d)$/.exec(c); if(m) return m[1];
  const T={Space:'空格',Enter:'回车',Tab:'Tab',Shift:'Shift',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Backquote:'`',Minus:'-',Equal:'=',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:"'",BracketLeft:'[',BracketRight:']',Backslash:'\\'};
  return T[c]||c.replace(/^Numpad/,'小键盘'); }
 const label=id=>{ const c=(M[id]||[]).find(Boolean); return c?text(c):'未绑'; };
 function cap(id){ const k=nkEl('kbd','nk-key',label(id)); k.dataset.nkAct=id; return k; }   // 自动随改键刷新的键帽
 const conf=(id,c)=>ACT.find(b=>b.id!==id&&scope(b)===scope(byId[id])&&M[b.id].includes(c))||null;
 function set(id,i,c){ const m=M[id]; if(c&&m[1-i]===c) m[1-i]=''; m[i]=c||''; save(); changed(); }
 function swap(id,i,c){ const o=conf(id,c); if(o){ const m=M[o.id]; m[m.indexOf(c)]=M[id][i]||''; } set(id,i,c); }
 function reset(sel){ const d=defaults(); ACT.forEach(a=>{ if(!sel||a.g===sel||a.id===sel) M[a.id]=d[a.id]; }); save(); changed(); }

 /* —— 事件分发：先给各模块的 hook（返回 true=吃掉并阻止默认；'stop'=只阻止游戏收到；false=放行），再走翻译层 —— */
 const hook=(fn,p)=>{ hooks.push({fn,p:p||50}); hooks.sort((a,b)=>a.p-b.p); };
 const typing=e=>{ const t=e.target; return !!t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable); };
 function ev(code){ let m,o={code,bubbles:true,cancelable:true};
  if(m=/^Key(.)$/.exec(code)){ o.key=m[1].toLowerCase(); o.keyCode=m[1].charCodeAt(0); }
  else if(m=/^Digit(\d)$/.exec(code)){ o.key=m[1]; o.keyCode=48+ +m[1]; }
  else if(m=/^F(\d+)$/.exec(code)){ o.key=code; o.keyCode=111+ +m[1]; }
  else{ const T={Space:[' ',32],Tab:['Tab',9],Enter:['Enter',13],ArrowLeft:['ArrowLeft',37],ArrowUp:['ArrowUp',38],ArrowRight:['ArrowRight',39],ArrowDown:['ArrowDown',40],Shift:['Shift',16]}[code]||[code,0];
   o.key=T[0]; o.keyCode=T[1]; if(code==='Shift') o.code='ShiftLeft'; }
  o.which=o.keyCode; return o; }
 function send(e,type,code){ const o=ev(code); o.repeat=!!e.repeat; o.shiftKey=!!e.shiftKey;
  const x=new KeyboardEvent(type,o); x.__nk=1; (e.target||document).dispatchEvent(x); }
 function plan(c){      // 物理键 c 该转成哪些旧键；null=原样放行，[]=吃掉（这个旧键已被改走）
  const em=new Set(); let known=false;
  for(const a of ACT){ if(a.nw||migd.has(a.id)) continue;
   if(a.d.includes(c)) known=true;
   if(M[a.id].includes(c)) em.add(a.d.includes(c)?c:a.d[0]); }
  if(!em.size) return known?[]:null;
  if(em.size===1&&em.has(c)) return null;
  return [...em]; }
 function onKey(e){
  if(!e.isTrusted||e.__nk) return;                    // 合成事件（含 HUD 补丁里模拟按 O）一律不处理
  const c=norm(e);
  if(e.type==='keyup'){ down.delete(c);
   if(emitted.has(c)){ const em=emitted.get(c); emitted.delete(c); em.forEach(k=>send(e,'keyup',k)); e.stopImmediatePropagation(); }
   return; }
  down.add(c);
  for(const h of hooks){ const r=h.fn(e,c); if(r){ if(r===true) e.preventDefault(); e.stopImmediatePropagation(); return; } }
  if(!NKX.translate||e.ctrlKey||e.altKey||e.metaKey||typing(e)) return;
  const em=plan(c); if(!em) return;
  e.preventDefault(); e.stopImmediatePropagation(); emitted.set(c,em); em.forEach(k=>send(e,'keydown',k));
 }
 addEventListener('keydown',onKey,true); addEventListener('keyup',onKey,true);
 addEventListener('blur',()=>{ emitted.forEach((em,c)=>em.forEach(k=>send({repeat:false,target:document.body},'keyup',k))); emitted.clear(); down.clear(); });

 load();
 return {ACT,is,held,text,label,cap,conf,set,swap,reset,hook,refresh,
  get:id=>M[id].slice(), groups:()=>[...new Set(ACT.map(a=>a.g))],
  onChange:f=>subs.push(f), migrate:(...ids)=>ids.forEach(i=>migd.add(i))};
})();

/* ===== 块I：NekoIcon + NekoItemBox ===== */
const NekoIcon=(()=>{
 const cache={};
 function img(src,cb){ let m=cache[src]; if(!m){ m=cache[src]=new Image(); m.src=src; }
  if(!(m.complete&&m.naturalWidth)){ m.addEventListener('load',cb,{once:true}); return null; } return m; }
 function draw(g,s,d){ g.clearRect(0,0,d,d);
  if(ADAPTER.drawIcon&&ADAPTER.drawIcon(g,s,0,0,d)===true) return;
  const src=ADAPTER.iconSrc(s);
  if(src){ const m=img(src,()=>draw(g,s,d)); if(m){ g.imageSmoothingEnabled=false; g.drawImage(m,0,0,d,d); return; } }
  g.fillStyle=ADAPTER.rarityColor(s); g.beginPath(); g.arc(d/2,d/2,d*.36,0,6.283); g.fill();     // 没图时画一颗按稀有度上色的小宝珠
  g.lineWidth=d*.06; g.strokeStyle='rgba(90,51,64,.6)'; g.stroke();
  g.fillStyle='rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(d*.4,d*.38,d*.1,d*.07,-.6,0,6.283); g.fill(); }
 function make(s){ const d=64, c=document.createElement('canvas'); c.width=c.height=d; draw(c.getContext('2d'),s,d); return c; }
 return {make};
})();

const NekoItemBox=(()=>{
 let el,r={},list=[],cur=null,lastPos=0,on=false,away=0,lock=0;
 const shown={k:null,n:-1,nk:null};
 const bad=v=>v===false||!!(v&&v.ok===false);
 const anim=(n,c)=>{ if(!n) return; n.classList.remove(c); void n.offsetWidth; n.classList.add(c); };
 const hud=()=>document.getElementById('nkHud');
 const live=()=>ADAPTER.isInBattle()&&!ADAPTER.isMenuOpen()&&!ADAPTER.isDialogOpen();   // 1/2 生效条件：对话 > 菜单 > 战斗
 function cell(cls,act,tx){ const c=nkEl('div','nkCb-cell '+cls), b=nkEl('div','nkCb-box'), ic=nkEl('span','nkCb-ic'), cd=nkEl('i','nkCb-cd'), n=nkEl('b','nkCb-n'), cp=nkEl('div','nkCb-cap');
  b.append(ic,cd,n); cp.append(Keys.cap(act),nkEl('span','',tx)); c.append(b,cp); return {c,b,ic,cd,n}; }
 function build(){ el=nkEl('div'); el.id='nkCombat'; r.name=nkEl('div','nkCb-name');
  r.m=cell('nkCb-main','itemUse','使用'); r.x=cell('nkCb-next','itemNext','切换');
  el.append(r.name,r.m.c,r.x.c); nkPlace(el); }
 function paint(C,o){ C.ic.textContent=''; if(o) C.ic.append(NekoIcon.make(o.s));
  C.b.classList.toggle('empty',!o); C.b.style.setProperty('--rc',o?ADAPTER.rarityColor(o.s):''); }

 function refresh(){
  if(!el) return;
  const L=[]; (ADAPTER.getInventory()||[]).forEach((s,i)=>{ if(s&&s.count>0&&ADAPTER.isBattleItem(s)) L.push({i,s,k:String(ADAPTER.itemKey(s))}); });
  list=L; let p=L.findIndex(o=>o.k===cur);
  if(p<0){ p=L.length?Math.min(lastPos,L.length-1):-1; cur=p<0?null:L[p].k; }   // 当前道具用完/消失：落到它原来的位置（=原来的「下一个」）
  lastPos=Math.max(p,0);
  const m=p<0?null:L[p], x=L.length>1?L[(p+1)%L.length]:null;
  if((m?m.k:null)!==shown.k){ paint(r.m,m); anim(r.m.ic,'pop'); shown.k=m?m.k:null; shown.n=-1; r.name.textContent=m?m.s.name:'没有可用道具'; }
  if(m&&m.s.count!==shown.n){ const first=shown.n>=0; shown.n=m.s.count; r.m.n.textContent=m.s.count; if(first) anim(r.m.n,'tick'); }
  if(!m) r.m.n.textContent='';
  if((x?x.k:null)!==shown.nk){ paint(r.x,x); shown.nk=x?x.k:null; }
  r.x.n.textContent=x?x.s.count:'';
  const cd=m?Math.max(0,Math.min(1,+ADAPTER.cooldown(m.s)||0)):0, cu=m?ADAPTER.canUse(m.s):true;
  r.m.cd.style.setProperty('--cd',cd); r.m.b.classList.toggle('dis',!!m&&(cd>0||bad(cu)));
  r.m.b.title=(m&&cu&&cu.reason)||''; el.classList.toggle('none',!m);
 }
 function tap(C){ const k=C.c.querySelector('.nk-key'); k.classList.add('dn'); setTimeout(()=>k.classList.remove('dn'),110); }
 function use(){
  refresh();
  tap(r.m); const o=list.find(x=>x.k===cur);
  if(!o){ anim(r.m.b,'shake'); return; }
  const cu=ADAPTER.canUse(o.s), cd=+ADAPTER.cooldown(o.s)||0;
  if(bad(cu)||cd>0){ anim(r.m.b,'shake'); if(cu&&cu.reason) nkSay(cu.reason); return; }
  const res=ADAPTER.useItem(o.i);
  if(bad(res)){ anim(r.m.b,'shake'); if(res&&res.reason) nkSay(res.reason); return; }
  anim(r.m.b,'press'); refresh();
 }
 function dup(src,rc){ const c=document.createElement('canvas'); c.width=src.width; c.height=src.height; c.getContext('2d').drawImage(src,0,0);
  c.className='nkFly'; c.style.cssText='left:'+rc.left+'px;top:'+rc.top+'px;width:'+rc.width+'px;height:'+rc.height+'px'; document.body.appendChild(c); return c; }
 function next(){
  tap(r.x); if(list.length<2||Date.now()<lock){ if(list.length<2) anim(r.x.b,'shake'); return; }
  lock=Date.now()+200;
  const p=list.findIndex(o=>o.k===cur), q=(p+1)%list.length;
  const a=r.m.ic.firstChild, b=r.x.ic.firstChild;
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  if(!a||!b||calm){ cur=list[q].k; lastPos=q; refresh(); return; }
  const ra=a.getBoundingClientRect(), rb=b.getBoundingClientRect(), fa=dup(a,ra), fb=dup(b,rb);
  cur=list[q].k; lastPos=q; r.m.ic.style.visibility=r.x.ic.style.visibility='hidden'; refresh();
  const o={duration:280,easing:'cubic-bezier(.3,1.3,.5,1)',fill:'forwards'};      // 两个图标交叉飞过去：大的缩成小的，小的放大成大的
  fa.animate([{transform:'none'},{transform:'translate('+(rb.left-ra.left)+'px,'+(rb.top-ra.top)+'px) scale('+rb.width/ra.width+')'}],o);
  fb.animate([{transform:'none'},{transform:'translate('+(ra.left-rb.left)+'px,'+(ra.top-rb.top)+'px) scale('+ra.width/rb.width+')'}],o).onfinish=()=>{
   fa.remove(); fb.remove(); r.m.ic.style.visibility=r.x.ic.style.visibility=''; };
 }
 function tick(){
  if(!el) return; const b=!!ADAPTER.isInBattle(), t=Date.now(), h=hud();
  el.hidden=ADAPTER.isMenuOpen()||ADAPTER.isDialogOpen();
  if(b){ away=t; if(!on){ on=true; h&&h.classList.add('nk-away'); setTimeout(()=>{ if(on) el.classList.add('on'); },140); } }
  else if(on&&t-away>NKX.battleLeaveMs){ on=false; el.classList.remove('on'); setTimeout(()=>{ if(!on){ const q=hud(); q&&q.classList.remove('nk-away'); } },140); }
  if(on&&h&&!h.classList.contains('nk-away')) h.classList.add('nk-away');
  if(on) refresh();
 }
 Keys.hook((e,c)=>{
  if(!live()) return false;                      // 不满足条件就放行：对话/菜单里的 1-9 照旧
  if(Keys.is(e,'itemUse')){ if(!e.repeat&&el) use(); return true; }
  if(Keys.is(e,'itemNext')){ if(!e.repeat&&el) next(); return true; }
  return false;
 },20);
 nkReady(()=>{ build(); setInterval(tick,NKX.pollMs); });
 return {refresh,use,next,tick};
})();

/* ===== 块V：NekoInv ===== */
const NekoInv=(()=>{
 let P=null,D=null,ghost=null,bar=null,arm=0,eat=0,custom=!!ADAPTER.loadSettings(NKX.flagKey);
 const st={from:-1,over:-1,picked:-1};        // 画布背包：绘制代码读它来画高亮（from 拖起的格、over 悬停格、picked 键盘拿起的格）
 const inv=()=>ADAPTER.getInventory()||[];
 const lock=i=>i<0||i>=ADAPTER.unlocked;
 const open=()=>ADAPTER.isMenuOpen()&&ADAPTER.isInvPageOpen();
 const cells=()=>ADAPTER.slotSel?[...document.querySelectorAll(ADAPTER.slotSel)]:[];
 function slotAt(x,y){ if(ADAPTER.slotAt) return ADAPTER.slotAt(x,y);
  const c=cells(); for(let i=0;i<c.length;i++){ const r=c[i].getBoundingClientRect(); if(x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom) return i; } return -1; }
 function mark(){ cells().forEach((c,i)=>{
  c.classList.toggle('nk-picked',i===st.picked||(!!D&&D.on&&i===st.from));
  c.classList.toggle('nk-drop',i===st.over&&i!==st.from&&!lock(i));
  c.classList.toggle('nk-bad',i===st.over&&i>=0&&lock(i)); }); }
 function move(i,j){
  if(i===j||lock(i)||lock(j)||!inv()[i]) return false;
  ADAPTER.swapSlots(i,j); custom=true; ADAPTER.saveSettings(NKX.flagKey,1);
  if(ADAPTER.saveGame) ADAPTER.saveGame();
  if(typeof NekoItemBox!=='undefined') NekoItemBox.refresh();
  const c=cells()[j]; if(c){ c.classList.remove('nk-land'); void c.offsetWidth; c.classList.add('nk-land'); }
  return true; }
 function barOn(s){
  if(!bar){ bar=nkEl('div'); bar.id='nkPickBar'; nkPlace(bar); }
  bar.textContent=''; if(!s){ bar.classList.remove('on'); return; }
  bar.append(nkEl('b','','拿起：'+s.name+(s.count>1?' ×'+s.count:'')));
  if(typeof coinIcon==='function'&&s.price!=null) bar.append(coinIcon('1.1em'),nkEl('span','',String(s.price)));   // 复用 HUD 补丁的猫爪金币
  bar.append(nkEl('span','','方向键移动'),Keys.cap('invPick'),nkEl('span','','放下'),nkEl('kbd','nk-key','Esc'),nkEl('span','','取消'));
  bar.classList.add('on'); }
 function cancel(){ P=null; st.picked=-1; mark(); barOn(null); }
 function guard(){ if(!custom) return true; const t=Date.now();     // 整理前确认：自定义过的背包，需要 2.5 秒内连按两次
  if(t<arm){ custom=false; ADAPTER.saveSettings(NKX.flagKey,0); return true; }
  arm=t+NKX.sortConfirmMs; nkSay('整理会覆盖你自定义的顺序，再按一次整理键确认','danger'); return false; }

 /* —— 鼠标拖动 —— */
 function ghostOn(i){ const s=inv()[i]; ghost=nkEl('div','nk-ghost'); ghost.append(NekoIcon.make(s)); if(s.count>1) ghost.append(nkEl('b','',s.count)); document.body.appendChild(ghost); }
 function end(){ if(ghost){ ghost.remove(); ghost=null; } D=null; st.from=st.over=-1; mark(); }
 addEventListener('pointerdown',e=>{
  if(e.button!==0||!open()) return;
  const i=slotAt(e.clientX,e.clientY); if(i<0||lock(i)||!inv()[i]) return;
  D={i,x:e.clientX,y:e.clientY,on:false}; },true);
 addEventListener('pointermove',e=>{
  if(!D) return; if(!open()){ end(); return; }
  if(!D.on){ if(Math.hypot(e.clientX-D.x,e.clientY-D.y)<6) return; D.on=true; st.from=D.i; ghostOn(D.i); }
  ghost.style.transform='translate('+e.clientX+'px,'+e.clientY+'px) translate(-50%,-50%)';
  st.over=slotAt(e.clientX,e.clientY); mark(); },true);
 addEventListener('pointerup',e=>{
  if(!D) return; const d=D, j=slotAt(e.clientX,e.clientY); end(); if(!d.on) return;
  eat=Date.now()+80;                                                 // 吃掉随后的 mouseup/click，免得游戏把它当成点选
  if(j<0||j===d.i) return;
  if(lock(j)) nkSay('这一格还没解锁','danger'); else move(d.i,j); },true);
 addEventListener('pointercancel',end,true);
 ['mouseup','click'].forEach(t=>addEventListener(t,e=>{ if(Date.now()<eat){ e.stopImmediatePropagation(); e.preventDefault(); } },true));

 /* —— 键盘：拿起 → 方向键 → 放下 —— */
 function dirOf(e,c){
  if(c==='ArrowUp'||Keys.is(e,'moveUp')) return [-1,0]; if(c==='ArrowDown'||Keys.is(e,'moveDown')) return [1,0];
  if(c==='ArrowLeft'||Keys.is(e,'moveLeft')) return [0,-1]; if(c==='ArrowRight'||Keys.is(e,'moveRight')) return [0,1]; return null; }
 function step(d){ const i=ADAPTER.getCursor(), C=ADAPTER.cols; let n=i+d[0]*C+d[1];
  if(d[1]&&Math.floor(n/C)!==Math.floor(i/C)) n=-1;
  if(n<0||lock(n)){ if(bar){ bar.classList.remove('shake'); void bar.offsetWidth; bar.classList.add('shake'); } return; }
  ADAPTER.setCursor(n); }
 function drop(){ const i=P, j=ADAPTER.getCursor(), t=inv()[j]; cancel();
  if(i===j){ nkSay('放回原位'); return; }
  nkSay(move(i,j)?(t?'已交换位置':'已移动'):'这里放不下','info'); }
 Keys.hook((e,c)=>{
  if(P!==null&&!open()){ cancel(); return false; }
  if(!open()) return false;
  if(P===null){
   if(Keys.is(e,'invPick')){ if(e.repeat) return true; const i=ADAPTER.getCursor(), s=inv()[i];
    if(lock(i)){ nkSay('这一格还没解锁','danger'); return true; }
    if(!s){ nkSay('空格子没有东西可拿'); return true; }
    P=i; st.picked=i; mark(); barOn(s); return true; }
   if(Keys.is(e,'invSort')&&!e.repeat&&!guard()) return true;
   return false; }
  if(c==='Escape'){ cancel(); return true; }
  if(Keys.is(e,'invPick')||c==='Enter'){ if(!e.repeat) drop(); return true; }
  const d=dirOf(e,c); if(d){ step(d); return true; }
  return /^(Key|Digit|Tab|Space)/.test(c)&&!(e.ctrlKey||e.metaKey||e.altKey);   // 拿着的时候，其他字母数字键不让游戏处理，免得误用/误扔
 },10);
 return {state:st,move,cancel,guard,isCustom:()=>custom};
})();

/* ===== 块U：NekoKeysUI ===== */
const NekoKeysUI=(()=>{
 let root,body,bar,L=null,P=null,poll=0;
 const BAD=new Set(['Escape','Enter','Backspace','F5','F11','F12','ContextMenu','Meta','OS','CapsLock','NumLock','Control','Alt']);
 function two(b,fn){ const t=b.textContent; let w=0;               // 「再点一次确认」，防误触
  b.onclick=()=>{ if(w){ clearTimeout(w); w=0; b.textContent=t; b.classList.remove('arm'); fn(); }
   else{ b.textContent='再点一次确认'; b.classList.add('arm'); w=setTimeout(()=>{ w=0; b.textContent=t; b.classList.remove('arm'); },2200); } }; }
 function build(){
  root=nkEl('div'); root.id='nkKeys';
  const hd=nkEl('div','nkK-hd'), all=nkEl('button','nkK-btn','全部恢复默认'); two(all,()=>Keys.reset());
  hd.append(nkEl('b','nkK-ti','键位设置'),nkEl('span','nkK-sub','点键帽后按新按键 · Esc 取消 · Backspace 清空'),all);
  bar=nkEl('div','nkK-conf'); body=nkEl('div','nkK-body'); root.append(hd,bar,body); }
 function render(){
  const f=document.activeElement, fk=f&&root.contains(f)&&f.dataset.id?f.dataset.id+':'+f.dataset.i:null;
  body.textContent='';
  Keys.groups().forEach(g=>{
   const card=nkEl('section','nkK-g'), t=nkEl('div','nkK-gt'), rb=nkEl('button','nkK-btn sm','恢复本组'); two(rb,()=>Keys.reset(g));
   t.append(nkEl('b','',g),rb); card.append(t);
   Keys.ACT.filter(a=>a.g===g).forEach(a=>{
    const unlocked = !ADAPTER.isActUnlocked || ADAPTER.isActUnlocked(a.id);
    const dispName = unlocked ? (ADAPTER.actLabel ? ADAPTER.actLabel(a) : a.n) : '？？？';
    const row=nkEl('div','nkK-row'), ks=nkEl('span','nkK-ks'), cur=Keys.get(a.id);
    row.append(nkEl('span','nkK-n',dispName));
    if(!unlocked){
     const lockBadge=nkEl('span','nkK-sub','未解锁');
     lockBadge.style.opacity='0.55';
     ks.append(lockBadge);
     row.style.opacity='0.65';
    } else {
     [0,1].forEach(i=>{ const c=cur[i], b=nkEl('button','nkK-slot'+(c?'':' empty')+(c&&Keys.conf(a.id,c)?' bad':''));
      b.dataset.id=a.id; b.dataset.i=i; b.append(nkEl('kbd','nk-key',c?Keys.text(c):'+')); b.onclick=()=>listen(a.id,i,b); ks.append(b); });
    }
    row.append(ks); if(unlocked&&!cur.some(Boolean)) row.classList.add('none'); card.append(row); });
   body.append(card); });
  body.append(nkEl('div','nkK-fix','固定键位：Esc 关闭/取消；对话中 P 自动播放 / K 跳过 / L 记录 / 1-9 选项；菜单里 1-8 切页；方向键选择格子。移动、战斗、调试同时生效，互相不能重复；菜单是另一个场景，可以和它们用同一个键（如 Q）。'));
  if(fk){ const b=body.querySelector('[data-id="'+fk.split(':')[0]+'"][data-i="'+fk.split(':')[1]+'"]'); if(b) b.focus(); } }
 function listen(id,i,b){ stopL(); hideConf(); L={id,i,b}; b.classList.add('on'); b.firstChild.textContent='请按下新按键…'; }
 function stopL(){ if(!L) return; const b=L.b; L=null; if(b.isConnected){ b.classList.remove('on'); render(); } }
 function showConf(){ const {id,i,c,o}=P, old=Keys.get(id)[i]; bar.textContent='';
  const oUnl = !ADAPTER.isActUnlocked || ADAPTER.isActUnlocked(o.id);
  const oName = oUnl ? (ADAPTER.actLabel ? ADAPTER.actLabel(o) : o.n) : '？？？';
  const sw=nkEl('button','nkK-btn',old?'交换（「'+oName+'」改用 '+Keys.text(old)+'）':'改绑（「'+oName+'」变为未绑定）'), no=nkEl('button','nkK-btn sm','取消');
  sw.onclick=()=>{ const q=P; hideConf(); Keys.swap(q.id,q.i,q.c); }; no.onclick=hideConf;
  bar.append(nkEl('span','','「'+Keys.text(c)+'」已被「'+oName+'」使用'),sw,no); bar.classList.add('show'); sw.focus(); }
 function hideConf(){ P=null; bar.classList.remove('show'); }
 Keys.hook((e,c)=>{
  if(!root||root.hidden||!root.isConnected) return false;
  if(L){ if(e.repeat) return true; const {id,i}=L;
   if(c==='Escape'){ stopL(); return true; }
   if(c==='Backspace'){ stopL(); Keys.set(id,i,''); return true; }
   if(BAD.has(c)){ nkSay('这个键不能绑定','danger'); return true; }
   if(ADAPTER.forbidKey){ const fmsg=ADAPTER.forbidKey(id,c); if(fmsg){ nkSay(fmsg,'danger'); return true; } }
   const o=Keys.conf(id,c); stopL();
   if(o&&Keys.get(id)[i]!==c){ P={id,i,c,o}; showConf(); return true; }
   Keys.set(id,i,c); return true; }
  if(P&&c==='Escape'){ hideConf(); return true; }
  if(c==='Tab'&&root&&!root.hidden) return 'stop';                            // 第120轮：Tab 留给浏览器挪焦点，别让游戏当成「开背包」
  if(c==='Escape'||!root.contains(document.activeElement)) return false;     // 其余 Esc 照旧交给游戏（关菜单）
  if(c==='Enter'||c==='Space') return 'stop';                                  // 交给按钮自己的 click，别让游戏也响应
  const d={ArrowUp:-2,ArrowDown:2,ArrowLeft:-1,ArrowRight:1}[c];
  if(d){ const s=[...root.querySelectorAll('.nkK-slot')], n=s.indexOf(document.activeElement)+d; if(s[n]) s[n].focus(); return true; }
  return false; },5);
 function ensure(){ if(root) return; build(); render(); Keys.onChange(()=>render()); }
 function mount(el){ ensure(); render(); const H = el.clientHeight;   // 第120/198轮：挂载时刷新解锁态，避免新获道具后仍显示？？？
  el.textContent=''; root.classList.remove('ov'); root.hidden=false; root.removeAttribute('style');
  el.append(root);
  /* 第120轮：本体菜单是固定高度小窗——让面板等于容器高，标题/按钮固定、列表内部滚。 */
  if(H > 60) root.style.maxHeight = H + 'px'; }   // DOM 菜单：把面板塞进「键位」页容器
 function overlay(on,rc){ ensure();                                             // 画布菜单：在菜单上盖一层
  if(!on){ if(!root.hidden){ stopL(); hideConf(); root.hidden=true; } return; }
  if(root.parentNode!==document.body) nkPlace(root);
  render();
  root.classList.add('ov'); root.hidden=false;
  const r=rc||(ADAPTER.keysRect&&ADAPTER.keysRect()), s=root.style;
  if(r){ s.left=r.left+'px'; s.top=r.top+'px'; s.width=r.width+'px'; s.height=r.height+'px'; s.transform='none'; }
  else{ s.left=s.top='50%'; s.width='min(92vw,46em)'; s.height='min(80vh,42em)'; s.transform='translate(-50%,-50%)'; } }
 nkReady(()=>{ if(ADAPTER.keysTabActive){ ensure(); root.hidden=true; poll=setInterval(()=>overlay(!!ADAPTER.keysTabActive()),150); } });
 return {mount,overlay,render:()=>root&&render()};
})();

/* ===== 样式注入（块A） =====
 * 不往 HTML 的 <style> 里塞，避免两个页面各维护一份；载入即插入一次。 */
(function injectCSS(){
  const css = "/* ===== 块A：样式 ===== */\n.nk-key{display:inline-block;min-width:1.7em;padding:.02em .4em .08em;box-sizing:border-box;text-align:center;font:900 .9em/1.2 var(--nk-font);letter-spacing:.04em;color:var(--nk-ink);background:#fff;border:.1em solid var(--nk-line);border-bottom-width:.24em;border-radius:.45em;transition:transform .08s,border-width .08s}\n.nk-key.dn{transform:translateY(.12em);border-bottom-width:.12em}\n@keyframes nkPress{30%{transform:scale(.86)}65%{transform:scale(1.08)}}\n@keyframes nkTick{35%{transform:translateY(-.5em) scale(1.45);opacity:.6}}\n@keyframes nkShake{25%{transform:translateX(-.25em)}75%{transform:translateX(.25em)}}\n@keyframes nkPopIn{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:none}}\n@keyframes nkBlink{50%{opacity:.55}}\n.press{animation:nkPress .24s}.tick{animation:nkTick .3s}.shake{animation:nkShake .22s}.pop{animation:nkPopIn .25s cubic-bezier(.2,1.5,.4,1)}\n\n/* —— 日常/战斗互换 —— */\n#nkHud{transition:opacity .16s,transform .16s}\n#nkHud.nk-away{opacity:0;transform:translateY(-.8em) scale(.96);visibility:hidden;transition:opacity .16s,transform .16s,visibility 0s .16s}\n\n/* —— 战斗道具框 —— */\n#nkCombat{position:fixed;top:max(8px,1.2vmin);right:max(8px,1.2vmin);z-index:9000;box-sizing:border-box;display:grid;grid-template-columns:auto auto;align-items:end;column-gap:.85em;row-gap:.28em;padding:.48em .72em .52em;font:700 calc(var(--nk-fs)*.8)/1.25 var(--nk-font);color:var(--nk-ink);background:var(--nk-bg);border:.17em solid var(--nk-line);border-radius:1.1em;box-shadow:0 .2em 0 var(--nk-sep),0 .5em 1.2em rgba(0,0,0,.2);user-select:none;pointer-events:none;opacity:0;visibility:hidden;transform:translateY(-.8em) scale(.96);transition:opacity .18s,transform .18s,visibility 0s .18s}\n#nkCombat.on{opacity:1;visibility:visible;transform:none;transition:opacity .18s,transform .24s cubic-bezier(.2,.9,.3,1.2)}\n.nkCb-name{grid-column:1/3;max-width:9em;min-height:1.15em;font-size:.85em;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#nkCombat.none .nkCb-name{opacity:.55}\n.nkCb-cell{display:flex;flex-direction:column;align-items:center;gap:.3em}\n.nkCb-box{position:relative;overflow:hidden;box-sizing:border-box;border:.17em solid var(--rc,var(--nk-line));border-radius:.9em;background:var(--nk-chip)}\n.nkCb-main .nkCb-box{width:4.3em;height:4.3em;box-shadow:0 0 0 .15em rgba(255,159,189,.35)}\n.nkCb-next .nkCb-box{width:2.6em;height:2.6em;opacity:.88}\n.nkCb-ic{position:absolute;inset:0;display:grid;place-items:center}\n.nkCb-ic canvas{width:76%;height:76%;image-rendering:pixelated}\n.nkCb-n{position:absolute;right:.2em;bottom:.08em;font:900 .95em/1 var(--nk-font);color:var(--nk-ink);-webkit-text-stroke:.24em var(--nk-bg);paint-order:stroke fill}\n.nkCb-next .nkCb-n{font-size:.8em}\n.nkCb-cd{position:absolute;inset:0;background:conic-gradient(rgba(60,30,40,.58) calc(var(--cd,0)*1turn),transparent 0)}\n.nkCb-box.dis .nkCb-ic{filter:grayscale(.9) opacity(.7)}\n.nkCb-box.dis::after{content:\"\";position:absolute;inset:0;background:repeating-linear-gradient(135deg,rgba(60,30,40,.3) 0 .35em,transparent .35em .7em)}\n.nkCb-box.empty{border-style:dashed;--rc:#c9b3b9;background:transparent;box-shadow:none}\n.nkCb-box.empty::before{content:\"\";position:absolute;left:30%;right:30%;top:calc(50% - .09em);height:.18em;border-radius:1em;background:#c9b3b9}\n#nkCombat.none .nkCb-cap{opacity:.45}\n.nkCb-cap{display:flex;align-items:center;gap:.3em;font-size:.8em;font-weight:800}\n.nkFly{position:fixed;z-index:9300;pointer-events:none;transform-origin:0 0;image-rendering:pixelated}\n\n/* —— 背包拖动/拿起 —— */\n.nk-ghost{position:fixed;left:0;top:0;z-index:9400;pointer-events:none;width:3.4em;height:3.4em;opacity:.72;font:900 var(--nk-fs)/1 var(--nk-font);filter:drop-shadow(0 .3em .4em rgba(0,0,0,.3))}\n.nk-ghost canvas{width:100%;height:100%;image-rendering:pixelated}\n.nk-ghost b{position:absolute;right:0;bottom:0;color:var(--nk-ink);-webkit-text-stroke:.24em var(--nk-bg);paint-order:stroke fill}\n.nk-picked{opacity:.5!important;outline:.18em dashed #e8546b!important;outline-offset:-.18em}\n.nk-drop{outline:.2em solid var(--nk-line)!important;outline-offset:-.2em;background-color:rgba(255,159,189,.3)!important}\n.nk-bad{outline:.2em solid #d3405a!important;outline-offset:-.2em;cursor:not-allowed}\n.nk-land{animation:nkPopIn .28s cubic-bezier(.2,1.5,.4,1)}\n#nkPickBar{position:fixed;left:50%;translate:-50% 0;bottom:max(14px,3vmin);z-index:9100;display:none;align-items:center;gap:.5em;padding:.4em .9em;font:700 var(--nk-fs)/1.3 var(--nk-font);color:var(--nk-ink);background:var(--nk-bg);border:.14em solid var(--nk-line);border-radius:2em;box-shadow:0 .25em .9em rgba(0,0,0,.2);pointer-events:none}\n#nkPickBar.on{display:flex;animation:nkPopIn .2s both}\n\n/* —— 键位设置 —— */\n#nkKeys{box-sizing:border-box;display:flex;flex-direction:column;gap:.6em;padding:.8em 1em;font:700 var(--nk-fs)/1.3 var(--nk-font);color:var(--nk-ink);background:var(--nk-bg);border:.17em solid var(--nk-line);border-radius:1.1em;min-height:0}\n#nkKeys[hidden]{display:none}\n#nkKeys.ov{position:fixed;z-index:9050;box-shadow:0 .5em 1.4em rgba(0,0,0,.25)}\n.nkK-hd{display:flex;align-items:baseline;gap:.8em;flex-wrap:wrap}\n.nkK-ti{font-size:1.2em;font-weight:900}.nkK-sub{font-size:.8em;opacity:.7}.nkK-hd .nkK-btn{margin-left:auto}\n.nkK-body{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(17em,1fr));gap:.7em;align-content:start}\n.nkK-g{padding:.5em .7em;border:.1em solid var(--nk-sep);border-radius:.8em;background:var(--nk-chip)}\n.nkK-gt{display:flex;align-items:center;margin-bottom:.2em;font-weight:900}.nkK-gt .nkK-btn{margin-left:auto}\n.nkK-row{display:flex;align-items:center;gap:.5em;padding:.22em 0;border-top:.08em dashed var(--nk-sep)}\n.nkK-row.none .nkK-n{color:#d3405a}\n.nkK-n{flex:1;min-width:0;font-size:.9em}\n.nkK-ks{display:flex;gap:.35em}\n.nkK-slot{all:unset;display:inline-block;box-sizing:border-box;min-width:3.6em;padding:.1em;border-radius:.6em;text-align:center;cursor:pointer}\n.nkK-slot:hover,.nkK-slot:focus-visible{background:rgba(255,159,189,.35);outline:.12em solid var(--nk-line)}\n.nkK-slot.empty .nk-key{opacity:.4;border-style:dashed}\n.nkK-slot.bad .nk-key{border-color:#d3405a;color:#d3405a}\n.nkK-slot.on .nk-key{background:var(--nk-line);color:#fff;animation:nkBlink .8s infinite}\n.nkK-btn{all:unset;box-sizing:border-box;padding:.25em .8em;border-radius:.7em;background:#fff;border:.1em solid var(--nk-line);font-size:.85em;font-weight:800;cursor:pointer}\n.nkK-btn.sm{padding:.1em .6em;font-size:.75em}\n.nkK-btn:hover,.nkK-btn:focus-visible{filter:brightness(.94);outline:.12em solid var(--nk-line)}\n.nkK-btn.arm{background:#e8546b;color:#fff;border-color:#e8546b}\n.nkK-conf{display:none;align-items:center;flex-wrap:wrap;gap:.6em;padding:.45em .8em;border-radius:.8em;background:#ffe2e6;border:.1em solid #e8546b}\n.nkK-conf.show{display:flex}\n.nkK-fix{grid-column:1/-1;font-size:.78em;opacity:.65}\n@media (prefers-reduced-motion:reduce){.press,.tick,.shake,.pop,.nk-land,#nkPickBar.on{animation-duration:.01s!important}}";
  if(document.getElementById('nkA1999Style')) return;
  const st = document.createElement('style');
  st.id = 'nkA1999Style';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();

/* ===== 第120轮（琉璃）：塞进游戏菜单时的铺排修正 =====
 * 本体菜单是固定高度的小窗，原样式按「居中大浮层」写的：
 * 宽度没约束会出横向滚动条、面板会把底栏顶出去。这里只加容器适配，不动其它规则。 */
(function menuFitCSS(){
  const st = document.createElement('style');
  st.id = 'nkA1999Fit';
  st.textContent = [
    '#gmenu #nkKeys{width:100%;max-width:100%;min-height:0;box-sizing:border-box;overflow:hidden;gap:.45em;padding:.65em .8em}',
    '#gmenu #nkKeys .nkK-body{overflow:auto;overflow-x:hidden;gap:.5em;grid-template-columns:1fr}',
    '#gmenu #nkKeys .nkK-row{padding:.18em 0}',
    '#gmenu #nkKeys .nkK-ti{font-size:1.05em}',
    '#gmenu #nkKeys .nkK-sub{font-size:.72em}'
  ].join('\n');
  (document.head || document.documentElement).appendChild(st);
})();

/* ===== 对外接口 =====
 * 页面侧只需要两件事：
 *   ① window.__NKX_SET_ADAPTER({...}) 填适配层（在页面 IIFE 里调，能直接看到 INV/bagSlots 等内部变量）；
 *   ② 菜单「键位」页渲染完调 NekoKeysUI.mount(容器元素)。 */
window.Keys = Keys;
window.NekoIcon = NekoIcon;
window.NekoItemBox = NekoItemBox;
window.NekoInv = NekoInv;
window.NekoKeysUI = NekoKeysUI;
window.__NKX_SET_ADAPTER = o => { Object.assign(ADAPTER, o); };
window.__NKX = { NKX, ADAPTER, Keys, NekoIcon, NekoItemBox, NekoInv, NekoKeysUI };
})();
