/* 花苑遗迹 · 当成主城的一张地图来跑（不是独立系统）
 * 地形（地板/墙/深渊）烘成 assets/ruin/r1~r7_hd.webp，走主城那套 SCENES/碰撞/UI/战斗。
 * 这个文件只负责「地图上的东西」：四色石（用本体音符砖贴图）、花苞、石块、踏板、藤门、宝箱。
 * 三连音传送走本体 HARP_CFG.stones；吹琴、疾跑、平A、蓄力、回旋斩、快捷键全是本体的。
 */
'use strict';
window.RUIN_MAP = (function(){
  const TS = 48;
  const ROOMS = () => window.FD_ROOMS || [];
  const IMG = {};
  ['bud_closed','bud_open','block','plate_off','plate_on','gate_closed','gate_open',
   'pedal0','pedal1','pedal2','oneway_door','chest_closed','chest_open','rail','white','vine'
  ].forEach(function(n){
    const im = new Image();
    im.onload = function(){ im.ok = true; };
    im.src = '../assets/flowerdun/' + n + '.webp';
    IMG[n] = im;
  });
  function sp(n){ const im = IMG[n]; return (im && im.ok) ? im : null; }
  /* 第168轮：在 ruin_map.js 内建 RUIN_NIMG 加载器（之前只挂在 flowerdun.js 里，
   * 主城 city_town.html 不加载 flowerdun.js 导致全部 7 类深层新素材静默失效！） */
  const NIMG = {};
  const NIMG_HD = {
    n_soil:1, n_thorn:1, n_seed:1, n_stele:1, mob_hole:1,
    mob_tint0:1, mob_tint1:1, mob_lever0:1, mob_lever1:1
  };
  function nImg(n){
    if(!NIMG[n]){
      const im = new Image();
      im.onload = function(){ im.ok = true; };
      im.onerror = function(){
        if(!im._fb && NIMG_HD[n]){ im._fb = true; im.src = '../assets/flowerdun/' + n + '.webp'; }
      };
      im.src = '../assets/flowerdun/' + n + (NIMG_HD[n] ? '_hd.webp' : '.webp');
      NIMG[n] = im;
    }
    const im = NIMG[n];
    return (im && im.ok) ? im : null;
  }
  ['n_door','n_soil','n_thorn','n_seed','n_stele','n_plate0','n_plate1',
   'n_gate_v_closed','n_gate_v_open','n_oneway_v',
   'mob_tint0','mob_tint1','mob_lever0','mob_lever1','mob_hole'].forEach(nImg);
  if(!window.RUIN_NIMG) window.RUIN_NIMG = nImg;
  /* 圆角矩形（这个文件是独立脚本，拿不到主城 IIFE 里的 rr） */
  function rr(c, x, y, w, h, r){
    const k = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + k, y);
    c.arcTo(x + w, y, x + w, y + h, k);
    c.arcTo(x + w, y + h, x, y + h, k);
    c.arcTo(x, y + h, x, y, k);
    c.arcTo(x, y, x + w, y, k);
    c.closePath();
  }
  function blit(ctx, n, cx, by, w, h, alpha){
    const im = sp(n); if(!im) return false;
    ctx.save();
    if(alpha != null) ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(im, Math.round(cx - w / 2), Math.round(by - h), w, h);
    ctx.restore();
    return true;
  }

  /* ---------------- 每张图的机关状态 ---------------- */
  const S = {};
  /* ruin1~7 → 浅层 FD_ROOMS[0..6]；ruin8~16 → 深层 FD_DEEP_ROOMS[0..8] */
  function sceneDef(scene){
    const m = /^ruin(\d+)$/.exec(scene);
    if(!m) return null;
    const n = +m[1];
    if(n >= 1 && n <= 7) return (window.FD_ROOMS || [])[n - 1];
    if(n >= 8 && n <= 16) return (window.FD_DEEP_ROOMS || [])[n - 8];
    return null;
  }
  function state(scene){
    if(S[scene]) return S[scene];
    const def = sceneDef(scene);
    if(!def) return (S[scene] = null);
    const i = ROOMS().indexOf(def);
    const st = { idx:i, def, scene:scene, stones:[], buds:[], blocks:[], gates:[], plates:[],
                 chest:null, gemChest: def.gemChest ? Object.assign({}, def.gemChest, { open: !!(window.ruinChestOpened && window.ruinChestOpened(scene)) }) : null,
                 pedal:null, oneway:[], timer:0, timerMax: def.timer || 6.5,
                 soil:[], pPlates:[], levers:[], thorns:[], tint:null, hole:null,
                 seeds:[], mobsDef: def.mobs || [],
                 deep: /ruin(\d+)/.test(scene) && +RegExp.$1 > 7 };
    for(let y = 0; y < def.map.length; y++){
      const row = def.map[y];
      for(let x = 0; x < row.length; x++){
        const ch = row[x];
        /* 第141轮：粉石改到 F（fa=4），H 留给「余音石」 */
        if('RBGP'.indexOf(ch) >= 0) st.stones.push({ x, y, note:{ R:1, B:2, G:3, P:4 }[ch], lit:true });
        else if('rbgp'.indexOf(ch) >= 0 && ch !== '.') st.stones.push({ x, y, note:{ r:1, b:2, g:3, p:4 }[ch], lit:false });
        else if(ch === '*') st.buds.push({ x, y, target:(def.buds || []).find(b => b.x === x && b.y === y) ? (def.buds.find(b => b.x === x && b.y === y).target) : 'r', on:false });
        else if(ch === 'O') st.blocks.push({ x, y });
        else if(ch === '_') st.plates.push({ x, y });
        else if(ch === '=') st.gates.push({ x, y });
        else if(ch === 'T') st.pedal = { x, y };
        else if(ch === '>') st.oneway.push({ x, y });
        else if(ch === 'C') st.chest = { x, y, open:false };
        /* 深层机关 */
        else if(ch === ',') st.soil.push({ x, y, grown:false, growT:0 });
        else if(ch === 'o') st.pPlates.push({ x, y, down:false });
        else if(ch === '%') st.tint = { x, y, cd:0 };
        else if(ch === 'L') st.levers.push({ x, y, on:false });
        else if(ch === '^') st.thorns.push({ x, y });
        else if(ch === 'H') st.hole = { x, y };
      }
    }
    /* 石块下面压着的石头（房间表里的 under） */
    for(const k in (def.under || {})){
      const p = k.split(',').map(Number);
      st.stones.push({ x:p[0], y:p[1], note:{ R:1, B:2, G:3, P:4 }[def.under[k]] || 1, lit:true, under:true });
    }
    return (S[scene] = st);
  }

  const HEX = ['', '#e8546b', '#5aa9e6', '#57c07a', '#f08fbc'];
  const COLOR = ['', 'red', 'blue', 'green', 'pink'];

  /* ---------------- 给本体用的四个接口 ---------------- */

  /* 音符砖：把每张图的四色石交给本体的 HARP_CFG.stones（贴图/音效/头顶音名都用本体那套）
   * 第173轮：note/color/hex/name/lock 全部通过 live() 实时读取当前 state(scene).stones[i]，
   * 彻底杜绝重置地牢或按 T 重置本间后砖块仍指向已删除旧对象导致藤蔓永久锁死的问题（也顺带让调色花实时同步）！ */
  function stonesFor(scene){
    const st = state(scene); if(!st) return [];
    return st.stones.map(function(s, i){
      const live = function(){
        const cur = state(scene);
        return (cur && cur.stones[i]) || s;
      };
      return {
        id: scene + '_' + i,
        scene: scene,
        get note(){ return live().note; },
        get color(){ return COLOR[live().note]; },
        get hex(){ return HEX[live().note]; },
        get name(){ return { red:'红石', blue:'蓝石', green:'绿石', pink:'粉石' }[COLOR[live().note]] || '石头'; },
        x: (s.x + .5) * TS,
        y: (s.y + .5) * TS,
        /* 熄灭 / 被石块压住的石头：lock() 返回 true → 本体走音并提示 */
        lock: function(){
          const s2 = live();
          if(!s2.lit) return true;
          const st2 = state(scene);
          /* 只有「石块压着」才算锁；藤蔓怪/花蜂坐在上面不算（落地会把它踩扁） */
          if(st2 && st2.blocks.some(function(b){ return b.x === s2.x && b.y === s2.y; })) return true;
          return false;
        },
        get _ref(){ return live(); },
        set _ref(_v){}
      };
    });
  }

  /* 碰撞：石块（硬挡，别把人盖在里头）、关着的藤门。
   * 石块挡「中心 + 脚圈」这一小圈，人可以贴着走，不会一进格子就被吞进去。 */
  /* 碰撞：石块整格硬挡（推箱手感：人被顶在石块前面）；
   * 关着的藤门也挡。音符砖贴地不挡（本体画的那层不算碰撞）。 */
  function blocked(x, y){
    const st = state(curScene); if(!st) return false;
    const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    /* 不挡「自己脚下那一格」：否则人一旦站进石块/单向门格，
     * 引擎会认为他卡在障碍里，一动不动（单向门那个「进不去」就是这么来的）。 */
    const me = window.__ruinP;
    const mtx = me ? Math.floor(me.x / TS) : -99, mty = me ? Math.floor(me.y / TS) : -99;
    const self = (tx === mtx && ty === mty);
    if(!self){
      for(const b of st.blocks) if(b.x === tx && b.y === ty) return true;
    }
    for(const g of st.gates){
      if(g.x === tx && g.y === ty && !gateOpen(st)){
        /* 第177轮：撞到锁着的藤门仅给克制反馈，不再直接剧透解法 */
        const now = performance.now();
        if(!st._gateHintAt || now - st._gateHintAt > 2600){
          st._gateHintAt = now;
          if(window.toast) toast('🔒 藤门紧锁着');
        }
        return true;
      }
    }
    /* 单向门：只能「从左往右」通过。
     * 判据用「这一帧人是不是已经在门格里」——在里面一律放行，
     * 否则只有从右边往左闯才挡（以前用「必须从左边来」，人一进格子就被锁死在里面）。 */
    for(const o of st.oneway){
      if(o.x !== tx || o.y !== ty || self) continue;
      /* 第161轮：解谜完成（所有压板都压下）后，单向门认人，双向可过——
       * 否则 ruin6 那种「压板在对岸、出口在己岸」的房型会变成死路。 */
      if(gateOpen(st)) continue;
      const right = (o.x + 1) * TS;
      if(lastPX == null) continue;
      /* 只有「从右边贴着门格往里闯」才挡；从左边进、或者已经在门格里都放行，
       * 这样人永远不会被锁死在门格中央。 */
      if(lastPX > right - 6) return true;
    }
    return false;
  }
  let lastPX = null, lastPY = null;
  let curScene = '';
  function sceneOf(){ return curScene; }
  function setScene(s){ curScene = s; const st = state(s); if(st) st.enterT = 0.8; }

  function gateOpen(st){
    if(st.pedal) return st.timer > 0;
    if(st.plates.length) return st.plates.every(function(p){ return p.down; });
    if(st.pPlates.length && st.levers.length) return st.pPlates.every(function(p){ return p.down; }) || st.levers.some(function(l){ return l.on; });
    if(st.pPlates.length) return st.pPlates.every(function(p){ return p.down; });
    if(st.levers.length) return st.levers.some(function(l){ return l.on; });
    return true;
  }

  /* ---------------- 每帧推进 ---------------- */
  function update(scene, px, py, dt, keysObj){
    const prevX = lastPX, prevY = lastPY;
    curScene = scene;
    const st = state(scene); if(!st) return;
    st.px = px; st.py = py;
    st.enterT = Math.max(0, (st.enterT || 0) - dt);
    const tx = Math.floor(px / TS), ty = Math.floor(py / TS);

    /* 踏板 */
    if(st.pedal && tx === st.pedal.x && ty === st.pedal.y && st.timer <= 0){
      st.timer = st.timerMax;
      if(window.toast) toast('🎵 花开五秒 —— 藤门开了');
    }
    if(st.timer > 0){
      st.timer -= dt;
      if(st.timer <= 0){ st.timer = 0; if(window.toast) toast('花瓣落尽，藤门合上了'); }
    }

    /* 推石块：回到最早的手感——人贴近石块（34px 内）+ 朝石块的方向键，就推一格。
     * 没有冷却、没有「远程磁吸」；石块的画面位置用 px/py 平滑追上格子，不会瞬移。 */
    for(const b of st.blocks){
      /* 画面位置追格子位置（推一下是滑过去，不是瞬移） */
      const k = Math.min(1, dt * 12);
      b.px = (b.px == null) ? b.x : b.px + (b.x - b.px) * k;
      b.py = (b.py == null) ? b.y : b.py + (b.y - b.py) * k;

      const bx = (b.x + .5) * TS, by = (b.y + .5) * TS;
      if(Math.hypot(px - bx, py - (by + 6)) > 34) continue;
      let dx = 0, dy = 0;
      if(px < bx - 10) dx = 1; else if(px > bx + 10) dx = -1;
      else if(py < by - 4) dy = 1; else if(py > by + 8) dy = -1;
      if(!dx && !dy) continue;
      if(!keysObj || !((dx === 1 && keysObj.right) || (dx === -1 && keysObj.left)
                    || (dy === 1 && keysObj.down) || (dy === -1 && keysObj.up))) continue;
      /* 一次按键只推一格：推完要松手再按（不然顶着走会把石块连着推飞） */
      if(b.needRelease) continue;
      const nx = b.x + dx, ny = b.y + dy;
      if(!canPush(st, nx, ny)) continue;
      b.x = nx; b.y = ny;
      b.needRelease = true;
      if(window.hudTone) hudTone(160, .1, 'square', .06);
    }

    /* 松手 → 允许下一次推动 */
    for(const b of st.blocks){
      if(!b.needRelease) continue;
      const still = (b.x + .5) * TS, stillY = (b.y + .5) * TS;
      const TX2 = (px - still) / TS, TY2 = (py - stillY) / TS;
      const holding = keysObj && (
        (TX2 > 0 && keysObj.left) || (TX2 < 0 && keysObj.right) ||
        (TY2 > 0 && keysObj.up) || (TY2 < 0 && keysObj.down));
      if(!holding) b.needRelease = false;
    }

    /* 压力板（浅层莲花 / 深层方板都算） */
    const onPlate = function(p){
      if(tx === p.x && ty === p.y) return true;
      if(st.blocks.some(function(b){ return b.x === p.x && b.y === p.y; })) return true;
      /* 余音石也算重物（Claude 的第 4 条） */
      const e = window.ruinEchoAt ? window.ruinEchoAt(scene) : null;
      if(e && Math.floor(e.x / TS) === p.x && Math.floor(e.y / TS) === p.y) return true;
      return false;
    };
    for(const p of st.plates) p.down = onPlate(p);
    for(const p of st.pPlates) p.down = onPlate(p);

    /* ---- 深层：荆棘 / 松土 / 花种 / 调色花 / 拉杆 / 洞口 ---- */
    if(st.deep || st.thorns.length || st.soil.length || st.tint || st.levers.length){
      /* 荆棘：站在上面每秒掉 20 点（用本体 hurt） */
      st.thornT = (st.thornT || 0) - dt;
      if(st.thornT <= 0 && st.thorns.some(function(o){ return o.x === tx && o.y === ty; })){
        st.thornT = 1;
        if(window.ruinHurt) window.ruinHurt(15, '被荆棘扎到了');
      }
      /* 松土长花苞 */
      for(const so of st.soil){
        if(so.grown && so.growT > 0){
          so.growT -= dt;
          if(so.growT <= 0){
            st.buds.push({ x: so.x, y: so.y, target: 'all', on: false });
            if(window.toast) toast('花苞长出来了');
          }
        }
      }
      /* 地上的花种，走过去自动捡 */
      for(const sd of st.seeds){
        if(Math.hypot((sd.x + .5) * TS - px, (sd.y + .5) * TS - py) < 30){
          sd.got = true;
          if(window.ruinSeed) window.ruinSeed(1);
          if(window.hudTone) hudTone(780, .16, 'triangle', .11, 220);
          if(window.toast) toast('🌱 拾取花种');
        }
      }
      st.seeds = st.seeds.filter(function(sd){ return !sd.got; });
      /* 调色花：走上去红蓝互换 */
      if(st.tint){
        st.tint.cd = Math.max(0, st.tint.cd - dt);
        const bcx = (st.tint.x + .5) * TS, bcy = (st.tint.y + .8) * TS;
        if(st.tint.cd <= 0 && Math.hypot(px - bcx, py - bcy) < 24){
          st.tint.cd = 1.2;
          for(const se of st.stones){
            if(se.note === 1) se.note = 2; else if(se.note === 2) se.note = 1;
          }
          if(window.hudTone) hudTone(420, .25, 'triangle', .11, -120);
          if(window.toast) toast('调色花一转 —— 红的蓝的换了个个儿');
        }
      }
    }
    /* 怪物 / boss */
    if(window.ruinMobsUpdate) window.ruinMobsUpdate(scene, st, dt);
    lastPX = px; lastPY = py;
  }

  /* 能不能把石块推到这一格：
   * 地形（# ~ | ^）硬挡；藤门关着挡；别的石块挡。
   * 音符砖不挡——它是贴在地上的，石块正好可以压上去（压住四色石那道谜）。 */
  function canPush(st, x, y){
    const def = st.def;
    if(y < 0 || y >= def.map.length) return false;
    const ch = def.map[y][x];
    if(!ch || ch === '#' || ch === '~' || ch === '|' || ch === '^') return false;
    if(st.blocks.some(function(b){ return b.x === x && b.y === y; })) return false;
    if(st.gates.some(function(g){ return g.x === x && g.y === y; })) return false;
    return true;
  }

  /* J：拍花苞 / 开宝箱 */
  function press(scene, px, py){
    const st = state(scene); if(!st) return false;
    /* 花苞可能被栏杆围在里侧，够不到——半径放大到 1.7 格，隔着栏杆也能拍开 */
    const near = function(o, r){ return Math.hypot((o.x + .5) * TS - px, (o.y + .8) * TS - py) < (r || 104); };
    for(const b of st.buds){
      if(b.on || !near(b)) continue;
      b.on = true;
      let n = 0;
      if(b.target === 'all'){
        /* 种子长出来的花苞：点亮全房 + 若在荆棘女王房，顺手震碎女王一层护盾 */
        for(const s of st.stones) if(!s.lit){ s.lit = true; n++; }
        if(window.ruinBossBudHit) window.ruinBossBudHit(st);
      } else {
        /* 普通花苞：只点亮「离它最近的那块熄灭石」（Claude 的第 2 条） */
        const want = ({ r:'red', b:'blue', g:'green', p:'pink' })[b.target];
        let best = null, bd = 1e9;
        for(const s of st.stones){
          if(s.lit) continue;
          if(want && COLOR[s.note] !== want) continue;
          const d = Math.hypot(s.x - b.x, s.y - b.y);
          if(d < bd){ bd = d; best = s; }
        }
        if(!best) for(const s of st.stones){     /* 没有目标颜色就退而求其次：最近的一块 */
          if(s.lit) continue;
          const d = Math.hypot(s.x - b.x, s.y - b.y);
          if(d < bd){ bd = d; best = s; }
        }
        if(best){ best.lit = true; n = 1; }
      }
      if(window.hudTone) hudTone(660, .25, 'triangle', .1, 260);
      if(window.toast) toast(n ? '花苞绽开了' : '花苞绽开了，好像没什么反应');
      return true;
    }
    /* 松土：手上有花种就种下 */
    for(const so of st.soil){
      if(so.grown || !near(so, 60)) continue;
      if(window.ruinSeeds && window.ruinSeeds() > 0){
        if(window.ruinSeed) window.ruinSeed(-1);
        so.grown = true; so.growT = 1;
        if(window.toast) toast('把花种种下了……');
        return true;
      }
    }
    /* 拉杆（第171轮：交互半径放宽到 68，斜角按 J 也能顺手拉动） */
    for(const lv of st.levers){
      if(!near(lv, 68)) continue;
      lv.on = !lv.on;
      if(window.hudTone) hudTone(lv.on ? 620 : 300, .18, 'square', .1);
      if(window.toast) toast(lv.on ? '机关响动了' : '拉杆复位了');
      return true;
    }
    /* 守像碎了以后，它原地开一个往深层的洞 */
    if(st.scene === 'ruin7' && window.ruinCleared && window.ruinCleared('ruin7')){
      for(let y = 0; y < st.def.map.length; y++) for(let x = 0; x < st.def.map[y].length; x++){
        if(st.def.map[y][x] !== 'X') continue;
        const dx = (x + .5) * TS - px, dy = (y + .8) * TS - py;
        if(Math.hypot(dx, dy) < 52 && window.ruinGoScene){
          if(window.toast) toast('走进荆棘回廊（深层）');
          window.ruinGoScene('ruin8', null);
          return true;
        }
      }
    }
    if(st.chest && !st.chest.open && near(st.chest, 48)){
      st.chest.open = true;
      if(window.hudTone) hudTone(880, .3, 'sine', .12, 240);
      if(window.echoGrant) window.echoGrant();
      return true;
    }
    /* 第168轮：探索成长宝石宝箱 */
    if(st.gemChest && !st.gemChest.open && near(st.gemChest, 52)){
      st.gemChest.open = true;
      if(window.hudTone) hudTone(880, .32, 'triangle', .13, 300);
      if(window.ruinGrantGem) window.ruinGrantGem(st.scene, st.gemChest.kind, st.gemChest.count, st.gemChest.label);
      return true;
    }
    /* 第168轮：靠近石碑按 J 阅读碑文 */
    if(st.def.tablet && near(st.def.tablet, 72)){
      if(window.hudTone) hudTone(520, .14, 'sine', .08);
      if(window.toast) toast('📜 石碑：' + String(st.def.tablet.text || '').replace(/\|/g, ' '));
      return true;
    }
    return false;
  }

  /* ---------------- 画：所有动态的东西 ---------------- */
  function draw(ctx, scene, cx, cy, ox, oy){
    const st = state(scene); if(!st) return;
    const X = function(x){ return x * TS - cx + ox; };
    const Y = function(y){ return y * TS - cy + oy; };

    /* 深渊里飘的花瓣（跟主城那套一致，很轻） */
    for(let y = 0; y < st.def.map.length; y++) for(let x = 0; x < st.def.map[y].length; x++){
      if(st.def.map[y][x] !== '~') continue;
      const px = X(x), py = Y(y);
      if(px < -50 || py < -50 || px > 530 || py > 320) continue;
      ctx.save(); ctx.globalAlpha = .18;
      ctx.fillStyle = ['#f0b6cc','#e8d2a8','#cbb6e8'][(x + y) % 3];
      const t = (performance.now() / 900 + x * .3 + y * .5) % 1;
      ctx.beginPath(); ctx.ellipse(px + 12 + x % 20, py + 8 + t * 40, 2.4, 1.4, t * 3, 0, 7); ctx.fill();
      ctx.restore();
    }

    /* 第169轮：出入口（S 回上一间 / D 去下一间）地面发光门槛与方向箭头，让回去的路一目了然 */
    const mapRows = st.def.map, mapH = mapRows.length, mapW = mapRows[0].length;
    const pulse = 0.55 + 0.35 * Math.sin(performance.now() / 380);
    for(let y = 0; y < mapH; y++) for(let x = 0; x < mapW; x++){
      const ch = mapRows[y][x];
      if(ch !== 'S' && ch !== 'D') continue;
      const sx = X(x), sy = Y(y), cx2 = sx + TS / 2, cy2 = sy + TS / 2;
      const isBack = ch === 'S';
      const solidAt = function(ax, ay){
        if(ax < 0 || ay < 0 || ax >= mapW || ay >= mapH) return true;
        const c2 = mapRows[ay][ax];
        return c2 === '#' || c2 === '~';
      };
      let dir = isBack ? 'left' : 'right';
      if(x === 0) dir = 'left';
      else if(x === mapW - 1) dir = 'right';
      else if(y === 0) dir = 'up';
      else if(y === mapH - 1) dir = 'down';
      else if(solidAt(x - 1, y) && solidAt(x + 1, y)){
        dir = solidAt(x, y - 1) ? 'up' : 'down';
      } else if(solidAt(x, y - 1) && solidAt(x, y + 1)){
        dir = solidAt(x - 1, y) ? 'left' : 'right';
      }
      ctx.save();
      /* 发光石门门槛地垫 */
      const g = ctx.createRadialGradient(cx2, cy2, 4, cx2, cy2, TS * 0.58);
      if(isBack){
        g.addColorStop(0, 'rgba(150, 215, 255, ' + (0.34 * pulse) + ')');
        g.addColorStop(1, 'rgba(120, 180, 255, 0)');
      } else {
        g.addColorStop(0, 'rgba(255, 224, 130, ' + (0.42 * pulse) + ')');
        g.addColorStop(1, 'rgba(255, 200, 90, 0)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(sx, sy, TS, TS);
      /* 门框暗阴影边条 + 方向三角 */
      ctx.strokeStyle = isBack ? 'rgba(170,226,255,' + (0.72 * pulse) + ')' : 'rgba(255,230,145,' + (0.82 * pulse) + ')';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const bob = Math.sin(performance.now() / 280) * 2.5;
      ctx.beginPath();
      if(dir === 'left'){
        ctx.moveTo(cx2 + 3 + bob, cy2 - 7); ctx.lineTo(cx2 - 5 + bob, cy2); ctx.lineTo(cx2 + 3 + bob, cy2 + 7);
      } else if(dir === 'right'){
        ctx.moveTo(cx2 - 3 - bob, cy2 - 7); ctx.lineTo(cx2 + 5 - bob, cy2); ctx.lineTo(cx2 - 3 - bob, cy2 + 7);
      } else if(dir === 'up'){
        ctx.moveTo(cx2 - 7, cy2 + 3 + bob); ctx.lineTo(cx2, cy2 - 5 + bob); ctx.lineTo(cx2 + 7, cy2 + 3 + bob);
      } else {
        ctx.moveTo(cx2 - 7, cy2 - 3 - bob); ctx.lineTo(cx2, cy2 + 5 - bob); ctx.lineTo(cx2 + 7, cy2 - 3 - bob);
      }
      ctx.stroke();
      ctx.restore();
    }

    /* 松土最先画（第169轮修复：确保种出来的花苞长在松土花圃里面，而不是被松土盖住！） */
    for(const so of st.soil || []){
      const im = window.RUIN_NIMG ? window.RUIN_NIMG('n_soil') : null;
      if(im){
        ctx.save(); ctx.imageSmoothingEnabled = true;
        ctx.drawImage(im, Math.round(X(so.x) + 2), Math.round(Y(so.y) + 4), TS - 4, TS - 4);
        if(so.grown && so.growT > 0){
          const g = 1 - so.growT;
          ctx.fillStyle = 'rgba(130,240,140,.75)';
          ctx.beginPath(); ctx.arc(X(so.x) + TS/2, Y(so.y) + TS/2, 5 + g * 8, 0, 7); ctx.fill();
        }
        ctx.restore();
        continue;
      }
      const px = X(so.x) + TS/2, py = Y(so.y) + TS - 4;
      ctx.fillStyle = so.grown ? 'rgba(96,72,44,.55)' : 'rgba(110,82,50,.8)';
      rr(ctx, px - 18, py - 12, 36, 16, 5); ctx.fill();
    }

    /* 莲花踏板 */
    for(const p of st.plates){
      const px = X(p.x) + TS / 2, py = Y(p.y) + TS - 6;
      blit(ctx, p.down ? 'plate_on' : 'plate_off', px, py, 44, 44);
    }
    /* 花开踏板 */
    if(st.pedal){
      const px = X(st.pedal.x) + TS / 2, py = Y(st.pedal.y) + TS - 6;
      const k = st.timer / st.timerMax;
      blit(ctx, !st.timer ? 'pedal0' : (k > .66 ? 'pedal2' : 'pedal1'), px, py, 50, 42);
    }
    /* 花苞 */
    for(const b of st.buds){
      const px = X(b.x) + TS / 2, py = Y(b.y) + TS - 4;
      blit(ctx, b.on ? 'bud_open' : 'bud_closed', px, py, 46, 46);
    }
    /* 藤门（第170轮：自动识别横/竖朝向，竖墙/竖栏杆里的门换用竖向侧视门！） */
    const isBarrier = function(ax, ay){
      if(ay < 0 || ay >= mapH || ax < 0 || ax >= mapW) return false;
      const c2 = mapRows[ay][ax];
      return c2 === '#' || c2 === '|';
    };
    for(const g of st.gates){
      /* 第171轮：仅当上下两侧都是墙/石栏时才用竖向侧视门（如 ruin11）；
       * 像 ruin15 那样上方是绿石、下方是墙的独立藤门改用花藤拱门，避免看起来像孤立石墙堵路！ */
      const vert = isBarrier(g.x, g.y - 1) && isBarrier(g.x, g.y + 1);
      if(vert){
        const vim = nImg(gateOpen(st) ? 'n_gate_v_open' : 'n_gate_v_closed');
        if(vim){
          ctx.save(); ctx.imageSmoothingEnabled = false;
          ctx.drawImage(vim, Math.round(X(g.x)), Math.round(Y(g.y)), TS, TS);
          ctx.restore();
          continue;
        }
      }
      const px = X(g.x) + TS / 2, py = Y(g.y) + TS;
      blit(ctx, gateOpen(st) ? 'gate_open' : 'gate_closed', px, py, 50, 50);
    }
    /* 单向门（第170轮：自动识别竖向墙洞，使用竖向青金符文单向门） */
    for(const o of st.oneway){
      const vert = (isBarrier(o.x, o.y - 1) || isBarrier(o.x, o.y + 1)) && !(isBarrier(o.x - 1, o.y) && isBarrier(o.x + 1, o.y));
      if(vert){
        const ov = nImg('n_oneway_v');
        if(ov){
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(ov, Math.round(X(o.x)), Math.round(Y(o.y)), TS, TS);
          /* 解谜后双向放行：叠一层柔和青光提示「已认主可双向通过」 */
          if(gateOpen(st)){
            ctx.fillStyle = 'rgba(130, 250, 220, ' + (0.16 + 0.1 * Math.sin(performance.now() / 300)) + ')';
            ctx.fillRect(Math.round(X(o.x) + 16), Math.round(Y(o.y) + 12), 16, 24);
          }
          ctx.restore();
          continue;
        }
      }
      const dm = window.RUIN_NIMG ? window.RUIN_NIMG('n_door') : null;
      if(dm) ctx.drawImage(dm, Math.round(X(o.x)), Math.round(Y(o.y) - 14), TS, 64);
      else blit(ctx, 'oneway_door', X(o.x) + TS / 2, Y(o.y) + TS - 2, 54, 41);
    }
    /* 宝箱 */
    if(st.chest){
      const px = X(st.chest.x) + TS / 2, py = Y(st.chest.y) + TS - 6;
      blit(ctx, st.chest.open ? 'chest_open' : 'chest_closed', px, py, st.chest.open ? 35 : 42, st.chest.open ? 42 : 37);
    }
    /* 第168轮：探索成长宝石宝箱 */
    if(st.gemChest){
      const gc = st.gemChest;
      const px = X(gc.x) + TS / 2, py = Y(gc.y) + TS - 6;
      if(!gc.open){
        const pulse = 0.22 + 0.14 * Math.sin(performance.now() / 320);
        ctx.save();
        ctx.fillStyle = gc.kind === 'hp' ? 'rgba(255,107,138,' + pulse + ')' : 'rgba(79,207,143,' + pulse + ')';
        ctx.beginPath(); ctx.ellipse(px, py - 8, 22, 12, 0, 0, 7); ctx.fill();
        ctx.restore();
      }
      blit(ctx, gc.open ? 'chest_open' : 'chest_closed', px, py, gc.open ? 35 : 42, gc.open ? 42 : 37);
    }
    /* ---- 深层：方板 / 调色花 / 拉杆 / 洞口 / 荆棘（松土已提前至花苞之前绘制） ---- */
    for(const pp of st.pPlates || []){
      const px = X(pp.x), py = Y(pp.y);
      const im = window.RUIN_NIMG ? window.RUIN_NIMG(pp.down ? 'n_plate1' : 'n_plate0') : null;
      if(im){ ctx.drawImage(im, Math.round(px), Math.round(py), TS, TS); continue; }
      const cx2 = px + TS/2, cy2 = py + TS - 5;
      ctx.fillStyle = pp.down ? '#8f8a76' : '#b3ad96';
      rr(ctx, cx2 - 14, cy2 - (pp.down ? 6 : 9), 28, 9, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(60,54,44,.8)'; ctx.lineWidth = 1;
      rr(ctx, cx2 - 14, cy2 - (pp.down ? 6 : 9), 28, 9, 4); ctx.stroke();
    }
    if(st.tint){
      const timg = window.RUIN_NIMG ? window.RUIN_NIMG(st.tint.cd > .6 ? 'mob_tint1' : 'mob_tint0') : null;
      if(timg){
        ctx.drawImage(timg, Math.round(X(st.tint.x)), Math.round(Y(st.tint.y)), TS, TS);
      } else {
      const px = X(st.tint.x) + TS/2, py = Y(st.tint.y) + TS - 8;
      for(let i = 0; i < 6; i++){
        const a = i * Math.PI/3 + performance.now()/900;
        ctx.fillStyle = i % 2 ? 'rgba(232,84,107,.75)' : 'rgba(90,169,230,.75)';
        ctx.beginPath(); ctx.ellipse(px + Math.cos(a)*10, py + Math.sin(a)*6, 7, 4.4, a, 0, 7); ctx.fill();
      }
      }
    }
    for(const lv of st.levers || []){
      const limg = window.RUIN_NIMG ? window.RUIN_NIMG(lv.on ? 'mob_lever1' : 'mob_lever0') : null;
      if(limg){ ctx.drawImage(limg, Math.round(X(lv.x)), Math.round(Y(lv.y)), TS, TS); }
      else {
        const px = X(lv.x) + TS/2, py = Y(lv.y) + TS - 4;
        ctx.fillStyle = '#6b6152'; rr(ctx, px - 7, py - 12, 14, 12, 3); ctx.fill();
        ctx.strokeStyle = '#d9b96a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(px, py - 12); ctx.lineTo(px + (lv.on ? 9 : -9), py - 26); ctx.stroke();
      }
      if(!lv.on){
        const lx = X(lv.x) + TS / 2, ly = Y(lv.y) + 6 + Math.sin(performance.now() / 320) * 2;
        ctx.save();
        ctx.fillStyle = 'rgba(20, 14, 28, .78)';
        rr(ctx, lx - 22, ly - 11, 44, 13, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 224, 130, .75)'; ctx.lineWidth = 1;
        rr(ctx, lx - 22, ly - 11, 44, 13, 5); ctx.stroke();
        ctx.font = 'bold 7.5px "NekoRound","Microsoft YaHei",sans-serif';
        ctx.fillStyle = '#ffe99c'; ctx.textAlign = 'center';
        ctx.fillText('拉杆 [J]', lx, ly - 2);
        ctx.restore();
      }
    }
    if(st.hole){
      const himg = window.RUIN_NIMG ? window.RUIN_NIMG('mob_hole') : null;
      if(himg){ ctx.drawImage(himg, Math.round(X(st.hole.x)), Math.round(Y(st.hole.y)), TS, TS); }
      else {
        const px = X(st.hole.x) + TS/2, py = Y(st.hole.y) + TS - 6;
        ctx.fillStyle = '#120e18';
        ctx.beginPath(); ctx.ellipse(px, py, 18, 12, 0, 0, 7); ctx.fill();
      }
    }
    for(const th of st.thorns || []){
      const px = X(th.x), py = Y(th.y);
      const tim = window.RUIN_NIMG ? window.RUIN_NIMG('n_thorn') : null;
      if(tim){ ctx.drawImage(tim, Math.round(px), Math.round(py), TS + 1, TS + 1); continue; }
      ctx.fillStyle = 'rgba(44,56,34,.42)'; ctx.fillRect(px, py, TS, TS);
      ctx.strokeStyle = 'rgba(120,150,90,.55)'; ctx.lineWidth = 1.2;
      for(let k = 0; k < 3; k++){
        const bx = px + 10 + k * 14, by = py + TS - 5;
        ctx.beginPath(); ctx.moveTo(bx - 5, by); ctx.lineTo(bx, by - 11); ctx.lineTo(bx + 5, by); ctx.stroke();
      }
    }
    /* 花种（第168轮：发光嫩绿金边花种新素材 + 轻浮动画） */
    for(const sd of st.seeds || []){
      const cx2 = X(sd.x) + TS/2, cy2 = Y(sd.y) + TS/2;
      const bob = Math.sin(performance.now() / 240 + sd.x) * 2.5;
      const sim = window.RUIN_NIMG ? window.RUIN_NIMG('n_seed') : null;
      ctx.save();
      ctx.fillStyle = 'rgba(255,236,130,.28)';
      ctx.beginPath(); ctx.ellipse(cx2, cy2 + 8, 12, 6, 0, 0, 7); ctx.fill();
      if(sim){
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sim, Math.round(cx2 - 14), Math.round(cy2 - 16 + bob), 28, 28);
      } else {
        ctx.fillStyle = '#8a6a44'; ctx.beginPath(); ctx.ellipse(cx2, cy2 + bob, 5, 6.5, .3, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
    /* 石块最后画：压在踏板 / 红石 / 机关上面，一眼看得出「它压住了什么」 */
    for(const b of st.blocks){
      const bx = (b.px == null) ? b.x : b.px, by = (b.py == null) ? b.y : b.py;
      const px = X(bx) + TS / 2, py = Y(by) + TS - 2;
      blit(ctx, 'block', px, py, 54, 58);
    }
    /* 守像倒下的位置：往深层的洞口（第168轮：用透明底古石阶梯洞口新素材） */
    if(st.scene === 'ruin7' && window.ruinCleared && window.ruinCleared('ruin7')){
      for(let y = 0; y < st.def.map.length; y++) for(let x = 0; x < st.def.map[y].length; x++){
        if(st.def.map[y][x] !== 'X') continue;
        const px = X(x) + TS/2, py = Y(y) + TS/2;
        const him = window.RUIN_NIMG ? window.RUIN_NIMG('mob_hole') : null;
        if(him){
          ctx.save(); ctx.imageSmoothingEnabled = true;
          ctx.drawImage(him, Math.round(px - 28), Math.round(py - 28), 56, 56);
          ctx.restore();
        } else {
          ctx.fillStyle = 'rgba(8,6,12,.85)';
          ctx.beginPath(); ctx.ellipse(px, py + 8, 26, 14, 0, 0, 7); ctx.fill();
        }
        const bob2 = Math.sin(performance.now() / 360) * 2;
        ctx.save();
        ctx.font = 'bold 8px "NekoRound","Microsoft YaHei",sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(12,10,20,.72)';
        rr(ctx, px - 42, py - 42 + bob2, 84, 15, 6); ctx.fill();
        ctx.fillStyle = '#ffe29a'; ctx.fillText('荆棘回廊 ↓ [J]', px, py - 32 + bob2);
        ctx.restore();
      }
    }
    /* 石碑提示（第168轮：用透明底青苔符文石碑新素材 + 清晰浮空读条，不再把小字挤出边框） */
    if(st.def.tablet){
      const tb = st.def.tablet;
      const px = X(tb.x) + TS/2, py = Y(tb.y) + TS - 2;
      const stim = window.RUIN_NIMG ? window.RUIN_NIMG('n_stele') : null;
      ctx.save();
      ctx.fillStyle = 'rgba(20,16,22,.30)';
      ctx.beginPath(); ctx.ellipse(px, py, 19, 6, 0, 0, 7); ctx.fill();
      if(stim){
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(stim, Math.round(px - 22), Math.round(py - 56), 44, 58);
      } else {
        ctx.fillStyle = '#4a4438'; rr(ctx, px - 21, py - 52, 42, 52, 5); ctx.fill();
        ctx.fillStyle = '#7d7666'; rr(ctx, px - 19, py - 50, 38, 48, 4); ctx.fill();
      }
      /* 玩家靠近或在房间里时，在石碑上方显示干净半透明提示牌 */
      const lines = String(tb.text || '').split('|');
      const d2p = (st.px != null) ? Math.hypot((tb.x + .5) * TS - st.px, (tb.y + .5) * TS - st.py) : 0;
      if(d2p < 190){
        ctx.font = 'bold 7.5px "NekoRound","Microsoft YaHei",sans-serif';
        const mw = Math.max.apply(null, lines.map(function(l){ return ctx.measureText(l).width; })) + 14;
        const bh = lines.length * 11 + 8;
        const bx = Math.round(px - mw / 2), by = Math.round(py - 60 - bh);
        ctx.fillStyle = 'rgba(18,16,28,.82)';
        rr(ctx, bx, by, mw, bh, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(150,230,220,.55)'; ctx.lineWidth = 1;
        rr(ctx, bx, by, mw, bh, 5); ctx.stroke();
        ctx.fillStyle = '#eafbf8'; ctx.textAlign = 'center';
        lines.forEach(function(t, i){ ctx.fillText(t, px, by + 11 + i * 11); });
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }
    /* 怪 + 守像 */
    if(window.ruinMobsDraw) window.ruinMobsDraw(ctx, scene, st, X, Y);
  }

  /* T 键：这一间的机关整体回初始（石头亮暗、花苞、石块位置、门、宝箱、计时）。
   * HARP_CFG 里那些砖的 _ref 还指着旧对象 → 重新指到新状态，lock 才会跟着活。 */
  function reset(scene){
    if(S[scene]) delete S[scene];
    const st = state(scene);
    if(st){
      st.timer = 0; st.enterT = .6;
      const bricks = (window.HARP_CFG ? HARP_CFG.stones : []).filter(function(b){ return b.scene === scene; });
      bricks.forEach(function(br, i){ if(st.stones[i]) br._ref = st.stones[i]; });
    }
    return st;
  }

  /* 熄灭的音符砖上盖的藤蔓（本体画完砖以后调用；贴图没到就什么都不画） */
  window.RUIN_VINE = function(ctx, sx, sy){
    const im = sp('vine'); if(!im) return;
    ctx.save();
    ctx.globalAlpha *= 0.92;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(im, Math.round(sx - 21), Math.round(sy - 18), 42, 38);
    ctx.restore();
  };

  return { stonesFor, blocked, update, press, draw, state, setScene, gateOpen, reset,
           cur: function(){ return state(curScene); } };
})();
