/* 本体 UI 小工具（花苑遗迹 / 深层共用）
   只用本体那套长相：头像 + 生命/体力/饱食三条、顶部通知、房间名横幅、底部按键栏。
   数值直接读写大世界存档 neko_cards_v1（ECO），不再另开一套。 */
'use strict';
(function(){
  const KEY = 'neko_cards_v1';
  const root = document.createElement('div');
  root.id = 'nkStage';
  root.innerHTML = '';

  /* ---------- 存档：读写大世界的 ECO ---------- */
  function ecoLoad(){
    try{
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if(s && typeof s === 'object') return s;
    }catch(e){}
    return { v:1, coins:150, hp:100, stamina:100, satiety:100 };
  }
  function ecoSave(s){ try{ localStorage.setItem(KEY, JSON.stringify(s)); }catch(e){} }
  const ECO = ecoLoad();
  if(typeof ECO.hp !== 'number') ECO.hp = 100;
  if(typeof ECO.stamina !== 'number') ECO.stamina = 100;
  if(typeof ECO.satiety !== 'number') ECO.satiety = 100;

  /* ---------- HUD ---------- */
  const ICON = {
    hp: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.6-4.6-9.5-9.2C1.1 7.8 3.2 4.3 6.7 4.3c2.1 0 3.5 1.2 4.3 2.5.8-1.3 2.2-2.5 4.3-2.5 3.5 0 5.6 3.5 4.2 7-1.9 4.6-9.5 9.2-9.5 9.2z"/></svg>',
    sp: '<svg viewBox="0 0 24 24"><path d="M13.5 2 4.5 13.5h6l-1.2 8.5 9.2-12h-6.2z"/></svg>',
    fd: '<svg viewBox="0 0 24 24"><path d="M15.2 3a5.6 5.6 0 0 0-5.3 7.4l-3.6 3.6a2.3 2.3 0 1 0-2.5 3 2.3 2.3 0 1 0 3 2.5l3.6-3.6A5.6 5.6 0 1 0 15.2 3z"/></svg>'
  };
  const hud = document.createElement('div');
  hud.id = 'statHud';
  hud.innerHTML =
    '<div class="ava" id="ava"><div class="ring"></div><div class="face"></div></div>' +
    '<div class="bars">' +
      '<div class="hname">林悠怡</div>' +
      '<div class="gbar" id="barHp" style="--c:#ff6b8a;--c1:#ffa8bb;--c3:#e2456a"><div class="bicon">' + ICON.hp + '</div>' +
        '<div class="tw"><div class="track"><div class="fill"></div></div></div><span class="vl"></span></div>' +
      '<div class="gbar" id="barSp" style="--c:#4fcf8f;--c1:#a2f0c6;--c3:#2fa86a"><div class="bicon">' + ICON.sp + '</div>' +
        '<div class="tw"><div class="track"><div class="fill"></div></div></div><span class="vl"></span></div>' +
      '<div class="gbar" id="barFd" style="--c:#ffaa4d;--c1:#ffd59a;--c3:#e5862a"><div class="bicon">' + ICON.fd + '</div>' +
        '<div class="tw"><div class="track"><div class="fill"></div></div></div><span class="vl"></span></div>' +
      '<div class="chips" id="chips"></div>' +
    '</div>';

  const toasts = document.createElement('div'); toasts.id = 'nkToasts';
  const banner = document.createElement('div'); banner.id = 'nkBanner';
  const keybar = document.createElement('div'); keybar.id = 'keybar';
  const vig = document.createElement('div'); vig.id = 'nkVig';
  const hitfx = document.createElement('div'); hitfx.id = 'nkHit';
  root.append(hud, toasts, banner, keybar);
  document.body.append(root, vig, hitfx);

  const bar = {
    hp: { el: hud.querySelector('#barHp'), max: 100 },
    sp: { el: hud.querySelector('#barSp'), max: 100 },
    fd: { el: hud.querySelector('#barFd'), max: 100 }
  };
  function setBar(k, v, max){
    const b = bar[k]; if(!b) return;
    if(max) b.max = max;
    const pct = Math.max(0, Math.min(100, v / b.max * 100));
    b.el.querySelector('.fill').style.width = pct + '%';
    b.el.querySelector('.vl').textContent = Math.round(v) + '/' + Math.round(b.max);
    b.el.classList.toggle('low', pct <= 25);
  }
  function flashHurt(){
    const ava = hud.querySelector('#ava');
    ava.dataset.s = 'hurt';
    hitfx.classList.remove('on'); void hitfx.offsetWidth; hitfx.classList.add('on');
    setTimeout(function(){ delete ava.dataset.s; }, 320);
  }

  /* ---------- 通知 ---------- */
  function toast(icon, html, ms){
    const el = document.createElement('div');
    el.className = 'nkToast';
    el.innerHTML = '<span class="ic">' + (icon || '✦') + '</span><span>' + html + '</span>';
    toasts.appendChild(el);
    setTimeout(function(){ el.classList.add('out'); setTimeout(function(){ el.remove(); }, 320); }, ms || 2200);
  }
  let bT = 0;
  function showBanner(text, ms){
    banner.textContent = text;
    banner.classList.add('on');
    clearTimeout(bT);
    bT = setTimeout(function(){ banner.classList.remove('on'); }, ms || 2200);
  }

  /* ---------- 按键栏 ---------- */
  function keybarSet(list){
    keybar.innerHTML = list.map(function(it){
      const keys = it.keys.map(function(k){ return '<span class="kkey">' + k + '</span>'; }).join('');
      const ico = it.ico ? '<span class="kico">' + it.ico + '</span>' : '';
      return '<span class="khint">' + keys + ico + '<span>' + it.t + '</span></span>';
    }).join('');
  }

  /* ---------- 尺寸：--u 跟着窗口缩放 ---------- */
  function fit(){
    /* 和本体一样的观感：窗口越大整体越清楚，但别把 HUD 撑成巨无霸 */
    /* 和本体同一个观感：u=3 时头像 108px、状态条 288px，正好是本体那张截图的比例 */
    const u = Math.max(1.5, Math.min(2.4, Math.min(window.innerWidth / 660, window.innerHeight / 420)));
    document.documentElement.style.setProperty('--u', u.toFixed(2));
  }
  addEventListener('resize', fit);
  fit();

  window.NekoUI = {
    ECO, ecoSave,
    setHp: function(v){ ECO.hp = Math.max(0, Math.min(100, v)); setBar('hp', ECO.hp, 100); },
    setStamina: function(v){ ECO.stamina = Math.max(0, Math.min(100, v)); setBar('sp', ECO.stamina, 100); },
    setSatiety: function(v){ ECO.satiety = Math.max(0, Math.min(100, v)); setBar('fd', ECO.satiety, 100); },
    /* 第四行的小圆徽章：拿到花种才出现（和本体那颗小圆章一个位置） */
    setSeeds: function(n){
      const c = document.getElementById('chips');
      if(!c) return;
      if(!n){ c.innerHTML = ''; return; }
      c.innerHTML = '<span class="chip" title="花种"><svg viewBox="0 0 24 24"><ellipse cx="12" cy="15" rx="5" ry="6" fill="#8a6a44" stroke="#5a3340" stroke-width="1.6"/><path d="M12 9c0-3 2-5 5-5 0 3-2 5-5 5z" fill="#9fce62" stroke="#5a3340" stroke-width="1.4"/></svg><b>' + n + '</b></span>';
    },
    sync: function(){
      setBar('hp', ECO.hp, 100); setBar('sp', ECO.stamina, 100); setBar('fd', ECO.satiety, 100);
      const ava = hud.querySelector('#ava');
      if(ECO.hp <= 25) ava.dataset.s = 'low'; else delete ava.dataset.s;
    },
    lowHp: function(on){ vig.classList.toggle('on', !!on); },
    hurt: flashHurt,
    toast: toast,
    banner: showBanner,
    keybar: keybarSet
  };
})();
