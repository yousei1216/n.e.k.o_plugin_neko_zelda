/* 小镇漫游手帖。收藏和足迹选项跟随角色；动画只在当前地图中存在。 */
window.NekoJournal = (() => {
  const pages = [
    ['bench','午后小憩','找一张户外长椅坐下','树影挪了半格，我也歇够啦。','#407d63','#dcf2db',
      'M6 23h28v5H6z M9 28v5m22-5v5M10 23V12h20v11M10 17h20M24 10Q25 2 35 4Q34 13 24 10Z'],
    ['pond','一圈涟漪','在星泉公园打一次水漂','数到第三跳，连湖里的鱼也探了头。','#356e9d','#d6eeff',
      'M20 5Q8 18 20 21Q32 18 20 5ZM12 20C-4 26 44 26 28 20M8 24C-13 34 53 34 32 24'],
    ['cat','三花的午觉','喂饱东郊住宅街的小三花','给它一口好吃的，换到一个呼噜。','#ad603e','#ffe7c8',
      'M7 19L8 7L16 13Q20 12 24 13L32 7L33 19Q37 32 20 33Q3 32 7 19ZM14 21v2m12-2v2m-9 3q3 4 6 0M4 22l5 2m27-2-5 2'],
    ['meal','热气腾腾','在 NEKO 小食堂点一份餐','碗底还留了一点暖暖的汤。','#b55272','#ffe1ea',
      'M5 19H35Q32 31 20 31Q8 31 5 19ZM14 33h12M14 14c4-4-4-5 0-9m7 9c4-4-4-5 0-9m7 9c4-4-4-5 0-9']
  ];
  const trails = [['off','关闭',0],['paw','奶油猫爪',2],['bloom','星屑花瓣',4]];
  const count = eco => pages.filter(([id])=>eco.stamps?.[id]).length;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // 横排四格透明贴图：猫爪、正面花瓣、卷起的花瓣、星光。
  const prints = new Image();
  prints.src = '../assets/char/trails_hd.webp';
  const cell = 40;
  function sprite(c,index,size){
    c.drawImage(prints,index*cell,0,cell,cell,-size/2,-size/2,size,size);
  }
  let lastX, lastY, side = 1, reaction = null;
  const steps = [];
  function clearTrail(){
    steps.length = 0; lastX = lastY = undefined; side = 1;
  }
  function reset(){ clearTrail(); reaction = null; }
  function stamp(eco,id,day){
    if(!eco.stamps) eco.stamps = {};
    if(eco.stamps[id]) return '';
    eco.stamps[id] = day;
    const gift = trails.find(t=>t[2]===count(eco));
    return '收集到「'+pages.find(p=>p[0]===id)[1]+'」' + (gift ? ' · 解锁足迹「'+gift[1]+'」' : '');
  }
  function select(eco,key){
    if(!trails.some(([k,,n])=>k===key && n<=count(eco))) return false;
    eco.trail = key; clearTrail();
    return true;
  }
  function html(eco){
    const n = count(eco);
    const cards = pages.map(([id,name,hint,line,ink,paper,path],i)=>{
      const day = Number(eco.stamps?.[id]) || 0;
      return `<article class="postmark ${day?'inked':''}" style="--ink:${ink};--paper:${paper};--tilt:${i%2?6:-7}deg">
        <svg viewBox="-3 -3 46 46" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="20" cy="20" r="21" stroke-dasharray="2 3"/><circle cx="20" cy="20" r="18.5" stroke-width=".85"/><path d="${path}"/></svg>
        <div><b>${name}</b><small>${day?'第 '+day+' 天':'未收集'}</small><p>${day?line:hint}</p></div></article>`;
    }).join('');
    return `<section class="journal"><header><b>小镇漫游手帖</b><span>${n} / 4 枚纪念章</span></header>
      <div class="postmarks">${cards}</div><footer><b>散步足迹</b>${trails.map(([id,name,need])=>{
        const lock = n < need;
        return `<button class="${lock?'':'fi'}" data-act="trail:${id}" ${lock?'disabled':''} aria-pressed="${(eco.trail||'off')===id}">${name}${lock?' · '+need+' 枚':''}</button>`;
      }).join('')}</footer></section>`;
  }
  function react(kind){ reaction = {kind,t:0}; }
  function tick(w,eco,dt,peace){
    if(reaction && (reaction.t+=dt)>1.35) reaction=null;
    for(let i=steps.length-1; i>=0; i--) if((steps[i].t+=dt)>.78) steps.splice(i,1);
    const p = w.p;
    if(!peace || !p.moving || w.rest || w.lift || reduced.matches || !eco.trail || eco.trail==='off') return;
    if(lastX !== undefined && Math.hypot(p.x-lastX,p.y-lastY)<(window.NK_MOBILE_LOW?27:17)) return;
    const a=lastX===undefined ? (({up:0,right:1,down:2,left:3})[p.dir]||0)*Math.PI/2
      : Math.atan2(p.x-lastX,lastY-p.y);
    lastX=p.x; lastY=p.y; side=-side;
    if(steps.length>=10) steps.shift();
    steps.push({x:p.x,y:p.y,t:0,side,a});
  }
  function ground(c,dx,dy,eco){
    if(!steps.length || reduced.matches || !prints.complete || !prints.naturalWidth) return;
    c.save();
    c.imageSmoothingEnabled=true;
    for(const s of steps){
      const k=s.t/.78;
      c.save(); c.translate(Math.round(s.x+dx),Math.round(s.y+dy)); c.scale(1,.78);
      c.rotate(s.a); c.translate(s.side*3,0);
      const fade=1-k*k;
      if(eco.trail==='paw'){
        c.globalAlpha=.84*fade;
        c.rotate(s.side*.13);
        sprite(c,0,12);
      }else{
        // 花瓣随步伐向外舒展，星光先亮后收。
        c.globalAlpha=.94*fade;
        c.rotate(s.side*(.6+1.65*k));
        for(let j=0;j<3;j++){
          c.save();
          c.rotate(j*2.09);
          c.translate(0,-3.2-(4+j)*k);
          c.rotate(s.side*k*(1+j)-j*.4);
          sprite(c,j===1?2:1,(6.5-j)*(1-.25*k));
          c.restore();
        }
        c.rotate(-s.a-s.side*(.6+k));
        sprite(c,3,(6+3*Math.sin(Math.min(1,k*2)*Math.PI))*fade);
      }
      c.restore();
    }
    c.restore();
  }
  function draw(c,w,dx,dy){
    if(reduced.matches) return;
    const x=Math.round(w.p.x+dx), y=Math.round(w.p.y+dy-40);
    if(!reaction && !w.rest) return;
    c.save(); c.translate(x,y);
    // 小口热气、亮晶晶的爱心、睡着后慢慢飘走的 Z。
    if(reaction){
      const {kind,t}=reaction, k=t/1.35;
      c.globalAlpha=Math.min(1,k*10,(1-k)*3);
      if(kind==='meal'){
        c.lineWidth=1.4; c.strokeStyle='#fff8df';
        for(let i=-1;i<=1;i++){
          const u=i*5, v=-k*14+2*Math.cos(i*2+t*6);
          c.beginPath(); c.moveTo(u,v); c.bezierCurveTo(u-6,v-5,u+5,v-6,u,v-12); c.stroke();
        }
      }else{
        c.translate(9+Math.sin(k*6)*2,-k*16);
        c.scale(.85+Math.sin(Math.min(1,k*3)*Math.PI)*.28,.85);
        for(const [j,color] of [[1,'#a04769'],[0,'#ff879d']]){
          c.fillStyle=color; c.fillRect(-5,-3+j,10,4); c.fillRect(-4,-5+j,3,2);
          c.fillRect(1,-5+j,3,2); c.fillRect(-3,1+j,6,2); c.fillRect(-1,3+j,2,2);
        }
        c.fillStyle='#fff9eb'; c.fillRect(-3,-3,2,2); c.fillRect(8,-6,1,5); c.fillRect(6,-4,5,1);
      }
    }else if(w.rest?.kind==='sleep' && !w.intro){
      c.font='bold 9px monospace'; c.fillStyle='#fff4dc'; c.strokeStyle='#64486e'; c.lineWidth=2;
      for(let j=0;j<2;j++){
        const t=(w.t*.6+j*.5)%1, u=10+9*t, v=-t*16;
        c.globalAlpha=Math.sin(t*Math.PI); c.strokeText('z',u,v); c.fillText('z',u,v);
      }
    }
    c.restore();
  }
  return {stamp,count,select,html,react,tick,ground,draw,reset};
})();
