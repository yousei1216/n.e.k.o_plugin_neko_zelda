/* 花苑遗迹·深层：怪物模块（A2160 第五节的落地版）
   坐标一律用格子坐标（可带小数）；画的时候乘 cell。
   贴图还没到之前按类型画成会动的小剪影，逻辑先跑通。
   用法：
     NekoMobs.spawn('bee', 3, 6, { path:[[3,6],[11,6],[11,1],[3,1]] });
     NekoMobs.update(W, dt);  NekoMobs.draw(ctx, W, cell, ox, oy);
     NekoMobs.hit(W, x, y);  NekoMobs.checkTarget(W, stone);  NekoMobs.stomp(W, stone);
*/
'use strict';
const MOB_CFG = {
  /* 第171轮：按悠怡初始剑攻 10（满饱食 12 / 回旋斩 20）重新定档地牢小怪血量：
   * 花蜂 25（2~3 刀）、藤蔓怪 38（3~4 刀，或传送落地一脚踩扁！）、孢子菇 15（清雾机关一刀清）、偷石精 30（3 刀）。 */
  bee:    { hp:25, speed:2.2, dmg:18, flies:true,  color:'#f5c542', stompable:true,  r:.34 },
  vine:   { hp:38, speed:0.8, dmg:25, flies:false, color:'#4caf50', stompable:true,  r:.26 },
  sentry: { hp:Infinity, view:5, fov:50, turnEvery:2.5, color:'#9e9e9e', stompable:false, r:.4, dmg:30 },
  shroom: { hp:15, fogR:2.4, fogTime:0.6, color:'#ba68c8', stompable:false, r:.32, dmg:20 },
  thief:  { hp:30, speed:2.6, color:'#ff8a65', stompable:true,  r:.32, dmg:20 },
  hurtCooldown: 1.0,
  touchDist: 0.62
};

const NekoMobs = (function(){
  let mobs = [], fogs = [], hurtCd = 0, uidSeq = 0;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function spawn(type, x, y, opt){
    const c = MOB_CFG[type]; if(!c) return null;
    const m = Object.assign({ _uid: ++uidSeq, type, x, y, hp: c.hp, t: 0, state:'idle', hitFx: 0 }, opt || {});
    if(type === 'sentry') m.dir = (opt && opt.dir != null) ? opt.dir : 90;
    if(type === 'bee'){ m.path = (opt && opt.path) || [[x, y]]; m.pi = 0; m.dir = 'down'; }
    mobs.push(m);
    return m;
  }
  function clear(){ mobs = []; fogs = []; hurtCd = 0; }

  /* 第176轮：统一改用 Math.floor（格子范围 [tx, tx+1)，旧版 Math.round 会把中心 0.5 错判到下一格！）
   * 并加身体边缘 4 探针（±0.26），彻底杜绝小怪卡进墙/石栏/深渊里！ */
  function cellBlocked(W, gx, gy, flies){
    return W.isWall(gx, gy) || (!flies && W.isPit(gx, gy));
  }
  function blocked(W, x, y, flies){
    const r = 0.26;
    if(cellBlocked(W, Math.floor(x), Math.floor(y), flies)) return true;
    if(cellBlocked(W, Math.floor(x - r), Math.floor(y), flies)) return true;
    if(cellBlocked(W, Math.floor(x + r), Math.floor(y), flies)) return true;
    if(cellBlocked(W, Math.floor(x), Math.floor(y - r), flies)) return true;
    if(cellBlocked(W, Math.floor(x), Math.floor(y + r), flies)) return true;
    return false;
  }
  /* 螺旋找最近的可站格子中心（防止召唤/击退落入墙壁或深渊） */
  function findSafePos(W, x, y, flies){
    if(!blocked(W, x, y, flies)) return [x, y];
    const bx = Math.floor(x), by = Math.floor(y);
    for(let rad = 0; rad <= 6; rad++){
      let best = null, bd = 1e9;
      for(let dy = -rad; dy <= rad; dy++) for(let dx = -rad; dx <= rad; dx++){
        if(rad > 0 && Math.abs(dx) < rad && Math.abs(dy) < rad) continue;
        const cx = bx + dx + 0.5, cy = by + dy + 0.5;
        if(cx < 1 || cy < 1 || cx > 14 || cy > 8) continue;
        if(!blocked(W, cx, cy, flies)){
          const d = Math.hypot(cx - x, cy - y);
          if(d < bd){ bd = d; best = [cx, cy]; }
        }
      }
      if(best) return best;
    }
    return [x, y];
  }
  function moveToward(W, m, tx, ty, dt){
    const c = MOB_CFG[m.type], step = c.speed * dt;
    const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
    if(d < 0.06) return true;
    const nx = m.x + dx / d * Math.min(step, d), ny = m.y + dy / d * Math.min(step, d);
    if(Math.abs(dx) > Math.abs(dy)) m.dir = dx > 0 ? 'right' : 'left';
    else if(Math.abs(dy) > 0.01) m.dir = dy > 0 ? 'down' : 'up';
    if(!blocked(W, nx, m.y, c.flies)) m.x = nx;
    if(!blocked(W, m.x, ny, c.flies)) m.y = ny;
    return Math.hypot(tx - m.x, ty - m.y) < 0.08;
  }
  function lineOfSight(W, a, b){
    const d = dist(a, b), n = Math.ceil(d * 4);
    for(let i = 1; i < n; i++){
      const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
      if(W.isWall(Math.floor(x), Math.floor(y))) return false;
    }
    return true;
  }

  const AI = {
    bee(W, m, dt){
      const p = m.path[m.pi] || m.path[0];
      if(moveToward(W, m, p[0], p[1], dt)) m.pi = (m.pi + 1) % m.path.length;
    },
    vine(W, m, dt){
      if(m.retreat > 0){ m.retreat -= dt; return; }
      if(m.state === 'sit') return;
      let best = null, bd = 1e9;
      for(const s of W.stones){
        if(!s.lit || (s.occupant && s.occupant !== m)) continue;
        const d = dist(m, s);
        if(d < bd){ bd = d; best = s; }
      }
      if(!best) return;
      if(moveToward(W, m, best.x + .5, best.y + .5, dt)){
        m.state = 'sit'; best.occupant = m; m.seat = best;
      }
    },
    sentry(W, m, dt){
      m.t += dt;
      const c = MOB_CFG.sentry;
      if(m.t >= c.turnEvery){ m.t = 0; m.dir = (m.dir + 90) % 360; }
      if(W.player.justTeleported) return;         /* 传送那一帧看不见 */
      const p = W.player, d = dist(m, p);
      if(d > c.view || m.cool > 0) return;
      const ang = Math.atan2(p.y - m.y, p.x - m.x) * 180 / Math.PI;
      let diff = Math.abs(((ang - m.dir) % 360 + 540) % 360 - 180);
      if(diff <= c.fov / 2 && lineOfSight(W, m, p)){
        m.cool = 4;
        W.alarm();
        W.toast('被石像哨兵看到了！');
      }
    },
    shroom(){},
    thief(W, m, dt){
      if(m.state === 'idle'){
        if(W.white.placed && dist(m, W.white) < 7) m.state = 'go';
        return;
      }
      if(m.state === 'go'){
        if(!W.white.placed){ m.state = 'idle'; return; }
        if(moveToward(W, m, W.white.x, W.white.y, dt)){
          W.white.placed = false; m.state = 'carry';
          W.white.carrier = m;
          W.toast('白石被偷石精扛走了！');
        }
        return;
      }
      if(m.state === 'carry'){
        const h = W.exitHole || { x: m.x, y: m.y };
        if(moveToward(W, m, h.x, h.y, dt)){
          m.dead = true; W.white.carrier = null;
          W.toast('它钻进洞里了…… 按 R 重来');
          W.onWhiteLost && W.onWhiteLost();
        }
      }
    }
  };

  function update(W, dt){
    hurtCd = Math.max(0, hurtCd - dt);
    for(const m of mobs){
      if(m.dead) continue;
      if(m.hitFx > 0) m.hitFx -= dt;
      if(m.atkFx > 0) m.atkFx -= dt;
      if(m.cool > 0) m.cool = Math.max(0, m.cool - dt);
      const c = MOB_CFG[m.type];
      /* 第176轮：每帧防卡墙兜底——若召唤或受击导致小怪处于墙/栏杆/深渊格，立刻弹出到最近可走格中心 */
      if(m.type !== 'sentry' && blocked(W, m.x, m.y, c.flies)){
        const sp2 = findSafePos(W, m.x, m.y, c.flies);
        m.x = sp2[0]; m.y = sp2[1];
      }
      AI[m.type] && AI[m.type](W, m, dt);
      if(c.dmg && hurtCd === 0 && dist(m, W.player) < MOB_CFG.touchDist){
        W.hurt(c.dmg); hurtCd = MOB_CFG.hurtCooldown;
        m.atkFx = 0.28;
      }
    }
    for(const f of fogs) f.t -= dt;
    fogs = fogs.filter(f => f.t > 0);
    mobs = mobs.filter(m => !m.dead || m.fadeT > 0);
    for(const m of mobs) if(m.dead && m.fadeT > 0) m.fadeT -= dt;
  }

  function kill(W, m){
    m.dead = true; m.fadeT = 0.35;
    if(W.onMobKill) W.onMobKill(m);
    if(m.seat){ m.seat.occupant = null; m.seat = null; }
    if(m.type === 'bee' && W.dropItem) W.dropItem('seed', m.x, m.y);
    if(m.type === 'thief' && m.state === 'carry' && W.white){
      W.white.x = Math.round(m.x); W.white.y = Math.round(m.y);
      W.white.placed = true; W.white.carrier = null;
      W.toast('白石掉下来了');
    }
  }

  function hit(W, x, y, dmg, radius, hitSet){
    dmg = dmg || 1; radius = radius || 0.75;
    let any = false;
    for(const m of mobs){
      if(m.dead || Math.hypot(m.x - x, m.y - y) > radius) continue;
      if(hitSet){
        const hk = 'rm_' + m._uid;
        if(hitSet.has(hk)) continue;
        hitSet.add(hk);
      }
      any = true;
      if(m.type === 'shroom'){
        /* 第169轮：砍死孢子菇后只播 0.55 秒纯视觉消散烟（不再锁吹琴，彻底根治永久隐形雾！） */
        fogs.push({ x: m.x, y: m.y, r: MOB_CFG.shroom.fogR, t: 0.55, maxT: 0.55, visualOnly: true });
        m.dead = true; m.fadeT = 0.3;
        if(W.toast) W.toast('🍄 孢子菇被清掉了，周围紫雾散开！');
        continue;
      }
      if(m.hp === Infinity){ m.hitFx = .2; continue; }
      m.hp -= dmg; m.hitFx = .3;
      if(m.type === 'vine' && m.hp > 0){
        m.retreat = 2;
        if(m.seat){ m.seat.occupant = null; m.seat = null; m.state = 'idle'; }
        /* 第176轮：按受击反方向分段检测击退，遇墙/深渊即停，彻底根治把藤蔓怪打进墙里！ */
        const c2 = MOB_CFG[m.type];
        const kdx = m.x - x, kdy = m.y - y, kd = Math.hypot(kdx, kdy) || 1;
        const ux = kdx / kd, uy = kdy / kd;
        for(let step = 0; step < 5; step++){
          const nx = m.x + ux * 0.11, ny = m.y + uy * 0.11;
          if(!blocked(W, nx, m.y, c2.flies)) m.x = nx;
          if(!blocked(W, m.x, ny, c2.flies)) m.y = ny;
        }
      }
      if(m.hp <= 0) kill(W, m);
    }
    return any;
  }

  function checkTarget(W, stone){
    const m = stone.occupant || mobs.find(m => !m.dead && dist(m, stone) < 0.8);
    if(!m) return 'ok';
    return MOB_CFG[m.type].stompable ? 'stomp' : 'blocked';
  }
  function stomp(W, stone){
    let n = 0;
    const sx = stone.x, sy = stone.y;
    for(const m of mobs){
      if(!m.dead && MOB_CFG[m.type].stompable &&
         (Math.hypot(m.x - sx, m.y - sy) < 0.85 || Math.hypot(m.x - (sx + .5), m.y - (sy + .5)) < 0.65)){
        kill(W, m); n++;
      }
    }
    return n;
  }
  function canBlow(W){
    /* 第169轮：活着的孢子菇持续散发紫雾禁吹；砍死后立刻清散 */
    const r = MOB_CFG.shroom.fogR;
    if(mobs.some(m => !m.dead && m.type === 'shroom' && dist(m, W.player) <= r)) return false;
    return !fogs.some(f => !f.visualOnly && dist(f, W.player) <= f.r);
  }
  function swapColors(W, map){
    map = map || { red:'blue', blue:'red' };
    for(const s of W.stones) if(map[s.color]) s.color = map[s.color];
  }

  /* ---- 画：没有贴图就画剪影，别让玩家看不见怪 ---- */
  /* 通用精灵表：优先 _hd.webp，失败自动回退普通版 */
  const SPRITES = {};
  function spr(type, i){
    const k = type + i;
    if(!SPRITES[k]){
      const im = new Image();
      im.onload = function(){ im.ok = true; };
      im.onerror = function(){
        if(!im._fb){ im._fb = true; im.src = '../assets/flowerdun/mob_' + type + i + '.webp'; }
      };
      im.src = '../assets/flowerdun/mob_' + type + i + '_hd.webp';
      SPRITES[k] = im;
    }
    const im = SPRITES[k];
    return (im && im.ok) ? im : null;
  }
  /* 第169轮：4 向抱花种小花蜂（down / up / left / right），优先 64px 高清版 */
  const BEE4 = {};
  function BEE_DIR(dir){
    const d = (dir === 'up' || dir === 'left' || dir === 'right') ? dir : 'down';
    if(!BEE4[d]){
      const im = new Image();
      im.onload = function(){ im.ok = true; };
      im.onerror = function(){
        if(!im._fb){ im._fb = true; im.src = '../assets/flowerdun/mob_bee_' + d + '.webp'; }
      };
      im.src = '../assets/flowerdun/mob_bee_' + d + '_hd.webp';
      BEE4[d] = im;
    }
    const im = BEE4[d];
    return (im && im.ok) ? im : null;
  }
  ['down','up','left','right'].forEach(BEE_DIR);

  function draw(ctx, W, cell, ox, oy){
    const now = performance.now();
    /* 第169轮：活着的孢子菇持续画出明显的紫色孢子雾圈（让玩家一眼看出雾区边界） */
    for(const m of mobs){
      if(m.dead || m.type !== 'shroom') continue;
      const cx = ox + m.x * cell, cy = oy + m.y * cell;
      const rr = MOB_CFG.shroom.fogR * cell;
      const pulse = 0.94 + 0.06 * Math.sin(now / 380 + m.x);
      ctx.save();
      const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, rr * pulse);
      g.addColorStop(0, 'rgba(182, 92, 224, 0.36)');
      g.addColorStop(0.68, 'rgba(164, 78, 208, 0.20)');
      g.addColorStop(1, 'rgba(164, 78, 208, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, rr * pulse, 0, 7); ctx.fill();
      /* 虚线雾界 + 飘动紫孢子 */
      ctx.strokeStyle = 'rgba(216, 148, 255, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(cx, cy, rr * 0.96, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      for(let i = 0; i < 6; i++){
        const a = now / 900 + i * 1.05 + m.x;
        const dr = rr * (0.32 + 0.48 * ((i * 37 % 10) / 10));
        ctx.fillStyle = 'rgba(232, 182, 255, 0.65)';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * dr, cy + Math.sin(a) * dr * 0.82, 2.2, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
    for(const f of fogs){
      const cx = ox + f.x * cell, cy = oy + f.y * cell;
      const k = Math.max(0, f.t / (f.maxT || 1));
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, f.r * cell);
      g.addColorStop(0, 'rgba(186,104,200,' + (0.28 * k) + ')');
      g.addColorStop(1, 'rgba(186,104,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, f.r * cell, 0, 7); ctx.fill();
    }
    const list = mobs.slice().sort((a, b) => a.y - b.y);
    for(const m of list){
      const c = MOB_CFG[m.type];
      /* m.x / m.y 都是「格子中心」坐标（和 W.player 一致） */
      const cx = ox + m.x * cell, by = oy + (m.y + .5) * cell;
      const bob = Math.sin((performance.now() / 260) + m.x) * (m.type === 'bee' ? 3 : 1.2);
      ctx.save();
      if(m.dead) ctx.globalAlpha = Math.max(0, m.fadeT / 0.35) * .8;
      ctx.fillStyle = 'rgba(16,12,20,.28)';
      ctx.beginPath(); ctx.ellipse(cx, by - 3, cell * .3, cell * .1, 0, 0, 7); ctx.fill();
      const s = cell * c.r;
      if(m.type === 'sentry' && spr('sentry',0) && spr('sentry',1)){
        /* 第156轮：用素材两帧（待机 / 发现） */
        const alerted = (m.alertT > 0) || m.alerted;
        const im = spr('sentry', alerted ? 1 : 0);
        const size = cell * 1.25;
        ctx.drawImage(im, Math.round(cx - size/2), Math.round(by - size + cell*0.12), size, size);
      } else if(m.type === 'sentry'){
        /* 石像哨兵：方头 + 单眼 */
        ctx.fillStyle = '#9a958a';
        ctx.beginPath();
        ctx.moveTo(cx - s, by - 2);
        ctx.quadraticCurveTo(cx - s * .9, by - s * 2.4, cx, by - s * 2.5);
        ctx.quadraticCurveTo(cx + s * .9, by - s * 2.4, cx + s, by - 2);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#5d574e'; ctx.lineWidth = 1.4; ctx.stroke();
        /* 一只眼睛看着朝向 */
        const ex = cx + Math.cos(m.dir * Math.PI / 180) * s * .3;
        const ey = by - s * 1.5 + Math.sin(m.dir * Math.PI / 180) * s * .18;
        ctx.fillStyle = '#4a4640';
        ctx.beginPath(); ctx.arc(ex, ey, s * .24, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff7a7a';
        ctx.beginPath(); ctx.arc(ex, ey, s * .1, 0, 7); ctx.fill();
      } else if(m.type === 'bee' && BEE_DIR(m.dir)){
        /* 第169轮：4 向抱发光花种小花蜂，体型缩为紧凑 0.92 格，配轻振翅缩放与种子微光 */
        const im = BEE_DIR(m.dir);
        const size = cell * 0.94;
        const flutter = 1 + Math.sin(performance.now() / 55 + m.x * 3) * 0.045;
        const w2 = size * flutter, h2 = size / flutter;
        /* 怀中花种的淡淡金绿微光 + 飞行花粉微粒 */
        ctx.fillStyle = 'rgba(190, 255, 130, 0.24)';
        ctx.beginPath(); ctx.arc(cx, by - size * 0.42 + bob, size * 0.34, 0, 7); ctx.fill();
        for(let pi = 0; pi < 3; pi++){
          const pt = (now / 420 + pi * 0.33 + m.x) % 1;
          const ox2 = (m.dir === 'right' ? -1 : m.dir === 'left' ? 1 : Math.sin(pi * 2 + now / 200)) * (8 + pt * 14);
          const oy2 = (m.dir === 'down' ? -1 : m.dir === 'up' ? 1 : 0) * (6 + pt * 10) + Math.sin(pt * 6) * 3;
          ctx.fillStyle = 'rgba(220, 255, 150, ' + ((1 - pt) * 0.72) + ')';
          ctx.beginPath(); ctx.arc(cx + ox2, by - size * 0.35 + oy2, 1.8 * (1 - pt * 0.4), 0, 7); ctx.fill();
        }
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(im, Math.round(cx - w2 / 2), Math.round(by - h2 - cell * 0.04 + bob), Math.round(w2), Math.round(h2));
      } else if(m.type === 'bee'){
        ctx.fillStyle = '#f5c542';
        ctx.beginPath(); ctx.ellipse(cx, by - s * 2.4 + bob, s * .62, s * .5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.beginPath(); ctx.ellipse(cx - s * .5, by - s * 3.1 + bob, s * .5, s * .3, -.6, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + s * .5, by - s * 3.1 + bob, s * .5, s * .3, .6, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(60,40,20,.8)';
        for(let i = -1; i <= 1; i++){
          ctx.beginPath(); ctx.ellipse(cx + i * s * .28, by - s * 2.4 + bob, s * .1, s * .42, 0, 0, 7); ctx.fill();
        }
      } else if(m.type === 'vine' && (spr('vine',0) && spr('vine',1))){
        /* 第156轮：用开发猫猫的藤蔓怪两帧（坐着/站起） */
        const sit = (m.state === 'sit');
        const im = spr('vine', sit ? 0 : 1);
        const size = cell * 1.1;
        ctx.drawImage(im, Math.round(cx - size/2), Math.round(by - size + cell * 0.15), size, size);
      } else if(m.type === 'vine'){
        ctx.strokeStyle = '#5abf63'; ctx.lineWidth = Math.max(2, s * .26); ctx.lineCap = 'round';
        for(let i = -1; i <= 1; i++){
          ctx.beginPath();
          ctx.moveTo(cx + i * s * .42, by - 2);
          ctx.quadraticCurveTo(cx + i * s * .95, by - s * 1.5, cx + i * s * .25, by - s * 2.2);
          ctx.stroke();
        }
        ctx.fillStyle = '#2e7d32';
        ctx.beginPath(); ctx.arc(cx, by - s * 2.1, s * .38, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.beginPath(); ctx.arc(cx - s * .12, by - s * 2.2, s * .08, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + s * .14, by - s * 2.2, s * .08, 0, 7); ctx.fill();
      } else if(m.type === 'shroom' && spr('shroom',0) && spr('shroom',1)){
        /* 第156轮：孢子菇两帧（闭合 / 喷孢子） */
        const im = spr('shroom', (m.puffT > 0) ? 1 : 0);
        const size = cell * 1.1;
        ctx.drawImage(im, Math.round(cx - size/2), Math.round(by - size + cell*0.12), size, size);
      } else if(m.type === 'shroom'){
        ctx.fillStyle = '#e6dccf';
        ctx.fillRect(cx - s * .18, by - s * 1.3, s * .36, s * 1.1);
        ctx.fillStyle = '#b06ac4';
        ctx.beginPath(); ctx.ellipse(cx, by - s * 1.35, s * .72, s * .55, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath(); ctx.arc(cx - s * .25, by - s * 1.5, s * .12, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + s * .3, by - s * 1.42, s * .09, 0, 7); ctx.fill();
      } else if(m.type === 'thief' && spr('thief',0) && spr('thief',1)){
        /* 第156轮：偷石精两帧（蹲守 / 抱石头跑） */
        const carrying = (m.state === 'carry') || !!m.carry;
        const im = spr('thief', carrying ? 1 : 0);
        const size = cell * 1.1;
        ctx.drawImage(im, Math.round(cx - size/2), Math.round(by - size + cell*0.12), size, size);
      } else if(m.type === 'thief'){
        ctx.fillStyle = '#ff8a65';
        ctx.beginPath(); ctx.ellipse(cx, by - s * 1.5, s * .5, s * .62, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(cx - s * .18, by - s * 1.9, s * .13, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + s * .18, by - s * 1.9, s * .13, 0, 7); ctx.fill();
        if(m.state === 'carry'){
          ctx.fillStyle = '#eef3e8';
          ctx.beginPath(); ctx.arc(cx, by - s * 2.6, s * .38, 0, 7); ctx.fill();
        }
      }
      if(m.hitFx > 0){
        /* 第175轮：撤掉旧版突兀的大黄圆，改为凌厉斜斩闪光 + 十字星芒 + 纤细冲击环 */
        const hk = Math.max(0, Math.min(1, m.hitFx / 0.3));
        const hy = by - cell * 0.48;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(cx, hy);
        /* 1) 纤细外扩冲击环 */
        ctx.strokeStyle = 'rgba(255, 236, 178, ' + (hk * 0.85) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, cell * (0.18 + (1 - hk) * 0.42), 0, 7);
        ctx.stroke();
        /* 2) 斜向锋利斩击光痕 */
        ctx.save();
        ctx.rotate(-0.55);
        const sl = cell * (0.58 + (1 - hk) * 0.25);
        const sw = Math.max(1.2, 4.2 * hk);
        const g1 = ctx.createLinearGradient(-sl, 0, sl, 0);
        g1.addColorStop(0, 'rgba(255,220,140,0)');
        g1.addColorStop(0.5, 'rgba(255,252,235,' + (hk * 0.95) + ')');
        g1.addColorStop(1, 'rgba(255,180,210,0)');
        ctx.fillStyle = g1;
        ctx.beginPath();
        ctx.moveTo(-sl, 0); ctx.lineTo(0, -sw); ctx.lineTo(sl, 0); ctx.lineTo(0, sw);
        ctx.closePath(); ctx.fill();
        ctx.restore();
        /* 3) 四角星芒闪点 */
        const sr = cell * 0.36 * hk;
        ctx.fillStyle = 'rgba(255, 255, 248, ' + (hk * 0.95) + ')';
        ctx.beginPath();
        ctx.moveTo(0, -sr); ctx.lineTo(sr * 0.22, -sr * 0.22);
        ctx.lineTo(sr, 0); ctx.lineTo(sr * 0.22, sr * 0.22);
        ctx.lineTo(0, sr); ctx.lineTo(-sr * 0.22, sr * 0.22);
        ctx.lineTo(-sr, 0); ctx.lineTo(-sr * 0.22, -sr * 0.22);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      if(m.atkFx > 0){
        const ak = m.atkFx / 0.28;
        ctx.strokeStyle = 'rgba(255, 92, 128, ' + (ak * 0.9) + ')';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(cx, by - cell * 0.45, cell * (0.42 + (1 - ak) * 0.35), 0, 7); ctx.stroke();
      }
      ctx.restore();
      /* 哨兵视野扇形 + 警报红叹号与扩圈 */
      if(m.type === 'sentry'){
        const a = m.dir * Math.PI / 180, r = c.view * cell, h = c.fov / 2 * Math.PI / 180;
        const alarmed = (m.cool || 0) > 0;
        ctx.save();
        ctx.globalAlpha = alarmed ? .46 : .30;
        const g = ctx.createRadialGradient(cx, by - cell * .5, 6, cx, by - cell * .5, r);
        g.addColorStop(0, alarmed ? 'rgba(255,48,72,.95)' : 'rgba(255,90,90,.9)');
        g.addColorStop(1, 'rgba(255,90,90,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(cx, by - cell * .5);
        ctx.arc(cx, by - cell * .5, r, a - h, a + h); ctx.closePath(); ctx.fill();
        if(alarmed){
          const alP = 0.65 + 0.35 * Math.sin(now / 70);
          ctx.globalAlpha = alP;
          ctx.strokeStyle = '#ff4c6a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, by - cell * 0.5, 16 + ((now / 12) % 28), 0, 7); ctx.stroke();
          ctx.fillStyle = '#ff3858';
          ctx.beginPath(); ctx.arc(cx, by - cell * 1.25, 8, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('!', cx, by - cell * 1.25 + 4);
        }
        ctx.restore();
      }
      /* 藤蔓怪坐在石头上：仅在无贴图退回剪影时补顶冠标记（有真实像素图时不叠绿点） */
      if(m.type === 'vine' && m.state === 'sit' && !spr('vine', 0)){
        ctx.save();
        ctx.globalAlpha = .9;
        ctx.fillStyle = '#4caf50';
        ctx.beginPath(); ctx.arc(cx, by - cell * .62, cell * .16, 0, 7); ctx.fill();
        ctx.restore();
      }
    }
  }

  return { spawn, clear, update, draw, hit, checkTarget, stomp, canBlow, swapColors, cfg: MOB_CFG,
           get list(){ return mobs; }, get fogs(){ return fogs; } };
})();
window.NekoMobs = NekoMobs;
