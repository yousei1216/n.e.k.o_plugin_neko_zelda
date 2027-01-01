/* ============================================================================
 * 第203轮：手机端适配模块（assets/neko_mobile.js）
 * ----------------------------------------------------------------------------
 * 1. 自动识别触屏手机 / 平板，也支持 ?mobile=1 或 localStorage.neko_mobile_mode='1' 预览。
 * 2. 左手 360° 虚拟摇杆（支持 8 方向平滑斜走 + 推到外圈自动奔跑 Shift + 可锁定跑步键）。
 * 3. 右手扇形动作簇（大号动态上下文 J 交互/攻击/长按蓄力 + 按解锁自动出现的 K 盾 / L 弹幕 / Q 锁 / Tab 切 / G 口琴 / R 换）。
 * 4. 顶部安全区快捷栏（背包 / 菜单 / 全屏横屏 / 流畅省电模式），以及竖屏温和提醒。
 * 5. 对话/菜单/背包/口琴/睡眠期间自动让位；娃娃机与烤箱小游戏自动变形为大号左右+确认键。
 * 6. 性能保护：手机端关闭耗电的 backdrop-filter、限制 Canvas DPR 像素倍数、开启低粒子上限。
 * ==========================================================================*/
(function () {
  'use strict';

  /* 第206轮：兼容低版本 Android System WebView（Chromium < 99）缺失 CanvasRenderingContext2D.roundRect */
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
      let r = Array.isArray(radii) ? radii[0] : (radii || 0);
      if (typeof r === 'object' && r) r = r.x || 0;
      r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r);
      this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + w, y, r);
      this.closePath();
      return this;
    };
  }

  const Q = new URLSearchParams(location.search);
  const qMob = Q.get('mobile');
  if (qMob === '1' || qMob === '0') {
    try { localStorage.setItem('neko_mobile_mode', qMob); } catch (_) {}
  }

  const savedMode = (() => { try { return localStorage.getItem('neko_mobile_mode'); } catch (_) { return null; } })();
  const isTouchHW = (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
                    ('ontouchstart' in window && Math.min(window.innerWidth, window.innerHeight) <= 960);
  const ACTIVE = savedMode === '1' ? true : savedMode === '0' ? false : isTouchHW;

  const PAGE = (() => {
    const p = location.pathname.toLowerCase();
    if (p.includes('city_town')) return 'town';
    if (p.includes('techdungeon')) return 'tech';
    if (p.includes('flowerdungeon')) return 'flower';
    if (p.includes('cards')) return 'cards';
    if (p.includes('shop')) return 'shop';
    if (p.includes('job_store')) return 'job';
    if (p.includes('title')) return 'title';
    return 'other';
  })();

  window.NK_MOBILE = ACTIVE;
  window.NK_MOBILE_PERF = ACTIVE;
  window.NK_MOBILE_LOW = ACTIVE && (() => { try { return localStorage.getItem('neko_mobile_low') === '1'; } catch (_) { return false; } })();

  const API = {
    active: ACTIVE,
    page: PAGE,
    setMode(on) {
      try { localStorage.setItem('neko_mobile_mode', on ? '1' : '0'); } catch (_) {}
      const next = new URL(location.href);
      if(PAGE==='town'){
        if(window.__dbg && !window.__dbg.saveAllNow()) return;
        for(const k of ['slot','fresh','intro','loadmenu']) next.searchParams.delete(k);
      }
      next.searchParams.set('mobile', on ? '1' : '0');
      location.replace(next.href);
    },
    setLowPower(on) {
      window.NK_MOBILE_LOW = !!on;
      try { localStorage.setItem('neko_mobile_low', on ? '1' : '0'); } catch (_) {}
      document.documentElement.classList.toggle('nk-low', !!on);
      try { window.dispatchEvent(new Event('resize')); } catch (_) {}
    },
    async enterFullscreen() {
      try {
        const el = document.documentElement;
        if (!document.fullscreenElement) {
          if (el.requestFullscreen) await el.requestFullscreen();
          else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
          if (screen.orientation && screen.orientation.lock) {
            try { await screen.orientation.lock('landscape'); } catch (_) {}
          }
        } else {
          if (document.exitFullscreen) await document.exitFullscreen();
        }
      } catch (_) {}
    }
  };
  window.NekoMobile = API;

  if (!ACTIVE) return;

  document.documentElement.classList.add('nk-mobile');
  if (window.NK_MOBILE_LOW) document.documentElement.classList.add('nk-low');

  /* ---------------- 通用移动端 CSS + 虚拟手柄样式 ---------------- */
  const STYLE = `
html.nk-mobile, html.nk-mobile body {
  overscroll-behavior: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}
html.nk-mobile * {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}
html.nk-mobile #keybar,
html.nk-mobile #nkSwitch,
html.nk-mobile #resetRoomBtn,
html.nk-mobile #hint {
  opacity: 0 !important;
  pointer-events: none !important;
  display: none !important;
}

/* 竖屏温和横屏建议条 */
#nkmOrient {
  position: fixed;
  left: 50%;
  top: max(8px, env(safe-area-inset-top));
  transform: translateX(-50%);
  z-index: 9998;
  display: none;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(46, 22, 36, .94);
  border: 2px solid #ff9fbd;
  color: #fff2f7;
  font: 700 12px/1.2 "NekoRound","PingFang SC","Microsoft YaHei",sans-serif;
  box-shadow: 0 4px 16px rgba(0,0,0,.45);
  white-space: nowrap;
}
#nkmOrient.show { display: flex; }
#nkmOrient button {
  border: 1.5px solid #ffd0e2;
  background: #ff7eb3;
  color: #fff;
  font: 800 11.5px/1 inherit;
  padding: 5px 10px;
  border-radius: 999px;
  cursor: pointer;
}
#nkmOrient .nkm-x {
  background: rgba(255,255,255,.15);
  border-color: rgba(255,210,230,.5);
  padding: 5px 8px;
}

/* 双拇指虚拟手柄总层 */
#nkmPad {
  position: fixed;
  inset: 0;
  z-index: 24;
  pointer-events: none;
  font-family: "NekoRound","PingFang SC","Microsoft YaHei",sans-serif;
  transition: opacity .16s;
}
#nkmPad.hidden { opacity: 0; visibility: hidden; }
#nkmPad * { box-sizing: border-box; }

/* 左手 360° 虚拟摇杆（第206轮：放大盘面至 144px、加宽步行区，需明显推过外缘才自动冲刺） */
#nkmStickZone {
  position: fixed;
  left: max(10px, env(safe-area-inset-left));
  bottom: max(10px, env(safe-area-inset-bottom));
  width: 172px;
  height: 172px;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  touch-action: none;
}
#nkmStickBase {
  position: relative;
  width: 144px;
  height: 144px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255,246,238,.24) 0%, rgba(255,236,244,.34) 68%, rgba(255,214,230,.46) 100%);
  border: 2.5px solid rgba(90,51,64,.55);
  box-shadow: 0 4px 14px rgba(0,0,0,.28), inset 0 0 0 2px rgba(255,255,255,.35);
  transition: border-color .12s, box-shadow .12s;
}
#nkmStickBase::before {
  content: '';
  position: absolute;
  inset: 22px;
  border-radius: 50%;
  border: 1.5px dashed rgba(90,51,64,.22);
  pointer-events: none;
}
#nkmStickBase.sprint {
  border-color: #ff9a3a;
  box-shadow: 0 0 20px rgba(255,175,70,.72), inset 0 0 0 2px rgba(255,236,190,.65);
}
#nkmStickKnob {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 54px;
  height: 54px;
  margin: -27px 0 0 -27px;
  border-radius: 50%;
  background: linear-gradient(180deg, #fffafc, #ffd4e5);
  border: 2.5px solid #5a3340;
  box-shadow: 0 3px 0 rgba(90,51,64,.42), 0 6px 14px rgba(0,0,0,.25);
  display: grid;
  place-items: center;
  color: #b84874;
  font-size: 18px;
  font-weight: 900;
  pointer-events: none;
}
#nkmRunLock {
  position: fixed;
  left: calc(max(10px, env(safe-area-inset-left)) + 162px);
  bottom: max(16px, env(safe-area-inset-bottom));
  height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  background: rgba(255,246,236,.84);
  border: 2px solid #5a3340;
  box-shadow: 0 2.5px 0 rgba(90,51,64,.35);
  color: #5a3340;
  font: 800 12px/1 inherit;
  display: flex;
  align-items: center;
  gap: 4px;
  pointer-events: auto;
  touch-action: none;
  cursor: pointer;
}
#nkmRunLock.on {
  background: linear-gradient(180deg, #ffe2a8, #ffb85c);
  border-color: #7c3f10;
  color: #522405;
}

/* 右手扇形动作簇 */
#nkmActZone {
  position: fixed;
  right: max(16px, env(safe-area-inset-right));
  bottom: max(16px, env(safe-area-inset-bottom));
  width: 178px;
  height: 164px;
  pointer-events: none;
}
.nkm-btn {
  position: absolute;
  border-radius: 50%;
  border: 2.5px solid #5a3340;
  background: linear-gradient(180deg, rgba(255,250,252,.92), rgba(255,227,237,.90));
  box-shadow: 0 3px 0 rgba(90,51,64,.42), 0 6px 14px rgba(0,0,0,.25);
  color: #5a3340;
  font-family: inherit; font-size: 12px; line-height: 1.1; font-weight: 800;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  padding: 0;
  pointer-events: auto;
  touch-action: none;
  cursor: pointer;
  transition: transform .06s, filter .1s, opacity .14s;
}
.nkm-btn.down {
  transform: translateY(2px) scale(.94);
  background: linear-gradient(180deg, #ffc4da, #ff8fb8);
  color: #fff;
  box-shadow: 0 1px 0 rgba(90,51,64,.42);
}
.nkm-btn.hide {
  opacity: 0;
  pointer-events: none;
  transform: scale(.8);
}
.nkm-btn small { font-size: 9.5px; opacity: .8; font-weight: 800; }
.nkm-btn img { width: 20px; height: 20px; object-fit: contain; image-rendering: pixelated; pointer-events: none; }

/* 主按键 J（大号交互/攻击） */
#nkmJ {
  right: 6px;
  bottom: 6px;
  width: 72px;
  height: 72px;
  font-size: 13px;
  background: linear-gradient(180deg, #fff5f8, #ffc9de);
}
#nkmJ.hot {
  border-color: #d94a82;
  box-shadow: 0 0 0 3px rgba(255,143,184,.55), 0 3px 0 #8a2850, 0 6px 16px rgba(255,100,160,.45);
}
#nkmJ .nkm-jtxt {
  max-width: 62px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11.5px;
}

/* 卫星键环绕弧线（第205轮：给电子地牢过载脉冲 E 独立槽位，不再与 K 举盾互斥） */
#nkmK { right: 90px; bottom: 8px; width: 50px; height: 50px; }
#nkmL { right: 86px; bottom: 68px; width: 52px; height: 52px; }
#nkmQ { right: 30px; bottom: 92px; width: 46px; height: 46px; }
#nkmTab { right: 144px; bottom: 68px; width: 44px; height: 44px; }
#nkmG { right: 86px; bottom: 66px; width: 50px; height: 50px; }
#nkmPad.ruins #nkmG { right: 148px; bottom: 8px; background:linear-gradient(#fffdf1,#ffdfa5); }
#nkmPad.ruins #nkmK { background:linear-gradient(#fff,#cbeeff); }
#nkmPad.ruins #nkmL { background:linear-gradient(#fdf7ff,#ddceff); }
#nkmPad.ruins #nkmJ { background:linear-gradient(#fff2f4,#ffaec6); }
.nkm-btn:active { filter:brightness(.92); }
#nkmR { right: 92px; bottom: 10px; width: 50px; height: 50px; background: linear-gradient(180deg,#fffbe8,#ffe3a8); }
#nkmE { right: 146px; bottom: 10px; width: 50px; height: 50px; background: linear-gradient(180deg,#e9fbff,#bceeff); border-color: #2c5b73; color: #1a4459; }

/* 顶部快捷工具胶囊（安全区适配、紧凑尺寸，完全避开左上血条与右上时钟卡） */
#nkmTopTools {
  position: fixed;
  right: max(12px, env(safe-area-inset-right));
  top: max(6px, env(safe-area-inset-top));
  z-index: 31;
  display: flex;
  align-items: center;
  gap: 5px;
  pointer-events: none;
}
.nkm-tool {
  pointer-events: auto;
  touch-action: manipulation;
  height: 28px;
  padding: 0 9px;
  border-radius: 999px;
  border: 2px solid #5a3340;
  background: rgba(255,248,252,.92);
  box-shadow: 0 2px 0 rgba(90,51,64,.32);
  color: #5a3340;
  font: 800 11px/1 inherit;
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}
.nkm-tool.on { background: #ffe4b5; border-color: #9e5210; color: #5c2a04; }
.nkm-tool img { width: 15px; height: 15px; image-rendering: pixelated; }
.nkm-tool .nkm-badge {
  min-width: 16px; height: 16px; padding: 0 4px; border-radius: 99px;
  background: #ff4d7a; color: #fff; font-size: 10px; display: none; place-items: center;
}
.nkm-tool .nkm-badge.on { display: inline-grid; }

/* 小游戏专属底部大按钮条（娃娃机 / 烤箱） */
#nkmMiniBar {
  position: fixed;
  left: max(16px, env(safe-area-inset-left));
  right: max(16px, env(safe-area-inset-right));
  bottom: max(14px, env(safe-area-inset-bottom));
  z-index: 35;
  display: none;
  justify-content: space-between;
  align-items: flex-end;
  pointer-events: none;
}
#nkmMiniBar.show { display: flex; }
#nkmMiniBar .nkm-mg { display: flex; gap: 10px; pointer-events: none; }
#nkmMiniBar button {
  pointer-events: auto;
  touch-action: none;
  min-width: 62px;
  height: 54px;
  padding: 0 16px;
  border-radius: 16px;
  border: 2.5px solid #5a3340;
  background: linear-gradient(180deg, #fffafc, #ffdbe9);
  box-shadow: 0 3px 0 rgba(90,51,64,.42);
  color: #5a3340;
  font: 800 15px/1 inherit;
  cursor: pointer;
}
#nkmMiniBar button.pri {
  min-width: 84px;
  background: linear-gradient(180deg, #ff9ec4, #ff6fa5);
  color: #fff;
}

/* 卡牌触屏友好：点击出牌历史可展开浮窗 */
html.nk-mobile #nkcHist .nkc-h.nkc-open .nkc-tip { display: block !important; }
html.nk-mobile #nkcHist .nkc-h { cursor: pointer; }
html.nk-mobile #goodsPane,
html.nk-mobile #sellPane,
html.nk-mobile .rcards.multi {
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
}

/* 第205轮：20:9 手机横屏排版与防字体溢出专项优化 */
html.nk-mobile #gmenu {
  width: 88% !important;
  max-width: 94vw !important;
  max-height: 92vh !important;
  font-size: max(12px, calc(var(--u)*8.5px)) !important;
}
html.nk-mobile #gmenu .mhead { padding: 6px 12px !important; }
html.nk-mobile #gmenu .mhead .tt { font-size: 13.5px !important; white-space: nowrap; }
html.nk-mobile #gmenu .mhead .s { font-size: 11px !important; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
html.nk-mobile #gmenu .mtabs {
  overflow-x: auto !important;
  flex-wrap: nowrap !important;
  scrollbar-width: none;
  gap: 4px !important;
  padding: 5px 10px 0 !important;
}
html.nk-mobile #gmenu .mtabs::-webkit-scrollbar { display: none; }
html.nk-mobile #gmenu .mtab {
  white-space: nowrap !important;
  flex: 0 0 auto !important;
  padding: 5px 10px !important;
  font-size: 12px !important;
}
html.nk-mobile #gmenu .mrow { gap: 8px; font-size: 12.5px !important; }
html.nk-mobile #gmenu .quest .qt { font-size: 13px !important; }
html.nk-mobile #gmenu .quest .qd { font-size: 11.5px !important; line-height: 1.45; }
html.nk-mobile #dlg .nm { font-size: max(11px, calc(var(--u)*8.5px)) !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
html.nk-mobile #dlg .txt { font-size: max(12.5px, calc(var(--u)*10px)) !important; line-height: 1.45 !important; overflow-y: auto; }
html.nk-mobile #dlg .opts { width: auto !important; min-width: 34%; max-width: 56%; max-height: 52vh !important; }
html.nk-mobile #dlg .opt { font-size: 12.5px !important; padding: 6px 12px 6px 26px !important; }
html.nk-mobile #toasts, html.nk-mobile #nkToasts { max-width: 54vw !important; }
html.nk-mobile #harpTut { max-width: 72vw !important; font-size: 11.5px !important; }
html.nk-mobile #ruinCtrl .ruin-pill { padding: 6px 12px !important; font-size: 11.5px !important; }
@media (max-height: 500px) {
  html.nk-mobile .left { width: 210px !important; min-width: 210px !important; }
  html.nk-mobile .buy { font-size: 12px !important; padding: 8px 10px !important; }
  html.nk-mobile .goods-card .gbtn, html.nk-mobile .gcard button { font-size: 11px !important; white-space: nowrap; }
}
`;

  function injectStyle() {
    if (document.getElementById('nkmStyle')) return;
    const s = document.createElement('style');
    s.id = 'nkmStyle';
    s.textContent = STYLE;
    document.head.appendChild(s);
  }

  /* 模拟按键事件（兼容 city_town / techdungeon / flowerdungeon） */
  function simKey(type, code) {
    const keyMap = {
      KeyW:'w', KeyA:'a', KeyS:'s', KeyD:'d',
      KeyJ:'j', KeyK:'k', KeyL:'l', KeyQ:'q', KeyG:'g', KeyR:'r', KeyU:'u', KeyO:'o', KeyE:'e', KeyZ:'z',
      ShiftLeft:'Shift', Tab:'Tab', Escape:'Escape', ArrowLeft:'ArrowLeft', ArrowRight:'ArrowRight'
    };
    const ev = new KeyboardEvent(type, { code, key: keyMap[code] || code, bubbles: true, cancelable: true });
    ev.__nk = 1;
    window.dispatchEvent(ev);
  }

  /* ---------------- 竖屏提醒 ---------------- */
  let orientDismissed = false;
  function mountOrientBanner() {
    const el = document.createElement('div');
    el.id = 'nkmOrient';
    el.innerHTML = '<span>📱 横屏游玩视野与手感最佳</span>' +
      '<button type="button" id="nkmFsBtn">⛶ 横屏全屏</button>' +
      '<button type="button" class="nkm-x" id="nkmOrientX">✕</button>';
    document.body.appendChild(el);
    el.querySelector('#nkmFsBtn').addEventListener('click', () => API.enterFullscreen());
    el.querySelector('#nkmOrientX').addEventListener('click', () => { orientDismissed = true; el.classList.remove('show'); });
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth * 1.06;
      el.classList.toggle('show', !orientDismissed && portrait);
    };
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    check();
  }

  /* ---------------- 卡牌页触屏增强（长按看详情 + 点击历史记录） ---------------- */
  function wireCardsTouch() {
    // 点击出牌记录块开关详情气泡
    document.addEventListener('click', e => {
      const tile = e.target && e.target.closest ? e.target.closest('#nkcHist .nkc-h') : null;
      const openTiles = document.querySelectorAll('#nkcHist .nkc-h.nkc-open');
      if (tile) {
        const was = tile.classList.contains('nkc-open');
        openTiles.forEach(t => t.classList.remove('nkc-open'));
        if (!was) tile.classList.add('nkc-open');
        e.stopPropagation();
      } else if (openTiles.length) {
        openTiles.forEach(t => t.classList.remove('nkc-open'));
      }
    });
    // 全屏小按钮挂在牌桌顶栏末尾
    const topbar = document.querySelector('.topbar');
    if (topbar && !document.getElementById('nkmCardsFs')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'nkmCardsFs';
      b.className = 'mini';
      b.textContent = '⛶ 全屏';
      b.addEventListener('click', () => API.enterFullscreen());
      topbar.appendChild(b);
    }
  }

  /* ---------------- 动作探索页双拇指虚拟手柄 ---------------- */
  function mountGamepad() {
    const pad = document.createElement('div');
    pad.id = 'nkmPad';
    pad.innerHTML =
      '<div id="nkmStickZone"><div id="nkmStickBase"><div id="nkmStickKnob">✦</div></div></div>' +
      '<button type="button" id="nkmRunLock"><img src="../assets/ui/ico_sp_hd.webp" alt="" style="width:14px;height:14px;image-rendering:pixelated"> 跑步</button>' +
      '<div id="nkmActZone">' +
        '<button type="button" class="nkm-btn" id="nkmJ"><img id="nkmJIco" src="../assets/ui/ico_quest_hd.webp" alt=""><span class="nkm-jtxt">交互</span></button>' +
        '<button type="button" class="nkm-btn hide" id="nkmK"><img src="../assets/ui/ico_buff_shield_hd.webp" alt=""><small>举盾</small></button>' +
        '<button type="button" class="nkm-btn hide" id="nkmL"><img src="../assets/ui/ico_barrage_lv_hd.webp" alt=""><small>弹幕</small></button>' +
        '<button type="button" class="nkm-btn hide" id="nkmQ"><img src="../assets/ui/ico_buff_lock_hd.webp" alt=""><small>锁定</small></button>' +
        '<button type="button" class="nkm-btn hide" id="nkmTab"><small>切目标</small></button>' +
        '<button type="button" class="nkm-btn hide" id="nkmG"><img src="../assets/items/harp_hd.webp" alt=""><small>口琴</small></button>' +
        '<button type="button" class="nkm-btn hide" id="nkmR"><small>换目标</small></button>' +
        '<button type="button" class="nkm-btn hide" id="nkmE"><img src="../assets/ui/ico_buff_charge_hd.webp" alt=""><small>脉冲</small></button>' +
      '</div>';
    document.body.appendChild(pad);

    /* 顶部快捷工具栏（安全区适配，完全避开左右 HUD；地牢页自带「重置本房」按钮） */
    const tools = document.createElement('div');
    tools.id = 'nkmTopTools';
    if (PAGE === 'town' || PAGE === 'tech' || PAGE === 'flower') {
      tools.style.top = 'max(5px, env(safe-area-inset-top))';
      tools.style.left = PAGE === 'town' ? '54%' : PAGE === 'tech' ? '49%' : '50%';
      tools.style.right = 'auto';
      tools.style.transform = 'translateX(-50%)';
      if (PAGE === 'tech') tools.style.gap = '3px';
    }
    tools.innerHTML =
      (PAGE === 'town' || PAGE === 'tech'
        ? '<button type="button" class="nkm-tool" id="nkmBagBtn"><img src="../assets/ui/ico_bag_hd.webp" alt="">' + (PAGE === 'tech' ? '' : ' 背包') + ' <b class="nkm-badge" id="nkmBagN"></b></button>'
        : '') +
      (PAGE === 'tech' || PAGE === 'flower'
        ? '<button type="button" class="nkm-tool" id="nkmResetBtn">↺ 重置</button>'
        : '') +
      (PAGE === 'tech'
        ? '<button type="button" class="nkm-tool" id="nkmZoomBtn">🔍</button>'
        : '') +
      (PAGE === 'flower'
        ? '<button type="button" class="nkm-tool" id="nkmBackBtn">← 回城</button>'
        : '') +
      (PAGE !== 'job'
        ? '<button type="button" class="nkm-tool' + (window.NK_MOBILE_LOW ? ' on' : '') + '" id="nkmLowBtn"><img src="../assets/ui/ico_buff_charge_hd.webp" alt="">' + (PAGE === 'tech' ? '' : ' 流畅') + '</button>'
        : '') +
      '<button type="button" class="nkm-tool" id="nkmFsTopBtn">' + (PAGE === 'tech' ? '⛶' : '⛶ 全屏') + '</button>';
    document.body.appendChild(tools);

    /* 小游戏专属条（娃娃机 / 烤箱） */
    const mini = document.createElement('div');
    mini.id = 'nkmMiniBar';
    mini.innerHTML =
      '<div class="nkm-mg">' +
        '<button type="button" id="nkmMgL">◀ 左移</button>' +
        '<button type="button" id="nkmMgR">右移 ▶</button>' +
      '</div>' +
      '<div class="nkm-mg">' +
        '<button type="button" class="pri" id="nkmMgJ">确认 / 抓!</button>' +
        '<button type="button" id="nkmMgEsc">退出</button>' +
      '</div>';
    document.body.appendChild(mini);

    /* ---- 1. 左手 360° 虚拟摇杆逻辑（多点触控隔离 + 8 方向 + 外圈自动奔跑） ---- */
    const stickZone = document.getElementById('nkmStickZone');
    const stickBase = document.getElementById('nkmStickBase');
    const stickKnob = document.getElementById('nkmStickKnob');
    const runLockBtn = document.getElementById('nkmRunLock');

    let stickPid = null;
    let stickOrigin = { x: 0, y: 0 };
    const dirState = { KeyW: false, KeyA: false, KeyS: false, KeyD: false };
    let autoSprint = false;
    let runLocked = false;

    function applySprint() {
      const want = runLocked || autoSprint;
      if (applySprint._last === want) return;
      applySprint._last = want;
      simKey(want ? 'keydown' : 'keyup', 'ShiftLeft');
      stickBase.classList.toggle('sprint', want);
      runLockBtn.classList.toggle('on', runLocked);
    }

    function setDirs(w, a, s, d) {
      const next = { KeyW: w, KeyA: a, KeyS: s, KeyD: d };
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) {
        if (dirState[k] !== next[k]) {
          dirState[k] = next[k];
          simKey(next[k] ? 'keydown' : 'keyup', k);
        }
      }
    }

    function releaseStick() {
      stickPid = null;
      stickKnob.style.transform = 'translate(0px, 0px)';
      setDirs(false, false, false, false);
      autoSprint = false;
      applySprint();
    }

    function updateStick(clientX, clientY) {
      const maxR = 54;
      let dx = clientX - stickOrigin.x;
      let dy = clientY - stickOrigin.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = dx / dist * maxR;
        dy = dy / dist * maxR;
      }
      stickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      if (dist < 12) {
        setDirs(false, false, false, false);
        autoSprint = false;
        applySprint();
        return;
      }
      // 8 方向扇区（±22.5° 为正方向，其余为斜向双键）
      const ang = Math.atan2(dy, dx); // -PI..PI, 0=右
      const cos = Math.cos(ang), sin = Math.sin(ang);
      const th = 0.38; // sin(22.5°) ≈ 0.383
      setDirs(sin < -th, cos < -th, sin > th, cos > th);
      // 第206轮：盘内 12..62px 全程舒缓步行，拇指明显推过外圈(>=64px)才自动冲刺，带滞回防抖
      if (autoSprint) autoSprint = dist >= 54;
      else autoSprint = dist >= 64;
      applySprint();
    }

    stickZone.addEventListener('pointerdown', e => {
      if (stickPid !== null) return;
      e.preventDefault(); e.stopPropagation();
      stickPid = e.pointerId;
      try { stickZone.setPointerCapture(e.pointerId); } catch (_) {}
      const rc = stickBase.getBoundingClientRect();
      stickOrigin = { x: rc.left + rc.width / 2, y: rc.top + rc.height / 2 };
      updateStick(e.clientX, e.clientY);
    });
    stickZone.addEventListener('pointermove', e => {
      if (e.pointerId !== stickPid) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });
    stickZone.addEventListener('pointerup', e => { if (e.pointerId === stickPid) releaseStick(); });
    stickZone.addEventListener('pointercancel', e => { if (e.pointerId === stickPid) releaseStick(); });
    stickZone.addEventListener('lostpointercapture', e => { if (e.pointerId === stickPid) releaseStick(); });

    runLockBtn.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      runLocked = !runLocked;
      applySprint();
    });

    /* ---- 2. 右手动作键绑定（多点触控独立按住/抬起） ---- */
    const activeBtns = new Map(); // pointerId -> { el, code }
    function releaseControls(){
      if(stickPid !== null) releaseStick();
      for(const {el,code} of activeBtns.values()){
        el.classList.remove('down');
        simKey('keyup',code);
      }
      activeBtns.clear();
    }
    addEventListener('blur',releaseControls);
    document.addEventListener('visibilitychange',()=>{ if(document.hidden) releaseControls(); });
    function bindHoldBtn(id, code, tapOnly) {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', e => {
        if (el.classList.contains('hide')) return;
        e.preventDefault(); e.stopPropagation();
        el.classList.add('down');
        simKey('keydown', code);
        if (tapOnly) {
          setTimeout(() => { simKey('keyup', code); el.classList.remove('down'); }, 70);
          return;
        }
        activeBtns.set(e.pointerId, { el, code });
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
      });
      const up = e => {
        const rec = activeBtns.get(e.pointerId);
        if (!rec) return;
        activeBtns.delete(e.pointerId);
        rec.el.classList.remove('down');
        simKey('keyup', rec.code);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    }

    bindHoldBtn('nkmJ', 'KeyJ', false);
    bindHoldBtn('nkmK', 'KeyK', false);
    bindHoldBtn('nkmL', 'KeyL', false);
    bindHoldBtn('nkmQ', 'KeyQ', true);
    bindHoldBtn('nkmTab', 'Tab', true);
    bindHoldBtn('nkmG', 'KeyG', true);
    bindHoldBtn('nkmR', 'KeyR', true);
    bindHoldBtn('nkmE', 'KeyE', true);

    /* 小游戏按钮绑定 */
    bindHoldBtn('nkmMgL', 'KeyA', false);
    bindHoldBtn('nkmMgR', 'KeyD', false);
    bindHoldBtn('nkmMgJ', 'KeyJ', true);
    bindHoldBtn('nkmMgEsc', 'Escape', true);

    /* 顶部快捷工具绑定 */
    const bagBtn = document.getElementById('nkmBagBtn');
    if (bagBtn) bagBtn.addEventListener('click', e => { e.stopPropagation(); simKey('keydown', 'KeyU'); simKey('keyup', 'KeyU'); });
    const resetBtn = document.getElementById('nkmResetBtn');
    if (resetBtn) resetBtn.addEventListener('click', e => { e.stopPropagation(); simKey('keydown', 'KeyR'); simKey('keyup', 'KeyR'); });
    const zoomBtn = document.getElementById('nkmZoomBtn');
    if (zoomBtn) zoomBtn.addEventListener('click', e => { e.stopPropagation(); simKey('keydown', 'KeyZ'); simKey('keyup', 'KeyZ'); });
    const backBtn = document.getElementById('nkmBackBtn');
    if (backBtn) backBtn.addEventListener('click', e => { e.stopPropagation(); simKey('keydown', 'Escape'); simKey('keyup', 'Escape'); });
    const lowBtn = document.getElementById('nkmLowBtn');
    if (lowBtn) lowBtn.addEventListener('click', e => {
      e.stopPropagation();
      const next = !window.NK_MOBILE_LOW;
      API.setLowPower(next);
      lowBtn.classList.toggle('on', next);
    });
    const fsBtn = document.getElementById('nkmFsTopBtn');
    if (fsBtn) fsBtn.addEventListener('click', e => { e.stopPropagation(); API.enterFullscreen(); });

    /* ---- 3. 10Hz 动态上下文同步（按当前界面/装备自动显隐卫星键，零负担） ---- */
    const bJ = document.getElementById('nkmJ');
    const jTxt = bJ.querySelector('.nkm-jtxt');
    const bK = document.getElementById('nkmK');
    const bL = document.getElementById('nkmL');
    const bQ = document.getElementById('nkmQ');
    const bTab = document.getElementById('nkmTab');
    const bG = document.getElementById('nkmG');
    const bR = document.getElementById('nkmR');
    const bE = document.getElementById('nkmE');
    const bagBadge = document.getElementById('nkmBagN');

    function syncPad() {
      const kb = document.getElementById('keybar');
      const dlgOn = !!document.querySelector('#dlg.on');
      const menuOn = !!document.querySelector('#gmenu.on');
      const bagOn = !!document.querySelector('#bag.open, #fridge.open');
      const concOn = !!document.querySelector('#concertModal.show, #concert.on');
      const jobPanelOn = PAGE === 'job' && !!document.querySelector('#crate.show, #change.show, #end.show');
      const dbg = window.__dbg;
      const harpOn = !!(dbg && dbg.HARP && dbg.HARP.open);
      const restOn = !!(dbg && dbg.W && dbg.W.rest);
      const introOn = document.body.classList.contains('intro');

      // 检测娃娃机/烤箱小游戏
      const mgOn = !!(document.querySelector('#mg50.on, #mg50.show, #clawModal.on, #bakeModal.on') ||
        (kb && !kb.classList.contains('on') && document.getElementById('tip') &&
         /移爪|选烤位/.test(document.getElementById('tip').textContent || '')));

      const hidePad = dlgOn || menuOn || bagOn || concOn || jobPanelOn || harpOn || restOn || introOn || mgOn ||
        (PAGE === 'town' && kb && kb.dataset.input === 'off');
      if(hidePad && !pad.classList.contains('hidden')) releaseControls();
      pad.classList.toggle('hidden', !!hidePad);
      mini.classList.toggle('show', !!mgOn);
      tools.style.display = (introOn || menuOn || jobPanelOn || concOn || harpOn) ? 'none' : 'flex';

      if (hidePad) return;

      if (PAGE === 'job') {
        const jg = window.__jdbg && window.__jdbg.G;
        const jLab = (jg && jg.mode === 'scan') ? '扫码!' : '收银/补货';
        if (jTxt.textContent !== jLab) jTxt.textContent = jLab;
        bJ.classList.toggle('hot', !!(jg && jg.mode === 'scan'));
        [bK, bL, bQ, bTab, bG, bR, bE].forEach(b => b.classList.add('hide'));
        runLockBtn.style.display = 'none';
        return;
      }
      if (PAGE === 'flower') {
        if (jTxt.textContent !== '挥剑/互动') jTxt.textContent = '挥剑/互动';
        bG.classList.remove('hide');
        [bK, bL, bQ, bTab, bR, bE].forEach(b => b.classList.add('hide'));
        return;
      }

      const hasPill = id => {
        if (!kb) return false;
        const el = kb.querySelector(`.khint[data-kid="${id}"]`);
        return !!(el && !el.classList.contains('hide'));
      };
      const pillText = id => {
        const el = kb && kb.querySelector(`.khint[data-kid="${id}"] .txt`);
        return el ? el.textContent.trim() : '';
      };

      // 动态更新主按键 J 文案、图标与高亮
      const jPill = kb && kb.querySelector('.khint[data-kid="J"]');
      const jLab = pillText('J') || (PAGE === 'tech' ? '攻击' : '交互');
      if (jTxt.textContent !== jLab) jTxt.textContent = jLab;
      const jIco = document.getElementById('nkmJIco');
      if (jIco) {
        const wantSrc = /攻击|拔剑/.test(jLab) ? '../assets/ui/ico_sword_hd.webp' : '../assets/ui/ico_quest_hd.webp';
        if (jIco.getAttribute('src') !== wantSrc) jIco.setAttribute('src', wantSrc);
      }
      bJ.classList.toggle('hot', !!(jPill && jPill.classList.contains('hot')));

      // 按当前模式显隐卫星键（第205轮：电子地牢脉冲 E 独立常驻显示，不再被 K 盾藏掉）
      const ruins = PAGE === 'town' && kb?.dataset.mode === 'ruin';
      pad.classList.toggle('ruins', !!ruins);
      const showK = hasPill('K');
      const showL = hasPill('L');
      const showQ = hasPill('Q');
      const showTab = hasPill('Tab');
      const showG = hasPill('G');
      const pPulseEl = document.getElementById('pPulse');
      const showE = hasPill('E') || !!(pPulseEl && pPulseEl.style.display !== 'none');
      const rSw = document.getElementById('nkSwitch');
      const showR = !ruins && !!(rSw && rSw.classList.contains('on'));

      bK.classList.toggle('hide', !showK || showR);
      bL.classList.toggle('hide', !showL);
      bQ.classList.toggle('hide', !showQ);
      bTab.classList.toggle('hide', !showTab);
      bG.classList.toggle('hide', !showG || (showL && !ruins));
      bR.classList.toggle('hide', !showR);
      bE.classList.toggle('hide', !showE);
      if (showE && pPulseEl) {
        const m = (pPulseEl.textContent || '').match(/(\d+s)/);
        const sm = bE.querySelector('small');
        if (sm) sm.textContent = m ? m[1] : '脉冲';
      }

      // 同步背包未读红点
      if (bagBadge && kb) {
        const b = kb.querySelector('.khint[data-kid="bag"] .kbadge');
        const txt = b ? b.textContent.trim() : '';
        bagBadge.textContent = txt;
        bagBadge.classList.toggle('on', !!txt && txt !== '0');
      }
    }

    setInterval(syncPad, 100);
    syncPad();
  }

  function boot() {
    injectStyle();
    mountOrientBanner();
    if (PAGE === 'town' || PAGE === 'tech' || PAGE === 'flower' || PAGE === 'job') {
      mountGamepad();
    } else if (PAGE === 'cards') {
      wireCardsTouch();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
