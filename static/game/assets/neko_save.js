/* 六栏和当前旅程共用一份字段表。独立页面在结算后同步快照。 */
window.NekoSave = (() => {
  'use strict';
  const meta = 'neko_save_meta_v1', slot = i => 'neko_slot_v1_' + i;
  const fields = {
    state:'neko_town_state_v1', eco:'neko_cards_v1', inv:'neko_inv_v1',
    drops:'neko_drops_v1', dlg:'neko_dlg_v1', pond:'neko_pond_v1',
    dun:'neko_dungeon_v1', arena:'neko_arena_v1', concert:'neko_concert_v1'
  };
  const read = k => JSON.parse(localStorage.getItem(k) || 'null');
  // 浏览器从往返缓存唤醒的页面仍握着离开时的对象。禁止它在刷新前再次写回。
  let resumed = false;
  addEventListener('pageshow', e => {
    if(!e.persisted) return;
    resumed = true;
    location.reload();
  });
  function safe(k, fallback=null){
    try { return read(k) ?? fallback; } catch { return fallback; }
  }
  function active(){
    const i = safe(meta)?.active;
    return Number.isInteger(i) && i >= 1 && i <= 6 ? i : 0;
  }
  function warn(){
    const id = 'nk-save-warning';
    if(document.getElementById(id)) return false;
    const b = document.createElement('button');
    b.id = id;
    b.textContent = '保存未完成，请检查存储空间和权限后重试。点此关闭';
    b.style.cssText = 'position:fixed;top:6%;left:50%;transform:translateX(-50%);z-index:2147483647;background:#522737;color:#fff7dd;border:2px solid #ffa9a9;border-radius:14px;padding:12px 18px;max-width:88vw;font:600 15px/1.5 sans-serif;cursor:pointer';
    b.onclick = () => b.remove();
    document.body.append(b);
    return false;
  }
  // 先序列化全部字段；写入或回读失败时，逆序恢复已改动的键。
  function batch(values){
    if(resumed) return false;
    const undo = [];
    try {
      const rows = Object.entries(values).map(([k,v]) =>
        [k, v == null ? null : JSON.stringify(v), localStorage.getItem(k)]);
      for(const [k,v,old] of rows){
        if(old === v) continue;
        if(v == null) localStorage.removeItem(k); else localStorage.setItem(k,v);
        undo.push([k,old]);
        if(localStorage.getItem(k) !== v) throw Error('save verification');
      }
      return true;
    } catch {
      for(const [k,v] of undo.reverse()){
        try { if(v == null) localStorage.removeItem(k); else localStorage.setItem(k,v); } catch {}
      }
      return warn();
    }
  }
  function commit(i, live={}){
    if(resumed) return false;
    if(!Number.isInteger(i) || i < 0 || i > 6) return false;
    try {
      const s = {}, writes = {};
      for(const [name,k] of Object.entries(fields)){
        if(Object.prototype.hasOwnProperty.call(live,name)) writes[k] = s[name] = live[name];
        else s[name] = read(k);
      }
      if(!s.state?.scene || !s.eco) return false;
      if(i) writes[slot(i)] = {...s, at:Date.now(), day:s.state.day, clock:s.state.clock,
        scene:s.state.scene, coins:s.eco.coins, cards:Object.keys(s.eco.owned || {}).length};
      writes[meta] = {active:i};
      return batch(writes);
    } catch { return warn(); }
  }
  function valid(s){
    return typeof s?.state?.scene==='string' && !!s.state.scene &&
      Array.isArray(s.state.npc??[]) && !(s.state.npc||[]).some(n=>!n || typeof n.st!=='string') &&
      Array.isArray(s.dlg?.seen??[]) && Array.isArray(s.inv?.bag??[]) &&
      Array.isArray(s.drops??[]) && (!s.eco || typeof s.eco==='object');
  }
  function restore(i,s){
    if(!Number.isInteger(i) || i<0 || i>6 || (i && !valid(s))) return false;
    const writes = {neko_return_v1:null, [meta]:{active:i}};
    if(!i) writes.neko_dungeon_ui_v1 = null;
    for(const [name,k] of Object.entries(fields)){
      let v = s?.[name];
      if(name === 'dun' && typeof v === 'string'){
        try { v = JSON.parse(v); } catch { return warn(); }
      }
      writes[k] = v ?? null;
    }
    return batch(writes);
  }
  // 旧活动没有栏号，只迁到当时正在玩的那个档。
  function migrateActivities(){
    const i = active(), s = i && safe(slot(i));
    if(!s?.state || ('arena' in s && 'concert' in s)) return true;
    return batch({[slot(i)]:{arena:safe(fields.arena), concert:safe(fields.concert), ...s}});
  }
  function recent(){
    const st = safe(fields.state);
    if(!st?.scene) return null;
    const s = safe(slot(active()));
    if(s && Object.entries(fields).every(([name,k]) =>
      JSON.stringify(safe(k)) === JSON.stringify(s[name] ?? null))) return null;
    return st;
  }
  function remove(i){
    if(!Number.isInteger(i) || i<1 || i>6) return false;
    const writes = {[slot(i)]:null};
    if(i === active()) writes[meta] = {active:0};
    return batch(writes);
  }
  function checkpoint(){
    const i = active();
    if(!i || !safe(slot(i))?.state || !safe(fields.state)) return;
    return commit(i);
  }
  // 子页交易一起写入背包、经济和当前栏。独立打开、没有主城存档时只更新会话。
  function settle(live){
    const i=active();
    if(i && safe(slot(i))?.state && safe(fields.state)) return commit(i,live);
    const writes={};
    for(const [name,v] of Object.entries(live)){
      if(!Object.hasOwn(fields,name)) return false;
      writes[fields[name]]=v;
    }
    return batch(writes);
  }
  function watch(enabled=()=>true){
    const flush = () => { if(enabled()) checkpoint(); };
    addEventListener('pagehide',flush);
    document.addEventListener('visibilitychange',()=>{ if(document.hidden) flush(); });
  }
  return {safe,valid,active,commit,restore,remove,checkpoint,settle,watch,migrateActivities,recent,warn,
    get writable(){return !resumed;},
    day:()=>safe(fields.state)?.day || 1, protectedItem:id=>id==='wallet'||id==='harp'};
})();
