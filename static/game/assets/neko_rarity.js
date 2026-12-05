/* ============================================================================
 * 第122轮（A2019 卡牌稀有度美化）· assets/neko_rarity.js
 * ----------------------------------------------------------------------------
 * 不新画卡面，在现有卡框上叠四层，全 CSS：
 *   1 宝石徽章：普通＝珍珠（圆）/ 稀有＝蓝菱形 / 史诗＝紫六角 / 传说＝金星。
 *     只看形状也能分，色弱玩家也友好。替换掉原来的小圆点。
 *   2 外沿光晕：drop-shadow，顺着猫耳和蝴蝶结的轮廓发光（普通不发）。
 *   3 名字按稀有度上色（稀有蓝 / 史诗紫 / 传说深金），不占地方、一眼能认。
 *   4 流光 + 星星：史诗、传说每 6 秒一道斜向流光扫过立绘（每张随机错开）；
 *     传说再加 3 颗闪烁的小星。
 *
 * 第124轮（A2030 修正）：
 *   · 立绘内框（.nkr-rim）废弃 —— 卡框是花边异形，矩形描边会对不齐，露出一个
 *     长方形的边。装饰改为只在立绘内部做流光，边缘由卡框 PNG 盖住。
 *   · 宝石从卡底蝴蝶结挪回卡顶两只猫耳之间（原来小圆点的位置），缩小一圈，
 *     不再压住蝴蝶结；传说卡头顶已有皇冠，不重复放宝石。
 * 系统开了「减少动态效果」时全部静态。
 *
 * 用法：卡牌根元素挂 data-rarity="common|rare|epic|legend"（对局页用 legend），
 * 本模块自动扫全站并对新增卡牌生效（MutationObserver + rAF 合并）。
 * ==========================================================================*/
(function () {
  'use strict';

  const CSS = `
.card.nkr{position:relative}
.card.nkr{--nkr-c:#ffffff;--nkr-c2:#c9b8bd;--nkr-gem:8%}
.card.nkr-rare     {--nkr-c:#cfe4ff;--nkr-c2:#3f7fe6;--nkr-gem:9.5%;
                    filter:drop-shadow(0 0 3px rgba(70,140,255,.6))}
.card.nkr-epic     {--nkr-c:#ecd8ff;--nkr-c2:#8a46e6;--nkr-gem:10.5%;
                    filter:drop-shadow(0 0 4px rgba(150,80,255,.65)) drop-shadow(0 0 11px rgba(150,80,255,.25))}
.card.nkr-legendary{--nkr-c:#fff6c8;--nkr-c2:#e0a018;--nkr-gem:12%;
                    animation:nkrGlow 2.8s ease-in-out infinite}
@keyframes nkrGlow{
  0%,100%{filter:drop-shadow(0 0 4px rgba(255,195,50,.6))}
  50%    {filter:drop-shadow(0 0 9px rgba(255,195,50,.95)) drop-shadow(0 0 18px rgba(255,220,120,.35))}
}
/* 这些状态下卡牌自己的 filter 才是指示灯（可攻击 / 选中 / 冻结 / 放下…），
   稀有度的呼吸动画让位，只留宝石以示稀有度 */
.card.nkr-legendary.ready,.card.nkr-legendary.sel,.card.nkr-legendary.tgt,
.card.nkr-legendary.dis,.card.nkr-legendary.frozen,.card.nkr-legendary.sick,
.card.nkr-legendary.sleepy,.card.nkr-legendary.thawed,.card.nkr-legendary.locked,
.card.nkr-legendary:hover{animation:none}

/* 宝石挂在卡顶两只猫耳之间的空位（原来小圆点的位置），不压卡底蝴蝶结 */
.card.nkr .nkr-gem{position:absolute;left:50%;top:1.2%;bottom:auto;width:var(--nkr-gem);aspect-ratio:1;
  height:auto;transform:translateX(-50%);z-index:6;pointer-events:none;
  filter:drop-shadow(0 1px 0 #fff) drop-shadow(0 0 2px rgba(255,255,255,.9)) drop-shadow(0 1px 2px rgba(120,60,70,.45))}
.card.nkr .nkr-gem::before{content:"";position:absolute;inset:0;
  background:radial-gradient(circle at 34% 28%,#fff 0 14%,var(--nkr-c) 42%,var(--nkr-c2) 100%)}
.card.nkr .nkr-gem::after{content:"";position:absolute;left:24%;top:18%;width:28%;height:22%;
  border-radius:50%;background:rgba(255,255,255,.9);filter:blur(.5px)}
.card.nkr-common    .nkr-gem::before{border-radius:50%}
.card.nkr-rare      .nkr-gem::before{clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
.card.nkr-epic      .nkr-gem::before{clip-path:polygon(25% 4%,75% 4%,100% 50%,75% 96%,25% 96%,0 50%)}
.card.nkr-legendary .nkr-gem::before{clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 92%,50% 71%,21% 92%,32% 57%,2% 35%,39% 35%)}
.card.nkr-epic .nkr-gem::after,.card.nkr-legendary .nkr-gem::after{animation:nkrTwinkle 2.2s ease-in-out infinite}
@keyframes nkrTwinkle{0%,100%{opacity:.35}50%{opacity:1}}
/* 传说卡顶上已有皇冠，不再放宝石 */
.card.nkr-legendary .nkr-gem{display:none}

/* 名字按稀有度上色（奶油牌匾上的深色，保证可读） */
.card.nkr-rare      .nm{color:#2f6bb0}
.card.nkr-epic      .nm{color:#7a3cc8}
.card.nkr-legendary .nm{color:#a8700c;text-shadow:0 1px 0 rgba(255,255,255,.55)}

/* 立绘内框：卡框是花边异形，矩形描边对不齐（A2030 已废），留空规则兜旧 DOM */
.card.nkr .nkr-rim{display:none}

/* 立绘窗自成一个隔离层：里面的流光只在插画里扫，不会漏到卡框外露一圈方边 */
.card.nkr .art{isolation:isolate}

.card.nkr .nkr-foil{position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:3;
  mix-blend-mode:screen;opacity:0;background-size:260% 100%;
  background-image:linear-gradient(115deg,transparent 38%,var(--nkr-foil) 50%,transparent 62%);
  animation:nkrFoil 6s ease-in-out infinite}
.card.nkr-epic .nkr-foil     {--nkr-foil:rgba(225,185,255,.55)}
.card.nkr-legendary .nkr-foil{--nkr-foil:rgba(255,238,165,.75)}
@keyframes nkrFoil{
  0%{background-position:100% 0;opacity:0}
  6%{opacity:1}
  28%{background-position:0% 0;opacity:1}
  34%,100%{background-position:0% 0;opacity:0}
}

.card.nkr .nkr-spark{position:absolute;width:8%;aspect-ratio:1;height:auto;z-index:6;pointer-events:none;
  background:#fff7c8;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);
  filter:drop-shadow(0 0 3px #ffd34a);opacity:0;animation:nkrSpark 2.4s ease-in-out infinite}
@keyframes nkrSpark{0%,100%{opacity:0;transform:scale(.4)}45%{opacity:1;transform:scale(1)}}

@media (prefers-reduced-motion:reduce){
  .card.nkr-legendary{animation:none !important;filter:drop-shadow(0 0 6px rgba(255,195,50,.8))}
  .card.nkr .nkr-foil,.card.nkr .nkr-spark,.card.nkr .nkr-gem::after{animation:none !important}
  .card.nkr .nkr-foil{display:none}
}
`;

  const NAMES = ['common', 'rare', 'epic', 'legendary'];
  const ALIAS = {
    common: 0, normal: 0, rare: 1, epic: 2, legendary: 3, legend: 3, gold: 3,
    '普通': 0, '稀有': 1, '史诗': 2, '传说': 3, white: 0, blue: 1, purple: 2
  };
  const LABEL = { common: '普通', rare: '稀有', epic: '史诗', legendary: '传说' };

  const CFG = {
    cardSel: '.card',
    artSel: '.art',
    oldDotSel: '.rarity',
    /* 演出层里临时克隆出来的那张卡也跟着上，不然亮牌时没有宝石 */
    skipSel: '.nkr-skip',
    auto: true
  };

  function norm(r) {
    if (r == null) return 'common';
    if (typeof r === 'number' || /^\d$/.test(r)) return NAMES[+r] || 'common';
    const k = String(r).trim().toLowerCase();
    const v = (k in ALIAS) ? ALIAS[k] : ALIAS[String(r).trim()];
    return NAMES[v == null ? 0 : v];
  }

  function injectCSS() {
    if (document.getElementById('nkrStyle')) return;
    const s = document.createElement('style');
    s.id = 'nkrStyle';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  injectCSS();

  function rarityOf(el) {
    if (!el) return 'common';
    if (el.dataset && el.dataset.rarity) return norm(el.dataset.rarity);
    if (el.classList && el.classList.contains('leg')) return 'legendary';
    if (el.classList && el.classList.contains('lucky')) return 'legendary';
    return 'common';
  }
  function child(parent, cls) {
    let n = parent.querySelector(':scope > .' + cls);
    if (!n) { n = document.createElement('i'); n.className = cls; parent.appendChild(n); }
    return n;
  }
  function artOf(el) {
    if (!CFG.artSel) return null;
    let a = el.querySelector(CFG.artSel);
    if (a && getComputedStyle(a).position === 'static') a.style.position = 'relative';
    return a;
  }

  function apply(el, rarity) {
    if (!el || !el.classList || el.matches(CFG.skipSel)) return;
    const r = norm(rarity != null ? rarity : rarityOf(el));
    if (el.dataset.nkr === r && el.querySelector(':scope > .nkr-gem') && !el.querySelector('.nkr-rim')) return;
    el.dataset.nkr = r;
    el.classList.remove('nkr-' + NAMES[0], 'nkr-' + NAMES[1], 'nkr-' + NAMES[2], 'nkr-' + NAMES[3]);
    el.classList.add('nkr', 'nkr-' + r);

    const gem = child(el, 'nkr-gem');
    gem.title = LABEL[r];

    const art = artOf(el);
    if (art) {
      const rim = art.querySelector(':scope > .nkr-rim');
      if (rim) rim.remove();                       // 第124轮：矩形内框对不齐花边卡框，废弃
      const shiny = (r === 'epic' || r === 'legendary');
      const foil = art.querySelector(':scope > .nkr-foil');
      if (shiny) child(art, 'nkr-foil').style.animationDelay = (-Math.random() * 6).toFixed(2) + 's';
      else if (foil) foil.remove();
    }

    el.querySelectorAll(':scope > .nkr-spark').forEach(s => s.remove());
    if (r === 'legendary') {
      [[12, 22], [86, 30], [80, 62]].forEach(([x, y], i) => {
        const s = document.createElement('i');
        s.className = 'nkr-spark';
        s.style.left = x + '%';
        s.style.top = y + '%';
        s.style.animationDelay = (i * 0.8 + Math.random() * 0.5).toFixed(2) + 's';
        el.appendChild(s);
      });
    }

    if (CFG.oldDotSel) {
      const dot = el.querySelector(CFG.oldDotSel) ||
        (el.parentElement && el.parentElement.querySelector(':scope > ' + CFG.oldDotSel));
      if (dot) dot.style.visibility = 'hidden';   // 保留占位，不挤动排版
    }
  }

  function applyAll(root) {
    const list = (root || document).querySelectorAll(CFG.cardSel);
    for (const el of list) apply(el);
  }

  let pending = false;
  function watch() {
    applyAll();
    const mo = new MutationObserver(() => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; applyAll(); });
    });
    mo.observe(document.body, {
      childList: true, subtree: true,
      attributes: true, attributeFilter: ['data-rarity']
    });
  }

  window.NekoRarity = {
    apply: apply, applyAll: applyAll, norm: norm, cfg: CFG,
    /* 调试：前 4 张卡轮流套四种稀有度 */
    demo() {
      Array.prototype.slice.call(document.querySelectorAll(CFG.cardSel), 0, 4)
        .forEach((el, i) => { delete el.dataset.nkr; apply(el, NAMES[i]); });
    }
  };

  if (CFG.auto) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
    else watch();
  }
})();
