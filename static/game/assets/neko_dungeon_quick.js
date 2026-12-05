/* ===== 第121轮：地牢「快捷道具框」 =====
 * 主城的战斗道具框（assets/neko_a1999.js 里的 NekoItemBox）搬到地牢：
 * 地牢没有「日常卡片 / 战斗」的切换（进去就在打），所以这里做成常显。
 * 位置：右上角小地图的左侧（不放 HUD 左上，免得压血条）。
 * 尺寸：全部按 --u（1 逻辑像素）算，和地牢其它 HUD 同比缩放；比主城那版小一圈。
 *
 * 用法（在页面主脚本里）：
 *   window.NekoDungeonQuick.mount({
 *     getList()            → [{ id, name, count, key }]  当前可快捷使用的道具（顺序 = 背包顺序）
 *     useItem(i)           → true / { ok:false, reason }
 *     canUse(item)         → true / false / { ok:false, reason }
 *     isBusy()             → 对话/背包/演出/过场时 true（淡出且不吃 1 2）
 *     icon(id, px)         → 返回一个 DOM（页码图集裁好的图标）
 *     onSay(msg)           → 提示（可选）
 *   })
 *   然后页面自己在 keydown 里调 .use() / .next()。
 */
(function(){
'use strict';

const CSS = `
#dqk{position:absolute;right:calc(var(--u)*55);top:calc(var(--u)*6);z-index:3;
  box-sizing:border-box;display:none;grid-template-columns:auto auto;align-items:end;
  column-gap:calc(var(--u)*1.8);row-gap:calc(var(--u)*1.1);
  padding:calc(var(--u)*1.8);border-radius:calc(var(--u)*4);
  background:var(--hbg,rgba(10,16,28,.5));
  font-weight:800;color:#fff6ec;pointer-events:none;user-select:none;
  opacity:0;transform:translateY(calc(var(--u)*-1.5)) scale(.96);
  transition:opacity .2s,transform .2s}
#dqk.on{display:grid;opacity:1;transform:none}
#dqk .dqName{grid-column:1/3;font-size:calc(var(--u)*5);line-height:1.15;
  max-width:calc(var(--u)*21);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  color:#fff6ec;text-shadow:0 calc(var(--u)*.5) 0 rgba(0,0,0,.5)}
#dqk.none .dqName{opacity:.55}
#dqk .dqCell{display:flex;flex-direction:column;align-items:center;gap:calc(var(--u)*1)}
#dqk .dqBox{position:relative;overflow:hidden;box-sizing:border-box;
  border:calc(var(--u)*.9) solid var(--rc,#fff6ec);border-radius:calc(var(--u)*2.6);
  background:rgba(255,246,236,.14)}
#dqk .dqM .dqBox{width:calc(var(--u)*12);height:calc(var(--u)*12)}
#dqk .dqN .dqBox{width:calc(var(--u)*9.4);height:calc(var(--u)*9.4);opacity:.92}
#dqk .dqIc{position:absolute;inset:0;display:grid;place-items:center}
#dqk .dqIc{overflow:hidden}
#dqk .dqCnt{position:absolute;right:calc(var(--u)*.6);bottom:calc(var(--u)*.5);
  padding:0 calc(var(--u)*.8);border-radius:calc(var(--u)*1.2);
  background:rgba(18,11,16,.78);font-size:calc(var(--u)*4.6);line-height:1.35;color:#fff6ec;
  box-shadow:0 0 0 calc(var(--u)*.5) rgba(18,11,16,.35)}
#dqk .dqN .dqCnt{font-size:calc(var(--u)*3.6);padding:0 calc(var(--u)*.5);right:calc(var(--u)*.4);bottom:calc(var(--u)*.3)}
#dqk .dqBox.empty{border-style:dashed;border-color:rgba(255,246,236,.4);background:transparent}
#dqk .dqBox.dis .dqIc{filter:grayscale(.9) opacity(.55)}
#dqk .dqBox.dis::after{content:'';position:absolute;inset:0;
  background:repeating-linear-gradient(135deg,rgba(20,12,18,.35) 0 calc(var(--u)*1.2),transparent calc(var(--u)*1.2) calc(var(--u)*2.4))}
#dqk.none .dqCap{opacity:.45}
#dqk .dqCap{display:flex;align-items:center;gap:calc(var(--u)*.9);font-size:calc(var(--u)*4.2);color:#fff6ec}
#dqk .dqCap i{display:grid;place-items:center;min-width:calc(var(--u)*5);height:calc(var(--u)*5);
  padding:0 calc(var(--u)*.8);box-sizing:border-box;border-radius:calc(var(--u)*1.4);
  border:calc(var(--u)*.8) solid #fff6ec;background:#fff;color:#5a3340;
  font-style:normal;font-weight:900;font-size:calc(var(--u)*3.6);line-height:1;
  box-shadow:0 calc(var(--u)*1) 0 rgba(0,0,0,.45);transition:transform .07s,box-shadow .07s}
#dqk .dqCap i.dn{transform:translateY(calc(var(--u)*1));box-shadow:0 0 0}
#dqk .dqBox.pop{animation:dqkPop .22s cubic-bezier(.2,1.5,.4,1)}
#dqk .dqBox.shake{animation:dqkShake .22s}
@keyframes dqkPop{45%{transform:scale(.9)}}
@keyframes dqkShake{25%{transform:translateX(calc(var(--u)*-1.2))}75%{transform:translateX(calc(var(--u)*1.2))}}
`;

let A = null, el = null, R = {}, list = [], cur = null, lastPos = 0, lock = 0;
const shown = { k: null, n: -1, nk: null };
const nkEl = (tag, cls, txt) => { const d = document.createElement(tag); if(cls) d.className = cls; if(txt != null) d.textContent = txt; return d; };
const bad = v => v === false || !!(v && v.ok === false);
const anim = (n, c) => { if(!n) return; n.classList.remove(c); void n.offsetWidth; n.classList.add(c); };

function injectCSS(){
  if(document.getElementById('dqkStyle')) return;
  const st = document.createElement('style'); st.id = 'dqkStyle'; st.textContent = CSS;
  (document.head || document.documentElement).appendChild(st);
}
function cell(cls, keyTxt, txt){
  const c = nkEl('div', 'dqCell ' + cls);
  const b = nkEl('div', 'dqBox');
  const ic = nkEl('span', 'dqIc'), n = nkEl('b', 'dqCnt');
  const cp = nkEl('div', 'dqCap');
  const k = nkEl('i', '', keyTxt);
  b.append(ic, n); cp.append(k, nkEl('span', '', txt)); c.append(b, cp);
  return { c, b, ic, n, k };
}
function build(){
  injectCSS();
  el = nkEl('div'); el.id = 'dqk';
  R.name = nkEl('div', 'dqName');
  R.m = cell('dqM', '1', '使用'); R.x = cell('dqN', '2', '切换');
  el.append(R.name, R.m.c, R.x.c);
  (document.getElementById('hud') || document.getElementById('game')).appendChild(el);
}
function paint(C, o, small){
  C.ic.textContent = '';
  if(o){
    try{
      /* 副格小一圈：单独要一张小尺寸图标（等比缩 DOM 会把图集裁歪） */
      const d = A.icon(o.id, small ? Math.round(o.px * 0.62) : o.px);
      if(d) C.ic.appendChild(d);
    }catch(e){}
  }
  C.b.classList.toggle('empty', !o);
  C.b.style.setProperty('--rc', o ? (A.rarityColor ? A.rarityColor(o) : '#fff6ec') : '');
}
function refresh(){
  if(!el) return;
  const L = (A.getList() || []).slice();
  list = L;
  let p = L.findIndex(o => o.key === cur);
  if(p < 0){ p = L.length ? Math.min(lastPos, L.length - 1) : -1; cur = p < 0 ? null : L[p].key; }
  lastPos = Math.max(p, 0);
  const m = p < 0 ? null : L[p], n = L.length > 1 ? L[(p + 1) % L.length] : null;
  if((m ? m.key : null) !== shown.k){
    paint(R.m, m); anim(R.m.b, 'pop'); shown.k = m ? m.key : null; shown.n = -1;
    R.name.textContent = m ? m.name : '没有可用道具';
  }
  if(m && m.count !== shown.n){ const first = shown.n >= 0; shown.n = m.count; R.m.n.textContent = m.count; if(first) anim(R.m.n, 'pop'); }
  if(!m) R.m.n.textContent = '';
  if((n ? n.key : null) !== shown.nk){
    if(shown.nk != null && n) anim(R.x.b, 'pop');
    paint(R.x, n, true); shown.nk = n ? n.key : null;
  }
  R.x.n.textContent = n ? n.count : '';
  const cu = m ? A.canUse(m) : false;
  R.m.b.classList.toggle('dis', !!m && bad(cu));
  el.classList.toggle('none', !m);
}
function use(){
  if(!A || A.isBusy()) return;
  refresh();
  R.m.k.classList.add('dn'); setTimeout(() => R.m.k.classList.remove('dn'), 110);
  const o = list.find(x => x.key === cur);
  if(!o){ anim(R.m.b, 'shake'); return; }
  const cu = A.canUse(o);
  if(bad(cu)){ anim(R.m.b, 'shake'); if(cu && cu.reason) A.onSay && A.onSay(cu.reason); return; }
  const res = A.useItem(o.i);
  if(bad(res)){ anim(R.m.b, 'shake'); if(res && res.reason) A.onSay && A.onSay(res.reason); return; }
  anim(R.m.b, 'pop');
  refresh();
}
function next(){
  if(!A || A.isBusy()) return;
  R.x.k.classList.add('dn'); setTimeout(() => R.x.k.classList.remove('dn'), 110);
  if(list.length < 2 || Date.now() < lock){ if(list.length < 2) anim(R.x.b, 'shake'); return; }
  lock = Date.now() + 180;
  const p = list.findIndex(o => o.key === cur), q = (p + 1) % list.length;
  cur = list[q].key; lastPos = q; refresh();
}
function tick(){
  if(!el) return;
  const busy = A.isBusy ? A.isBusy() : false;
  el.classList.toggle('on', !busy);
  if(!busy) refresh();
}
window.NekoDungeonQuick = {
  mount(adapter){
    A = adapter; build();
    this._iv = setInterval(tick, 180);
    tick();
    return this;
  },
  refresh, use, next, tick,
  get el(){ return el; },
  get list(){ return list; },
  get cur(){ return cur; }
};
})();
