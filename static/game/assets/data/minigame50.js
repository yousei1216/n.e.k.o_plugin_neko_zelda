/* =====================================================================
 * 第50轮：街区两间室内的小游戏
 *   arcade  NEKO 游戏厅 → 「抓娃娃机」CLAW   一次 30 金币，抓玩偶/卡包
 *   bakery  街角面包房   → 「烤箱记忆」OVEN   一次 20 金币，烤面包归自己
 *
 * 与 city_town 的接口（全部由引擎注入，本文件不直接碰引擎内部变量）：
 *   MG50_HOST = {
 *     coins()            读金币
 *     spend(n)           扣金币（内部 ecoWrite）
 *     give(id)           往背包塞 1 个，成功 true
 *     drop(id)           背包满时丢在脚下
 *     itemName(id)       物品名
 *     itemIcon(id,px)    返回一个 DOM 图标节点（复用背包的图集裁切）
 *     gemCount(id)       第64轮：某种宝石已持有数量（抓娃娃机刷新用）
 *     toast(msg) / notify(icon,html)
 *     advance(min)       推进游戏时间
 *     frame              面板挂载容器（#frame）
 *   }
 * 两个游戏都自带 DOM 面板 + update(dt) + key(code)→true 表示吃掉该键。
 * ===================================================================== */
(function(){
'use strict';

const H = () => window.MG50_HOST;
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];

/* ---------- 共用面板外壳 ---------- */
function makePanel(accent, bgc){
  const el = document.createElement('div');
  el.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:33;' +
    'display:none;min-width:calc(var(--u)*268px);max-width:calc(var(--u)*330px);' +
    'padding:calc(var(--u)*11px) calc(var(--u)*14px);border-radius:calc(var(--u)*11px);' +
    'background:' + bgc + ';border:1px solid ' + accent + '88;color:#5c3348;' +
    'font-size:calc(var(--u)*10px);box-shadow:0 10px 34px rgba(0,0,0,.5);text-align:center';
  return el;
}
function bar(pct, col){
  return '<div style="height:calc(var(--u)*4px);background:rgba(0,0,0,.12);border-radius:4px;margin:4px 0 7px">' +
    '<div style="height:100%;width:' + Math.max(0, Math.min(100, pct)) + '%;background:' + col +
    ';border-radius:4px;transition:width .06s linear"></div></div>';
}
function hint(t){
  return '<div style="opacity:.55;font-size:calc(var(--u)*8.5px);margin-top:2px">' + t + '</div>';
}
function iconHTML(id, px){
  const h = H();
  const box = document.createElement('div');
  box.style.cssText = 'display:inline-block;vertical-align:middle';
  try{ box.appendChild(h.itemIcon(id, px)); }catch(e){ box.textContent = h.itemName(id); }
  return box;
}
/* 面板里的 px 要换算成引擎的 --u 单位（背包 bagIcon 传的是实际像素） */
function uPx(n){
  const fr = document.getElementById('frame');
  const u = parseFloat(getComputedStyle(fr).getPropertyValue('--u')) || 1;
  return n * u;
}
/* 第57轮（A1658/A1659）：面板每帧重建 innerHTML，CSS animation/transition 会被反复重置，
 * 所以一律用「按时间算出来的 inline 样式」做动效。下面几个小工具共用。 */
const U = n => 'calc(var(--u)*' + n + 'px)';
function hex2rgb(h){
  h = h.replace('#','');
  if(h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
  return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
}
function mix(a, b, t){
  const A = hex2rgb(a), B = hex2rgb(b);
  return 'rgb(' + A.map((v,i)=> Math.round(v + (B[i]-v)*t)).join(',') + ')';
}
function rgba(h, a){ return 'rgba(' + hex2rgb(h).join(',') + ',' + a + ')'; }

/* ---------- 轻量音阶（首次交互后才建 AudioContext） ---------- */
let AC = null;
function audio(){
  if(!AC){ try{ AC = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ AC = null; } }
  if(AC && AC.state === 'suspended'){ try{ const p = AC.resume(); if(p && p.catch) p.catch(()=>{}); }catch(e){} }
}
function tone(f, dur, type, vol, slideTo, at){
  if(!AC) return;
  dur = dur || 0.2; type = type || 'triangle'; vol = vol === undefined ? 0.16 : vol; at = at || 0;
  try{
    const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if(slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + 0.03);
  }catch(e){}
}

/* =====================================================================
 * 一、抓娃娃机 CLAW
 *  爪子在机器里左右自动往返；按 J 落爪。
 *  第53轮升级（参考 Claw Catcher 设计）：
 *   · 力度条：夹住玩偶后指针来回扫，按 J 按停——绿区稳抓 / 黄区看运气 /
 *     脱靶软爪；越稀有的玩偶绿区越窄、指针越快；不按（2.6s 超时）算脱靶。
 *   · 幸运条：每空一爪攒 1 格猫爪印，攒满 3 格下一爪「幸运猫脚发光」必中，
 *     跨局保留（同一台机器记仇也记恩）。
 *  一次 30 金币，抓到什么归什么。
 *  第57轮（A1659 样板）表现层升级：
 *   · 真机台：灯牌跑马灯（抓到时闪得快）、玻璃反光、软垫地板、左侧出口滑道
 *   · 爪帽 + 两根会开合的爪臂，移动时倾摆，抓「悬」的玩偶会抖
 *   · 瞄准虚线 + 正对的玩偶高亮放大；玩偶按稀有度描边发光
 *   · 力度条写「稳 / 悬」分区，按停后弹判定气泡
 *   · 抓到弹获得卡片（图/名字/稀有度）+ 彩纸；底部 3 格奖品栏
 *  判定主干沿用第53轮：gpos/gw/hold/slip/luck 与必中保底逻辑不变。
 * ===================================================================== */
/* =====================================================================
 * 一、抓娃娃机 CLAW —— 第88轮（A1827 样板）改成「手动操爪」
 *  旧版（第50~70轮）：爪子自动往返 + 力度条 QTE 按停。
 *  新版：按住 A/D（或 ←→）自己移爪，有加速度和惯性，松手后按摆锤公式晃；
 *        J 落爪（10 秒不落自动落）；奖品是 10 个圆形实体，会从上方掉下来
 *        堆成小山，抓力 = 基础 − 爪心偏移 − 重量 − 滑度 ± 随机；
 *        抓力中等时上升/运送途中会抖，可能掉落，掉下去砸散奖品堆，
 *        把别的奖品撞进出口也算赢（「连锁！」）；
 *        空爪攒幸运爪印，满 3 枚下一爪发光、抓力大幅提高（跨局保留）。
 *  沿用旧版的经济/奖池口径：一局 30 金币 3 爪，5 种奖品 + 咖啡豆 + 永久宝石，
 *  奖品图仍用背包同一套图集（ITEM_META 裁切），不用 emoji 占位。
 *  柜内用 canvas 画（物理每帧要重绘几十个圆），外壳/爪印/奖品栏仍是 DOM。
 * ===================================================================== */
const CC = {
  /* 柜内逻辑尺寸 = 面板里的 CSS px（canvas 再×2 做 backing store）。
   * 高度卡在 150：游戏画面只有 270 逻辑 px 高，柜体+顶栏+底栏得装进去，
   * 首轮用 180 时面板比画面还高，底部提示被裁掉了。 */
  W:300, H:150, FLOOR:130, EXIT_W:52, EXIT_X:28,        // 柜内逻辑尺寸、地面线、出口宽、出口上方松爪点
  RAIL_Y:14, REST_L:28, MIN_X:18, MAX_X:282, PILE_X:188, // 横轨、静止绳长、爪子左右边界、奖品落点中心
  MAX_V:122, ACC:330, FRIC:282,                          // 横移：最大速度/加速度/松手减速（惯性）
  PEND_G:750, PEND_D:1.4, PEND_K:0.6,                    // 摆锤：回复力/阻尼/惯性耦合
  DROP_V:112, RISE_V:88, CARRY_V:104, CLOSE_T:0.5,       // 下降/上升/运送速度、合爪时长
  GRAV:700, ITER:8, STEP:1/120, DAMP:0.995, CONTACT_FRIC:0.90, SLEEP_V:8,  // 物理
  BASE_GRIP:100, K_OFF:2.6, K_W:6, K_SLIP:45, GRIP_RAND:6, // 抓力公式
  GRIP_FAIL:40, GRIP_SAFE:72,                            // 低于 FAIL 滑脱，不低于 SAFE 稳拿
  SHAKE_EVERY:0.9, SHAKE_P:0.35, SHAKE_PX:2.5,           // 抖动检测间隔/掉落基础概率/震幅
  AIM_TIME:10, TRIES:3,                                  // 每爪瞄准倒计时、一局爪数
  LUCKY_NEED:3, LUCKY_BONUS:45                           // 幸运爪印
};
const CLAW = {
  open:false, phase:'init',   // init→idle→aim→drop→close→rise→carry→release→settle→(idle|end)
  cost:30, tries:0, coins:CC.TRIES, t:CC.AIM_TIME, st:0,
  luck:0, lucky:false,        // 幸运爪印跨局保留
  got:[], prizes:[], held:null, lastCarry:null, clawWins:0,
  msg:'', msgT:0, verdict:'', verdictT:0, get:null, party:0, now:0,
  shakeAcc:0, willDrop:false, flash:0, scr:0, moveT:0, acc:0, ax:0,
  conf:[], fx:[], keys:{l:false, r:false}, banner:null,
  /* 兼容旧字段（老取证脚本/探针读它们） */
  x:0, speed:0, spdTarget:0, hold:0, slip:false, slipped:false, dolls:[], target:null
};
const LUCK_MAX = CC.LUCKY_NEED;
/* 奖池：weight 重量、slip 滑度直接进抓力公式；r 是碰撞半径（逻辑 px）
 * 越稀有越重/越滑 —— 替代旧版「绿区更窄」的难度口径。 */
const CLAW_POOL = [
  { id:'nekocandy', w:30, r:8,    weight:1, slip:0.20, col:'#ffd9e6', label:'奶糖',    rar:'普通' },
  { id:'plushfish', w:26, r:8.5,  weight:1, slip:0.25, col:'#ffe6a8', label:'小鱼干',  rar:'普通' },
  { id:'lobster',   w:18, r:9,    weight:2, slip:0.30, col:'#ff9d94', label:'龙虾',    rar:'稀有' },
  { id:'pack',      w:16, r:9,    weight:2, slip:0.40, col:'#c9a8ff', label:'卡包',    rar:'史诗' },
  { id:'luckypaw',  w:10, r:9.5,  weight:3, slip:0.35, col:'#ffc0d8', label:'幸运猫脚', rar:'史诗' }
];
/* 第74轮：咖啡豆——小概率（每局 12%）占一个奖位 */
const CLAW_BEAN = { id:'beans', r:8, weight:1, slip:0.30, col:'#c89a6a', label:'咖啡豆', rar:'稀有' };
const BEAN_CHANCE = 0.12;
const RAR_COL = { '普通':'#8fb7ff', '稀有':'#4fb3ff', '史诗':'#ffb400', '传说':'#ff5fa8' };
const RAR_GLOW = { '普通':'', '稀有':'drop-shadow(0 0 3px #8fd3ff)', '史诗':'drop-shadow(0 0 4px #ffd36b)',
  '传说':'drop-shadow(0 0 5px #ff9ad0) drop-shadow(0 0 9px #ff6fbe)' };
/* 第64轮：永久宝石奖位（gem: 前缀，宿主 give() 走 applyGem，不占背包）。
 * 四种各限 1 颗，拿满不再刷；传说品质最重最滑，最难夹。 */
const CLAW_GEMS = [
  { id:'gem:hp',  label:'生命宝石', col:'#ff78aa' },
  { id:'gem:sp',  label:'体力宝石', col:'#6ef0aa' },
  { id:'gem:fd',  label:'饱食宝石', col:'#ffbe5a' },
  { id:'gem:bag', label:'背包宝石', col:'#aa96ff' }
];
const GEM_CHANCE = 0.45;
function clawPickGem(){
  const h = H();
  if(!h.gemCount) return null;
  const left = CLAW_GEMS.filter(g=> h.gemCount(g.id.slice(4)) === 0);
  if(!left.length) return null;
  if(Math.random() >= GEM_CHANCE) return null;
  const g = pick(left);
  return { id:g.id, r:8.5, weight:4, slip:0.45, col:g.col, label:g.label, rar:'传说', gem:true };
}
/* 底色改成全不透明：旧版 .97 会让背后游戏画面（机台/HUD）透出重影，
 * 手动操爪版面板更大、透出来的杂影更明显（第88轮实拍发现）。 */
const clawEl = makePanel('#e87ba4', '#fff6fa');
clawEl.style.minWidth = U(318);
clawEl.style.maxWidth = U(330);
clawEl.style.padding = U(8) + ' ' + U(11);
/* 面板 DOM 只搭一次；柜内画面交给 canvas，每帧只改文字/宽度，不重建 innerHTML
 * （旧版每帧重建，物理版奖品多、重排开销受不了） */
let clawCv = null, clawG = null, clawDom = null, clawDpr = 1;
const CLAW_SCALE = 2;      // canvas backing store 倍率（1 逻辑 px = 2 设备 px）

/* ---------- 道具图：复用背包图集裁切，预切成小 canvas ---------- */
const clawImgs = {};
let clawAtlas = null, clawAtlasOk = false;
function clawAtlasLoad(){
  if(clawAtlas) return;
  clawAtlas = new Image();
  clawAtlas.onload = ()=>{ clawAtlasOk = true; clawImgs.__dirty = true; };
  clawAtlas.src = '../assets/items/items_hd.webp';
}
function clawSprite(id){
  if(clawImgs[id] && !clawImgs.__dirty) return clawImgs[id];
  const S = 64, cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = true;
  if(String(id).indexOf('gem:') === 0){
    /* 宝石是独立 4×4 旋转表，取第 0 帧，本体占格 75% → 放大 1.23 对齐其它道具 */
    const key = 'gemimg:' + id;
    if(!clawImgs[key]){
      const im = new Image();
      im.onload = ()=>{ clawImgs.__dirty = true; };
      im.src = '../assets/char/gem_' + id.slice(4) + '_hd.webp';
      clawImgs[key] = im;
    }
    const im = clawImgs[key];
    if(im.complete && im.naturalWidth){
      const cell = im.naturalWidth / 4, k = (S*0.92*1.23)/cell;
      c.drawImage(im, 0, 0, cell, cell, (S-cell*k)/2, (S-cell*k)/2, cell*k, cell*k);
    }
  } else if(clawAtlasOk && typeof ITEM_META !== 'undefined' && ITEM_META[id]){
    const m = ITEM_META[id], IS = m.s || 2, C = 26*IS;
    const k = (S*0.92) / (Math.max(m.w, m.h)*IS);
    const dw = m.w*IS*k, dh = m.h*IS*k;
    c.drawImage(clawAtlas, m.c*C + (C-m.w*IS)/2, m.r*C + (C-m.h*IS)/2, m.w*IS, m.h*IS,
      (S-dw)/2, (S-dh)/2, dw, dh);
  }
  clawImgs[id] = cv;
  return cv;
}
function clawSpriteReady(id){
  if(String(id).indexOf('gem:') === 0){
    const im = clawImgs['gemimg:' + id];
    return !!(im && im.complete && im.naturalWidth);
  }
  return clawAtlasOk && typeof ITEM_META !== 'undefined' && !!ITEM_META[id];
}

/* ---------- 面板骨架 ---------- */
function clawBuild(){
  if(clawDom) return;
  const kc = k => '<b style="border:1px solid #5a3340;border-radius:2px;padding:0 2px;font-weight:800">' + k + '</b>';
  clawEl.innerHTML =
    '<div style="display:flex;align-items:center;justify-content:space-between">' +
      '<div style="font-weight:800">🧸 抓娃娃机</div>' +
      '<div style="display:flex;align-items:center;gap:3px">' +
        '<span style="opacity:.55;font-size:' + U(7.5) + '">剩余</span><span data-coins></span></div></div>' +
    '<div data-machine style="margin:' + U(6) + ' 0 ' + U(4) + ';padding:0 ' + U(5) + ' ' + U(5) + ';box-sizing:border-box;' +
      'border-radius:' + U(8) + ';border:1.5px solid #5a3340;background:linear-gradient(180deg,#ffb3c8,#ff92b0);' +
      'box-shadow:0 ' + U(2.5) + ' 0 rgba(90,51,64,.35)">' +
      '<div style="position:relative;height:' + U(13) + ';display:flex;align-items:center;justify-content:center">' +
        '<div data-bulbs style="position:absolute;inset:0;display:flex;align-items:center;justify-content:space-around;padding:0 ' + U(3) + '"></div>' +
        '<span style="position:relative;z-index:2;font-weight:800;font-size:' + U(8) + ';color:#fff;letter-spacing:.5px;' +
          'padding:' + U(1) + ' ' + U(7) + ';background:#5a3340;border-radius:' + U(8) + ';text-shadow:0 0 ' + U(4) + ' #ff9fbd">NEKO 抓抓乐</span></div>' +
      '<div style="position:relative;border-radius:' + U(5) + ';overflow:hidden;border:1.5px solid #5a3340;background:#2b2140">' +
        '<canvas data-cv style="display:block;width:100%;height:auto"></canvas>' +
        '<div data-card style="position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);display:none;' +
          'background:#fff8ee;border:1.5px solid #5a3340;border-radius:' + U(7) + ';padding:' + U(5) + ' ' + U(11) + ';' +
          'box-shadow:0 ' + U(2.5) + ' 0 rgba(90,51,64,.3),0 0 ' + U(14) + ' rgba(255,211,107,.75);white-space:nowrap;text-align:center">' +
          '<div style="font-weight:800;font-size:' + U(7.5) + ';color:#e08a00">获得！</div>' +
          '<div data-cardicon style="height:' + U(26) + ';display:flex;align-items:center;justify-content:center"></div>' +
          '<div data-cardname style="font-weight:800;font-size:' + U(8.5) + '"></div>' +
          '<div data-cardrar style="display:inline-block;margin-top:' + U(2) + ';font-size:' + U(6.5) + ';font-weight:800;color:#fff;' +
            'border:1px solid #5a3340;border-radius:' + U(6) + ';padding:0 ' + U(5) + '"></div></div>' +
        '<div data-over style="position:absolute;inset:0;display:none;align-items:center;justify-content:center;' +
          'background:rgba(28,10,34,.82);color:#fff6ec">' +
          '<div style="display:flex;flex-direction:column;align-items:center;padding:' + U(6) + ' ' + U(14) + ';' +
            'background:#fff8ee;border:1.5px solid #5a3340;border-radius:' + U(8) + ';color:#5a3340;' +
            'box-shadow:0 ' + U(2.5) + ' 0 rgba(90,51,64,.35)">' +
            '<div data-overtitle style="font-weight:800;font-size:' + U(11) + ';color:#c2497a"></div>' +
            '<div data-overloot style="display:flex;gap:' + U(4) + ';margin:' + U(4) + ' 0;min-height:' + U(20) + '"></div>' +
            '<div data-overnum style="font-weight:800;font-size:' + U(8.5) + '"></div>' +
            '<div style="opacity:.6;font-size:' + U(7.5) + ';margin-top:' + U(2) + '">Esc 回游戏机厅</div></div></div>' +
      '</div></div>' +
    '<div style="display:flex;align-items:center;gap:' + U(5) + ';margin:' + U(3) + ' 0 ' + U(4) + '">' +
      '<span style="opacity:.55;font-size:' + U(7.5) + ';white-space:nowrap">倒计时</span>' +
      '<div style="flex:1;height:' + U(8) + ';border:1px solid #5a3340;border-radius:' + U(4) + ';background:#eee5ea;overflow:hidden;box-sizing:border-box">' +
        '<div data-timer style="height:100%;width:100%;background:#e87ba4"></div></div>' +
      '<span data-tnum style="font-size:' + U(7.5) + ';min-width:' + U(12) + ';text-align:right">10</span>' +
      '<span data-grip style="font-size:' + U(7.5) + ';white-space:nowrap;color:#a58a8f">—</span></div>' +
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:' + U(6) + '">' +
      '<div style="display:flex;align-items:center;gap:2px;white-space:nowrap">' +
        '<span style="opacity:.55;font-size:' + U(7.5) + '">幸运</span><span data-paws></span></div>' +
      '<div style="display:flex;align-items:center;gap:' + U(3) + '"><span style="opacity:.55;font-size:' + U(7.5) + '">奖品</span>' +
        '<span data-traybox style="display:flex;gap:' + U(3) + '"></span></div></div>' +
    '<div data-msg style="min-height:' + U(13) + ';margin-top:' + U(3) + ';font-weight:800;color:#c2497a;font-size:' + U(9) + '">&nbsp;</div>' +
    '<div data-hint style="opacity:.55;font-size:' + U(8.5) + ';margin-top:2px">' +
      kc('A/D') + ' 移爪 · ' + kc('J') + ' 落爪 · ' + kc('Esc') + ' 收工</div>';
  const q = s => clawEl.querySelector('[data-' + s + ']');
  clawCv = q('cv');
  clawDpr = CLAW_SCALE;
  clawCv.width = CC.W * clawDpr; clawCv.height = CC.H * clawDpr;
  clawG = clawCv.getContext('2d');
  clawDom = {
    coins:q('coins'), machine:q('machine'), bulbs:q('bulbs'), card:q('card'),
    cardIcon:q('cardicon'), cardName:q('cardname'), cardRar:q('cardrar'),
    over:q('over'), overTitle:q('overtitle'), overLoot:q('overloot'), overNum:q('overnum'),
    timer:q('timer'), tnum:q('tnum'), grip:q('grip'), paws:q('paws'), tray:q('traybox'),
    msg:q('msg'), hint:q('hint')
  };
  /* 灯泡 / 爪印 / 奖品格：一次性建好，之后只切 class 和图标 */
  for(let i=0;i<16;i++){
    const s = document.createElement('span');
    s.style.cssText = 'width:' + U(3.4) + ';height:' + U(3.4) + ';border-radius:50%;background:#c98a9e';
    clawDom.bulbs.appendChild(s);
  }
  for(let i=0;i<LUCK_MAX;i++){
    const s = document.createElement('span');
    s.style.cssText = 'font-size:' + U(9) + ';display:inline-block;opacity:.24;filter:grayscale(1)';
    s.textContent = '🐾';
    clawDom.paws.appendChild(s);
  }
  for(let i=0;i<3;i++){
    const d = document.createElement('div');
    d.style.cssText = 'width:' + U(17) + ';height:' + U(17) + ';box-sizing:border-box;border-radius:' + U(4) + ';' +
      'border:1px dashed #e5c9b8;background:#fff;display:flex;align-items:center;justify-content:center';
    clawDom.tray.appendChild(d);
  }
  clawAtlasLoad();
}
function setT(el, v){ if(el && el._v !== v){ el._v = v; el.textContent = v; } }
function hideBanner(){
  const b = document.getElementById('banner');
  if(b) b.classList.remove('on');
}

/* ---------- 奖品堆 ---------- */
function clawLayout(){
  /* 10 个奖位：5 种奖品各保底 1 个，其余按权重随机；
   * 其中 1 位按概率换永久宝石（一局最多 1 颗），另 1 位小概率换咖啡豆。 */
  const bag = CLAW_POOL.slice();
  const total = CLAW_POOL.reduce((a,b)=>a+b.w, 0);
  while(bag.length < 10){
    let r = Math.random()*total, k = 0;
    while(k < CLAW_POOL.length-1 && r > CLAW_POOL[k].w){ r -= CLAW_POOL[k].w; k++; }
    bag.push(CLAW_POOL[k]);
  }
  const gem = clawPickGem();
  if(gem) bag[bag.length-1] = gem;
  if(Math.random() < BEAN_CHANCE){
    const i = gem ? bag.length-2 : bag.length-1;
    if(i >= 0) bag[i] = CLAW_BEAN;
  }
  for(let i=bag.length-1;i>0;i--){ const j=rnd(i+1); [bag[i],bag[j]]=[bag[j],bag[i]]; }
  const rr = (a,b)=> a + Math.random()*(b-a);
  CLAW.prizes = bag.map((p,i)=>({
    def:p, id:p.id, label:p.label, rar:p.rar, col:p.col, gem:!!p.gem,
    r:p.r, weight:p.weight, slip:p.slip, im:1/(0.5+p.weight),
    /* 落点收窄 + 层距压到 24：10 个奖品堆成小山而不是散开一路滚进出口
     * （首轮实测 ±26/层距30 时开局就白掉 2 个） */
    x:CC.PILE_X + rr(-16,16), y:CC.FLOOR - 14 - i*20,
    vx:0, vy:0, ox:0, oy:0, rot:rr(-0.4,0.4), touch:false,
    held:false, gone:false, grip:0, hox:0, hoy:0
  }));
  CLAW.dolls = CLAW.prizes;      // 兼容旧探针字段名
}
function clawHead(){
  const c = CLAW.claw;
  c.hx = c.x + c.L*Math.sin(c.th);
  c.hy = CC.RAIL_Y + c.L*Math.cos(c.th);
}
function clawCalm(){
  return CLAW.prizes.every(p=> p.gone || p.held || Math.hypot(p.vx, p.vy) < 8);
}
function clawBanner(text, color, life){
  life = life || 1.5;
  CLAW.banner = { text:text, color:color || '#fff', life:life, max:life };
}
function clawBurst(x, y){
  const cols = ['#ffd54a','#ff6f9f','#ffffff','#9fe3ff'];
  for(let i=0;i<20;i++) CLAW.fx.push({ x:x, y:y,
    vx:(Math.random()*2-1)*85, vy:-30 - Math.random()*110,
    life:0.6 + Math.random()*0.6, col:cols[i%4] });
}
function clawConfetti(){
  const cols = ['#ff9fbd','#ffd36b','#8ff0a4','#8fd3ff','#b58cff'];
  for(let i=0;i<24;i++){
    const a = Math.random()*Math.PI*2, r = 40 + Math.random()*70;
    CLAW.conf.push({ x:50, y:44, dx:Math.cos(a)*r, dy:Math.sin(a)*r,
      c:cols[i%cols.length], rot:Math.random()*360, t:0, life:1.15 });
  }
}

/* ---------- 物理：圆形 + 位置修正 ---------- */
function clawCollide(a, b){
  let dx = b.x-a.x, dy = b.y-a.y, d = Math.hypot(dx,dy);
  const m = a.r + b.r;
  if(d >= m) return;
  if(d < 1e-6){ dx = 1; dy = 0; d = 1; }
  const nx = dx/d, ny = dy/d, pen = m-d, w = a.im + b.im;
  a.x -= nx*pen*a.im/w; a.y -= ny*pen*a.im/w;
  b.x += nx*pen*b.im/w; b.y += ny*pen*b.im/w;
  a.touch = b.touch = true;
}
function clawWall(p){
  if(p.x < p.r){ p.x = p.r; p.touch = true; }
  if(p.x > CC.W - p.r){ p.x = CC.W - p.r; p.touch = true; }
  /* 出口上方没有地面，奖品能直接掉进去 */
  if(p.x > CC.EXIT_W && p.y > CC.FLOOR - p.r){ p.y = CC.FLOOR - p.r; p.touch = true; }
}
function clawPhys(dt){
  const ps = CLAW.prizes.filter(p=> !p.held && !p.gone);
  for(const p of ps){
    p.ox = p.x; p.oy = p.y;
    p.vy += CC.GRAV*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.touch = false;
  }
  for(let it=0; it<CC.ITER; it++){
    for(let i=0;i<ps.length;i++){
      for(let j=i+1;j<ps.length;j++) clawCollide(ps[i], ps[j]);
      clawWall(ps[i]);
    }
  }
  for(const p of ps){
    /* 压在出口边缘会往口里倾倒 */
    if(p.touch && p.x > CC.EXIT_W && p.x < CC.EXIT_W + p.r*0.4 && p.y > CC.FLOOR - p.r - 2) p.x -= 36*dt;
    p.vx = (p.x-p.ox)/dt*CC.DAMP; p.vy = (p.y-p.oy)/dt*CC.DAMP;
    if(p.touch){
      p.vx *= CC.CONTACT_FRIC;
      if(Math.hypot(p.vx,p.vy) < CC.SLEEP_V) p.vx = p.vy = 0;
    }
    const s = Math.hypot(p.vx,p.vy);
    if(s > 600){ p.vx *= 600/s; p.vy *= 600/s; }
    p.rot += p.vx*dt/p.r;
  }
}
function clawCheckWins(){
  for(const p of CLAW.prizes){
    /* 掉进口底才算赢（柜底 H），刚过地面线还在滑道上不算 */
    if(!p.gone && !p.held && p.x < CC.EXIT_W && p.y > CC.H - p.r*0.5){ p.gone = true; clawWin(p); }
  }
}
function clawWin(p){
  const h = H();
  CLAW.got.push(p.id); CLAW.clawWins++;
  const chain = p !== CLAW.lastCarry;
  CLAW.flash = 2.2; CLAW.party = 1.6;
  clawConfetti(); clawBurst(CC.EXIT_W/2, CC.FLOOR);
  clawBanner(chain ? '连锁！' + p.label : '获得 ' + p.label + '！', chain ? '#9fe3ff' : '#ffd54a', 2);
  CLAW.get = { id:p.id, rar:p.rar, t:0 };
  CLAW.msg = (chain ? '⛓ 连锁！' : '') + (p.gem ? '💎 永久宝石到手：' : '抓到了 ') + h.itemName(p.id) + '！';
  CLAW.msgT = 2;
  [523,659,784,1047,1319].forEach((f,i)=> tone(f, 0.18, 'triangle', 0.12, 0, i*0.08));
}

/* ---------- 爪子：横移 + 摆锤 ---------- */
function clawCarriage(dt, vdes){
  const c = CLAW.claw, old = c.vx, a = (vdes === 0 ? CC.FRIC : CC.ACC)*dt;
  c.vx = Math.abs(vdes-c.vx) <= a ? vdes : c.vx + Math.sign(vdes-c.vx)*a;
  c.x += c.vx*dt;
  if(c.x < CC.MIN_X){ c.x = CC.MIN_X; c.vx = 0; }
  else if(c.x > CC.MAX_X){ c.x = CC.MAX_X; c.vx = 0; }
  return (c.vx-old)/dt;
}
function clawPend(dt, ax){
  const c = CLAW.claw, L = Math.max(c.L, 26), D = CC.PEND_D + (CLAW.phase === 'drop' ? 2.5 : 0);
  c.thv += (-CC.PEND_G/L*Math.sin(c.th) - D*c.thv - CC.PEND_K*ax/L*Math.cos(c.th))*dt;
  c.th = Math.max(-0.7, Math.min(0.7, c.th + c.thv*dt));
}
function clawSet(s){ CLAW.phase = s; CLAW.st = 0; }
function clawDrop(){
  if(!CLAW.open || CLAW.phase !== 'aim') return false;
  clawSet('drop');
  tone(600, 0.3, 'sine', 0.07, 250);
  return true;
}
/* 合爪：找爪心最近的奖品，算抓力 */
function clawEval(){
  clawHead();      // 爪心坐标按当前绳长/摆角现算，别用上一帧的缓存
  const c = CLAW.claw, cx = c.hx, cy = c.hy + 7;
  let best = null, bd = 1e9;
  for(const p of CLAW.prizes){
    if(p.gone || p.held) continue;
    const d = Math.hypot(cx-p.x, cy-p.y);
    if(d < p.r + 13 && d < bd){ best = p; bd = d; }
  }
  if(!best){
    CLAW.target = null; CLAW.hold = 0; CLAW.slip = true;
    clawBanner('抓空了…', '#ffd9e6');
    CLAW.verdict = '落空'; CLAW.verdictT = 1.2;
    return;
  }
  const off = Math.abs(c.hx - best.x);
  let grip = CC.BASE_GRIP - off*CC.K_OFF - best.weight*CC.K_W - best.slip*CC.K_SLIP
    + (Math.random()*2-1)*CC.GRIP_RAND;
  if(CLAW.lucky) grip += CC.LUCKY_BONUS;
  best.grip = grip; CLAW.lastCarry = best; CLAW.target = best;
  CLAW.hold = Math.max(0, Math.min(1, grip/100));
  if(grip < CC.GRIP_FAIL){
    best.vy = -30; CLAW.slip = true; CLAW.slipped = true;
    clawBanner('滑脱…', '#ffd9e6');
    CLAW.verdict = '滑了！'; CLAW.verdictT = 1.1;
    CLAW.msg = '爪子没夹住…' + best.label + '滑走了'; CLAW.msgT = 1.4;
    tone(520, 0.4, 'triangle', 0.1, 110);
    return;
  }
  CLAW.slip = false; CLAW.slipped = false;
  CLAW.held = best; best.held = true;
  best.hox = best.x - c.hx; best.hoy = best.y - c.hy;
  CLAW.verdict = grip >= CC.GRIP_SAFE ? '稳！' : '有点悬…'; CLAW.verdictT = 1.1;
  CLAW.msg = grip >= CC.GRIP_SAFE ? '夹得死死的！' : '夹住了…但有点悬';
  CLAW.msgT = 1.3;
  if(grip >= CC.GRIP_SAFE) [659,784,1047].forEach((f,k)=> tone(f, 0.18, 'triangle', 0.12, 0, k*0.07));
  else tone(440, 0.2, 'triangle', 0.11, 520);
}
function clawDropHeld(){
  const p = CLAW.held;
  if(!p) return;
  p.held = false; p.vx = CLAW.claw.vx*0.5; p.vy = 0;
  CLAW.held = null; CLAW.willDrop = false; CLAW.slip = true; CLAW.slipped = true;
  clawBanner('掉了！', '#ffb3c8');
  CLAW.msg = '啊…半路掉下去了'; CLAW.msgT = 1.2;
  tone(500, 0.32, 'sine', 0.09, 150);
}
function clawShake(dt){
  const p = CLAW.held, c = CLAW.claw;
  if(!p || p.grip >= CC.GRIP_SAFE) return;
  if(c.shake > 0){
    c.shake -= dt; c.thv += (Math.random()*2-1)*dt*20;
    CLAW.scr = Math.max(CLAW.scr, 0.15);
    if(c.shake <= 0 && CLAW.willDrop) clawDropHeld();
    return;
  }
  CLAW.shakeAcc += dt;
  if(CLAW.shakeAcc >= CC.SHAKE_EVERY){
    CLAW.shakeAcc = 0;
    const frac = Math.max(0, Math.min(1, (CC.GRIP_SAFE - p.grip)/(CC.GRIP_SAFE - CC.GRIP_FAIL)));
    const pr = CC.SHAKE_P*frac*(1 + Math.abs(c.th)*2.5);
    CLAW.willDrop = Math.random() < pr;
    c.shake = 0.4; CLAW.scr = 0.3;
    for(let i=0;i<4;i++) tone(300+i*40, 0.05, 'sawtooth', 0.05, 0, i*0.06);
  }
}
/* 一爪结束：结算爪印，进入下一爪或收工 */
function clawNext(){
  const won = CLAW.clawWins > 0;
  if(CLAW.lucky){ CLAW.luck = 0; CLAW.lucky = false; }
  if(!won){
    CLAW.luck = Math.min(LUCK_MAX, CLAW.luck + 1);
    clawBanner(CLAW.luck >= LUCK_MAX ? '爪印集满！下一爪发光' : '没抓到…爪印 +1', '#ffd9e6', 1.8);
    CLAW.msg = CLAW.luck >= LUCK_MAX ? '🐾 爪印集满，下一爪发光！' : '这一爪空了…爪印 +1';
    CLAW.msgT = 1.8;
  }
  CLAW.tries++; CLAW.coins = Math.max(0, CC.TRIES - CLAW.tries);
  CLAW.t = CC.AIM_TIME; CLAW.held = null;
  if(CLAW.coins <= 0 || CLAW.prizes.every(p=>p.gone)) clawEnd();
  else {
    clawSet('idle');
    if(won) { CLAW.msg = '还有 ' + CLAW.coins + ' 爪，继续！'; CLAW.msgT = 1.4; }
  }
}
/* 一爪开始（自动投币，沿用旧版「一局 30 金币 3 爪」的经济口径） */
function clawBegin(){
  if(CLAW.coins <= 0){ clawEnd(); return; }
  CLAW.t = CC.AIM_TIME; CLAW.clawWins = 0; CLAW.lastCarry = null; CLAW.held = null;
  CLAW.lucky = CLAW.luck >= LUCK_MAX;
  clawSet('aim');
  tone(988, 0.08, 'square', 0.07); tone(1319, 0.25, 'square', 0.07, 0, 0.08);
  if(CLAW.lucky){
    CLAW.msg = '🐾 幸运爪！这一爪抓力大增'; CLAW.msgT = 1.8;
    CLAW.verdict = '幸运爪！'; CLAW.verdictT = 1.2;
  } else { CLAW.msg = '按住 A/D 移爪，J 落爪'; CLAW.msgT = 1.8; }
}
function clawEnd(){
  if(CLAW.held){ CLAW.held.held = false; CLAW.held = null; }
  CLAW.keys.l = CLAW.keys.r = false;
  /* 结算卡是全屏遮罩，横幅/获得卡片/彩纸要先收掉，否则会叠在遮罩上（实拍发现） */
  CLAW.banner = null; CLAW.get = null; CLAW.conf = []; CLAW.fx = [];
  CLAW.flash = 0; CLAW.scr = 0; CLAW.party = 0; CLAW.verdict = ''; CLAW.verdictT = 0;
  clawSet('end');
  const h = H();
  setT(clawDom.overTitle, CLAW.got.length ? '收工啦～' : '这次空手而归…');
  clawDom.overLoot.innerHTML = '';
  CLAW.got.slice(0,6).forEach(id=>{
    const d = document.createElement('div');
    d.style.cssText = 'width:' + U(20) + ';height:' + U(20) + ';display:flex;align-items:center;justify-content:center';
    d.appendChild(iconHTML(id, uPx(20)));
    clawDom.overLoot.appendChild(d);
  });
  setT(clawDom.overNum, '共 ' + CLAW.got.length + ' 件奖品' + (CLAW.got.length > 6 ? '（+' + (CLAW.got.length-6) + '）' : ''));
  clawDom.over.style.display = 'flex';
  CLAW.msg = CLAW.got.length ? '按 Esc 回游戏机厅' : '按 Esc 回游戏机厅，下次一定';
  CLAW.msgT = 99;
}
/* 真正关面板 + 发奖（旧版 clawFinish 同名同职责） */
function clawFinish(){
  if(!CLAW.open) return;
  const h = H();
  let full = 0;
  for(const id of CLAW.got){ if(!h.give(id)){ h.drop(id); full++; } }
  CLAW.open = false; CLAW.keys.l = CLAW.keys.r = false;
  clawEl.style.display = 'none';
  h.advance(30);
  if(CLAW.got.length){
    const cnt = {};
    for(const id of CLAW.got) cnt[id] = (cnt[id]||0)+1;
    const names = Object.keys(cnt).map(id=> h.itemName(id) + (cnt[id]>1 ? '×'+cnt[id] : '')).join('、');
    h.notify('🧸', '抓到 <b>' + names + '</b>' + (full ? '（背包满了，放在脚边）' : '') +
      '<br><span style="font-size:.9em">共 ' + CLAW.got.length + ' 件' +
      (CLAW.got.length >= 3 ? '　收获满满！🎉' : '') + '</span>');
  } else h.toast('这次空手而归…下次一定');
}
function clawStart(){
  const h = H();
  if(h.coins() < CLAW.cost){ h.toast('金币不够啦，抓一次要 ' + CLAW.cost + ' 金币'); return false; }
  clawBuild();
  hideBanner();
  h.spend(CLAW.cost);
  if(typeof C60 !== 'undefined') C60.sfx('coin_insert', .5);   /* 第107轮：抓娃娃投币 */
  CLAW.open = true; CLAW.tries = 0; CLAW.coins = CC.TRIES; CLAW.t = CC.AIM_TIME;
  CLAW.got = []; CLAW.held = null; CLAW.target = null; CLAW.lastCarry = null; CLAW.clawWins = 0;
  CLAW.now = 0; CLAW.st = 0; CLAW.acc = 0; CLAW.ax = 0;
  CLAW.msg = ''; CLAW.msgT = 0; CLAW.verdict = ''; CLAW.verdictT = 0;
  CLAW.get = null; CLAW.party = 0; CLAW.flash = 0; CLAW.scr = 0;
  CLAW.shakeAcc = 0; CLAW.willDrop = false; CLAW.banner = null;
  CLAW.conf = []; CLAW.fx = []; CLAW.keys.l = CLAW.keys.r = false;
  CLAW.hold = 0; CLAW.slip = false; CLAW.slipped = false;
  CLAW.claw = { x:CC.W/2, vx:0, th:0, thv:0, L:CC.REST_L, open:1, shake:0, hx:0, hy:0 };
  clawLayout();
  clawHead();
  clawSet('init');
  clawDom.over.style.display = 'none';
  clawDom.card.style.display = 'none';
  const gem = CLAW.prizes.find(p=>p.gem);
  if(gem) tone(1047, 0.24, 'triangle', 0.1, 1568);
  CLAW.msg = gem ? '✨ 机台里有颗' + gem.label + '！' : '奖品哗啦啦落下来了…';
  CLAW.msgT = 2.2;
  if(!clawEl.parentNode) h.frame.appendChild(clawEl);
  clawEl.style.display = 'block';
  clawSync();
  return true;
}
/* 兼容旧接口名：老脚本用 clawGrip 表示「按停/落爪」，新版没有力度条，
 * 这里映射成落爪，避免旧取证脚本一调就抛错。 */
function clawGrip(){ return clawDrop(); }

/* ---------- 状态机 ---------- */
function clawSM(dt){
  const c = CLAW.claw;
  CLAW.st += dt;
  switch(CLAW.phase){
    case 'init':
      CLAW.ax = clawCarriage(dt, 0);
      if((CLAW.st > 1.2 && clawCalm()) || CLAW.st > 4) clawBegin();
      break;
    case 'idle':
      CLAW.ax = clawCarriage(dt, 0);
      if(CLAW.st > 0.6) clawBegin();
      break;
    case 'aim': {
      const d = (CLAW.keys.r ? 1 : 0) - (CLAW.keys.l ? 1 : 0);
      CLAW.ax = clawCarriage(dt, d*CC.MAX_V);
      if(Math.abs(c.vx) > 30){
        CLAW.moveT -= dt;
        if(CLAW.moveT <= 0){ CLAW.moveT = 0.13; tone(170, 0.05, 'triangle', 0.03); }
      }
      CLAW.t -= dt;
      if(CLAW.t <= 0){ CLAW.t = 0; clawDrop(); }
      break; }
    case 'drop': {
      CLAW.ax = clawCarriage(dt, 0);
      c.L += CC.DROP_V*dt; clawHead();
      const cx = c.hx, cy = c.hy + 7;
      let hit = false;
      for(const p of CLAW.prizes){
        if(!p.gone && Math.hypot(cx-p.x, cy-p.y) < p.r + 7){ hit = true; break; }
      }
      if(hit || cy + 7 >= CC.FLOOR){
        clawSet('close');
        tone(140, 0.18, 'square', 0.08, 70);
        if(CLAW.lucky) clawBanner('幸运爪！', '#ffd54a');
      }
      break; }
    case 'close':
      CLAW.ax = clawCarriage(dt, 0);
      c.open = Math.max(0, 1 - CLAW.st/CC.CLOSE_T);
      if(CLAW.st >= CC.CLOSE_T){ clawEval(); CLAW.shakeAcc = 0; CLAW.willDrop = false; clawSet('rise'); }
      break;
    case 'rise':
      CLAW.ax = clawCarriage(dt, 0);
      if(!CLAW.held) c.open = Math.min(1, c.open + dt*3);
      c.L -= CC.RISE_V*dt; clawShake(dt);
      if(c.L <= CC.REST_L){ c.L = CC.REST_L; clawSet(CLAW.held ? 'carry' : 'settle'); }
      break;
    case 'carry': {
      if(!CLAW.held){ clawSet('settle'); break; }
      const dx = CC.EXIT_X - c.x;
      CLAW.ax = clawCarriage(dt, Math.max(-CC.CARRY_V, Math.min(CC.CARRY_V, dx*3)));
      clawShake(dt);
      if(Math.abs(dx) < 2 && Math.abs(c.vx) < 12 && c.shake <= 0){
        const p = CLAW.held;
        p.held = false; p.vx = p.vy = 0; CLAW.held = null;
        clawSet('release');
      }
      break; }
    case 'release':
      CLAW.ax = clawCarriage(dt, 0);
      c.open = Math.min(1, c.open + dt*3);
      if(CLAW.st > 0.5) clawSet('settle');
      break;
    case 'settle':
      CLAW.ax = clawCarriage(dt, 0);
      c.open = Math.min(1, c.open + dt*3);
      if(CLAW.st > 1 && (clawCalm() || CLAW.st > 5)) clawNext();
      break;
    case 'end':
      CLAW.ax = clawCarriage(dt, 0);
      break;
  }
}
function clawUpdate(dt){
  if(!CLAW.open) return;
  dt = Math.min(0.05, Math.max(0, dt));
  CLAW.now += dt;
  CLAW.acc += dt;
  let n = 0;
  while(CLAW.acc >= CC.STEP && n++ < 8){ clawPhys(CC.STEP); CLAW.acc -= CC.STEP; }
  if(CLAW.acc > CC.STEP) CLAW.acc = 0;
  clawCheckWins();
  clawHead(); CLAW.ax = 0; clawSM(dt); clawPend(dt, CLAW.ax); clawHead();
  const p = CLAW.held, c = CLAW.claw;
  if(p){   // 被夹奖品平滑吸附到爪下
    const ty = 7 + p.r*0.4;
    p.hox *= Math.max(0, 1 - dt*9);
    p.hoy += (ty - p.hoy)*Math.min(1, dt*9);
    p.x = c.hx + p.hox; p.y = c.hy + p.hoy; p.vx = p.vy = 0;
  }
  /* 兼容旧字段：x 用百分比、speed 用当前横速 */
  CLAW.x = c.x / CC.W * 100;
  CLAW.speed = Math.abs(c.vx); CLAW.spdTarget = CC.MAX_V;
  if(CLAW.msgT > 0){ CLAW.msgT -= dt; if(CLAW.msgT <= 0) CLAW.msg = ''; }
  if(CLAW.verdictT > 0){ CLAW.verdictT -= dt; if(CLAW.verdictT <= 0) CLAW.verdict = ''; }
  if(CLAW.party > 0) CLAW.party = Math.max(0, CLAW.party - dt);
  if(CLAW.flash > 0) CLAW.flash -= dt;
  if(CLAW.scr > 0) CLAW.scr = Math.max(0, CLAW.scr - dt);
  if(CLAW.banner){ CLAW.banner.life -= dt; if(CLAW.banner.life <= 0) CLAW.banner = null; }
  if(CLAW.get){ CLAW.get.t += dt; if(CLAW.get.t > 1.6) CLAW.get = null; }
  for(let i=CLAW.conf.length-1;i>=0;i--){ const q = CLAW.conf[i]; q.t += dt; if(q.t > q.life) CLAW.conf.splice(i,1); }
  for(let i=CLAW.fx.length-1;i>=0;i--){
    const f = CLAW.fx[i]; f.vy += 250*dt; f.x += f.vx*dt; f.y += f.vy*dt; f.life -= dt;
    if(f.life <= 0) CLAW.fx.splice(i,1);
  }
  clawSync();
}

/* ---------- 柜内绘制（canvas） ---------- */
function clawDrawPrize(c, p){
  c.save();
  c.translate(p.x, p.y);
  /* 稀有度底圈：宝石/史诗有辉光 */
  c.fillStyle = p.gem ? p.col : (RAR_COL[p.rar] || '#ffe3ee');
  c.globalAlpha = p.gem ? 0.55 : 0.32;
  if(p.rar === '史诗' || p.rar === '传说'){ c.shadowColor = p.gem ? p.col : '#ffd54a'; c.shadowBlur = 8; }
  c.beginPath(); c.arc(0, 0, p.r, 0, Math.PI*2); c.fill();
  c.shadowBlur = 0; c.globalAlpha = 1;
  c.strokeStyle = 'rgba(90,51,64,.5)'; c.lineWidth = 1;
  c.beginPath(); c.arc(0, 0, p.r, 0, Math.PI*2); c.stroke();
  c.rotate(p.rot*0.5);
  const sp = clawSprite(p.id);
  if(clawSpriteReady(p.id)) c.drawImage(sp, -p.r*1.05, -p.r*1.05, p.r*2.1, p.r*2.1);
  else {   /* 图还没到：先用同色圆占位，不画 emoji */
    c.fillStyle = p.col; c.beginPath(); c.arc(0, 0, p.r*0.6, 0, Math.PI*2); c.fill();
  }
  c.restore();
}
function clawDrawClaw(c){
  const k = CLAW.claw, glow = CLAW.lucky || CLAW.luck >= LUCK_MAX;
  const sk = k.shake > 0 ? k.shake : 0, jx = sk ? (Math.random()*2-1)*sk*3 : 0;
  /* 横轨 + 小车 */
  const rg = c.createLinearGradient(0, CC.RAIL_Y-6, 0, CC.RAIL_Y-1);
  rg.addColorStop(0, '#e9e4f5'); rg.addColorStop(1, '#8f86a8');
  c.fillStyle = rg; c.fillRect(0, CC.RAIL_Y-6, CC.W, 5);
  c.fillStyle = '#ff6f9f'; c.fillRect(k.x-8, CC.RAIL_Y-6, 16, 7);
  c.save();
  c.strokeStyle = '#9a92b0'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(k.x, CC.RAIL_Y); c.lineTo(k.hx+jx, k.hy); c.stroke();
  if(glow){ c.shadowColor = '#ffd54a'; c.shadowBlur = 12; }
  c.translate(k.hx+jx, k.hy); c.rotate(-k.th);
  c.fillStyle = glow ? '#fff0b0' : '#ffd0de';
  c.strokeStyle = '#5a3340'; c.lineWidth = 1;
  c.fillRect(-8, -4, 16, 8); c.strokeRect(-8, -4, 16, 8);
  const o = CLAW.held ? Math.max(k.open, 0.45) : k.open;
  c.lineCap = 'round'; c.lineWidth = 2.4;
  c.strokeStyle = glow ? '#ffe68a' : '#e6dff0';
  for(const s of [-1,1]){
    c.beginPath(); c.moveTo(s*6, 3);
    c.quadraticCurveTo(s*(9+o*10), 10, s*(4.5+o*12), 19);
    c.stroke();
  }
  c.restore();
}
function clawDraw(){
  const c = clawG;
  if(!c) return;
  c.setTransform(clawDpr, 0, 0, clawDpr, 0, 0);
  const W = CC.W, Hh = CC.H, F = CC.FLOOR, E = CC.EXIT_W;
  /* 后墙 + 格纹 */
  let gr = c.createLinearGradient(0, 0, 0, Hh);
  gr.addColorStop(0, '#4a2a7a'); gr.addColorStop(1, '#25123f');
  c.fillStyle = gr; c.fillRect(0, 0, W, Hh);
  c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 0.5;
  c.beginPath();
  for(let x=0;x<=W;x+=16){ c.moveTo(x,0); c.lineTo(x,Hh); }
  for(let y=0;y<=Hh;y+=16){ c.moveTo(0,y); c.lineTo(W,y); }
  c.stroke();
  /* 顶灯光锥 */
  c.save(); c.globalCompositeOperation = 'lighter';
  for(const lx of [52,150,248]){
    const lg = c.createLinearGradient(0, 0, 0, F);
    lg.addColorStop(0, 'rgba(255,240,200,.28)'); lg.addColorStop(1, 'rgba(255,240,200,0)');
    c.fillStyle = lg;
    c.beginPath(); c.moveTo(lx-7,0); c.lineTo(lx+7,0); c.lineTo(lx+50,F); c.lineTo(lx-50,F); c.closePath(); c.fill();
  }
  c.restore();
  c.fillStyle = '#fff6dc';
  for(const lx of [52,150,248]){ c.beginPath(); c.ellipse(lx, 1, 8, 2.2, 0, 0, Math.PI*2); c.fill(); }
  /* 出口斜槽 */
  c.fillStyle = '#14082a'; c.fillRect(0, F, E, Hh-F);
  c.fillStyle = '#7b4aa0';
  c.beginPath(); c.moveTo(0, F+6); c.lineTo(E, Hh-3); c.lineTo(E, Hh); c.lineTo(0, Hh); c.closePath(); c.fill();
  c.fillStyle = '#ffd9e6'; c.font = 'bold 8px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('出口 ↓', E/2, F+6);
  /* 瞄准虚线 */
  if(CLAW.phase === 'aim'){
    c.save(); c.setLineDash([3,4]); c.strokeStyle = 'rgba(255,159,189,.55)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(CLAW.claw.hx, CLAW.claw.hy+15); c.lineTo(CLAW.claw.hx, F); c.stroke();
    c.restore();
  }
  for(const p of CLAW.prizes) if(!p.gone && !p.held) clawDrawPrize(c, p);
  /* 地台（出口以外） */
  c.fillStyle = '#6a3a8c'; c.fillRect(E, F, W-E, Hh-F);
  c.fillStyle = '#ff6f9f'; c.fillRect(E, F, W-E, 2);
  if(CLAW.held) clawDrawPrize(c, CLAW.held);
  clawDrawClaw(c);
  /* 粒子 */
  for(const f of CLAW.fx){
    c.globalAlpha = Math.max(0, Math.min(1, f.life));
    c.fillStyle = f.col; c.fillRect(f.x-1.5, f.y-1.5, 3, 3);
  }
  c.globalAlpha = 1;
  /* 横幅 */
  if(CLAW.banner){
    const b = CLAW.banner;
    c.save(); c.globalAlpha = Math.min(1, b.life/0.4);
    c.font = '900 ' + (CLAW.get ? 15 : 20) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 3.5; c.lineJoin = 'round';
    /* 获得卡片固定在柜内 46% 高度（≈69px），横幅让到它上方，别叠字 */
    const y = (CLAW.get ? 26 : 52) - (1 - b.life/b.max)*7;
    c.strokeStyle = '#5a3340'; c.strokeText(b.text, W/2, y);
    c.fillStyle = b.color; c.fillText(b.text, W/2, y);
    c.restore();
  }
  if(CLAW.flash > 0){
    c.fillStyle = 'rgba(255,240,200,' + (0.12*Math.min(1, CLAW.flash)).toFixed(3) + ')';
    c.fillRect(0, 0, W, Hh);
  }
  /* 玻璃斜向反光 */
  c.fillStyle = 'rgba(255,255,255,.07)';
  c.beginPath(); c.moveTo(94,0); c.lineTo(140,0); c.lineTo(56,Hh); c.lineTo(9,Hh); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.045)';
  c.beginPath(); c.moveTo(160,0); c.lineTo(178,0); c.lineTo(94,Hh); c.lineTo(75,Hh); c.closePath(); c.fill();
  const gl = c.createLinearGradient(0, 0, 0, 35);
  gl.addColorStop(0, 'rgba(255,255,255,.14)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gl; c.fillRect(0, 0, W, 35);
}

/* ---------- HUD 同步（只改文字/样式，不重建 DOM） ---------- */
function clawHintText(){
  switch(CLAW.phase){
    case 'init': return '奖品落下来了…';
    case 'idle': return '下一爪准备中…';
    case 'aim': return 'A/D 移爪 · J 落爪 · ' + Math.ceil(CLAW.t) + ' 秒后自动落';
    case 'drop': return '落爪中…';
    case 'close': return '合爪！';
    case 'rise': case 'carry':
      return CLAW.claw.shake > 0 ? '抖！抖！别掉别掉…' : (CLAW.held ? '夹住了，往出口运送…' : '空空如也…');
    case 'release': return '松爪！';
    case 'settle': return '看看掉进出口了没…';
    default: return 'Esc 回游戏机厅';
  }
}
function clawSync(){
  if(!clawDom) return;
  clawEl.style.display = CLAW.open ? 'block' : 'none';
  if(!CLAW.open) return;
  clawDraw();
  const D = clawDom, kc = CLAW.claw;
  /* 币位 */
  if(D.coins._n !== CLAW.coins){
    D.coins._n = CLAW.coins;
    D.coins.innerHTML = '';
    for(let i=0;i<CC.TRIES;i++){
      const s = document.createElement('span');
      const used = i >= CLAW.coins;
      s.style.cssText = 'display:inline-flex;width:' + U(10) + ';height:' + U(10) + ';border-radius:50%;box-sizing:border-box;' +
        'border:1px solid #5a3340;align-items:center;justify-content:center;font-size:' + U(6) + ';font-weight:800;color:#5a3340;' +
        'margin-left:2px;background:radial-gradient(circle at 35% 32%,#fff3b0,#ffc83d 62%,#e09a00);' +
        (used ? 'filter:grayscale(1);opacity:.35;transform:scale(.8)' : '');
      s.textContent = 'N';
      D.coins.appendChild(s);
    }
  }
  /* 灯泡跑马灯 */
  const fast = CLAW.party > 0, bl = D.bulbs.children;
  for(let i=0;i<bl.length;i++){
    const on = Math.sin(CLAW.now*(fast ? 22 : 5.2) + i*(fast ? 1.1 : 0.9)) > -0.1;
    if(bl[i]._on !== on){
      bl[i]._on = on;
      bl[i].style.background = on ? '#fff6c2' : '#c98a9e';
      bl[i].style.boxShadow = on ? '0 0 ' + U(4) + ' #ffe56b' : 'none';
    }
  }
  /* 倒计时条 */
  const pct = Math.max(0, Math.min(1, CLAW.t/CC.AIM_TIME))*100;
  D.timer.style.width = pct.toFixed(1) + '%';
  const low = CLAW.t < 3 && CLAW.phase === 'aim';
  if(D.timer._low !== low){ D.timer._low = low; D.timer.style.background = low ? '#e53935' : '#e87ba4'; }
  setT(D.tnum, String(Math.ceil(CLAW.t)));
  /* 抓力提示：夹住后显示稳/悬 */
  const gp = CLAW.held ? (CLAW.held.grip >= CC.GRIP_SAFE ? '稳！' : '有点悬…')
    : (CLAW.verdict || (CLAW.phase === 'aim' ? '瞄准中' : '—'));
  setT(D.grip, gp);
  D.grip.style.color = CLAW.held ? (CLAW.held.grip >= CC.GRIP_SAFE ? '#2f9e5c' : '#d8892a') : '#a58a8f';
  /* 幸运爪印 */
  const pw = D.paws.children, luckyOn = CLAW.luck >= LUCK_MAX || CLAW.lucky;
  for(let i=0;i<pw.length;i++){
    const on = i < CLAW.luck;
    const st = luckyOn ? 'opacity:1;filter:none;transform:scale(' + (1.1 + 0.12*Math.sin(CLAW.now*8)).toFixed(2) + ')'
      : on ? 'opacity:1;filter:none;transform:scale(1.15)' : 'opacity:.24;filter:grayscale(1);transform:none';
    if(pw[i]._st !== st){ pw[i]._st = st; pw[i].style.cssText = 'font-size:' + U(9) + ';display:inline-block;' + st; }
  }
  /* 奖品栏 3 格 */
  const tr = D.tray.children;
  for(let i=0;i<tr.length;i++){
    const id = CLAW.got[i];
    if(tr[i]._id !== id){
      tr[i]._id = id;
      tr[i].innerHTML = '';
      tr[i].style.border = '1px ' + (id ? 'solid #5a3340' : 'dashed #e5c9b8');
      tr[i].style.background = id ? '#fff1cf' : '#fff';
      if(id){ tr[i].setAttribute('data-tray', id); tr[i].appendChild(iconHTML(id, uPx(14))); }
      else tr[i].removeAttribute('data-tray');
    }
  }
  /* 获得卡片 */
  if(CLAW.get){
    const g = CLAW.get, k = Math.min(1, g.t/0.3);
    const sc = 0.4 + 0.6*(1 - Math.pow(1-k,3)) + (k < 1 ? Math.sin(k*Math.PI)*0.14 : 0);
    const fade = g.t > 1.3 ? Math.max(0, 1 - (g.t-1.3)/0.3) : 1;
    D.card.style.display = 'block';
    D.card.style.transform = 'translate(-50%,-50%) scale(' + sc.toFixed(3) + ')';
    D.card.style.opacity = fade.toFixed(2);
    if(D.card._id !== g.id){
      D.card._id = g.id;
      D.card.setAttribute('data-get', g.id);
      D.cardIcon.innerHTML = ''; D.cardIcon.appendChild(iconHTML(g.id, uPx(26)));
      D.cardName.textContent = H().itemName(g.id);
      D.cardRar.textContent = g.rar || '普通';
      D.cardRar.style.background = RAR_COL[g.rar] || '#8fb7ff';
    }
  } else if(D.card.style.display !== 'none'){
    D.card.style.display = 'none'; D.card._id = null; D.card.removeAttribute('data-get');
  }
  /* 提示文字 */
  setT(D.msg, CLAW.msg || ' ');
  setT(D.hint, clawHintText());
  /* 机台震动 */
  if(CLAW.scr > 0){
    const r = () => ((Math.random()*2-1)*CC.SHAKE_PX).toFixed(1);
    D.machine.style.transform = 'translate(' + r() + 'px,' + r() + 'px)';
    D.machine._s = 1;
  } else if(D.machine._s){ D.machine.style.transform = ''; D.machine._s = 0; }
}
/* down=true 按下 / false 抬起；返回 true 表示这个键被面板吃掉 */
function clawKey(code, down){
  if(!CLAW.open) return false;
  const isDown = down !== false;
  if(code === 'KeyA' || code === 'ArrowLeft'){ CLAW.keys.l = isDown; return true; }
  if(code === 'KeyD' || code === 'ArrowRight'){ CLAW.keys.r = isDown; return true; }
  if(!isDown) return true;      // 其它键的抬起也吃掉，别漏给主城
  audio();
  if(code === 'KeyJ' || code === 'KeyE' || code === 'Space' || code === 'Enter'){
    if(CLAW.phase === 'aim') clawDrop();
    else if(CLAW.phase === 'idle') clawBegin();
    return true;
  }
  if(code === 'Escape'){ clawFinish(); return true; }
  return true;                  // 其它键一律吃掉，避免背后角色乱走
}/* =====================================================================
 * 二、烤箱记忆 OVEN
 *  烤箱亮起一串「火候」序列（4 个烤位），看完后照着复现。
 *  共 3 轮，序列长度 3 / 4 / 5；第68轮：按成功炉数发随机面包（3炉→1~3个，2炉→1~2个，1炉→1个，全焦不给）。
 *  一次 20 金币（材料费），产出直接进背包。
 *  第57轮（A1658 样板）表现层升级：
 *   · 四色大按钮（1~3 朵火苗 / ♨️）+ 音阶 523/659/784/1047，按下有下沉与发光
 *   · 烤箱指示灯排 + 炉内火光 + 火候名与按钮同步亮
 *   · 配方卡逐格走光标 / 按对填火候图标；面包从生面团渐变金黄，出炉弹一下
 *   · 顶上三个面包位（当前跳动 / 烤好星星 / 烤焦变黑）+ 三颗心
 *   · H 再看一遍（每炉一次，用了这炉最多两星）；结算给总星数与称号
 *  判定主干沿用第50轮：错一次立刻 judge 并进下一炉（不重演示），产出映射不变。
 * ===================================================================== */
const OVEN = {
  open:false, phase:'show',   // show → input → judge → next
  round:0, total:3, seq:[], idx:0, showI:0, t:0,
  sel:0, wrong:0, msg:'', msgT:0, cost:20, flash:-1, flashT:0,   // 第68轮：材料费 10 → 20
  /* 第57轮 A1658 表现层 */
  sub:'',                 // 副标题（小字提示）
  hints:1, hinted:false,  // 每炉一次「H 再看一遍」
  loaves:[],              // 每炉结果 {stars, burnt}
  badI:-1, shake:0,       // 按错的格 / 烤箱晃动
  now:0, fx:[], toneI:-1
};
const OVEN_HINTS = 1;
const OVEN_SLOTS = [
  { n:'小火', c:'#ffd25a', ic:'🔥',    fq:523 },
  { n:'中火', c:'#ff9f43', ic:'🔥🔥',  fq:659 },
  { n:'大火', c:'#ff5e57', ic:'🔥🔥🔥',fq:784 },
  { n:'焖烤', c:'#b58cff', ic:'♨️',    fq:1047 }
];
const ovenEl = makePanel('#d8974e', 'rgba(255,250,240,.97)');
ovenEl.style.minWidth = U(292);
ovenEl.style.maxWidth = U(316);

function ovenFx(ch, n){
  for(let i=0;i<n;i++) OVEN.fx.push({
    ch, x:16 + Math.random()*64, y:26 + Math.random()*34,
    t:-i*0.07, life:1.05 });
}
function ovenStars(){
  let s = 0;
  for(const r of OVEN.loaves) if(r) s += r.stars;
  return s;
}
function ovenStart(){
  const h = H();
  if(h.coins() < OVEN.cost){ h.toast('材料费要 ' + OVEN.cost + ' 金币，先攒攒'); return false; }
  hideBanner();
  h.spend(OVEN.cost);
  if(typeof C60 !== 'undefined') C60.sfx('spend', .45);   /* 第107轮：烤箱材料费=消费 */
  OVEN.open = true; OVEN.round = 0; OVEN.wrong = 0; OVEN.sel = 0;
  OVEN.loaves = []; OVEN.fx = []; OVEN.shake = 0; OVEN.now = 0;
  OVEN.msg = '记住火候顺序！'; OVEN.msgT = 1.8; OVEN.sub = '按钮、指示灯、炉火会一起亮';
  if(!ovenEl.parentNode) h.frame.appendChild(ovenEl);
  ovenNext();
  return true;
}
function ovenNext(){
  OVEN.round++;
  if(OVEN.round > OVEN.total){ ovenFinish(); return; }
  const len = OVEN.round + 2;          // 3 / 4 / 5
  OVEN.seq = [];
  for(let i=0;i<len;i++){
    let v;
    /* 别连着三个一样的火候，记起来更有节奏 */
    do{ v = rnd(4); }while(i >= 2 && v === OVEN.seq[i-1] && v === OVEN.seq[i-2]);
    OVEN.seq.push(v);
  }
  OVEN.idx = 0; OVEN.showI = 0; OVEN.t = 0; OVEN.phase = 'show';
  OVEN.flash = -1; OVEN.flashT = 0; OVEN.toneI = -1;
  OVEN.hints = OVEN_HINTS; OVEN.hinted = false; OVEN.badI = -1; OVEN.shake = 0;
  OVEN.sub = '这炉要记 ' + len + ' 个火候';
  ovenSync();
}
/* H 再看一遍：每炉一次，用了这炉最多两星 */
function ovenHint(){
  if(!OVEN.open || OVEN.phase !== 'input' || OVEN.hints <= 0) return false;
  OVEN.hints--; OVEN.hinted = true;
  OVEN.phase = 'show'; OVEN.t = 0; OVEN.showI = 0; OVEN.toneI = -1;
  OVEN.flash = -1; OVEN.flashT = 0;
  OVEN.msg = '再看一遍火候'; OVEN.msgT = 1.2;
  OVEN.sub = '这炉最多两星啦';
  ovenSync();
  return true;
}
function ovenPick(i){
  if(!OVEN.open || OVEN.phase !== 'input') return;
  OVEN.sel = i;
  OVEN.flash = i; OVEN.flashT = 0.18;
  tone(OVEN_SLOTS[i].fq, 0.22);
  if(OVEN.seq[OVEN.idx] === i){
    OVEN.idx++;
    if(OVEN.idx >= OVEN.seq.length){
      OVEN.phase = 'judge'; OVEN.t = 0;
      OVEN.loaves[OVEN.round-1] = { stars: OVEN.hinted ? 2 : 3, burnt:false };
      OVEN.msg = OVEN.hinted ? '出炉啦！★★☆' : '这一炉完美！★★★';
      OVEN.sub = OVEN.hinted ? '看了提示，下炉争取一次记住' : '完美火候~';
      OVEN.msgT = 1.2;
      ovenFx('✨', 6);
      [523,659,784,1047].forEach((f,k)=> tone(f, 0.22, 'triangle', 0.14, 0, k*0.09));
    }
  } else {
    OVEN.wrong++; OVEN.badI = OVEN.idx;
    OVEN.phase = 'judge'; OVEN.t = 0;
    OVEN.loaves[OVEN.round-1] = { stars:0, burnt:true };
    OVEN.msg = '火候错了…这炉有点焦';
    OVEN.sub = '正确是「' + OVEN_SLOTS[OVEN.seq[OVEN.idx]].n + '」，下炉加油';
    OVEN.msgT = 1.2; OVEN.shake = 0.4;
    ovenFx('💨', 5);
    tone(200, 0.35, 'sawtooth', 0.09, 80);
  }
  ovenSync();
}
/* 第68轮：产出按「成功炉数」发——3 连成功随机 1~3 个、2 炉成功随机 1~2 个、
 * 1 炉成功 1 个、全失败不给。面包从 9 种现烤面包里随机挑。 */
const OVEN_BREADS = ['croissant','melonpan','baguette','buttertoast','garlicbread','azukibun','hotdogbun','cinnamonroll','bread'];
function ovenFinish(){
  const h = H();
  const okRounds = OVEN.loaves.filter(r=> r && !r.burnt).length;
  const n = okRounds === 3 ? 1 + rnd(3) : okRounds === 2 ? 1 + rnd(2) : okRounds === 1 ? 1 : 0;
  const got = [];
  let full = 0;
  for(let i=0;i<n;i++){
    const id = pick(OVEN_BREADS);
    got.push(id);
    if(!h.give(id)){ h.drop(id); full++; }
  }
  const stars = ovenStars(), max = OVEN.total * 3;
  OVEN.open = false; ovenEl.style.display = 'none';
  h.advance(45);
  const rank = okRounds >= 3 ? '完美烘焙师 🏆' : okRounds === 2 ? '手艺不错 👍' : okRounds === 1 ? '继续练习 💪' : '烤箱需要你的爱……';
  const loaves = OVEN.loaves.map((r,i)=> r ? (r.burnt ? '第' + (i+1) + '炉焦了' : '第' + (i+1) + '炉 ' + '★'.repeat(r.stars)) : '').filter(Boolean).join(' · ');
  if(n > 0){
    const cnt = {};
    for(const id of got) cnt[id] = (cnt[id]||0)+1;
    const names = Object.keys(cnt).map(id=> h.itemName(id) + (cnt[id]>1 ? '×'+cnt[id] : '')).join('、');
    h.notify('🥖', '烤好了 <b>' + names + '</b>' + (full ? '（背包满，放脚边）' : '') +
      '<br><span style="font-size:.9em">★ ' + stars + '/' + max + '　' + rank + (loaves ? '<br>' + loaves : '') + '</span>');
  } else {
    h.notify('💨', '三炉全焦了…这次没有面包' +
      '<br><span style="font-size:.9em">★ 0/' + max + '　' + rank + (loaves ? '<br>' + loaves : '') + '</span>');
  }
}
function ovenUpdate(dt){
  if(!OVEN.open) return;
  OVEN.now += dt;
  if(OVEN.msgT > 0){ OVEN.msgT -= dt; if(OVEN.msgT <= 0){ OVEN.msg = ''; OVEN.sub = ''; } }
  if(OVEN.flashT > 0){ OVEN.flashT -= dt; if(OVEN.flashT <= 0) OVEN.flash = -1; }
  if(OVEN.shake > 0) OVEN.shake = Math.max(0, OVEN.shake - dt);
  for(let i=OVEN.fx.length-1;i>=0;i--){ const f = OVEN.fx[i]; f.t += dt; if(f.t > f.life) OVEN.fx.splice(i,1); }
  OVEN.t += dt;
  if(OVEN.phase === 'show'){
    const step = 0.52 - (OVEN.round - 1) * 0.06;   // 越往后演示越快
    const i = Math.floor(OVEN.t / step);
    if(i >= OVEN.seq.length){
      OVEN.phase = 'input'; OVEN.t = 0; OVEN.flash = -1; OVEN.toneI = -1;
      OVEN.msg = '该你了，照着按'; OVEN.sub = '按 1-4 或点按钮'; OVEN.msgT = 1.4;
    } else {
      OVEN.showI = i;
      const on = (OVEN.t % step) < step * 0.62;
      OVEN.flash = on ? OVEN.seq[i] : -1;
      if(on && OVEN.toneI !== i){ OVEN.toneI = i; tone(OVEN_SLOTS[OVEN.seq[i]].fq, 0.25); }
    }
  } else if(OVEN.phase === 'judge' && OVEN.t > 1.25){
    ovenNext(); return;
  }
  ovenSync();
}
/* 面包位小图：未烤=虚线空格，烤好=星星，烤焦=变黑 */
function ovenLoafHTML(r, cur){
  const burnt = r && r.burnt;
  const bob = cur ? Math.sin(OVEN.now * 5) * 1.4 : 0;
  let st = '';
  if(r) st = burnt ? '<span style="color:#8a6a70">焦了</span>'
    : '<span style="color:#ffb400;text-shadow:0 0 2px #5a3340">' + '★'.repeat(r.stars) + '<span style="opacity:.35">' + '☆'.repeat(3 - r.stars) + '</span></span>';
  return '<div style="position:relative;width:' + U(19) + ';height:' + U(19) + ';box-sizing:border-box;' +
    'border-radius:' + U(4) + ';display:flex;align-items:center;justify-content:center;' +
    'border:1px ' + (r || cur ? 'solid #5a3340' : 'dashed #e5c9b8') + ';' +
    'background:' + (burnt ? '#e8dcd8' : r ? '#fff1cf' : '#fff') + ';' +
    'opacity:' + (r || cur ? 1 : 0.55) + ';transform:translateY(' + bob.toFixed(2) + 'px)">' +
    '<span style="font-size:' + U(11) + ';line-height:1;' + (burnt ? 'filter:brightness(.35) saturate(.4)' : '') + '">🍞</span>' +
    (st ? '<div style="position:absolute;left:50%;bottom:' + U(-8) + ';transform:translateX(-50%);' +
      'font-size:' + U(6.5) + ';white-space:nowrap;letter-spacing:-.5px">' + st + '</div>' : '') + '</div>';
}
function ovenSync(){
  ovenEl.style.display = OVEN.open ? 'block' : 'none';
  if(!OVEN.open) return;
  const lit = OVEN.flash;
  const fire = lit >= 0 ? OVEN_SLOTS[lit] : null;
  const inp = OVEN.phase === 'input';
  const burnt = OVEN.phase === 'judge' && OVEN.loaves[OVEN.round-1] && OVEN.loaves[OVEN.round-1].burnt;
  const p = OVEN.seq.length ? OVEN.idx / OVEN.seq.length : 0;

  /* ---- 顶栏：炉次 + 三个面包位 + 三颗心 ---- */
  let g = '<div style="display:flex;align-items:center;gap:6px;justify-content:space-between">' +
    '<div style="font-weight:800;white-space:nowrap">🍞 第 ' + Math.min(OVEN.round, OVEN.total) + '/' + OVEN.total + ' 炉</div>' +
    '<div style="display:flex;gap:' + U(7) + ';margin-bottom:' + U(4) + '">';
  for(let i=0;i<OVEN.total;i++){
    const r = OVEN.loaves[i];
    g += ovenLoafHTML(r, !r && i === OVEN.round - 1);
  }
  g += '</div><div style="display:flex;align-items:center;gap:1px;white-space:nowrap">' +
    '<span style="opacity:.5;font-size:' + U(7.5) + '">失手</span>';
  for(let i=0;i<OVEN.total;i++){
    const lost = i < OVEN.wrong;
    g += '<span style="font-size:' + U(9) + ';display:inline-block;' +
      (lost ? 'filter:grayscale(1);opacity:.32;transform:scale(.8)' : '') + '">❤️</span>';
  }
  g += '</div></div>';

  /* ---- 主体：左烤箱 / 右配方卡 ---- */
  const sx = OVEN.shake > 0 ? Math.sin(OVEN.shake * 62) * OVEN.shake * 8 : 0;
  const heat = burnt ? '#241418' : fire ? fire.c : '#3a2228';
  g += '<div style="display:flex;gap:' + U(7) + ';margin:' + U(7) + ' 0 ' + U(3) + ';text-align:left">';
  /* 烤箱 */
  g += '<div style="width:' + U(126) + ';box-sizing:border-box;padding:' + U(4) + ' ' + U(5) + ' ' + U(5) + ';' +
    'border-radius:' + U(7) + ';border:1.5px solid #5a3340;background:linear-gradient(180deg,#ffd7e0,#ffb6c8);' +
    'box-shadow:0 ' + U(2) + ' 0 rgba(90,51,64,.35);transform:translateX(' + sx.toFixed(2) + 'px)">';
  /* 指示灯排 + 火候名 */
  g += '<div style="display:flex;align-items:center;gap:' + U(3.5) + ';margin-bottom:' + U(3.5) + '">';
  OVEN_SLOTS.forEach((s,i)=>{
    const on = lit === i;
    g += '<span style="width:' + U(5.5) + ';height:' + U(5.5) + ';border-radius:50%;box-sizing:border-box;' +
      'border:1px solid #5a3340;background:' + (on ? s.c : '#c9b3b8') + ';' +
      (on ? 'box-shadow:0 0 ' + U(5) + ' ' + s.c : '') + '"></span>';
  });
  g += '<span style="margin-left:auto;font-weight:800;font-size:' + U(7.5) + ';opacity:.72">' +
    (burnt ? '烤焦了' : fire ? fire.n : inp ? '等你下手' : '预热中') + '</span></div>';
  /* 炉窗 */
  g += '<div style="position:relative;height:' + U(52) + ';border-radius:' + U(5) + ';overflow:hidden;' +
    'border:1.5px solid #5a3340;background:radial-gradient(ellipse at 50% 108%,' + heat + ' 0%,#2a1a1f 72%)">';
  /* 玻璃斜光 */
  g += '<div style="position:absolute;inset:0;background:linear-gradient(120deg,transparent 30%,rgba(255,255,255,.13) 38%,transparent 46%);z-index:3"></div>';
  /* 烤架 */
  g += '<div style="position:absolute;left:8%;right:8%;bottom:26%;height:2px;background:#7a5a60;border-radius:2px"></div>';
  /* 面包：生面团 → 金黄；出炉弹一下 */
  const pop = OVEN.phase === 'judge' && !burnt ? Math.max(0, Math.sin(Math.min(1, OVEN.t / 0.55) * Math.PI)) : 0;
  const bp = burnt ? 0 : p;
  g += '<div style="position:absolute;left:50%;bottom:26%;z-index:2;line-height:1;' +
    'font-size:' + U(23) + ';transform:translate(-50%,' + (-pop*7).toFixed(2) + 'px) scale(' + (0.85 + 0.2*bp + pop*0.22).toFixed(3) + ');' +
    'filter:' + (burnt ? 'brightness(.32) saturate(.4)' : 'saturate(' + (0.35 + 0.65*bp).toFixed(2) + ') brightness(' + (1.35 - 0.35*bp).toFixed(2) + ')') + '">🍞</div>';
  /* 炉火 */
  if(fire){
    const fl = 0.72 + 0.28 * Math.sin(OVEN.now * 17);
    g += '<div style="position:absolute;left:0;right:0;bottom:1px;text-align:center;z-index:1;' +
      'font-size:' + U(8) + ';letter-spacing:-2px;opacity:' + fl.toFixed(2) + '">' + fire.ic + '</div>';
  }
  /* 飘烟 / 星星 */
  for(const f of OVEN.fx){
    if(f.t < 0) continue;
    const k = f.t / f.life;
    g += '<span style="position:absolute;left:' + f.x.toFixed(1) + '%;top:' + f.y.toFixed(1) + '%;z-index:4;' +
      'font-size:' + U(9) + ';pointer-events:none;opacity:' + (k < 0.18 ? k/0.18 : 1 - (k-0.18)/0.82).toFixed(2) + ';' +
      'transform:translate(-50%,' + (-k*26).toFixed(1) + 'px) scale(' + (0.6 + k*0.8).toFixed(2) + ')">' + f.ch + '</span>';
  }
  g += '</div></div>';

  /* 配方卡 */
  g += '<div style="flex:1;box-sizing:border-box;padding:' + U(4) + ' ' + U(6) + ';border-radius:' + U(6) + ';' +
    'border:1.5px solid #5a3340;background:#fff;box-shadow:0 ' + U(2) + ' 0 rgba(90,51,64,.22);' +
    'background-image:repeating-linear-gradient(transparent 0 ' + U(11) + ',#f8ece4 ' + U(11) + ' ' + U(12) + ')">' +
    '<div style="font-weight:800;font-size:' + U(8) + '">📜 火候配方</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:' + U(4) + ';margin-top:' + U(4) + '">';
  for(let i=0;i<OVEN.seq.length;i++){
    const ok = OVEN.phase !== 'show' && i < OVEN.idx;
    const bad = OVEN.phase === 'judge' && i === OVEN.badI;
    const cur = (OVEN.phase === 'show' && i === OVEN.showI) || (inp && i === OVEN.idx);
    const c = ok ? OVEN_SLOTS[OVEN.seq[i]].c : '#fffdf9';
    g += '<span style="width:' + U(17) + ';height:' + U(17) + ';box-sizing:border-box;border-radius:' + U(4) + ';' +
      'display:flex;align-items:center;justify-content:center;font-weight:800;' +
      'font-size:' + U(8) + ';color:' + (bad ? '#ff4d6d' : cur ? '#5a3340' : '#d9bcae') + ';' +
      'border:1px ' + (ok || bad || cur ? 'solid ' + (bad ? '#ff4d6d' : '#5a3340') : 'dashed #e5c9b8') + ';' +
      'background:' + (bad ? '#ffd6dc' : cur ? '#fff4d6' : ok ? mix(c, '#ffffff', 0.62) : '#fffdf9') + ';' +
      'transform:scale(' + (cur ? 1.1 : 1) + ')">' +
      (bad ? '✖' : ok ? '<span style="font-size:' + U(7) + ';letter-spacing:-2px;margin-left:-2px">' + OVEN_SLOTS[OVEN.seq[i]].ic + '</span>' : (i+1)) + '</span>';
  }
  g += '</div></div></div>';

  /* ---- 四个火候大按钮 ---- */
  g += '<div style="display:flex;gap:' + U(5) + ';margin:' + U(4) + ' 0 ' + U(2) + '">';
  OVEN_SLOTS.forEach((s,i)=>{
    const on = lit === i;
    const sel = inp && OVEN.sel === i;
    g += '<button data-i="' + i + '" style="position:relative;flex:1;height:' + U(35) + ';box-sizing:border-box;' +
      'padding:0;border-radius:' + U(6) + ';cursor:pointer;font-family:inherit;' +
      'border:1.5px solid ' + (sel ? '#d8974e' : '#5a3340') + ';' +
      'background:' + (on ? s.c : 'linear-gradient(180deg,' + mix(s.c,'#ffffff',0.66) + ',#fff 72%)') + ';' +
      'box-shadow:0 ' + U(on ? 1 : 3) + ' 0 #5a3340' + (on ? ',0 0 ' + U(11) + ' ' + s.c : '') + ';' +
      'transform:translateY(' + (on ? 2 : 0) + 'px);' +
      'opacity:' + (!inp && !on ? 0.62 : 1) + ';display:flex;flex-direction:column;align-items:center;justify-content:center">' +
      '<span style="position:absolute;left:' + U(2.5) + ';top:' + U(2) + ';font-size:' + U(6) + ';font-weight:800;' +
      'color:#5a3340;background:#fff;border:1px solid #5a3340;border-radius:' + U(2) + ';padding:0 ' + U(2) + '">' + (i+1) + '</span>' +
      '<span style="font-size:' + U(10) + ';line-height:1;letter-spacing:-3px;margin-left:-3px;height:' + U(12) + '">' + s.ic + '</span>' +
      '<span style="font-size:' + U(8) + ';font-weight:800;color:#5a3340;margin-top:' + U(1.5) + '">' + s.n + '</span></button>';
  });
  g += '</div>';

  /* ---- 提示 + H 再看一遍 ---- */
  const canHint = inp && OVEN.hints > 0;
  g += '<div style="position:relative;min-height:' + U(22) + ';margin-top:' + U(4) + ';padding-right:' + U(66) + '">' +
    '<div style="font-weight:800;color:#b8622e;font-size:' + U(9.5) + '">' + (OVEN.msg || '&nbsp;') + '</div>' +
    '<div style="opacity:.6;font-size:' + U(7.5) + ';margin-top:1px">' + (OVEN.sub || '&nbsp;') + '</div>' +
    '<button data-hint="1" style="position:absolute;right:0;top:50%;transform:translateY(-50%);font-family:inherit;' +
    'font-size:' + U(7.5) + ';font-weight:800;color:#5a3340;background:#fff;border:1px solid #5a3340;' +
    'border-radius:' + U(9) + ';padding:' + U(2) + ' ' + U(5) + ';box-shadow:0 ' + U(1.5) + ' 0 rgba(90,51,64,.3);' +
    'cursor:' + (canHint ? 'pointer' : 'default') + ';opacity:' + (canHint ? 1 : 0.35) + '">' +
    '<b style="border:1px solid #5a3340;border-radius:2px;padding:0 2px;margin-right:3px">H</b>再看一遍（' + OVEN.hints + '）</button></div>';
  g += hint(OVEN.phase === 'show' ? '看好了…听声音也能记' :
    OVEN.phase === 'judge' ? '出炉中…' : '←→ 选烤位 · J 按下 · 1-4 直达 · H 再看一遍 · Esc 收工');
  ovenEl.innerHTML = g;
  ovenEl.querySelectorAll('[data-i]').forEach(el=>{
    el.addEventListener('click', ()=>{ audio(); ovenPick(+el.dataset.i); });
  });
  const hb = ovenEl.querySelector('[data-hint]');
  if(hb) hb.addEventListener('click', ()=>{ audio(); ovenHint(); });
}
function ovenKey(code){
  if(!OVEN.open) return false;
  audio();
  if(/^Digit[1-4]$/.test(code)){ ovenPick(+code.slice(5) - 1); return true; }
  if(code === 'ArrowLeft' || code === 'KeyA'){ OVEN.sel = (OVEN.sel + 3) % 4; ovenSync(); return true; }
  if(code === 'ArrowRight' || code === 'KeyD'){ OVEN.sel = (OVEN.sel + 1) % 4; ovenSync(); return true; }
  if(code === 'KeyH'){ ovenHint(); return true; }
  if(code === 'KeyJ' || code === 'KeyE' || code === 'Space'){ ovenPick(OVEN.sel); return true; }
  if(code === 'Escape'){ ovenFinish(); return true; }
  return true;
}

window.MG50 = {
  CLAW, OVEN, CLAW_POOL, OVEN_SLOTS, CC,
  clawStart, clawDrop, clawGrip, clawUpdate, clawFinish, clawKey, clawSync, LUCK_MAX,
  clawConfetti, RAR_COL, CLAW_BEAN, BEAN_CHANCE,   // 第74轮：咖啡豆奖位
  /* 第88轮：手动操爪新增接口（取证/调试用） */
  clawBegin, clawEnd, clawEval, clawNext, clawDraw, clawSprite,
  clawProbe(){
    const el = clawEl, hh = el.innerHTML, c = CLAW.claw || {x:0,vx:0,th:0,L:0,shake:0};
    return {
      open:CLAW.open, phase:CLAW.phase, tries:CLAW.tries, coins:CLAW.coins, luck:CLAW.luck,
      lucky:CLAW.lucky, t:+CLAW.t.toFixed(2),
      /* 手动操爪：位置/速度/摆角/绳长/键态 */
      cx:+c.x.toFixed(2), vx:+c.vx.toFixed(2), th:+c.th.toFixed(4), L:+c.L.toFixed(2),
      shake:+c.shake.toFixed(3), keyL:CLAW.keys.l, keyR:CLAW.keys.r,
      speed:+CLAW.speed.toFixed(1), spdTarget:+CLAW.spdTarget.toFixed(1),
      hold:+CLAW.hold.toFixed(3), slip:CLAW.slip, slipped:CLAW.slipped, got:CLAW.got.slice(),
      grip:CLAW.held ? +CLAW.held.grip.toFixed(2) : (CLAW.target ? +CLAW.target.grip.toFixed(2) : 0),
      held:CLAW.held ? CLAW.held.id : null, clawWins:CLAW.clawWins,
      verdict:CLAW.verdict, party:+CLAW.party.toFixed(2), scr:+CLAW.scr.toFixed(2),
      conf:CLAW.conf.length, fx:CLAW.fx.length, get:CLAW.get ? CLAW.get.id : null,
      banner:CLAW.banner ? CLAW.banner.text : null,
      dolls:CLAW.prizes.length, alive:CLAW.prizes.filter(p=>!p.gone).length,
      pile:CLAW.prizes.filter(p=>!p.gone&&!p.held).map(p=>({id:p.id,x:+p.x.toFixed(1),y:+p.y.toFixed(1)})),
      gems:CLAW.prizes.filter(d=>d.gem).map(d=>d.id),
      tray:el.querySelectorAll('[data-tray]').length,
      canvas:!!clawCv, cvw:clawCv ? clawCv.width : 0, cvh:clawCv ? clawCv.height : 0,
      bulbs:clawDom ? clawDom.bulbs.children.length : 0,
      over:clawDom ? clawDom.over.style.display : '',
      hint:clawDom ? clawDom.hint.textContent : '',
      msg:CLAW.msg,
      w:el.getBoundingClientRect().width
    };
  },
  ovenStart, ovenPick, ovenUpdate, ovenFinish, ovenKey, ovenSync, ovenHint, ovenFx,
  OVEN_HINTS, tone, audio,
  ovenProbe(){
    const el = ovenEl;
    return {
      open:OVEN.open, phase:OVEN.phase, round:OVEN.round, len:OVEN.seq.length,
      idx:OVEN.idx, wrong:OVEN.wrong, hints:OVEN.hints, hinted:OVEN.hinted,
      stars:ovenStars(), loaves:OVEN.loaves.slice(),
      lit:OVEN.flash, fx:OVEN.fx.length, shake:+OVEN.shake.toFixed(3),
      knobs:el.querySelectorAll('[data-i]').length,
      hintBtn:!!el.querySelector('[data-hint]'),
      lamps:(el.innerHTML.match(/border-radius:50%/g)||[]).length,
      slots:OVEN.seq.length, w:el.getBoundingClientRect().width
    };
  },
  get open(){ return CLAW.open || OVEN.open; },
  update(dt){ if(CLAW.open) clawUpdate(dt); else if(OVEN.open) ovenUpdate(dt); },
  key(code, down){ if(CLAW.open) return clawKey(code, down); if(OVEN.open) return down === false ? true : ovenKey(code); return false; }
};
})();