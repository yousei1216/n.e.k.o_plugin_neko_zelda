/* 第176轮：奇怪的房间 2F（weird2）专属 Boss —— 小八
 * 设定：
 *  · 300 血，打到 <= 100 血即算通关，立刻清场进入战后对话演出
 *  · 远了飞扑攻击（leap_* 5帧 + 紫粉残影轨迹 + 落地超大三爪爆裂）
 *  · 飞扑后近了接爪子 3 连击（atk_* 5帧 + 三道弯曲紫粉爪痕，第 3 击交叉重爪）；还远就再飞扑一次
 *  · 一轮攻击后休息 1~2 秒用行走图（walk_*）调整站位；近身偶尔直接 3 连击或主动后跳扔东西
 *  · 被命中 2 次触发向攻击反方向后跳（防卡墙）并举手投掷 8 个物品（5~7 炸弹 + 1~3 龙虾抱枕）
 *  · 龙虾抱枕落地形成青绿「安全区」护罩，站在抱枕旁免疫炸弹爆炸；其余范围吃 28 点爆炸伤害
 */
'use strict';
window.HACHI_BOSS = (function(){
  const MAX_HP = 300;
  const WIN_HP = 100;
  const BOMB_BLAST_R = 64;
  const PILLOW_SAFE_R = 48;
  const DRAW_SZ = 64;   /* 128px 源帧按 64px 绘，人物实高 ~49px，与悠怡 47px 几乎完全等高 */
  const FOOT_Y = 58;

  /* ---- 第197轮：按需懒加载 16 套动作精灵表 + 炸弹 / 龙虾抱枕（只在进入奇怪的房间 2F 时才请求，避免主城退商店排队） ---- */
  const IMG = {};
  let imgsLoaded = false;
  function loadImg(k, file){
    const im = new Image();
    im.onload = function(){ im.ok = true; };
    im.src = '../assets/hachi/' + file;
    IMG[k] = im;
  }
  function ensureImgs(){
    if(imgsLoaded) return;
    imgsLoaded = true;
    ['walk','atk','leap','throw'].forEach(function(act){
      ['down','up','left','right'].forEach(function(dir){
        loadImg(act + '_' + dir, act + '_' + dir + '.webp');
      });
    });
    loadImg('pillow', 'pillow.webp');
    loadImg('bomb0', 'bomb0.webp');
    loadImg('bomb1', 'bomb1.webp');
    loadImg('bomb_hot', 'bomb_hot.webp');
  }

  function sp(k){ ensureImgs(); const im = IMG[k]; return (im && im.ok) ? im : null; }

  let H = null;          /* Boss 主状态对象 */
  let items = [];        /* 空中/地面的炸弹与龙虾抱枕 */
  let claws = [];        /* 三道弯曲爪痕特效 */
  let ghosts = [];       /* 飞扑 / 后跳紫粉残影 */
  let booms = [];        /* 爆炸火球与烟雾 */
  let parts = [];        /* 粒子火花 */

  function dirFrom(dx, dy){
    return Math.abs(dx) >= Math.abs(dy)
      ? (dx >= 0 ? 'right' : 'left')
      : (dy >= 0 ? 'down' : 'up');
  }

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

  function isBlocked(x, y){
    if(x < 42 || y < 140 || x > 438 || y > 426) return true;
    if(window.hachiBlocked) return !!window.hachiBlocked(x, y);
    return false;
  }

  function stepMove(x, y, dx, dy){
    const dist = Math.hypot(dx, dy);
    if(dist < 0.01) return [x, y];
    const steps = Math.max(1, Math.ceil(dist / 6));
    let cx = x, cy = y;
    for(let i = 0; i < steps; i++){
      const nx = cx + dx / steps, ny = cy + dy / steps;
      if(!isBlocked(nx, cy)) cx = nx;
      if(!isBlocked(cx, ny)) cy = ny;
    }
    return [cx, cy];
  }

  function spawnParticles(x, y, col, count, spd){
    for(let i = 0; i < count; i++){
      const a = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.5;
      const v = spd * (0.5 + Math.random() * 0.75);
      parts.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18,
        r: 2 + Math.random() * 2.2, col: col, t: 0, life: 0.34 + Math.random() * 0.24
      });
    }
  }

  /* 爪痕特效：弯曲 3 平行月牙爪印（flip: 1 左→右 / -1 右→左 / 0 交叉双三爪） */
  function spawnClawVfx(x, y, ang, scale, flip){
    claws.push({ x: x, y: y, ang: ang, scale: scale || 1, flip: flip == null ? 1 : flip, t: 0, dur: scale > 1.2 ? 0.38 : 0.28 });
  }

  function pushGhost(h){
    ghosts.push({
      x: h.x, y: h.y, z: h.z || 0,
      act: h.act, dir: h.dir, frame: h.frame,
      t: 0, dur: 0.26
    });
  }

  let cine = null;       /* 第180轮：剧情演出状态机（开战偷袭 / 二次飞扑 / 跳窗离场） */

  /* 初始化 / 重置小八（进入 weird2 时由宿主调用；opts.waitCutscene=true 时暂隐身待开战剧情） */
  function enter(cleared, opts){
    items = [];
    booms = []; claws = []; ghosts = []; parts = []; cine = null;
    const waitCut = !!(opts && opts.waitCutscene && !cleared);
    H = {
      x: 240, y: 218, z: 0,
      hp: cleared ? WIN_HP : MAX_HP,
      maxhp: MAX_HP,
      dispHp: cleared ? WIN_HP : MAX_HP,
      dir: 'down',
      act: 'walk',
      frame: 0,
      animT: 0,
      active: !cleared && !waitCut,
      defeated: !!cleared,
      gone: !!cleared,
      alpha: waitCut ? 0 : 1,
      scale: 1,
      state: cleared ? 'peace' : (waitCut ? 'cutscene' : 'intro'),
      stT: cleared ? 0 : 0.75,
      hitFx: 0,
      stun: 0,
      hitsSinceThrow: 0,
      throwCd: 3.5,
      leapChain: 0,
      clawStep: 0,
      clawSub: 'wind',
      clawAng: Math.PI / 2,
      clawHitDone: false,
      leapSub: 'wind',
      leapFrom: [240, 218],
      leapTo: [240, 260],
      leapHitDone: false,
      ghostT: 0,
      hopFrom: [240, 218],
      hopTo: [240, 218],
      thrownDone: false,
      repoDir: 1,
      repoAng: 0
    };
  }

  function isActive(){ return !!(H && H.active && !H.defeated); }
  function stateObj(){ return H; }

  /* 第180轮：剧情演出动作推进（对话/剧情锁期间仍可独立驱动残影、爪痕、粒子与小八动作） */
  function playAmbushStrike(px, py, onHit, onDone){
    if(!H) return;
    H.gone = false; H.active = false; H.state = 'cutscene';
    /* 小八从身后暗处突袭扑向转身开盾的悠怡，把悠怡震退至房间中央 */
    H.x = px; H.y = Math.min(434, py + 76); H.z = 16;
    H.alpha = 0.25; H.scale = 1; H.dir = 'up'; H.act = 'leap'; H.frame = 3;
    cine = {
      kind: 'ambush1', t: 0, hitDone: false,
      sx: H.x, sy: H.y, tx: px, ty: py + 24,
      backY: Math.min(404, py + 48),
      onHit: onHit, onDone: onDone
    };
  }

  function playAmbushPounce(px, py, onHit, onDone){
    if(!H) return;
    H.gone = false; H.active = false; H.state = 'cutscene';
    H.dir = 'up'; H.act = 'leap'; H.frame = 1; H.alpha = 1; H.scale = 1;
    /* 小八再次飞扑，被悠怡挡下后顺势翻跃回上方拉开距离进入战斗 */
    cine = {
      kind: 'ambush2', t: 0, hitDone: false,
      sx: H.x, sy: H.y, tx: px, ty: py + 16,
      backX: 240, backY: 196,
      onHit: onHit, onDone: onDone
    };
  }

  function playWindowEscape(onDone){
    if(!H){ if(onDone) onDone(); return; }
    H.active = false; H.defeated = true; H.gone = false; H.state = 'cutscene';
    H.hitFx = 0;
    H.alpha = 1; H.scale = 1; H.z = 0;
    cine = {
      kind: 'escape', t: 0, stage: 'run',
      sx: H.x, sy: H.y, wx: 240, wy: 152, winY: 58,
      onDone: onDone
    };
  }

  function startBattleNow(){
    if(!H) return;
    cine = null;
    H.gone = false; H.defeated = false; H.active = true;
    H.alpha = 1; H.scale = 1; H.z = 0;
    startReposition(0.65, 0.95);
  }

  function tickFX(dt){
    if(!H) return;
    /* 第198轮：对话/剧情/跳窗演出期间也继续衰减受击交叉闪光与血条缓动，避免击败小八时白色 X 特效卡住 */
    if(H.hitFx > 0) H.hitFx = Math.max(0, H.hitFx - dt * 2.6);
    H.dispHp += (H.hp - H.dispHp) * Math.min(1, dt * 8);
    for(const c of claws) c.t += dt;
    claws = claws.filter(function(c){ return c.t < c.dur; });
    for(const g of ghosts) g.t += dt;
    ghosts = ghosts.filter(function(g){ return g.t < g.dur; });
    for(const b of booms) b.t += dt;
    booms = booms.filter(function(b){ return b.t < b.dur; });
    for(const pt of parts){
      pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 120 * dt;
    }
    parts = parts.filter(function(pt){ return pt.t < pt.life; });

    if(!cine) return;
    cine.t += dt;
    if(cine.kind === 'ambush1'){
      if(cine.t < 0.28){
        const k = cine.t / 0.28;
        H.alpha = Math.min(1, 0.25 + k * 0.95);
        H.x = cine.sx + (cine.tx - cine.sx) * k;
        H.y = cine.sy + (cine.ty - cine.sy) * k;
        H.z = Math.sin(k * Math.PI) * 26;
        H.act = 'leap'; H.frame = 3;
        if(Math.floor(cine.t * 25) !== Math.floor((cine.t - dt) * 25)) pushGhost(H);
      } else if(cine.t < 0.62){
        if(!cine.hitDone){
          cine.hitDone = true;
          H.z = 0; H.act = 'atk'; H.frame = 3;
          spawnClawVfx(cine.tx, cine.ty - 14, -Math.PI / 2, 1.32, 0);
          spawnParticles(cine.tx, cine.ty - 14, '#9ce8ff', 14, 110);
          spawnParticles(cine.tx, cine.ty - 8, '#f59cff', 10, 95);
          if(window.ruinShake) window.ruinShake(0, 4.5, 0.18);
          if(window.hudTone) hudTone(520, 0.16, 'triangle', 0.11, -180);
          if(cine.onHit) cine.onHit();
        }
        const k = (cine.t - 0.28) / 0.34;
        const e = 1 - Math.pow(1 - k, 2);
        H.y = cine.ty + (cine.backY - cine.ty) * e;
        H.z = Math.sin(k * Math.PI) * 16;
        H.act = 'leap'; H.frame = 4;
      } else {
        H.z = 0; H.y = cine.backY; H.act = 'walk'; H.frame = 0; H.dir = 'up'; H.alpha = 1;
        const cb = cine.onDone; cine = null;
        if(cb) cb();
      }
    } else if(cine.kind === 'ambush2'){
      if(cine.t < 0.22){
        H.act = 'leap'; H.frame = cine.t < 0.11 ? 1 : 2;
      } else if(cine.t < 0.54){
        const k = (cine.t - 0.22) / 0.32;
        H.x = cine.sx + (cine.tx - cine.sx) * k;
        H.y = cine.sy + (cine.ty - cine.sy) * k;
        H.z = Math.sin(k * Math.PI) * 32;
        H.act = 'leap'; H.frame = 3;
        if(Math.floor(cine.t * 24) !== Math.floor((cine.t - dt) * 24)) pushGhost(H);
      } else if(cine.t < 0.90){
        if(!cine.hitDone){
          cine.hitDone = true;
          H.z = 0; H.act = 'leap'; H.frame = 4;
          spawnClawVfx(cine.tx, cine.ty - 14, -Math.PI / 2, 1.48, 0);
          spawnParticles(cine.tx, cine.ty - 14, '#9ce8ff', 16, 115);
          if(window.ruinShake) window.ruinShake(0, 5, 0.2);
          if(window.hudTone) hudTone(460, 0.18, 'sawtooth', 0.1, -160);
          if(cine.onHit) cine.onHit();
        }
        const k = (cine.t - 0.54) / 0.36;
        const e = 1 - Math.pow(1 - k, 2);
        H.x = cine.tx + (cine.backX - cine.tx) * e;
        H.y = cine.ty + (cine.backY - cine.ty) * e;
        H.z = Math.sin(k * Math.PI) * 34;
        H.dir = k < 0.5 ? 'up' : 'down';
      } else {
        H.x = cine.backX; H.y = cine.backY; H.z = 0; H.act = 'walk'; H.frame = 0; H.dir = 'down';
        const cb = cine.onDone; cine = null;
        if(cb) cb();
      }
    } else if(cine.kind === 'escape'){
      if(cine.stage === 'run'){
        const dur = 0.42;
        const k = Math.min(1, cine.t / dur);
        H.x = cine.sx + (cine.wx - cine.sx) * k;
        H.y = cine.sy + (cine.wy - cine.sy) * k;
        H.dir = 'up'; H.act = 'walk';
        H.frame = Math.floor(cine.t * 14) % 5;
        if(k >= 1){ cine.stage = 'crouch'; cine.t = 0; }
      } else if(cine.stage === 'crouch'){
        const dur = 0.24;
        H.dir = 'up'; H.act = 'leap'; H.frame = cine.t < 0.12 ? 1 : 2;
        if(cine.t >= dur){
          cine.stage = 'jump'; cine.t = 0;
          spawnParticles(H.x, H.y - 10, '#d8c4ff', 14, 90);
          if(window.hudTone) hudTone(580, 0.24, 'sine', 0.09, 260);
        }
      } else if(cine.stage === 'jump'){
        const dur = 0.56;
        const k = Math.min(1, cine.t / dur);
        const e = 1 - Math.pow(1 - k, 2);
        H.x = cine.wx;
        H.y = cine.wy + (cine.winY - cine.wy) * e;
        H.z = Math.sin(k * Math.PI) * 28;
        H.dir = 'up'; H.act = 'leap'; H.frame = 3;
        H.scale = 1 - k * 0.46;
        H.alpha = k < 0.55 ? 1 : Math.max(0, 1 - (k - 0.55) / 0.45);
        if(Math.floor(cine.t * 22) !== Math.floor((cine.t - dt) * 22)) pushGhost(H);
        if(k >= 1){
          spawnParticles(cine.wx, cine.winY + 6, '#e6f0ff', 18, 85);
          H.gone = true; H.alpha = 0; H.scale = 1; H.z = 0;
          const cb = cine.onDone; cine = null;
          if(cb) cb();
        }
      }
    }
  }

  function startReposition(minT, maxT){
    H.state = 'reposition';
    H.stT = minT + Math.random() * (maxT - minT);
    H.act = 'walk';
    H.repoDir = Math.random() < 0.5 ? 1 : -1;
    H.leapChain = 0;
  }

  function startLeap(px, py){
    H.state = 'leap';
    H.leapSub = 'wind';
    H.stT = 0.42;
    H.act = 'leap';
    H.frame = 0;
    H.dir = dirFrom(px - H.x, py - H.y);
    H.leapFrom = [H.x, H.y];
    /* 朝玩家方向扑去，最大单次扑距 165px，并按墙面碰撞截断落点 */
    const dx = px - H.x, dy = py - H.y, d = Math.hypot(dx, dy) || 1;
    const dist = Math.min(165, Math.max(48, d - 10));
    H.leapTo = stepMove(H.x, H.y, dx / d * dist, dy / d * dist);
    H.leapHitDone = false;
    H.ghostT = 0;
    if(window.hudTone) hudTone(310, 0.14, 'triangle', 0.08, 120);
  }

  function startClaw(px, py){
    H.state = 'claw';
    H.clawStep = 0;
    H.clawSub = 'wind';
    H.stT = 0.17;
    H.act = 'atk';
    H.frame = 0;
    H.clawAng = Math.atan2(py - H.y, px - H.x);
    H.dir = dirFrom(px - H.x, py - H.y);
    H.clawHitDone = false;
  }

  function startBackhop(fromX, fromY){
    H.state = 'backhop';
    H.stT = 0.34;
    H.act = 'leap';
    H.frame = 2;
    H.hitsSinceThrow = 0;
    H.throwCd = 4.2;
    /* 往攻击来源反方向后跳 ~108px，若背后靠墙则尝试 ±45°/±90° 侧滑逃逸 */
    let bx = H.x - fromX, by = H.y - fromY;
    let bd = Math.hypot(bx, by);
    if(bd < 1){ bx = 0; by = -1; bd = 1; }
    const baseAng = Math.atan2(by, bx);
    let best = [H.x, H.y], bestDist = 0;
    for(const off of [0, 0.55, -0.55, 1.15, -1.15, 1.65, -1.65]){
      const a = baseAng + off;
      const cand = stepMove(H.x, H.y, Math.cos(a) * 112, Math.sin(a) * 112);
      const dd = Math.hypot(cand[0] - H.x, cand[1] - H.y);
      if(dd > bestDist){ bestDist = dd; best = cand; }
      if(bestDist >= 84) break;
    }
    H.hopFrom = [H.x, H.y];
    H.hopTo = best;
    H.dir = dirFrom(fromX - H.x, fromY - H.y);
    H.ghostT = 0;
    H.thrownDone = false;
    if(window.hudTone) hudTone(460, 0.14, 'sine', 0.08, 160);
  }

  /* 投掷 8 个物品：5~7 个炸弹 + 1~3 个龙虾抱枕（保证抱枕在可走且可达范围内） */
  function launchBarrage(px, py){
    const pillowN = 1 + Math.floor(Math.random() * 3);   /* 1~3 个龙虾抱枕 */
    const bombN = 8 - pillowN;                           /* 5~7 个炸弹 */
    /* 收集房间内均匀网格的可走候选点 */
    const pool = [];
    for(let gy = 164; gy <= 398; gy += 36){
      for(let gx = 68; gx <= 412; gx += 40){
        if(!isBlocked(gx, gy) && !isBlocked(gx - 10, gy) && !isBlocked(gx + 10, gy)){
          pool.push([gx + (Math.random() - 0.5) * 14, gy + (Math.random() - 0.5) * 12]);
        }
      }
    }
    /* 洗牌 */
    for(let i = pool.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    const chosenPillows = [];
    /* 第 1 个龙虾抱枕：优先挑离玩家 72~155px 的可达安全位，确保公平可反应 */
    const nearPool = pool.filter(function(pt){
      const d = Math.hypot(pt[0] - px, pt[1] - py);
      return d >= 70 && d <= 165;
    });
    if(nearPool.length) chosenPillows.push(nearPool[0]);
    for(const pt of pool){
      if(chosenPillows.length >= pillowN) break;
      if(chosenPillows.every(function(c){ return Math.hypot(c[0] - pt[0], c[1] - pt[1]) >= 82; })){
        chosenPillows.push(pt);
      }
    }
    const chosenBombs = [];
    /* 先给玩家附近放 1 颗施压炸弹（但避开抱枕中心），其余均匀铺满房间 */
    const nearPlayer = pool.filter(function(pt){
      const d = Math.hypot(pt[0] - px, pt[1] - py);
      const farPil = chosenPillows.every(function(c){ return Math.hypot(c[0] - pt[0], c[1] - pt[1]) >= 58; });
      return d <= 72 && farPil;
    });
    if(nearPlayer.length) chosenBombs.push(nearPlayer[0]);
    for(const pt of pool){
      if(chosenBombs.length >= bombN) break;
      const farPil = chosenPillows.every(function(c){ return Math.hypot(c[0] - pt[0], c[1] - pt[1]) >= 54; });
      const farBmb = chosenBombs.every(function(c){ return Math.hypot(c[0] - pt[0], c[1] - pt[1]) >= 58; });
      if(farPil && farBmb) chosenBombs.push(pt);
    }
    /* 万一候选不够，放宽间距补齐到 8 个 */
    for(const pt of pool){
      if(chosenBombs.length >= bombN) break;
      if(chosenBombs.every(function(c){ return Math.hypot(c[0] - pt[0], c[1] - pt[1]) >= 34; })){
        chosenBombs.push(pt);
      }
    }
    const waveId = Date.now() + Math.random();
    let idx = 0;
    const addObj = function(kind, pt){
      const flyDur = 0.44 + (idx % 4) * 0.06;
      const spinDir = (idx % 2 === 0) ? 1 : -1;
      idx++;
      items.push({
        kind: kind, waveId: waveId,
        sx: H.x, sy: H.y - 24,
        tx: pt[0], ty: pt[1],
        x: H.x, y: H.y - 24, z: 24,
        flyT: 0, flyDur: flyDur,
        landed: false,
        settleT: 0, settleDur: 0.28,
        fuse: kind === 'bomb' ? 1.75 : 2.35,
        maxFuse: kind === 'bomb' ? 1.75 : 2.35,
        rot: Math.random() * 6.28,
        spinDir: spinDir,
        spinSpd: (kind === 'bomb' ? 12.0 : 9.2) + Math.random() * 3.5,
        restRot: (Math.random() - 0.5) * 0.42,
        dead: false
      });
    };
    chosenPillows.forEach(function(pt){ addObj('pillow', pt); });
    chosenBombs.forEach(function(pt){ addObj('bomb', pt); });
    spawnParticles(H.x, H.y - 34, '#e6b8ff', 14, 95);
    if(window.hudTone) hudTone(520, 0.22, 'triangle', 0.1, 220);
  }

  function playerInSafeZone(px, py){
    for(const it of items){
      if(it.dead || it.kind !== 'pillow' || !it.landed) continue;
      if(Math.hypot(px - it.tx, py - it.ty) <= PILLOW_SAFE_R) return true;
    }
    return false;
  }

  function triggerVictory(){
    if(!H || H.defeated) return;
    H.defeated = true;
    H.active = false;
    H.hitFx = 0;
    H.state = 'peace';
    H.act = 'walk';
    H.frame = 0;
    H.z = 0;
    H.dir = 'down';
    /* 立刻清除所有未爆炸弹与抱枕（化作轻烟，绝不在胜利后补伤） */
    for(const it of items){
      spawnParticles(it.x, it.y, '#ffe8f8', 6, 45);
    }
    items = [];
    booms = [];
    spawnParticles(H.x, H.y - 26, '#ffd8f4', 24, 115);
    if(window.hudTone) hudTone(660, 0.35, 'triangle', 0.12, 260);
    if(window.onHachiVictory) window.onHachiVictory();
  }

  /* 每帧更新 */
  function update(dt, px, py){
    if(!H) return;
    H.dispHp += (H.hp - H.dispHp) * Math.min(1, dt * 8);
    if(H.hitFx > 0) H.hitFx = Math.max(0, H.hitFx - dt * 2.6);

    /* 更新特效 */
    for(const c of claws) c.t += dt;
    claws = claws.filter(function(c){ return c.t < c.dur; });
    for(const g of ghosts) g.t += dt;
    ghosts = ghosts.filter(function(g){ return g.t < g.dur; });
    for(const b of booms) b.t += dt;
    booms = booms.filter(function(b){ return b.t < b.dur; });
    for(const pt of parts){
      pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 120 * dt;
    }
    parts = parts.filter(function(pt){ return pt.t < pt.life; });

    /* 更新炸弹与龙虾抱枕 */
    for(const it of items){
      if(it.dead) continue;
      if(!it.landed){
        it.flyT += dt;
        const k = Math.min(1, it.flyT / it.flyDur);
        it.x = it.sx + (it.tx - it.sx) * k;
        it.y = it.sy + (it.ty - it.sy) * k;
        it.z = Math.sin(k * Math.PI) * 58;
        it.rot += dt * (it.spinSpd || 10) * (it.spinDir || 1);
        if(k >= 1){
          it.landed = true; it.z = 0; it.x = it.tx; it.y = it.ty;
          it.settleT = 0;
          /* 落地瞬间把当前角度收进 (-π, π]，方便在弹跳阶段平滑滚停到自然斜角 */
          const TAU = Math.PI * 2;
          it.rot = ((it.rot % TAU) + TAU + Math.PI) % TAU - Math.PI;
          it.landRot0 = it.rot;
          spawnParticles(it.tx, it.ty, it.kind === 'pillow' ? '#8fffe0' : '#ffb88c', 5, 42);
        }
      } else {
        /* 落地后一小段旋转弹跳收尾（更活泼不生硬） */
        if(it.settleT < (it.settleDur || 0.28)){
          it.settleT = Math.min(it.settleDur || 0.28, it.settleT + dt);
          const sk = it.settleT / (it.settleDur || 0.28);
          it.z = Math.sin(sk * Math.PI) * (it.kind === 'pillow' ? 10 : 8);
          const ease = 1 - Math.pow(1 - sk, 3);
          const r0 = it.landRot0 != null ? it.landRot0 : it.rot;
          it.rot = r0 + ((it.restRot || 0) - r0) * ease;
        } else {
          it.z = 0;
        }
        it.fuse -= dt;
        if(it.fuse <= 0){
          it.dead = true;
          if(it.kind === 'bomb'){
            booms.push({ x: it.tx, y: it.ty, r: BOMB_BLAST_R, t: 0, dur: 0.42 });
            spawnParticles(it.tx, it.ty - 6, '#ff9852', 12, 110);
            if(window.ruinShake) window.ruinShake(0, 4.5, 0.22);
            if(window.hudTone) hudTone(90, 0.28, 'sawtooth', 0.11, -45);
            const dp = Math.hypot(px - it.tx, py - it.ty);
            if(dp <= BOMB_BLAST_R){
              if(playerInSafeZone(px, py)){
                if(window.ruinCombatPop) window.ruinCombatPop(px, py - 42, '免伤', 'block');
              } else if(window.ruinDamage){
                window.ruinDamage(28, null, { guardable: false });
              }
            }
          }
        }
      }
    }
    items = items.filter(function(it){ return !it.dead; });

    if(!H.active || H.defeated){
      /* 战后和平待机：面朝玩家轻微呼吸 */
      H.dir = dirFrom(px - H.x, py - H.y);
      H.act = 'walk'; H.frame = 0; H.z = 0;
      return;
    }

    /* 检查 C酱弹幕命中（C60.ST.shots） */
    if(typeof C60 !== 'undefined' && C60.ST && C60.ST.shots && C60.ST.shots.length){
      for(let i = C60.ST.shots.length - 1; i >= 0; i--){
        const sh = C60.ST.shots[i];
        if(Math.hypot(sh.x - H.x, sh.y - (H.y - 22)) < 24){
          C60.ST.shots.splice(i, 1);
          applyDamage(sh.dmg || 8, sh.x, sh.y, false);
          if(H.defeated) return;
        }
      }
    }

    if(H.throwCd > 0) H.throwCd = Math.max(0, H.throwCd - dt);
    if(H.stun > 0){
      H.stun = Math.max(0, H.stun - dt);
      H.act = 'walk'; H.frame = 0; H.z = 0;
      return;
    }

    const dx = px - H.x, dy = py - H.y, dist = Math.hypot(dx, dy);

    if(H.state === 'intro'){
      H.dir = dirFrom(dx, dy);
      H.stT -= dt;
      if(H.stT <= 0){
        if(dist > 105) startLeap(px, py);
        else startClaw(px, py);
      }
      return;
    }

    if(H.state === 'reposition'){
      H.stT -= dt;
      H.act = 'walk';
      H.animT += dt;
      H.frame = Math.floor(H.animT * 9) % 5;
      /* 围绕玩家保持 95~135px 灵巧猫步走位 */
      const angToP = Math.atan2(dy, dx);
      const tang = angToP + (Math.PI / 2) * H.repoDir;
      let mx = Math.cos(tang) * 72, my = Math.sin(tang) * 72;
      if(dist > 155){ mx += Math.cos(angToP) * 44; my += Math.sin(angToP) * 44; }
      else if(dist < 76){ mx -= Math.cos(angToP) * 52; my -= Math.sin(angToP) * 52; }
      const pos = stepMove(H.x, H.y, mx * dt, my * dt);
      H.x = pos[0]; H.y = pos[1];
      H.dir = dirFrom(dx, dy);
      if(H.stT <= 0){
        if(dist > 108){
          startLeap(px, py);
        } else if(H.throwCd <= 0 && Math.random() < 0.24){
          startBackhop(px, py);
        } else {
          startClaw(px, py);
        }
      }
      return;
    }

    if(H.state === 'leap'){
      H.act = 'leap';
      if(H.leapSub === 'wind'){
        H.stT -= dt;
        const k = 1 - Math.max(0, H.stT / 0.42);
        H.frame = k < 0.3 ? 0 : (k < 0.7 ? 1 : 2);
        if(H.stT <= 0){
          H.leapSub = 'air';
          H.stT = 0.36;
          H.frame = 3;
          if(window.hudTone) hudTone(440, 0.16, 'sawtooth', 0.08, 220);
        }
      } else if(H.leapSub === 'air'){
        H.stT -= dt;
        const k = 1 - Math.max(0, H.stT / 0.36);
        const e = 1 - Math.pow(1 - k, 2);
        H.x = H.leapFrom[0] + (H.leapTo[0] - H.leapFrom[0]) * e;
        H.y = H.leapFrom[1] + (H.leapTo[1] - H.leapFrom[1]) * e;
        H.z = Math.sin(k * Math.PI) * 34;
        H.frame = 3;
        H.ghostT -= dt;
        if(H.ghostT <= 0){ H.ghostT = 0.055; pushGhost(H); }
        if(H.stT <= 0){
          H.leapSub = 'land';
          H.stT = 0.20;
          H.z = 0; H.frame = 4;
          const pAng = Math.atan2(H.leapTo[1] - H.leapFrom[1], H.leapTo[0] - H.leapFrom[0]);
          spawnClawVfx(H.x + Math.cos(pAng) * 18, H.y - 16 + Math.sin(pAng) * 12, pAng, 1.48, 0);
          spawnParticles(H.x, H.y - 6, '#f498ff', 14, 100);
          if(window.ruinShake) window.ruinShake(Math.cos(pAng) * 4, Math.sin(pAng) * 4, 0.16);
          if(window.hudTone) hudTone(165, 0.18, 'sawtooth', 0.1, -60);
          if(!H.leapHitDone && Math.hypot(px - H.x, py - H.y) < 58){
            H.leapHitDone = true;
            const res = window.ruinDamage ? window.ruinDamage(20, null, { guardable: true, x: H.x, y: H.y, heavy: true }) : false;
            if(res === 'perfect'){
              H.stun = 1.25;
              spawnParticles(H.x, H.y - 24, '#ffe97d', 14, 95);
              startReposition(0.8, 1.0);
              return;
            }
          }
        }
      } else {
        H.stT -= dt;
        H.frame = 4;
        if(H.stT <= 0){
          /* 飞扑落地后：够近就接爪子 3 连击，还远就再扑一次（最多连扑 2 次），否则休息调站位 */
          if(dist <= 98){
            startClaw(px, py);
          } else if(H.leapChain < 1){
            H.leapChain++;
            startLeap(px, py);
          } else {
            startReposition(1.1, 1.8);
          }
        }
      }
      return;
    }

    if(H.state === 'claw'){
      H.act = 'atk';
      if(H.clawSub === 'wind'){
        H.stT -= dt;
        H.frame = H.stT > 0.08 ? 0 : 1;
        if(H.stT <= 0){
          H.clawSub = 'slash';
          H.stT = 0.20;
          H.clawHitDone = false;
          /* 每次出爪微幅朝玩家突进 */
          const pos = stepMove(H.x, H.y, Math.cos(H.clawAng) * 18, Math.sin(H.clawAng) * 18);
          H.x = pos[0]; H.y = pos[1];
          const isThird = (H.clawStep === 2);
          const flip = isThird ? 0 : (H.clawStep % 2 === 0 ? 1 : -1);
          spawnClawVfx(
            H.x + Math.cos(H.clawAng) * 26,
            H.y - 20 + Math.sin(H.clawAng) * 18,
            H.clawAng, isThird ? 1.25 : 1.0, flip
          );
          if(window.hudTone) hudTone(isThird ? 520 : 620, 0.12, 'triangle', 0.09, -260);
          /* 爪击伤害判定 */
          const hx = H.x + Math.cos(H.clawAng) * 24, hy = H.y + Math.sin(H.clawAng) * 18;
          if(Math.hypot(px - hx, py - hy) < (isThird ? 48 : 42)){
            H.clawHitDone = true;
            const res = window.ruinDamage ? window.ruinDamage(isThird ? 16 : 14, null, { guardable: true, x: H.x, y: H.y, heavy: isThird }) : false;
            if(res === 'perfect'){
              H.stun = 1.1;
              spawnParticles(H.x, H.y - 24, '#ffe97d', 12, 90);
              if(window.toast) toast('✨ 完美格挡弹开了小八的利爪！');
              startReposition(0.8, 1.1);
              return;
            }
          }
        }
      } else {
        H.stT -= dt;
        const k = 1 - Math.max(0, H.stT / 0.20);
        H.frame = k < 0.35 ? 2 : (k < 0.7 ? 3 : 4);
        if(H.stT <= 0){
          H.clawStep++;
          if(H.clawStep < 3){
            H.clawSub = 'wind';
            H.stT = 0.14;
            H.clawAng = Math.atan2(py - H.y, px - H.x);
            H.dir = dirFrom(px - H.x, py - H.y);
          } else {
            startReposition(1.2, 1.9);
          }
        }
      }
      return;
    }

    if(H.state === 'backhop'){
      H.act = 'leap';
      H.stT -= dt;
      const k = 1 - Math.max(0, H.stT / 0.34);
      const e = 1 - Math.pow(1 - k, 2);
      H.x = H.hopFrom[0] + (H.hopTo[0] - H.hopFrom[0]) * e;
      H.y = H.hopFrom[1] + (H.hopTo[1] - H.hopFrom[1]) * e;
      H.z = Math.sin(k * Math.PI) * 24;
      H.frame = k < 0.75 ? 3 : 4;
      H.ghostT -= dt;
      if(H.ghostT <= 0){ H.ghostT = 0.06; pushGhost(H); }
      if(H.stT <= 0){
        H.z = 0;
        H.state = 'throw';
        H.stT = 0.68;
        H.act = 'throw';
        H.frame = 0;
        H.dir = dirFrom(px - H.x, py - H.y);
        H.thrownDone = false;
      }
      return;
    }

    if(H.state === 'throw'){
      H.act = 'throw';
      H.stT -= dt;
      const k = 1 - Math.max(0, H.stT / 0.68);
      H.frame = Math.min(4, Math.floor(k * 5));
      if(!H.thrownDone && k >= 0.55){
        H.thrownDone = true;
        launchBarrage(px, py);
      }
      if(H.stT <= 0){
        startReposition(1.2, 1.7);
      }
      return;
    }
  }

  function applyDamage(dmg, fromX, fromY, heavy){
    if(!H || !H.active || H.defeated) return false;
    dmg = Math.max(1, Math.round(dmg || 1));
    H.hp = Math.max(0, H.hp - dmg);
    H.hitFx = 0.42;
    spawnParticles(H.x, H.y - 24, '#ffb6f0', heavy ? 12 : 8, heavy ? 95 : 75);
    if(window.ruinCombatHitFX) window.ruinCombatHitFX(H.x, H.y - 26, [255, 160, 232], !!heavy);
    if(window.ruinCombatPop) window.ruinCombatPop(H.x, H.y - 52, dmg, heavy ? 'crit' : 'normal');
    if(window.ruinShake) window.ruinShake(0, heavy ? 3.5 : 2, 0.12);
    if(window.hudTone) hudTone(720, 0.14, 'triangle', 0.1, -200);

    if(H.hp <= WIN_HP){
      triggerVictory();
      return true;
    }
    /* 被攻击命中 2 次 → 立即往攻击来源反方向后跳并投掷 8 个炸弹/龙虾抱枕 */
    H.hitsSinceThrow++;
    if(H.hitsSinceThrow >= 2 && H.state !== 'backhop' && H.state !== 'throw'){
      startBackhop(fromX, fromY);
    }
    return true;
  }

  /* 判定角度是否在挥砍弧 [a0, a1] 内（与 combat60.js swept61 一致） */
  function angleInArc(a0, a1, ang){
    if(a0 == null || a1 == null) return true;
    const span = Math.abs(a1 - a0);
    if(span >= 5.2) return true;  /* 回旋斩 360° 全覆盖 */
    const lo = Math.min(a0, a1) - 0.32, hi = Math.max(a0, a1) + 0.32;
    for(const k of [-Math.PI * 2, 0, Math.PI * 2]){
      const t = ang + k;
      if(t >= lo && t <= hi) return true;
    }
    return false;
  }

  /* 本体挥砍命中钩子（按 hitSet 一刀去重 + 扇区方向校验，脚底对齐 combat60 口径） */
  function sweep(a0, a1, reach, dmg, hitSet, px, py){
    if(!H || !H.active || H.defeated) return false;
    if(hitSet && hitSet.has('hachi_boss')) return false;
    const dx = H.x - px, dy = (H.y - py) / 0.65;
    const dist = Math.hypot(dx, dy);
    if(dist > (reach || 54) + 26) return false;
    if(dist >= 24 && !angleInArc(a0, a1, Math.atan2(dy, dx))) return false;
    if(hitSet) hitSet.add('hachi_boss');
    return applyDamage(dmg, px, py, dmg >= 16);
  }

  /* ---------------- 绘制：地面预警 / 道具 / 小八本体 / 弯曲三爪特效 / 底部血条 ---------------- */
  function drawGround(ctx, cx, cy, ox, oy){
    if(!H) return;
    const now = performance.now();
    /* 1. 飞扑红紫预警箭头与落点圈 */
    if(H.active && H.state === 'leap' && H.leapSub === 'wind'){
      const sx = H.x - cx + ox, sy = H.y - cy + oy;
      const tx = H.leapTo[0] - cx + ox, ty = H.leapTo[1] - cy + oy;
      const pulse = 0.55 + 0.35 * Math.sin(now / 50);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 108, 196, ' + pulse + ')';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(235, 92, 185, ' + (0.18 * pulse) + ')';
      ctx.beginPath(); ctx.ellipse(tx, ty, 30, 18, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    /* 2. 地面炸弹红圈 + 龙虾抱枕青绿安全区光环（第178轮：柔和低饱和淡闪烁，不刺眼） */
    for(const it of items){
      const tx = it.tx - cx + ox, ty = it.ty - cy + oy;
      if(it.kind === 'pillow'){
        const blink = 0.5 + 0.5 * Math.sin(now / 320);
        ctx.save();
        ctx.fillStyle = 'rgba(110, 245, 208, ' + (it.landed ? (0.045 + 0.055 * blink) : 0.03) + ')';
        ctx.strokeStyle = 'rgba(155, 255, 228, ' + (it.landed ? (0.20 + 0.24 * blink) : 0.14) + ')';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(tx, ty, PILLOW_SAFE_R, 0, 7); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else {
        const k = it.landed ? Math.max(0, Math.min(1, 1 - it.fuse / (it.maxFuse || 1))) : 0;
        const hot = it.landed && it.fuse < 0.45;
        const blink = 0.5 + 0.5 * Math.sin(now / (hot ? 95 : 260));
        ctx.save();
        ctx.fillStyle = hot
          ? 'rgba(255, 76, 86, ' + (0.075 + 0.075 * blink) + ')'
          : 'rgba(255, 96, 102, ' + (0.035 + 0.045 * blink) + ')';
        ctx.strokeStyle = hot
          ? 'rgba(255, 196, 146, ' + (0.34 + 0.28 * blink) + ')'
          : 'rgba(255, 128, 128, ' + (0.18 + 0.20 * blink) + ')';
        ctx.lineWidth = hot ? 1.4 : 1.1;
        ctx.beginPath(); ctx.arc(tx, ty, BOMB_BLAST_R, 0, 7); ctx.fill(); ctx.stroke();
        /* 柔和扩散进度淡影 */
        if(it.landed){
          ctx.fillStyle = 'rgba(255, 92, 98, ' + (0.045 + 0.03 * blink) + ')';
          ctx.beginPath(); ctx.arc(tx, ty, BOMB_BLAST_R * k, 0, 7); ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  function drawFrame(ctx, act, dir, frame, sx, sy, alpha, scale){
    const im = sp(act + '_' + dir) || sp('walk_' + dir) || sp('walk_down');
    if(!im) return;
    const sc = scale == null ? 1 : scale;
    const dw = DRAW_SZ * sc, fy = FOOT_Y * sc;
    ctx.save();
    if(alpha != null) ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const fx = Math.max(0, Math.min(4, frame | 0)) * 128;
    ctx.drawImage(im, fx, 0, 128, 128, Math.round(sx - dw / 2), Math.round(sy - fy), Math.round(dw), Math.round(dw));
    ctx.restore();
  }

  /* 收集 Y 排序演员（供 city_town.html 画家算法与前景蓝遮罩精准穿插） */
  function pushActors(actors, cx, cy, ox, oy){
    if(!H) return;
    const now = performance.now();
    /* 1. 道具（炸弹 / 龙虾抱枕） */
    for(const it of items){
      actors.push({
        y: it.y, fy: it.y,
        f: function(){
          const sx = it.x - cx + ox, sy = it.y - cy + oy;
          ctx_ref.save();
          /* 地面影 */
          ctx_ref.fillStyle = 'rgba(10, 6, 18, ' + (it.landed ? 0.32 : 0.18) + ')';
          ctx_ref.beginPath(); ctx_ref.ellipse(sx, sy + 2, it.kind === 'pillow' ? 14 : 11, 5, 0, 0, 7); ctx_ref.fill();
          const drawY = sy - it.z;
          const hot = it.kind === 'bomb' && it.landed && it.fuse < 0.5;
          const key = it.kind === 'pillow' ? 'pillow' : (hot ? 'bomb_hot' : ((Math.floor(now / 120) % 2) ? 'bomb1' : 'bomb0'));
          const im = sp(key);
          ctx_ref.translate(Math.round(sx), Math.round(drawY - 12));
          ctx_ref.rotate(it.rot || 0);
          const sc = hot ? (1 + 0.1 * Math.sin(now / 38)) : 1;
          const sz = (it.kind === 'pillow' ? 34 : 30) * sc;
          if(im){
            ctx_ref.imageSmoothingEnabled = true;
            ctx_ref.drawImage(im, -sz / 2, -sz / 2, sz, sz);
          }
          ctx_ref.restore();
        }
      });
    }
    /* 2. 小八本体 + 飞扑残影（跳窗离场后 H.gone=true 不再绘制本体，但仍保留残影余晖） */
    if(!H.gone || ghosts.length){
      actors.push({
        y: H.y, fy: H.y,
        f: function(){
          const sx = H.x - cx + ox, sy = H.y - cy + oy;
          /* 残影轨迹 */
          for(const g of ghosts){
            const a = Math.max(0, 1 - g.t / g.dur) * 0.45;
            drawFrame(ctx_ref, g.act, g.dir, g.frame, g.x - cx + ox, g.y - cy + oy - g.z, a, 1);
            ctx_ref.save();
            ctx_ref.globalCompositeOperation = 'lighter';
            ctx_ref.fillStyle = 'rgba(220, 128, 255, ' + (a * 0.35) + ')';
            ctx_ref.beginPath(); ctx_ref.ellipse(g.x - cx + ox, g.y - cy + oy - g.z - 22, 16, 22, 0, 0, 7); ctx_ref.fill();
            ctx_ref.restore();
          }
          if(H.gone || (H.alpha != null && H.alpha <= 0.01)) return;
          const al = H.alpha == null ? 1 : H.alpha;
          const sc = H.scale == null ? 1 : H.scale;
          /* 脚下阴影 */
          const shSc = Math.max(0.45, (1 - (H.z || 0) / 70) * sc);
          ctx_ref.save();
          ctx_ref.fillStyle = 'rgba(10, 6, 20, ' + (0.36 * al) + ')';
          ctx_ref.beginPath(); ctx_ref.ellipse(sx, sy - 2, 14 * shSc, 5 * shSc, 0, 0, 7); ctx_ref.fill();
          ctx_ref.restore();
          /* 小八角色本体 */
          drawFrame(ctx_ref, H.act, H.dir, H.frame, sx, sy - (H.z || 0), al, sc);
        /* 眩晕金星 */
        if(H.stun > 0){
          ctx_ref.save();
          ctx_ref.fillStyle = '#ffe97d';
          ctx_ref.font = 'bold 9px sans-serif'; ctx_ref.textAlign = 'center';
          for(let i = 0; i < 3; i++){
            const a = now / 220 + i * (Math.PI * 2 / 3);
            ctx_ref.fillText('★', sx + Math.cos(a) * 14, sy - 54 + Math.sin(a) * 4);
          }
          ctx_ref.restore();
        }
        /* 受击凌厉交叉闪光 */
        if(H.hitFx > 0){
          const hk = Math.min(1, H.hitFx / 0.42);
          ctx_ref.save();
          ctx_ref.globalCompositeOperation = 'lighter';
          ctx_ref.translate(sx, sy - 26);
          ctx_ref.strokeStyle = 'rgba(255, 180, 240, ' + (hk * 0.9) + ')';
          ctx_ref.lineWidth = 1.6;
          ctx_ref.beginPath(); ctx_ref.arc(0, 0, 8 + (1 - hk) * 20, 0, 7); ctx_ref.stroke();
          for(const a2 of [-0.6, 0.55]){
            ctx_ref.save(); ctx_ref.rotate(a2);
            const sl = 22 + (1 - hk) * 10, sw = Math.max(1, 3.6 * hk);
            ctx_ref.fillStyle = 'rgba(255, 245, 255, ' + (hk * 0.92) + ')';
            ctx_ref.beginPath();
            ctx_ref.moveTo(-sl, 0); ctx_ref.lineTo(0, -sw); ctx_ref.lineTo(sl, 0); ctx_ref.lineTo(0, sw);
            ctx_ref.closePath(); ctx_ref.fill();
            ctx_ref.restore();
          }
          ctx_ref.restore();
        }
      }
    });
    }
  }

  let ctx_ref = null;
  function setCtx(c){ ctx_ref = c; }

  /* 画一道弯曲的猫娘三平行爪痕 */
  function drawTripleClawArc(ctx, x, y, ang, scale, flip, k){
    const a = k < 0.2 ? (k / 0.2) : Math.max(0, 1 - (k - 0.2) / 0.8);
    const sweep = 1.45;
    const dir = flip === -1 ? -1 : 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(scale, scale);
    /* 三条平行弯曲月牙爪印：外紫、中粉白、内粉 */
    const offsets = [-9, 0, 9];
    const radii = [24, 29, 24];
    const cols = ['#d278ff', '#fff2ff', '#ff78c4'];
    for(let i = 0; i < 3; i++){
      const r = radii[i];
      const aStart = -sweep * 0.52 * dir;
      const aEnd = aStart + sweep * Math.min(1, k * 2.2) * dir;
      /* 外层发光描边 */
      ctx.strokeStyle = cols[i];
      ctx.globalAlpha = a * (i === 1 ? 0.95 : 0.78);
      ctx.lineWidth = (i === 1 ? 4.2 : 3.0) * (1 - k * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-8, offsets[i], r, aStart, aEnd, dir < 0);
      ctx.stroke();
      /* 亮白锐利刃心 */
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = a * 0.88;
      ctx.lineWidth = Math.max(0.8, 1.6 * (1 - k * 0.5));
      ctx.beginPath();
      ctx.arc(-8, offsets[i], r, aStart, aEnd, dir < 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* 最上层：弯曲三爪攻击特效 + 爆炸火球 + 粒子 + 底部小八 Boss 血条 */
  function drawTopFX(ctx, cx, cy, ox, oy){
    if(!H) return;
    /* 1. 猫娘弯曲三爪痕（flip === 0 时画交叉双三爪！） */
    for(const c of claws){
      const k = Math.min(1, c.t / c.dur);
      const sx = c.x - cx + ox, sy = c.y - cy + oy;
      if(c.flip === 0){
        drawTripleClawArc(ctx, sx, sy, c.ang - 0.32, c.scale, 1, k);
        drawTripleClawArc(ctx, sx, sy, c.ang + 0.32, c.scale, -1, k);
      } else {
        drawTripleClawArc(ctx, sx, sy, c.ang, c.scale, c.flip, k);
      }
    }
    /* 2. 炸弹卡通爆裂 */
    for(const b of booms){
      const k = Math.min(1, b.t / b.dur);
      const a = 1 - k;
      const sx = b.x - cx + ox, sy = b.y - cy + oy;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(sx, sy, 4, sx, sy, b.r * (0.55 + k * 0.55));
      gr.addColorStop(0, 'rgba(255, 252, 224, ' + (0.95 * a) + ')');
      gr.addColorStop(0.45, 'rgba(255, 136, 48, ' + (0.78 * a) + ')');
      gr.addColorStop(0.8, 'rgba(235, 48, 66, ' + (0.45 * a) + ')');
      gr.addColorStop(1, 'rgba(235, 48, 66, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(sx, sy, b.r * (0.55 + k * 0.55), 0, 7); ctx.fill();
      /* 爆炸外冲击环 */
      ctx.strokeStyle = 'rgba(255, 226, 148, ' + (0.85 * a) + ')';
      ctx.lineWidth = 3 * a;
      ctx.beginPath(); ctx.arc(sx, sy, b.r * (0.3 + k * 0.78), 0, 7); ctx.stroke();
      ctx.restore();
    }
    /* 3. 粒子火花 */
    for(const pt of parts){
      const a = Math.max(0, 1 - pt.t / pt.life);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.col;
      ctx.beginPath(); ctx.arc(pt.x - cx + ox, pt.y - cy + oy, Math.max(0.1, pt.r * a), 0, 7); ctx.fill();
      ctx.restore();
    }
  }

  /* 屏幕空间 Boss 血条（在震屏回位与暗角之后绘制，清晰不抖动） */
  function drawHud(ctx){
    if(!H || !H.active || H.defeated) return;
    const vw = 480, vh = 270;
    const bw = 236, bh = 10;
    const bx = Math.round((vw - bw) / 2), by = vh - 56;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 12, 28, 0.84)';
    rr(ctx, bx - 10, by - 16, bw + 20, bh + 22, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(232, 142, 255, 0.72)';
    ctx.lineWidth = 1;
    rr(ctx, bx - 10, by - 16, bw + 20, bh + 22, 7); ctx.stroke();

    ctx.font = 'bold 8px "NekoRound","Microsoft YaHei",sans-serif';
    ctx.fillStyle = '#fff5fc'; ctx.textAlign = 'left';
    ctx.fillText('小八', bx - 3, by - 5);

    ctx.fillStyle = 'rgba(42, 24, 48, 0.92)';
    rr(ctx, bx, by, bw, bh, 4); ctx.fill();
    const lagW = Math.max(0, Math.min(1, H.dispHp / H.maxhp)) * bw;
    ctx.fillStyle = 'rgba(255, 224, 200, 0.72)';
    if(lagW > 1){ rr(ctx, bx, by, lagW, bh, 4); ctx.fill(); }
    const hpW = Math.max(0, Math.min(1, H.hp / H.maxhp)) * bw;
    const grd = ctx.createLinearGradient(bx, by, bx + bw, by);
    grd.addColorStop(0, '#a864ff'); grd.addColorStop(0.55, '#ff6ec4'); grd.addColorStop(1, '#ff98b8');
    ctx.fillStyle = grd;
    if(hpW > 1){ rr(ctx, bx, by, hpW, bh, 4); ctx.fill(); }
    /* 100 血胜负标线 */
    const markX = Math.round(bx + (WIN_HP / H.maxhp) * bw);
    ctx.strokeStyle = '#ffe97d'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(markX, by - 1); ctx.lineTo(markX, by + bh + 1); ctx.stroke();

    ctx.font = 'bold 7px "NekoRound","Microsoft YaHei",sans-serif';
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.fillText(Math.max(0, Math.round(H.hp)) + ' / ' + H.maxhp, bx + bw / 2, by + 7.5);
    ctx.restore();
  }

  /* 第178轮：把小八注册进通用敌对锁定表（Q 锁定 / Tab 切换 / C酱弹幕追踪） */
  window.NEKO_LOCK_PROVIDERS = window.NEKO_LOCK_PROVIDERS || [];
  window.NEKO_LOCK_PROVIDERS.push(function(scene){
    if(scene !== 'weird2' || !H || !H.active || H.defeated) return [];
    return [{
      id: 'hachi_boss', name: '小八',
      x: H.x, y: H.y, z: H.z || 0, foot: 50,
      lockRange: 320, breakRange: 380, shotR: 24,
      onShot: function(dmg, sh){ return applyDamage(dmg, sh.x, sh.y, false); }
    }];
  });

  return {
    enter, update, tickFX, sweep, applyDamage,
    playAmbushStrike, playAmbushPounce, playWindowEscape, startBattleNow,
    drawGround, pushActors, setCtx, drawTopFX, drawHud,
    isActive, state: stateObj,
    get items(){ return items; },
    get claws(){ return claws; },
    WIN_HP, MAX_HP
  };
})();
