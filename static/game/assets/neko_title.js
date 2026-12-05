/* =====================================================================
 * 第112轮（A1973）：主界面新版标题画面
 * ---------------------------------------------------------------------
 * 照着《主界面新版补丁-A1973.md》落地：整图背景 + Ken Burns 慢推 + 鼠标视差
 * + 暗角/颗粒/柔光 + canvas 特效（花瓣 / 萤火虫 / 月晕 / 流星 / 窗灯呼吸 / 雾带）
 * + 进场演出 + 奶油键帽菜单 + 圈形转场 + 右上音量键 / 右下版本号。
 *
 * 与样板不一致的地方（都是接入需要，注释里标了「第112轮」）：
 *  ① 素材路径指向 ../assets/ui/title_bg_hd.webp 与 logo_hd.webp；
 *  ② 光点/月亮/花树的 u,v 按主界面图实测（tools/calib_*.py 找亮斑 → 人工核对），
 *     不再是占位值；
 *  ③ 菜单项与标题页原 MENU 一一对应（开始游戏 / 继续游戏 / 设置 / 制作组），
 *     HOOKS 由 title.html 里的接入片段改写（本文件只留会报警的默认实现）；
 *  ④ 「继续游戏」在样板里是直接开档，这里改成 keepTitle + 打开存档栏位面板，
 *     所以面板要在 #nt-root 之上（title.html 里把 .panel 提到 z-index 9100）；
 *  ⑤ 面板打开期间 NT.modal=true，块 D 的按键拦截让路，ESC/方向键还给面板；
 *  ⑥ 音效走标题页自己的 sfx()（本页没装 NekoSFX），接入片段里覆盖 NT.sfx。
 *
 * 全部塞在独立 DOM 层 #nt-root 里，z-index 9000，压在原标题画面上，不改原 html 结构。
 * ===================================================================== */
'use strict';

/* ===== 块 F：CFG / HOOKS ===== */
(function () {
  const NT = window.NekoTitle = window.NekoTitle || {};
  NT.builders = [];
  NT.frameHooks = [];
  const ev = {};
  NT.on = (n, f) => (ev[n] = ev[n] || []).push(f);
  NT.fire = (n, a) => (ev[n] || []).forEach(f => { try { f(a); } catch (e) { console.error('[NekoTitle]', n, e); } });

  NT.CFG = {
    BG_SRC: '../assets/ui/title_bg_hd.webp',
    BG_W: 1672, BG_H: 941,
    LOGO_SRC: '../assets/ui/logo_hd.webp',
    VERSION_TEXT: 'v0.32 · 第32轮',
    Z: 9000,
    FONT: '"Hiragino Maru Gothic ProN","Arial Rounded MT Bold","YouYuan","幼圆","Microsoft YaHei UI","PingFang SC",sans-serif',
    autoShow: true,

    cam: { enabled: true, scaleFrom: 1.00, scaleTo: 1.06, overscan: 1.04,
           panX: 0.010, panY: 0.006, duration: 36 },
    parallax: { enabled: true, px: 8, ease: 3 },
    look: { vignette: 0.55, soft: 0.5, grain: 0.07, soften: 'auto' },

    logo: { top: '3.5vh', width: 'min(38vw,62vh)' },
    menu: {
      bottom: '6vh', width: 'clamp(220px,19vw,360px)',
      transition: 'paw',
      items: [
        { id: 'start',    label: '开始游戏', hook: 'start' },
        { id: 'continue', label: '继续游戏', hook: 'continue', needSave: true, keepTitle: true },
        { id: 'settings', label: '设置',     hook: 'settings', keepTitle: true },
        { id: 'credits',  label: '制作组',   hook: 'credits',  keepTitle: true }
      ]
    },
    intro: { enabled: true, onlyFirst: true, black: 450, logoAt: 1500, menuAt: 2500, stagger: 140, total: 3600 },

    fx: {
      dprMax: 1.5,
      /* 花树：画面右上角那棵樱，枝子探到 u≈.78，花瓣往左下飘到草坡上 */
      petals: { count: 26,
        spawn: { x0: .78, x1: 1.0, y0: 0.0, y1: .16 },
        ground: [.44, .66],
        size: [6, 11], speed: 1,
        colors: ['#f6b9dc', '#e9a8e6', '#d7a9f4', '#fbd0ea'] },
      /* 萤火虫：左下花丛 / 右侧草坡都有绿点，悠怡身边绕一圈 */
      fireflies: { count: 36, zone: { x0: .04, x1: .99, y0: .60, y1: .95 } },
      /* 月亮：实测圆心 u=.798 v=.111，半径约 .042 */
      moon: { u: .798, v: .111, r: .042, spread: 3.2, alpha: .5, speed: .6 },
      meteor: { enabled: true, area: { x0: .04, x1: .55, y0: .03, y1: .20 },
                gap: [9, 22], length: .10, dist: .22 },
      fog: { enabled: true, bands: [
        { v: .66, h: .14, speed:  .008, alpha: .10, off: 0 },
        { v: .78, h: .12, speed: -.005, alpha: .08, off: .7 },
        { v: .58, h: .10, speed:  .004, alpha: .06, off: 1.2 } ] },
      /* 窗灯/街灯：坐标由 tools/calib_pts.py 找暖色亮斑得出，再用 tools/calib_check.py
       * 回贴原图 + 局部亮度复核（tools 里那套阈值），剔掉了三个偏暗/不暖的点
       * （.167/.349 墙角、.197/.431 阳台、.403/.493 地面装饰）。
       * 半径按 1672 宽的设计像素算（k = rect.w/1672 换算到屏幕）。 */
      lights: { alpha: .75, outEvery: [6, 14],
        list: [
          /* —— 猫耳大楼的窗（一格格亮着的玻璃幕墙）—— */
          [.198, .284, 11, 'win'], [.249, .272, 12, 'win'],
          [.185, .318, 12, 'win'], [.250, .313, 11, 'win'],
          [.243, .354, 13, 'win'], [.306, .377, 12, 'win'],
          [.306, .443, 12, 'win'],
          /* —— 左侧住宅 / 商铺的窗 —— */
          [.023, .399, 12, 'win'], [.095, .387, 11, 'win'],
          [.141, .415, 12, 'win'], [.174, .438, 12, 'win'],
          [.086, .498, 11, 'win'],
          /* —— 右侧联排店铺的橱窗 / 门头 —— */
          [.380, .434, 13, 'win'], [.433, .448, 12, 'win'],
          [.475, .483, 11, 'win'],
          /* —— 街灯（亮得更大更暖）—— */
          [.138, .527, 22, 'lamp'], [.179, .473, 26, 'lamp'],
          [.513, .492, 24, 'lamp'], [.433, .524, 24, 'lamp'],
          [.649, .486, 22, 'lamp'], [.690, .466, 16, 'lamp']
        ] }
    },

    sfx: { select: 'ui_select', confirm: 'ui_confirm', deny: 'ui_deny', intro: '' },
    legacy: { buttons: { start: null, continue: null, settings: null, credits: null }, saveKeys: [] }
  };

  function legacy(k) {
    const sel = NT.CFG.legacy.buttons[k], el = sel && document.querySelector(sel);
    if (el) { el.click(); return true; }
    console.warn('[NekoTitle] 没配置 legacy.buttons.' + k + '，请在 HOOKS.' + k + ' 里接游戏逻辑');
    return false;
  }
  /* 约定：start/continue 返回 false = 失败，标题保留；其他（含 undefined）= 成功，标题会关 */
  NT.HOOKS = {
    start:    () => legacy('start'),
    continue: () => legacy('continue'),
    settings: () => legacy('settings'),
    credits:  () => legacy('credits'),
    hasSave() {
      const L = NT.CFG.legacy;
      try {
        if (L.saveKeys.length) return L.saveKeys.some(k => !!localStorage.getItem(k));
        const el = L.buttons.continue && document.querySelector(L.buttons.continue);
        if (el) return !(el.disabled || el.classList.contains('disabled'));
      } catch (e) {}
      return true;
    },
    getMuted() { try { return localStorage.getItem('nt_muted') === '1'; } catch (e) { return false; } },
    setMuted(m) {
      try { localStorage.setItem('nt_muted', m ? '1' : '0'); } catch (e) {}
      try { if (window.NekoSFX && typeof NekoSFX.setMuted === 'function') NekoSFX.setMuted(m); } catch (e) {}
      try { if (window.Howler && Howler.mute) Howler.mute(m); } catch (e) {}
    }
  };
})();

/* ===== 块 A：CSS ===== */
(function () {
  const st = document.createElement('style');
  st.id = 'nt-style';
  st.textContent = `
#nt-root{position:fixed;inset:0;z-index:var(--nt-z,9000);overflow:hidden;background:#05070f;color:#5a3b2a;
  font-family:var(--nt-font);user-select:none;-webkit-user-select:none;touch-action:manipulation}
#nt-root *{box-sizing:border-box}
.nt-bgwrap{position:absolute;inset:0;overflow:hidden;z-index:1;transition:filter 2.6s cubic-bezier(.2,.6,.2,1)}
.nt-bgwrap.nt-pre{filter:blur(18px) brightness(.25) saturate(.8)}
.nt-bg{position:absolute;max-width:none;transform-origin:50% 50%;will-change:transform;user-select:none;-webkit-user-drag:none}
.nt-fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;opacity:0;transition:opacity 2.4s ease .4s}
#nt-root.nt-fx-on .nt-fx{opacity:1}
.nt-soft{position:absolute;inset:0;z-index:3;pointer-events:none;mix-blend-mode:screen;opacity:var(--nt-soft,.5);
  background:radial-gradient(ellipse 60% 55% at 28% 58%,rgba(255,196,130,.16),transparent 70%),
             radial-gradient(ellipse 30% 30% at 80% 18%,rgba(180,200,255,.12),transparent 70%)}
.nt-vig{position:absolute;inset:0;z-index:4;pointer-events:none;
  background:linear-gradient(to top,rgba(5,8,22,.5),transparent 38%),
             radial-gradient(ellipse 75% 70% at 50% 50%,transparent 55%,rgba(3,5,18,var(--nt-vig,.55)) 100%)}
.nt-grain{position:absolute;inset:-64px;z-index:5;pointer-events:none;opacity:var(--nt-grain,.07);
  mix-blend-mode:overlay;background-size:96px 96px;animation:nt-grain .9s steps(6) infinite}
@keyframes nt-grain{0%{transform:translate(0,0)}20%{transform:translate(-23px,17px)}40%{transform:translate(19px,-31px)}
  60%{transform:translate(-37px,-9px)}80%{transform:translate(29px,23px)}100%{transform:translate(0,0)}}
.nt-logo{position:absolute;left:0;right:0;margin:0 auto;top:var(--nt-logo-top,4vh);width:var(--nt-logo-w,min(40vw,66vh));
  z-index:6;opacity:0;pointer-events:none}
.nt-logo-float{position:relative}
.nt-logo img{display:block;width:100%;height:auto;filter:drop-shadow(0 6px 18px rgba(0,0,0,.45))}
.nt-logo img.nt-shine{position:absolute;left:0;top:0;filter:brightness(2.6) saturate(.5);
  clip-path:polygon(-50% 0,-35% 0,-45% 100%,-60% 100%)}
#nt-root.nt-logo-in .nt-logo{animation:nt-drop 1.1s cubic-bezier(.4,0,.6,1) both}
#nt-root.nt-logo-in .nt-logo-float{animation:nt-float 6s ease-in-out 1.3s infinite}
#nt-root.nt-logo-in .nt-shine{animation:nt-shine 9s linear 1.3s infinite}
@keyframes nt-drop{0%{transform:translateY(-110%) scale(1.05);opacity:0}55%{transform:translateY(3%) scale(1);opacity:1}
  72%{transform:translateY(-2.2%)}86%{transform:translateY(.8%)}100%{transform:none;opacity:1}}
@keyframes nt-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
@keyframes nt-shine{0%{clip-path:polygon(-50% 0,-35% 0,-45% 100%,-60% 100%)}
  14%,100%{clip-path:polygon(150% 0,165% 0,155% 100%,140% 100%)}}
.nt-menu{position:absolute;left:0;right:0;margin:0 auto;z-index:7;bottom:var(--nt-menu-bottom,7vh);
  width:var(--nt-btn-w,clamp(220px,19vw,360px));display:flex;flex-direction:column;gap:var(--nt-gap,1.5vh)}
#nt-root:not(.nt-menu-in) .nt-menu{visibility:hidden}
.nt-btn{all:unset;box-sizing:border-box;position:relative;display:flex;align-items:center;justify-content:center;
  height:var(--nt-btn-h,clamp(40px,5.6vh,68px));font:800 clamp(16px,2.3vh,26px)/1 var(--nt-font);
  letter-spacing:.18em;text-indent:.18em;color:#5a3b2a;cursor:pointer;
  background:linear-gradient(#fff8e2,#f8e6b8);border:3px solid #5a3b2a;border-radius:18px;
  box-shadow:0 5px 0 #3d2619,inset 0 3px 0 #ffc2d8,inset 0 -4px 0 rgba(214,170,120,.4),0 10px 18px rgba(0,0,0,.35);
  transition:transform .14s cubic-bezier(.3,1.6,.5,1),box-shadow .14s,filter .14s}
.nt-btn.nt-sel{transform:scale(1.07);background:linear-gradient(#fffbea,#ffe9b0);
  box-shadow:0 5px 0 #3d2619,inset 0 3px 0 #ffb3cf,inset 0 -4px 0 rgba(214,170,120,.4),
             0 0 0 3px rgba(255,214,140,.55),0 0 26px 6px rgba(255,200,120,.45),0 10px 18px rgba(0,0,0,.35)}
.nt-btn.nt-down,.nt-btn:active:not(.nt-off){transform:translateY(4px) scale(1.04);
  box-shadow:0 1px 0 #3d2619,inset 0 3px 0 #ffb3cf,inset 0 -3px 0 rgba(214,170,120,.4),0 4px 8px rgba(0,0,0,.35)}
.nt-btn.nt-off{filter:grayscale(1) brightness(.85);opacity:.55;cursor:not-allowed}
.nt-btn.nt-shake{animation:nt-shake .3s}
@keyframes nt-shake{0%,100%{translate:0}25%{translate:-6px}75%{translate:6px}}
.nt-btn .nt-paw{position:absolute;left:-48px;top:50%;width:38px;height:38px;margin-top:-19px;opacity:0;pointer-events:none}
.nt-btn.nt-sel .nt-paw{opacity:1;animation:nt-hop .7s ease-in-out infinite}
@keyframes nt-hop{0%,100%{transform:translate(0,0) rotate(-14deg)}50%{transform:translate(-6px,-5px) rotate(-6deg)}}
#nt-root.nt-menu-in .nt-btn{animation:nt-btn-in .55s cubic-bezier(.2,.9,.3,1.15) backwards;
  animation-delay:calc(var(--i) * var(--nt-stagger,.14s))}
@keyframes nt-btn-in{0%{opacity:0;transform:translateX(-40px) scale(.9)}100%{opacity:1;transform:none}}
.nt-corner{position:absolute;z-index:8;opacity:0;transition:opacity .8s}
#nt-root.nt-menu-in .nt-corner{opacity:1;transition-delay:.9s}
.nt-vol{all:unset;position:absolute;z-index:8;top:max(14px,2.2vh);right:max(14px,1.6vw);
  width:clamp(40px,5vh,56px);height:clamp(40px,5vh,56px);border-radius:50%;cursor:pointer;
  display:flex;align-items:center;justify-content:center;
  background:linear-gradient(#fff8e2,#f8e6b8);border:3px solid #5a3b2a;
  box-shadow:0 4px 0 #3d2619,inset 0 2px 0 #ffc2d8;transition:transform .12s}
.nt-vol:hover{transform:scale(1.08)}
.nt-vol:active{transform:translateY(3px);box-shadow:0 1px 0 #3d2619,inset 0 2px 0 #ffc2d8}
.nt-vol svg{width:62%;height:62%}
.nt-ver{right:max(16px,1.6vw);bottom:max(10px,1.6vh);padding:.35em .9em;border-radius:999px;pointer-events:none;
  font:700 clamp(11px,1.5vh,15px)/1 var(--nt-font);letter-spacing:.08em;color:#5a3b2a;
  background:rgba(255,246,222,.82);border:2px solid #5a3b2a;box-shadow:0 3px 0 #3d2619}
.nt-curtain{position:absolute;inset:0;z-index:9;background:#000;opacity:1;pointer-events:none;transition:opacity 1.4s ease}
.nt-curtain.nt-gone{opacity:0}
.nt-dbg{position:absolute;left:10px;top:10px;z-index:11;display:none;padding:8px 10px;background:rgba(0,0,0,.72);
  color:#9fffb0;font:12px/1.5 monospace;white-space:pre;pointer-events:none}
#nt-root.nt-debug .nt-dbg{display:block}
#nt-root.nt-debug .nt-logo,#nt-root.nt-debug .nt-menu,#nt-root.nt-debug .nt-corner{opacity:.25!important;pointer-events:none}
#nt-root.nt-fast .nt-logo,#nt-root.nt-fast .nt-btn{animation-duration:.3s!important;animation-delay:0s!important}
#nt-root.nt-fast .nt-bgwrap{transition-duration:.5s!important}
#nt-root.nt-fast .nt-curtain{transition-duration:.3s!important}
@media (prefers-reduced-motion:reduce){
  .nt-grain{animation:none}.nt-btn .nt-paw{animation:none!important}
  #nt-root .nt-logo-float,#nt-root .nt-shine{animation:none!important}
  #nt-root.nt-logo-in .nt-logo{animation:nt-fade .6s both}
  .nt-btn{transition:none}#nt-root.nt-menu-in .nt-btn{animation:nt-fade .4s backwards;animation-delay:0s}
}
@keyframes nt-fade{from{opacity:0}to{opacity:1}}
`;
  document.head.appendChild(st);
})();

/* ===== 块 B：背景 + 慢推 + 视差 + 主循环 ===== */
(function () {
  const NT = window.NekoTitle, C = NT.CFG;
  const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  NT.reduced = RM;
  NT.rect = { x: 0, y: 0, w: 1, h: 1 };
  NT.unit = 1;
  NT.cam = { extra: 1, extraTo: 1, extraRate: 1.1 };
  NT.debug = false;
  NT.imgToScreen = (u, v) => ({ x: NT.rect.x + u * NT.rect.w, y: NT.rect.y + v * NT.rect.h });
  NT.screenToImg = (x, y) => ({ u: (x - NT.rect.x) / NT.rect.w, v: (y - NT.rect.y) / NT.rect.h });

  let wrap, img, W = 0, H = 0, imgW = C.BG_W, imgH = C.BG_H, camT = 0, last = 0, raf = 0;
  const mouse = { x: 0, y: 0 }, ms = { x: 0, y: 0 };
  let parallaxOn = C.parallax.enabled && !RM;
  NT.setParallax = on => { parallaxOn = !!on && !RM; };

  function layout() {
    if (!img) return;
    W = innerWidth; H = innerHeight;
    const s = Math.max(W / imgW, H / imgH), bw = imgW * s, bh = imgH * s;
    img.style.width = bw + 'px'; img.style.height = bh + 'px';
    img.style.left = (W - bw) / 2 + 'px'; img.style.top = (H - bh) / 2 + 'px';
    NT._cover = { s, bw, bh };
    const so = C.look.soften;
    const soft = so === 'auto' ? (s > 1.25 ? Math.min(1.2, (s - 1.25) * 1.6 + .4) : 0) : (+so || 0);
    img.style.filter = soft > 0 ? 'blur(' + soft.toFixed(2) + 'px)' : 'none';
    NT.fire('resize');
  }

  NT.builders.push(function (root) {
    root.style.setProperty('--nt-vig', C.look.vignette);
    root.style.setProperty('--nt-soft', C.look.soft);
    root.style.setProperty('--nt-grain', C.look.grain);
    wrap = document.createElement('div'); wrap.className = 'nt-bgwrap nt-pre';
    img = new Image(); img.className = 'nt-bg'; img.alt = ''; img.draggable = false;
    NT.bgPromise = new Promise(res => {
      img.onload = () => { imgW = img.naturalWidth || C.BG_W; imgH = img.naturalHeight || C.BG_H; layout(); res(true); };
      img.onerror = () => { console.error('[NekoTitle] 背景图加载失败：', C.BG_SRC); res(false); };
    });
    img.src = C.BG_SRC;
    wrap.appendChild(img); root.appendChild(wrap);

    ['nt-soft', 'nt-vig'].forEach(c => { const d = document.createElement('div'); d.className = c; root.appendChild(d); });
    const gr = document.createElement('div'); gr.className = 'nt-grain';
    try { /* 现场生成噪点贴图，不依赖外部文件 */
      const g = document.createElement('canvas'); g.width = g.height = 96;
      const gx = g.getContext('2d'), id = gx.createImageData(96, 96);
      for (let i = 0; i < id.data.length; i += 4) { id.data[i] = id.data[i + 1] = id.data[i + 2] = Math.random() * 255 | 0; id.data[i + 3] = 255; }
      gx.putImageData(id, 0, 0); gr.style.backgroundImage = 'url(' + g.toDataURL() + ')';
    } catch (e) {}
    root.appendChild(gr);
    layout();
    addEventListener('resize', layout);
    addEventListener('pointermove', e => {
      NT.ptr = { x: e.clientX, y: e.clientY };
      mouse.x = e.clientX / (W || 1) * 2 - 1; mouse.y = e.clientY / (H || 1) * 2 - 1;
    }, { passive: true });
  });

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const t = ts / 1000, dt = Math.min(.05, Math.max(0, t - last)); last = t;
    const cc = C.cam, cam = NT.cam;
    let e = 0;
    if (!NT.debug) {
      if (cc.enabled && !RM) {
        camT += dt;
        const u = (camT / cc.duration) % 2, tri = u < 1 ? u : 2 - u;
        e = .5 - .5 * Math.cos(Math.PI * tri);
      }
    }
    cam.extra += (cam.extraTo - cam.extra) * Math.min(1, dt * cam.extraRate);
    const z = (cc.scaleFrom + (cc.scaleTo - cc.scaleFrom) * e) * cc.overscan * (NT.debug ? 1 : cam.extra);
    const k = Math.min(1, dt * C.parallax.ease), on = parallaxOn && !NT.debug;
    ms.x += ((on ? mouse.x : 0) - ms.x) * k; ms.y += ((on ? mouse.y : 0) - ms.y) * k;
    const cv = NT._cover; if (!cv) return;
    const bw = cv.bw * z, bh = cv.bh * z;
    const mx = Math.max(0, (bw - W) / 2), my = Math.max(0, (bh - H) / 2);
    const cl = (v, m) => Math.max(-m, Math.min(m, v));
    const tx = cl((1 - 2 * e) * cc.panX * W * (RM ? 0 : 1) + ms.x * C.parallax.px, mx);
    const ty = cl((1 - 2 * e) * cc.panY * H * (RM ? 0 : 1) + ms.y * C.parallax.px, my);
    img.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0) scale(' + z.toFixed(5) + ')';
    NT.rect.w = bw; NT.rect.h = bh; NT.rect.x = W / 2 + tx - bw / 2; NT.rect.y = H / 2 + ty - bh / 2;
    NT.unit = bw / C.BG_W;
    const hs = NT.frameHooks;
    for (let i = 0; i < hs.length; i++) { try { hs[i](t, dt); } catch (err) { if (!hs[i]._w) { hs[i]._w = 1; console.error('[NekoTitle] 帧回调出错', err); } } }
  }
  NT.loopStart = () => { if (raf) return; last = performance.now() / 1000; raf = requestAnimationFrame(frame); };
  NT.loopStop = () => { cancelAnimationFrame(raf); raf = 0; };
})();

/* ===== 块 C：粒子特效层 + F9 调试 ===== */
(function () {
  const NT = window.NekoTitle, C = NT.CFG, F = C.fx, RM = NT.reduced;
  const R = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  let ctx, W = 0, H = 0, dpr = 1, dbg, pts = [];

  function sprite(r, g, b) {
    const s = 64, c = document.createElement('canvas'); c.width = c.height = s;
    const x = c.getContext('2d'), gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)');
    gr.addColorStop(.3, 'rgba(' + r + ',' + g + ',' + b + ',.4)');
    gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    x.fillStyle = gr; x.fillRect(0, 0, s, s); return c;
  }
  const SP = { green: sprite(190, 255, 120), warm: sprite(255, 200, 120), lamp: sprite(255, 225, 160),
               moon: sprite(190, 210, 255), white: sprite(255, 255, 255), fog: sprite(150, 170, 225) };

  /* ---- 花瓣 ---- */
  let petals = [];
  function spawnPetal(o, first) {
    const p = F.petals, a = p.spawn;
    o.u = R(a.x0, a.x1); o.v = R(a.y0, a.y1);
    o.vy = R(.03, .055) * p.speed; o.vx = R(-.02, -.004) * p.speed;
    o.sz = R(p.size[0], p.size[1]); o.rot = R(0, TAU); o.rs = R(-1.2, 1.2);
    o.fl = R(0, TAU); o.fs = R(1.5, 3.5); o.sp = R(0, TAU); o.sf = R(.8, 1.8); o.sa = R(.01, .03);
    o.ground = R(p.ground[0], p.ground[1]); o.a = 0; o.age = 0; o.wait = R(0, 2);
    o.col = p.colors[Math.random() * p.colors.length | 0];
    if (first) {
      if (Math.random() < .5) { o.wait = 0; o.v = R(.1, .7); o.u = R(.4, 1.0); o.a = 1; }
      else o.wait = R(0, p.count * .5);
    }
    return o;
  }
  function updPetals(t, dt) {
    const n = RM ? 0 : F.petals.count;
    while (petals.length < n) petals.push(spawnPetal({}, true));
    if (petals.length > n) petals.length = n;
    for (const o of petals) {
      if (o.wait > 0) { o.wait -= dt; continue; }
      o.age += dt;
      o.u += (o.vx + Math.sin(t * .25 + o.sp) * .004 + Math.sin(o.age * o.sf + o.sp) * o.sa) * dt;
      o.v += o.vy * dt; o.rot += o.rs * dt; o.fl += o.fs * dt;
      if (o.v < o.ground) o.a = Math.min(1, o.a + dt * 1.2); else o.a -= dt / 1.3;
      if ((o.a <= 0 && o.v >= o.ground) || o.u < -.05) spawnPetal(o, false);
    }
  }
  function drawPetals() {
    const r = NT.rect, k = NT.unit;
    for (const o of petals) {
      if (o.wait > 0 || o.a <= 0) continue;
      const s = o.sz * k;
      ctx.save(); ctx.translate(r.x + o.u * r.w, r.y + o.v * r.h); ctx.rotate(o.rot);
      ctx.scale(1, .25 + .75 * Math.abs(Math.cos(o.fl)));
      ctx.globalAlpha = o.a * .9; ctx.fillStyle = o.col;
      ctx.beginPath(); ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * .95, -s * .55, s * .7, s * .8, 0, s * .95);
      ctx.bezierCurveTo(-s * .7, s * .8, -s * .95, -s * .55, 0, -s); ctx.fill(); ctx.restore();
    }
  }

  /* ---- 萤火虫 ---- */
  let ffs = [];
  function mkFF() {
    const z = F.fireflies.zone;
    return { u0: R(z.x0, z.x1), v0: R(z.y0, z.y1), ax: R(.008, .03), ay: R(.006, .016),
      fx: R(.12, .35), fy: R(.1, .3), p1: R(0, TAU), p2: R(0, TAU), p3: R(0, TAU), bs: R(.5, 1.3),
      r: R(2.5, 4.5), sp: Math.random() < .25 ? SP.warm : SP.green };
  }
  function drawFF(t) {
    const n = Math.round(F.fireflies.count * (RM ? .2 : 1)), r = NT.rect, k = NT.unit;
    while (ffs.length < n) ffs.push(mkFF());
    if (ffs.length > n) ffs.length = n;
    ctx.globalCompositeOperation = 'lighter';
    for (const f of ffs) {
      const u = f.u0 + f.ax * Math.sin(t * f.fx + f.p1) + f.ax * .5 * Math.sin(t * f.fx * 2.3 + f.p3);
      const v = f.v0 + f.ay * Math.sin(t * f.fy + f.p2);
      const b = Math.pow(.5 + .5 * Math.sin(t * f.bs + f.p3), 1.8) * (RM ? .6 : 1);
      const x = r.x + u * r.w, y = r.y + v * r.h, s = f.r * k * 7, c = f.r * k * .9;
      ctx.globalAlpha = .15 + .85 * b; ctx.drawImage(f.sp, x - s / 2, y - s / 2, s, s);
      ctx.globalAlpha = b; ctx.drawImage(SP.white, x - c, y - c, c * 2, c * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  /* ---- 月晕 ---- */
  function drawMoon(t) {
    const m = F.moon, r = NT.rect, s = m.r * r.w * m.spread * 2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = m.alpha * (RM ? 1 : .8 + .2 * Math.sin(t * m.speed));
    ctx.drawImage(SP.moon, r.x + m.u * r.w - s / 2, r.y + m.v * r.h - s / 2, s, s);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  /* ---- 流星 ---- */
  const met = { on: false, t: 0, d: 1, u: 0, v: 0, dx: 0, dy: 0 }; let metNext = R(4, 9);
  function updMeteor(t, dt) {
    if (RM || !F.meteor.enabled) return;
    if (!met.on) {
      metNext -= dt;
      if (metNext <= 0) {
        const a = F.meteor.area, ang = R(.3, .6);
        met.on = true; met.t = 0; met.d = R(.7, 1.1); met.u = R(a.x0, a.x1); met.v = R(a.y0, a.y1);
        met.dx = Math.cos(ang); met.dy = Math.sin(ang); metNext = R(F.meteor.gap[0], F.meteor.gap[1]);
      }
    } else { met.t += dt; if (met.t >= met.d) met.on = false; }
  }
  function drawMeteor() {
    if (!met.on) return;
    const r = NT.rect, k = NT.unit, p = met.t / met.d, e = 1 - Math.pow(1 - p, 2);
    const len = F.meteor.length * r.w, dist = F.meteor.dist * r.w;
    const hx = r.x + met.u * r.w + met.dx * dist * e, hy = r.y + met.v * r.h + met.dy * dist * e;
    const tx = hx - met.dx * len, ty = hy - met.dy * len;
    const g = ctx.createLinearGradient(tx, ty, hx, hy);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.95)');
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.sin(Math.PI * p);
    ctx.strokeStyle = g; ctx.lineWidth = Math.max(1, 2 * k); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
    const s = 10 * k; ctx.drawImage(SP.white, hx - s, hy - s, s * 2, s * 2);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  /* ---- 窗灯 / 街灯 ---- */
  let lights = [], nextOut = 6;
  function initLights() {
    lights = F.lights.list.map(a => ({ u: a[0], v: a[1], r: a[2], sp: a[3] === 'lamp' ? SP.lamp : SP.warm,
      ph: R(0, TAU), bs: R(.6, 1.6), k: 1, offUntil: 0, flickUntil: 0 }));
  }
  function updLights(t, dt) {
    if (!RM && lights.length && t > nextOut) {
      const L = lights[Math.random() * lights.length | 0];
      L.offUntil = t + R(.6, 1.6); L.flickUntil = L.offUntil + R(.3, .7);
      nextOut = t + R(F.lights.outEvery[0], F.lights.outEvery[1]);
    }
    for (const L of lights) {
      let tg = 1;
      if (t < L.offUntil) tg = .05; else if (t < L.flickUntil) tg = Math.sin(t * 40 + L.ph * 7) > 0 ? 1 : .25;
      L.k += (tg - L.k) * Math.min(1, dt * (tg < L.k ? 14 : 20));
    }
  }
  function drawLights(t) {
    const r = NT.rect, k = NT.unit;
    ctx.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      const br = RM ? 1 : .82 + .18 * Math.sin(t * L.bs + L.ph), s = L.r * k * 2.6;
      ctx.globalAlpha = F.lights.alpha * L.k * br;
      ctx.drawImage(L.sp, r.x + L.u * r.w - s / 2, r.y + L.v * r.h - s / 2, s, s);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  /* ---- 雾带 ---- */
  function drawFog(t) {
    if (RM || !F.fog.enabled) return;
    const r = NT.rect;
    ctx.globalCompositeOperation = 'lighter';
    for (const b of F.fog.bands) {
      const u = (((t * b.speed + b.off) % 1.6) + 1.6) % 1.6 - .3, w = .9 * r.w, h = b.h * r.h;
      ctx.globalAlpha = b.alpha; ctx.drawImage(SP.fog, r.x + u * r.w - w / 2, r.y + b.v * r.h - h / 2, w, h);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  /* ---- F9 调试 ---- */
  NT.setDebug = function (on) {
    NT.debug = !!on;
    if (NT.root) NT.root.classList.toggle('nt-debug', NT.debug);
    if (NT.debug) console.log('[NekoTitle] 调试模式：点击图片取点 → 打印 u/v；Delete 清空；F9 退出');
  };
  function drawDebug() {
    const r = NT.rect, k = NT.unit;
    ctx.save(); ctx.lineWidth = 1.5; ctx.font = '12px monospace'; ctx.textBaseline = 'top';
    const box = (z, c, n) => { ctx.strokeStyle = ctx.fillStyle = c;
      ctx.strokeRect(r.x + z.x0 * r.w, r.y + z.y0 * r.h, (z.x1 - z.x0) * r.w, (z.y1 - z.y0) * r.h);
      ctx.fillText(n, r.x + z.x0 * r.w + 4, r.y + z.y0 * r.h + 4); };
    box(F.petals.spawn, '#ff7ad9', '花瓣出生区'); box(F.fireflies.zone, '#7aff9a', '萤火虫区'); box(F.meteor.area, '#9ad0ff', '流星起点');
    ctx.strokeStyle = '#ff7ad9'; ctx.setLineDash([6, 6]);
    F.petals.ground.forEach(g => { ctx.beginPath(); ctx.moveTo(r.x, r.y + g * r.h); ctx.lineTo(r.x + r.w, r.y + g * r.h); ctx.stroke(); });
    ctx.setLineDash([]);
    const circ = (u, v, rad, c, txt) => { ctx.strokeStyle = ctx.fillStyle = c; ctx.beginPath();
      ctx.arc(r.x + u * r.w, r.y + v * r.h, Math.max(3, rad), 0, TAU); ctx.stroke(); ctx.fillText(txt, r.x + u * r.w + rad + 3, r.y + v * r.h - 6); };
    lights.forEach((L, i) => circ(L.u, L.v, L.r * k, L.sp === SP.lamp ? '#ffe08a' : '#ffb05a', '' + i));
    circ(F.moon.u, F.moon.v, F.moon.r * r.w, '#b8d0ff', '月亮');
    pts.forEach((p, i) => circ(p.u, p.v, 5, '#ffffff', '#' + i));
    if (NT.ptr) { const q = NT.screenToImg(NT.ptr.x, NT.ptr.y);
      ctx.strokeStyle = ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(NT.ptr.x - 10, NT.ptr.y); ctx.lineTo(NT.ptr.x + 10, NT.ptr.y);
      ctx.moveTo(NT.ptr.x, NT.ptr.y - 10); ctx.lineTo(NT.ptr.x, NT.ptr.y + 10); ctx.stroke();
      ctx.fillText(q.u.toFixed(3) + ', ' + q.v.toFixed(3), NT.ptr.x + 12, NT.ptr.y + 8);
      dbg.textContent = '【F9 调试】点击取点 · Delete 清空 · F9 退出\n鼠标 u=' + q.u.toFixed(3) + ' v=' + q.v.toFixed(3) +
        '\n已取 ' + pts.length + ' 点：' + JSON.stringify(pts.slice(-6)); }
    ctx.restore();
  }

  NT.fxReload = function () { petals = []; ffs = []; initLights(); };

  NT.builders.push(function (root) {
    const cv = document.createElement('canvas'); cv.className = 'nt-fx'; root.appendChild(cv);
    ctx = cv.getContext('2d');
    dbg = document.createElement('div'); dbg.className = 'nt-dbg'; root.appendChild(dbg);
    const resize = () => {
      W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, F.dprMax);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    };
    resize(); NT.on('resize', resize); initLights();
    addEventListener('keydown', e => {
      if (!NT.active) return;
      if (e.key === 'F9') { e.preventDefault(); NT.setDebug(!NT.debug); }
      else if (NT.debug && e.key === 'Delete') pts = [];
    }, true);
    addEventListener('click', e => {
      if (!NT.debug || !NT.active) return;
      e.preventDefault(); e.stopPropagation();
      const q = NT.screenToImg(e.clientX, e.clientY), p = { u: +q.u.toFixed(3), v: +q.v.toFixed(3) };
      pts.push(p);
      console.log('[NekoTitle] u=' + p.u + ', v=' + p.v);
      const js = JSON.stringify(pts); console.log('[NekoTitle] pts = ' + js);
      try { navigator.clipboard && navigator.clipboard.writeText(js).catch(() => {}); } catch (err) {}
    }, true);
    if (/[?&]ntdebug=1/.test(location.search)) NT.setDebug(true);
  });

  NT.frameHooks.push(function (t, dt) {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    updPetals(t, dt); updMeteor(t, dt); updLights(t, dt);
    drawFog(t); drawMoon(t); drawLights(t); drawFF(t); drawPetals(); drawMeteor();
    if (NT.debug) drawDebug();
  });
})();

/* ===== 块 D：菜单 / 键盘 / 音量 / 版本号 / 转场 ===== */
(function () {
  const NT = window.NekoTitle, C = NT.CFG, H = () => NT.HOOKS;
  const PAW = '<svg class="nt-paw" viewBox="0 0 40 40" aria-hidden="true"><g fill="#ff9fc0" stroke="#5a3b2a" stroke-width="2.2" stroke-linejoin="round">' +
    '<ellipse cx="20" cy="27" rx="9.5" ry="7.5"/><ellipse cx="8.5" cy="17" rx="3.8" ry="5" transform="rotate(-20 8.5 17)"/>' +
    '<ellipse cx="16" cy="9.5" rx="3.8" ry="5.2"/><ellipse cx="24.5" cy="9.5" rx="3.8" ry="5.2"/>' +
    '<ellipse cx="31.5" cy="17" rx="3.8" ry="5" transform="rotate(20 31.5 17)"/></g></svg>';
  const wait = ms => new Promise(r => setTimeout(r, ms));

  NT.sfx = function (k) {
    try { const n = C.sfx[k]; if (n && window.NekoSFX && typeof window.NekoSFX.play === 'function') window.NekoSFX.play(n); } catch (e) {}
  };

  let items = C.menu.items, btns = [], sel = 0, busy = false, vol;
  const enabled = i => {
    const it = items[i];
    if (it.needSave) { try { return !!H().hasSave(); } catch (e) { return false; } }
    return true;
  };
  function select(i, silent) {
    if (i === sel && !silent) return;
    btns[sel] && btns[sel].classList.remove('nt-sel');
    sel = i; btns[sel].classList.add('nt-sel');
    if (!silent) NT.sfx('select');
  }
  function move(d) {
    const n = items.length; let i = sel;
    for (let c = 0; c < n; c++) { i = (i + d + n) % n; if (enabled(i)) { select(i); return; } }
  }
  function refresh() {
    btns.forEach((b, i) => { const ok = enabled(i); b.classList.toggle('nt-off', !ok); b.setAttribute('aria-disabled', ok ? 'false' : 'true'); });
    if (!enabled(sel)) { const f = items.findIndex((_, i) => enabled(i)); if (f >= 0) select(f, true); }
    else select(sel, true);
    drawVol();
  }
  async function run(i) {
    const it = items[i], b = btns[i];
    busy = true; NT.sfx('confirm');
    b.classList.add('nt-down'); await wait(120); b.classList.remove('nt-down');
    const hook = H()[it.hook];
    if (typeof hook !== 'function') { console.warn('[NekoTitle] HOOKS.' + it.hook + ' 不存在'); busy = false; return; }
    if (it.keepTitle) { try { await hook({ id: it.id }); } catch (e) { console.error('[NekoTitle] hook 出错', e); } busy = false; return; }
    const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    await NT.iris.close(cx, cy);
    let ok = true;
    try { ok = (await hook({ id: it.id })) !== false; } catch (e) { console.error('[NekoTitle] hook 出错', e); ok = false; }
    if (ok) NT.hide({ immediate: true });
    await NT.iris.open(cx, cy);
    busy = false;
  }
  function confirm(i) {
    i = i === undefined ? sel : i;
    if (busy) return;
    if (!enabled(i)) { NT.sfx('deny'); const b = btns[i]; b.classList.remove('nt-shake'); void b.offsetWidth; b.classList.add('nt-shake'); return; }
    run(i);
  }
  NT.menu = { select, move, confirm, refresh, isBusy: () => busy };

  /* 键盘：标题显示期间吞掉其他按键，防止游戏在标题后面响应。
   * 第112轮：NT.modal（存档/设置/制作组面板开着）时整段让路，键盘交还给面板。 */
  addEventListener('keydown', function (e) {
    if (!NT.active || NT.modal) return;
    if (e.ctrlKey || e.altKey || e.metaKey || /^F\d+$/.test(e.key)) return;
    if (NT.state === 'intro') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) NT.skipIntro(); return; }
    e.stopImmediatePropagation();
    if (NT.debug || busy || NT.state !== 'menu') return;
    const c = e.code;
    if (c === 'KeyW' || c === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (c === 'KeyS' || c === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (c === 'KeyJ' || c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { e.preventDefault(); if (!e.repeat) confirm(); }
  }, true);

  const muted = () => { try { return !!H().getMuted(); } catch (e) { return false; } };
  function drawVol() {
    if (!vol) return;
    const m = muted();
    vol.innerHTML = '<svg viewBox="0 0 36 36"><path d="M5 14v8h6l8 7V7l-8 7H5z" fill="#5a3b2a"/>' +
      (m ? '<path d="M24 13l9 10M33 13l-9 10" stroke="#e0566f" stroke-width="3.2" stroke-linecap="round"/>'
         : '<path d="M23 12c2.5 2.7 2.5 9.3 0 12M27 8c5 5 5 15 0 20" fill="none" stroke="#5a3b2a" stroke-width="3" stroke-linecap="round"/>') + '</svg>';
    vol.setAttribute('aria-label', m ? '音量：已静音' : '音量：开');
  }
  NT.refreshMute = drawVol;

  NT.builders.push(function (root) {
    const M = C.menu;
    root.style.setProperty('--nt-menu-bottom', M.bottom); root.style.setProperty('--nt-btn-w', M.width);
    root.style.setProperty('--nt-stagger', C.intro.stagger + 'ms');
    const menu = document.createElement('div'); menu.className = 'nt-menu'; menu.setAttribute('role', 'menu');
    items = M.items;
    items.forEach((it, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'nt-btn'; b.tabIndex = -1;
      b.style.setProperty('--i', i); b.setAttribute('role', 'menuitem');
      b.innerHTML = PAW + '<span>' + it.label + '</span>';
      b.addEventListener('pointerenter', () => { if (busy || NT.state !== 'menu' || NT.debug || !enabled(i)) return; select(i); });
      b.addEventListener('click', e => { e.stopPropagation(); if (NT.state !== 'menu' || NT.debug) return; select(i, true); confirm(i); });
      btns.push(b); menu.appendChild(b);
    });
    root.appendChild(menu);
    vol = document.createElement('button'); vol.type = 'button'; vol.className = 'nt-vol nt-corner';
    vol.addEventListener('click', e => { e.stopPropagation(); if (NT.state !== 'menu') return;
      try { H().setMuted(!muted()); } catch (err) { console.error(err); } drawVol(); NT.sfx('select'); });
    root.appendChild(vol);
    const ver = document.createElement('div'); ver.className = 'nt-ver nt-corner'; ver.textContent = C.VERSION_TEXT; root.appendChild(ver);
    drawVol(); select(0, true);
  });

  /* 转场：圈形收拢 / 展开（挂 body，不随标题一起消失） */
  NT.iris = (function () {
    let el, paw, W = 0, H0 = 0;
    const RM_ = NT.reduced;
    const easeInC = p => p * p * p, easeOutC = p => 1 - Math.pow(1 - p, 3);
    const easeBack = p => { const c = 1.70158; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
    function ensure() {
      if (el) return;
      el = document.createElement('div'); el.id = 'nt-iris';
      el.style.cssText = 'position:fixed;inset:0;z-index:' + (C.Z + 5) + ';pointer-events:none;display:none';
      paw = document.createElement('div');
      paw.style.cssText = 'position:absolute;width:140px;height:140px;transform:translate(-50%,-50%) scale(0);display:none';
      paw.innerHTML = PAW.replace('class="nt-paw"', 'style="width:100%;height:100%"');
      el.appendChild(paw); document.body.appendChild(el);
    }
    function tween(a, b, ms, ease, cb) {
      return new Promise(res => { const t0 = performance.now();
        (function step(now) { const p = Math.min(1, (now - t0) / ms); cb(a + (b - a) * ease(p)); p < 1 ? requestAnimationFrame(step) : res(); })(t0); });
    }
    const paint = (x, y, r) => { el.style.background = 'radial-gradient(circle at ' + x + 'px ' + y + 'px,transparent ' + r + 'px,#05070f ' + (r + 2) + 'px)'; };
    const rmax = (x, y) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 6;
    return {
      async close(x, y) {
        ensure(); el.style.display = 'block'; el.style.pointerEvents = 'auto';
        paw.style.left = x + 'px'; paw.style.top = y + 'px';
        const m = rmax(x, y); paint(x, y, m);
        await tween(m, 0, RM_ ? 1 : 560, easeInC, r => paint(x, y, r));
        if (C.menu.transition === 'paw' && !RM_) { paw.style.display = 'block'; await tween(0, 1, 240, easeBack, s => { paw.style.transform = 'translate(-50%,-50%) scale(' + s + ')'; }); }
      },
      async open(x, y) {
        ensure();
        if (paw.style.display === 'block') { await tween(1, 0, 180, easeInC, s => { paw.style.transform = 'translate(-50%,-50%) scale(' + s + ')'; }); paw.style.display = 'none'; }
        const m = rmax(x, y);
        await tween(0, m, RM_ ? 1 : 650, easeOutC, r => paint(x, y, r));
        el.style.display = 'none'; el.style.pointerEvents = 'none';
      }
    };
  })();
})();

/* ===== 块 E：logo / 进场演出 / show-hide ===== */
(function () {
  const NT = window.NekoTitle, C = NT.CFG;
  let root, built = false, played = false, timers = [], curtain, wrapEl;
  NT.active = false; NT.state = 'off'; NT.modal = false;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const clearT = () => { timers.forEach(clearTimeout); timers = []; };

  NT.builders.push(function (r) {
    root.style.setProperty('--nt-logo-top', C.logo.top); root.style.setProperty('--nt-logo-w', C.logo.width);
    const lg = document.createElement('div'); lg.className = 'nt-logo';
    lg.innerHTML = '<div class="nt-logo-float"><img src="' + C.LOGO_SRC + '" alt="林悠怡传说" draggable="false">' +
                   '<img class="nt-shine" src="' + C.LOGO_SRC + '" alt="" draggable="false"></div>';
    r.appendChild(lg);
    curtain = document.createElement('div'); curtain.className = 'nt-curtain'; r.appendChild(curtain);
    wrapEl = r.querySelector('.nt-bgwrap');
    r.addEventListener('pointerdown', e => { if (NT.state === 'intro') { e.preventDefault(); NT.skipIntro(); } });
  });

  function build() {
    root = document.createElement('div'); root.id = 'nt-root';
    root.style.setProperty('--nt-z', C.Z); root.style.setProperty('--nt-font', C.FONT);
    NT.root = root;
    NT.builders.forEach(b => { try { b(root); } catch (e) { console.error('[NekoTitle] 构建出错', e); } });
    document.body.appendChild(root); built = true;
  }

  function playIntro() {
    NT.state = 'intro';
    const I = C.intro, cam = NT.cam;
    root.classList.remove('nt-logo-in', 'nt-menu-in', 'nt-fast', 'nt-fx-on');
    wrapEl.style.transition = 'none'; wrapEl.classList.add('nt-pre'); void wrapEl.offsetWidth; wrapEl.style.transition = '';
    curtain.classList.remove('nt-gone');
    cam.extra = NT.reduced ? 1 : 1.08; cam.extraTo = 1; cam.extraRate = 1.1;
    Promise.race([NT.bgPromise, new Promise(r => setTimeout(r, 4000))]).then(() => {
      if (NT.state !== 'intro') return;
      NT.sfx('intro');
      later(() => { curtain.classList.add('nt-gone'); wrapEl.classList.remove('nt-pre'); root.classList.add('nt-fx-on'); }, I.black);
      later(() => root.classList.add('nt-logo-in'), I.logoAt);
      later(() => root.classList.add('nt-menu-in'), I.menuAt);
      later(() => { NT.state = 'menu'; }, I.total);
    });
  }
  function instant() {
    clearT(); NT.cam.extra = NT.cam.extraTo = 1;
    root.classList.add('nt-fast', 'nt-logo-in', 'nt-menu-in', 'nt-fx-on');
    wrapEl.classList.remove('nt-pre'); curtain.classList.add('nt-gone');
    NT.state = 'menu';
  }
  NT.skipIntro = function () {
    if (NT.state !== 'intro') return;
    clearT();
    root.classList.add('nt-fast', 'nt-logo-in', 'nt-menu-in', 'nt-fx-on');
    wrapEl.classList.remove('nt-pre'); curtain.classList.add('nt-gone');
    NT.cam.extraTo = 1; NT.cam.extraRate = 4;
    later(() => { NT.state = 'menu'; }, 350);
  };

  NT.show = function (opts) {
    opts = opts || {};
    if (!built) build();
    clearT();
    root.style.transition = ''; root.style.opacity = 1; root.style.display = 'block';
    NT.active = true;
    const doIntro = opts.intro !== undefined ? !!opts.intro : (C.intro.enabled && !(C.intro.onlyFirst && played));
    played = true;
    NT.loopStart();
    NT.menu && NT.menu.refresh();
    NT.fire('show');
    doIntro ? playIntro() : instant();
  };
  NT.hide = function (opts) {
    opts = opts || {};
    if (!root) return;
    clearT();
    const fin = () => { root.style.display = 'none'; NT.active = false; NT.state = 'off'; NT.loopStop(); NT.fire('hide'); };
    if (opts.immediate) return fin();
    root.style.transition = 'opacity .5s'; root.style.opacity = 0;
    later(() => { fin(); root.style.opacity = 1; root.style.transition = ''; }, 520);
  };

  function auto() { if (C.autoShow || /[?&]nttitle=1/.test(location.search)) NT.show(); }
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', auto) : auto();
})();
