/* 花苑遗迹 & 荆棘回廊：怪物 + 双 Boss 战斗层（第168轮重做）
 * · 花冠守像（ruin7）：四向真实素材（不再倒立翻转）+ 可视蓄力花瓣震荡波 + 真实直线冲撞撞墙晕眩 + 二阶段花苞补光
 * · 荆棘女王（ruin16）：稳坐王座 + 荆棘护盾 + 召唤藤蔓怪坐四色石（带荧光藤锁）+ 突刺荆棘预警阵 + 二阶段花蜂与松土花苞联动破盾
 * · 统一接入：落地踩击 ruinOnTeleport() / 孢子雾禁吹 ruinCanBlow() / 底部专属 Boss 血条与受击粒子
 */
'use strict';
(function(){
  const TS = 48;
  let seeds = 0;
  let justTeleT = 0;
  let particles = [];
  let teleFx = [];
  let activeScene = '';
  let activeStRef = null;
  window.__ruinP = null;

  function P(){ return window.__ruinP || { x: 0, y: 0 }; }

  function spawnFx(x, y, color, count, spd){
    count = count || 8; spd = spd || 75;
    for(let i = 0; i < count; i++){
      const a = (Math.PI * 2 * i / count) + (Math.random() - .5) * .5;
      const v = spd * (0.55 + Math.random() * 0.7);
      particles.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 12,
        r: 2.2 + Math.random() * 2.2, color: color, t: 0, life: 0.36 + Math.random() * 0.24
      });
    }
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

  /* 给 NekoMobs 用的世界接口 */
  function makeW(st){
    const p = P();
    const stones = st.stones.map(function(s){
      return { _s: s, x: s.x + .5, y: s.y + .5,
               get lit(){ return s.lit; },
               get color(){ return ['', 'red', 'blue', 'green', 'pink'][s.note]; },
               occupant: s._occ || null };
    });
    return {
      isWall: function(x, y){
        const map = st.def.map;
        if(y < 0 || y >= map.length || x < 0 || x >= (map[0] || '').length) return true;
        const ch = (map[y] || '')[x];
        return ch === '#' || ch === '|';
      },
      isPit: function(x, y){ return (st.def.map[y] || '')[x] === '~'; },
      player: { x: p.x / TS, y: p.y / TS, justTeleported: justTeleT > 0 },
      stones: stones,
      white: { x: 0, y: 0, placed: false },
      exitHole: st.hole ? { x: st.hole.x + .5, y: st.hole.y + .5 } : null,
      hurt: function(n){ if(justTeleT <= 0) ruinHurt(n, null, { guardable: true }); },
      toast: function(t){ if(window.toast) toast(t); },
      alarm: function(){
        for(const s of st.stones) s.lit = false;
        st.relight = 4;
        /* 第176轮：哨兵警报召唤藤蔓怪时先检地图，挑玩家周围最近的非墙/非深渊安全格刷怪，绝不刷进墙里！ */
        const map = st.def.map, H = map.length, Wd = (map[0] || '').length;
        const ptx = Math.floor(P().x / TS), pty = Math.floor(P().y / TS);
        const safeAt = function(cx, cy){
          if(cx <= 0 || cy <= 0 || cx >= Wd - 1 || cy >= H - 1) return false;
          const ch = (map[cy] || '')[cx];
          return ch && ch !== '#' && ch !== '|' && ch !== '~' && ch !== '^';
        };
        const cand = [];
        for(let cy = 1; cy < H - 1; cy++) for(let cx = 1; cx < Wd - 1; cx++){
          if(!safeAt(cx, cy)) continue;
          const d = Math.hypot(cx - ptx, cy - pty);
          if(d >= 0.8) cand.push({ cx, cy, d });
        }
        cand.sort(function(a, b){ return a.d - b.d; });
        for(let i = 0; i < 2; i++){
          const pick = cand[i] || { cx: ptx, cy: pty };
          window.NekoMobs.spawn('vine', pick.cx + .5, pick.cy + .5);
        }
      },
      dropItem: function(kind, x, y){
        const map = st.def.map, H = map.length, W = map[0].length;
        let bx = Math.round(x - .5), by = Math.round(y - .5);
        const bad = function(cx, cy){
          const ch = (map[cy] || '')[cx];
          return !ch || ch === '~' || ch === '#' || ch === '|';
        };
        if(bad(bx, by)){
          let best = null, bd = 1e9;
          for(let cy = 0; cy < H; cy++) for(let cx = 0; cx < W; cx++){
            if(bad(cx, cy)) continue;
            const d = Math.hypot(cx - bx, cy - by);
            if(d < bd){ bd = d; best = { x: cx, y: cy }; }
          }
          if(best){ bx = best.x; by = best.y; }
        }
        st.seeds.push({ x: bx, y: by });
        spawnFx((bx + .5) * TS, (by + .5) * TS, '#b9f68c', 8, 55);
      },
      onMobKill: function(m){
        spawnFx(m.x * TS, m.y * TS, m.type === 'vine' ? '#7be37d' : '#ffe082', 10, 70);
        const b = st.boss;
        if(m.type === 'vine' && b && b.queen && !b.dead){
          queenBreakShield(st, 1, '藤蔓怪被踩扁，女王的荆棘护盾裂开了一道！');
        }
      }
    };
  }

  /* 荆棘女王护盾削减 */
  function queenBreakShield(st, dmg, msg){
    const b = st.boss; if(!b || !b.queen || b.dead) return;
    if(b.stun > 0) return;
    b.shield = Math.max(0, (b.shield || 0) - dmg);
    b.hitFx = 0.55;
    spawnFx(b.x * TS, (b.y - 0.5) * TS, '#d87bff', 12, 90);
    if(window.ruinShake) window.ruinShake(0, 4, 0.22);
    if(b.shield <= 0){
      b.stun = 4.6;
      b.spikes = [];
      b.castT = 0;
      if(window.hudTone) hudTone(680, .28, 'triangle', .12, 260);
      if(window.toast) toast('💥 荆棘护盾崩碎了！');
    } else {
      if(window.hudTone) hudTone(520, .18, 'triangle', .1, 140);
      if(window.toast && msg) toast(msg);
    }
  }

  /* 荆棘女王：召唤藤蔓怪坐到四色石上 */
  function queenSummonVines(st, count){
    const b = st.boss; if(!b || !window.NekoMobs) return;
    const activeVines = window.NekoMobs.list.filter(function(m){ return !m.dead && m.type === 'vine'; });
    let need = Math.max(0, count - activeVines.length);
    const freeStones = st.stones.filter(function(s){
      return s.lit && !activeVines.some(function(m){ return Math.hypot(m.x - (s.x + .5), m.y - (s.y + .5)) < 0.9; });
    });
    /* 挑离玩家较远的石头放藤蔓怪，鼓励传送踩击 */
    const p = P();
    freeStones.sort(function(a, c){
      return Math.hypot((c.x + .5) * TS - p.x, (c.y + .5) * TS - p.y)
           - Math.hypot((a.x + .5) * TS - p.x, (a.y + .5) * TS - p.y);
    });
    let spawned = 0;
    for(let i = 0; i < freeStones.length && spawned < need; i++){
      const s = freeStones[i];
      const vm = window.NekoMobs.spawn('vine', s.x + .5, s.y + .5, {});
      if(vm){
        vm.state = 'sit';
        s._occ = vm;
        vm.seat = { x: s.x + .5, y: s.y + .5, occupant: vm };
        spawnFx((s.x + .5) * TS, (s.y + .5) * TS, '#7ce878', 10, 65);
        spawned++;
      }
    }
    const nowVines = window.NekoMobs.list.filter(function(m){ return !m.dead && m.type === 'vine'; }).length;
    b.shield = Math.max(1, nowVines);
    b.maxShield = b.shield;
    b.castT = 0.75;
    if(spawned > 0){
      if(window.hudTone) hudTone(240, .26, 'sawtooth', .09, 140);
      if(window.toast) toast('🌿 荆棘女王唤出了藤蔓怪！');
    }
  }

  /* 荆棘女王：刷出带预警的突刺荆棘格 */
  function queenCastSpikes(st){
    const b = st.boss; if(!b) return;
    const p = P();
    const ptx = Math.floor(p.x / TS), pty = Math.floor(p.y / TS);
    const map = st.def.map, H = map.length, Wd = map[0].length;
    const used = {};
    const spikes = [];
    const okCell = function(cx, cy){
      if(cx <= 0 || cy <= 0 || cx >= Wd - 1 || cy >= H - 1) return false;
      if(used[cx + ',' + cy]) return false;
      const ch = (map[cy] || '')[cx];
      if(ch === '#' || ch === '~' || ch === '|' || ch === 'X') return false;
      /* 不封死四色石本身，让玩家始终能站上去吹琴 */
      if(st.stones.some(function(s){ return s.x === cx && s.y === cy; })) return false;
      return true;
    };
    const addCell = function(cx, cy){
      if(!okCell(cx, cy)) return;
      used[cx + ',' + cy] = 1;
      spikes.push({ x: cx, y: cy, warn: 0.95, active: 1.65 });
    };
    /* 1. 脚下附近 1~2 格追击预警 */
    addCell(ptx, pty);
    const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
    if(b.phase >= 2){
      /* 二/三阶段：十字/环绕突刺 */
      const bx = Math.floor(b.x), by = Math.floor(b.y);
      const ring = b.phase >= 3
        ? [[bx-2,by],[bx+2,by],[bx,by-2],[bx,by+2],[ptx+1,pty],[ptx-1,pty]]
        : [[bx-2,by],[bx+2,by],[bx,by-2],[bx,by+2]];
      ring.forEach(function(pt){ addCell(pt[0], pt[1]); });
    }
    /* 随机补齐至目标数量 */
    const want = b.phase >= 3 ? 7 : (b.phase === 2 ? 5 : 4);
    for(let tries = 0; tries < 24 && spikes.length < want; tries++){
      const d = dirs[Math.floor(Math.random() * dirs.length)];
      addCell(ptx + d[0] * (1 + Math.floor(Math.random() * 2)), pty + d[1] * (1 + Math.floor(Math.random() * 2)));
    }
    b.spikes = spikes;
    b.castT = 0.6;
    if(window.hudTone) hudTone(190, .2, 'triangle', .08, -60);
  }

  function mobsInit(st){
    if(!window.NekoMobs) return;
    /* 第171轮：NekoMobs.list 是全局单池，切房会 clear()；
     * 过去只看 st._mobInit 导致离开哨兵回廊/荆棘长廊再回来时哨兵和小怪永久消失！
     * 改为按 (activeScene, activeStRef) 追踪，每次进房/重置都干净重刷本房小怪，同时保留已击杀 Boss 记录。 */
    if(st._mobInit && activeScene === st.scene && activeStRef === st) return;
    activeScene = st.scene;
    activeStRef = st;
    st._mobInit = true;
    particles = [];
    window.NekoMobs.clear();
    for(const s of (st.stones || [])) s._occ = null;
    for(const m of (st.mobsDef || [])){
      const opt = m.path ? { path: m.path.map(function(p){ return [p[0] + .5, p[1] + .5]; }) }
                         : (m.dir != null ? { dir: m.dir } : {});
      const mm = window.NekoMobs.spawn(m.t, m.x + .5, m.y + .5, opt);
      if(m.sit && mm){
        mm.state = 'sit';
        const seat = st.stones.find(function(s){ return s.x === m.x && s.y === m.y; });
        if(seat){ seat._occ = mm; mm.seat = { x: seat.x + .5, y: seat.y + .5, occupant: mm }; }
      }
    }
    /* 守像（ruin7：70血） / 荆棘女王（ruin16：120血） */
    for(let y = 0; y < st.def.map.length; y++) for(let x = 0; x < st.def.map[y].length; x++){
      if(st.def.map[y][x] !== 'X') continue;
      if(st.boss && st.boss.dead) continue;
      if(window.ruinCleared && window.ruinCleared(st.scene)){
        st.boss = { x: x + .5, y: y + .5, hp: 0, maxhp: st.def.boss2 ? 120 : 70, dispHp: 0, dead: true, queen: !!st.def.boss2 };
        continue;
      }
      const queen = !!st.def.boss2;
      const maxHp = queen ? 120 : 70;
      st.boss = {
        x: x + .5, y: y + .5, homeX: x + .5, homeY: y + .5,
        hp: maxHp, maxhp: maxHp, dispHp: maxHp,
        phase: 1, aim: Math.PI / 2, stun: 0, dead: false, hitFx: 0, lockTurn: 0,
        queen: queen, face: 'down',
        /* 守像专用 */
        slam: 2.2, slamWarn: 0, ring: null,
        chargeCd: 2.2, chargeWarn: 0, chargeAim: 0, dash: null,
        /* 女王专用 */
        shield: queen ? 2 : 0, maxShield: queen ? 2 : 0,
        spikeCd: 2.4, spikes: [], spikeHurtCd: 0,
        castT: 0, beeSpawned: false, waveCd: 0.4
      };
      if(queen){
        queenSummonVines(st, 2);
      }
    }
  }

  /* ---------------- Boss 1：花冠守像 ---------------- */
  function updateStatue(st, b, dt){
    const p = P();
    if(b.lockTurn > 0) b.lockTurn = Math.max(0, b.lockTurn - dt);
    /* 第174轮：石像转向放缓至厚重石雕手感（0.52 rad/s）；
     * 蓄力、放波后硬直、玩家传送绕背、冲撞或眩晕期间均锁定朝向，让白石/四色石绕背稳定出刀！ */
    if(b.stun <= 0 && !b.dash && b.chargeWarn <= 0 && b.slamWarn <= 0 && b.lockTurn <= 0){
      const ang = Math.atan2(p.y - (b.y * TS), p.x - (b.x * TS));
      let diff = ((ang - b.aim + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      b.aim += diff * Math.min(1, dt * 0.52);
      b.face = Math.abs(Math.cos(b.aim)) > Math.abs(Math.sin(b.aim))
        ? (Math.cos(b.aim) > 0 ? 'right' : 'left')
        : (Math.sin(b.aim) > 0 ? 'down' : 'up');
    }

    if(b.stun > 0){ b.stun = Math.max(0, b.stun - dt); return; }

    /* 一阶段：蓄力预警 → 可视花瓣震荡波（放波后留 1.4s 僵直方便绕背输出，且可用 K 举盾/弹反） */
    if(b.phase === 1){
      if(b.slamWarn > 0){
        b.slamWarn -= dt;
        if(b.slamWarn <= 0){
          b.ring = { r: 22, maxR: 230, a: 1, hit: false };
          b.lockTurn = Math.max(b.lockTurn || 0, 1.4);
          spawnFx(b.x * TS, b.y * TS, '#f5a8c8', 12, 95);
          if(window.ruinShake) window.ruinShake(0, 3, 0.2);
          if(window.hudTone) hudTone(95, .32, 'sawtooth', .11, -45);
        }
      } else {
        b.slam -= dt;
        if(b.slam <= 0){
          b.slam = 3.6;
          b.slamWarn = 0.85;
          if(window.hudTone) hudTone(320, .18, 'triangle', .08, -90);
        }
      }
    } else {
      /* 二阶段：拉红线蓄力 → 直线冲撞 → 撞墙晕眩 4.2 秒（也可 K 盾挡/完美弹反立刻震晕！） */
      if(b.dash){
        const d = b.dash; d.t += dt;
        b.x += d.dx * 7.2 * dt;
        b.y += d.dy * 7.2 * dt;
        if(Math.random() < 0.45) spawnFx(b.x * TS, (b.y + .2) * TS, '#cbbca0', 2, 30);
        const nx = Math.floor(b.x + d.dx * 0.62);
        const ny = Math.floor(b.y + d.dy * 0.62);
        const ch = (st.def.map[ny] || '')[nx];
        if(!ch || ch === '#' || ch === '|' || ch === '~' || d.t > 1.45){
          b.dash = null;
          b.stun = 4.2;
          spawnFx(b.x * TS, b.y * TS, '#e8d8b0', 14, 100);
          if(window.ruinShake) window.ruinShake(d.dx * 5, d.dy * 5, 0.28);
          if(window.toast) toast('💥 守像撞墙晕眩了！');
          if(window.hudTone) hudTone(75, .45, 'sawtooth', .14, -30);
        } else if(Math.hypot(p.x - b.x * TS, p.y - b.y * TS) < 38){
          const res = ruinHurt(30, '被守像撞飞了！', { guardable: true, x: b.x * TS, y: b.y * TS, heavy: true });
          if(res === 'perfect'){
            b.dash = null; b.stun = 2.8;
            spawnFx(b.x * TS, b.y * TS, '#ffe97d', 18, 110);
            if(window.toast) toast('✨ 完美格挡！');
          } else if(res === 'block'){
            b.dash = null; b.lockTurn = 1.2;
            if(window.toast) toast('🛡️ 格挡成功');
          }
        }
      } else if(b.chargeWarn > 0){
        b.chargeWarn -= dt;
        if(b.chargeWarn <= 0){
          b.dash = { dx: Math.cos(b.chargeAim), dy: Math.sin(b.chargeAim), t: 0 };
          if(window.hudTone) hudTone(210, .28, 'square', .11, 140);
        }
      } else {
        b.chargeCd -= dt;
        if(b.chargeCd <= 0){
          b.chargeCd = 3.0;
          b.chargeWarn = 0.95;
          b.chargeAim = Math.atan2(p.y - b.y * TS, p.x - b.x * TS);
          b.aim = b.chargeAim;
          b.face = Math.abs(Math.cos(b.aim)) > Math.abs(Math.sin(b.aim))
            ? (Math.cos(b.aim) > 0 ? 'right' : 'left')
            : (Math.sin(b.aim) > 0 ? 'down' : 'up');
          if(window.hudTone) hudTone(360, .2, 'square', .08, 120);
        }
      }
    }

    /* 可视震荡波推进（可按 K 举盾防御，完美格挡还能震晕守像！） */
    if(b.ring){
      b.ring.r += dt * 185;
      b.ring.a = Math.max(0, 1 - b.ring.r / b.ring.maxR);
      const d2 = Math.hypot(p.x - b.x * TS, p.y - b.y * TS);
      if(!b.ring.hit && Math.abs(d2 - b.ring.r) < 15 && justTeleT <= 0){
        b.ring.hit = true;
        const res = ruinHurt(25, '被花瓣震荡波震到了！', { guardable: true, x: b.x * TS, y: b.y * TS, heavy: false });
        if(res === 'perfect'){
          b.stun = Math.max(b.stun, 2.4);
          spawnFx(b.x * TS, b.y * TS, '#ffe97d', 16, 100);
          if(window.toast) toast('✨ 完美格挡！');
        } else if(res === 'block'){
          if(window.toast) toast('🛡️ 格挡成功');
        }
      }
      if(b.ring.r >= b.ring.maxR) b.ring = null;
    }

    /* 过半血（<= 45）进入二阶段：只熄灭 2 块石头（留 2 块救急），并长出一颗花苞 */
    if(b.hp <= Math.floor(b.maxhp / 2) && b.phase === 1){
      b.phase = 2;
      b.slamWarn = 0; b.ring = null;
      b.chargeCd = 1.6;
      for(let i = 0; i < st.stones.length; i++){
        if(i % 2 === 1) st.stones[i].lit = false;
      }
      if(!st.buds.length){
        st.buds.push({ x: 7, y: 7, target: 'all', on: false });
      }
      spawnFx(b.x * TS, b.y * TS, '#ff9ec4', 16, 110);
      if(window.ruinShake) window.ruinShake(0, 4, 0.3);
      if(window.toast) toast('⚡ 花冠守像狂怒了！');
    }
  }

  /* ---------------- Boss 2：荆棘女王 ---------------- */
  function updateQueen(st, b, dt){
    const p = P();
    if(b.castT > 0) b.castT = Math.max(0, b.castT - dt);
    if(b.spikeHurtCd > 0) b.spikeHurtCd = Math.max(0, b.spikeHurtCd - dt);

    /* 更新突刺荆棘格 */
    const ptx = Math.floor(p.x / TS), pty = Math.floor(p.y / TS);
    for(const sp of b.spikes){
      if(sp.warn > 0){
        sp.warn -= dt;
        if(sp.warn <= 0 && window.hudTone) hudTone(140, .14, 'sawtooth', .07, -40);
      } else {
        sp.active -= dt;
        if(sp.active > 0 && sp.x === ptx && sp.y === pty && b.spikeHurtCd <= 0 && justTeleT <= 0){
          b.spikeHurtCd = 0.9;
          ruinHurt(20, '被女王的突刺荆棘扎到了！');
        }
      }
    }
    b.spikes = b.spikes.filter(function(sp){ return sp.warn > 0 || sp.active > 0; });

    /* 虚弱期：倒计结束重新展开护盾并召唤新一波藤蔓怪 */
    if(b.stun > 0){
      b.stun -= dt;
      if(b.stun <= 0){
        b.stun = 0;
        b.spikeCd = 1.8;
        queenSummonVines(st, 2);
        /* 二阶段起额外刷花蜂供玩家拿花种 → 种松土长花苞破盾 */
        if(b.phase >= 2 && window.NekoMobs){
          const hasBee = window.NekoMobs.list.some(function(m){ return !m.dead && m.type === 'bee'; });
          if(!hasBee){
            window.NekoMobs.spawn('bee', 3.5, 2.5, { path:[[3.5,2.5],[11.5,2.5],[11.5,6.5],[3.5,6.5]] });
            if(window.toast) toast('🐝 女王放出了花蜂！');
          }
        }
      }
      return;
    }

    /* 若护盾还在但场上藤蔓怪意外清零，自动破盾 */
    if(window.NekoMobs && b.shield > 0){
      const aliveVines = window.NekoMobs.list.filter(function(m){ return !m.dead && m.type === 'vine'; }).length;
      if(aliveVines === 0){
        queenBreakShield(st, b.shield, null);
        return;
      }
    }

    /* 阶段切换（150 血三阶段：<= 100 二阶段 / <= 50 三阶段） */
    const p2Hp = Math.round(b.maxhp * 2 / 3), p3Hp = Math.round(b.maxhp / 3);
    if(b.hp <= p2Hp && b.phase === 1){
      b.phase = 2;
      if(st.stones[1]) st.stones[1].lit = false;
      if(window.NekoMobs && !b.beeSpawned){
        b.beeSpawned = true;
        window.NekoMobs.spawn('bee', 3.5, 2.5, { path:[[3.5,2.5],[11.5,2.5],[11.5,6.5],[3.5,6.5]] });
      }
      if(window.toast) toast('🌹 荆棘女王进入二阶段！');
    } else if(b.hp <= p3Hp && b.phase === 2){
      b.phase = 3;
      if(window.toast) toast('🔥 荆棘女王进入终幕！');
    }

    /* 周期施放突刺荆棘阵 */
    b.spikeCd -= dt;
    if(b.spikeCd <= 0){
      b.spikeCd = b.phase >= 3 ? 2.7 : (b.phase === 2 ? 3.1 : 3.5);
      queenCastSpikes(st);
    }
  }

  function bossUpdate(st, dt){
    const b = st.boss; if(!b || b.dead) return;
    b.hitFx = Math.max(0, b.hitFx - dt * 2.2);
    b.dispHp += (b.hp - b.dispHp) * Math.min(1, dt * 8);
    if(b.queen) updateQueen(st, b, dt);
    else updateStatue(st, b, dt);
  }

  function ruinMobsUpdate(scene, st, dt){
    if(justTeleT > 0) justTeleT = Math.max(0, justTeleT - dt);
    for(const pt of particles){
      pt.t += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 120 * dt;
    }
    particles = particles.filter(function(pt){ return pt.t < pt.life; });
    for(const tf of teleFx) tf.t += dt;
    teleFx = teleFx.filter(function(tf){ return tf.t < tf.dur; });

    mobsInit(st);
    if(window.NekoMobs && (window.NekoMobs.list.length || window.NekoMobs.fogs.length)){
      window.NekoMobs.update(makeW(st), dt);
    }
    if(st.relight > 0){
      st.relight -= dt;
      if(st.relight <= 0) for(const s of st.stones) s.lit = true;
    }
    bossUpdate(st, dt);
  }

  /* ---------------- 绘制：怪 + Boss 特效 + Boss 血条 ---------------- */
  function drawBossHud(ctx, b){
    const vw = 480, vh = 270;
    const bw = 224, bh = 10;
    const bx = Math.round((vw - bw) / 2);
    const by = vh - 56;
    ctx.save();
    /* 背板 */
    ctx.fillStyle = 'rgba(14, 10, 22, 0.78)';
    rr(ctx, bx - 10, by - 16, bw + 20, bh + 22, 7); ctx.fill();
    ctx.strokeStyle = b.queen ? 'rgba(218, 128, 255, 0.55)' : 'rgba(255, 198, 130, 0.55)';
    ctx.lineWidth = 1;
    rr(ctx, bx - 10, by - 16, bw + 20, bh + 22, 7); ctx.stroke();

    /* 标题 + 状态标签 */
    const name = b.queen ? '荆棘女王' : '花冠守像';
    let sub = '';
    if(b.stun > 0) sub = '★ 虚弱破防！趁现在输出！';
    else if(b.queen) sub = '荆棘护盾 ' + (b.shield || 0) + '/' + (b.maxShield || 2);
    else sub = b.phase === 1 ? '一阶段' : '二阶段';

    ctx.font = 'bold 8px "NekoRound","Microsoft YaHei",sans-serif';
    ctx.fillStyle = '#fff5f8';
    ctx.textAlign = 'left';
    ctx.fillText(name, bx - 3, by - 5);
    ctx.font = '7.5px "NekoRound","Microsoft YaHei",sans-serif';
    ctx.fillStyle = b.stun > 0 ? '#ffe57f' : (b.queen ? '#e5b8ff' : '#ffd8a8');
    ctx.textAlign = 'right';
    ctx.fillText(sub, bx + bw + 3, by - 5);

    /* 血条轨道 */
    ctx.fillStyle = 'rgba(42, 26, 40, 0.9)';
    rr(ctx, bx, by, bw, bh, 4); ctx.fill();
    /* 延迟白红底 */
    const lagW = Math.max(0, Math.min(1, b.dispHp / b.maxhp)) * bw;
    ctx.fillStyle = 'rgba(255, 226, 170, 0.72)';
    if(lagW > 1){ rr(ctx, bx, by, lagW, bh, 4); ctx.fill(); }
    /* 实际血量 */
    const hpW = Math.max(0, Math.min(1, b.hp / b.maxhp)) * bw;
    const grd = ctx.createLinearGradient(bx, by, bx + bw, by);
    if(b.queen){ grd.addColorStop(0, '#c84be8'); grd.addColorStop(1, '#ff6ea8'); }
    else { grd.addColorStop(0, '#e8586f'); grd.addColorStop(1, '#ffaa64'); }
    ctx.fillStyle = grd;
    if(hpW > 1){ rr(ctx, bx, by, hpW, bh, 4); ctx.fill(); }
    /* 格线与数值 */
    ctx.font = 'bold 7px "NekoRound","Microsoft YaHei",sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(Math.max(0, Math.round(b.hp)) + ' / ' + Math.round(b.maxhp), bx + bw / 2, by + 7.5);
    ctx.restore();
  }

  function ruinMobsDraw(ctx, scene, st, X, Y){
    const b = st.boss;
    const now = performance.now();

    /* 1. 地面预警层（在怪物和 Boss 下面）：守像蓄力圈/冲撞红线 + 女王突刺荆棘/藤蔓连线 */
    if(b && !b.dead){
      const bx = X(b.x - .5) + TS / 2, by = Y(b.y - .5) + TS / 2;

      /* 守像一阶段蓄力圈 + 扩散花瓣震荡波 */
      if(b.slamWarn > 0){
        const k = 1 - b.slamWarn / 0.85;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 110, 140, ' + (0.45 + 0.45 * Math.sin(now / 60)) + ')';
        ctx.fillStyle = 'rgba(255, 120, 150, 0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bx, by + 10, 22 + k * 42, 0, 7); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      if(b.ring){
        ctx.save();
        ctx.globalAlpha = Math.max(0.15, b.ring.a);
        ctx.strokeStyle = '#ff7ab8';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(bx, by + 10, b.ring.r, 0, 7); ctx.stroke();
        ctx.strokeStyle = '#fff0b8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bx, by + 10, Math.max(4, b.ring.r - 4), 0, 7); ctx.stroke();
        for(let i = 0; i < 10; i++){
          const a = i * Math.PI / 5 + now / 280;
          ctx.fillStyle = i % 2 ? '#ffd2e6' : '#ffe89c';
          ctx.beginPath();
          ctx.ellipse(bx + Math.cos(a) * b.ring.r, by + 10 + Math.sin(a) * b.ring.r, 4, 2.2, a, 0, 7);
          ctx.fill();
        }
        ctx.restore();
      }
      /* 守像二阶段冲撞红线预警 */
      if(b.chargeWarn > 0){
        const len = 240;
        const ex = bx + Math.cos(b.chargeAim) * len;
        const ey = by + Math.sin(b.chargeAim) * len;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 76, 96, ' + (0.45 + 0.45 * Math.sin(now / 50)) + ')';
        ctx.lineWidth = 26;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.22;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.restore();
      }

      /* 女王突刺荆棘（预警红框 → 弹出透明底荆棘贴图） */
      if(b.queen && b.spikes && b.spikes.length){
        const tim = window.RUIN_NIMG ? window.RUIN_NIMG('n_thorn') : null;
        for(const sp of b.spikes){
          const sx = X(sp.x), sy = Y(sp.y);
          if(sp.warn > 0){
            const pulse = 0.35 + 0.35 * Math.sin(now / 60);
            ctx.save();
            ctx.fillStyle = 'rgba(235, 64, 120, ' + (pulse * 0.4) + ')';
            ctx.fillRect(sx + 3, sy + 3, TS - 6, TS - 6);
            ctx.strokeStyle = 'rgba(255, 110, 170, ' + pulse + ')';
            ctx.lineWidth = 2;
            ctx.strokeRect(sx + 3, sy + 3, TS - 6, TS - 6);
            ctx.fillStyle = '#ffe2ef';
            ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('!', sx + TS / 2, sy + TS / 2 + 4);
            ctx.restore();
          } else {
            ctx.save();
            const fade = Math.min(1, sp.active * 2.5);
            ctx.globalAlpha = fade;
            if(tim){ ctx.imageSmoothingEnabled = true; ctx.drawImage(tim, Math.round(sx), Math.round(sy), TS, TS); }
            else { ctx.fillStyle = '#2d6a3e'; ctx.fillRect(sx + 4, sy + 4, TS - 8, TS - 8); }
            ctx.restore();
          }
        }
      }

      /* 女王与召唤藤蔓怪之间的发光能量藤锁 */
      if(b.queen && b.shield > 0 && window.NekoMobs){
        ctx.save();
        for(const m of window.NekoMobs.list){
          if(m.dead || m.type !== 'vine') continue;
          const mx = X(m.x - .5) + TS / 2, my = Y(m.y - .5) + TS / 2;
          ctx.strokeStyle = 'rgba(130, 245, 145, ' + (0.45 + 0.25 * Math.sin(now / 180)) + ')';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(bx, by - 12);
          ctx.quadraticCurveTo((bx + mx) / 2, (by + my) / 2 - 18, mx, my);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(235, 255, 210, 0.7)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    /* 2. 小怪与孢子雾（即使怪全清光，若有残留消散雾也要继续画完） */
    if(window.NekoMobs && (window.NekoMobs.list.length || window.NekoMobs.fogs.length)){
      window.NekoMobs.draw(ctx, makeW(st), TS, X(0), Y(0));
    }

    /* 3. Boss 本体（彻底修复：真四向图与女王图不再倒立/误翻转！） */
    if(b && !b.dead){
      const px = X(b.x - .5) + TS / 2, py = Y(b.y - .5) + TS - 2;
      const vib = (b.chargeWarn > 0 || b.slamWarn > 0) ? Math.sin(now / 28) * 2.5 : 0;
      const bob = b.queen ? Math.sin(now / 420) * 2 : 0;

      /* 脚下阴影 */
      ctx.save();
      ctx.fillStyle = 'rgba(10, 6, 18, 0.38)';
      ctx.beginPath(); ctx.ellipse(px, py - 4, 34, 12, 0, 0, 7); ctx.fill();
      ctx.restore();

      const has4 = !b.queen && !!sprStatue(b.face);
      const im = b.queen ? (queenImg(b) || sprStatue('down') || nStatue()) : (sprStatue(b.face) || nStatue());
      if(im && (im.ok || im.complete)){
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.translate(Math.round(px + vib), Math.round(py - 2 + bob));
        /* 只有在没有四向真素材、退回单张 nStatue() 时才水平镜像；绝不上下倒立！ */
        if(!b.queen && !has4 && b.face === 'left') ctx.scale(-1, 1);
        if(b.stun > 0) ctx.globalAlpha = 0.88 + 0.12 * Math.sin(now / 70);
        ctx.drawImage(im, -48, -112, 96, 112);
        ctx.restore();
      } else {
        ctx.fillStyle = '#8d8a80';
        ctx.beginPath(); ctx.ellipse(px, py - 40, 36, 46, 0, 0, 7); ctx.fill();
      }

      /* 女王护盾光环 */
      if(b.queen && b.shield > 0 && b.stun <= 0){
        ctx.save();
        ctx.strokeStyle = 'rgba(155, 245, 170, ' + (0.55 + 0.25 * Math.sin(now / 200)) + ')';
        ctx.fillStyle = 'rgba(130, 235, 165, 0.12)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(px, py - 48 + bob, 44, 52, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      /* 花冠守像背部弱点：第175轮重画为精致的浮空发光四瓣花核晶石 + 环绕微尘，贴合花苑遗迹画风 */
      if(!b.queen && b.stun <= 0){
        const ba = b.aim + Math.PI;
        const wx = px + Math.cos(ba) * 26, wy = py - 38 + Math.sin(ba) * 16 + Math.sin(now / 360) * 2;
        const gp = 0.65 + 0.30 * Math.sin(now / 280);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(wx, wy);
        /* 柔和外晕（极轻，不显硬圆边） */
        const rg = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
        rg.addColorStop(0, 'rgba(255, 240, 195, ' + (0.48 * gp) + ')');
        rg.addColorStop(0.55, 'rgba(255, 168, 210, ' + (0.24 * gp) + ')');
        rg.addColorStop(1, 'rgba(255, 168, 210, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill();
        /* 缓缓旋转的四瓣樱金花核 */
        ctx.save();
        ctx.rotate(now / 1400);
        for(let pi = 0; pi < 4; pi++){
          ctx.rotate(Math.PI / 2);
          ctx.fillStyle = pi % 2 ? 'rgba(255, 196, 224, ' + (0.72 * gp) + ')' : 'rgba(255, 232, 168, ' + (0.75 * gp) + ')';
          ctx.beginPath();
          ctx.moveTo(0, -1);
          ctx.quadraticCurveTo(4.2, -5.5, 0, -10.5);
          ctx.quadraticCurveTo(-4.2, -5.5, 0, -1);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        /* 中心高光菱晶 */
        ctx.fillStyle = 'rgba(255, 255, 248, ' + (0.95 * gp) + ')';
        ctx.beginPath();
        ctx.moveTo(0, -4.5); ctx.lineTo(3.2, 0); ctx.lineTo(0, 4.5); ctx.lineTo(-3.2, 0);
        ctx.closePath(); ctx.fill();
        /* 3 颗环绕金粉流萤 */
        for(let mi = 0; mi < 3; mi++){
          const ma = now / 520 + mi * (Math.PI * 2 / 3);
          ctx.fillStyle = 'rgba(255, 246, 200, ' + (0.8 * gp) + ')';
          ctx.beginPath();
          ctx.arc(Math.cos(ma) * 11, Math.sin(ma) * 6.5, 1.35, 0, 7);
          ctx.fill();
        }
        ctx.restore();
      }

      /* 眩晕旋转金星 */
      if(b.stun > 0){
        ctx.save();
        ctx.fillStyle = '#ffe97d';
        ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        for(let i = 0; i < 3; i++){
          const a = now / 240 + i * (Math.PI * 2 / 3);
          ctx.fillText('★', px + Math.cos(a) * 24, py - 102 + Math.sin(a) * 6);
        }
        ctx.restore();
      }

      /* 受击特效（第175轮：撤掉整坨白椭圆，改为凌厉交叉斩光 + 纤细花色冲击环 + 菱形星芒） */
      if(b.hitFx > 0){
        const hk = Math.max(0, Math.min(1, b.hitFx / 0.55));
        const hy = py - 52;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(px, hy);
        const colRing = b.queen ? 'rgba(255, 158, 228, ' : 'rgba(255, 232, 162, ';
        /* 1) 细光冲击环 */
        ctx.strokeStyle = colRing + (hk * 0.85) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 14 + (1 - hk) * 34, 0, 7);
        ctx.stroke();
        /* 2) 双重交叉锋利剑光 */
        for(const ang2 of [-0.62, 0.58]){
          ctx.save();
          ctx.rotate(ang2);
          const sl = 34 + (1 - hk) * 16;
          const sw = Math.max(1.2, 5 * hk);
          const g2 = ctx.createLinearGradient(-sl, 0, sl, 0);
          g2.addColorStop(0, colRing + '0)');
          g2.addColorStop(0.5, 'rgba(255,255,250,' + (hk * 0.95) + ')');
          g2.addColorStop(1, colRing + '0)');
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.moveTo(-sl, 0); ctx.lineTo(0, -sw); ctx.lineTo(sl, 0); ctx.lineTo(0, sw);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        /* 3) 中心四角星芒 */
        const sr = 22 * hk;
        ctx.fillStyle = 'rgba(255, 255, 248, ' + (hk * 0.92) + ')';
        ctx.beginPath();
        ctx.moveTo(0, -sr); ctx.lineTo(sr * 0.2, -sr * 0.2);
        ctx.lineTo(sr, 0); ctx.lineTo(sr * 0.2, sr * 0.2);
        ctx.lineTo(0, sr); ctx.lineTo(-sr * 0.2, sr * 0.2);
        ctx.lineTo(-sr, 0); ctx.lineTo(-sr * 0.2, -sr * 0.2);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      /* 底部 Boss 血条 */
      drawBossHud(ctx, b);
    }

    /* 4. 粒子火花 + 口琴传送音符光柱特效 */
    for(const tf of teleFx){
      const k = Math.max(0, Math.min(1, tf.t / tf.dur));
      const a = k < 0.2 ? (k / 0.2) : (1 - (k - 0.2) / 0.8);
      const sx = X(0) + tf.x, sy = Y(0) + tf.y;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      /* 垂直光柱 */
      const w = (16 + (1 - k) * 14) * a;
      const g = ctx.createLinearGradient(0, sy - 96, 0, sy + 12);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.55, tf.hex || '#ffe29a');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = a * 0.65;
      ctx.fillStyle = g;
      ctx.fillRect(sx - w / 2, sy - 96, w, 108);
      /* 地面扩散音符光环 */
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = tf.hex || '#ffe29a';
      ctx.lineWidth = 2.4 * a;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 4, 12 + k * 34, (12 + k * 34) * 0.48, 0, 0, 7);
      ctx.stroke();
      /* 上升音符微粒 */
      ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#fff9e6';
      ctx.fillText('♪', sx - 10 - k * 8, sy - 14 - k * 38);
      ctx.fillText('♫', sx + 10 + k * 8, sy - 6 - k * 46);
      ctx.restore();
    }
    for(const pt of particles){
      const a = Math.max(0, 1 - pt.t / pt.life);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(X(0) + pt.x, Y(0) + pt.y, pt.r * a, 0, 7);
      ctx.fill();
      ctx.restore();
    }
  }

  /* 荆棘女王两帧（mob_queen_idle / mob_queen_rage） */
  const QUEEN = {};
  function queenImg(b){
    const f = (b.castT > 0 || b.phase >= 2) && b.stun <= 0 ? 'rage' : 'idle';
    if(!QUEEN[f]){
      const im = new Image();
      im.onload = function(){ im.ok = true; };
      im.src = '../assets/flowerdun/mob_queen_' + f + '.webp';
      QUEEN[f] = im;
    }
    const im = QUEEN[f];
    return (im && im.ok) ? im : null;
  }

  /* 守像四向（n_statue_down/up/left/right.webp） */
  const STATUE4 = {};
  function sprStatue(face){
    const f = (face === 'up' || face === 'left' || face === 'right') ? face : 'down';
    if(!STATUE4[f]){
      const im = new Image();
      im.onload = function(){ im.ok = true; };
      im.src = '../assets/flowerdun/n_statue_' + f + '.webp';
      STATUE4[f] = im;
    }
    const im = STATUE4[f];
    return (im && im.ok) ? im : null;
  }

  let STATUE = null;
  function nStatue(){
    if(STATUE === null){
      STATUE = new Image();
      STATUE.onload = function(){ STATUE.ok = true; };
      STATUE.src = '../assets/flowerdun/n_statue.webp';
    }
    return (STATUE && STATUE.ok) ? STATUE : null;
  }

  /* 本体挥砍命中钩子（第174轮：接入 hitSet 按刀去重，一刀最多命中或弹刀 1 次！） */
  function ruinSweep(a0, a1, reach, dmg, hitSet){
    const st = window.RUIN_MAP && window.RUIN_MAP.cur();
    if(!st) return false;
    dmg = Math.max(1, Math.round(dmg || 1));
    const p = P();
    let hit = false;
    const fx = p.x + Math.cos((a0 + a1) / 2) * 26;
    const fy = p.y + Math.sin((a0 + a1) / 2) * 26;
    if(window.NekoMobs && window.NekoMobs.list.length){
      if(window.NekoMobs.hit(makeW(st), fx / TS, fy / TS, dmg, .95, hitSet)){
        hit = true;
        spawnFx(fx, fy, '#ffe69a', 8, 80);
        if(window.ruinCombatHitFX) window.ruinCombatHitFX(fx, fy - 10, [255, 224, 140], false);
        if(window.ruinCombatPop) window.ruinCombatPop(fx, fy - 18, dmg, 'normal');
      }
    }
    const b = st.boss;
    if(b && !b.dead && !(hitSet && hitSet.has('ruin_boss'))){
      const d = Math.hypot(p.x - b.x * TS, p.y - b.y * TS);
      if(d < 82){
        if(hitSet) hitSet.add('ruin_boss');
        if(b.queen){
          /* 荆棘女王：护盾未破且未晕眩时弹刀 */
          if(b.shield > 0 && b.stun <= 0){
            const hx = p.x + (b.x * TS - p.x) * 0.5, hy = p.y + (b.y * TS - p.y) * 0.5;
            spawnFx(hx, hy, '#a8f0b0', 8, 75);
            if(window.ruinBlockFX) window.ruinBlockFX(hx, hy - 10, false);
            if(window.ruinCombatPop) window.ruinCombatPop(b.x * TS, b.y * TS - 56, '护盾', 'block');
            if(window.toast) toast('🌿 荆棘护盾挡住了攻击');
            if(window.hudTone) hudTone(150, .15, 'square', .07);
          } else {
            const p2Hp = Math.round(b.maxhp * 2 / 3), p3Hp = Math.round(b.maxhp / 3);
            let actual = dmg;
            let phaseBreak = 0;
            if(b.phase === 1 && b.hp - dmg <= p2Hp){
              actual = Math.max(1, b.hp - p2Hp);
              b.hp = p2Hp;
              phaseBreak = 2;
            } else if(b.phase === 2 && b.hp - dmg <= p3Hp){
              actual = Math.max(1, b.hp - p3Hp);
              b.hp = p3Hp;
              phaseBreak = 3;
            } else {
              b.hp = Math.max(0, b.hp - dmg);
            }
            b.hitFx = .55;
            spawnFx(b.x * TS, (b.y - .4) * TS, '#ff98d6', 12, 95);
            if(window.ruinCombatHitFX) window.ruinCombatHitFX(b.x * TS, b.y * TS - 36, [255, 130, 210], true);
            if(window.ruinCombatPop) window.ruinCombatPop(b.x * TS, b.y * TS - 62, actual, 'crit');
            if(window.ruinShake) window.ruinShake(0, 3, 0.14);
            if(window.hudTone) hudTone(780, .18, 'triangle', .11, -240);
            if(phaseBreak === 2){
              b.phase = 2; b.stun = 0; b.spikeCd = 1.6;
              if(st.stones[1]) st.stones[1].lit = false;
              queenSummonVines(st, 2);
              if(window.NekoMobs && !b.beeSpawned){
                b.beeSpawned = true;
                window.NekoMobs.spawn('bee', 3.5, 2.5, { path:[[3.5,2.5],[11.5,2.5],[11.5,6.5],[3.5,6.5]] });
              }
              spawnFx(b.x * TS, (b.y - .4) * TS, '#d87bff', 20, 120);
              if(window.toast) toast('🌹 荆棘女王进入二阶段！');
            } else if(phaseBreak === 3){
              b.phase = 3; b.stun = 0; b.spikeCd = 1.2;
              queenSummonVines(st, 2);
              spawnFx(b.x * TS, (b.y - .4) * TS, '#ff6ea8', 22, 130);
              if(window.toast) toast('🔥 荆棘女王进入终幕！');
            } else if(b.hp <= 0){
              b.dead = true; b.spikes = [];
              if(window.NekoMobs) window.NekoMobs.clear();
              spawnFx(b.x * TS, (b.y - .4) * TS, '#ffb6e0', 26, 130);
              if(window.ruinDeepCleared) window.ruinDeepCleared();
            } else {
              if(window.toast) toast('🌹 击中荆棘女王！（' + Math.max(0, Math.round(b.hp)) + '/' + Math.round(b.maxhp) + '）');
            }
            hit = true;
          }
        } else {
          /* 花冠守像：正面 ~130° 石壳弹刀，侧面与背后（diff > 1.15）或晕眩可打花核 */
          const ang = Math.atan2(p.y - b.y * TS, p.x - b.x * TS);
          let diff = Math.abs(((ang - b.aim + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          const behind = diff > 1.15 || b.stun > 0;
          if(!behind){
            const hx = p.x + (b.x * TS - p.x) * 0.5, hy = p.y + (b.y * TS - p.y) * 0.5;
            spawnFx(hx, hy, '#ffe8a8', 8, 80);
            if(window.ruinBlockFX) window.ruinBlockFX(hx, hy - 10, false);
            if(window.ruinCombatPop) window.ruinCombatPop(b.x * TS, b.y * TS - 56, '石壳', 'block');
            if(window.toast) toast('🛡️ 正面石壳纹丝不动');
            if(window.hudTone) hudTone(140, .16, 'square', .07);
          } else {
            b.hp = Math.max(0, b.hp - dmg); b.hitFx = .55; b.lockTurn = Math.max(b.lockTurn || 0, 0.55);
            spawnFx(b.x * TS, (b.y - .4) * TS, '#ffd98a', 12, 95);
            if(window.ruinCombatHitFX) window.ruinCombatHitFX(b.x * TS, b.y * TS - 36, [255, 214, 120], true);
            if(window.ruinCombatPop) window.ruinCombatPop(b.x * TS, b.y * TS - 62, dmg, 'crit');
            if(window.ruinShake) window.ruinShake(0, 3, 0.14);
            if(window.hudTone) hudTone(760, .18, 'square', .1, -260);
            if(window.toast) toast('✨ 花核裂开了！（' + Math.max(0, Math.round(b.hp)) + '/' + Math.round(b.maxhp) + '）');
            if(b.hp <= 0){
              b.dead = true; b.ring = null; b.dash = null;
              spawnFx(b.x * TS, (b.y - .4) * TS, '#ffe2a0', 24, 120);
              if(window.ruinBossCleared) window.ruinBossCleared();
            }
            hit = true;
          }
        }
      }
    }
    return hit;
  }

  /* 第168/174轮：口琴与白石传送落地回调 → 踩扁落点怪物 + 短暂无敌 + 让花冠守像硬直 1.6s 方便绕背出刀 */
  window.ruinOnTeleport = function(scene, wx, wy){
    justTeleT = 0.75;
    const st = window.RUIN_MAP && window.RUIN_MAP.state(scene);
    if(!st) return 0;
    if(st.boss && !st.boss.queen && !st.boss.dead){
      st.boss.lockTurn = Math.max(st.boss.lockTurn || 0, 2.0);
    }
    if(!window.NekoMobs) return 0;
    const n = window.NekoMobs.stomp(makeW(st), { x: wx / TS, y: wy / TS });
    if(n > 0){
      spawnFx(wx, wy, '#9eff8a', 16, 100);
      if(window.ruinCombatHitFX) window.ruinCombatHitFX(wx, wy - 8, [145, 255, 130], true);
      if(window.ruinCombatPop) window.ruinCombatPop(wx, wy - 24, '踩扁!', 'crit');
      if(window.ruinShake) window.ruinShake(0, 4, 0.18);
      if(window.hudTone) hudTone(460, .2, 'triangle', .12, -200);
      if(window.toast) toast('💥 传送落地一脚踩扁了怪物！');
    }
    return n;
  };

  /* 第170轮：口琴/余音石传送光柱 + 音符粒子特效 */
  window.ruinTeleFX = function(x0, y0, x1, y1, hex){
    const col = hex || '#ffe29a';
    if(x0 != null && y0 != null){
      teleFx.push({ x: x0, y: y0, hex: col, t: 0, dur: 0.45 });
      spawnFx(x0, y0, col, 10, 80);
    }
    if(x1 != null && y1 != null){
      teleFx.push({ x: x1, y: y1, hex: col, t: 0, dur: 0.55 });
      spawnFx(x1, y1, col, 12, 95);
    }
  };

  /* 第168轮：孢子菇雾里禁止吹口琴 */
  window.ruinCanBlow = function(scene){
    const st = window.RUIN_MAP && window.RUIN_MAP.state(scene);
    if(!st || !window.NekoMobs) return true;
    return window.NekoMobs.canBlow(makeW(st));
  };

  /* 第168轮：女王房松土花苞绽放 → 直接震碎女王 1 层护盾 */
  window.ruinBossBudHit = function(st){
    if(st && st.boss && st.boss.queen && !st.boss.dead){
      queenBreakShield(st, 1, '🌸 松土花苞盛放，圣光震碎了女王一层荆棘护盾！');
    }
  };

  function ruinHurt(n, msg, opt){
    if(window.ruinDamage) return window.ruinDamage(n, msg, opt);
    return false;
  }
  window.ruinHurt = ruinHurt;
  window.ruinSeed = function(d){ seeds = Math.max(0, seeds + d); if(window.ruinSeedSync) window.ruinSeedSync(seeds); };

  /* 第178轮：把花苑遗迹与荆棘回廊的全体可攻击小怪及双 Boss 注册进通用锁定表（Q 锁定 / Tab 切换 / C酱弹幕命中） */
  const RUIN_MOB_NAMES = { vine:'藤蔓怪', bee:'小花蜂', shroom:'孢子菇', thief:'偷石精' };
  window.NEKO_LOCK_PROVIDERS = window.NEKO_LOCK_PROVIDERS || [];
  window.NEKO_LOCK_PROVIDERS.push(function(scene){
    if(!scene || String(scene).indexOf('ruin') !== 0) return [];
    const st = window.RUIN_MAP && window.RUIN_MAP.state(scene);
    if(!st) return [];
    const out = [];
    /* 1. 房间 Boss（花冠守像 / 荆棘女王） */
    if(st.boss && !st.boss.dead){
      const b = st.boss;
      out.push({
        id: 'ruin_boss_' + scene,
        name: b.queen ? '荆棘女王' : '花冠守像',
        x: b.x * TS, y: b.y * TS, z: 0, foot: b.queen ? 62 : 56,
        lockRange: 340, breakRange: 400, shotR: 28,
        onShot: function(dmg, sh){
          if(b.dead) return false;
          if(b.queen){
            if(b.shield > 0){
              spawnFx(b.x * TS, (b.y - .35) * TS, '#7de078', 8, 60);
              if(window.ruinCombatPop) window.ruinCombatPop(b.x * TS, (b.y - .6) * TS, '护盾', 'block');
              return true;
            }
            const d = Math.max(1, Math.round(dmg || 5));
            b.hp -= d; b.hitFx = 0.25;
            if(window.ruinCombatHitFX) window.ruinCombatHitFX(b.x * TS, (b.y - .35) * TS, [255, 160, 215], false);
            if(window.ruinCombatPop) window.ruinCombatPop(b.x * TS, (b.y - .6) * TS, d, 'normal');
            if(b.hp <= 0){
              b.dead = true;
              spawnFx(b.x * TS, (b.y - .4) * TS, '#ffb6ea', 26, 130);
              if(window.ruinBossCleared) window.ruinBossCleared();
            }
            return true;
          } else {
            /* 花冠守像：正面弹开，绕背或晕眩吃弹幕 */
            const ang = Math.atan2(sh.y - b.y * TS, sh.x - b.x * TS);
            let diff = Math.abs(((ang - b.dir) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
            if(b.stun <= 0 && diff <= 1.15){
              spawnFx(b.x * TS, (b.y - .3) * TS, '#ffe088', 6, 65);
              if(window.ruinCombatPop) window.ruinCombatPop(b.x * TS, (b.y - .55) * TS, '格挡', 'block');
              return true;
            }
            const d = Math.max(1, Math.round(dmg || 5));
            b.hp -= d; b.hitFx = 0.25;
            if(window.ruinCombatHitFX) window.ruinCombatHitFX(b.x * TS, (b.y - .35) * TS, [255, 224, 145], false);
            if(window.ruinCombatPop) window.ruinCombatPop(b.x * TS, (b.y - .6) * TS, d, 'normal');
            if(b.hp <= 0){
              b.dead = true; b.ring = null; b.dash = null;
              spawnFx(b.x * TS, (b.y - .4) * TS, '#ffe2a0', 24, 120);
              if(window.ruinBossCleared) window.ruinBossCleared();
            }
            return true;
          }
        }
      });
    }
    /* 2. 房间可攻击小怪（跳过不可消灭的哨兵石像） */
    if(window.NekoMobs && Array.isArray(window.NekoMobs.list)){
      for(let i = 0; i < window.NekoMobs.list.length; i++){
        const m = window.NekoMobs.list[i];
        if(!m || m.dead || m.type === 'sentry') continue;
        if(m._lid == null) m._lid = scene + '_m_' + (m.id || i) + '_' + Math.random().toString(36).slice(2, 6);
        out.push({
          id: m._lid,
          name: RUIN_MOB_NAMES[m.type] || '遗迹魔物',
          x: m.x * TS, y: m.y * TS, z: m.type === 'bee' ? 14 : 0, foot: 40,
          lockRange: 260, breakRange: 320, shotR: 22,
          onShot: function(dmg, sh){
            if(m.dead) return false;
            const d = Math.max(1, Math.round(dmg || 5));
            return !!window.NekoMobs.hit(makeW(st), sh.x / TS, sh.y / TS, 1.3, d, new Set());
          }
        });
      }
    }
    return out;
  });
  window.ruinSeeds = function(){ return seeds; };
  window.ruinResetActiveMobs = function(){ activeScene = ''; activeStRef = null; };
  window.ruinMobsUpdate = ruinMobsUpdate;
  window.ruinMobsDraw = ruinMobsDraw;
  window.ruinSweep = ruinSweep;
})();
