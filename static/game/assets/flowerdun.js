/* =====================================================
   第131轮：花苑遗迹 · 四色石地牢（实机版）
   —— A2133 设计稿落地：口琴三连音在四色石之间传送，
      花苞点亮熄灭的石头，正午石块压石头，花开踏板限时，
      栏外琴声开花苞，单向门 + 随身白石，花冠守像 boss。

   设计口径（照抄本体 / 科技地牢的习惯）：
   · 逻辑分辨率 480×270，整数倍放大；一格 TS=56，房间 15×9 一屏一间。
   · 角色用本体行走表 yuyi48_hd.webp（48×64 逻辑 / 2x 素材，5列4行）。
   · 口琴音走 data/harp_notes.js（内嵌 opus，file:// 双击也能响）。
   · 房间字符画在 assets/flowerdun_rooms.js。
   ===================================================== */
'use strict';

const VW = 480, VH = 270, TS = 48, RW = 15, RH = 9;   // 一格 48：一屏看到 10×5.6 格，人和砖的比例跟野外接近
const FONT = '"NekoRound","PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';
const cv = document.getElementById('cv');
let ctx = cv.getContext('2d');
let DISP = 1;

function resize(){
  /* 第190轮：全视口 16:9 连续自适应缩放 + 2x~4x 高分 backing store */
  const s = Math.max(0.5, Math.min(innerWidth / VW, innerHeight / VH));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const bs = Math.max(2, Math.min(4, Math.ceil(s * dpr)));
  DISP = bs;
  cv.width = VW * bs; cv.height = VH * bs;
  cv.style.width = Math.round(VW * s) + 'px';
  cv.style.height = Math.round(VH * s) + 'px';
  cv.style.imageRendering = (Math.abs(s - Math.round(s)) < 0.01) ? 'pixelated' : 'auto';
  ctx.setTransform(bs, 0, 0, bs, 0, 0);
  ctx.imageSmoothingEnabled = false;
}
addEventListener('resize', resize);

/* ---------------- 素材 ---------------- */
const YUI = new Image(); let yuiOK = false;
YUI.onload = ()=>{ yuiOK = true; };
YUI.src = '../assets/char/yuyi48_hd.webp';
const DIR_ROW = { down:0, right:1, up:2, left:3 };
const SPR_W = 48, SPR_H = 64, SPR_FOOT = 60, SPR_SRC = 2;

/* ---------------- 口琴音 ---------------- */
const NOTE_KEYS  = ['KeyA','KeyS','KeyD','KeyF','KeyH','KeyJ','KeyK','KeyL'];
const NOTE_LABEL = ['A','S','D','F','H','J','K','L'];
const NOTE_NAME  = ['do','re','mi','fa','so','la','si','do'];
const NOTE_COLOR = { R:1, B:2, G:3, P:5 };
const NOTE_HEX   = { red:'#e8546b', blue:'#5aa9e6', green:'#57c07a', pink:'#f08fbc' };
const NOTE_OF_COLOR = { red:1, blue:2, green:3, pink:5 };

const AUD = { ac:null, master:null, bufs:[], loop:[], ready:false, loading:false, src:[] };
async function audInit(){
  if(AUD.ready || AUD.loading) return;
  AUD.loading = true;
  try{
    const AC = window.AudioContext || window.webkitAudioContext;
    AUD.ac = new AC();
    const master = AUD.ac.createGain(); master.gain.value = 0.62;
    const peak = AUD.ac.createBiquadFilter(); peak.type = 'peaking'; peak.frequency.value = 2600; peak.gain.value = -3; peak.Q.value = 1.1;
    const lim = AUD.ac.createWaveShaper();
    const A = 1.8, n = 1024, cur = new Float32Array(n);
    for(let i = 0; i < n; i++){ const x = (i/(n-1))*2 - 1; cur[i] = A * Math.tanh(x/A); }
    lim.curve = cur;
    master.connect(peak); peak.connect(lim); lim.connect(AUD.ac.destination);
    AUD.master = master;
    if(!window.HARP_NOTES_B64){ AUD.loading = false; return; }
    for(let i = 0; i < window.HARP_NOTES_B64.length; i++){
      const b64 = window.HARP_NOTES_B64[i];
      const bin = atob(b64.split(',')[1]);
      const arr = new Uint8Array(bin.length);
      for(let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
      try{ AUD.bufs[i] = await AUD.ac.decodeAudioData(arr.buffer); }catch(e){ AUD.bufs[i] = null; }
    }
    AUD.loop = window.HARP_LOOP || [];
    AUD.ready = true;
  }catch(e){ console.warn('口琴音频不可用', e); }
  AUD.loading = false;
}
const HARP_OFFSET = [0.135, 0.130, 0.255, 0.095, 0.105, 0.145, 0.040, 0.035];
function noteOn(i){
  if(!AUD.ready || !AUD.bufs[i]) return;
  if(AUD.ac.state === 'suspended') AUD.ac.resume();
  noteOff(i);
  const src = AUD.ac.createBufferSource();
  src.buffer = AUD.bufs[i];
  const lp = AUD.bufs[i].duration;
  const L = AUD.loop[i] || [0, lp];
  if(L[1] > 0.12){ src.loop = true; src.loopStart = L[0]; src.loopEnd = L[1]; }
  const g = AUD.ac.createGain();
  const t = AUD.ac.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(1, t + 0.012);
  src.connect(g); g.connect(AUD.master);
  const off = Math.min(HARP_OFFSET[i] || 0, Math.max(0, (L[0] || lp) - 0.05));
  src.start(t, off);
  AUD.src[i] = { src, g };
}
function noteOff(i){
  const v = AUD.src[i]; if(!v) return;
  AUD.src[i] = null;
  const t = AUD.ac.currentTime;
  try{
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setValueAtTime(v.g.gain.value, t);
    v.g.gain.linearRampToValueAtTime(0, t + 0.13);
    v.src.stop(t + 0.2);
  }catch(e){}
}
function noteOffAll(){ for(let i = 0; i < 8; i++) noteOff(i); }
/* 走音：低一度叠一点，听起来就是「吹歪了」 */
function sourNote(i){
  if(!AUD.ready || !AUD.bufs[i]) return;
  noteOn(i);
  setTimeout(()=>{ noteOff(i); }, 180);
}

/* ---------------- 砖块贴图 ---------------- */
const BRICK = new Image(); let brickOK = false;
BRICK.onload = ()=>{ brickOK = true; };
BRICK.src = '../assets/city/notebrick_hd.webp';

/* ---------------- 花苑遗迹贴图（A2138 第六节 1~10 项，tools/build_fd_assets.py 切好） ---------------- */
const FD_FILES = [
  'floor0','floor1','floor2','floor3','floor4','floor5','floor6','floor7','floor8',
  'wall_cap','wall_rim','wall_body','wall_h','wall_v','w_top','w_face',
  'n_rail_h','n_rail_v','n_rail_post',
  'block','plate_off','plate_on','gate_closed','gate_open',
  'bud_closed','bud_open','vine',
  'white_small','white',
  'pedal0','pedal1','pedal2','oneway_door','pillar','rail','chest_closed','chest_open',
  'array_dark','array_up','array_right','array_down','array_left','stele',
  'statue_idle','statue_awake','statue_core',
  'gold_h','gold_v','gold_c',
  'relief','pillar_fallen','mushroom','wisteria',
  'slate','boss_front','boss_right','boss_left','boss_back',
  'pit_h','pit_v','pit_c_tl','pit_c_tr','pit_c_bl','pit_c_br'
];
const FDIM = {};
for(const n of FD_FILES){
  const im = new Image();
  im.onload = ()=>{ im.ok = true; };
  im.src = '../assets/flowerdun/' + n + '.webp';
  FDIM[n] = im;
}
/* 贴图没到齐就退回原来的代码画法，不会出现空场 */
function sp(name){ const im = FDIM[name]; return (im && im.ok) ? im : null; }
/* 第148轮：新素材（48px 小图 + 3×3 九宫格），按需加载 */
let NIMG = null;
function nImg(n){
  if(!NIMG){
    NIMG = {};
    const names = ['n_floor0','n_floor1','n_floor2','n_floor3','n_thorn','n_soil','n_plate0','n_plate1',
                   'n_wallfront0','n_wallfront1','n_fence_h','n_fence_v','n_door','n_statue','mob_tint0','mob_tint1','mob_lever0','mob_lever1','mob_hole'];
    for(let r = 0; r < 3; r++) for(let c = 0; c < 3; c++){ names.push('n_wall'+r+c); names.push('n_pit'+r+c); }
    for(let i = 0; i < 6; i++) names.push('n_fence'+i);
    for(const nm of names){
      const im = new Image();
      im.onload = function(){ im.ok = true; };
      im.src = '../assets/flowerdun/' + nm + '.webp';   /* 本页在 town/ 下，路径要回一层 */
      NIMG[nm] = im;
    }
  }
  const im = NIMG[n];
  return (im && im.ok) ? im : null;
}
/* 供烘焙脚本用：等所有新素材 ready 再开烘（否则会退回旧画法） */
function nPreload(){
  nImg('n_floor0');
  return NIMG ? Object.keys(NIMG).every(function(k){ return NIMG[k].ok; }) : false;
}
/* 九宫格自动拼：按四邻是否同类选 角/边/中间 */
function nineAt(prefix, tx, ty, same){
  const N = same(tx, ty - 1), S = same(tx, ty + 1), W = same(tx - 1, ty), E = same(tx + 1, ty);
  const row = (N && S) ? 1 : (N ? 2 : 0);
  const col = (W && E) ? 1 : (W ? 2 : 0);
  return nImg(prefix + row + col);
}
/* 画一张图：左上角 + 目标尺寸；这些素材是缩过的彩绘，开平滑更好看 */
function blit(im, dx, dy, w, h, alpha){
  if(!im) return;
  if(w == null) w = im.width;
  if(h == null) h = im.height;
  ctx.imageSmoothingEnabled = true;
  if(alpha != null) ctx.globalAlpha = alpha;
  ctx.drawImage(im, dx, dy, w, h);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
}
/* 以「底边中心」为锚点画 */
function blitFoot(name, cx, by, w, h, alpha){
  const im = sp(name); if(!im) return false;
  if(w == null) w = im.width;
  if(h == null) h = im.height;
  blit(im, Math.round(cx - w/2), Math.round(by - h), w, h, alpha);
  return true;
}

/* ---------------- 状态 ---------------- */
const G = {
  idx: 0, room: null, t: 0, fade: 0, fadeCb: null,
  enterT: 0, banner: 0, hintT: 0, toast: null, toastT: 0,
  gotWhite: false, cleared: false, dead: 0, ending: false,
  fadeCbMode: null, tele: null,
  /* 第133轮 · 深层 */
  level: 1, deepCleared: false, deepEntered: false,
  justTele: 0, stompAt: null, seedCount: 0, stairT: 0, ending2: false
};
const P = { x: 0, y: 0, dir:'down', walk:0, moving:false, hp:100, maxhp:100, inv:0, swing:0, swingCd:0 };
const HARP = { open:false, seq:[], lastT:0, flash:0, vis:[], head:[], t:0 };
const CAM = { x:0, y:0, snap:true };

const SAVE_KEY = 'neko_flower131_v1';
function save(){
  try{
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      gotWhite: G.gotWhite, cleared: G.cleared,
      deepCleared: G.deepCleared, seedCount: G.seedCount
    }));
  }catch(e){}
}
function load(){
  try{
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if(d){
      G.gotWhite = !!d.gotWhite; G.cleared = !!d.cleared;
      G.deepCleared = !!d.deepCleared;
      if(typeof d.seedCount === 'number') G.seedCount = d.seedCount;
    }
  }catch(e){}
}
load();

/* ---------------- 房间解析 ---------------- */
function ROOMS(){
  if(G.level === 2 && window.FD_DEEP_ROOMS) return window.FD_DEEP_ROOMS;
  return window.FD_ROOMS;
}

function buildRoom(idx){
  const def = ROOMS()[idx];
  const r = { idx, def, grid:[], stones:[], buds:[], blocks:[], plates:[], gates:[],
    oneway:[], chest:null, boss:null, white:null, timer:0,
    timerMax: def.timer || (def.boss2 ? 8 : 6.5),
    start:null, exits:{}, plateHit:false, gateFx:0,
    /* 第133轮 · 深层 */
    soil:[], pPlates:[], levers:[], seeds:[], tint:null, hole:null,
    stain:{} };
  for(let y = 0; y < RH; y++){
    const row = [];
    for(let x = 0; x < RW; x++){
      let ch = def.map[y][x];
      if(ch === 'S'){ r.start = { x:x + 0.5, y:y + 0.5 }; ch = '.'; }
      else if(ch === 'D'){ r.exits.next = { x:x + 0.5, y:y + 0.5 }; ch = '.'; }
      else if(ch === 'R' || ch === 'B' || ch === 'G' || ch === 'P'){
        r.stones.push({ x, y, note: NOTE_COLOR[ch], lit:true, hidden:false });
        ch = '.';
      } else if('rbgp'.includes(ch)){
        const note = { r:1, b:2, g:3, p:5 }[ch];
        r.stones.push({ x, y, note, lit:false, hidden:false });
        ch = '.';
      } else if(ch === '*'){
        const spec = (def.buds || []).find(b => b.x === x && b.y === y);
        r.buds.push({ x, y, target: spec ? spec.target : 'r', on:false, fx:0 });
        ch = '.';
      } else if(ch === 'O'){ r.blocks.push({ x, y, px:x, py:y }); ch = '.'; }
      else if(ch === '_'){ r.plates.push({ x, y, down:false }); ch = '.'; }
      else if(ch === '='){ r.gates.push({ x, y }); ch = '.'; }
      else if(ch === 'T'){ r.timerPedal = { x, y }; ch = '.'; }
      else if(ch === '>'){ r.oneway.push({ x, y }); ch = '.'; }
      else if(ch === 'C'){ r.chest = { x, y, open:false }; ch = '.'; }
      else if(ch === 'X'){ r.boss = makeBoss(x, y, !!def.boss2); ch = '.'; }
      else if(ch === ','){ r.soil.push({ x, y, grown:false }); ch = '.'; }
      else if(ch === 'o'){ r.pPlates.push({ x, y, down:false }); ch = '.'; }
      else if(ch === '%'){ r.tint = { x, y, cd:0 }; ch = '.'; }
      else if(ch === 'L'){ r.levers.push({ x, y, on:false }); ch = '.'; }
      else if(ch === 'H'){ r.hole = { x, y }; ch = '.'; }
      else if(ch === 'm' || ch === 'Q'){ ch = '.'; }
      /* 打过一次就一直是碎像（只留一块碎石头，站上去给个提示） */

      row.push(ch);
    }
    r.grid.push(row);
  }
  /* 石块底下压着的石头：石块挪开才看得见（画在石块下面，靠绘制顺序压住） */
  for(const k in (def.under || {})){
    const [x, y] = k.split(',').map(Number);
    const ch = def.under[k];
    r.stones.push({ x, y, note: NOTE_COLOR[ch], lit:true, hidden:false, under:true });
  }
  if(r.boss && G.cleared && (G.level === 1 || G.deepCleared)){ r.boss.dead = true; r.boss.hp = 0; }
  r.pitRects = pitRects(r.grid);
  r.links = budLinks(r);
  if(!r.start) r.start = { x: 7.5, y: 7.5 };
  /* 出生点：从 S 往房里让开一格半，免得一进门就被「回上一间」吸走 */
  r.spawn = { x: r.start.x, y: r.start.y };
  /* 出生点离出口至少 1.4 格，免得一进门就被「回上一间」吸走（深层有些 S 不在最边上） */
  if(r.start.x < 1.6) r.spawn.x = Math.min(RW - 2, r.start.x + 1.6);
  else if(r.start.x > RW - 1.6) r.spawn.x = Math.max(1, r.start.x - 1.6);
  else if(r.start.y < 1.6) r.spawn.y = Math.min(RH - 2, r.start.y + 1.6);
  else if(r.start.y > RH - 1.6) r.spawn.y = Math.max(1, r.start.y - 1.6);
  return r;
}

/* 深渊连通块的外接矩形（房间都很规整，矩形够用） */
function pitRects(grid){
  const seen = [], out = [];
  for(let y = 0; y < RH; y++) seen.push(new Array(RW).fill(false));
  for(let y = 0; y < RH; y++){
    for(let x = 0; x < RW; x++){
      if(grid[y][x] !== '~' || seen[y][x]) continue;
      let x0 = x, x1 = x, y0 = y, y1 = y;
      const st = [[x, y]]; seen[y][x] = true;
      while(st.length){
        const c = st.pop(), cx = c[0], cy = c[1];
        if(cx < x0) x0 = cx; if(cx > x1) x1 = cx;
        if(cy < y0) y0 = cy; if(cy > y1) y1 = cy;
        const nb = [[1,0],[-1,0],[0,1],[0,-1]];
        for(const d of nb){
          const nx = cx + d[0], ny = cy + d[1];
          if(nx < 0 || ny < 0 || nx >= RW || ny >= RH) continue;
          if(grid[ny][nx] === '~' && !seen[ny][nx]){ seen[ny][nx] = true; st.push([nx, ny]); }
        }
      }
      out.push({ x0, y0, x1, y1 });
    }
  }
  return out;
}

/* 花苞 → 目标石头 的地面金纹（A2138 第 9 项，先横后竖的 L 形） */
function budLinks(r){
  const out = [];
  for(const b of r.buds){
    const color = { r:1, b:2, g:3, p:5 }[b.target];
    const t = r.stones.find(s => s.note === color);
    if(!t) continue;
    const cells = [];
    let x = b.x, y = b.y;
    while(x !== t.x){ x += t.x > x ? 1 : -1; cells.push({ x, y, t:'h' }); }
    while(y !== t.y){ y += t.y > y ? 1 : -1; cells.push({ x, y, t:'v' }); }
    const ki = cells.findIndex(c => c.t === 'v');
    if(ki > 0 && cells.some(c => c.t === 'h')) cells[ki].t = 'c';
    if(!cells.length) continue;
    /* 撞墙就不画；跨深渊的照画（光从雾气上过去，反而好看） */
    if(cells.every(c => c.x >= 0 && c.y >= 0 && c.x < RW && c.y < RH
        && r.grid[c.y][c.x] !== '#')) out.push(cells);
  }
  return out;
}

function makeBoss(x, y, hard){
  const hp = hard ? 12 : 6;
  return { x:x + 0.5, y:y + 0.5, hp, maxhp:hp, phase:1, aim:Math.PI/2,
    slam:2.6, slamFx:0, ring:null, shake:0, stun:0, charge:null, chargeCd:3.2,
    hitFx:0, dead:false, face:'down', tele:0,
    /* 深层「荆棘女王」 */
    queen: !!hard, ballCd: 3.4, singCd: 8, singFx: 0 };
}

/* ---------------- 碰撞 ---------------- */
const room = () => G.room;
function gateOpen(){
  const r = G.room; if(!r) return true;
  if(!r.gates.length) return true;
  if(r.levers && r.levers.some(function(l){ return l.on; })) return true;
  if(r.pPlates && r.pPlates.length) return r.pPlates.every(function(p){ return p.down; });
  if(r.def.timer) return r.timer > 0;
  if(r.plates.length) return r.plates.every(p => p.down);
  return true;
}
function cellAt(px, py){ return { x: Math.floor(px / TS), y: Math.floor(py / TS) }; }
function inRoom(tx, ty){ return tx >= 0 && ty >= 0 && tx < RW && ty < RH; }
function tile(tx, ty){
  if(!inRoom(tx, ty)) return '#';
  return G.room.grid[ty][tx];
}
function gateAt(tx, ty){
  return G.room.gates.some(g => g.x === tx && g.y === ty);
}
function blockAt(tx, ty){
  return G.room.blocks.find(b => b.x === tx && b.y === ty) || null;
}
function stoneAt(tx, ty){
  return G.room.stones.find(s => s.x === tx && s.y === ty && !s.hidden) || null;
}
function plateAt(tx, ty){
  return G.room.plates.find(p => p.x === tx && p.y === ty) || null;
}
function onewayAt(tx, ty){
  return G.room.oneway.some(o => o.x === tx && o.y === ty);
}
function solidTile(tx, ty){
  const ch = tile(tx, ty);
  if(ch === '#' || ch === '~' || ch === '|') return true;
  if(gateAt(tx, ty) && !gateOpen()) return true;
  return false;
}
/* 角色脚下一小块（脚底圆）——用四角采样，方便贴墙滑 */
function bodyFree(px, py, allowBlock){
  const pts = [[px-9, py-10], [px+9, py-10], [px-9, py-2], [px+9, py-2], [px, py-14]];
  for(const [sx, sy] of pts){
    const c = cellAt(sx, sy);
    if(solidTile(c.x, c.y)) return false;
    if(!allowBlock && blockAt(c.x, c.y)) return false;
  }
  /* boss 是实心的 */
  const b = G.room && G.room.boss;
  if(b && !b.dead && Math.abs(px - b.x * TS) < 34 && py > b.y * TS - 60 && py < b.y * TS + 30) return false;
  return true;
}

/* ---------------- 玩家 ---------------- */
function placePlayer(spawn){
  P.x = (spawn.x) * TS; P.y = (spawn.y) * TS;
  P.moving = false; P.walk = 0; P.inv = 0.6;
  CAM.snap = true;
}
function hurtPlayer(dmg, fromX, fromY){
  if(P.inv > 0 || G.dead) return;
  P.hp -= dmg * 20; P.inv = 1.1;
  if(window.NekoUI){ NekoUI.setHp(P.hp); NekoUI.hurt(); NekoUI.lowHp(P.hp <= 25); }
  const ax = P.x - (fromX ?? P.x), ay = P.y - (fromY ?? P.y);
  const d = Math.hypot(ax, ay) || 1;
  P.kx = ax / d * 210; P.ky = ay / d * 210; P.kT = 0.22;
  toast(P.hp > 0 ? '被拍到了……' : '眼前一黑');
  if(P.hp <= 0){ G.dead = 0.001; }
}

function tryStep(dx, dy){
  /* 分轴走：先 x 再 y，撞墙时能顺着墙滑 */
  const steps = [[dx, 0], [0, dy]];
  for(const [sx, sy] of steps){
    if(!sx && !sy) continue;
    const nx = P.x + sx, ny = P.y + sy;
    /* 单向门：只能往右 */
    const c = cellAt(nx + (sx > 0 ? 11 : sx < 0 ? -11 : 0), ny - 3);
    if(inRoom(c.x, c.y) && onewayAt(c.x, c.y) && sx <= 0) continue;
    if(bodyFree(nx, ny, false)){ P.x = nx; P.y = ny; continue; }
    /* 挡住的是石块就试着推（按「当前脚位 + 朝向」找那一格，别用目标点算，
     * 否则贴到墙边时算出来的是自己脚下这一格） */
    let bx, by;
    if(sx !== 0){ bx = Math.floor((P.x + Math.sign(sx) * 18) / TS); by = Math.floor((P.y - 6) / TS); }
    else { bx = Math.floor(P.x / TS); by = Math.floor((P.y + (sy > 0 ? 10 : -18)) / TS); }
    if(pushBlock(bx, by, sx ? Math.sign(sx) : 0, sy ? Math.sign(sy) : 0)) continue;
  }
}
function pushBlock(bx, by, sx, sy){
  const b = blockAt(bx, by);
  if(!b || (!sx && !sy) || b.locked) return false;
  const tx = bx + sx, ty = by + sy;
  if(solidTile(tx, ty)) return false;
  if(blockAt(tx, ty)) return false;
  if(G.room.chest && G.room.chest.x === tx && G.room.chest.y === ty) return false;
  b.x = tx; b.y = ty;
  /* 落到莲花踏板上就「卡」住（不然一不小心会推过头，谜题就废了） */
  if(plateAt(tx, ty)){
    b.locked = true;
    hudTone(300, .18, 'triangle', .08, 180);
    toast('石块卡进了莲花踏板 —— 藤门开了');
  } else {
    hudTone(120, .1, 'square', .05);
  }
  return true;
}

/* ---------------- 口琴 ---------------- */
function harpOpen(){
  if(HARP.open) return;
  audInit();
  HARP.open = true; HARP.seq = []; HARP.lastT = 0;
  P.moving = false;
  document.getElementById('keybar').style.visibility = 'hidden';
}
function harpClose(){
  HARP.open = false;
  noteOffAll();
  const kb = document.getElementById('keybar'); if(kb) kb.style.visibility = '';
}
function notePress(i){
  if(!HARP.open) return;
  noteOn(i);
  HARP.vis[i] = 0.35;
  HARP.head.push({ n: i + 1, t: 0, color: null });
  if(HARP.head.length > 10) HARP.head.shift();
  noteRecord(i + 1);
  /* 花苞听得见琴声：栏杆拦得住人，拦不住声音 */
  for(const b of G.room.buds){
    if(b.on) continue;
    const d = Math.hypot(b.x + 0.5 - P.x / TS, b.y + 0.5 - P.y / TS);
    if(d <= 3.4) bloomBud(b);
  }
}
function noteRecord(n){
  const t = performance.now() / 1000;
  if(t - HARP.lastT > 3.2) HARP.seq = [];
  HARP.lastT = t;
  HARP.seq.push(n);
  if(HARP.seq.length > 24) HARP.seq.shift();
  const L = HARP.seq.length;
  if(L >= 3 && HARP.seq[L-1] === n && HARP.seq[L-2] === n && HARP.seq[L-3] === n){
    HARP.seq = [];
    if(n === 4){ whiteStone(); return; }
    jumpStone(n);
  }
}
function standingStone(){
  const c = cellAt(P.x, P.y - 6);
  return stoneAt(c.x, c.y);
}
function mobW(){ return makeMobW(); }
function jumpStone(note){
  if(window.NekoMobs && !NekoMobs.canBlow(mobW())){
    sourNote(note - 1); toast('雾里吹不出声——先躲开孢子雾'); HARP.flash = .3; return;
  }
  const from = standingStone();
  if(!from){
    HARP.flash = .3;
    sourNote(note - 1);
    toast('要站在石头上吹才管用（脚下没有石头）');
    return;
  }
  let cand = G.room.stones.filter(s => s.note === note && !s.hidden && s !== from);
  if(!cand.length){ sourNote(note - 1); toast('这间房里没有另一块这种颜色的石头'); return; }
  /* 同色多块：只在房 7 / boss 房开启，挑离玩家最远的那块 */
  if(G.room.def.farthestSameColor && cand.length > 1){
    cand = cand.slice().sort((a, b) => Math.hypot(b.x + .5 - P.x / TS, b.y + .5 - P.y / TS)
                                    - Math.hypot(a.x + .5 - P.x / TS, a.y + .5 - P.y / TS));
  }
  const target = cand[0];
  if(!target){
    sourNote(note - 1); toast('这间房里没有这种颜色的石头');
    return;
  }
  if(target === from){
    sourNote(note - 1); toast('你已经站在这块石头上了');
    return;
  }
  if(!target.lit){
    sourNote(note - 1); toast('那块石头是熄的——它不认识你的琴声');
    return;
  }
  if(blockAt(target.x, target.y)){
    sourNote(note - 1); toast('那块石头上压着东西，传不过去');
    return;
  }
  /* 目标石头上站着小怪：能踩的照传（落地踩扁），踩不动的走音 */
  let stompNow = false;
  if(window.NekoMobs && window.NekoMobs.list.length){
    const rt = NekoMobs.checkTarget(mobW(), { x: target.x + .5, y: target.y + .5, color: STONE_COL[target.note], lit: target.lit });
    if(rt === 'blocked'){ sourNote(note - 1); toast('那块石头上蹲着硬东西，踩不下去'); return; }
    stompNow = (rt === 'stomp');
  }
  /* 传送 */
  G.tele = { t: 0, dur: .42, from:{ x:P.x, y:P.y }, to:{ x:(target.x + .5) * TS, y:(target.y + .85) * TS } };
  HARP.flash = .55;
  noteOffAll();
  hudTone(520, .18, 'sine', .1, 320);
  setTimeout(()=>hudTone(780, .16, 'sine', .09, 180), 90);
  if(stompNow) G.stompAt = { x: target.x, y: target.y, t: .5 };
  G.justTele = .5;
  toast('传到' + ['','红石','蓝石','绿石','','粉石'][note]);
  harpClose();
}
function whiteStone(){
  const r = G.room;
  const from = standingStone();
  if(!G.gotWhite){
    sourNote(3); toast('还没有白石——它在遗迹深处的宝箱里'); return;
  }
  if(from && r.white){
    G.tele = { t:0, dur:.42, from:{x:P.x,y:P.y}, to:{x:(r.white.x+.5)*TS, y:(r.white.y+.85)*TS} };
    toast('顺着白石回去'); harpClose(); return;
  }
  const c = cellAt(P.x, P.y - 6);
  if(r.white){
    r.white.x = c.x; r.white.y = c.y;
    toast('白石挪到脚下了');
  } else {
    r.white = { x:c.x, y:c.y };
    toast('放下了一块白石 —— 444 能回到这里');
  }
  if(r._mobWhite){ r._mobWhite.placed = true; r._mobWhite.x = c.x + .5; r._mobWhite.y = c.y + .5; }
  else mobWhite();
  HARP.flash = .4;
  harpClose();
}

/* ---------------- 花苞 / 宝箱 ---------------- */
function bloomBud(b){
  if(b.on) return;
  b.on = true; b.fx = .8;
  const color = { r:'red', b:'blue', g:'green', p:'pink', R:'red', B:'blue', G:'green', P:'pink' }[b.target];
  let n = 0;
  const all = G.level === 2;                 /* 二代花苞：声音传得很远，点亮整间 */
  for(const s of G.room.stones){
    const nc = ['','red','blue','green','','pink'][s.note];
    if((all || nc === color) && !s.lit){ s.lit = true; n++; }
  }
  hudTone(660, .25, 'triangle', .1, 260);
  toast(n ? '花苞绽开 —— ' + ({red:'红',blue:'蓝',green:'绿',pink:'粉'})[color] + '石亮起来了' : '花苞绽开了，好像没什么反应');
}
function chestOpen(){
  const r = G.room;
  if(!r.chest || r.chest.open) return;
  r.chest.open = true;
  if(!G.gotWhite){ G.gotWhite = true; save(); }
  hudTone(880, .3, 'sine', .12, 240);
  toast('拿到了『随身白石』—— 吹 4 4 4 在脚下放一块，再吹一次就回到它身边');
}

/* ---------------- 攻击 ---------------- */
function swing(){
  if(P.swingCd > 0 || HARP.open) return;
  P.swing = .22; P.swingCd = .34;
  hudTone(300, .08, 'sawtooth', .06, 420);
  const r = G.room;
  /* 花苞：近身可以拍开 */
  for(const b of r.buds){
    if(b.on) continue;
    const d = Math.hypot((b.x + .5) * TS - P.x, (b.y + .9) * TS - P.y);
    if(d < 52) bloomBud(b);
  }
  /* 宝箱 */
  if(r.chest && !r.chest.open){
    const d = Math.hypot((r.chest.x + .5) * TS - P.x, (r.chest.y + .9) * TS - P.y);
    if(d < 48) chestOpen();
  }
  /* 深层：砍怪（雾菇、藤蔓、花蜂、偷石精） */
  if(window.NekoMobs && NekoMobs.list.length){
    const gx = P.x / TS - .5 + (P.dir === 'left' ? -.55 : P.dir === 'right' ? .55 : 0);
    const gy = P.y / TS - .5 + (P.dir === 'up' ? -.55 : P.dir === 'down' ? .55 : 0);
    if(NekoMobs.hit(mobW(), gx, gy, 1, .85)) { hudTone(420, .08, 'square', .06); }
  }
  /* 深层：调色花 / 拉杆 / 松土 */
  if(G.level === 2) deepInteract();
  /* boss */
  if(r.boss && !r.boss.dead) hitBoss();
}
function hitBoss(){
  const b = G.room.boss;
  const d = Math.hypot(P.x - b.x * TS, P.y - b.y * TS);
  if(d > 88) return;
  /* 用连续朝向角算「是不是在背后」：守像转身要时间，这就是输出的窗口 */
  const ang = Math.atan2(P.y - b.y * TS, P.x - b.x * TS);
  let diff = Math.abs(((ang - b.aim + Math.PI*3) % (Math.PI*2)) - Math.PI);
  const behind = diff > 1.7 || b.stun > 0;
  if(!behind){
    toast('正面是石壳——打不动。绕到它背后');
    hudTone(140, .16, 'square', .07);
    return;
  }
  b.hp--; b.hitFx = .5; b.shake = .3;
  hudTone(760, .18, 'square', .1, -260);
  toast('花核裂开了！（' + Math.max(0, b.hp) + '/' + b.maxhp + '）');
  if(b.hp <= 0){
    b.dead = true;
    if(b.queen){ G.deepCleared = true; G.ending2 = true; }
    else G.ending = true;
    save();
  }
  else if(b.queen){
    if(b.hp <= 8 && b.phase === 1){
      b.phase = 2; b.chargeCd = 2.2;
      toast('荆棘女王站起来了——她开始冲撞，角石的颜色也会跟着唱变');
    } else if(b.hp <= 4 && b.phase === 2){
      b.phase = 3;
      G.room.deepThorn = true;
      toast('地面全被荆棘盖住了——只能在四块石头之间跳');
    }
  }
  else if(b.hp <= 3 && b.phase === 1){ b.phase = 2; b.chargeCd = 2.2; for(const s of G.room.stones) s.lit = false; toast('守像站起来了——四块石头全被藤蔓盖住'); }
}

/* ---------------- 更新 ---------------- */
const keys = {}, pressed = {};
const DIRKEY = { KeyW:[0,-1], ArrowUp:[0,-1], KeyS:[0,1], ArrowDown:[0,1], KeyA:[-1,0], ArrowLeft:[-1,0], KeyD:[1,0], ArrowRight:[1,0] };

addEventListener('keydown', e => {
  if(e.repeat) return;
  if(e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  keys[e.code] = true; pressed[e.code] = true;
  initAudio();
  if(e.code === 'KeyG'){
    if(HARP.open) harpClose(); else harpOpen();
    return;
  }
  if(HARP.open){
    const i = NOTE_KEYS.indexOf(e.code);
    if(i >= 0){ e.preventDefault(); notePress(i); return; }
    if(e.code === 'Escape'){ harpClose(); return; }
  }
  if(G.ending){
    /* 通关幕：J / 空格 / 回车 回城 */
    if(G.ending && !G.deepCleared && (e.code === 'KeyJ' || e.code === 'Space' || e.code === 'Enter')){
      G.ending = false; G.stairT = 0; enterDeep(); return;
    }
    if(e.code === 'KeyJ' || e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape'){ backToTown(); }
    return;
  }
  if(e.code === 'KeyJ'){
    if(!HARP.open){
      if(G.stairT > 0 && G.level === 1 && G.cleared && !G.deepCleared){ enterDeep(); return; }
      swing();
    }
  }
  if(e.code === 'KeyR'){ resetRoom(); }
  if(e.code === 'Escape'){ backToTown(); }
});
addEventListener('keyup', e => {
  keys[e.code] = false;
  const i = NOTE_KEYS.indexOf(e.code);
  if(i >= 0) noteOff(i);
});
addEventListener('blur', () => { for(const k in keys) delete keys[k]; });

let AC = null;
function initAudio(){ if(!AC){ try{ AC = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} } }
function hudTone(freq, dur, type, vol, slide){
  if(!AC) return;
  const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
  if(slide) o.frequency.linearRampToValueAtTime(Math.max(60, freq + slide), t + dur);
  g.gain.setValueAtTime(vol || .07, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + .02);
}

function toast(msg, ms){
  G.toast = msg; G.toastT = 3.2;
  if(window.NekoUI) NekoUI.toast('✦', msg, ms || 2400);
}

function teleportFx(dt){
  if(!G.tele) return;
  const T = G.tele; T.t += dt;
  const k = Math.min(1, T.t / T.dur);
  P.x = T.from.x + (T.to.x - T.from.x) * k;
  P.y = T.from.y + (T.to.y - T.from.y) * k;
  P.moving = false;
  if(k >= 1){ P.x = T.to.x; P.y = T.to.y; G.tele = null; }
}

function updateRoomLogic(dt){
  const r = G.room;
  /* 踏板 */
  for(const p of r.plates){
    const onBlock = !!blockAt(p.x, p.y);
    const c = cellAt(P.x, P.y - 6);
    const onPlayer = c.x === p.x && c.y === p.y;
    const on = onBlock || onPlayer;
    if(on !== p.down){
      p.down = on;
      hudTone(on ? 420 : 300, .14, 'triangle', .07, on ? 180 : -120);
      if(!r.def.timer && r.plates.every(q => q.down)) toast('莲花踏板沉下去——藤门开了');
    }
  }
  /* 花开踏板（限时） */
  if(r.def.timer){
    const c = cellAt(P.x, P.y - 6);
    const onPedal = !!(r.timerPedal && c.x === r.timerPedal.x && c.y === r.timerPedal.y);
    /* 踩一下才重开：站在上面不会每 6.5 秒自动续（要下去再踩一次） */
    if(onPedal && !r.pedalOn && r.timer <= 0.05){
      r.timer = r.timerMax;
      hudTone(520, .2, 'sine', .09, 200);
      toast('花开五秒 —— 藤门开了');
    }
    r.pedalOn = onPedal;
    if(r.timer > 0){
      r.timer -= dt;
      if(r.timer <= 0){ r.timer = 0; toast('花瓣落尽，藤门合上了'); }
    }
  }
  /* 石块平滑 */
  for(const b of r.blocks){
    b.px += (b.x - b.px) * Math.min(1, dt * 14);
    b.py += (b.y - b.py) * Math.min(1, dt * 14);
  }
  /* 花苞特效 */
  for(const b of r.buds){ if(b.fx > 0) b.fx = Math.max(0, b.fx - dt); }
  /* 出/入口 */
  if(G.enterT > 0){ G.enterT -= dt; return; }
  if(r.exits.next){
    const d = Math.hypot(P.x - r.exits.next.x * TS, P.y - r.exits.next.y * TS);
    if(d < 26){ goRoom(G.idx + 1); return; }
  }
  if(r.start){
    const d = Math.hypot(P.x - r.start.x * TS, P.y - r.start.y * TS);
    if(d < 24){ goBack(); return; }
  }
}

function updateBoss(dt){
  const b = G.room.boss;
  if(!b || b.dead) return;
  b.hitFx = Math.max(0, b.hitFx - dt*2);
  b.shake = Math.max(0, b.shake - dt*3);
  const bx = b.x * TS, by = b.y * TS;
  const dx = P.x - bx, dy = P.y - by;
  const ang = Math.atan2(dy, dx);
  /* 面向玩家（转身要时间，这就是绕后的窗口） */
  let diff = ((ang - b.aim + Math.PI*3) % (Math.PI*2)) - Math.PI;
  b.aim += diff * Math.min(1, dt * 1.5);
  b.face = Math.abs(Math.cos(b.aim)) > Math.abs(Math.sin(b.aim))
    ? (Math.cos(b.aim) > 0 ? 'right' : 'left')
    : (Math.sin(b.aim) > 0 ? 'down' : 'up');

  /* 荆棘女王：定期往一块亮石头上扔荆棘球（落地长出藤蔓怪） */
  if(b.queen){
    b.singFx = Math.max(0, b.singFx - dt);
    if(b.phase >= 1 && b.hp > 0){
      b.ballCd -= dt;
      if(b.ballCd <= 0){
        b.ballCd = b.phase >= 2 ? 4.2 : 3.4;
        throwThornBall(b);
      }
    }
    /* 荆棘球落地：那块石头上长出一只藤蔓怪 */
    if(b.ballFx){
      b.ballFx.t -= dt;
      if(b.ballFx.t <= 0){
        const tx = b.ballFx.tx, ty = b.ballFx.ty;
        b.ballFx = null;
        const m = NekoMobs.spawn('vine', tx + .5, ty + .5);
        if(m){
          m.state = 'sit';
          const st = mobStones().find(function(o){ return o.x === tx + .5 && o.y === ty + .5; });
          if(st){ m.seat = st; st.occupant = m; }
        }
        hudTone(180, .25, 'triangle', .1, -80);
      }
    }
    if(b.phase >= 2){
      b.singCd -= dt;
      if(b.singCd <= 0){
        b.singCd = 8; b.singFx = 1.2;
        singColors();
        toast('女王唱了一句——四块角石的颜色换了');
      }
    }
  }
  if(b.phase === 1){
    b.slam -= dt;
    if(b.slam <= 0){
      b.slam = 3.0;
      b.ring = { r: 26, a: 1, x: bx, y: by };
      b.shake = .45;
      hudTone(90, .35, 'sawtooth', .12, -40);
    }
    if(b.ring){
      b.ring.r += dt * 240; b.ring.a -= dt * 0.7;
      const d = Math.hypot(P.x - b.ring.x, P.y - b.ring.y);
      if(Math.abs(d - b.ring.r) < 16) hurtPlayer(1, b.ring.x, b.ring.y);
      if(b.ring.a <= 0) b.ring = null;
    }
  } else {
    if(b.stun > 0){
      b.stun -= dt;
      if(b.stun <= 0){ b.chargeCd = 1.8; }
    } else if(b.charge){
      const c = b.charge; c.t += dt;
      const sp = 520;
      b.x += c.dx * sp / TS * dt;
      b.y += c.dy * sp / TS * dt;
      b.shake = .3;
      /* 撞墙 */
      const nx = Math.floor(b.x * TS + c.dx * 34), ny = Math.floor(b.y * TS + c.dy * 34);
      if(solidTile(nx, ny) || b.x < .6 || b.y < .6 || b.x > RW - .6 || b.y > RH - .6){
        b.charge = null; b.stun = 3.2; b.shake = .8;
        hudTone(70, .5, 'sawtooth', .14, -30);
        toast('它一头撞在石壁上——趁现在！');
      }
      if(Math.hypot(P.x - b.x*TS, P.y - b.y*TS) < 44) hurtPlayer(1, b.x*TS, b.y*TS);
      if(c.t > 2.6) b.charge = null;
    } else {
      b.chargeCd -= dt;
      if(b.chargeCd <= 0){
        b.chargeCd = 3.2;
        b.charge = { dx: Math.cos(b.aim), dy: Math.sin(b.aim), t: 0 };
        b.tele = .45;
        hudTone(200, .3, 'square', .1, 120);
        toast('守像冲过来了！');
      }
    }
  }
}

function update(dt){
  G.t += dt;
  HARP.t += dt;
  HARP.flash = Math.max(0, HARP.flash - dt*1.6);
  for(let i = 0; i < HARP.vis.length; i++) HARP.vis[i] = Math.max(0, (HARP.vis[i]||0) - dt*2.2);
  if(HARP.head.length){
    for(const h of HARP.head) h.t += dt;
    HARP.head = HARP.head.filter(h => h.t < 2);
  }
  if(G.toastT > 0){ G.toastT -= dt; if(G.toastT <= 0) G.toast = null; }
  if(G.banner > 0) G.banner -= dt;
  if(G.hintT > 0) G.hintT -= dt;

  if(P.inv > 0) P.inv -= dt;
  if(P.swingCd > 0) P.swingCd -= dt;
  if(P.swing > 0) P.swing -= dt;

  if(G.dead > 0){
    G.dead += dt;
    if(G.dead > 1.2){
      G.dead = 0; P.hp = P.maxhp; P.inv = 1.4; placePlayer(G.room.spawn); G.enterT = .7;
      if(window.NekoUI){ NekoUI.setHp(P.hp); NekoUI.lowHp(false); }
      toast('在入口醒过来');
    }
    return;
  }

  teleportFx(dt);
  if(!G.ending && !G.ending2 && G.dead <= 0) deepUpdate(dt);

  /* 击退 */
  if(P.kT > 0){
    P.kT -= dt;
    P.x += P.kx * dt; P.y += P.ky * dt;
    if(bodyFree(P.x, P.y, false)) {} else { P.x -= P.kx*dt; P.y -= P.ky*dt; }
  }

  if(!HARP.open && !G.tele && !G.ending){
    let ax = 0, ay = 0;
    for(const k in DIRKEY){
      if(keys[k]){ ax += DIRKEY[k][0]; ay += DIRKEY[k][1]; }
    }
    const len = Math.hypot(ax, ay);
    P.moving = len > 0;
    if(len > 0){
      const sp = 128 * dt / Math.max(1, len);
      const ox = P.x, oy = P.y;
      tryStep(ax * sp, ay * sp);
      if(Math.abs(ax) > Math.abs(ay)) P.dir = ax > 0 ? 'right' : 'left';
      else if(ay !== 0) P.dir = ay > 0 ? 'down' : 'up';
      const moved = Math.hypot(P.x - ox, P.y - oy);
      P.walk += moved / 40;
    }
  } else {
    P.moving = false;
  }

  updateRoomLogic(dt);
  updateBoss(dt);

  if(!G.tele){
    /* 相机 */
    const vw = VW, vh = VH;
    const W = RW * TS, H = RH * TS;
    let tx = P.x - vw/2, ty = P.y - vh*0.6;
    tx = W <= vw ? (W - vw)/2 : Math.max(0, Math.min(W - vw, tx));
    ty = H <= vh ? (H - vh)/2 : Math.max(0, Math.min(H - vh, ty));
    if(CAM.snap){ CAM.x = tx; CAM.y = ty; CAM.snap = false; }
    else { CAM.x += (tx - CAM.x) * Math.min(1, dt*8); CAM.y += (ty - CAM.y) * Math.min(1, dt*8); }
  }

  /* 画面转场 */
  if(G.fadeCbMode === 'out'){
    G.fade = Math.min(1, G.fade + dt * 4);
    if(G.fade >= 1 && G.fadeCb){ const f = G.fadeCb; G.fadeCb = null; f(); G.fadeCbMode = 'in'; }
  } else if(G.fadeCbMode === 'in'){
    G.fade = Math.max(0, G.fade - dt * 4);
    if(G.fade <= 0) G.fadeCbMode = null;
  }
}

/* ---------------- 场景切换 ---------------- */
function goRoom(idx, spawn){
  if(G.fadeCbMode === 'out') return;
  G.fadeCbMode = 'out';
  G.fadeCb = () => {
    if(idx >= ROOMS().length || idx < 0){ backToTown(); return; }
    G.idx = idx;
    G.room = buildRoom(idx);
    G.enterT = 0.8;
    G.banner = 2.6;
    G.hintT = 7;
    spawnMobs();
    roomIntro();
    const st = spawn || G.room.spawn;
    placePlayer(st || { x:7.5, y:7.5 });
    noteOffAll();
    harpClose();
    G.fadeCbMode = 'in';
  };
}
function goBack(){
  if(G.idx === 0){ backToTown(); return; }
  goRoom(G.idx - 1, null);
}
function resetRoom(){
  goRoom(G.idx, null);
  toast('重新来过');
}
let leaving = false;
function backToTown(){
  if(leaving) return;
  leaving = true;
  location.href = 'city_town.html?back=1';
}

/* ---------------- 绘制 ---------------- */
function hash2(x, y){
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
function rr(c, x, y, w, h, r){
  r = Math.max(0, Math.min(r, w/2, h/2));
  c.beginPath();
  c.moveTo(x+r, y); c.arcTo(x+w, y, x+w, y+h, r); c.arcTo(x+w, y+h, x, y+h, r);
  c.arcTo(x, y+h, x, y, r); c.arcTo(x, y, x+w, y, r); c.closePath();
}
function glowDot(x, y, r, rgb, a){
  if(a <= .003) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(.25, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a*.8})`);
  g.addColorStop(.6, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a*.22})`);
  g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  ctx.fillStyle = g; ctx.fillRect(x-r, y-r, r*2, r*2);
}

const PAL = {
  floorA:'#8f9b78', floorB:'#83906e', grout:'#6e7a5e',
  wallTop:'#b3bd97', wallFace:'#7c8568', wallDark:'#5f6851',
  gold:'#d9b96a', moss:'#6f8a4e'
};

/* 地砖权重：前几个朴素、后面的带花纹，按 A2157 给的 [10,4,4,3,3,2,1,1,1] */
const FLOOR_W = [10, 4, 4, 3, 3, 2, 1, 1, 1];
const FLOOR_SUM = FLOOR_W.reduce(function(a, b){ return a + b; }, 0);
function floorPick(tx, ty){
  let t = Math.floor(hash2(tx, ty) * 7919) % FLOOR_SUM;
  for(let i = 0; i < FLOOR_W.length; i++){ if(t < FLOOR_W[i]) return i; t -= FLOOR_W[i]; }
  return 0;
}

/* bake 用的画布没有 DISP 变换，画之前清零 */
function resizeBake(c){ c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; }

function drawFloor(tx, ty){
  const x = tx * TS, y = ty * TS;
  /* 第148轮：新地板 4 变体（亮度已归一），每格按 hash 选一张 */
  const nf = nImg('n_floor' + (Math.floor(hash2(tx * 7 + 3, ty * 11 + 5) * 4) % 4));
  if(nf){ ctx.drawImage(nf, x, y, TS, TS); return; }
  /* 苔藓石板地：9 张变体按权重铺，朴素款多、花纹款少（A2157 第一节） */
  const fp = sp('floor' + floorPick(tx, ty));
  if(fp){ blit(fp, x, y, TS, TS); return; }
  /* 2×2 块石板：每块自己的色差，像被苔藓啃过的遗迹地砖 */
  for(let i = 0; i < 2; i++){
    for(let j = 0; j < 2; j++){
      const h = hash2(tx * 3 + i, ty * 5 + j);
      const L = 42 + h * 10;
      ctx.fillStyle = 'hsl(' + (86 + h * 12) + ',' + (11 + h * 7) + '%,' + L + '%)';
      ctx.fillRect(x + i * TS/2, y + j * TS/2, TS/2, TS/2);
      /* 石面高光 */
      ctx.fillStyle = 'rgba(255,255,235,.05)';
      ctx.fillRect(x + i * TS/2 + 1, y + j * TS/2 + 1, TS/2 - 2, 3);
    }
  }
  /* 石缝 */
  ctx.strokeStyle = 'rgba(62,70,54,.55)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + .5, y); ctx.lineTo(x + .5, y + TS);
  ctx.moveTo(x + TS/2 + .5, y); ctx.lineTo(x + TS/2 + .5, y + TS);
  ctx.moveTo(x, y + .5); ctx.lineTo(x + TS, y + .5);
  ctx.moveTo(x, y + TS/2 + .5); ctx.lineTo(x + TS, y + TS/2 + .5);
  ctx.stroke();
  /* 缝里的苔和碎花 */
  const h = hash2(tx + 11, ty + 3);
  if(h > .62){
    ctx.fillStyle = 'rgba(126,158,82,.55)';
    for(let i = 0; i < 3; i++){
      const px = x + 6 + ((h * 97 * (i + 1)) % (TS - 14));
      const py = y + 8 + ((h * 53 * (i + 2)) % (TS - 16));
      ctx.fillRect(px, py, 3, 2);
    }
  }
  if(h > .95){
    ctx.fillStyle = 'rgba(240,180,206,.6)';
    ctx.beginPath(); ctx.arc(x + 14 + h * 20, y + 16 + h * 16, 2, 0, 7); ctx.fill();
  }
  /* 金色花纹砖（稀有一点，做点缀） */
  if(h > .88){
    ctx.strokeStyle = 'rgba(214,180,104,.30)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x + TS/2, y + TS/2, 13, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + TS/2, y + TS/2, 7, 0, 7); ctx.stroke();
  }
}

function drawPitBody(tx, ty){
  const x = tx * TS, y = ty * TS;
  {
    const np9 = nineAt('n_pit', tx, ty, function(a, b){ return tile(a, b) === '~'; });
    if(np9){ ctx.drawImage(np9, x, y, TS + 1, TS + 1); return; }
  }
  ctx.fillStyle = '#1a1526';
  ctx.fillRect(x, y, TS, TS);
  /* 每格只加一点点自己的明暗差，别形成横条 */
  ctx.fillStyle = 'rgba(' + (h0 => h0 > .5 ? '255,240,255,0.03' : '0,0,0,0.06')(hash2(tx + 1, ty + 2)) + ')';
  ctx.fillRect(x, y, TS, TS);
  const h = hash2(tx + 3, ty + 7);
  for(let i = 0; i < 3; i++){
    const px = x + 10 + ((h * 71 * (i+1)) % (TS - 20));
    const py = y + 14 + ((h * 43 * (i+3)) % (TS - 26));
    ctx.fillStyle = ['rgba(240,143,188,.30)','rgba(201,168,240,.24)','rgba(255,220,160,.18)'][i];
    ctx.beginPath(); ctx.ellipse(px, py, 3, 1.6, h + i, 0, 7); ctx.fill();
  }
  /* 深渊里透上来的微光 */
  if(h > .6) glowDot(x + TS/2, y + TS/2, 30, [180, 150, 230], .07);

  drawPitRims(tx, ty);
}

/* 崖沿：哪条边挨着地砖，就在那一侧压一条石头边（A2138 第 2 项） */
function drawPitRims(tx, ty){
  const x = tx * TS, y = ty * TS;
  if(!sp('pit_h')) return;
  const lf = tile(tx - 1, ty) !== '~', rt = tile(tx + 1, ty) !== '~';
  const up = tile(tx, ty - 1) !== '~', dn = tile(tx, ty + 1) !== '~';
  if(up) blit(sp('pit_h'), x, y, TS, 12, .95);
  if(dn){ ctx.save(); ctx.translate(x, y + TS); ctx.scale(1, -1); blit(sp('pit_h'), 0, 0, TS, 12, .95); ctx.restore(); }
  if(lf) blit(sp('pit_v'), x, y, 12, TS, .95);
  if(rt){ ctx.save(); ctx.translate(x + TS, y); ctx.scale(-1, 1); blit(sp('pit_v'), 0, 0, 12, TS, .95); ctx.restore(); }
  /* 拐角补一块，边条不会在角上断开 */
  if(lf && up) blit(sp('pit_c_tl'), x, y, 13, 13, .95);
  if(rt && up) blit(sp('pit_c_tr'), x + TS - 13, y, 13, 13, .95);
  if(lf && dn) blit(sp('pit_c_bl'), x, y + TS - 13, 13, 13, .95);
  if(rt && dn) blit(sp('pit_c_br'), x + TS - 13, y + TS - 13, 13, 13, .95);
  if(up){
    const sg = ctx.createLinearGradient(0, y + 10, 0, y + 28);
    sg.addColorStop(0, 'rgba(8,6,14,.55)');
    sg.addColorStop(1, 'rgba(8,6,14,0)');
    ctx.fillStyle = sg; ctx.fillRect(x, y + 10, TS, 18);
  }
}

/* 花苞 → 目标石头 的地面金纹：平时隐隐亮，花苞刚点亮时更亮 */
function drawGoldLinks(){
  const r = G.room; if(!r || !r.links || !r.links.length) return;
  /* 花苞到石头之间流着一条淡金色的光（不用贴图，免得把墙段当地砖） */
  for(const cells of r.links){
    for(const c of cells){
      const x = c.x * TS, y = c.y * TS;
      const bob = .5 + .5 * Math.sin(G.t * 2 - (c.x + c.y) * .5);
      const overPit = tile(c.x, c.y) === '~';
      const a = (.30 + .16 * bob) * (overPit ? .5 : 1);
      const g = ctx.createLinearGradient(x, y, c.t === 'v' ? x : x + TS, c.t === 'v' ? y + TS : y);
      g.addColorStop(0, 'rgba(255,226,150,0)');
      g.addColorStop(.5, 'rgba(255,236,180,' + a + ')');
      g.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = g;
      if(c.t === 'v') ctx.fillRect(x + TS/2 - 2, y, 4, TS);
      else if(c.t === 'h') ctx.fillRect(x, y + TS/2 - 2, TS, 4);
      else { ctx.beginPath(); ctx.arc(x + TS/2, y + TS/2, 5, 0, 7); ctx.fill(); }
    }
  }
}

/* 贴墙碎景：垂下来的紫藤、墙根发光蘑菇、地砖上的断柱 */
function drawFloorDecor(){
  const r = G.room; if(!r) return;
  for(let y = 0; y < RH; y++){
    for(let x = 0; x < RW; x++){
      const ch = r.grid[y][x];
      const h = hash2(x * 13 + 7, y * 29 + 3);
      if(ch === '#'){
        if(tile(x, y + 1) !== '#' && h > .84)
          blitFoot('wisteria', x * TS + TS/2, y * TS + TS + 16, 48, 38, .95);
        else if(tile(x, y + 1) === '#' && h > .90)
          blit(sp('relief'), x * TS + 5, y * TS + 12, 39, 40, .55);
      } else if(ch !== '~' && h > .93){
        const nearWall = tile(x, y - 1) === '#' || tile(x - 1, y) === '#' || tile(x + 1, y) === '#';
        if(nearWall) blitFoot('mushroom', x * TS + TS/2, y * TS + TS - 8, 42, 39, .95);
        else blit(sp('pillar_fallen'), x * TS, y * TS + TS - 27, 48, 27, .75);
      }
    }
  }
  /* 守像倒下后，中间升起「归途之歌」石板（A2138 第 10 项） */
  if(r.boss && r.boss.dead && G.cleared){
    const cx = (r.boss.x - 1.8) * TS, cy = (r.boss.y + 1.2) * TS;
    glowDot(cx, cy - 8, 54, [255, 236, 200], .18 + .05*Math.sin(G.t * 2));
    blitFoot('slate', cx, cy + 24, 64, 63);
  }
}

/* 守像倒下：全身开满花，静止成一座花雕像 */
function drawBossDead(b){
  const x = b.x * TS, y = b.y * TS;
  ctx.fillStyle = 'rgba(20,18,24,.30)';
  ctx.beginPath(); ctx.ellipse(x, y + 22, 34, 10, 0, 0, 7); ctx.fill();
  glowDot(x, y - 20, 56, [255, 210, 230], .16 + .05*Math.sin(G.t * 1.6));
  if(!blitFoot('statue_core', x, y + 24, 76, 96)) blitFoot('boss_front', x, y + 24, 76, 96);
}

function drawWall(tx, ty){
  const x = tx * TS, y = ty * TS;
  const wTop = sp('w_top'), wFace = sp('w_face');
  if(wTop && wFace){
    /* 第169轮：真正按四邻自动拼朝向的 2.5D 遗迹石墙（越界视作墙体延续，避免房间外缘错画悬崖边） */
    const isW = function(a, b){
      if(a < 0 || b < 0 || a >= RW || b >= RH) return true;
      return tile(a, b) === '#';
    };
    const N = isW(tx, ty - 1), S = isW(tx, ty + 1), W = isW(tx - 1, ty), E = isW(tx + 1, ty);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if(!S){
      /* 南侧暴露（下方是地板/深渊）：顶部 16px 墙顶 + 下方 32px 2.5D 垂苔立面 */
      ctx.drawImage(wTop, 0, 0, wTop.width, Math.round(wTop.height * 0.34), x, y, TS, 16);
      ctx.drawImage(wFace, 0, 0, wFace.width, wFace.height, x, y + 16, TS, TS - 16);
    } else {
      /* 纯墙顶面（南墙 / 东西墙体 / 内墙上部） */
      ctx.drawImage(wTop, x, y, TS, TS);
    }
    /* 深层冷暗紫青苔压色，与浅层暖砂石拉开区分 */
    if(G.level === 2){
      ctx.fillStyle = 'rgba(22, 18, 42, .42)';
      ctx.fillRect(x, y, TS, TS);
    } else {
      ctx.fillStyle = 'rgba(24, 16, 12, .12)';
      ctx.fillRect(x, y, TS, TS);
    }
    /* 按暴露方向补精确亮沿、描边与地面投影 */
    if(!N){
      /* 北侧暴露（南墙上沿）：暖色石沿高光 + 深色分隔线 */
      ctx.fillStyle = G.level === 2 ? 'rgba(155, 168, 198, .28)' : 'rgba(245, 224, 185, .36)';
      ctx.fillRect(x, y + 1, TS, 3);
      ctx.fillStyle = 'rgba(14, 10, 20, .75)';
      ctx.fillRect(x, y, TS, 1);
    }
    if(!S){
      /* 南侧暴露（北墙底边）：墙根暗线 + 向地面投下 10px 阴影 */
      ctx.fillStyle = 'rgba(10, 8, 16, .68)';
      ctx.fillRect(x, y + TS - 1, TS, 1.5);
      const sg = ctx.createLinearGradient(0, y + TS, 0, y + TS + 11);
      sg.addColorStop(0, G.level === 2 ? 'rgba(8, 6, 18, .44)' : 'rgba(14, 10, 18, .32)');
      sg.addColorStop(1, 'rgba(10, 8, 16, 0)');
      ctx.fillStyle = sg; ctx.fillRect(x, y + TS, TS, 11);
    }
    if(!W){
      /* 西侧暴露（东墙内沿）：左边缘高光切边 + 左侧轻阴影 */
      ctx.fillStyle = G.level === 2 ? 'rgba(140, 152, 182, .22)' : 'rgba(235, 212, 175, .28)';
      ctx.fillRect(x + 1, y, 2.5, TS);
      ctx.fillStyle = 'rgba(14, 10, 20, .72)';
      ctx.fillRect(x, y, 1, TS);
      const lg = ctx.createLinearGradient(x - 7, 0, x, 0);
      lg.addColorStop(0, 'rgba(10, 8, 16, 0)');
      lg.addColorStop(1, 'rgba(10, 8, 16, .24)');
      ctx.fillStyle = lg; ctx.fillRect(x - 7, y, 7, TS);
    }
    if(!E){
      /* 东侧暴露（西墙内沿）：右边缘收口暗边 + 向右侧地面投阴影 */
      ctx.fillStyle = G.level === 2 ? 'rgba(140, 152, 182, .18)' : 'rgba(235, 212, 175, .22)';
      ctx.fillRect(x + TS - 3.5, y, 2.5, TS);
      ctx.fillStyle = 'rgba(14, 10, 20, .75)';
      ctx.fillRect(x + TS - 1, y, 1, TS);
      const rg = ctx.createLinearGradient(x + TS, 0, x + TS + 9, 0);
      rg.addColorStop(0, 'rgba(10, 8, 16, .30)');
      rg.addColorStop(1, 'rgba(10, 8, 16, 0)');
      ctx.fillStyle = rg; ctx.fillRect(x + TS, y, 9, TS);
    }
    ctx.restore();
    return;
  }
  const rim = sp('wall_rim');
  if(rim){
    /* 墙身：地砖压暗打底 + 1.webp 的墙块（第140轮：横墙/竖墙分开贴） */
    const fp = sp('floor0');
    if(fp){
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, TS, TS); ctx.clip();
      ctx.translate(x, y); ctx.scale(.62, .62);
      ctx.drawImage(fp, 0, 0, TS, TS);
      ctx.restore();
    } else { ctx.fillStyle = '#7d745f'; ctx.fillRect(x, y, TS, TS); }
    ctx.fillStyle = 'rgba(20,16,26,.34)';
    ctx.fillRect(x, y, TS, TS);
    ctx.strokeStyle = 'rgba(40,32,42,.20)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + .5, y); ctx.lineTo(x + .5, y + TS);
    ctx.moveTo(x, y + .5); ctx.lineTo(x + TS, y + .5);
    ctx.stroke();
    /* 第168轮：恢复大石块墙（wall_h/wall_v + wall_rim），去掉小碎砖 n_wall；深层压暗偏冷紫绿 */
    const nsWall = tile(tx, ty - 1) === '#' || tile(tx, ty + 1) === '#';
    const piece = sp(nsWall ? 'wall_v' : 'wall_h');
    if(piece){
      blit(piece, x, y, TS, TS, .96);
      ctx.fillStyle = G.level === 2 ? 'rgba(18,14,34,.48)' : 'rgba(10,8,16,.28)';
      ctx.fillRect(x, y, TS, TS);
      /* 顶面亮一条（光从上方来） */
      ctx.fillStyle = G.level === 2 ? 'rgba(176,196,220,.14)' : 'rgba(255,238,206,.18)';
      ctx.fillRect(x, y, TS, 3);
    }
    /* 亮石沿只画在「下面是地板的墙」上；竖墙柱的末端不画（否则像飘着一条金带子） */
    if(tile(tx, ty + 1) !== '#' && tile(tx, ty - 1) !== '#'){
      blit(rim, x, y + TS - 20, TS, 20);
      if(G.level === 2){
        ctx.fillStyle = 'rgba(28,22,48,.34)';
        ctx.fillRect(x, y + TS - 20, TS, 20);
      }
      const sg = ctx.createLinearGradient(0, y + TS, 0, y + TS + 10);
      sg.addColorStop(0, G.level === 2 ? 'rgba(8,6,18,.40)' : 'rgba(12,10,18,.28)');
      sg.addColorStop(1, 'rgba(12,10,18,0)');
      ctx.fillStyle = sg; ctx.fillRect(x, y + TS, TS, 10);
    }
    return;
  }
  const rise = 26;
  /* 落地投影 */
  ctx.fillStyle = 'rgba(26,30,22,.30)';
  ctx.fillRect(x + 2, y + TS - 8, TS - 4, 10);
  /* 立面 */
  const g = ctx.createLinearGradient(0, y - rise, 0, y + TS);
  g.addColorStop(0, '#8d9578'); g.addColorStop(.35, '#7b8467'); g.addColorStop(1, '#5f6851');
  ctx.fillStyle = g;
  ctx.fillRect(x, y - rise, TS, TS + rise);
  /* 石块：两行错缝 */
  for(let row = 0; row < 2; row++){
    const ry = y - rise + 6 + row * (TS/2);
    const off = row % 2 ? 14 : 0;
    for(let k = 0; k < 3; k++){
      const bx = x + off + k * 26 - 13;
      const h = hash2(tx * 7 + k, ty * 11 + row);
      ctx.fillStyle = 'hsl(' + (84 + h * 10) + ',' + (10 + h * 5) + '%,' + (48 + h * 8) + '%)';
      ctx.fillRect(Math.max(x + 1, bx), ry, Math.min(24, x + TS - 1 - Math.max(x + 1, bx)), TS/2 - 3);
    }
  }
  /* 顶面（亮）+ 苔边 */
  ctx.fillStyle = '#a9b48c';
  ctx.fillRect(x, y - rise, TS, 6);
  ctx.fillStyle = 'rgba(126,158,82,.75)';
  ctx.fillRect(x, y - rise + 4, TS, 3);
  /* 缝线 */
  ctx.strokeStyle = 'rgba(58,66,48,.45)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + .5, y - rise + .5, TS - 1, TS + rise - 1);
  /* 垂藤 */
  const h = hash2(tx + 5, ty + 9);
  if(h > .5){
    ctx.strokeStyle = 'rgba(96,132,72,.7)'; ctx.lineWidth = 2;
    const px = x + 10 + h * 32;
    ctx.beginPath(); ctx.moveTo(px, y - rise + 6);
    ctx.quadraticCurveTo(px + 6, y - rise + 20, px - 4, y - rise + 28 + h * 10);
    ctx.stroke();
    ctx.fillStyle = 'rgba(140,176,96,.8)';
    ctx.beginPath(); ctx.ellipse(px - 4, y - rise + 30 + h * 10, 3.4, 2, .4, 0, 7); ctx.fill();
  }
  /* 偶尔一道金线 */
  if(h > .85){
    ctx.strokeStyle = 'rgba(214,180,104,.35)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 8, y + 10); ctx.lineTo(x + TS - 8, y + 10); ctx.stroke();
  }
}

function drawRail(tx, ty){
  const x = tx * TS, y = ty * TS;
  /* 第153轮：优先用新素材 n_fence*（横/竖两套），没有才退回旧画法 */
  {
    const below = tile(tx, ty + 1) === '|', above = tile(tx, ty - 1) === '|';
    const lft = tile(tx - 1, ty) === '|', rgt = tile(tx + 1, ty) === '|';
    const vert = below || above;
    const f = nImg(vert ? 'n_fence_v' : 'n_fence_h');
    if(f){
      ctx.fillStyle = 'rgba(18,14,22,.28)';
      ctx.fillRect(x + (vert ? TS/2 - 12 : 0), y + (vert ? 0 : TS/2 - 10), vert ? 24 : TS, vert ? TS : 20);
      if(vert) ctx.drawImage(f, x + TS/2 - 20, y, 40, TS + 1);
      else ctx.drawImage(f, x, y + TS/2 - 20, TS + 1, 40);
      if((!lft && !rgt && !vert) || (vert && !above && !below)){
        const cap = nImg(vert ? 'n_fence4' : 'n_fence4');
        if(cap && vert) ctx.drawImage(cap, x + TS/2 - 20, y + TS - 44, 40, 44);
      }
      return;
    }
  }
  /* 矮石栏（A2138 第 6 项）：只在一列的最下面画一道横栏，
   * 左右两边用短石柱收边，围出来才像个花坛 */
  if(sp('rail')){
    const below = tile(tx, ty + 1) === '|', above = tile(tx, ty - 1) === '|';
    const lft = tile(tx - 1, ty) === '|', rgt = tile(tx + 1, ty) === '|';
    if(below || above){
      /* 竖着一排：画一道低矮石墙（横栏转过来像条金链子，不如直接画墙） */
      ctx.fillStyle = 'rgba(20,16,22,.30)';
      ctx.fillRect(x + TS/2 - 7, y, 14, TS);
      ctx.fillStyle = '#7d6b62';
      ctx.fillRect(x + TS/2 - 5, y, 10, TS);
      ctx.fillStyle = '#a3907c';
      ctx.fillRect(x + TS/2 - 5, y, 10, 3);
      ctx.strokeStyle = 'rgba(50,38,40,.45)'; ctx.lineWidth = 1;
      for(let k = 0; k < 2; k++){
        ctx.beginPath();
        ctx.moveTo(x + TS/2 - 5, y + 14 + k * 16);
        ctx.lineTo(x + TS/2 + 5, y + 14 + k * 16);
        ctx.stroke();
      }
    } else {
      blitFoot('rail', x + TS/2, y + TS - 2, 48, 25);
    }
    /* 只有「这一排的最末端」立一根短石柱收边 */
    if(!lft && !above && !below){
      ctx.fillStyle = 'rgba(20,18,24,.22)';
      ctx.beginPath(); ctx.ellipse(x + 6, y + TS - 4, 7, 4, 0, 0, 7); ctx.fill();
      blitFoot('pillar', x + 7, y + TS + 2, 13, 34);
    }
    if(!rgt && !above && !below){
      ctx.fillStyle = 'rgba(20,18,24,.22)';
      ctx.beginPath(); ctx.ellipse(x + TS - 6, y + TS - 4, 7, 4, 0, 0, 7); ctx.fill();
      blitFoot('pillar', x + TS - 7, y + TS + 2, 13, 34);
    }
    return;
  }
  /* 低矮石栏杆：人过不去，但看得出里面有什么 */
  ctx.fillStyle = 'rgba(22,26,18,.26)';
  ctx.beginPath(); ctx.ellipse(x + TS/2, y + TS - 6, TS*0.42, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8b9478';
  rr(ctx, x + 2, y + TS - 20, TS - 4, 16, 3); ctx.fill();
  ctx.fillStyle = '#aab394';
  rr(ctx, x + 2, y + TS - 24, TS - 4, 7, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(52,60,42,.55)'; ctx.lineWidth = 1.2;
  rr(ctx, x + 2.5, y + TS - 23.5, TS - 5, 15, 3); ctx.stroke();
  /* 小立柱 */
  ctx.fillStyle = '#b8c09c';
  ctx.fillRect(x + 5, y + TS - 22, 4, 12);
  ctx.fillRect(x + TS - 9, y + TS - 22, 4, 12);
  ctx.fillStyle = 'rgba(112,148,80,.6)';
  ctx.fillRect(x + 4, y + TS - 14, TS - 8, 3);
}

function drawStone(s){
  const cx = (s.x + .5) * TS, cy = (s.y + .75) * TS;
  const hex = ['', '#e8546b', '#5aa9e6', '#57c07a', '#cccccc', '#f08fbc'][s.note] || '#ccc';
  const lit = s.lit;
  ctx.fillStyle = 'rgba(20,22,18,.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 22, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = lit ? hex : '#9b988c';
  ctx.globalAlpha = lit ? .92 : .9;
  ctx.beginPath(); ctx.ellipse(cx, cy, 21, 11, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = lit ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(cx, cy, 21, 11, 0, 0, 7); ctx.stroke();
  /* 四瓣花纹 */
  ctx.strokeStyle = lit ? 'rgba(255,255,255,.75)' : 'rgba(220,225,210,.25)';
  ctx.lineWidth = 1.2;
  for(let i = 0; i < 4; i++){
    const a = i * Math.PI/2 + Math.PI/4;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a)*7, cy + Math.sin(a)*3.6, 4.2, 2.6, a, 0, 7);
    ctx.stroke();
  }
  /* 音名 */
  ctx.font = 'bold 9px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillStyle = lit ? 'rgba(255,255,255,.9)' : 'rgba(230,235,225,.45)';
  ctx.fillText(['','1','2','3','','5'][s.note] || '', cx, cy - 1);
  ctx.textAlign = 'left';
  /* 熄灭的石头：上面爬着藤蔓（A2138 第 4 项的覆盖层），藤圈正好套住石头 */
  if(!lit) blitFoot('vine', cx, cy + 13, 36, 34, .95);
  if(lit) glowDot(cx, cy, 34, [255, 240, 200], .16 + .06*Math.sin(G.t*2.2));
}

function drawBrickAt(x, y, note){
  if(!brickOK) return;
  const idx = Math.max(0, Math.min(3, [1,2,3,5].indexOf(note)));
  ctx.globalAlpha = .9;
  ctx.drawImage(BRICK, idx*80, 0, 80, 104, x - 17, y - 18, 34, 24);
  ctx.globalAlpha = 1;
}

function drawBuds(b){
  const x = (b.x + .5) * TS, y = (b.y + .5) * TS;
  if(b.on) glowDot(x, y - 10, 46, [255, 232, 180], .30 + .10*Math.sin(G.t*3));
  /* 水晶花苞：含苞 / 绽放（A2138 第 4 项） */
  if(sp('bud_closed')){
    const k = b.on ? 1 + .04 * Math.sin(G.t * 4) : 1;
    blitFoot(b.on ? 'bud_open' : 'bud_closed', x, (b.y + 1) * TS - 4, 46 * k, 46 * k);
    if(b.fx > 0) glowDot(x, (b.y + 1) * TS - 30, 52, [255, 236, 200], b.fx * .6);
    return;
  }
  /* 茎与叶 */
  ctx.strokeStyle = '#5e7c4a'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(x, y + 20); ctx.lineTo(x, y + 4); ctx.stroke();
  ctx.fillStyle = '#6d9054';
  ctx.beginPath(); ctx.ellipse(x - 6, y + 12, 5, 2.6, -.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 6, y + 16, 5, 2.6, .5, 0, 7); ctx.fill();
  /* 花瓣 */
  const pet = b.on ? 6 : 4;
  for(let i = 0; i < pet; i++){
    const a = -Math.PI/2 + (i - (pet-1)/2) * (b.on ? .66 : .3);
    const r = b.on ? 12 : 6;
    const px = x + Math.cos(a) * r, py = y - 2 + Math.sin(a) * r;
    ctx.fillStyle = b.on ? ['#ffe9b0','#ffd1e2','#d9c6ff'][i % 3] : '#cabfa2';
    ctx.beginPath(); ctx.ellipse(px, py, b.on ? 7 : 4.2, b.on ? 4.6 : 2.8, a, 0, 7); ctx.fill();
    if(b.on){ ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = .8; ctx.stroke(); }
  }
  ctx.fillStyle = b.on ? '#fff8e0' : '#e8dfc6';
  ctx.beginPath(); ctx.arc(x, y - 2, b.on ? 5.4 : 3.2, 0, 7); ctx.fill();
  if(!b.on){
    /* 没开的花苞：外面包一层绿萼 */
    ctx.strokeStyle = 'rgba(110,146,80,.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - 2, 6, .3, Math.PI - .3); ctx.stroke();
  }
}

function drawBlock(b){
  const x = b.px * TS, y = b.py * TS;
  /* 青苔石块（A2138 第 3 项）：挪的时候颠一下 */
  if(sp('block')){
    const hop = (b.px !== b.x || b.py !== b.y) ? Math.sin(G.t * 18) * 2 : 0;
    ctx.fillStyle = 'rgba(18,16,22,.32)';
    ctx.beginPath(); ctx.ellipse(x + TS/2, y + TS - 5, TS * 0.42, 6.5, 0, 0, 7); ctx.fill();
    blitFoot('block', x + TS/2, y + TS - 2 + hop, 54, 58);
    return;
  }
  /* 影子 */
  ctx.fillStyle = 'rgba(18,22,16,.32)';
  ctx.beginPath(); ctx.ellipse(x + TS/2, y + TS - 6, TS*0.44, 7, 0, 0, 7); ctx.fill();
  /* 立面 */
  ctx.fillStyle = '#59654a';
  rr(ctx, x + 3, y + 6, TS - 6, TS - 10, 5); ctx.fill();
  /* 顶面 */
  ctx.fillStyle = '#8d9a72';
  rr(ctx, x + 2, y - 2, TS - 4, TS - 12, 6); ctx.fill();
  ctx.fillStyle = '#a3ae83';
  rr(ctx, x + 2, y - 2, TS - 4, 11, 5); ctx.fill();
  /* 边线 */
  ctx.strokeStyle = 'rgba(46,54,38,.7)'; ctx.lineWidth = 1.6;
  rr(ctx, x + 2.5, y - 1.5, TS - 5, TS - 12, 6); ctx.stroke();
  /* 苔斑与石纹 */
  ctx.fillStyle = 'rgba(104,140,72,.8)';
  ctx.fillRect(x + 9, y + 12, 10, 5);
  ctx.fillRect(x + 24, y + 24, 12, 5);
  ctx.fillStyle = 'rgba(96,150,84,.75)';
  ctx.beginPath(); ctx.ellipse(x + 16, y + 26, 4.5, 3, .4, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(70,80,58,.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x + 8, y + 20); ctx.lineTo(x + 22, y + 18); ctx.stroke();
}

function drawPlate(p){
  const x = (p.x + .5) * TS, y = (p.y + .68) * TS;
  /* 莲花踏板：暗 / 亮两帧（A2138 第 3 项） */
  if(sp('plate_off')){
    blitFoot(p.down ? 'plate_on' : 'plate_off', x, (p.y + 1) * TS - 6, 44, 44);
    if(p.down) glowDot(x, y, 32, [255, 226, 160], .34);
    return;
  }
  ctx.fillStyle = 'rgba(24,28,20,.22)';
  ctx.beginPath(); ctx.ellipse(x, y + 4, 22, 8, 0, 0, 7); ctx.fill();
  /* 莲花底座 */
  ctx.strokeStyle = p.down ? 'rgba(255,226,150,.95)' : 'rgba(226,232,206,.75)';
  ctx.lineWidth = 2.2;
  for(let i = 0; i < 6; i++){
    const a = i * Math.PI/3;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a)*11, y + Math.sin(a)*5.5, 8, 4.4, a, 0, 7);
    ctx.stroke();
  }
  ctx.fillStyle = p.down ? 'rgba(255,236,180,.95)' : 'rgba(200,214,180,.6)';
  ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
  ctx.strokeStyle = p.down ? 'rgba(255,246,210,.9)' : 'rgba(240,246,224,.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.stroke();
  if(p.down) glowDot(x, y, 30, [255, 232, 170], .34);
}

function drawTimerPedal(tp, k){
  const x = (tp.x + .5) * TS, y = (tp.y + .68) * TS;
  const active = k > 0;
  /* 花开踏板：含苞 / 半开 / 盛开（A2138 第 6 项） */
  if(sp('pedal0')){
    const fr = !active ? 'pedal0' : (k > .66 ? 'pedal2' : 'pedal1');
    if(active) glowDot(x, y - 4, 36, [255, 224, 190], .3);
    blitFoot(fr, x, (tp.y + 1) * TS - 6, 50, 42);
    if(active){
      ctx.strokeStyle = 'rgba(255,236,190,.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y - 6, 19, -Math.PI/2, -Math.PI/2 + k * Math.PI*2); ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = 'rgba(24,28,20,.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 4, 23, 9, 0, 0, 7); ctx.fill();
  /* 五片花瓣：开着的时候一片片掉 */
  const petals = active ? Math.ceil(k * 5) : 5;
  for(let i = 0; i < petals; i++){
    const a = -Math.PI/2 + i * (Math.PI*2/5);
    ctx.fillStyle = active ? (i % 2 ? '#ffd9e6' : '#f7b8ce') : '#c9bfa6';
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a)*11, y + Math.sin(a)*6, 8, 5, a, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,86,96,.35)'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.fillStyle = active ? '#ffe9a8' : '#e6dcc0';
  ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 7); ctx.fill();
  if(active){
    glowDot(x, y, 34, [255, 224, 190], .3);
    /* 剩余时间的圈 */
    ctx.strokeStyle = 'rgba(255,236,190,.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 17, -Math.PI/2, -Math.PI/2 + k * Math.PI*2); ctx.stroke();
  }
}

function drawGate(g){
  const x = g.x * TS, y = g.y * TS;
  const open = gateOpen();
  /* 荆棘藤门：关 / 开两帧（A2138 第 3 项） */
  if(sp('gate_closed')){
    const cx = x + TS/2, by = y + TS - 2;
    if(open){
      blitFoot('gate_open', cx, by, 54, 51, .96);
      glowDot(cx, by - 18, 30, [255, 228, 170], .16 + .05*Math.sin(G.t*2));
    } else {
      blitFoot('gate_closed', cx, by, 54, 51);
    }
    return;
  }
  ctx.save();
  if(open){
    /* 打开：藤蔓缩到两侧 */
    ctx.globalAlpha = .55;
    ctx.strokeStyle = '#4f6b3a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 4, y + TS - 4); ctx.quadraticCurveTo(x + 12, y + 20, x + 2, y + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + TS - 4, y + TS - 4); ctx.quadraticCurveTo(x + TS - 12, y + 20, x + TS - 2, y + 2); ctx.stroke();
    ctx.restore();
    return;
  }
  ctx.strokeStyle = '#3f5a2e'; ctx.lineWidth = 5;
  for(let i = 0; i < 3; i++){
    ctx.beginPath();
    ctx.moveTo(x + 6 + i*16, y + TS - 2);
    ctx.bezierCurveTo(x + 2 + i*16, y + 30, x + 18 + i*16, y + 16, x + 10 + i*16, y - 4);
    ctx.stroke();
  }
  ctx.strokeStyle = '#79985c'; ctx.lineWidth = 2;
  for(let i = 0; i < 4; i++){
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 10 + i*13);
    ctx.quadraticCurveTo(x + TS/2, y + 2 + i*13, x + TS - 4, y + 12 + i*13);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOneway(o){
  const x = o.x * TS, y = o.y * TS;
  /* 紫藤单向拱门（A2138 第 6 项）：只准往右 */
  if(sp('oneway_door')){
    const cx = x + TS/2, by = y + TS - 2;
    blitFoot('oneway_door', cx, by, 54, 41);
    ctx.save();
    ctx.globalAlpha = .45 + .35 * Math.sin(G.t * 3);
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.moveTo(cx + 2, by - 8);
    ctx.lineTo(cx + 16, by - 12);
    ctx.lineTo(cx + 16, by - 4);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    return;
  }
  ctx.strokeStyle = 'rgba(217,185,106,.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 8, y + 8); ctx.lineTo(x + 8, y + TS - 8); ctx.stroke();
  ctx.fillStyle = 'rgba(217,185,106,.85)';
  ctx.beginPath();
  ctx.moveTo(x + 18, y + TS/2);
  ctx.lineTo(x + TS - 10, y + TS/2 - 12);
  ctx.lineTo(x + TS - 10, y + TS/2 + 12);
  ctx.closePath(); ctx.fill();
}

function drawChest(c){
  const x = c.x * TS, y = c.y * TS;
  /* 藤编宝箱：关 / 开（A2138 第 6 项） */
  if(sp('chest_closed')){
    const cx = x + TS/2, by = y + TS - 6;
    ctx.fillStyle = 'rgba(20,18,22,.3)';
    ctx.beginPath(); ctx.ellipse(cx, by - 2, 20, 6, 0, 0, 7); ctx.fill();
    if(c.open){
      glowDot(cx, by - 22, 40, [255, 236, 170], .34 + .06*Math.sin(G.t*3));
      blitFoot('chest_open', cx, by, 35, 42);
    } else {
      blitFoot('chest_closed', cx, by, 42, 37);
    }
    return;
  }
  ctx.fillStyle = 'rgba(20,24,18,.28)';
  ctx.beginPath(); ctx.ellipse(x + TS/2, y + TS - 8, 20, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a6a44';
  rr(ctx, x + 9, y + 18, TS - 18, TS - 26, 4); ctx.fill();
  ctx.fillStyle = c.open ? '#5a4630' : '#a17c50';
  rr(ctx, x + 9, y + 12, TS - 18, 12, 4); ctx.fill();
  ctx.strokeStyle = '#d9b96a'; ctx.lineWidth = 2;
  rr(ctx, x + 9, y + 18, TS - 18, TS - 26, 4); ctx.stroke();
  ctx.fillStyle = '#e8c97a';
  ctx.fillRect(x + TS/2 - 3, y + 26, 6, 7);
  if(c.open) glowDot(x + TS/2, y + 24, 36, [255, 236, 170], .3);
}

function drawWhite(w){
  const x = (w.x + .5) * TS, y = (w.y + .75) * TS;
  glowDot(x, y, 30, [230, 245, 255], .22 + .08*Math.sin(G.t*2.6));
  /* 随身白石（A2138 第 5 项） */
  if(sp('white')){
    blitFoot('white', x, (w.y + 1) * TS - 6, 42, 37);
    ctx.font = 'bold 9px ' + FONT; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(90,104,92,.8)'; ctx.fillText('4', x, y + 4);
    ctx.textAlign = 'left';
    return;
  }
  ctx.fillStyle = 'rgba(20,22,18,.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 3, 16, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e9eee2';
  ctx.beginPath(); ctx.ellipse(x, y, 17, 9, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(x, y, 17, 9, 0, 0, 7); ctx.stroke();
  glowDot(x, y, 30, [230, 245, 255], .22 + .08*Math.sin(G.t*2.6));
  ctx.font = 'bold 9px ' + FONT; ctx.textAlign = 'center';
  ctx.fillStyle = '#6b7a66'; ctx.fillText('4', x, y + 3); ctx.textAlign = 'left';
}

/* ---- boss 绘制：花冠守像（长满花藤的石像，背后有花核） ---- */
function drawBoss(b){
  const shx = b.shake ? (Math.random()-.5) * b.shake * 8 : 0;
  const x = b.x * TS + shx;
  const y = b.y * TS;
  /* 四向站像（花冠守像.webp）：正面是石壳，绕到背后才看得见花核 */
  const faceSpr = { down:'boss_front', up:'boss_back', left:'boss_left', right:'boss_right' }[b.face] || 'boss_front';
  if(sp(faceSpr)){
    const by = y + 24;
    ctx.fillStyle = 'rgba(20,18,24,.34)';
    ctx.beginPath(); ctx.ellipse(x, by - 2, 34, 10, 0, 0, 7); ctx.fill();
    blitFoot(faceSpr, x, by, 76, 96);
    if(b.hitFx > 0){
      ctx.globalCompositeOperation = 'lighter';
      blit(sp(faceSpr), x - 38, by - 96, 76, 96, b.hitFx * .35);
      ctx.globalCompositeOperation = 'source-over';
    }
    /* 背后花核：背对镜头时露出来，晕住时最亮 */
    if(b.face === 'up')
      glowDot(x, by - 40, 40, [255, 150, 190], (b.stun > 0 ? .62 : .34) + .1*Math.sin(G.t*3));
    /* 二阶段眼睛发红 */
    if(b.phase === 2 && b.face !== 'up'){
      const ex = b.face === 'left' ? -6 : b.face === 'right' ? 6 : 0;
      glowDot(x + ex, by - 54, 22, [255, 110, 130], .30 + .12*Math.sin(G.t*5));
    }
    /* 晕眩：头顶转星星 */
    if(b.stun > 0){
      for(let i = 0; i < 3; i++){
        const a = G.t * 4 + i * 2.1;
        ctx.fillStyle = 'rgba(255,240,170,' + (.6 + .3*Math.sin(G.t*8 + i)) + ')';
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * 22, by - 96 + Math.sin(a) * 7, 2.4, 0, 7); ctx.fill();
      }
    }
    /* 二阶段：脚下一层紫雾 */
    if(b.phase === 2){
      const g2 = ctx.createRadialGradient(x, by - 6, 4, x, by - 6, 52);
      g2.addColorStop(0, 'rgba(120,60,140,.22)');
      g2.addColorStop(1, 'rgba(120,60,140,0)');
      ctx.fillStyle = g2; ctx.fillRect(x - 52, by - 58, 104, 62);
    }
    if(b.charge) drawArrow(b);
    return;
  }
  /* 影子 */
  ctx.fillStyle = 'rgba(20,22,18,.32)';
  ctx.beginPath(); ctx.ellipse(x, y + 22, 36, 11, 0, 0, 7); ctx.fill();
  /* 底座 */
  ctx.fillStyle = '#717a60';
  rr(ctx, x - 34, y + 8, 68, 20, 5); ctx.fill();
  ctx.fillStyle = '#8a937a';
  rr(ctx, x - 30, y + 8, 60, 8, 4); ctx.fill();
  /* 身体（上窄下宽的石柱） */
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 12);
  ctx.lineTo(x - 22, y - 26);
  ctx.quadraticCurveTo(x - 20, y - 44, x, y - 44);
  ctx.quadraticCurveTo(x + 20, y - 44, x + 22, y - 26);
  ctx.lineTo(x + 26, y + 12);
  ctx.closePath();
  const g = ctx.createLinearGradient(x - 26, 0, x + 26, 0);
  g.addColorStop(0, '#98a184'); g.addColorStop(.45, '#b0b899'); g.addColorStop(1, '#848d70');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(56,64,48,.55)'; ctx.lineWidth = 2; ctx.stroke();
  /* 刻纹：胸口一圈金色花瓣 */
  ctx.strokeStyle = 'rgba(214,180,104,.55)'; ctx.lineWidth = 1.4;
  for(let i = 0; i < 5; i++){
    const a = -Math.PI/2 + i * (Math.PI*2/5);
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a)*9, y - 12 + Math.sin(a)*7, 5, 3, a, 0, 7);
    ctx.stroke();
  }
  /* 苔藓 */
  ctx.fillStyle = 'rgba(110,146,80,.65)';
  ctx.fillRect(x - 24, y + 4, 14, 5);
  ctx.fillRect(x + 8, y - 30, 11, 4);
  /* 脸（朝着玩家的那一面才有） */
  if(b.face === 'down'){
    ctx.fillStyle = 'rgba(58,66,50,.8)';
    ctx.fillRect(x - 15, y - 34, 9, 4);
    ctx.fillRect(x + 6, y - 34, 9, 4);
    ctx.fillStyle = 'rgba(58,66,50,.5)';
    ctx.fillRect(x - 5, y - 22, 10, 3);
  }
  /* 花冠 */
  for(let i = 0; i < 5; i++){
    const a = -Math.PI + .28 + i * ((Math.PI - .56) / 4);
    ctx.fillStyle = ['#e58fb0','#f0b6cc','#d98fbe','#f3c6d8','#e39ac0'][i];
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a)*19, y - 47 + Math.sin(a)*7, 9, 5.5, a, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath(); ctx.arc(x, y - 45, 5, 0, 7); ctx.fill();
  /* 背后的花核：只露一点暗红，被打/晕住才亮 */
  const exposed = b.stun > 0 || b.hitFx > 0;
  const coreY = y - 14;
  if(exposed){
    glowDot(x, coreY, 42, [255, 150, 190], .55 + .2*Math.sin(G.t*6));
    ctx.fillStyle = '#ffd5e4';
    ctx.beginPath(); ctx.arc(x, coreY, 9, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(200,80,120,.7)';
    ctx.beginPath(); ctx.arc(x, coreY, 4, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(150,90,110,.28)';
    ctx.beginPath(); ctx.arc(x, coreY, 7, 0, 7); ctx.fill();
  }
  /* 二阶段：藤蔓爬上身体 */
  if(b.phase === 2){
    ctx.strokeStyle = 'rgba(74,104,56,.75)'; ctx.lineWidth = 2;
    for(let i = 0; i < 3; i++){
      ctx.beginPath();
      ctx.moveTo(x - 24 + i*16, y + 12);
      ctx.quadraticCurveTo(x - 18 + i*16, y - 10, x - 26 + i*20, y - 30);
      ctx.stroke();
    }
  }
  if(b.charge) drawArrow(b);
}

function drawArrow(b){
  const c = b.charge;
  const x = b.x * TS, y = b.y * TS;
  ctx.save();
  ctx.globalAlpha = .5 + .3*Math.sin(G.t*14);
  ctx.strokeStyle = '#ff9ab8'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x + c.dx * 90, y + 10 + c.dy * 90); ctx.stroke();
  ctx.restore();
}

/* ---- 角色 ---- */
function drawPlayer(){
  const sx = P.x, sy = P.y;
  ctx.fillStyle = 'rgba(20,22,18,.3)';
  ctx.beginPath(); ctx.ellipse(sx, sy - 1, 12, 5, 0, 0, 7); ctx.fill();
  if(!yuiOK) return;
  let col, row = DIR_ROW[P.dir] || 0;
  if(P.swing > 0){
    col = 0;
  } else if(P.moving){
    col = Math.floor(P.walk) % 5;
  } else {
    col = 0;
  }
  const blink = P.inv > 0 && Math.floor(G.t * 20) % 2 === 0;
  ctx.globalAlpha = blink ? .55 : 1;
  ctx.drawImage(YUI, col * SPR_W * SPR_SRC, row * SPR_H * SPR_SRC, SPR_W * SPR_SRC, SPR_H * SPR_SRC,
    Math.round(sx - SPR_W/2), Math.round(sy - SPR_FOOT), SPR_W, SPR_H);
  ctx.globalAlpha = 1;
  /* 挥剑弧 */
  if(P.swing > 0){
    const k = P.swing / .22;
    const dirs = { right:[1,0], left:[-1,0], up:[0,-1], down:[0,1] };
    const [dx, dy] = dirs[P.dir] || [1,0];
    ctx.strokeStyle = 'rgba(255,240,200,' + (0.8 * k) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx + dx * 14, sy - 30 + dy * 10, 26, Math.atan2(dy, dx) - 1, Math.atan2(dy, dx) + 1);
    ctx.stroke();
  }
}

/* ---- 头顶音名 ---- */
function drawHeadNotes(){
  if(!HARP.open && !HARP.head.length) return;
  const baseX = P.x - CAM.x, baseY = P.y - CAM.y - 58;
  HARP.head.forEach((h, i) => {
    const k = h.t / 2;
    const a = Math.max(0, 1 - k);
    const y = baseY - i * 12 - k * 10;
    ctx.globalAlpha = a;
    ctx.font = 'bold 12px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = h.color || '#fff6dd';
    ctx.strokeStyle = 'rgba(40,40,30,.6)'; ctx.lineWidth = 2;
    ctx.strokeText(String(h.n), baseX, y);
    ctx.fillText(String(h.n), baseX, y);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  });
}

/* ---- 口琴面板 ---- */
function drawPanel(){
  if(!HARP.open) return;
  const PW = 208, PH = 62;
  const px = (VW - PW) / 2, py = VH - PH - 8;
  ctx.fillStyle = 'rgba(44,32,28,.86)';
  rr(ctx, px, py, PW, PH, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(240,206,150,.65)'; ctx.lineWidth = 1.4;
  rr(ctx, px + .5, py + .5, PW - 1, PH - 1, 9); ctx.stroke();
  ctx.font = 'bold 9px ' + FONT;
  ctx.fillStyle = 'rgba(255,236,200,.9)';
  ctx.textAlign = 'left';
  ctx.fillText('口琴 · G 收起', px + 10, py + 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,236,200,.55)';
  ctx.fillText('站上石头吹三连音', px + PW - 10, py + 14);
  ctx.textAlign = 'left';
  const n = 8, gap = (PW - 20) / n;
  for(let i = 0; i < n; i++){
    const cx = px + 10 + gap * (i + .5);
    const cy = py + 36;
    const on = (HARP.vis[i] || 0) > 0;
    ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 7);
    ctx.fillStyle = on ? 'rgba(255,226,160,.95)' : 'rgba(96,80,70,.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,180,.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.font = 'bold 9px ' + FONT; ctx.textAlign = 'center';
    ctx.fillStyle = on ? '#3a2a20' : 'rgba(255,238,210,.8)';
    ctx.fillText(NOTE_LABEL[i], cx, cy + 3.2);
    ctx.fillStyle = 'rgba(255,240,215,.5)';
    ctx.font = '7px ' + FONT;
    ctx.fillText(NOTE_NAME[i], cx, cy + 18);
    ctx.textAlign = 'left';
  }
}

/* ---- 飘落的花瓣（气氛用，不参与逻辑） ---- */
const PETALS = [];
function drawPetals(){
  if(PETALS.length < 26){
    for(let i = PETALS.length; i < 26; i++){
      PETALS.push({ x: Math.random()*VW, y: Math.random()*VH,
        s: .35 + Math.random()*.9, r: Math.random()*6.28,
        v: 8 + Math.random()*14, sw: .4 + Math.random()*1.2 });
    }
  }
  const dt = 1/60;
  for(const p of PETALS){
    p.y += p.v * p.s * dt;
    p.x += Math.sin(G.t * p.sw + p.r) * 10 * dt;
    p.r += dt * .6;
    if(p.y > VH + 6){ p.y = -6; p.x = Math.random()*VW; }
    ctx.globalAlpha = .28;
    ctx.fillStyle = ['#f0b6cc','#e8d2a8','#cbb6e8'][Math.floor(p.r) % 3];
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.r);
    ctx.beginPath(); ctx.ellipse(0, 0, 2.6*p.s + .6, 1.4*p.s + .4, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/* 底部按键栏（和本体同一套胶囊键帽） */
const HUD_KEYS = [
  { keys:['W','A','S','D'], ico:'✥', t:'移动' },
  { keys:['J'], ico:'⚔', t:'交互' },
  { keys:['G'], ico:'♪', t:'口琴' },
  { keys:['R'], ico:'↺', t:'重来' },
  { keys:['Esc'], ico:'⌂', t:'回城' }
];
/* 进房间时说一句「第几间 · 名字」，再飘一条提示 */
function roomIntro(){
  const d = G.room.def;
  const no = ['一','二','三','四','五','六','七','八','九'][G.idx] || (G.idx + 1);
  if(window.NekoUI){
    NekoUI.banner('第' + no + '间 · ' + (d.name || '').replace(/^花苑遗迹 *· */, ''), 2400);
    if(d.hint) setTimeout(function(){ NekoUI.toast('✦', d.hint, 4200); }, 700);
  }
}

/* ---- HUD：画布上只留死亡/通关这类整屏演出，血条、通知、房间名都交给本体 UI ---- */
function drawHud(){
  /* 死亡 */
  if(G.dead > 0){
    ctx.fillStyle = 'rgba(10,8,14,' + Math.min(.75, G.dead) + ')';
    ctx.fillRect(0, 0, VW, VH);
  }
  /* 深层通关 */
  if(G.ending2){
    ctx.fillStyle = 'rgba(14,10,18,.75)';
    ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px ' + FONT;
    ctx.fillStyle = '#ffe0b8';
    ctx.fillText('荆棘退去，中间开出一朵大花', VW/2, 108);
    ctx.font = '10px ' + FONT;
    ctx.fillStyle = 'rgba(255,244,224,.86)';
    ctx.fillText('花心是一只宝箱 —— 里面躺着一顶荆棘王冠', VW/2, 132);
    ctx.fillStyle = 'rgba(255,240,210,.75)';
    ctx.fillText('按 J / Esc 回城（进度已存）', VW/2, 166);
    ctx.textAlign = 'left';
  }
  /* 通关 */
  if(G.ending){
    ctx.fillStyle = 'rgba(16,12,20,.72)';
    ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText('花冠守像 · 碎了', VW/2, 110);
    ctx.font = '10px ' + FONT;
    ctx.fillStyle = 'rgba(255,244,224,.86)';
    ctx.fillText('四块石头重新亮起来，深处的风也停了', VW/2, 134);
    ctx.fillStyle = 'rgba(255,240,210,.75)';
    if(!G.deepCleared){
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText('按 J 下到「荆棘回廊」（深层）· Esc 回城', VW/2, 166);
      ctx.fillStyle = 'rgba(255,240,210,.6)';
      ctx.fillText('（想先回去也行，守像原位留着一道石梯）', VW/2, 184);
    } else {
      ctx.fillText('按 J / Esc 回城（进度已存）', VW/2, 168);
    }
    ctx.textAlign = 'left';
  }
}

/* ---- 主绘制 ---- */
function render(){
  ctx.setTransform(DISP, 0, 0, DISP, 0, 0);
  ctx.fillStyle = '#17161d';
  ctx.fillRect(0, 0, VW, VH);
  const r = G.room;
  if(!r) return;
  const ox = -Math.round(CAM.x), oy = -Math.round(CAM.y);
  ctx.save();
  ctx.translate(ox, oy);

  /* 地面 / 深渊 */
  for(let y = 0; y < RH; y++){
    for(let x = 0; x < RW; x++){
      const ch = r.grid[y][x];
      if(ch === '#') continue;
      if(ch === '~') drawPitBody(x, y);
      else drawFloor(x, y);
    }
  }
  /* 深渊整块压一层「越深越黑」的渐变，避免每格各自成横条 */
  if(r.pitRects) for(const rc of r.pitRects){
    const x0 = rc.x0 * TS, y0 = rc.y0 * TS;
    const w0 = (rc.x1 - rc.x0 + 1) * TS, h0 = (rc.y1 - rc.y0 + 1) * TS;
    const vg = ctx.createLinearGradient(0, y0, 0, y0 + h0);
    vg.addColorStop(0, 'rgba(6,4,12,.30)');
    vg.addColorStop(.5, 'rgba(6,4,12,.45)');
    vg.addColorStop(1, 'rgba(4,3,9,.62)');
    ctx.fillStyle = vg; ctx.fillRect(x0, y0, w0, h0);
  }
  /* 崖沿放在渐变之后画，石头边才不会被压黑 */
  for(let y = 0; y < RH; y++) for(let x = 0; x < RW; x++) if(r.grid[y][x] === '~') drawPitRims(x, y);
  /* 花苞→石头 的地面金纹，压在地砖上 */
  drawGoldLinks();
  if(G.level === 2) deepDrawFloor();
  /* 踏板 / 白石 / 石栏杆 */
  for(const p of r.plates) drawPlate(p);
  if(r.white) drawWhite(r.white);
  for(let y = 0; y < RH; y++) for(let x = 0; x < RW; x++) if(r.grid[y][x] === '|') drawRail(x, y);

  /* 墙 */
  for(let y = 0; y < RH; y++) for(let x = 0; x < RW; x++) if(r.grid[y][x] === '#') drawWall(x, y);
  /* 贴墙碎景（紫藤 / 蘑菇 / 断柱）压在墙上面 */
  drawFloorDecor();

  /* 排序绘制：石头、花苞、石块、宝箱、boss、人 */
  const list = [];
  for(const s of r.stones) if(!s.hidden) list.push({ y: s.y, f: () => drawStone(s) });
  for(const b of r.buds) list.push({ y: b.y, f: () => drawBuds(b) });
  for(const b of r.blocks) list.push({ y: b.py, f: () => drawBlock(b) });
  for(const g of r.gates) list.push({ y: g.y, f: () => drawGate(g) });
  if(r.timerPedal) list.push({ y: r.timerPedal.y, f: () => drawTimerPedal(r.timerPedal, r.timer / r.timerMax) });
  for(const o of r.oneway) list.push({ y: o.y, f: () => drawOneway(o) });
  if(r.chest) list.push({ y: r.chest.y, f: () => drawChest(r.chest) });
  if(r.boss) list.push({ y: r.boss.y, f: () => r.boss.dead ? drawBossDead(r.boss) : drawBoss(r.boss) });
  /* 深层：怪物按 y 排在石头/门之后、人之前 */
  if(G.level === 2 && window.NekoMobs && NekoMobs.list.length){
    list.push({ y: P.y / TS - 0.001, f: function(){ NekoMobs.draw(ctx, makeMobW(), TS, 0, 0); } });
  }
  list.push({ y: P.y / TS, f: drawPlayer });
  list.sort((a, b) => a.y - b.y);
  for(const it of list) it.f();

  /* 画布内特效（音名在屏幕空间，单独画） */
  ctx.restore();

  /* 传送/受击的屏幕效果 */
  if(G.tele){
    ctx.fillStyle = 'rgba(255,240,200,' + (1 - G.tele.t / G.tele.dur) * .28 + ')';
    ctx.fillRect(0, 0, VW, VH);
    for(let i = 0; i < 10; i++){
      const a = i / 10 * Math.PI * 2;
      const d = 20 + (G.tele.t / G.tele.dur) * 60;
      ctx.fillStyle = 'rgba(255,240,200,.6)';
      ctx.fillRect(P.x - CAM.x + Math.cos(a) * d, P.y - CAM.y - 20 + Math.sin(a) * d * .6, 3, 3);
    }
  }
  drawPetals();
  /* 暗角 */
  const vg = ctx.createRadialGradient(VW/2, VH/2, VH*0.42, VW/2, VH/2, VH*0.95);
  vg.addColorStop(0, 'rgba(10,8,14,0)');
  vg.addColorStop(1, 'rgba(10,8,14,.42)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  drawHeadNotes();
  drawPanel();
  drawHud();

  /* boss 冲击环 */
  if(r.boss && r.boss.ring){
    const ring = r.boss.ring;
    ctx.strokeStyle = 'rgba(255,150,180,' + Math.max(0, ring.a) + ')';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(ring.x - CAM.x, ring.y - CAM.y, ring.r, ring.r * .62, 0, 0, 7);
    ctx.stroke();
  }

  /* 淡入淡出 */
  if(G.fade > 0){
    ctx.fillStyle = 'rgba(8,7,12,' + G.fade + ')';
    ctx.fillRect(0, 0, VW, VH);
  }
}


/* =====================================================
   第133轮：深层「荆棘回廊」（A2160）
   —— 传送踩击 / 花种→花苞 / 白石压板 / 调色花 / 荆棘地 / 枯萎石
   ===================================================== */
const STONE_COL = ['', 'red', 'blue', 'green', '', 'pink'];

/* 给怪物模块用的世界接口（每房间缓存一份，occupant 才不会丢） */
function mobStones(){
  const r = G.room;
  if(!r) return [];
  if(r._mobStones && r._mobStones.length === r.stones.length) return r._mobStones;
  r._mobStones = r.stones.map(function(s){
    return { _s: s, x: s.x + .5, y: s.y + .5, note: s.note, lit: s.lit, color: STONE_COL[s.note], occupant: null };
  });
  return r._mobStones;
}
function mobWhite(){
  const r = G.room;
  if(!r) return { x: 0, y: 0, placed: false };
  if(!r._mobWhite) r._mobWhite = { x: r.white ? r.white.x + .5 : 0, y: r.white ? r.white.y + .5 : 0, placed: !!r.white };
  if(r.white){ r._mobWhite.x = r.white.x + .5; r._mobWhite.y = r.white.y + .5; }
  return r._mobWhite;
}
function makeMobW(){
  const r = G.room;
  /* 石头每帧同步一次，换色/点亮/熄灭怪物都看得见 */
  const ps = mobStones();
  if(r) for(let i = 0; i < ps.length; i++){
    const s = r.stones[i], o = ps[i];
    if(!s || !o) continue;
    o.note = s.note; o.lit = s.lit; o.color = STONE_COL[s.note];
    if(o.occupant && o.occupant.dead) o.occupant = null;
  }
  return {
    isWall: function(x, y){ return tile(x, y) === '#'; },
    isPit: function(x, y){ return tile(x, y) === '~'; },
    player: { x: P.x / TS - .5, y: P.y / TS - .5, justTeleported: G.justTele > 0 },
    stones: mobStones(),
    white: mobWhite(),
    exitHole: r && r.hole ? { x: r.hole.x + .5, y: r.hole.y + .5 } : null,
    hurt: function(n){ hurtPlayer(n / 20, P.x, P.y); },
    toast: function(t){ toast(t); },
    alarm: function(){
      for(const st of G.room.stones) st.lit = false;
      G.room.relight = 4;
      for(let i = 0; i < 2; i++){
        NekoMobs.spawn('vine', P.x / TS - .5 + (i ? 1.4 : -1.4), P.y / TS - .5);
      }
      hudTone(120, .4, 'sawtooth', .12, -50);
    },
    dropItem: function(kind, x, y){
      G.room.seeds.push({ x: Math.round(x), y: Math.round(y), t: 0 });
    },
    onWhiteLost: function(){ G.room.white = null; if(G.room._mobWhite) G.room._mobWhite.placed = false; },
    onMobKill: function(m){
      const b = G.room.boss;
      if(m.type === 'vine' && b && b.queen && !b.dead){
        b.stun = Math.max(b.stun, 1.6); b.face = 'up';
        toast('女王痛得弯下腰——花核露出来了！');
      }
    }
  };
}

/* 进房间时按 def.mobs 刷怪 */
function spawnMobs(){
  if(!window.NekoMobs) return;
  NekoMobs.clear();
  const r = G.room; if(!r) return;
  const list = r.def.mobs || [];
  for(const m of list){
    const opt = m.path ? { path: m.path.map(function(p){ return [p[0] + .5, p[1] + .5]; }) } : (m.dir != null ? { dir: m.dir } : {});
    const mm = NekoMobs.spawn(m.t, m.x + .5, m.y + .5, opt);
    if(m.sit && mm){
      const st = mobStones().find(function(o){ return Math.abs(o.x - (m.x + .5)) < .1 && Math.abs(o.y - (m.y + .5)) < .1; });
      if(st){ mm.state = 'sit'; mm.seat = st; st.occupant = mm; }
    }
  }
}

/* 荆棘球：往一块亮着的角石头上砸，落点长出藤蔓怪 */
function throwThornBall(b){
  const live = G.room.stones.filter(function(s){ return s.lit; });
  if(!live.length) return;
  const t = live[Math.floor(Math.random() * live.length)];
  b.ballFx = { x: (b.x + t.x + .5) / 2 * TS, y: (b.y + t.y + .5) / 2 * TS, t: .7, tx: t.x, ty: t.y };
  hudTone(300, .2, 'triangle', .08, -60);
}

/* 女王唱一句：四块角石颜色顺时针换一格 */
function singColors(){
  const ORDER = [1, 2, 3, 5];
  for(const s of G.room.stones){
    const i = ORDER.indexOf(s.note);
    if(i >= 0) s.note = ORDER[(i + 1) % ORDER.length];
  }
}

/* J 键：松土 / 调色花 / 拉杆 */
function deepInteract(){
  const r = G.room; if(!r) return;
  for(const so of r.soil){
    if(so.grown) continue;
    if(Math.hypot((so.x + .5) * TS - P.x, (so.y + .9) * TS - P.y) < 50 && G.seedCount > 0){
      G.seedCount--; so.grown = true; so.growT = 1;
      if(window.NekoUI && NekoUI.setSeeds) NekoUI.setSeeds(G.seedCount);
      toast('把花种种下了……');
      return;
    }
  }
  for(const lv of r.levers){
    if(Math.hypot((lv.x + .5) * TS - P.x, (lv.y + .9) * TS - P.y) < 46){
      lv.on = !lv.on;
      hudTone(lv.on ? 620 : 300, .18, 'square', .1);
      toast(lv.on ? '拉杆拉下来了——门开着' : '拉杆推回去了');
      return;
    }
  }
}

/* 每帧：深层独有的东西 */
function deepUpdate(dt){
  const r = G.room; if(!r) return;
  if(G.justTele > 0) G.justTele -= dt;

  /* 踩击：传送落地那一瞬间结算 */
  if(G.stompAt){
    G.stompAt.t -= dt;
    if(G.stompAt.t <= 0){
      const n = NekoMobs.stomp(mobW(), G.stompAt);
      if(n > 0){ toast('……软软的。好像是踩扁了什么。'); hudTone(520, .2, 'triangle', .12, 200); }
      G.stompAt = null;
    }
  }

  /* 花种在地上，走过去自动捡 */
  for(const sd of r.seeds){
    sd.t += dt;
    if(Math.hypot((sd.x + .5) * TS - P.x, (sd.y + .5) * TS - P.y) < 30){
      sd.got = true; G.seedCount = (G.seedCount || 0) + 1;
      if(window.NekoUI && NekoUI.setSeeds) NekoUI.setSeeds(G.seedCount);
      toast('捡到一颗花种（' + G.seedCount + '）');
    }
  }
  r.seeds = r.seeds.filter(function(sd){ return !sd.got; });

  /* 松土长成花苞 */
  for(const so of r.soil){
    if(so.grown && so.growT > 0){
      so.growT -= dt;
      if(so.growT <= 0){
        r.buds.push({ x: so.x, y: so.y, target: 'all', on: false, fx: 0 });
        toast('花苞长出来了——拍开它');
      }
    }
  }

  /* 荆棘地：站着就掉血 */
  const c = cellAt(P.x, P.y - 6);
  const onThorn = tile(c.x, c.y) === '^' || (r.deepThorn && !standingStone());
  if(onThorn && P.inv <= 0){ hurtPlayer(1, P.x, P.y); toast('被荆棘扎到了'); }

  /* 压力板：人 / 石块 / 白石都算重物 */
  for(const pp of r.pPlates){
    const px = (pp.x + .5) * TS, py = (pp.y + .5) * TS;
    const byPlayer = Math.hypot(P.x - px, P.y - py) < 26;
    const byBlock = r.blocks.some(function(b){ return b.x === pp.x && b.y === pp.y; });
    const byWhite = r.white && r.white.x === pp.x && r.white.y === pp.y;
    pp.down = !!(byPlayer || byBlock || byWhite);
  }

  /* 调色花：走上去就换色 */
  if(r.tint){
    const tx = (r.tint.x + .5) * TS, ty = (r.tint.y + .5) * TS;
    r.tint.cd = Math.max(0, r.tint.cd - dt);
    if(r.tint.cd <= 0 && Math.hypot(P.x - tx, P.y - ty) < 24){
      r.tint.cd = 1.2;
      for(const st of r.stones){
        if(st.note === 1) st.note = 2;
        else if(st.note === 2) st.note = 1;
      }
      hudTone(420, .25, 'triangle', .11, -120);
      toast('调色花一转——红的蓝的换了个个儿');
    }
  }

  /* 石头被藤蔓盖住 4 秒后重新亮 */
  if(r.relight > 0){
    r.relight -= dt;
    if(r.relight <= 0) for(const st of r.stones) st.lit = true;
  }

  /* 枯萎：用过的石头 6 秒不能用（女王三阶段） */
  for(const st of r.stones){
    if(st.wither > 0){ st.wither -= dt; if(st.wither <= 0) st.lit = true; }
  }

  /* 怪物 */
  if(window.NekoMobs && NekoMobs.list.length) NekoMobs.update(makeMobW(), dt);

  /* 一代通关后，守像的位置升起一道往深层的石梯 */
  if(G.level === 1 && G.cleared && !G.deepCleared && r.boss && r.boss.dead){
    if(Math.hypot(P.x - r.boss.x * TS, P.y - r.boss.y * TS) < 34 && !G.stairT){
      G.stairT = .1;
      toast('石梯往下延伸……按 J 进入荆棘回廊（深层）');
    }
    if(G.stairT > 0) G.stairT += dt;
  } else if(G.stairT > 0 && G.level === 1){
    G.stairT = 0;
  }
}

/* 深层地面上的东西：松土 / 压力板 / 调色花 / 拉杆 / 洞口 / 荆棘 / 花种 */
function deepDrawFloor(){
  const r = G.room; if(!r) return;
  /* 荆棘 */
  for(let y = 0; y < RH; y++) for(let x = 0; x < RW; x++){
    const th = r.grid[y][x] === '^' || (r.deepThorn && r.grid[y][x] === '.' && !(x < 2 || x > RW - 3) && !(y < 2 || y > RH - 3) && !stoneAt(x, y));
    if(!th) continue;
    const px = x * TS, py = y * TS;
    ctx.fillStyle = 'rgba(44,56,34,.45)';
    ctx.fillRect(px, py, TS, TS);
    ctx.strokeStyle = 'rgba(120,150,90,.5)'; ctx.lineWidth = 1.2;
    const hh = hash2(x * 7 + 1, y * 11 + 5);
    for(let i = 0; i < 3; i++){
      const bx = px + 10 + i * 14 + (hh * 6), by = py + TS - 5;
      ctx.beginPath();
      ctx.moveTo(bx - 5, by); ctx.lineTo(bx, by - 10 - (i % 2) * 3); ctx.lineTo(bx + 5, by);
      ctx.stroke();
    }
  }
  /* 松土 */
  for(const so of r.soil){
    const px = so.x * TS, py = so.y * TS;
    ctx.fillStyle = so.grown ? 'rgba(84,64,40,.5)' : 'rgba(96,72,44,.75)';
    rr(ctx, px + 4, py + 8, TS - 8, TS - 14, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(60,44,28,.6)'; ctx.lineWidth = 1;
    rr(ctx, px + 4.5, py + 8.5, TS - 9, TS - 15, 6); ctx.stroke();
    if(!so.grown){
      ctx.strokeStyle = 'rgba(150,120,80,.7)';
      for(let i = 0; i < 3; i++){
        ctx.beginPath(); ctx.moveTo(px + 10 + i * 12, py + 16); ctx.lineTo(px + 10 + i * 12, py + 32); ctx.stroke();
      }
    }
  }
  /* 压力板 */
  for(const pp of r.pPlates){
    const px = (pp.x + .5) * TS, py = (pp.y + .9) * TS;
    ctx.fillStyle = 'rgba(20,18,24,.28)';
    ctx.beginPath(); ctx.ellipse(px, py, 17, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = pp.down ? '#8f8a76' : '#b3ad96';
    rr(ctx, px - 14, py - (pp.down ? 7 : 10), 28, 10, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(60,54,44,.8)'; ctx.lineWidth = 1.2;
    rr(ctx, px - 14, py - (pp.down ? 7 : 10), 28, 10, 4); ctx.stroke();
    if(pp.down) glowDot(px, py - 6, 24, [255, 230, 170], .28);
  }
  /* 调色花 */
  if(r.tint){
    const px = (r.tint.x + .5) * TS, py = (r.tint.y + .8) * TS;
    const k = .5 + .5 * Math.sin(G.t * 3);
    for(let i = 0; i < 6; i++){
      const a = i * Math.PI / 3 + G.t * .3;
      ctx.fillStyle = i % 2 ? 'rgba(232,84,107,' + (.55 + .2 * k) + ')' : 'rgba(90,169,230,' + (.55 + .2 * k) + ')';
      ctx.beginPath();
      ctx.ellipse(px + Math.cos(a) * 10, py + Math.sin(a) * 6 - 8, 7, 4.4, a, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(px, py - 8, 4.5, 0, 7); ctx.fill();
  }
  /* 拉杆 */
  for(const lv of r.levers){
    const px = (lv.x + .5) * TS, py = (lv.y + .95) * TS;
    ctx.fillStyle = '#6b6152';
    rr(ctx, px - 7, py - 12, 14, 12, 3); ctx.fill();
    ctx.strokeStyle = '#d9b96a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py - 12);
    ctx.lineTo(px + (lv.on ? 9 : -9), py - 26);
    ctx.stroke();
    ctx.fillStyle = lv.on ? '#ffd98a' : '#b9a98a';
    ctx.beginPath(); ctx.arc(px + (lv.on ? 9 : -9), py - 26, 3.4, 0, 7); ctx.fill();
  }
  /* 洞口（偷石精逃跑点） */
  if(r.hole){
    const px = (r.hole.x + .5) * TS, py = (r.hole.y + .9) * TS;
    ctx.fillStyle = '#120e18';
    ctx.beginPath(); ctx.ellipse(px, py - 6, 18, 12, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,80,70,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px, py - 6, 18, 12, 0, 0, 7); ctx.stroke();
  }
  /* 花种 */
  for(const sd of r.seeds){
    const px = (sd.x + .5) * TS, py = (sd.y + .8) * TS + Math.sin(G.t * 4 + sd.x) * 2;
    glowDot(px, py, 18, [255, 236, 180], .22);
    ctx.fillStyle = '#8a6a44';
    ctx.beginPath(); ctx.ellipse(px, py, 4, 5.4, .3, 0, 7); ctx.fill();
    ctx.fillStyle = '#c8e08a';
    ctx.beginPath(); ctx.ellipse(px + 1, py - 5, 3.4, 1.8, -.5, 0, 7); ctx.fill();
  }
  /* 往深层的石梯 */
  if(G.level === 1 && G.cleared && !G.deepCleared && r.boss && r.boss.dead){
    const px = r.boss.x * TS, py = r.boss.y * TS;
    ctx.fillStyle = 'rgba(10,8,14,.75)';
    ctx.beginPath(); ctx.ellipse(px, py + 16, 26, 12, 0, 0, 7); ctx.fill();
    for(let i = 0; i < 3; i++){
      ctx.fillStyle = 'rgba(150,140,120,' + (.5 - i * .12) + ')';
      rr(ctx, px - 18 + i * 3, py + 10 - i * 7, 36 - i * 6, 5, 2); ctx.fill();
    }
    glowDot(px, py + 8, 40, [255, 220, 170], .16 + .05 * Math.sin(G.t * 2));
    ctx.font = '8px ' + FONT; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,240,206,.9)';
    ctx.fillText('荆棘回廊 ↓', px, py - 10);
    ctx.textAlign = 'left';
  }
}

/* 进深层 */
function enterDeep(){
  G.level = 2;
  G.deepEntered = true;
  save();
  goRoom(0);
  if(window.NekoUI) NekoUI.banner('花苑遗迹 · 深层「荆棘回廊」', 2600);
}

/* ---------------- 启动 ---------------- */
function boot(){
  resize();
  const q = new URLSearchParams(location.search);
  if(q.get('deep') === '1'){ G.level = 2; G.deepEntered = true; }
  G.room = buildRoom(0);
  G.banner = 2.6;
  G.hintT = 7;
  roomIntro();
  if(window.NekoUI){ NekoUI.sync(); NekoUI.setHp(P.hp); NekoUI.keybar(HUD_KEYS); NekoUI.setSeeds(G.seedCount); }
  spawnMobs();
  placePlayer(G.room.spawn);
  G.enterT = 0.5;
  const params = new URLSearchParams(location.search);
  console.log('[花苑遗迹] 房间 ' + G.room.def.name + (params.get('room') ? ' · 直达 ' + params.get('room') : ''));
  let last = performance.now();
  function loop(now){
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
boot();

/* ---------------- 取证 / 调试 ---------------- */
window.RUIN_NIMG = function(n){ return nImg(n); };
window.__fd = {
  G, P, HARP, CAM, FD: window.FD_ROOMS, TS, RW, RH,
  IMG: FDIM, IMGNAMES: FD_FILES, sp, blit, blitFoot, drawFloorDecor,
  buildRoom, goRoom, notePress, noteRecord, jumpStone, whiteStone, bloomBud, chestOpen,
  swing, hitBoss, hurtPlayer, gateOpen, solidTile, blockAt, stoneAt, cellAt, update, render,
  setRoom(i){ G.idx = i; G.room = buildRoom(i); G.enterT = 0; placePlayer(G.room.spawn); spawnMobs(); },
  DEEP: function(){ return window.FD_DEEP_ROOMS || []; },
  ROOMS, spawnMobs, mobW, deepUpdate, deepInteract, enterDeep, throwThornBall, singColors,
  /* 把一间房的地形（地板/深渊/墙）单独烘成一张 720×432 的图，给主城当场景底图用 */
  nPreload,
  bakeRoom(i, opt){
    opt = opt || {};
    G.level = opt.level || 1;
    /* 烘焙前必须等新素材就位，否则一路退回旧画法（第150轮踩过） */
    for(let k = 0; k < 1; k++){ if(!nPreload()) break; }
    const r = buildRoom(i);
    const cv2 = document.createElement('canvas');
    /* 第168轮：强制 2× 输出（1440×864），匹配主城引擎 RS=2，彻底杜绝半尺寸缩水 */
    cv2.width = RW * TS * 2; cv2.height = RH * TS * 2;
    const c2 = cv2.getContext('2d');
    const oldCtx = ctx, oldRoom = G.room;
    ctx = c2;
    G.room = r;              /* tile() 靠 G.room 读地形，不设的话深渊边条会每格都画 */
    c2.setTransform(2, 0, 0, 2, 0, 0);
    c2.imageSmoothingEnabled = false;
    /* 第168轮：恢复第146轮广受好评的大青石苔藓地砖（floor0 @ 0.62）；
     * 浅层花苑遗迹保持暖苔石色调，深层荆棘回廊叠暗紫青苔滤镜拉开视觉层次。 */
    const SC = .62;
    const fp0 = sp('floor0');
    if(fp0){
      const pat = c2.createPattern(fp0, 'repeat');
      if(pat){
        c2.save(); c2.scale(SC, SC);
        c2.fillStyle = pat;
        c2.fillRect(0, 0, (RW * TS) / SC + 2, (RH * TS) / SC + 2);
        c2.restore();
      }
      if(G.level === 2){
        /* 深层荆棘回廊：冷暗紫绿苔石氛围 */
        c2.save();
        c2.fillStyle = 'rgba(24, 30, 52, .38)';
        c2.fillRect(0, 0, RW * TS, RH * TS);
        c2.fillStyle = 'rgba(18, 42, 32, .16)';
        c2.fillRect(0, 0, RW * TS, RH * TS);
        c2.restore();
      } else {
        /* 浅层花苑遗迹：微微暖光感 */
        c2.save();
        c2.fillStyle = 'rgba(255, 240, 210, .06)';
        c2.fillRect(0, 0, RW * TS, RH * TS);
        c2.restore();
      }
    }
    for(let y = 0; y < RH; y++){
      for(let x = 0; x < RW; x++){
        const ch = r.grid[y][x];
        if(ch === '#'){ drawWall(x, y); continue; }
        if(ch === '~'){ drawPitBody(x, y); continue; }
        /* 第170轮：换用像素级手绘苔石栏杆（横镂空柱 / 竖无缝石护栏 / 转角雕花石柱） */
        if(ch === '|'){
          const px2 = x * TS, py2 = y * TS;
          const isConn = function(a, b){ const t2 = tile(a, b); return t2 === '|' || t2 === '=' || t2 === '>'; };
          const cL = isConn(x - 1, y), cR = isConn(x + 1, y), cU = isConn(x, y - 1), cD = isConn(x, y + 1);
          const hasH = cL || cR, hasV = cU || cD;
          const rH = sp('n_rail_h'), rV = sp('n_rail_v'), rP = sp('n_rail_post');
          if(rH && rV && rP){
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            if(hasH && !hasV){
              ctx.drawImage(rH, px2, py2, TS, TS);
            } else if(hasV && !hasH){
              ctx.drawImage(rV, px2, py2, TS, TS);
            } else if(hasH && hasV){
              /* 转角 / T 型接点：只画相连的半段横竖栏 + 雕花转角柱封口，零悬空缝隙！ */
              if(cL) ctx.drawImage(rH, 0, 0, rH.width/2, rH.height, px2, py2, TS/2, TS);
              if(cR) ctx.drawImage(rH, rH.width/2, 0, rH.width/2, rH.height, px2 + TS/2, py2, TS/2, TS);
              if(cU) ctx.drawImage(rV, 0, 0, rV.width, rV.height/2, px2, py2, TS, TS/2);
              if(cD) ctx.drawImage(rV, 0, rV.height/2, rV.width, rV.height/2, px2, py2 + TS/2, TS, TS/2);
              ctx.drawImage(rP, px2, py2, TS, TS);
            } else {
              ctx.drawImage(rP, px2, py2, TS, TS);
            }
            /* 深层微压冷色，与暗紫苔石墙协调统一 */
            if(G.level === 2){
              ctx.globalCompositeOperation = 'source-atop';
              ctx.fillStyle = 'rgba(26, 22, 46, .22)';
              ctx.fillRect(px2, py2, TS, TS);
            }
            ctx.restore();
          }
        }
        /* 第168轮：不再把程序画的绿色 ^^^ 荆棘烘死在底图上，由 ruin_map.js 动态画透明底 n_thorn_hd.webp */
      }
    }
    /* 先压整片「越深越黑」，再补崖沿——顺序反了石头边会被压黑，看着像一条黑缝 */
    /* （下面这段就是渐变，之后统一补崖沿） */
    if(r.pitRects) for(const rc of r.pitRects){
      const x0 = rc.x0 * TS, y0 = rc.y0 * TS;
      const w0 = (rc.x1 - rc.x0 + 1) * TS, h0 = (rc.y1 - rc.y0 + 1) * TS;
      const vg = c2.createLinearGradient(0, y0, 0, y0 + h0);
      vg.addColorStop(0, 'rgba(6,4,12,.30)');
      vg.addColorStop(.5, 'rgba(6,4,12,.45)');
      vg.addColorStop(1, 'rgba(4,3,9,.62)');
      c2.fillStyle = vg; c2.fillRect(x0, y0, w0, h0);
    }
    /* 渐变之后再画崖沿，石头边才是亮的 */
    for(let y = 0; y < RH; y++){
      for(let x = 0; x < RW; x++){
        if(r.grid[y][x] !== '~') continue;
        drawPitRims(x, y);
      }
    }
    ctx = oldCtx;
    G.room = oldRoom;
    return cv2.toDataURL('image/png');
  },
  tp(x, y){ P.x = x * TS; P.y = y * TS; CAM.snap = true; },
  key(code, down){ keys[code] = !!down; }
};
