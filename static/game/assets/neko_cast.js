/* ============================================================================
 * 第122轮（A2023 法术施放演出）· assets/neko_cast.js
 * ----------------------------------------------------------------------------
 * 解决的问题：对手的法术原来是「瞬间结算」，玩家只看到自己的随从没了，
 * 分不清是被打死（伤害）还是被消灭（destroy），也不知道对面刚打的是什么牌。
 *
 * 演出分三段 + 一条记录：
 *   1 亮牌：法术卡从出牌方手牌区飞到屏幕中央放大，顶上挂「对手施放 / 你施放」，
 *          停留期间点任意处可跳过（信息必须给到，所以不跳过亮牌）。
 *   2 施法：卡缩小消散成光球，沿弧线飞向目标；范围法术改成斜雨落在那一排。
 *   3 命中：- 消灭（destroy）：紫色交叉斩 + 目标变灰 + 盖「消灭」印章
 *          - 伤害 / 范围：橙色闪光（伤害数字由本体自己的 dmgNum 播，不重复）
 *          - 治疗：绿色上升光点   - 增益：金色上箭头
 *   4 记录：屏幕左侧一列最近 8 张出过的牌，红边＝对手、蓝边＝自己，
 *          鼠标悬停显示「谁出的 / 卡面文字 / 打了谁 / 结果」。
 *
 * 全部 DOM + CSS + Web Animations，不用图片素材；开了「减少动态效果」时
 * 只留亮牌和一下闪光。
 * 第123轮：自己的法术也走同一套演出（停留更短、点一下跳过）；出牌记录扩展到
 * 随从 / 武器 / 场地（它们不亮牌，只记一条，顺手带上这一手的死亡与掉血）。
 * ==========================================================================*/
(function () {
  'use strict';

  const CSS = `
#nkcLayer{position:fixed;inset:0;pointer-events:none;z-index:60;overflow:hidden}
#nkcLayer.nkc-skippable{pointer-events:auto;cursor:pointer}
#nkcLayer .nkc-dim{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(60,30,50,.22),rgba(60,30,50,.42))}
#nkcLayer .nkc-show{position:absolute;left:50%;top:46%;transform-origin:center;will-change:transform,opacity}
#nkcLayer .nkc-tag{position:absolute;left:50%;top:-34px;transform:translateX(-50%);white-space:nowrap;
  padding:4px 14px;border-radius:999px;font-size:15px;font-weight:800;letter-spacing:.08em;
  background:#fff6f2;border:2.5px solid #f2a7b8;color:#9a4a5e;box-shadow:0 3px 0 #f2c3cf}
#nkcLayer .nkc-enemy .nkc-tag{border-color:#e88a9a;color:#b2405a}
#nkcLayer .nkc-me .nkc-tag{border-color:#8fb8ec;color:#3f6ea8;box-shadow:0 3px 0 #c6dbf5}
#nkcLayer .nkc-orb{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;
  background:radial-gradient(circle at 40% 35%,#fff 0 20%,var(--c) 55%,transparent 72%);
  filter:drop-shadow(0 0 8px var(--c)) drop-shadow(0 0 16px var(--c))}
#nkcLayer .nkc-trail{position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;
  background:var(--c);opacity:.6;filter:blur(1px)}
#nkcLayer .nkc-flash{position:absolute;border-radius:22px;
  background:radial-gradient(circle,var(--c) 0,transparent 70%);mix-blend-mode:screen}
#nkcLayer .nkc-slash{position:absolute;width:160%;height:7px;left:-30%;top:50%;margin-top:-3.5px;border-radius:6px;
  background:linear-gradient(90deg,transparent,#f3d9ff 20%,#fff 50%,#f3d9ff 80%,transparent);
  box-shadow:0 0 10px #b46cff,0 0 22px #8a3cf0;transform-origin:center}
#nkcLayer .nkc-xbox{position:absolute}
#nkcLayer .nkc-stamp{position:absolute;transform:translate(-50%,-50%) rotate(-12deg);padding:4px 12px;border-radius:8px;
  font-size:26px;font-weight:900;letter-spacing:4px;color:#8a3cf0;background:rgba(255,248,255,.92);
  border:3px solid #8a3cf0;box-shadow:0 0 0 2px #fff inset,0 0 14px rgba(138,60,240,.6);white-space:nowrap}
#nkcLayer .nkc-drop{position:absolute;width:3px;height:26px;border-radius:2px;
  background:linear-gradient(transparent,var(--c));transform:rotate(14deg)}
#nkcLayer .nkc-spark{position:absolute;width:8px;height:8px;background:var(--c);
  clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);
  filter:drop-shadow(0 0 4px var(--c))}
#nkcLayer .nkc-arrow{position:absolute;width:26px;height:30px;margin-left:-13px;
  background:linear-gradient(#fff3b0,#e0a018);
  clip-path:polygon(50% 0,100% 50%,68% 50%,68% 100%,32% 100%,32% 50%,0 50%);filter:drop-shadow(0 0 6px #ffd34a)}

#nkcHist{position:absolute;left:16px;top:46px;z-index:25;
  display:flex;flex-direction:row;gap:6px;pointer-events:auto}
#nkcHist:hover{z-index:38}
#nkcHist .nkc-h{position:relative;width:40px;height:40px;border-radius:11px;
  background:#fff6f2 center/cover no-repeat;border:3px solid #8fb8ec;
  box-shadow:0 2px 0 rgba(0,0,0,.14);cursor:default}
#nkcHist .nkc-h.nkc-enemy{border-color:#e88a9a}
#nkcHist .nkc-hc{position:absolute;left:-6px;top:-6px;width:19px;height:19px;border-radius:50%;
  background:#fff;border:2px solid #e8b48a;font-size:12px;font-weight:800;display:grid;
  place-items:center;color:#7a4656}
#nkcHist .nkc-hx{position:absolute;right:-5px;bottom:-5px;min-width:18px;height:18px;padding:0 3px;
  border-radius:9px;background:#8a3cf0;color:#fff;font-size:11px;font-weight:800;
  display:none;place-items:center}
#nkcHist .nkc-h.nkc-killed .nkc-hx{display:grid}
#nkcHist .nkc-h.nkc-new{animation:nkcIn .35s ease-out}
@keyframes nkcIn{from{transform:translateY(-14px) scale(.8);opacity:0}}
#nkcHist .nkc-tip{position:absolute;left:0;top:47px;width:206px;z-index:39;
  padding:9px 11px;border-radius:14px;background:#fff9f6;border:2px solid #f2a7b8;
  box-shadow:0 4px 0 #f2c3cf;color:#7a4656;font-size:12.5px;line-height:1.55;
  display:none;pointer-events:none}
#nkcHist .nkc-h:hover .nkc-tip{display:block}
#nkcHist .nkc-tip b{font-size:14.5px}
#nkcHist .nkc-who{font-size:11.5px;opacity:.72}
#nkcHist .nkc-res{margin-top:5px;padding-top:5px;border-top:1px dashed #f2c3cf}
#nkcHist .nkc-dead{color:#8a3cf0;font-weight:800}
`;

  const COLORS = {
    damage:  ['#ff9a3c', '#b8461a'],
    aoe:     ['#c08cff', '#5a2a9a'],
    destroy: ['#b46cff', '#5a1aa8'],
    heal:    ['#7fe0a0', '#2a8a52'],
    buff:    ['#ffd34a', '#a8741a'],
    freeze:  ['#7fd8ff', '#2a6a9a'],
    silence: ['#d8c8ff', '#6a4a9a'],
    other:   ['#ffb6c8', '#a8506a']
  };

  const reduce = typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  const CFG = {
    enemyHandSel: '#aiHand',
    myHandSel: '#myHand',
    showEnemyMs: 1100,
    showSelfMs: 420,
    speed: 1,
    history: true,
    historyMax: 8,
    /* 拖动出牌松手那一下也会被当成「点一下」——前 260ms 内的点击不算跳过，
       否则亮牌会一闪而过（看着像闪屏） */
    ignoreClickMs: 260
  };

  const T = ms => Math.max(30, Math.round(ms / (CFG.speed || 1)));
  const wait = ms => new Promise(r => setTimeout(r, T(ms)));
  const q = s => document.querySelector(s);

  function styleOnce() {
    if (document.getElementById('nkcStyle')) return;
    const s = document.createElement('style');
    s.id = 'nkcStyle';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  styleOnce();

  function layer() {
    let l = document.getElementById('nkcLayer');
    if (!l) { l = document.createElement('div'); l.id = 'nkcLayer'; document.body.appendChild(l); }
    return l;
  }
  function el(cls, parent, css) {
    const n = document.createElement('div');
    n.className = cls;
    if (css) for (const k in css) n.style.setProperty(k, css[k]);
    (parent || layer()).appendChild(n);
    return n;
  }
  function center(r) { return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }
  function anim(node, kf, ms, extra) {
    if (!node || !node.animate) return Promise.resolve();
    return node.animate(kf, Object.assign({ duration: T(ms), easing: 'ease-out', fill: 'forwards' }, extra))
      .finished.catch(() => { });
  }

  /* ---------------- 1 亮牌 ---------------- */
  /* 传进来的 card 是「卡牌数据」；卡面用调用方给的 html（真卡面），没有就用备用卡面 */
  function buildFace(card, html) {
    const box = document.createElement('div');
    box.style.cssText = 'position:relative;width:150px;height:200px;';
    if (html) {
      const inner = document.createElement('div');
      inner.className = 'card';
      inner.style.setProperty('--w', '150px');
      if (card && card.rarity) inner.dataset.rarity = card.rarity;   // 亮牌也带稀有度宝石
      inner.innerHTML = html;
      box.appendChild(inner);
      return box;
    }
    box.className = 'nkc-fallback';
    box.style.cssText += 'width:150px;height:200px;border-radius:16px;background:#fff6f2;' +
      'border:4px solid #f2a7b8;box-shadow:0 6px 0 #f2c3cf;display:flex;flex-direction:column;' +
      'align-items:center;padding:9px;box-sizing:border-box;color:#7a4656;position:relative';
    box.innerHTML = '<b style="font-size:17px;margin:2px 0 6px"></b>' +
      '<div style="width:100%;height:96px;border-radius:12px;background:#f6dde4 center/cover no-repeat"></div>' +
      '<p style="font-size:12.5px;text-align:center;margin:8px 4px 0;line-height:1.5"></p>' +
      '<span style="position:absolute;left:6px;top:6px;width:28px;height:28px;border-radius:50%;' +
      'background:#fff;border:3px solid #e8b48a;display:grid;place-items:center;font-weight:800"></span>';
    box.querySelector('b').textContent = card.name || '';
    box.querySelector('p').textContent = card.text || '';
    box.querySelector('span').textContent = card.cost != null ? card.cost : '';
    if (card.img) box.querySelector('div').style.backgroundImage = 'url("' + card.img + '")';
    return box;
  }

  async function showcase(o) {
    const L = layer();
    const dim = el('nkc-dim', L);
    dim.style.opacity = 0;
    const wrap = el('nkc-show ' + (o.side === 'enemy' ? 'nkc-enemy' : 'nkc-me'), L);
    const face = buildFace(o.card, o.html);
    wrap.appendChild(face);
    const tag = document.createElement('div');
    tag.className = 'nkc-tag';
    tag.textContent = o.side === 'enemy' ? '对手施放' : '你施放';
    wrap.appendChild(tag);

    const w = wrap.offsetWidth, h = wrap.offsetHeight;
    wrap.style.marginLeft = (-w / 2) + 'px';
    wrap.style.marginTop = (-h / 2) + 'px';
    const originRect = (o.fromEl && o.fromEl.getBoundingClientRect) ? o.fromEl.getBoundingClientRect() : null;
    const hand = center(originRect || q(o.side === 'enemy' ? CFG.enemyHandSel : CFG.myHandSel)?.getBoundingClientRect())
      || { x: innerWidth / 2, y: o.side === 'enemy' ? 0 : innerHeight };
    const dx = hand.x - innerWidth / 2, dy = hand.y - innerHeight * 0.46;
    const big = o.side === 'enemy' ? 1.22 : 1.1;

    anim(dim, [{ opacity: 0 }, { opacity: 1 }], 240);

    /* 停留期间点任意处跳过 —— 监听器在飞出动画「之前」就挂上，
     * 不然飞的那 300ms 里点一下会点空（看起来像点了没反应）。 */
    let skipFn = null;
    const t0 = performance.now();
    const skipped = new Promise(res => { skipFn = res; });
    const onClick = () => {
      if (!skipFn) return;
      if (performance.now() - t0 < (CFG.ignoreClickMs || 0)) return;
      const f = skipFn; skipFn = null; f();
    };
    L.classList.add('nkc-skippable');
    L.addEventListener('click', onClick);

    await anim(wrap, [
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.3) rotate(' + (o.side === 'enemy' ? 8 : -8) + 'deg)', opacity: 0 },
      { transform: 'translate(0,0) scale(' + big + ') rotate(0)', opacity: 1 }
    ], 300, { easing: 'cubic-bezier(.2,.9,.3,1.15)' });

    await Promise.race([
      skipped,
      new Promise(res => setTimeout(res, T(o.side === 'enemy' ? CFG.showEnemyMs : CFG.showSelfMs)))
    ]);
    L.removeEventListener('click', onClick);
    skipFn = null;
    L.classList.remove('nkc-skippable');

    anim(dim, [{ opacity: 1 }, { opacity: 0 }], 220).then(() => dim.remove());
    await anim(wrap, [
      { transform: 'scale(' + big + ')', opacity: 1, filter: 'brightness(1)' },
      { transform: 'scale(.16)', opacity: 0, filter: 'brightness(2.2)' }
    ], 240, { easing: 'ease-in' });
    wrap.remove();
  }

  /* ---------------- 2 施法（光球 / 雨） ---------------- */
  async function fly(from, to, c) {
    if (reduce) return;
    const orb = el('nkc-orb', null, { '--c': c, left: '0px', top: '0px' });
    const mx = (from.x + to.x) / 2 + (to.x > from.x ? -50 : 50);
    const my = Math.min(from.y, to.y) - 80;
    const trail = setInterval(() => {
      const r = orb.getBoundingClientRect();
      const t = el('nkc-trail', null, { '--c': c, left: (r.left + 13) + 'px', top: (r.top + 13) + 'px' });
      anim(t, [{ opacity: .6, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.2)' }], 280)
        .then(() => t.remove());
    }, 32);
    await anim(orb, [0, .5, 1].map((t, i) => {
      const p = i === 0 ? from : i === 1 ? { x: mx, y: my } : to;
      return { transform: 'translate(' + p.x + 'px,' + p.y + 'px) scale(' + (i === 1 ? 1.18 : 1) + ')' };
    }), 400, { easing: 'cubic-bezier(.4,0,.6,1)' });
    clearInterval(trail);
    orb.remove();
  }
  async function rain(rects, c) {
    if (reduce || !rects.length) return;
    const l = Math.min.apply(null, rects.map(r => r.left)) - 16;
    const r = Math.max.apply(null, rects.map(r => r.right)) + 16;
    const top = Math.min.apply(null, rects.map(r => r.top));
    const bot = Math.max.apply(null, rects.map(r => r.bottom));
    const jobs = [];
    for (let i = 0; i < 24; i++) {
      const d = el('nkc-drop', null, { '--c': c, left: (l + Math.random() * (r - l)) + 'px', top: (top - 110) + 'px' });
      jobs.push(anim(d, [{ transform: 'translate(0,0) rotate(14deg)', opacity: 0 },
      { opacity: 1, offset: .2 },
      { transform: 'translate(-26px,' + (bot - top + 110) + 'px) rotate(14deg)', opacity: 0 }
      ], 460, { delay: T(Math.random() * 260), easing: 'ease-in' }).then(() => d.remove()));
    }
    await Promise.all(jobs);
  }

  /* ---------------- 3 命中 ---------------- */
  function flash(rect, c) {
    const f = el('nkc-flash', null, {
      '--c': c, left: (rect.left - 16) + 'px', top: (rect.top - 16) + 'px',
      width: (rect.width + 32) + 'px', height: (rect.height + 32) + 'px'
    });
    anim(f, [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], 420).then(() => f.remove());
  }
  function stamp(rect, name) {
    const p = center(rect);
    const box = el('nkc-xbox', null, {
      left: rect.left + 'px', top: rect.top + 'px',
      width: rect.width + 'px', height: rect.height + 'px'
    });
    for (const deg of [45, -45]) {
      const s = el('nkc-slash', box);
      anim(s, [
        { transform: 'rotate(' + deg + 'deg) scaleX(0)', opacity: 1 },
        { transform: 'rotate(' + deg + 'deg) scaleX(1)', opacity: 1, offset: .35 },
        { transform: 'rotate(' + deg + 'deg) scaleX(1)', opacity: 0 }
      ], 560, { delay: deg < 0 ? T(110) : 0 });
    }
    flash(rect, COLORS.destroy[0]);
    const st = el('nkc-stamp', null, { left: p.x + 'px', top: p.y + 'px' });
    st.textContent = '消灭';
    anim(st, [
      { transform: 'translate(-50%,-50%) rotate(-12deg) scale(2.2)', opacity: 0 },
      { transform: 'translate(-50%,-50%) rotate(-12deg) scale(1)', opacity: 1, offset: .25 },
      { transform: 'translate(-50%,-50%) rotate(-12deg) scale(1)', opacity: 1, offset: .8 },
      { opacity: 0 }
    ], 900, { delay: T(160), easing: 'cubic-bezier(.2,1.3,.4,1)' })
      .then(() => { st.remove(); box.remove(); });
  }
  function healSpark(rect, c) {
    flash(rect, c);
    for (let i = 0; i < 7; i++) {
      const s = el('nkc-spark', null, {
        '--c': c, left: (rect.left + Math.random() * rect.width) + 'px',
        top: (rect.bottom - 8) + 'px'
      });
      anim(s, [{ transform: 'translateY(0)', opacity: 1 },
      { transform: 'translateY(' + (-rect.height * .8) + 'px)', opacity: 0 }], 720, { delay: T(i * 55) })
        .then(() => s.remove());
    }
  }
  function buffArrow(rect, c) {
    const p = center(rect);
    const a = el('nkc-arrow', null, { left: p.x + 'px', top: (rect.bottom - 26) + 'px' });
    anim(a, [{ transform: 'translateY(0)', opacity: 0 }, { opacity: 1, offset: .2 },
    { transform: 'translateY(' + (-rect.height * .6) + 'px)', opacity: 0 }], 720).then(() => a.remove());
    flash(rect, c);
  }

  /* 结算结果 → 命中表现。kind 由法术类型决定，killed 的随从盖「消灭」章。 */
  function mark(kind, results) {
    if (!results || !results.length) return;
    const c = (COLORS[kind] || COLORS.other)[0];
    for (const r of results) {
      if (!r.rect) continue;
      if (r.killed && kind === 'destroy') stamp(r.rect, r.name);
      else if (r.killed) { flash(r.rect, COLORS.damage[0]); }
      else if (kind === 'heal' && r.heal > 0) healSpark(r.rect, c);
      else if (kind === 'buff') buffArrow(r.rect, c);
      else if (r.dmg > 0) flash(r.rect, c);
      else flash(r.rect, c);
    }
  }

  /* ---------------- 4 出牌记录 ---------------- */
  function histSide(side) { return side === 'enemy' ? 'nkc-enemy' : 'nkc-me'; }

  /* 结算结果 → 一行行文字。r.note 是调用方直接给的整句（随从/武器/场地用）。 */
  function resultLines(results, kind) {
    const out = [];
    for (const r of (results || [])) {
      if (r.note) { out.push({ text: r.note, dead: false }); continue; }
      const dead = !!r.killed;
      let t;
      if (kind === 'destroy') t = r.name + ' 被消灭';
      else if (kind === 'heal') t = r.name + ' 回复 ' + (r.heal || 0);
      else if (kind === 'buff' || r.grew) t = r.name + ' 获得增益';
      else if (kind === 'freeze') t = r.name + ' 被冻结';
      else if (kind === 'silence') t = r.name + ' 被沉默';
      else t = r.name + (r.dmg > 0 ? ' 受到 ' + r.dmg + ' 点伤害' : ' 受影响') + (dead ? '，阵亡' : '');
      out.push({ text: t, dead: dead });
    }
    return out;
  }

  function hist(side, card, results, kind) {
    if (!CFG.history) return;
    /* 挂在 1280×720 舞台里（跟其它 UI 一起缩放），放在顶部左侧空档 */
    let H = document.getElementById('nkcHist');
    if (!H) {
      H = document.createElement('div');
      H.id = 'nkcHist';
      (document.getElementById('app') || document.body).appendChild(H);
    }
    const h = document.createElement('div');
    h.className = 'nkc-h nkc-new ' + histSide(side);
    if (card.img) {
      h.style.backgroundImage = 'url("' + card.img + '")';
    } else if (card.glyph) {
      h.style.background = card.bg || 'linear-gradient(155deg,#ffe9a8,#d99a32)';
      h.style.display = 'flex';
      h.style.alignItems = 'center';
      h.style.justifyContent = 'center';
      h.style.fontSize = '22px';
    }
    h.innerHTML = (card.img ? '' : (card.glyph ? '<span style="line-height:1;filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))">' + card.glyph + '</span>' : '')) +
      '<span class="nkc-hc"></span><span class="nkc-hx"></span>' +
      '<div class="nkc-tip"><div class="nkc-who"></div><b></b><div class="nkc-txt"></div>' +
      '<div class="nkc-res"></div></div>';
    h.querySelector('.nkc-hc').textContent = card.cost != null ? card.cost : '';
    h.querySelector('.nkc-who').textContent = side === 'enemy' ? '对手打出' : '你打出';
    h.querySelector('b').textContent = card.name || '';
    h.querySelector('.nkc-txt').textContent = card.text || '';
    const res = h.querySelector('.nkc-res');
    let dead = 0;
    for (const r of (results || [])) if (r.killed) dead++;
    const lines = resultLines(results, kind);
    for (const ln of lines) {
      const line = document.createElement('div');
      if (ln.dead) line.className = 'nkc-dead';
      line.textContent = ln.text;
      res.appendChild(line);
    }
    res.style.display = lines.length ? '' : 'none';
    h.classList.toggle('nkc-killed', dead > 0);
    h.querySelector('.nkc-hx').textContent = dead > 1 ? '×' + dead : '×';
    H.appendChild(h);                                   // 横向：最新在右
    while (H.children.length > CFG.historyMax) H.firstChild.remove();
  }

  /* ---------------- 快照 / 差异 ---------------- */
  /* snap()：结算前抓一份「双方英雄血量 + 每个随从的血量/位置」 */
  function snap() {
    const out = { myHp: null, aiHp: null, units: {} };
    const G = window.__dbg && window.__dbg.G;
    if (!G) return out;
    out.myHp = G.my.hp;
    out.aiHp = G.ai.hp;
    for (const side of ['my', 'ai']) {
      for (const u of G[side].board) {
        const e = document.querySelector('[data-uid="' + u.uid + '"]');
        out.units[u.uid] = {
          side: side, name: u.name, hp: u.hp, maxHp: u.maxHp,
          rect: e ? e.getBoundingClientRect() : null
        };
      }
      /* 英雄：血条位置（打脸特效落在血条上） */
      const bar = document.querySelector(side === 'my' ? '#barMyHp' : '#barOppHp');
      out['bar_' + side] = bar ? bar.getBoundingClientRect() : null;
    }
    return out;
  }
  function diff(pre) {
    const out = [];
    const G = window.__dbg && window.__dbg.G;
    if (!G || !pre) return out;
    for (const uid in pre.units) {
      const b = pre.units[uid];
      const after = G[b.side].board.filter(u => u.uid === uid)[0];
      const killed = !after;
      const dmg = killed ? b.hp : Math.max(0, b.hp - after.hp);
      const heal = killed ? 0 : Math.max(0, after.hp - b.hp);
      /* 生命上限也涨了 = 被强化（+1/+1 这种），不是「被治疗」 */
      const grew = !killed && after.maxHp !== b.maxHp;
      /* 只记真的被波及的（没掉血没回血的随从别塞进出牌记录） */
      if (!killed && !dmg && !heal && !grew) continue;
      out.push({ name: b.name, rect: b.rect, dmg: dmg, heal: heal, killed: killed, grew: grew });
    }
    /* 英雄掉血 / 回血 */
    if (pre.myHp != null && G.my.hp !== pre.myHp && pre.bar_my)
      out.push({ name: '你的英雄', rect: pre.bar_my, dmg: Math.max(0, pre.myHp - G.my.hp), heal: Math.max(0, G.my.hp - pre.myHp), killed: false });
    if (pre.aiHp != null && G.ai.hp !== pre.aiHp && pre.bar_ai)
      out.push({ name: '对手英雄', rect: pre.bar_ai, dmg: Math.max(0, pre.aiHp - G.ai.hp), heal: Math.max(0, G.ai.hp - pre.aiHp), killed: false });
    return out;
  }

  /* 法术 → 演出类别 */
  const SPELL_KIND = {
    aoe1: 'aoe', aoe2: 'aoe', arcane1: 'aoe', freezeAll: 'freeze', destroyAll: 'destroy', missiles3: 'damage',
    destroyOne: 'destroy', dmg1: 'damage', dmg5: 'damage', freeze: 'freeze', silence: 'silence',
    heal2: 'heal', heal4: 'heal', healAll2: 'heal', healAll3: 'heal',
    buff11: 'buff', buff22: 'buff', buffAll11: 'buff', buffAll12: 'buff'
  };
  /* 这几张没有画面可演，亮牌只会白等 1 秒（抽牌 / 跳费 / 幸运币）*/
  const QUIET_SPELL = { draw1: 1, draw2: 1, draw1spell: 1, mana1: 1, ramp: 1 };
  function kindOfSpell(card) {
    if (!card) return 'other';
    return SPELL_KIND[card.spell] || 'other';
  }
  function isQuiet(card) { return !!(card && QUIET_SPELL[card.spell]); }

  const CAST = {
    cfg: CFG,
    busy: false,
    get speed() { return CFG.speed; },
    setSpeed(v) { CFG.speed = (+v || 1); try { localStorage.setItem('neko_cast_speed', CFG.speed); } catch (e) { } },

    /* 主入口：show → fly → run（结算）→ mark → hist → then */
    async spell(o) {
      if (!o || !o.card) { o && o.run && o.run(); o && o.then && o.then(); return; }
      const card = o.card;
      const html = o.html || null;
      const kind = o.kind || kindOfSpell(card);
      const pre = o.snap || snap();
      CAST.busy = true;
      try {
        await showcase({ card: card, side: o.side, html: html, fromEl: o.fromEl });
        const rects = Object.keys(pre.units).map(k => pre.units[k].rect).filter(Boolean);
        if (kind === 'aoe') await rain(rects, (COLORS.aoe)[0]);
        else {
          /* 单体：优先飞向调用方指的那一个（自己出牌时知道打谁），
             没指就朝场上第一个随从，别七颗一起飞 */
          const aim = o.targetRect || rects[0];
          if (aim && !reduce) {
            await fly({ x: innerWidth / 2, y: innerHeight * .46 }, center(aim), (COLORS[kind] || COLORS.other)[0]);
          }
        }
        if (typeof o.run === 'function') o.run();
        const results = diff(pre);
        mark(kind, results);
        hist(o.side, { name: card.name, cost: card.cost, text: card.text, img: o.img }, results, kind);
      } catch (e) {
        try { console.warn('[NekoCast]', e); } catch (_) { }
        if (o && typeof o.run === 'function' && !o._ran) { o._ran = true; o.run(); }
      } finally {
        CAST.busy = false;
      }
      if (typeof o.then === 'function') o.then();
    },

    /* 自己出牌不打断节奏：不亮牌，只记一条出牌记录（可选） */
    log(side, card, pre, kind) {
      try { hist(side, card || {}, diff(pre), kind || kindOfSpell(card)); } catch (e) { }
    },

    /* 随从 / 武器 / 场地：不演法术（它们上场本身就有动画），只记一条出牌记录。
     * lines 是调用方给的整句（如「上场 3/4」「装备 3/2」），pre 用来补上
     * 这一手顺带造成的死亡/掉血。 */
    play(side, card, pre, lines) {
      if (!CFG.history) return;
      const out = [];
      for (const t of (lines || [])) out.push({ note: t });
      if (pre) for (const r of diff(pre)) out.push(r);
      try { hist(side, card || {}, out, 'other'); } catch (e) { }
    },
    diff: diff,
    snap: snap,
    kindOfSpell: kindOfSpell,
    isQuiet: isQuiet,
    clearHist() { const H = document.getElementById('nkcHist'); if (H) H.innerHTML = ''; },

    /* 控制台调试：NekoCast.demo() 看一段陨石 + 消灭 + 墨雨 + 治疗 */
    async demo() {
      const G = window.__dbg && window.__dbg.G;
      if (!G) return 'no game';
      const pre = snap();
      await CAST.spell({ side: 'enemy', card: { name: '陨石术', cost: 4, text: '5 点伤害' }, kind: 'damage', snap: pre });
      await CAST.spell({ side: 'enemy', card: { name: '橡皮擦', cost: 5, text: '消灭敌方随从' }, kind: 'destroy', snap: snap() });
      await CAST.spell({ side: 'me', card: { name: '墨雨', cost: 4, text: '敌方随从 2 伤' }, kind: 'aoe', snap: snap() });
    }
  };

  window.NekoCast = CAST;
})();
