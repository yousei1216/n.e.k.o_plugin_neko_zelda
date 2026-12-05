/* ================= 第107轮：场景 BGM 管理器 =================
 * 妖精给的成品曲（assets/bgm/*.mp3）。三页共用（title / city_town / techdungeon）：
 *  - setTrack(name)：目标曲相同则不打断（同曲场景来回走不重播）；不同曲淡出→换→淡入。
 *  - 音量走 neko_settings_v1.bgm（0~100，默认 70），setVolume 实时生效。
 *  - 浏览器自动播放限制：整页跳转后新页面没有「用户手势」，play() 会被拒。
 *    第113轮修正：不再把「解锁」当开关（旧版被拒之后就永远不试，只能等玩家按键，
 *    表现就是「什么都不做 BGM 永久不响」）。现在先立刻试一次，被拒就挂兜底：
 *    任意键盘/鼠标/滚轮/触摸/窗口聚焦 都会重试，另有 500ms×40 次的轮询和 1.2s 看门狗。
 *  - suspend()/resume()：GAME OVER 演出期间暂停，演出结束恢复（不重头播）。
 *  - 文件全部 ASCII 名（中文名已转），file:// 下无 URL 编码坑。
 * 取证：window.NekoBgm / window.__bgmDbg 暴露 track/paused/unlocked/audios 状态。 */
'use strict';
const NekoBgm = (() => {
  const FILES = {
    title:'title', town:'town', home:'home', tavern:'tavern', spring:'spring',
    shop:'shop', wild:'wild', boss:'boss',
    /* 预留未接：boss_koba（小八素材还没做）/ forest_loop / oasis_loop（备选循环曲） */
    boss_koba:'boss_koba', eternal_night:'eternal_night', tech_dungeon:'tech_dungeon', forest_loop:'forest_loop', oasis_loop:'oasis_loop'
  };
  const BASE = '../assets/bgm/';
  const FADE = 0.55;                 /* 换曲淡出/淡入秒数 */
  /* 第112轮：跨页面续播。商店（city_town 的 store/cake/cafe/clinic/bakery 场景）↔
   * 卡包商店 shop.html ↔ 卡片对战 cards.html 都是整页跳转，每页新建一个 <audio>，
   * 同一条 shop 曲在换页时必然从头开始 → 听感上「中断一下」。
   * 这里把「曲名 + 播放到第几秒 + 墙钟时间」写进 sessionStorage，
   * 新页面唱同一首时按经过的时间把进度找回来（10 秒内有效），听感就是接着放。
   * 第113轮：真正开播被自动播放策略挡住时会拖几秒，续播点改在「真的出声那一刻」
   * 再按已经过去的时间补一次（pending），不会因为等待手势而落后几秒。 */
  const POS_KEY = 'neko_bgm_pos_v1', POS_MAX_AGE = 10000, POS_SEEK_FADE = 0.16;
  /* 本页身份：只有「别的页写下的进度」才拿来续播。同页里换场景/换曲时
   * sessionStorage 里那条每秒刷新的进度会变成陈旧值，按它找回去会把
   * 同一首曲子倒回去（r107「同曲不打断」就是这么挂的）。 */
  const PAGE_ID = Math.random().toString(36).slice(2) + Date.now().toString(36);
  let track = null;                  /* 目标曲名（null=静音场景） */
  let cur = null;                    /* 当前 Audio */
  let vol = 0.7;                     /* 0~1 */
  let paused = false;                /* 演出暂停 */
  let userOk = false;                /* 至少成功出声过一次（浏览器已给过手势） */
  let pending = null;                /* 跨页续播基准 {pos, at} */
  let fading = null;                 /* 正在淡出的旧 Audio */
  let kickN = 0, kickTimer = null, denyN = 0;
  /* 跨页续播只在「本页第一次开声」时用一次：页内换场景/换曲绝不按旧进度找回去，
   * 否则同一首曲子会被拉回几百秒前（r107「同曲不打断」踩过这个坑）。 */
  let bootDone = false;
  const pool = {};

  function readVol(){
    try{
      const s = JSON.parse(localStorage.getItem('neko_settings_v1') || '{}');
      vol = (s.bgm == null ? 70 : s.bgm) / 100;
    }catch(e){ vol = 0.7; }
  }
  function audioOf(name){
    if(!pool[name]){
      const a = new Audio(BASE + FILES[name] + '.mp3');
      a.loop = true; a.preload = 'auto'; a.volume = 0;
      pool[name] = a;
    }
    return pool[name];
  }
  /* 简易音量渐变（rAF 驱动，不依赖 AudioContext） */
  function ramp(a, to, secs, done){
    const from = a.volume, t0 = performance.now();
    (function step(now){
      const k = Math.min(1, (now - t0) / (secs * 1000));
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if(k < 1) requestAnimationFrame(step);
      else if(done) done();
    })(t0);
  }
  /* ---- 跨页续播：存/取播放进度 ---- */
  function savePos(){
    try{
      if(!cur || !track || cur.paused || !userOk) return;
      sessionStorage.setItem(POS_KEY, JSON.stringify({ t: track, s: cur.currentTime, at: Date.now(), p: PAGE_ID }));
    }catch(e){}
  }
  function readPos(name){
    try{
      const raw = sessionStorage.getItem(POS_KEY);
      sessionStorage.removeItem(POS_KEY);            /* 只续一次：真正换曲/重开不该重复找回 */
      if(!raw) return null;
      const p = JSON.parse(raw);
      if(!p || p.t !== name || !(p.s > 0.05)) return null;
      if(p.p === PAGE_ID) return null;            /* 自己写的（同页）不续播 */
      const age = Date.now() - (p.at || 0);
      if(!(age >= 0 && age <= POS_MAX_AGE)) return null;
      return { pos: p.s + age / 1000, at: Date.now() };
    }catch(e){ return null; }
  }
  function seekAt(a, secs){
    try{
      const d = a.duration;
      a.currentTime = (d && isFinite(d)) ? (secs % d) : secs;
    }catch(e){}
  }
  function seekWhenReady(a, secs){
    if(a.readyState >= 1) seekAt(a, secs);
    else a.addEventListener('loadedmetadata', () => seekAt(a, secs), { once: true });
  }
  function stopRetry(){
    if(kickTimer){ clearInterval(kickTimer); kickTimer = null; }
    kickN = 0;
  }
  /* 真正开播。被自动播放策略拒绝时返回 false，由兜底再去试。 */
  function kick(fade){
    if(!track || paused) return false;
    const a = cur || audioOf(track);
    if(a !== cur){ cur = a; a.volume = 0; }
    let pr = null;
    try{ pr = a.play(); }catch(e){ pr = null; }
    const ok = () => {
      userOk = true; denyN = 0; stopRetry();
      if(pending){
        const p = pending; pending = null;
        /* 手势来得晚 → 把等待的时间也算进去，接上原来的进度 */
        seekWhenReady(a, p.pos + (Date.now() - p.at) / 1000);
      }
      if(a === cur && !paused) ramp(a, vol * 0.55, fade != null ? fade : FADE);
    };
    if(pr && pr.then) pr.then(ok).catch(() => {
      /* 被自动播放策略挡住：记一次失败，失败多了就别每次输入都去叩门
       * （每次 play() 被拒都会产生一条 rejected promise，输入密集时拖慢主循环） */
      denyN++;
      if(denyN <= 6) armRetry();
    });
    else ok();                       /* 老浏览器：play() 无 Promise，当成功处理 */
    return true;
  }
  /* 兜底重试：每 500ms 试一次，最多 40 次（约 20 秒）；期间任何输入都会提前触发 */
  function armRetry(){
    if(kickTimer || paused) return;
    kickTimer = setInterval(() => {
      if(paused || !cur || !cur.paused){ stopRetry(); return; }
      if(++kickN > 8){ stopRetry(); return; }
      kick();
    }, 900);
  }
  function startCur(){
    if(!track || paused) return;
    const a = audioOf(track);
    cur = a;
    a.volume = 0;
    const rp = bootDone ? null : readPos(track);
    bootDone = true;
    pending = rp;
    kick(rp ? POS_SEEK_FADE : FADE);
  }
  function setTrack(name){
    if(name && !FILES[name]) name = null;
    if(name === track){
      /* 同曲：暂停中 → 补播（首次开播被策略挡住、或演出结束后回到同一场景） */
      if(cur && !paused && cur.paused) kick();
      return;
    }
    track = name;
    stopRetry();
    if(fading){ fading.pause(); fading = null; }
    if(cur){
      const old = cur; cur = null;
      fading = old;
      ramp(old, 0, FADE, () => { if(fading === old){ old.pause(); fading = null; } });
    }
    startCur();
  }
  function setVolume(v){             /* 0~100 */
    vol = Math.max(0, Math.min(100, v)) / 100;
    if(cur) cur.volume = vol * 0.55;
  }
  function suspend(){                /* GAME OVER 演出：暂停不重头 */
    paused = true;
    stopRetry();
    if(cur) cur.pause();
    if(fading){ fading.pause(); }
  }
  function resume(){
    paused = false;
    if(cur) kick();
    else startCur();
  }
  /* 兼容旧接口：任何输入都算「可以出声了」，直接补播 */
  function unlock(){ kick(); userOk = userOk || !!(cur && !cur.paused); }
  /* 第113轮：随便什么操作都要能把 BGM 拉回来（旧版只听 keydown/pointerdown，
   * 而且只在首次生效 → 一次没赶上就永久静音）。
   * 节流 250ms：被策略拒绝时 play() 会返回 rejected promise，别每次移动都问一遍。 */
  let lastKick = 0;
  const nudge = () => {
    if(!cur || paused || !cur.paused) return;
    const now = Date.now();
    if(now - lastKick < (denyN ? 1500 : 300)) return;   /* 被拒过就退避 */
    if(denyN > 6) return;                               /* 连续被拒就不再骚扰，等真正开声时机 */
    lastKick = now;
    kick();
  };
  /* 只挂真正能给出「用户激活」的事件：mousemove/pointermove 浏览器不认，
   * 挂了也解不了锁，反而在取证脚本里白白制造 rejected promise。 */
  const GESTURES = ['keydown','keyup','pointerdown','pointerup','mousedown','mouseup',
                    'click','wheel','touchstart','touchend','focus'];
  for(const ev of GESTURES){ addEventListener(ev, nudge, { capture:true, passive:true }); }
  document.addEventListener('visibilitychange', () => {
    if(!document.hidden) nudge();
  });
  /* 看门狗：手机切后台 / 系统媒体中断之后浏览器会自己 pause，这里拉回来 */
  setInterval(() => { if(cur && !paused && cur.paused && userOk) kick(); }, 1200);
  /* 第112轮：离开页面/切后台时把进度落盘（pagehide + visibilitychange 覆盖手机强杀） */
  setInterval(savePos, 1000);
  addEventListener('pagehide', savePos);
  addEventListener('beforeunload', savePos);
  document.addEventListener('visibilitychange', () => { if(document.hidden) savePos(); });
  readVol();
  return {
    setTrack, setVolume, suspend, resume, unlock, readVol, savePos,
    get track(){ return track; },
    get paused(){ return paused; },
    get unlocked(){ return userOk; },
    get playing(){ return !!(cur && !cur.paused); },
    get currentTime(){ return cur ? cur.currentTime : 0; },
    get duration(){ return (cur && isFinite(cur.duration)) ? cur.duration : 0; },
    get volume(){ return vol; }
  };
})();
/* 第112轮：挂到 window 上，方便取证脚本/控制台看 track / currentTime（const 不会自动上 window） */
try { window.NekoBgm = NekoBgm; } catch (e) {}
