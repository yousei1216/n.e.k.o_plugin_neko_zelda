/* ================= 第60轮：战斗素材测试系统 =================
 * 大师剑拔剑 / 普攻 / 蓄力回旋斩 / 史莱姆小怪。
 * 全局 classic script：引擎主 IIFE 调用 C60.init({...}) 注入闭包引用
 * （ctx/W/ECO/SCENES…），随后 C60.install() 装配测试房场景。
 *
 * 设计（妖精指定 + claude 大小姐两份效果清单 + 时之笛重置版参考图）：
 *  - 普攻：悠怡攻击表 5 帧（预备 → 挥砍 → 收招），命中停顿 3 帧、
 *    半月刀光弧（lighter）、命中十字星芒、少量火花线（±40° 扇形）。
 *  - 蓄力回旋斩：按住 J ≥0.45s（脚下椭圆光环渐亮加速 + 光点内吸，
 *    蓄满「叮」）；松开 8 帧转一圈（0.4s），刀圈=最近 12 个剑尖角度的
 *    环形拖尾（新亮宽旧淡窄，内白外青，y×0.55 压扁，前后半身分层），
 *    切线甩青/粉双色碎光线；收尾冲击环 + 镜头轻拉回弹；
 *    扫到的敌人停顿 6 帧 + 闪白 + 外推击退。伤害 20。
 *  - 史莱姆：待机弹跳 / 扑击，HP30，90px 追击，24px 蓄力扑击
 *    （伤害 6，20% 重击 12），受击闪白→红淡出 + 击退扬尘；
 *    死亡压扁溶解 + 掉金币。悠怡默认攻击 10，受击无敌 0.8s，
 *    HP 归零回测试房门口（不真死）。
 *  - 大师剑：swordtest 房石座，按 J 播 24 帧拔剑动画（1.15s），
 *    剑离座瞬间光柱 + 星芒；完成后 ECO.sword=true，原地留空座。
 */
'use strict';
const C60 = (() => {

/* ---- 引擎引用（init 注入） ---- */
let E = null;
function init(refs){ E = refs; }

/* ---- 素材 ---- */
const IMG = {};
let ready = 0, need = 0;
function loadImg(key, src){
  need++;
  const im = new Image();
  im.onload = () => { im.ok = true; ready++; };
  im.onerror = () => { ready++; };
  im.src = src;
  IMG[key] = im;
}
loadImg('atk',  '../assets/char/yuyi_atk_hd.webp');     // 144×144 格 5列4行(下右上左)
loadImg('saber', '../assets/char/yuyi_saber_hd.webp');  // 同规格：青色剑刃抠出的白青辉光层
loadImg('spin', '../assets/char/yuyi_spin_hd.webp');    // 144×144 格 8列4行
loadImg('pull', '../assets/char/yuyi_pull_hd.webp');    // 160×176 格 6列4行=24帧
loadImg('sword', '../assets/char/master_sword_hd.webp'); // 112×309 (2x) 整剑（备用）
loadImg('blade', '../assets/char/sword_blade_hd.webp');  // 89×258 (2x) 剑体不含座
loadImg('ped',   '../assets/char/pedestal_hd.webp');     // 112×59 (2x)
loadImg('slime', '../assets/char/slime_hd.webp');        // 64×64 格 5列4行
loadImg('slimeAtk', '../assets/char/slime_atk_hd.webp');
/* 第63轮：蘑菇 / 晶石 / 钱币 / 草丛 */
loadImg('mush', '../assets/char/mush_move_hd.webp');     // 96×96 格 5列4行
loadImg('mushAtk', '../assets/char/mush_atk_hd.webp');   // 96×96 格 6列4行（头槌）
/* 第125轮：大蘑菇（幻想区域）——224×224 格 5列4行，体型比玩家大一圈 */
loadImg('bigmush', '../assets/char/bigmush_move_hd.webp');
loadImg('bigmushAtk', '../assets/char/bigmush_atk_hd.webp');
loadImg('crab', '../assets/char/crab_move_hd.webp');     // 112×96 格 5列4行
loadImg('crabAtk', '../assets/char/crab_atk_hd.webp');   // 112×96 格 6列4行（伸钳）
loadImg('crabDef', '../assets/char/crab_def_hd.webp');   // 112×96 格 6列4行（缩壳）
loadImg('coin', '../assets/char/coin_hd.webp');          // 32×32 格 8列4行(铜银金宝石)
loadImg('heart', '../assets/char/heart_hd.webp');        // 48×48 格 4×4=16帧旋转回血爱心（第108轮重裁，同生命宝石规格）
loadImg('bush', '../assets/char/bush_hd.webp');          // 64×64 格 4列1行
loadImg('bushCut', '../assets/char/bush_cut_hd.webp');   // 80×80 格 5列4行（散开）
/* 第64轮：蝙蝠/松果/青蛙/梨 + 泡泡/叶刃 + 宝石/道具 + 举盾/破防 + 弹幕 */
loadImg('bat', '../assets/char/bat_move_hd.webp');       // 96×96 格 5列4行
loadImg('batAtk', '../assets/char/bat_atk_hd.webp');     // 112×96 格 6列4行（冲刺）
loadImg('cone', '../assets/char/cone_move_hd.webp');     // 96×96 格 5列4行
loadImg('coneAtk', '../assets/char/cone_atk_hd.webp');   // 96×96 格 6列4行（冲锋）
loadImg('frog', '../assets/char/frog_move_hd.webp');     // 96×96 格 5列4行
loadImg('frogAtk', '../assets/char/frog_atk_hd.webp');   // 96×96 格 6列4行（吐泡泡）
loadImg('pear', '../assets/char/pear_move_hd.webp');     // 96×96 格 5列4行
loadImg('pearAtk', '../assets/char/pear_atk_hd.webp');   // 112×96 格 6列4行（甩叶）
loadImg('bubble', '../assets/char/bubble_hd.webp');      // 48×48 格 6列3行(生长/漂浮/破裂)
loadImg('leaf', '../assets/char/leaf_hd.webp');          // 48×48 格 8列1行（螺旋桨）
loadImg('gemHp', '../assets/char/gem_hp_hd.webp');       // 48×48 格 4×4=16帧旋转
loadImg('gemSp', '../assets/char/gem_sp_hd.webp');
loadImg('gemFd', '../assets/char/gem_fd_hd.webp');
loadImg('gemBag', '../assets/char/gem_bag_hd.webp');
loadImg('shieldItem', '../assets/char/shield_item_hd.webp'); // 44×29 单图标
loadImg('chipItem', '../assets/char/chip_item_hd.webp');     // 40×45 单图标
loadImg('guard', '../assets/char/yuyi_guard_hd.webp');       // 144×144 格 6列4行（举盾）
loadImg('guardUD', '../assets/char/yuyi_guard_ud_hd.webp');  // 144×144 格 6列2行(下/上)
loadImg('guardLR', '../assets/char/yuyi_guard_lr_hd.webp');  // 144×144 格 6列2行(左/右)
loadImg('breakUD', '../assets/char/yuyi_break_ud_hd.webp');  // 破防 6列2行(下/上)
loadImg('breakLR', '../assets/char/yuyi_break_lr_hd.webp');  // 破防 6列2行(左/右)
loadImg('bullet', '../assets/char/bullet_hd.webp');          // 40×40 格 6列4行(下右上左)
/* 受击闪白用：离屏白化/红化副本（source-in 取源 alpha） */
function tinted(im, col){
  const c = document.createElement('canvas');
  c.width = im.width; c.height = im.height;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = col;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
const tintCache = {};   // 第63轮：各小怪表懒生成白/红化副本
function tintOf(key, im, col){
  const k = key + col;
  if(!tintCache[k]) tintCache[k] = tinted(im, col);
  return tintCache[k];
}

/* ---- 音效 ---- */
const SFX = {};
for(const n of ['hit','hurt','hack','pickup','chest','push']){
  const a = new Audio('../assets/sfx/' + n + '.wav');
  a.preload = 'auto'; SFX[n] = a;
}
/* 第107轮：妖精给的成品音效（assets/sfx/*.mp3）——名字→文件映射集中在这里，
 * 挂错位置只改这份表/调用点。合成音（clang/ding 等）保留原样。 */
const SFX107 = {
  pick_coin:'pick_coin', pick_heal:'pick_heal', pick_item:'pick_item', get_gem:'get_gem',
  enemy_die:'enemy_die', enemy_boom:'enemy_boom', enemy_shoot:'enemy_shoot',
  slime_jump:'slime_jump', guard:'guard', hit_null:'hit_null', charge:'charge',
  shoot:'shoot', shoot2:'shoot2', leaf_blade:'leaf_blade', door_open:'door_open',
  coin_insert:'coin_insert', spend:'spend', key_press:'key_press', select:'select',
  item_menu:'item_menu', pause:'pause', save_load:'save_load', sophia_call:'sophia_call',
  boss_die:'boss_die', boss_jump:'boss_jump', laser_switch:'laser_switch', orb_switch:'orb_switch'
};
for(const n in SFX107){
  const a = new Audio('../assets/sfx/' + SFX107[n] + '.mp3');
  a.preload = 'auto'; SFX[n] = a;
}
function sfx(n, vol){
  const v = (E.SETTINGS.sfx == null ? 80 : E.SETTINGS.sfx) / 100;
  if(v <= 0) return;
  const a = SFX[n]; if(!a) return;
  try{ const c = a.cloneNode(); c.volume = Math.min(1, (vol == null ? .5 : vol) * v); c.play().catch(()=>{}); }catch(e){}
}
/* ================= 第110轮（A1938）：光剑音效 =================
 * 悠怡手上是大师剑 → 挥剑/命中/弹刀全换合成光剑音（assets/neko_saber.js）。
 * saber(名, 选项) 是薄包装：模块没加载（例如被别的页面单独引用本文件）就安静返回，
 * 绝不抛错、也不退回旧音（旧音挂点在同处一起注释掉了，避免两套同响）。
 * 音量/静音走 NekoSFX（读本体 neko_settings_v1.sfx），与 wav/ogg 同一根滑条。 */
function saber(n, o){
  if(typeof NekoSFX === 'undefined' || !NekoSFX || !NekoSFX.play) return false;
  try{ return NekoSFX.play(n, o); }catch(e){ return false; }
}
/* 伤害 → 力度：一刀 10 点算基准，重击（16）自然更响更亮 */
function saberStr(dmg, ref){ return NekoSFX && NekoSFX.strengthOf ? NekoSFX.strengthOf(dmg, ref || 10) : 1; }
let AC = null;
function ding(){
  const v = (E.SETTINGS.sfx == null ? 80 : E.SETTINGS.sfx) / 100;
  if(v <= 0) return;
  try{
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.value = 1568;
    g.gain.setValueAtTime(0.0001, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.22 * v, AC.currentTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.35);
    o.connect(g); g.connect(AC.destination);
    o.start(); o.stop(AC.currentTime + 0.4);
  }catch(e){}
}

/* ---- 常量 ---- */
const ATK = { cw:72, ch:72, foot:60, frames:5, dur:0.30, hitAt:0.13, dmg:10, range:34, arc:1.15 };
/* 第61轮：A1687 样板三段连击（伤害沿用妖精定的基准 10 → 10/11/16）。
 * from/to = 相对朝向的挥剑起止角（弧度）；wind/swing/rec = 三段时长；
 * lunge = 挥砍前冲速度（逻辑px/s，随挥砍进度衰减）。 */
const STEPS61 = [
  { from:-1.31, to: 1.31, wind:0.05, swing:0.10, rec:0.15, dmg:10, stop:0.05, shk:2.5, reach:1.00, lunge:38 },
  { from:-1.40, to: 1.40, wind:0.04, swing:0.10, rec:0.15, dmg:11, stop:0.055, shk:3.0, reach:1.00, lunge:38 },
  { from:-2.36, to: 2.36, wind:0.09, swing:0.13, rec:0.26, dmg:16, stop:0.10, shk:5.5, reach:1.15, lunge:88, heavy:true }
];
const SPIN = { cw:88, ch:88, foot:74, frames:8, dur:0.42, dmg:20, range:42,
               chargeMin:0.45, full:0.9,
               /* 第104轮：二段蓄力——蓄满（0.9s）后继续按到 1.8s 入二段：
                * 范围 42→62、转 2 圈（范围内每怪吃 2 刀）、耗体力 40。
                * 一段口径（dur/dmg/range/chargeMin/full）一字未动，往轮取证不回归。 */
               full2:1.8, dur2:0.78, range2:62 };
/* 第63轮：整体再缩小（scale 0.45）——人物 ≈45 逻辑高（常服48），
 * 动画内石座宽 ≈20，与场景石座/剑体新比例统一 */
const PULL = { cw:80, ch:75, foot:72, frames:24, dur:4.0 };   // 24帧 × 6fps = 4s（第64轮重裁 160×150 格）
/* A1687 配色：青 CA / 粉 CB / 紫碎片 SHARD */
const CA = [127,232,255], CB = [255,159,208], SHARD = [196,139,255];
/* 第63轮：史莱姆改远距扑击——3-4 个悠怡身位（≈100-130px），
 * 飞行 0.26s 抛物线，落地硬直 0.7s（可反打窗口） */
const SL = { cw:32, ch:32, foot:28, frames:5, hp:30, dmg:6, heavy:12,
             chase:130, lunge:130, lungeMin:50, windup:0.4, fly:0.26, land:0.7, speed:34 };
/* 蘑菇：近战位（顶替史莱姆旧角色），贴脸头槌 */
const MU = { cw:48, ch:48, foot:42, frames:5, atkFrames:6, hp:26, dmg:7, heavy:11,
             chase:120, bite:28, windup:0.32, atkDur:0.5, hitAt:0.18, speed:44 };
/* 第125轮：大蘑菇——幻想区域的重量级小怪（妖精钦定）：
 * 体型比玩家稍大（112×112 逻辑，玩家 48×64）、走的极慢（speed 14），
 * 但蓄力后朝玩家冲锋一段距离的「拳头」，一下 60 伤害（玩家满血 100）。
 * 蓄力 0.95s 有明显后仰 → 冲锋 0.45s / 260 速 ≈ 117px → 硬直 1.3s（可反打窗口）。 */
/* 第125轮：大蘑菇——体型比玩家「稍大」（玩家 48×64 格），
 * 第126轮修正：cw/ch 必须等于贴图格子的逻辑尺寸（224 格 / RS 2 = 112），
 * 之前为了缩小体积把 cw 改成 96，导致取源格子错位（每帧横移 32px），
 * 表现为贴图疯狂闪烁。缩体积改用独立的 ds（绘制缩放），源格保持 112。 */
/* 第127轮：大蘑菇贴图行序是「下 / 左 / 右 / 上」（行走表与攻击表一致，
 * 已逐行看过：row0 正面双眼、row1 侧脸朝左、row2 侧脸朝右、row3 背影），
 * 和引擎通用的 DIR_ROW（下/右/上/左）不同，所以单独给一份 rows。 */
/* 第129轮：攻击表重排成 280 宽格（每侧留 28px，跨帧溢出的"半个拳头"已裁掉），
 * 格宽单独用 acw，绘制仍按 ds 缩到和走路表一样大。 */
const BIG = { cw:112, acw:140, ch:112, foot:99, moveFeet:[96, 98, 98.5, 98], ds:96/112, frames:5, atkFrames:5,
              rows:{ down:0, left:1, right:2, up:3 },
              hp:120, dmg:60, chase:210, windup:0.95, rushDur:0.45, rushSpeed:260,
              hitR:46, restDur:1.3, speed:14, gap:70 };
/* 晶石：伸钳中距攻击；玩家挥剑靠近→缩壳无敌；远离 0.8s 后出壳 */
const CR = { cw:56, ch:48, foot:42, frames:5, atkFrames:6, hp:40, dmg:8,
             chase:100, reach:40, windup:0.42, atkDur:0.6, hitAt:0.26, speed:22,
             hideT:0.28, emergeT:0.32, farDist:80, farTime:0.8, react:0.2 };
/* 第64轮：蝙蝠（飞行·诡异轨迹·冲刺）/松果（冲锋自爆）/青蛙（吐泡泡）/梨（叶刃） */
/* 第104轮：蝙蝠基础仇恨高于其他怪——很远就发现玩家飞扑（chase 150→240，
 * 冲刺距离 150→190，冲刺后盘旋冷却缩短） */
const BAT = { cw:48, ch:48, foot:39, atkCw:56, frames:5, atkFrames:6, hp:18, dmg:6,
              chase:240, dash:190, dashMin:55, windup:0.35, fly:0.32, rest:1.0, speed:52 };
const CONE = { cw:48, ch:48, foot:42, frames:5, atkFrames:6, hp:22,
               chase:140, trigger:110, speed:36, rush:105,
               fuseMin:2.0, fuseMax:3.0, boomDmg:18, boomR:55 };
/* 第104轮：湖蛙威胁升级——仇恨圈 160→260、吐泡射程 150→240、
 * 攻击冷却 2.4→1.1s（路过土路也会被湖面泡泡覆盖） */
const FROG = { cw:48, ch:48, foot:42, frames:5, atkFrames:6, hp:30,
               chase:260, keep:64, spitRange:240, windup:0.4, atkDur:0.62, spitAt:0.3, cd:1.1, speed:26 };
const PEAR = { cw:48, ch:48, foot:42, atkCw:56, frames:5, atkFrames:6, hp:24,
               chase:150, keep:70, throwRange:140, windup:0.42, atkDur:0.6, throwAt:0.3, cd:2.6, speed:34 };
/* 第104轮：泡泡寿命 9→14s（射程拉长后慢飘泡泡也能从湖心飘到岸边）；
 * 弹速 26 不变（慢飘逼走位的核心手感，r64 口径） */
const BUB = { dmg:4, speed:26, life:14, cw:24, ch:24, grow:0.5, popDur:0.4 };
const LEAF = { dmg:7, speed:150, life:2.2, cw:24, ch:24 };
/* 第64轮：体力消耗（妖精设定）——普攻5/回旋20；
 * 第109轮：格挡不再固定 10/20，改按来招实际伤害换算（BLOCK，黑魂中盾手感）；
 * block 保留为「举盾起手体力门槛」；破防硬直 1.0→1.5s，体力回到 50 前不能再开盾 */
const STAM = { atk:5, spin:20, spin2:40, block:10, blockHeavy:20, breakStun:1.5, reGuard:50 };
/* 第116轮：格挡体力换算简化成「伤害 × 2」（下限5）——妖精钦定：
 * 敌人打 10 伤，举盾就掉 20 体力。原来的「基础 + 伤害×1.6 / 3.2」公式
 * 让重击一下吃掉半管到一管体力（40 伤=140 必破防），怪一多就永远在破防；
 * 现在轻重击同口径，只按伤害算：10伤→20 / 20伤→40 / 40伤→80。
 * 完美格挡（0.2s 窗口）仍不耗体力；挡下后体力回复短暂受抑（见宿主 rec）。 */
const BLOCK = { mul:2, min:5 };
function blockCost(dmg, heavy){
  /* heavy 参数保留（调用点还传着），数值上不再区分轻重击 */
  return Math.max(BLOCK.min, Math.round(dmg * BLOCK.mul));
}
/* 第109轮：怪物碰撞伤害——贴身站桩不再免费（伤害约为普攻一半，共享受击无敌 0.8s）。
 * 松果是炸弹（0：贴上去会催它进引信，威胁在自爆）；晶石缩壳是石头（0）；
 * 夜蝠悬空只在俯冲时咬人（地面贴身 0）。远程怪蛙/梨贴身也有碰撞。 */
/* 第125轮：大蘑菇贴身不烫手（威胁全在那记拳头，给玩家绕后的空间） */
const TOUCH = { slime:3, mush:4, bigmush:0, crab:4, bat:2, cone:0, frog:3, pear:3, r:16, flyR:13 };
const GUARD = { cw:72, ch:72, foot:60, frames:6, raise:0.24 };   // 举盾快播 25fps
const BREAK = { dur:0.6 };                                       // 破防动画 6帧×10fps
/* 第64轮：C酱弹幕（超载芯片解锁）——L 直线弹，伤害5，CD0.5s */
const SHOT = { dmg:5, cd:0.5, speed:260, life:1.1, cw:20, ch:20 };
/* ================= 第100轮：C酱弹幕熟练度 =================
 * 「在地牢里用得越多，出门以后越顺手」——命中机械敌人累计次数换等级，
 * 每级把冷却缩短一档（本体 0.50→0.38，地牢 0.32→0.24 由本页按同一等级换算）。
 * 只缩冷却，不动伤害/弹速/弹数，手感与往轮数值口径都不变。
 * 0 级 = 原值 0.5s（老档/往轮取证的默认口径一字不动）。
 * 累计数存在 ECO.shotXp（随本体存档与栏位走），等级由 shotLv() 现算。 */
const SHOT_LV = { need:[0,30,90,180,300], step:0.03, max:4 };
function shotXp(){ return Math.max(0, (E.ECO && E.ECO.shotXp) | 0); }
function shotLv(){
  const x = shotXp(); let lv = 0;
  for(let i=0;i<SHOT_LV.need.length;i++) if(x >= SHOT_LV.need[i]) lv = i;
  return Math.min(SHOT_LV.max, lv);
}
/* 当前实际冷却：等级越高越短（0 级仍是 SHOT.cd） */
function shotCdNow(){ return Math.max(0.1, SHOT.cd - SHOT_LV.step * shotLv()); }
/* 命中机械敌人一次 +1；跨级时给一条提示（E.addShotXp 由宿主注入，缺省自己写 ECO） */
function shotGain(n){
  if(!E.ECO) return 0;
  const before = shotLv();
  E.ECO.shotXp = shotXp() + (n||1);
  const after = shotLv();
  try{ E.ecoWrite && E.ecoWrite(E.ECO); }catch(e){}
  if(after > before && E.shotLvUp) E.shotLvUp(after, shotCdNow());
  return after;
}
/* 第64轮：Q锁定——范围内最近敌人，Tab切换；太远无法锁定/自动脱锁 */
const LOCK = { range:170, breakRange:210 };
/* 第65轮（A1704 样板）：伤害数字 / 完美格挡
 * MERGE：同一目标 0.45s 内连续命中合并成一个总数（×N HIT）
 * PERFECT：举盾完成（hold）后 0.2s 内挨打 = 完美格挡——金色火花+停顿慢放+怪物弹开，不耗体力
 * 数字用高分离屏层渲染（屏幕分辨率描边渐变），不再被 480 逻辑画布放大糊掉 */
const NUMS = { merge:0.45, perfect:0.2,
  font:'"NekoRound","Baloo 2","Arial Rounded MT Bold","Microsoft YaHei",sans-serif',
  size:{ normal:10, crit:13, heal:9.5, hurt:10.5, block:8.5, perfect:10.5, miss:7, note:7.5, coin:9 },
  col:{ normal:['#ffffff','#ffe0bc'], crit:['#fff6a8','#ff8a3d'], heal:['#eaffd6','#55cc66'],
        hurt:['#ffd6d6','#ff4d5e'], block:['#ffffff','#8fd8ff'], perfect:['#fffbd0','#ffc23d'],
        miss:['#f4f4f4','#b9b0b6'], coin:['#fff6d8','#ffd76a'] } };
const MOB_NAME = { slime:'果冻史莱姆', mush:'蘑菇仔', bigmush:'大蘑菇', crab:'晶石蟹', bat:'夜蝠',
                   cone:'松果炸弹', frog:'泡泡蛙', pear:'飞梨' };
function mobName(s){ return (s && s.name) || MOB_NAME[s.type] || '小怪'; }
/* 第64轮：宝石永久道具（不占背包）与大师剑房测试道具 */
const GEMS = [
  { id:'hp',  name:'生命宝石', img:'gemHp',  col:[255,120,170], desc:'生命上限 +5' },
  { id:'sp',  name:'体力宝石', img:'gemSp',  col:[110,240,170], desc:'体力上限 +5' },
  { id:'fd',  name:'饱食宝石', img:'gemFd',  col:[255,190,90],  desc:'饱食上限 +5' },
  { id:'bag', name:'背包宝石', img:'gemBag', col:[170,150,255], desc:'背包 +1 格' }
];
const ITEMS64 = [
  { id:'chip',   name:'超载芯片', img:'chipItem',   w:20, h:22.5, col:[255,120,120],
    desc:'解锁 C酱弹幕：L 发射直线弹幕（伤害5 · CD0.5s）' },
  { id:'shield', name:'护盾手镯', img:'shieldItem', w:22, h:14.5, col:[140,220,255],
    desc:'按住 K 举盾防御' }
];
/* 钱币：铜1/银5/金20/宝石100，越贵越稀有
 * 第68轮经济削弱：面额 3/20/50/100 → 1/5/20/100，大额概率同步收敛，
 * 单枚期望 ~8.8 → ~3.8；击杀掉币率 0.85 → 0.6，双币率 0.3 → 0.2。 */
const COIN = { vals:[1,5,20,100], probs:[0.70,0.22,0.07,0.01],
               cw:16, ch:16, foot:14,
               cols:['#e8a06a','#dfe6ee','#ffd76a','#9ad4ff'] };
/* 第107轮：回血爱心——HP<50% 时割草/杀敌概率掉落，吃了 +20（不超上限）；
 * HP 回到 ≥50% 后不再掉。旋转 16 帧（用法同生命宝石，不是金币的 8 帧），
 * 弹出/落地/吸取/超时管线同钱币。
 * 第108轮修复「屏上 4 颗心」：src 是「逻辑格」，drawImage 源窗还要 ×RS，
 * 第107轮表建成 64px(2x) 格却写 src:64 → 源窗 128px 框进 2×2 四帧成重影。
 * 现在表与生命宝石同规格：格 96px(2x)=逻辑 48，格内最大边 36、底边 foot=42。
 * 绘制 cw=ch=24、foot=24−3×1=21，与 drawPickups 的宝石完全一致。 */
const HEART = { cw:24, ch:24, foot:21, src:48, frames:16,
                heal:20, gate:0.5, killP:0.28, bushP:0.22, life:10 };
/* 第83轮：草丛整体放大一档（妖精反馈野外草太小看不清）。
 * 32→44 逻辑px（草本体 20→27.5），散开帧 40→55 同步放大。
 * foot/cutFoot = 格高 − 素材底边留白×缩放：44−8×(44/64)=38.5、55−10×(55/80)=48.125，
 * 这样草叶底边正好落在 b.y（地面点）上，阴影椭圆画在 b.y+1 紧贴脚下。
 * 第85轮修复：cw/ch 是「屏上显示尺寸」，不是素材格尺寸！
 * 第83轮把 32→44 时 drawBush 源矩形跟着用了 44×RS=88，而素材格是 64×RS=128
 * → 源窗错位吃到邻格，出现半截草+孤立叶片。素材格常量单列 srcCw/srcCh，
 * drawImage 源矩形只用它们；显示尺寸随便调，不会再切错格。 */
/* 第86轮：砍碎散开动画同步放大 55→88（素材格的 1.1× 显示）。
 * 第83轮只把草本体 32→44（1.375×），散开 40→55 也是 1.375×，但散开表
 * 帧0内容本来就比整草小一圈（27px vs 40px），同倍率放大后屏上仍矮一截
 * （18.6 vs 27.5）→「砍碎时还是小草」。88/80=1.1× 后帧0内容宽/高
 * 逐类型 ≥ 整草屏上尺寸×0.92（挥碎瞬间与整草几乎等大），底边留白
 * 10px×1.1=11 → cutFoot=88−11=77，草屑底边仍落在 b.y。 */
const BUSH = { cw:44, ch:44, foot:38.5, cutCw:88, cutCh:88, cutFoot:77,
               srcCw:32, srcCh:32, cutSrcCw:40, cutSrcCh:40,   // 素材格（逻辑px，源窗×RS=64/80 实际像素；勿随显示尺寸改）
               cutDur:0.4, respawn:18, dropP:0.45,   // 第68轮：草丛掉币 60%→45%
               beanP:0.015 };                        // 第74轮：咖啡豆极低概率 1.5%
const DIRV = { down:[0,1], right:[1,0], up:[0,-1], left:[-1,0] };
const DIRANG = { down:Math.PI/2, right:0, up:-Math.PI/2, left:Math.PI };

/* ---- 状态 ---- */
const ST = {
  sword: false, atk: null, charge: null, spin: null, pull: null,
  hurtT: 0, hitstop: 0,
  shake: { t:0, dur:0, dx:0, dy:0 },
  zoom: 0, flashA: 0,
  comboT: 0,                     // 连击窗口：收招后 0.55s 内再按 J 接下一段
  slimes: [], parts: [], arcs: [], rings: [], beams: [], floats: [],
  coins: [], bushes: [],         // 第63轮：钱币掉落 / 可砍草丛
  hearts: [],                    // 第107轮：回血爱心掉落
  swordGlow: 0, respawn: 0,
  /* 第64轮 */
  guard: null, breakStun: 0, guardCd: false,
  blockRecT: 0,                  // 第109轮：挡下攻击后的体力回复抑制计时（宿主 rec 读它）
  /* 第65轮（A1704） */
  slow: 0, flashC: null, lockPop: 0,
  projs: [],                     // 敌方飞行物（泡泡/叶刃）
  shots: [],                     // C酱弹幕
  shotCd: 0, shotAnim: 0,
  lock: null,                    // 锁定的小怪对象
  gems: [], roomItems: [],       // 地面旋转宝石 / 大师剑房道具
  stamWarn: 0,
  /* 第82轮：生活区动武提示节流 / 战斗UI保持计时（秒，归零回落生活UI） */
  peaceWarn: 0, battleUiT: 0,
  /* 第103轮：map8 混编补波计时器；弹幕教学一次性提示节流（秒） */
  reinforce103: null, shotTeach103: 0
};
/* 第103轮：弹幕教学——湖蛙/缩壳晶石剑打不动时，C酱提醒用 Q+L。
 * 有芯片才提醒（没芯片该去地牢）；每次进图最多提醒一次，8s 冷却。 */
function shotTeach103(s){
  if(!hasChip() || ST.shotTeach103 > 0) return;
  ST.shotTeach103 = 8;
  if(s && s.lake) lockToast('剑够不到水面…', 'lock', 2.0);
  else lockToast('硬壳弹开了剑刃！', 'lock', 2.0);
}

/* ---- 小工具 ---- */
function angDiff(a, b){
  let d = a - b;
  while(d > Math.PI) d -= Math.PI*2;
  while(d < -Math.PI) d += Math.PI*2;
  return d;
}
function shake(dur, dx, dy){ ST.shake = { t:dur, dur, dx, dy }; }
/* ---- 第65轮（A1704）：分类型伤害数字 ----
 * kind: normal/crit/heal/hurt/block/perfect/miss；
 * 文字提示（体力不足…）继续走 addFloat(txt,col)，内部转 miss 风格小字。
 * target 传小怪对象时启用连击合并：0.45s 内同目标命中累加成一个总数。 */
function popNum(x, y, val, kind, target){
  kind = kind || 'normal';
  if(typeof val === 'number') val = Math.round(val);
  const merge = target && (kind === 'normal' || kind === 'crit');
  if(merge && target.lastPop && ST.floats.indexOf(target.lastPop) >= 0 &&
     target.lastPop.t - target.lastPop.lastHit < NUMS.merge){
    const lp = target.lastPop;
    lp.val = Math.round(lp.val + val); lp.hits++;
    if(kind === 'crit') lp.kind = 'crit';
    lp.bump = 1; lp.t = Math.min(lp.t, 0.25); lp.lastHit = lp.t;
    lp.dur = lp.kind === 'crit' ? 1.1 : 0.9;
    return lp;
  }
  /* 同位置已有新数字 → 叠高一点，不糊在一起 */
  let near = 0;
  for(const q of ST.floats)
    if(q.t < 0.5 && Math.abs(q.x0-x) < 26 && Math.abs(q.y0-y) < 26) near++;
  const p = { x:x + (Math.random()*8-4), x0:x, y:y - near*11, y0:y,
    val, kind, t:0, lastHit:0, hits:1, bump:0,
    dur: kind==='crit' ? 1.1 : kind==='perfect' ? 1.2 : kind==='miss' ? 0.7 : 0.9,
    dir: Math.random()<0.5 ? -1 : 1 };
  ST.floats.push(p);
  if(merge) target.lastPop = p;
  return p;
}
function addFloat(x, y, txt, col){
  /* 兼容旧接口：文字提示走 note 风格（沿用传入色） */
  ST.floats.push({ x, y, x0:x, y0:y, txt, kind:'note', col: col || '#fff',
    t:0, lastHit:0, hits:1, bump:0, dur:0.8, dir:Math.random()<0.5?-1:1 });
}
/* 金属「铛」声（A1704 clang）：三泛音三角波 + 短噪声，完美格挡加琶音 */
function clangSfx(perfect){
  const v = (E.SETTINGS.sfx == null ? 80 : E.SETTINGS.sfx) / 100;
  if(v <= 0) return;
  try{
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if(AC.state === 'suspended') AC.resume();
    const t0 = AC.currentTime;
    const tone = (f, d, type, vol, delay)=>{
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.value = f;
      const t = t0 + (delay||0);
      g.gain.setValueAtTime(vol*v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t+d);
      o.connect(g); g.connect(AC.destination);
      o.start(t); o.stop(t+d+0.02);
    };
    tone(1250, .35, 'triangle', .10);
    tone(1870, .26, 'sine', .06);
    tone(3150, .13, 'sine', .035);
    if(perfect) [1047,1319,1568,2093].forEach((f,i)=> tone(f, .5, 'triangle', .06, i*0.035));
  }catch(e){}
}
function pushPart(p){
  const cap = window.NK_MOBILE_LOW ? 18 : window.NK_MOBILE_PERF ? 36 : 220;
  if(ST.parts.length >= cap) ST.parts.shift();
  ST.parts.push(p);
}
function sparks(x, y, ang, n, spread, cols, spd){
  const m = window.NK_MOBILE_LOW ? Math.max(2, Math.ceil(n * 0.45)) : window.NK_MOBILE_PERF ? Math.max(2, Math.ceil(n * 0.65)) : n;
  for(let i=0;i<m;i++){
    const a = ang + (Math.random()*2-1) * spread;
    const v = spd * (0.55 + Math.random()*0.7);
    pushPart({ k:'line', x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v*0.62,
      t:0, dur:0.28+Math.random()*0.22, col:cols[i%cols.length],
      len:4+Math.random()*7, drag:0.86 });
  }
}
function spinSparks(x, y, tang, n){
  const cols = [[140,240,255],[255,160,210]];
  const m = window.NK_MOBILE_LOW ? Math.max(2, Math.ceil(n * 0.45)) : window.NK_MOBILE_PERF ? Math.max(2, Math.ceil(n * 0.65)) : n;
  for(let i=0;i<m;i++){
    const a = tang + (Math.random()*2-1)*0.5;
    const v = 90*(0.5+Math.random()*0.8);
    pushPart({ k:'line', x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v*0.55,
      t:0, dur:0.3+Math.random()*0.25, col:cols[i%2],
      len:5+Math.random()*8, drag:0.88 });
  }
}
function dust(x, y, n){
  const m = window.NK_MOBILE_LOW ? Math.max(1, Math.ceil(n * 0.5)) : n;
  for(let i=0;i<m;i++){
    pushPart({ k:'dust', x:x+(Math.random()*10-5), y:y+(Math.random()*4-2),
      vx:(Math.random()*2-1)*22, vy:-8-Math.random()*14,
      t:0, dur:0.32+Math.random()*0.2, r:1.5+Math.random()*1.8 });
  }
}
function star(x, y, r, col){
  pushPart({ k:'star', x, y, t:0, dur:0.16, r, col: col || [255,255,255] });
}
function chargeMote(px, py){
  const a = Math.random()*Math.PI*2, r = 26+Math.random()*14;
  pushPart({ k:'mote', x:px+Math.cos(a)*r, y:py+Math.sin(a)*r*0.55,
    tx:px, ty:py-10, t:0, dur:0.34, col:[170,240,255] });
}

/* ================= 小怪通用 ================= */
let slSeq = 0;
function spawnSlime(x, y){ return spawnMob('slime', x, y); }
const MOB_CFG = { slime:SL, mush:MU, bigmush:BIG, crab:CR, bat:BAT, cone:CONE, frog:FROG, pear:PEAR };
function spawnMob(type, x, y){
  const cfg = MOB_CFG[type] || SL;
  const s = { id:++slSeq, type, x, y, dir:'down', hp:cfg.hp, hpMax:cfg.hp, st:'idle',
    t:Math.random()*3, frame:0, hurt:0, kb:null, atkT:0, wind:0,
    hopT:Math.random()*0.8, hopGo:0, dead:false, deadT:0,
    hideT:0, farT:0, reactT:0,
    /* 第64轮新小怪字段；第103轮 waterOk：泡泡蛙能下湖（黄遮罩豁免） */
    fly:type === 'bat', z:type === 'bat' ? 14 : 0, waterOk:type === 'frog',
    ph:Math.random()*6.28, ph2:Math.random()*6.28, homeX:x, homeY:y,
    shotRes:0, shotResHold:0,
    dashCd:1 + Math.random()*1.5, fuse:0, fuseMax:0, cool:0 };
  ST.slimes.push(s);
  return s;
}
/* ---- 第82轮：当前场景边界 ----
 * 第60~64轮写死 ROOM_W(344)：小房间没问题，但 map5(1256)/map6/cave 等大地图
 * 坐标一超过 344 就被当成「出界」——C酱弹幕刚出膛即被销毁（发射不出去的根因）、
 * 梨的叶刃同病、蝙蝠巡航被钳在左上角 344×344 里。全部改成按当前场景 w/h。 */
function mapW(){ return (E.W && E.W.mw) || E.ROOM_W; }
function mapH(){ return (E.W && E.W.mh) || E.ROOM_W; }
function mobBlocked(x, y, waterOk){
  const g = E.grids[E.W.scene]; if(!g) return false;
  const gn = E.COLLIDE[E.W.scene].n;
  const at = (px,py)=>{
    const gx=(px/E.CELL)|0, gy=(py/E.CELL)|0;
    return gx>=0&&gy>=0&&gx<gn&&gy<gn&&g[gy*gn+gx]===1;
  };
  if(!at(x,y)||!at(x-6,y)||!at(x+6,y)||!at(x,y-3)||!at(x,y+3)) return true;
  /* 第103轮：湖面（黄遮罩→水格表）对普通小怪 = 硬阻挡，和玩家同权；
   * waterOk=true（泡泡蛙）豁免水格，但红遮罩的树/岸仍然拦。 */
  if(!waterOk && E.solidWater && E.solidWater(E.W.scene, x, y)) return true;
  return false;
}
/* 小怪自己的阻挡判定：蛙类天生 waterOk，其余按旱鸭子 */
function mobBlk(s, x, y){ return mobBlocked(x, y, !!(s && s.waterOk)); }
const slimeBlocked = mobBlocked;   // 兼容旧名
function faceTo(s, dx, dy){
  s.dir = Math.abs(dx)>Math.abs(dy) ? (dx<0?'left':'right') : (dy<0?'up':'down');
}
/* 第109轮：碰撞伤害——贴身站桩不再免费。每帧在怪物状态机跑完后判：
 * 地面怪脚距 < TOUCH.r 就按类型扣 TOUCH 伤害（约普攻一半，共享受击无敌 0.8s，
 * 举盾同样能挡：来向就是怪物所在方向）。豁免：
 *   松果=炸弹本体不烫手（0，威胁在引信自爆）；晶石缩壳=石头（0）；
 *   蝙蝠悬空巡航不咬人（只俯冲时算攻击）；击退中/未激怒巡逻怪贴身不扣
 *   （巡逻怪维持第80/82轮「不打扰路人」口径——但巡逻怪本来就不追人）。 */
function touchUpdate(s){
  const td = TOUCH[s.type];
  if(!td || s.dead || s.kb) return;
  if(s.type === 'crab' && (s.st === 'shell' || s.st === 'hideIn')) return;
  if(s.fly && s.st !== 'dash') return;
  if(s.patrol && !s.aggro) return;
  const p = E.W.p;
  const r = s.fly ? TOUCH.flyR : TOUCH.r;
  if(Math.hypot(p.x - s.x, p.y - s.y) < r){
    hurtPlayer(s, td, false);
  }
}
function slimeUpdate(s, dt){
  if(s.dead){ s.deadT += dt; return; }
  if(s.hurt > 0) s.hurt -= dt;
  /* 第200轮：C酱弹幕击退抗性——停止受到弹幕 3.5s 后平滑衰减回 0 */
  if(s.shotRes > 0){
    if(s.shotResHold > 0) s.shotResHold = Math.max(0, s.shotResHold - dt);
    else s.shotRes = Math.max(0, s.shotRes - dt * 0.45);
  }
  /* 第82轮：野怪「视力 + 巡逻区」——
   * 玩家持剑进入视力圈（cfg.chase）→ 激怒，走各自完整的追击/攻击状态机；
   * 脱战（拉出 leash 或玩家没了战斗手段）→ 回家继续巡逻。
   * 没拿到大师剑前不激怒（hurtPlayer 同门槛，野怪也不吓人）。 */
  if(s.patrol && !s.kb){
    const p = E.W.p;
    const dp = Math.hypot(p.x - s.x, p.y - s.y);
    const dh = Math.hypot(s.homeX - s.x, s.homeY - s.y);
    const cfg = MOB_CFG[s.type] || SL;
    if(s.aggro){
      if(!ST.sword || dp > (cfg.chase||130) + (s.leash||90) || dh > (s.leash||90) + 110){
        s.aggro = false; s.st = 'idle'; s.roam = true;
        s.roamX = s.homeX; s.roamY = s.homeY; s.roamGo = 2.5; s.roamT = 1;
      }
    } else if((ST.sword || s.aggroAlways) && E.W.fadeDir === 0 && dp < (cfg.chase||130) && dh < (s.leash||90) + 60){
      /* 第105轮：拆掉第103轮的 canReach 封锁——当时以为蛙下不了岸，
       * 但 mobBlk 对 waterOk 的豁免本来就是双向的（水陆两栖），
       * 那道「湖里的蛙不追岸上玩家」的门反而把 map7 湖蛙变成了瞎子
       * （贴脸都不激怒）。现在正常激怒：想追就上岸，湖水只是别人下不去。 */
      s.aggro = true; s.roam = false; s.st = 'idle';
      s.hopT = 0.2 + Math.random()*0.3; s.dashCd = 0.6 + Math.random()*0.8;
      addFloat(s.x, s.y - 34, '！', '#ffb3c8');
    }
  }
  /* 第80轮：未激怒的野怪只在出生点周围巡逻（不追击不攻击） */
  if(s.roam && !s.kb){ roamUpdate(s, dt); return; }
  if(s.kb){
    const k = s.kb;
    const nx = s.x + k.vx*dt, ny = s.y + k.vy*dt;
    if(!mobBlk(s, nx, s.y)) s.x = nx;
    if(!mobBlk(s, s.x, ny)) s.y = ny;
    k.vx *= Math.pow(0.02, dt); k.vy *= Math.pow(0.02, dt);
    k.t -= dt;
    if(k.t <= 0) s.kb = null;
    return;
  }
  if(s.type === 'mush'){ mushUpdate(s, dt); return; }
  /* 第125轮：大蘑菇（幻想区域） */
  if(s.type === 'bigmush'){ bigmushUpdate(s, dt); return; }
  if(s.type === 'crab'){ crabUpdate(s, dt); return; }
  if(s.type === 'bat'){ batUpdate(s, dt); return; }
  if(s.type === 'cone'){ coneUpdate(s, dt); return; }
  if(s.type === 'frog'){ frogUpdate(s, dt); return; }
  if(s.type === 'pear'){ pearUpdate(s, dt); return; }
  /* ---- 史莱姆：远距扑击（第63轮） ---- */
  const p = E.W.p;
  const dx = p.x - s.x, dy = p.y - s.y;
  const d = Math.hypot(dx, dy);
  if(s.st === 'wind'){
    s.wind += dt;
    faceTo(s, dx, dy);
    if(s.wind >= SL.windup){
      s.st = 'fly'; s.atkT = 0; s.hitDone = false;
      sfx('slime_jump', .4);   /* 第107轮：史莱姆起跳 */
      const dist = Math.max(SL.lungeMin, Math.min(SL.lunge, d));
      s.tx = s.x + dx/(d||1)*dist; s.ty = s.y + dy/(d||1)*dist;
      s.fx = s.x; s.fy = s.y;
    }
    return;
  }
  if(s.st === 'fly'){
    s.atkT += dt;
    const u = Math.min(1, s.atkT/SL.fly);
    /* 抛物线飞向目标点（贴墙截断），z 高度供绘制抬起 */
    const nx = s.fx + (s.tx - s.fx)*u, ny = s.fy + (s.ty - s.fy)*u;
    if(!mobBlk(s, nx, s.y)) s.x = nx; else s.tx = s.x;
    if(!mobBlk(s, s.x, ny)) s.y = ny; else s.ty = s.y;
    s.z = Math.sin(u*Math.PI)*16;
    s.frame = Math.min(4, Math.floor(u*4)+1);
    if(!s.hitDone && Math.hypot(p.x-s.x, p.y-s.y) < 15){
      s.hitDone = true; hurtPlayer(s);
    }
    if(u >= 1){
      s.st = 'land'; s.atkT = 0; s.z = 0;
      dust(s.x, s.y, 5);
      sfx('push', .3);
    }
    return;
  }
  if(s.st === 'land'){
    /* 落地硬直：趴着不动，可反打窗口 */
    s.atkT += dt;
    s.frame = 4;
    if(!s.hitDone && s.atkT < 0.15 && Math.hypot(p.x-s.x, p.y-s.y) < 17){
      s.hitDone = true; hurtPlayer(s);
    }
    if(s.atkT >= SL.land){ s.st = 'idle'; s.hopT = 0.4 + Math.random()*0.5; }
    return;
  }
  s.t += dt;
  s.hopT -= dt;
  if(d < SL.chase && E.W.fadeDir === 0){
    faceTo(s, dx, dy);
    if(d > SL.lungeMin && s.hopT <= 0){ s.st = 'wind'; s.wind = 0; return; }
    if(s.hopT <= 0){ s.hopT = 0.82; s.hopGo = 0.32; }
  } else if(s.hopT <= -1.6){
    s.hopT = 0.82; s.hopGo = 0.32;
  }
  if(s.hopGo > 0){
    s.hopGo -= dt;
    const v = SL.speed*dt*(d < SL.chase ? 1 : 0.3);
    const ux = d>1 ? dx/d : 0, uy = d>1 ? dy/d : 0;
    const nx = s.x + ux*v, ny = s.y + uy*v;
    if(!mobBlk(s, nx, s.y)) s.x = nx;
    if(!mobBlk(s, s.x, ny)) s.y = ny;
    s.frame = Math.min(4, Math.floor((0.32 - Math.max(0,s.hopGo))/0.32*4) + 1);
  } else s.frame = 0;
}
/* ---- 蘑菇：近战头槌（第63轮，顶替史莱姆旧近战位） ---- */
function mushUpdate(s, dt){
  const p = E.W.p;
  const dx = p.x - s.x, dy = p.y - s.y;
  const d = Math.hypot(dx, dy);
  if(s.st === 'wind'){
    s.wind += dt;
    faceTo(s, dx, dy);
    if(s.wind >= MU.windup){
      s.st = 'atk'; s.atkT = 0; s.hitDone = false;
      s.lx = dx/(d||1); s.ly = dy/(d||1);
    }
    return;
  }
  if(s.st === 'atk'){
    s.atkT += dt;
    /* 低头前冲一小段（头槌位移） */
    if(s.atkT < MU.hitAt){
      const v = 95*dt;
      const nx = s.x + s.lx*v, ny = s.y + s.ly*v;
      if(!mobBlk(s, nx, s.y)) s.x = nx;
      if(!mobBlk(s, s.x, ny)) s.y = ny;
    }
    if(!s.hitDone && s.atkT >= MU.hitAt){
      s.hitDone = true;
      headbuttFX(s);
      if(Math.hypot(p.x-s.x, p.y-s.y) < MU.bite + 4) hurtPlayer(s);
    }
    if(s.atkT >= MU.atkDur){ s.st = 'idle'; s.hopT = 0.35 + Math.random()*0.4; }
    return;
  }
  s.t += dt;
  s.hopT -= dt;
  if(d < MU.chase && E.W.fadeDir === 0){
    faceTo(s, dx, dy);
    if(d < MU.bite && s.hopT <= 0){ s.st = 'wind'; s.wind = 0; return; }
    /* 走路：连续小碎步（帧循环） */
    const v = MU.speed*dt;
    const ux = d>1 ? dx/d : 0, uy = d>1 ? dy/d : 0;
    const nx = s.x + ux*v, ny = s.y + uy*v;
    if(!mobBlk(s, nx, s.y)) s.x = nx;
    if(!mobBlk(s, s.x, ny)) s.y = ny;
    s.frame = 1 + Math.floor(s.t*8)%4;
  } else {
    s.frame = Math.floor(s.t*2)%2 === 0 ? 0 : 1;   // 原地轻晃
  }
}
/* ---- 第125轮：大蘑菇（幻想区域）——极慢移动 + 蓄力冲锋拳头 ----
 * idle：慢慢挪向玩家；到 gap 内 → wind（后仰 0.95s，明显好躲）；
 * atk：锁定方向冲锋 0.45s（≈117px），撞到玩家 60 伤 + 震屏；
 * rest：硬直 1.3s（反打窗口）。撞墙直接进 rest，不会穿模。 */
function bigmushUpdate(s, dt){
  const p = E.W.p;
  const dx = p.x - s.x, dy = p.y - s.y;
  const d = Math.hypot(dx, dy);
  if(s.st === 'wind'){
    s.wind += dt;
    faceTo(s, dx, dy);
    if(s.wind >= BIG.windup){
      s.st = 'atk'; s.atkT = 0; s.hitDone = false; s.punchFx = false;
      s.lx = dx/(d||1); s.ly = dy/(d||1);
      sfx('push', .5);
    }
    return;
  }
  if(s.st === 'atk'){
    s.atkT += dt;
    if(s.atkT < BIG.rushDur){
      /* 第200轮：先低姿冲刺贴近(帧1)，冲出后再摆臂出拳(帧2→帧3重拳) */
      const u = s.atkT / BIG.rushDur;
      const spdMul = u < 0.38 ? 1.35 : u < 0.85 ? 0.85 : 0.35;
      const v = BIG.rushSpeed * spdMul * dt;
      let wall = false;
      const nx = s.x + s.lx*v, ny = s.y + s.ly*v;
      if(!mobBlk(s, nx, s.y)) s.x = nx; else wall = true;
      if(!mobBlk(s, s.x, ny)) s.y = ny; else wall = true;
      if(!s.punchFx && u >= 0.42){
        s.punchFx = true;
        dust(s.x, s.y, 4);
        ST.arcs.push({ x:s.x + s.lx*22, y:s.y - 26 + s.ly*14, ang:Math.atan2(s.ly, s.lx), t:0, dur:0.18, r:26, heavy:true });
      }
      if(!s.hitDone && u >= 0.30 && Math.hypot(p.x-s.x, p.y-s.y) < BIG.hitR){
        s.hitDone = true;
        hurtPlayer(s, BIG.dmg, true);
        shake(0.26, -s.lx*7, -s.ly*7);
        dust(s.x, s.y, 5);
        star(s.x, s.y - 40, 10, [255,230,180]);
      }
      if(wall){ s.st = 'rest'; s.restT = 0; }
    } else { s.st = 'rest'; s.restT = 0; }
    return;
  }
  if(s.st === 'rest'){
    s.restT = (s.restT || 0) + dt;
    if(s.restT >= BIG.restDur){ s.st = 'idle'; s.hopT = 0.5; }
    return;
  }
  s.t += dt;
  s.hopT -= dt;
  if(d < BIG.chase && E.W.fadeDir === 0){
    faceTo(s, dx, dy);
    if(d < BIG.gap && s.hopT <= 0 && !s.roam){ s.st = 'wind'; s.wind = 0; return; }
    if(d > BIG.gap*0.7){
      const v = BIG.speed*dt;
      const ux = d>1 ? dx/d : 0, uy = d>1 ? dy/d : 0;
      const nx = s.x + ux*v, ny = s.y + uy*v;
      if(!mobBlk(s, nx, s.y)) s.x = nx;
      if(!mobBlk(s, s.x, ny)) s.y = ny;
      s.frame = 1 + Math.floor(s.t*5)%4;
    }
  } else {
    s.frame = Math.floor(s.t*1.6)%2 === 0 ? 0 : 1;
  }
}
/* 头槌特效：前冲方向白色冲击弧 + 星芒 + 尘土（一眼看出在头槌） */function headbuttFX(s){
  const dv = DIRV[s.dir];
  const hx = s.x + dv[0]*14, hy = s.y - 8 + dv[1]*10;
  ST.arcs.push({ x:hx, y:hy, ang:DIRANG[s.dir], t:0, dur:0.16, r:14, heavy:false });
  star(hx, hy, 7, [255,230,180]);
  sparks(hx, hy, DIRANG[s.dir], 6, 0.6,
         [[255,255,255],[255,210,150]], 100);
  dust(s.x, s.y, 3);
  sfx('push', .35);
}
/* ---- 晶石：伸钳攻击 / 缩壳无敌（第63轮） ---- */
function crabUpdate(s, dt){
  const p = E.W.p;
  const dx = p.x - s.x, dy = p.y - s.y;
  const d = Math.hypot(dx, dy);
  /* 缩壳状态机 */
  if(s.st === 'hideIn'){
    s.hideT += dt;
    if(s.hideT >= CR.hideT){ s.st = 'shell'; s.hideT = 0; s.farT = 0; }
    return;
  }
  if(s.st === 'shell'){
    /* 无敌：玩家离远 0.8s 后出壳 */
    if(d > CR.farDist) s.farT += dt; else s.farT = 0;
    if(s.farT >= CR.farTime){ s.st = 'emerge'; s.hideT = 0; sfx('push', .25); }
    return;
  }
  if(s.st === 'emerge'){
    s.hideT += dt;
    if(s.hideT >= CR.emergeT){ s.st = 'idle'; s.hopT = 0.5; }
    return;
  }
  /* 感到危险：玩家挥剑/回旋/蓄力且贴近 → 缩壳。
   * 反应计时跨状态累计（攻击只有 0.3s，不能每次收招清零） */
  if((ST.atk || ST.spin || ST.charge) && d < 64){
    s.reactT += dt;
    if(s.reactT >= CR.react){ s.st = 'hideIn'; s.hideT = 0; s.reactT = 0; sfx('chest', .3); return; }
  } else if(d >= 80) s.reactT = 0;
  if(s.st === 'wind'){
    s.wind += dt;
    faceTo(s, dx, dy);
    if(s.wind >= CR.windup){ s.st = 'atk'; s.atkT = 0; s.hitDone = false; }
    return;
  }
  if(s.st === 'atk'){
    s.atkT += dt;
    if(!s.hitDone && s.atkT >= CR.hitAt){
      s.hitDone = true;
      /* 钳子沿朝向伸出：矩形判定（长 reach 宽 18） */
      const dv = DIRV[s.dir];
      const px2 = p.x - s.x, py2 = p.y - s.y;
      const along = px2*dv[0] + py2*dv[1];
      const side = Math.abs(px2*dv[1] - py2*dv[0]);
      const dvx = s.x + dv[0]*CR.reach*0.8, dvy = s.y - 10 + dv[1]*CR.reach*0.5;
      sparks(dvx, dvy, DIRANG[s.dir], 4, 0.5, [[200,160,255],[255,255,255]], 80);
      if(along > 0 && along < CR.reach + 8 && side < 14) hurtPlayer(s);
    }
    if(s.atkT >= CR.atkDur){ s.st = 'idle'; s.hopT = 0.6 + Math.random()*0.5; }
    return;
  }
  s.t += dt;
  s.hopT -= dt;
  if(d < CR.chase && E.W.fadeDir === 0){
    faceTo(s, dx, dy);
    if(d < CR.reach && s.hopT <= 0){ s.st = 'wind'; s.wind = 0; return; }
    if(d > CR.reach*0.7){
      const v = CR.speed*dt;
      const ux = d>1 ? dx/d : 0, uy = d>1 ? dy/d : 0;
      const nx = s.x + ux*v, ny = s.y + uy*v;
      if(!mobBlk(s, nx, s.y)) s.x = nx;
      if(!mobBlk(s, s.x, ny)) s.y = ny;
      s.frame = 1 + Math.floor(s.t*6)%4;
    } else s.frame = 0;
  } else s.frame = Math.floor(s.t*1.5)%2 === 0 ? 0 : 1;
}
/* ---- 蝙蝠：一直飞（正弦+漂移诡异轨迹），周期性冲刺攻击（第64轮） ---- */
function batUpdate(s, dt){
  const p = E.W.p;
  const dx = p.x - s.x, dy = p.y - s.y;
  const d = Math.hypot(dx, dy);
  s.t += dt;
  /* 悬空呼吸高度 */
  if(s.st !== 'dash') s.z = 14 + Math.sin(s.t*3 + s.ph)*3;
  if(s.st === 'wind'){
    s.wind += dt;
    faceTo(s, dx, dy);
    if(s.wind >= BAT.windup){
      s.st = 'dash'; s.atkT = 0; s.hitDone = false;
      const dist = Math.max(BAT.dashMin, Math.min(BAT.dash, d));
      s.fx = s.x; s.fy = s.y;
      s.tx = s.x + dx/(d||1)*dist; s.ty = s.y + dy/(d||1)*dist;
      sfx('charge', .35);   /* 第107轮：蝙蝠冲刺=冲锋 */
    }
    return;
  }
  if(s.st === 'dash'){
    s.atkT += dt;
    const u = Math.min(1, s.atkT/BAT.fly);
    /* 直线俯冲（飞行体无视地面碰撞，只限制在房间内） */
    s.x = Math.max(16, Math.min(mapW()-16, s.fx + (s.tx-s.fx)*u));
    s.y = Math.max(16, Math.min(mapH()-16, s.fy + (s.ty-s.fy)*u));
    s.z = 14 - Math.sin(u*Math.PI)*8;      // 俯冲压低再拉起
    s.frame = Math.min(5, 2 + Math.floor(u*4));
    if(!s.hitDone && Math.hypot(p.x-s.x, p.y-s.y) < 15){
      s.hitDone = true; hurtPlayer(s);
    }
    if(u >= 1){ s.st = 'rest'; s.atkT = 0; s.dashCd = 1.2 + Math.random()*1.0; }   /* 第104轮：冲刺更密 */
    return;
  }
  if(s.st === 'rest'){
    /* 冲刺后拉升盘旋一小会儿 */
    s.atkT += dt;
    s.z = 14 + s.atkT*6;
    s.frame = Math.floor(s.t*9)%5;
    if(s.atkT >= BAT.rest){ s.st = 'idle'; s.z = 14; }
    return;
  }
  /* 诡异巡航：目标方向 + 双正弦侧摆 + 随机相位抖动 */
  s.dashCd -= dt;
  if(d < BAT.chase && E.W.fadeDir === 0){
    faceTo(s, dx, dy);
    if(d < BAT.dash && d > 24 && s.dashCd <= 0){ s.st = 'wind'; s.wind = 0; return; }
    const ux = d>1 ? dx/d : 0, uy = d>1 ? dy/d : 0;
    const wob = Math.sin(s.t*2.6 + s.ph)*0.9 + Math.sin(s.t*5.3 + s.ph2)*0.5;
    const vx = (ux*0.55 - uy*wob) * BAT.speed;
    const vy = (uy*0.55 + ux*wob) * BAT.speed;
    s.x = Math.max(16, Math.min(mapW()-16, s.x + vx*dt));
    s.y = Math.max(16, Math.min(mapH()-16, s.y + vy*dt));
  } else {
    /* 远离玩家：绕出生点画 8 字 */
    const tx = s.homeX + Math.sin(s.t*1.3 + s.ph)*34;
    const ty = s.homeY + Math.sin(s.t*2.6 + s.ph)*18;
    s.x += (tx - s.x)*dt*2; s.y += (ty - s.y)*dt*2;
    faceTo(s, tx - s.x, ty - s.y);
  }
  s.frame = Math.floor(s.t*9)%5;
}
/* ---- 松果：加速冲向玩家 → 2-3s 引信闪红 → 自爆（第64轮） ---- */
function coneUpdate(s, dt){
  const p = E.W.p;
  const dx = p.x - s.x, dy = p.y - s.y;
  const d = Math.hypot(dx, dy);
  s.t += dt;
  if(s.st === 'fuse'){
    /* 引信：继续小幅逼近 + 越闪越快（drawSlime 叠红光） */
    s.fuse += dt;
    faceTo(s, dx, dy);
    if(d > 18){
      const v = CONE.rush*0.4*dt;
      const nx = s.x + dx/(d||1)*v, ny = s.y + dy/(d||1)*v;
      if(!mobBlk(s, nx, s.y)) s.x = nx;
      if(!mobBlk(s, s.x, ny)) s.y = ny;
    }
    s.frame = 1 + Math.floor(s.t*10)%4;
    if(s.fuse >= s.fuseMax) coneBoom(s);
    return;
  }
  if(s.st === 'rush'){
    /* 加速冲锋：速度随时间爬升，撞进贴身距离或超时点燃引信 */
    s.atkT += dt;
    faceTo(s, dx, dy);
    const v = Math.min(CONE.rush, 40 + s.atkT*130) * dt;
    const nx = s.x + dx/(d||1)*v, ny = s.y + dy/(d||1)*v;
    if(!mobBlk(s, nx, s.y)) s.x = nx; else s.atkT = 99;
    if(!mobBlk(s, s.x, ny)) s.y = ny; else s.atkT = 99;
    s.frame = Math.min(5, Math.floor(s.atkT*8));
    if(d < 22 || s.atkT > 2.4){
      s.st = 'fuse'; s.fuse = 0;
      s.fuseMax = CONE.fuseMin + Math.random()*(CONE.fuseMax - CONE.fuseMin);
      sfx('chest', .35);
    }
    return;
  }
  s.hopT -= dt;
  if(d < CONE.chase && E.W.fadeDir === 0){
    faceTo(s, dx, dy);
    if(d < CONE.trigger && s.hopT <= 0){
      s.st = 'rush'; s.atkT = 0;
      sfx('charge', .4);   /* 第107轮：松果冲锋 */
      return;
    }
    const v = CONE.speed*dt;
    const nx = s.x + dx/(d||1)*v, ny = s.y + dy/(d||1)*v;
    if(!mobBlk(s, nx, s.y)) s.x = nx;
    if(!mobBlk(s, s.x, ny)) s.y = ny;
    s.frame = 1 + Math.floor(s.t*7)%4;
  } else s.frame = Math.floor(s.t*2)%2;
}
function coneBoom(s){
  /* 自爆：白闪核心 + 橙红冲击环 + 火花碎屑 + 震屏；范围内玩家掉血（算重击） */
  s.dead = true; s.deadT = 0; s.boom = true;
  const p = E.W.p;
  ST.rings.push({ x:s.x, y:s.y - 6, t:0, dur:0.4, r0:6, r1:CONE.boomR, col:[255,170,90], w:3.6 });
  ST.rings.push({ x:s.x, y:s.y - 6, t:0, dur:0.55, r0:4, r1:CONE.boomR*0.7, col:[255,255,255], w:2.4 });
  star(s.x, s.y - 10, 16, [255,220,150]);
  sparks(s.x, s.y - 8, -Math.PI/2, 22, Math.PI,
         [[255,190,90],[255,120,80],[255,255,255]], 190);
  for(let i=0;i<7;i++){
    const a = Math.random()*Math.PI*2, v = 60 + Math.random()*110;
    ST.parts.push({ k:'shard', x:s.x, y:s.y-8, vx:Math.cos(a)*v,
      vy:Math.sin(a)*v*0.6 - 70 - Math.random()*60,
      t:0, dur:0.5+Math.random()*0.35, rot:Math.random()*6,
      vr:(Math.random()-0.5)*20, r:1.8+Math.random()*2.2, col:[255,150,90] });
  }
  dust(s.x, s.y, 8);
  ST.flashA = Math.max(ST.flashA, 0.12);
  shake(0.25, 0, 5);
  sfx('enemy_boom', .7);   /* 第107轮：松果自爆=敌人爆炸 */
  if(Math.hypot(p.x-s.x, p.y-s.y) < CONE.boomR){
    hurtPlayer(s, CONE.boomDmg, true);
  }
  /* 自爆不给掉落（都炸没了） */
}
/* ---- 青蛙：保持中距，吐泡泡慢飘逼走位（第64轮） ---- */
function frogUpdate(s, dt){
  const p = E.W.p;
  const dx = p.x - s.x, dy = p.y - s.y;
  const d = Math.hypot(dx, dy);
  s.t += dt;
  if(s.st === 'wind'){
    s.wind += dt;
    faceTo(s, dx, dy);
    if(s.wind >= FROG.windup){ s.st = 'atk'; s.atkT = 0; s.hitDone = false; }
    return;
  }
  if(s.st === 'atk'){
    s.atkT += dt;
    if(!s.hitDone && s.atkT >= FROG.spitAt){
      s.hitDone = true;
      spitBubble(s);
    }
    if(s.atkT >= FROG.atkDur){ s.st = 'idle'; s.cool = FROG.cd; s.hopT = 0.5; }
    return;
  }
  s.cool -= dt;
  s.hopT -= dt;
  if(d < FROG.chase && E.W.fadeDir === 0){
    faceTo(s, dx, dy);
    if(d < FROG.spitRange && s.cool <= 0 && s.hopT <= 0){ s.st = 'wind'; s.wind = 0; return; }
    /* 走位：太近后退，太远小跳逼近，合适距离横向挪 */
    let vx = 0, vy = 0;
    const ux = d>1 ? dx/d : 0, uy = d>1 ? dy/d : 0;
    if(d < FROG.keep*0.8){ vx = -ux*FROG.speed; vy = -uy*FROG.speed; }
    else if(d > FROG.keep*1.4){ vx = ux*FROG.speed; vy = uy*FROG.speed; }
    else { const side = Math.sin(s.t*0.9 + s.ph) > 0 ? 1 : -1; vx = -uy*side*FROG.speed*0.6; vy = ux*side*FROG.speed*0.6; }
    const nx = s.x + vx*dt, ny = s.y + vy*dt;
    if(!mobBlk(s, nx, s.y)) s.x = nx;
    if(!mobBlk(s, s.x, ny)) s.y = ny;
    s.frame = (Math.abs(vx)+Math.abs(vy) > 1) ? 1 + Math.floor(s.t*6)%4 : Math.floor(s.t*1.6)%2;
  } else s.frame = Math.floor(s.t*1.6)%2;
}
function spitBubble(s){
  const p = E.W.p;
  const dv = DIRV[s.dir];
  const bx = s.x + dv[0]*12, by = s.y - 14 + dv[1]*8;
  ST.projs.push({ kind:'bubble', x:bx, y:by, z:6,
    vx:dv[0]*BUB.speed, vy:dv[1]*BUB.speed*0.7,
    t:0, grow:0, pop:false, popT:0, wob:Math.random()*6.28 });
  sfx('enemy_shoot', .35);   /* 第107轮：湖蛙吐泡泡=敌人射击 */
}
/* ---- 梨：甩叶 → 叶刃螺旋桨直线飞行（第64轮） ---- */
function pearUpdate(s, dt){
  const p = E.W.p;
  const dx = p.x - s.x, dy = p.y - s.y;
  const d = Math.hypot(dx, dy);
  s.t += dt;
  if(s.st === 'wind'){
    s.wind += dt;
    faceTo(s, dx, dy);
    if(s.wind >= PEAR.windup){ s.st = 'atk'; s.atkT = 0; s.hitDone = false; }
    return;
  }
  if(s.st === 'atk'){
    s.atkT += dt;
    if(!s.hitDone && s.atkT >= PEAR.throwAt){
      s.hitDone = true;
      throwLeaf(s);
    }
    if(s.atkT >= PEAR.atkDur){ s.st = 'idle'; s.cool = PEAR.cd; s.hopT = 0.4; }
    return;
  }
  s.cool -= dt;
  s.hopT -= dt;
  if(d < PEAR.chase && E.W.fadeDir === 0){
    faceTo(s, dx, dy);
    if(d < PEAR.throwRange && s.cool <= 0 && s.hopT <= 0){ s.st = 'wind'; s.wind = 0; return; }
    const ux = d>1 ? dx/d : 0, uy = d>1 ? dy/d : 0;
    let vx, vy;
    if(d < PEAR.keep*0.8){ vx = -ux*PEAR.speed; vy = -uy*PEAR.speed; }
    else if(d > PEAR.keep*1.3){ vx = ux*PEAR.speed; vy = uy*PEAR.speed; }
    else { const side = Math.sin(s.t*1.1 + s.ph) > 0 ? 1 : -1; vx = -uy*side*PEAR.speed*0.7; vy = ux*side*PEAR.speed*0.7; }
    const nx = s.x + vx*dt, ny = s.y + vy*dt;
    if(!mobBlk(s, nx, s.y)) s.x = nx;
    if(!mobBlk(s, s.x, ny)) s.y = ny;
    s.frame = 1 + Math.floor(s.t*7)%4;
  } else s.frame = Math.floor(s.t*2)%2;
}
function throwLeaf(s){
  const p = E.W.p;
  const dx = p.x - s.x, dy = (p.y - 10) - (s.y - 20);
  const d = Math.hypot(dx, dy) || 1;
  ST.projs.push({ kind:'leaf', x:s.x, y:s.y - 20, z:0,
    vx:dx/d*LEAF.speed, vy:dy/d*LEAF.speed,
    t:0, spin:0, pop:false, popT:0 });
  sfx('leaf_blade', .45);   /* 第107轮：梨甲叶刃=飞刃 */
}
/* ---- 敌方飞行物推进：泡泡慢飘追踪 / 叶刃直线 ---- */
function projUpdate(dt){
  const p = E.W.p;
  for(let i=ST.projs.length-1;i>=0;i--){
    const b = ST.projs[i];
    if(b.pop){
      b.popT += dt;
      if(b.popT >= BUB.popDur) ST.projs.splice(i, 1);
      continue;
    }
    b.t += dt;
    if(b.kind === 'bubble'){
      b.grow = Math.min(1, b.t/BUB.grow);
      /* 慢飘 + 轻微转向玩家 + 上下正弦摆动（逼走位不追死） */
      const dx = p.x - b.x, dy = (p.y - 10) - b.y;
      const d = Math.hypot(dx, dy) || 1;
      b.vx += (dx/d*BUB.speed - b.vx) * dt * 0.8;
      b.vy += (dy/d*BUB.speed*0.7 - b.vy) * dt * 0.8;
      b.x += b.vx*dt;
      b.y += b.vy*dt + Math.sin(b.t*2.4 + b.wob)*6*dt;
      if(Math.hypot(p.x-b.x, (p.y-10)-b.y) < 13){
        hurtPlayer({ type:'frog', x:b.x, y:b.y }, BUB.dmg, false);
        b.pop = true; b.popT = 0;
        sfx('push', .3);
        continue;
      }
      if(b.t >= BUB.life){ b.pop = true; b.popT = 0; continue; }
    } else {   // leaf
      b.spin += dt*16;
      b.x += b.vx*dt; b.y += b.vy*dt;
      if(Math.hypot(p.x-b.x, (p.y-12)-b.y) < 12){
        hurtPlayer({ type:'pear', x:b.x - b.vx*0.1, y:b.y - b.vy*0.1 }, LEAF.dmg, false);
        sparks(b.x, b.y, Math.atan2(b.vy,b.vx), 6, 0.8, [[170,255,150],[255,255,255]], 90);
        ST.projs.splice(i, 1);
        continue;
      }
      if(b.t >= LEAF.life || b.x < 8 || b.y < 8 || b.x > mapW()-8 || b.y > mapH()-8){
        sparks(b.x, b.y, Math.atan2(b.vy,b.vx), 4, 0.9, [[170,255,150]], 70);
        ST.projs.splice(i, 1);
        continue;
      }
    }
    /* 大师剑挥砍可以打爆泡泡/劈落叶刃（在 checkSweep 里处理） */
  }
}
function hurtPlayer(s, dmgOverride, heavyOverride){
  /* 第106轮（A1910）：倒下演出期间不再吃伤害（慢放 0.6s 里敌人不能再补刀） */
  if(typeof NekoGameOver !== 'undefined' && NekoGameOver.active) return;
  if(ST.hurtT > 0 || E.W.fadeDir !== 0 || ST.pull) return;
  /* 第80轮：还没拿到大师剑 = 没有战斗手段，野外小怪也不主动伤玩家
   * （剧情台词「我们现在没有攻击的手段，建议先不要靠近它们」）。 */
  /* 第125轮：幻想区域的怪不看剑——没剑也会伤人（aggroAlways） */
  if(!ST.sword && !s.aggroAlways) return;
  const cfg = MOB_CFG[s.type] || SL;
  const heavy = heavyOverride != null ? heavyOverride
              : (Math.random() < 0.2 && s.type !== 'crab' && s.type !== 'frog' && s.type !== 'pear');
  let dmg = dmgOverride != null ? dmgOverride : (heavy ? (cfg.heavy || cfg.dmg) : cfg.dmg);
  /* 第74轮：止痛药——药效期内受到的伤害减半（至少 1） */
  const pk = E.ECO.painkill;
  if(pk && E.absMin && E.absMin() < pk.until){
    dmg = Math.max(1, Math.round(dmg * pk.mult));
  }
  /* 第64轮：举盾防御——面向来向 ±100° 内有效 */
  /* 第116轮：这里原来是 !ST.breakStun —— 破防计时减到负数（-0.02）之后
   * 「!负数」是 false，于是破防过一次就再也挡不住任何伤害（要换图/刷新页面
   * 把状态清零才恢复）。改成显式 <= 0，配合下面的钳位双保险。 */
  if(ST.guard && ST.guard.st === 'hold' && ST.breakStun <= 0){
    const p = E.W.p;
    const from = Math.atan2((s.y - p.y)/0.55, s.x - p.x);
    const face = DIRANG[p.dir];
    if(Math.abs(angDiff(from, face)) < 1.75){
      /* 第116轮：格挡体力 = 来招伤害 × 2（下限5）——打 10 掉 20、打 40 掉 80 */
      const cost = blockCost(dmg, heavy);
      const have = E.stam ? E.stam() : 100;
      /* 第65轮（A1704）：完美格挡——举盾完成后 0.2s 内挨打，
       * 金色火花+停顿慢放+金闪+怪物被弹开，且不耗体力 */
      const perfect = (ST.guard.holdT || 0) < NUMS.perfect && have >= cost;
      blockFX(s, heavy, perfect);
      if(have >= cost){
        if(!perfect){
          E.ECO.stamina = Math.max(0, have - cost);
          /* 第109轮：挡下后 0.8s 内体力回复受抑（宿主 rec ×0.25），
           * 连挡不再是「回得比掉得快」的永动盾 */
          ST.blockRecT = 0.8;
          if(E.ecoWrite) E.ecoWrite(E.ECO);
        }
        if(perfect){
          /* 弹开来犯怪物（真实小怪才推；飞行物只吃特效） */
          const mob = ST.slimes.indexOf(s) >= 0 ? s : null;
          if(mob && !mob.dead){
            const kdx = mob.x - p.x, kdy = mob.y - p.y, kd = Math.hypot(kdx,kdy)||1;
            mob.kb = { vx:kdx/kd*260, vy:kdy/kd*260, t:0.22 };
            mob.hurt = 0.15;
            if(mob.st !== 'shell' && !(mob.type==='cone' && mob.st==='fuse')) mob.st = 'idle';
          }
        }
        ST.hurtT = perfect ? 0.35 : 0.25;   // 防御成功短无敌（防连续弹幕磨死）
        return;
      }
      /* 破防：本次仍挡住，但 1s 硬直 + 体力回到 50 前不能再开盾 */
      E.ECO.stamina = 0;
      if(E.ecoWrite) E.ecoWrite(E.ECO);
      startBreak();
      ST.hurtT = 0.4;
      return;
    }
  }
  E.ECO.hp = Math.max(0, E.hp() - dmg);
  ST.hurtT = 0.8;
  const p = E.W.p;
  const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx,dy)||1;
  shake(0.18, dx/d*(heavy?6:4), dy/d*(heavy?6:4));
  popNum(p.x, p.y - 40, dmg, 'hurt');
  ST.flashA = Math.max(ST.flashA, heavy ? 0.16 : 0.10);
  ST.flashC = [255,77,94];
  sfx('hurt', heavy ? .7 : .5);
  const kb = heavy ? 14 : 8;
  const nx = p.x + dx/d*kb, ny = p.y + dy/d*kb;
  if(!E.blocked(nx, p.y, true)) p.x = nx;
  if(!E.blocked(p.x, ny, true)) p.y = ny;
  if(E.hp() <= 0){
    /* 第106轮（A1910）：倒下 → 游戏结束演出（惩罚先扣防中途关页躲罚）。
     * 旧管线的问题：ROOM_DOORS 只有室内条目，野外（map5~8/cave 等）全部
     * 回落 [172,316]——map7 那里是树堆，倒下就卡死在树里出不来。
     * 现在由 E.playerDown 接管（本体注入：安全复活点 + NekoGameOver.play）。 */
    if(E.playerDown && E.playerDown()) return;
    /* 兜底（未注入 playerDown 的宿主）：回满按真实上限（第99轮口径），
     * 复活点走 safeRevive（室内门口 → 场景出生点 → 螺旋找可走点）。 */
    const mx = E.maxes ? E.maxes().hp : 100 + 5*((E.ECO.gems&&E.ECO.gems.hp)||0);
    E.ECO.hp = mx;
    const rd = safeRevive();
    p.x = rd[0]; p.y = rd[1];
    E.toast('被打趴啦…回门口喘口气，生命已回满');
    ST.hurtT = 1.5;
  }
}
/* 第174轮：通用举盾/完美弹反判定（供花苑遗迹与荆棘回廊 Boss/小怪共用本体 K 盾机制）
 * 返回 'perfect'（完美格挡，0伤0耗体+弹反） / 'block'（普通格挡，0伤耗体） / false（未挡住） */
function tryGuard(srcX, srcY, dmg, heavy){
  if(!ST.guard || ST.guard.st !== 'hold' || ST.breakStun > 0) return false;
  const p = E.W.p;
  if(srcX != null && srcY != null){
    const from = Math.atan2((srcY - p.y) / 0.55, srcX - p.x);
    const face = DIRANG[p.dir];
    if(Math.abs(angDiff(from, face)) > 2.0) return false;   /* ±115° 宽容正面护盾角 */
  }
  const cost = Math.min(45, blockCost(dmg, !!heavy));
  const have = E.stam ? E.stam() : 100;
  const perfect = (ST.guard.holdT || 0) < NUMS.perfect && have >= cost;
  const srcObj = { x: srcX != null ? srcX : p.x, y: srcY != null ? srcY : p.y };
  blockFX(srcObj, !!heavy, perfect);
  if(have >= cost){
    if(!perfect){
      E.ECO.stamina = Math.max(0, have - cost);
      ST.blockRecT = 0.8;
      if(E.ecoWrite) E.ecoWrite(E.ECO);
    }
    ST.hurtT = perfect ? 0.45 : 0.3;
    return perfect ? 'perfect' : 'block';
  }
  E.ECO.stamina = 0;
  if(E.ecoWrite) E.ecoWrite(E.ECO);
  startBreak();
  ST.hurtT = 0.4;
  return 'block';
}
/* 第106轮：安全复活点——室内用门口；野外用场景出生点；
 * 候选点逐一 blocked 校验（含水格），不行就螺旋外扩找最近可走点。
 * 绝不把玩家塞进树堆/湖里。 */
function safeRevive(){
  const sc = E.W.scene, S = E.SCENES[sc];
  const rd = E.ROOM_DOORS[sc];
  const cands = [];
  if(rd) cands.push([rd[0], rd[1]]);
  if(S && S.spawn) cands.push([S.spawn.x, S.spawn.y]);
  for(const c of cands){
    if(!E.blocked(c[0], c[1], true)) return c;
  }
  const base = cands[0] || [E.W.p.x, E.W.p.y];
  for(let r=8; r<=200; r+=8){
    for(let a=0; a<16; a++){
      const th = a/16*Math.PI*2;
      const nx = base[0] + Math.cos(th)*r, ny = base[1] + Math.sin(th)*r;
      if(nx<8 || ny<8 || nx>mapW()-8 || ny>mapH()-8) continue;
      if(!E.blocked(nx, ny, true)) return [nx, ny];
    }
  }
  return base;   /* 极端兜底：至少回到候选点而不是原地 */
}
function hurtSlime(s, dmg, fromX, fromY, heavy, isShot){
  if(s.dead) return false;
  /* 晶石缩壳：无敌，弹刀火花 + 叮当声（第103轮：野外首次弹刀顺带弹幕教学） */
  if(s.type === 'crab' && (s.st === 'shell' || s.st === 'hideIn')){
    sparks(s.x, s.y - 14, Math.atan2(s.y - fromY, s.x - fromX), 5, 0.8,
           [[190,240,255],[255,255,255]], 90);
    popNum(s.x, s.y - 30, 0, 'block');
    sfx('hit_null', .45);   /* 第107轮：缩壳弹刀=攻击无效 */
    /* 第110轮：原 clangSfx(false) → 剑砍在壳上，光剑相撞 */
    saber('saber_clash', { strength: 1 });
    ST.hitstop = Math.max(ST.hitstop, 0.04);
    if(s.patrol) shotTeach103(s);
    return false;
  }
  s.hp -= dmg;
  s.hurt = 0.22;
  /* 第82轮：巡逻野怪被打 → 立刻激怒反击（哪怕玩家刚才是从视力圈外打到的） */
  if(s.patrol && !s.aggro && ST.sword){
    s.aggro = true; s.roam = false; s.st = 'idle';
    s.hopT = 0.2; s.dashCd = 0.5;
  }
  s.barT = 3;                          // 第65轮：受击后血条亮 3s
  if(s.hpLag == null) s.hpLag = s.hp + dmg;
  s.lagT = 0.45;                       // 白残影延迟 0.45s 再退
  const dx = s.x - fromX, dy = s.y - fromY, d = Math.hypot(dx,dy)||1;
  /* 第200轮：C酱弹幕击退递减抗性——每次命中叠抗性（重型怪 3 发 / 普通怪 4 发满抗），
   * 满抗后完全免疫弹幕击退与打断攻击，防止纯靠弹幕无限屈死任何怪物；停火 3.5s 后逐渐衰减。 */
  let kbMult = 1, canInterrupt = true;
  if(isShot){
    const res = s.shotRes || 0;
    const immune = res >= 0.99;
    kbMult = immune ? 0 : Math.max(0, 1 - res * 0.85);
    canInterrupt = !immune;
    const step = (s.type === 'bigmush' || s.type === 'crab') ? 0.34 : 0.25;
    s.shotRes = Math.min(1, res + step);
    s.shotResHold = 3.5;
    if(immune){
      ST.rings.push({ x:s.x, y:s.y - (s.type === 'bigmush' ? 28 : 12), t:0, dur:0.24, r0:8, r1:s.type === 'bigmush' ? 30 : 18, col:[255,215,120], w:2 });
    }
  }
  const kb = (heavy ? 150 : 95) * kbMult;
  if(kb > 6) s.kb = { vx:dx/d*kb, vy:dy/d*kb, t:0.16 * Math.min(1, kbMult + 0.2) };
  /* 受击打断攻击/蓄力/扑击（缩壳晶石、松果引信、或弹幕满抗霸体时除外） */
  if(canInterrupt){
    if(s.st !== 'shell' && !(s.type === 'cone' && s.st === 'fuse')) s.st = 'idle';
    if(!s.fly) s.z = 0;
    s.hopT = 0.4;
  }
  dust(s.x, s.y, heavy ? 6 : 3);
  /* 第65轮（A1704）：重击=暴击金橙大数字+星芒+「暴击」小标；
   * 同一目标 0.45s 内连续命中合并（回旋斩多段/弹幕连发只跳一个总数） */
  popNum(s.x, s.y - 26, dmg, heavy ? 'crit' : 'normal', s);
  star(s.x, s.y - 10, heavy ? 9 : 6);
  sparks(s.x, s.y - 8, Math.atan2(dy,dx), heavy ? 14 : 7, 0.7,
         [[255,255,255],[140,240,255],[255,190,150]], heavy ? 150 : 110);
  /* 第110轮：原 sfx('hit', heavy ? .65 : .45) 停用 → 光剑命中/重击（力度随伤害） */
  saber(heavy ? 'saber_crit' : 'saber_hit', { strength: saberStr(dmg, 12) });
  ST.hitstop = Math.max(ST.hitstop, heavy ? 0.10 : 0.05);
  if(s.hp <= 0){
    s.dead = true; s.deadT = 0;
    if(ST.lock === s) ST.lock = null;
    /* 第103轮：map8 练手战——击杀满 18 只（开局满编数）算达成 */
    if(E.W.scene === 'map8' && s.patrol && E.dlgFlag103) E.dlgFlag103('map8Kill');
    /* 第64轮：松果被打死提前引爆（小爆，不伤玩家——奖励及时打断） */
    if(s.type === 'cone' && s.st === 'fuse'){
      ST.rings.push({ x:s.x, y:s.y - 6, t:0, dur:0.35, r0:5, r1:30, col:[255,190,110], w:2.6 });
      sparks(s.x, s.y - 8, -Math.PI/2, 12, Math.PI, [[255,190,90],[255,255,255]], 140);
    }
    /* 第63轮：击杀掉 1-2 枚弹出钱币（铜多宝石少）；第68轮削弱 85%→60%、双币 30%→20% */
    if(Math.random() < 0.6) dropCoins(s.x, s.y, 1 + (Math.random()<0.2?1:0));
    /* 第107轮：成品音效——普通击杀=敌人死亡；松果=敌人爆炸 */
    sfx(s.type === 'cone' ? 'enemy_boom' : 'enemy_die', .5);
    maybeDropHeart(s.x, s.y, HEART.killP);
    sparks(s.x, s.y - 8, -Math.PI/2, 12, 1.4,
           [[170,255,220],[255,255,255],[140,240,255]], 120);
  }
  return true;
}

/* ================= 钱币掉落（第63轮） =================
 * 弹出：上抛 + 重力 + 落地小弹跳，旋转 8 帧；
 * 落地后闪烁待拾取，玩家走近自动吸走；8s 未拾淡出（钱已入账？不——
 * 未拾取超时自动入账，测试房不惩罚手残）。 */
function rollCoin(){
  const r = Math.random();
  let acc = 0;
  for(let i=0;i<4;i++){ acc += COIN.probs[i]; if(r < acc) return i; }
  return 0;
}
function dropCoins(x, y, n){
  for(let i=0;i<n;i++){
    const tier = rollCoin();
    const a = Math.random()*Math.PI*2;
    const v = 26 + Math.random()*30;
    ST.coins.push({ tier, x, y, z:6,
      vx:Math.cos(a)*v, vy:Math.sin(a)*v*0.5, vz:95+Math.random()*55,
      t:0, spin:Math.random()*8, landed:false, got:false });
  }
}
function coinUpdate(dt){
  const p = E.W.p;
  for(let i=ST.coins.length-1;i>=0;i--){
    const c = ST.coins[i];
    c.t += dt;
    c.spin += dt*10;
    if(!c.landed){
      c.vz -= 340*dt;
      c.z += c.vz*dt;
      const nx = c.x + c.vx*dt, ny = c.y + c.vy*dt;
      if(!mobBlocked(nx, c.y)) c.x = nx; else c.vx *= -0.4;
      if(!mobBlocked(c.x, ny)) c.y = ny; else c.vy *= -0.4;
      if(c.z <= 0){
        c.z = 0;
        if(Math.abs(c.vz) > 40){ c.vz = -c.vz*0.42; c.vx *= 0.6; c.vy *= 0.6; }
        else { c.landed = true; c.vz = 0; c.vx = 0; c.vy = 0; }
      }
    } else {
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      /* 走近吸入 */
      if(d < 26 && E.W.fadeDir === 0){
        c.x += (p.x - c.x)*dt*10; c.y += (p.y - c.y)*dt*10;
        if(d < 8){
          const val = COIN.vals[c.tier];
          E.ECO.coins += val; E.ecoWrite(E.ECO);
          { const fp = popNum(p.x, p.y - 36, val, 'heal');
            fp.col = COIN.cols[c.tier]; fp.kind = 'coin'; }
          sfx('pick_coin', .4 + c.tier*0.1);   /* 第107轮：捡钱 */
          ST.coins.splice(i, 1);
          continue;
        }
      }
      /* 8s 超时自动入账（淡出前 1.5s 闪烁提示） */
      if(c.t > 8){
        E.ECO.coins += COIN.vals[c.tier]; E.ecoWrite(E.ECO);
        ST.coins.splice(i, 1);
        continue;
      }
    }
  }
}
function drawCoins(cx, cy, ox, oy){
  const im = IMG.coin; if(!im.ok) return;
  const ctx = E.ctx, RS = E.RS;
  for(const c of ST.coins){
    const sx = c.x - cx + ox, sy = c.y - cy + oy;
    const f = Math.floor(c.spin)%8;
    /* 影 */
    ctx.globalAlpha = 0.2 * Math.max(0.3, 1 - c.z/40);
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, 5, 1.8, 0, 0, 7); ctx.fill();
    /* 待拾闪烁 */
    let al = 1;
    if(c.landed && c.t > 6.5) al = Math.floor(c.t*8)%2 ? 0.35 : 1;
    ctx.globalAlpha = al;
    E.smooth(true);
    ctx.drawImage(im, f*COIN.cw*RS, c.tier*COIN.ch*RS, COIN.cw*RS, COIN.ch*RS,
      Math.round(sx - COIN.cw/2), Math.round(sy - COIN.foot - c.z), COIN.cw, COIN.ch);
    E.smooth(false);
    /* 宝石币微光 */
    if(c.tier === 3){
      ctx.globalCompositeOperation = 'lighter';
      E.glowDot(sx, sy - 8 - c.z, 7, [150,210,255], 0.3*al);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }
}

/* ================= 回血爱心（第107轮） =================
 * 掉落门槛：当前 HP < 上限×50%（掉率击杀 28% / 割草 22%）。
 * 弹出/落地/吸取走钱币同一套手感；吃到 +20（封顶上限），超时 10s 淡出消失
 *（爱心不入账——血量是即时资源，走远了没吃就是没了）。 */
function hpFrac107(){
  const mx = E.maxes ? E.maxes().hp : 100;
  return mx > 0 ? E.hp() / mx : 1;
}
function maybeDropHeart(x, y, p){
  if(hpFrac107() >= HEART.gate) return false;
  if(Math.random() >= p) return false;
  const a = Math.random()*Math.PI*2;
  ST.hearts.push({ x, y, z:8, vx:Math.cos(a)*22, vy:Math.sin(a)*11, vz:120,
    t:0, spin:Math.random()*16, landed:false });
  return true;
}
function heartUpdate(dt){
  const p = E.W.p;
  for(let i=ST.hearts.length-1;i>=0;i--){
    const h = ST.hearts[i];
    h.t += dt; h.spin += dt*10;
    if(!h.landed){
      h.vz -= 340*dt; h.z += h.vz*dt;
      const nx = h.x + h.vx*dt, ny = h.y + h.vy*dt;
      if(!mobBlocked(nx, h.y)) h.x = nx; else h.vx *= -0.4;
      if(!mobBlocked(h.x, ny)) h.y = ny; else h.vy *= -0.4;
      if(h.z <= 0){
        h.z = 0;
        if(Math.abs(h.vz) > 40){ h.vz = -h.vz*0.42; h.vx *= 0.6; h.vy *= 0.6; }
        else { h.landed = true; h.vz = 0; h.vx = 0; h.vy = 0; }
      }
    } else {
      const d = Math.hypot(p.x - h.x, p.y - h.y);
      if(d < 26 && E.W.fadeDir === 0){
        h.x += (p.x - h.x)*dt*10; h.y += (p.y - h.y)*dt*10;
        if(d < 8){
          const mx = E.maxes ? E.maxes().hp : 100;
          const got = Math.min(HEART.heal, mx - E.hp());
          E.ECO.hp = Math.min(mx, E.hp() + HEART.heal);
          E.ecoWrite(E.ECO); if(E.syncHud) E.syncHud();
          popNum(p.x, p.y - 36, got > 0 ? got : HEART.heal, 'heal');
          ST.rings.push({ x:p.x, y:p.y - 6, t:0, dur:0.35, r0:4, r1:22, col:[255,140,170] });
          sfx('pick_heal', .6);
          ST.hearts.splice(i, 1);
          continue;
        }
      }
      if(h.t > HEART.life){ ST.hearts.splice(i, 1); continue; }
    }
  }
}
function drawHearts(cx, cy, ox, oy){
  const im = IMG.heart; if(!im.ok) return;
  const ctx = E.ctx, RS = E.RS;
  for(const h of ST.hearts){
    const sx = h.x - cx + ox, sy = h.y - cy + oy;
    const f = Math.floor(h.spin) % HEART.frames;
    const fx = (f % 4) * HEART.src * RS, fy = Math.floor(f / 4) * HEART.src * RS;
    ctx.globalAlpha = 0.2 * Math.max(0.3, 1 - h.z/40);
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, 7, 2.4, 0, 0, 7); ctx.fill();   /* 第108轮：影随宝石口径放大 */
    let al = 1;
    if(h.landed && h.t > HEART.life - 1.5) al = Math.floor(h.t*8)%2 ? 0.35 : 1;
    ctx.globalAlpha = al;
    E.smooth(true);
    ctx.drawImage(im, fx, fy, HEART.src*RS, HEART.src*RS,
      Math.round(sx - HEART.cw/2), Math.round(sy - HEART.foot - h.z), HEART.cw, HEART.ch);
    E.smooth(false);
    ctx.globalCompositeOperation = 'lighter';
    E.glowDot(sx, sy - 10 - h.z, 10, [255,150,180], 0.22*al);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
}

/* ================= 草丛（第63轮） =================
 * 4 种草随机摆；大师剑挥砍/回旋扫到 → 播 5 帧散开；
 * 60% 掉 1 枚钱币；回血/一次性道具素材未做 → 留 hook（见 dropBushLoot）。 */
let bushSeq = 0;
function spawnBush(x, y, type){
  const b = { id:++bushSeq, x, y, type: type != null ? type : (Math.random()*4|0),
              cut:false, cutT:0, shake:0 };
  ST.bushes.push(b);
  return b;
}
function bushUpdate(dt){
  const p = E.W.p;
  for(let i=ST.bushes.length-1;i>=0;i--){
    const b = ST.bushes[i];
    if(b.shake > 0) b.shake -= dt;
    if(b.cut){
      b.cutT += dt;
      if(b.cutT >= BUSH.cutDur){
        ST.bushes.splice(i, 1);
        /* 测试房定时补种（原点位） */
        bushRespawns.push({ x:b.x, y:b.y, type:b.type, t:BUSH.respawn });
      }
      continue;
    }
    /* 玩家穿过草丛：轻晃 + 沙沙（不砍不碎）。第83轮：草放大后触身半径同步 14→18 */
    if(Math.hypot(p.x-b.x, p.y-b.y) < 18 && p.moving){
      b.shake = 0.25;
    }
  }
  for(let i=bushRespawns.length-1;i>=0;i--){
    const r = bushRespawns[i];
    r.t -= dt;
    if(r.t <= 0){
      /* 第83轮：草放大后「别在玩家脚底下长出来」的距离 24→30 */
      if(Math.hypot(r.x-E.W.p.x, r.y-E.W.p.y) > 30) { spawnBush(r.x, r.y, r.type); bushRespawns.splice(i,1); }
      else r.t = 2;
    }
  }
}
const bushRespawns = [];
function cutBush(b){
  if(b.cut) return;
  b.cut = true; b.cutT = 0;
  saber('saber_swing', { strength: .7 });   /* 第110轮：原 sfx('hack', .3) → 挥剑割草的短促一记 */
  dust(b.x, b.y, 3);
  dropBushLoot(b);
}
function dropBushLoot(b){
  const r = Math.random();
  if(r < BUSH.dropP){
    /* 45%：1 枚钱币（草丛掉率偏铜银） */
    const tier = Math.random() < 0.75 ? 0 : Math.random() < 0.8 ? 1 : 2;
    const a = Math.random()*Math.PI*2;
    ST.coins.push({ tier, x:b.x, y:b.y, z:8,
      vx:Math.cos(a)*20, vy:Math.sin(a)*10, vz:110,
      t:0, spin:Math.random()*8, landed:false, got:false });
  }
  /* 第74轮：极低概率（1.5%）割出一袋咖啡豆——走宿主 drop 接口落地面掉落，
   * 玩家按 J 捡起归背包，可送去咖啡店给虹音。 */
  if(Math.random() < BUSH.beanP && E.dropItem) E.dropItem('beans', b.x, b.y);
  /* 第107轮：低血时割草概率掉回血爱心（与掉币独立判定） */
  maybeDropHeart(b.x, b.y, HEART.bushP);
}
function checkBushSweep(a0, a1, reach, hitSet){
  const p = E.W.p;
  for(const b of ST.bushes){
    if(b.cut || hitSet.has('b'+b.id)) continue;
    const gx = b.x - p.x, gy = (b.y - p.y)/0.55;
    const dist = Math.hypot(gx, gy);
    /* 第83轮：草放大后判定圈同步放宽（贴身 14→18，外沿 +10→+14） */
    if(dist > reach + 14) continue;
    if(dist < 18 || swept61(a0, a1, Math.atan2(gy, gx))){
      hitSet.add('b'+b.id);
      cutBush(b);
    }
  }
}
function drawBush(b, cx, cy, ox, oy){
  const ctx = E.ctx, RS = E.RS;
  const sx = b.x - cx + ox, sy = b.y - cy + oy;
  const shakeX = b.shake > 0 ? Math.sin(b.shake*55)*1.4 : 0;
  if(b.cut){
    const im = IMG.bushCut; if(!im.ok) return;
    const f = Math.min(4, Math.floor(b.cutT/BUSH.cutDur*5));
    E.smooth(true);
    /* 第85轮：源矩形用素材格常量（80×80），显示尺寸 cutCw/cutCh 只管目标矩形 */
    ctx.drawImage(im, f*BUSH.cutSrcCw*RS, b.type*BUSH.cutSrcCh*RS, BUSH.cutSrcCw*RS, BUSH.cutSrcCh*RS,
      Math.round(sx - BUSH.cutCw/2), Math.round(sy - BUSH.cutFoot), BUSH.cutCw, BUSH.cutCh);
    E.smooth(false);
    return;
  }
  const im = IMG.bush; if(!im.ok) return;
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(sx, sy + 1, 15, 4, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
  E.smooth(true);
  /* 第85轮：源矩形用素材格常量（64×64）——第83轮误用显示尺寸44当格宽，
   * 源窗错位吃邻格 → 半截草+碎片。显示放大只改目标矩形。 */
  ctx.drawImage(im, b.type*BUSH.srcCw*RS, 0, BUSH.srcCw*RS, BUSH.srcCh*RS,
    Math.round(sx - BUSH.cw/2 + shakeX), Math.round(sy - BUSH.foot), BUSH.cw, BUSH.ch);
  E.smooth(false);
}

/* ================= 玩家攻击 ================= */
/* ---- 第82轮：生活区禁武 ----
 * 有人生活的区域（主城/街区/公园/东街区 + 全部店铺室内 + 酒馆 + 家）
 * 不能挥剑/举盾/弹幕——J 保持纯交互。野外（map5/map6/山洞/测试房）
 * 即便没怪也可以空挥练手。引擎注入 combatZone()，缺省回落场景表 peace 标记。 */
const PEACE82 = { town:1, map2:1, map3:1, map4:1,
  cake:1, clinic:1, cafe:1, store:1, home1:1, home2:1,
  arcade:1, bakery:1, tavern:1, tavern2:1 };
function peaceZone(){
  if(E.peaceZone) return E.peaceZone();
  return !!PEACE82[E.W.scene];
}
function canCombat(){
  return ST.sword && !peaceZone() && !E.W.rest && !E.DLG.open && !E.uiBusy() &&
         E.W.fadeDir === 0 && !ST.pull && !ST.guard && ST.breakStun <= 0;
}
/* 第82轮：生活区按战斗键的温和提示（0.8s 节流，跟体力不足同款飘字） */
function peaceDenied(){
  if(ST.peaceWarn > 0) return;
  ST.peaceWarn = 1.2;
  addFloat(E.W.p.x, E.W.p.y - 40, '这里住着人，别动武啦…', '#ffd9a8');
}
/* 第82轮：战斗动作发生 → 刷新战斗UI计时（引擎读 battleUiT 切换 HUD） */
function battleTouch(){ ST.battleUiT = 2.5; }
/* ---- 第61轮：A1687 三段连击 ----
 * 状态机 wind(预备) → swing(挥砍，剑角从 from 扫到 to，带前冲) → rec(收招)。
 * 收招 0.05s 后按 J 接下一段（循环 1→2→3→1）；0.55s 不接则回到第 1 段。
 * 刀光 = 剑角逐帧记录（trail61），带寿命渐隐，三层光带（外晕/主色/白芯）。 */
let trail61 = [];
let trailSeq = 0;
/* 第64轮：体力门槛——不足则不能攻击/回旋/开盾 */
function stamNow(){ return E.stam ? E.stam() : 100; }
function spendStam(n){
  if(!E.ECO) return;
  E.ECO.stamina = Math.max(0, stamNow() - n);
  if(E.ecoWrite) E.ecoWrite(E.ECO);
}
function stamDenied(){
  if(ST.stamWarn > 0) return;
  ST.stamWarn = 0.8;
  addFloat(E.W.p.x, E.W.p.y - 40, '体力不足…', '#9fe8c0');
  sfx('push', .2);
}
function startAttack(step){
  if(ST.atk || ST.spin || ST.charge || ST.guard || ST.breakStun > 0) return;
  if(peaceZone()){ peaceDenied(); return; }
  if(stamNow() < STAM.atk){ stamDenied(); return; }
  spendStam(STAM.atk);
  battleTouch();
  const i = (step != null) ? step : (ST.comboT > 0 ? ST.comboNext : 0);
  const s = STEPS61[i];
  ST.atk = { step:i, st:'wind', t:0, dir:E.W.p.dir, hitSet:new Set(),
             id:++trailSeq, prev:DIRANG[E.W.p.dir] + s.from, queued:false };
  E.W.p.moving = false;
  /* 第110轮：起手不出声——真正的「挥」在 attackUpdate 的 wind→swing 那一刻放 saber_swing */
}
function comboPress(){
  /* J 按下：空闲开第 1 段（或窗口内接续段）；挥砍/收招中排队 */
  if(ST.atk){ ST.atk.queued = true; return; }
  startAttack();
}
function startCharge(){
  if(ST.atk || ST.spin || ST.charge) return;
  if(peaceZone()){ peaceDenied(); return; }
  ST.charge = { t:0, full:false, dingDone:false };
  battleTouch();
}
function releaseCharge(){
  const c = ST.charge; ST.charge = null;
  if(!c) return;
  if(c.t >= SPIN.chargeMin){
    /* 第104轮：蓄满后继续按到 1.8s = 二段回旋（范围 62、转 2 圈每怪吃 2 刀、耗 40） */
    const lv2 = c.t >= SPIN.full2;
    const cost = lv2 ? STAM.spin2 : STAM.spin;
    if(stamNow() < cost){ stamDenied(); startAttack(); return; }
    spendStam(cost);
    ST.spin = { t:0, dir:E.W.p.dir, id:++trailSeq, hitSet:new Set(), ringDone:false,
                prev:DIRANG[E.W.p.dir] + Math.PI*0.5, lv2 };
    E.W.p.moving = false;
    /* 第110轮：原 sfx('hack', lv2 ? .7 : .55) 停用 → 回旋斩=更长的一记光剑扫 */
    saber('saber_swing', { strength: lv2 ? 1.7 : 1.35 });
    ST.zoom = 1;
  } else startAttack();
}
/* 第104轮：隐藏操作（塞尔达祖传彩蛋）——快速绕圈按 WASD/ASDW/SDWA/DWAS
 * 后接 J，直接释放蓄力回旋斩（跳过蓄力，耗体力同普通回旋 20）。
 * 第105轮：逆时针绕法也认（WDSA/WADS/DAWS/SDAW）——顺时针逆时针
 * 各 4 个旋转全收，喜欢反着绕的玩家一样能放。
 * 游戏内任何提示都不提它；这里只认 4 键不重复、全在 0.7s 内、
 * 且末键距 J ≤ 0.45s。方向键不算（只认 WASD，和祖传手感一致）。 */
const SPIN_SEQ104 = ['wasd','asdw','sdwa','dwas','wdsa','wads','daws','sdaw'];
let seqBuf104 = [];
function spinTap104(k){
  const now = performance.now();
  seqBuf104 = seqBuf104.filter(e => now - e.t < 700);
  if(seqBuf104.some(e => e.k === k)) seqBuf104 = [];
  seqBuf104.push({ k, t:now });
  if(seqBuf104.length > 4) seqBuf104.shift();
}
/* 纯序列校验（验中即消费）——地牢页复用（那边剑恒有、体力走 DG.eco，
 * 不走 instantSpin104 的本体门槛） */
function spinSeqOk104(){
  const now = performance.now();
  if(seqBuf104.length !== 4) return false;
  if(now - seqBuf104[0].t > 700 || now - seqBuf104[3].t > 450) return false;
  const s = seqBuf104.map(e => e.k).join('');
  if(!SPIN_SEQ104.includes(s)) return false;
  seqBuf104 = [];
  return true;
}
function spinCombo104(){
  /* 先探本体门槛再消费序列：条件不满足时序列保留（还能在窗口内重试） */
  if(!ST.sword || peaceZone() || (E.W && E.W.fadeDir !== 0)) return false;
  if(ST.atk || ST.spin || ST.charge || ST.guard || ST.pull || ST.breakStun > 0) return false;
  if(!spinSeqOk104()) return false;
  return instantSpin104();
}
function instantSpin104(){
  if(!ST.sword || peaceZone()) return false;
  if(ST.atk || ST.spin || ST.charge || ST.guard || ST.pull || ST.breakStun > 0) return false;
  if(stamNow() < STAM.spin){ stamDenied(); return false; }
  spendStam(STAM.spin);
  battleTouch();
  ST.spin = { t:0, dir:E.W.p.dir, id:++trailSeq, hitSet:new Set(), ringDone:false,
              prev:DIRANG[E.W.p.dir] + Math.PI*0.5, lv2:false };
  E.W.p.moving = false;
  /* 第110轮：原 sfx('hack', .55) 停用 → 隐藏绕圈键回旋斩也用光剑挥空 */
  saber('saber_swing', { strength: 1.35 });
  ST.zoom = 1;
  return true;
}
function pushTrail61(a, id, spin, step, rangeOverride){
  const life = spin ? 0.30 : 0.17;
  const r1 = spin ? (rangeOverride || SPIN.range) : ATK.range * STEPS61[step].reach;
  const r0 = r1 * (spin ? 0.35 : 0.45);
  const col = spin ? lerpCol(CA, CB, (Math.sin(a*2)+1)/2)
                   : (step === 2 ? CB : CA);
  const mk = x => ({ a:x, t:ST.swordGlow, life, r0, r1, id, col });
  const last = trail61[trail61.length-1];
  if(last && last.id === id){
    const da = a - last.a, n = Math.max(1, Math.ceil(Math.abs(da)/0.07));
    for(let i=1;i<=n;i++) trail61.push(mk(last.a + da*i/n));
  } else trail61.push(mk(a));
}
function lerpCol(a, b, t){
  return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
}
function swept61(a0, a1, t){
  const d = a1 - a0;
  if(Math.abs(d) > Math.PI) return true;
  let k = (t - a0 + Math.PI) % (Math.PI*2);
  if(k < 0) k += Math.PI*2;
  k -= Math.PI;
  const pad = 0.2;
  return d >= 0 ? (k >= -pad && k <= d + pad) : (k <= pad && k >= d - pad);
}
/* 第64轮：饱食度攻击力修正（>80 ×1.2 / <20 ×0.8），四舍五入取整 */
function dmgMul(){ return (E.mods ? E.mods().dmg : 1) || 1; }
function scaleDmg(d){ return Math.max(1, Math.round(d * dmgMul())); }
function checkSweep(a0, a1, reach, dmg, heavy, hitSet, stop, shk){
  const p = E.W.p;
  let hitAny = false;
  dmg = scaleDmg(dmg);
  /* 第64轮：挥剑也能打爆泡泡/劈落叶刃 */
  for(let j=ST.projs.length-1;j>=0;j--){
    const pr = ST.projs[j];
    if(pr.pop || hitSet.has('p'+j)) continue;
    const gx = pr.x - p.x, gy = (pr.y - (p.y - 12))/0.55;
    const dist = Math.hypot(gx, gy);
    if(dist > reach + 8) continue;
    if(dist < 12 || swept61(a0, a1, Math.atan2(gy, gx))){
      hitSet.add('p'+j);
      if(pr.kind === 'bubble'){ pr.pop = true; pr.popT = 0; }
      else ST.projs.splice(j, 1);
      sparks(pr.x, pr.y, Math.atan2(gy,gx), 5, 0.8, [[170,255,200],[255,255,255]], 90);
      saber('saber_clash', { strength: .65 });   /* 第110轮：剑劈飞弹幕=兵器相撞 */
    }
  }
  for(const s of ST.slimes){
    if(s.dead || hitSet.has(s.id)) continue;
    /* 第103轮：泡在湖里的怪剑够不着（黄遮罩水面）——只能靠 C酱弹幕。
     * 判定用怪身体中心水格（不带脚底圈，岸边探头的不算下水）。 */
    if(s.waterOk && E.solidWater && E.waterAt && E.waterAt(s.x, s.y)) continue;
    /* 飞行怪按「视觉高度」判定：蝙蝠悬空 z≈14，剑弧要够得着 */
    const gx = s.x - p.x, gy = (s.y - (s.z||0)*0.8 - p.y)/0.55;
    const dist = Math.hypot(gx, gy);
    if(dist > reach + 14) continue;
    if(dist < 15 || swept61(a0, a1, Math.atan2(gy, gx))){
      hitSet.add(s.id);
      /* 第103轮：挥剑扫到湖蛙（够得着的岸边探头位）——剑落空，提醒弹幕 */
      if(s.lake && E.waterAt && E.waterAt(s.x, s.y)){ shotTeach103(s); continue; }
      const landed = hurtSlime(s, dmg, p.x, p.y, heavy);
      const dir = Math.atan2(s.y - p.y, s.x - p.x);
      if(landed){
        ST.hitstop = Math.max(ST.hitstop, stop);
        shake(0.14, Math.cos(dir)*shk, Math.sin(dir)*shk);
        hitBurst(s.x, s.y - 10, dir, heavy);
        hitAny = true;
      } else {
        /* 弹刀（晶石壳）：轻停顿小震，无命中爆花 */
        ST.hitstop = Math.max(ST.hitstop, 0.04);
        shake(0.08, Math.cos(dir)*2, Math.sin(dir)*2);
      }
    }
  }
  /* 第142/174轮：把挥砍扇区与本刀 hitSet 一并转发给宿主（花苑遗迹的怪 / Boss 按刀去重，杜绝一刀弹 7 次格挡！） */
  if(E.onSweep){
    try{ E.onSweep(a0, a1, reach, dmg, hitAny, hitSet); }catch(e){}
  }
  if(hitAny && heavy){ ST.zoom = 1; ST.flashA = 0.13; }
  return hitAny;
}
/* A1687 命中爆花：双色火花 + 紫色菱形碎片（带重力翻转）+ 十字星芒 + 地面白环 */
function hitBurst(x, y, dir, heavy){
  const n = heavy ? 18 : 10;
  for(let i=0;i<n;i++){
    const a = dir + (Math.random()-0.5)*1.4;
    const v = (130 + Math.random()*210) * (heavy ? 1.3 : 1);
    ST.parts.push({ k:'line', x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v*0.8,
      t:0, dur:0.16+Math.random()*0.22, col:Math.random()<0.5?CA:CB,
      len:4+Math.random()*7, drag:0.90 });
  }
  for(let i=0;i<(heavy?8:4);i++){
    const a = dir + (Math.random()-0.5)*2;
    const v = 50 + Math.random()*110;
    ST.parts.push({ k:'shard', x, y, vx:Math.cos(a)*v,
      vy:Math.sin(a)*v*0.6 - 60 - Math.random()*75,
      t:0, dur:0.5+Math.random()*0.4, rot:Math.random()*6,
      vr:(Math.random()-0.5)*20, r:1.6+Math.random()*2.4, col:SHARD });
  }
  star(x, y, heavy ? 12 : 8, CA);
  ST.rings.push({ x, y:y+10, t:0, dur:0.25, r0:4, r1:heavy?34:20, col:[255,255,255], w:2.2 });
}
function attackUpdate(dt){
  const a = ST.atk; if(!a) return;
  const s = STEPS61[a.step];
  a.t += dt;
  const p = E.W.p;
  const base = DIRANG[a.dir];
  if(a.st === 'wind'){
    if(a.t >= s.wind){ a.st = 'swing'; a.t = 0; a.prev = base + s.from;
      /* 第110轮：剑出手的那一下 → 光剑挥空（第三段重击更沉更响） */
      saber('saber_swing', { strength: s.heavy ? 1.45 : 1 }); }
  } else if(a.st === 'swing'){
    const u = Math.min(1, a.t / s.swing);
    const e = 1 - Math.pow(1-u, 3);
    const ang = base + s.from + (s.to - s.from)*e;
    /* 前冲（贴墙自动截断） */
    const dv = DIRV[a.dir];
    const lv = s.lunge * dt * (1-u);
    if(!E.blocked(p.x + dv[0]*lv, p.y, true)) p.x += dv[0]*lv;
    if(!E.blocked(p.x, p.y + dv[1]*lv, true)) p.y += dv[1]*lv;
    pushTrail61(ang, a.id, false, a.step);
    checkSweep(a.prev, ang, ATK.range*s.reach, s.dmg, !!s.heavy, a.hitSet, s.stop, s.shk);
    checkBushSweep(a.prev, ang, ATK.range*s.reach, a.hitSet);
    a.prev = ang;
    if(u >= 1){ a.st = 'rec'; a.t = 0; }
  } else {   // rec
    if(a.queued && a.t > 0.05){
      const nx = (a.step + 1) % 3;
      ST.atk = null; startAttack(nx);
      return;
    }
    if(a.t >= s.rec){
      ST.comboT = 0.55; ST.comboNext = (a.step + 1) % 3;
      ST.atk = null;
      /* A1687：收招结束时 J 仍按住 → 直接转入蓄力 */
      if(E.heldAct && E.heldAct()) startCharge();
    }
  }
}
function spinUpdate(dt){
  const sp = ST.spin; if(!sp) return;
  sp.t += dt;
  const p = E.W.p;
  /* 第104轮：二段回旋——转 2 圈（总角度 4π+0.5）、范围 62、时长 0.78s；
   * 每圈各算一次命中（lapSet 随圈重置）→ 范围内每怪吃 2 刀。
   * 一段（lv2=false）路径与往轮完全一致。 */
  const lv2 = !!sp.lv2;
  const dur = lv2 ? SPIN.dur2 : SPIN.dur;
  const range = lv2 ? SPIN.range2 : SPIN.range;
  const sweep = (Math.PI*2 + 0.5) * (lv2 ? 2 : 1);
  const u = Math.min(1, sp.t / dur);
  const e = 1 - Math.pow(1-u, 2);
  const total = e * sweep;
  const ang = DIRANG[sp.dir] + Math.PI*0.5 + total;
  if(lv2){
    const lap = Math.min(1, Math.floor(total / (Math.PI*2 + 0.5)));
    if(lap !== (sp.lap|0)){ sp.lap = lap; sp.hitSet = new Set(); }
  }
  pushTrail61(ang, sp.id, true, 0, range);
  checkSweep(sp.prev, ang, range, SPIN.dmg, true, sp.hitSet, 0.045, 3);
  checkBushSweep(sp.prev, ang, range, sp.hitSet);
  sp.prev = ang;
  /* 切线甩双色碎光（A1687：每帧 2 粒；二段沿大圈外沿甩） */
  for(let i=0;i<2;i++){
    const r = range*0.85;
    const tx = p.x + Math.cos(ang)*r, ty = p.y - 10 + Math.sin(ang)*r*0.55;
    const ta = ang + Math.PI/2, v = 170 + Math.random()*150;
    ST.parts.push({ k:'line', x:tx, y:ty,
      vx:Math.cos(ta)*v + Math.cos(ang)*68, vy:(Math.sin(ta)*v + Math.sin(ang)*68)*0.55,
      t:0, dur:0.22+Math.random()*0.15, col:Math.random()<0.5?CA:CB,
      len:5+Math.random()*8, drag:0.9 });
  }
  if(u >= 1 && !sp.ringDone){
    sp.ringDone = true;
    /* 收尾双环（白+粉）+ 全向火花爆发 + 白闪 + 镜头回弹；二段再加一圈青大环 */
    ST.rings.push({ x:p.x, y:p.y - 4, t:0, dur:0.45, r0:14, r1:lv2?108:76, col:[255,255,255], w:3.4 });
    ST.rings.push({ x:p.x, y:p.y - 4, t:0, dur:0.60, r0:10, r1:lv2?84:58, col:CB, w:2.2 });
    if(lv2) ST.rings.push({ x:p.x, y:p.y - 4, t:0, dur:0.72, r0:20, r1:126, col:CA, w:1.8 });
    for(let i=0;i<(lv2?28:20);i++){
      const a2 = Math.random()*Math.PI*2, v = 140 + Math.random()*170;
      ST.parts.push({ k:'line', x:p.x, y:p.y - 12, vx:Math.cos(a2)*v, vy:Math.sin(a2)*v*0.55,
        t:0, dur:0.3+Math.random()*0.2, col:i%2?CA:CB, len:4+Math.random()*6, drag:0.9 });
    }
    ST.flashA = lv2 ? 0.2 : 0.15;
    shake(lv2 ? 0.16 : 0.12, 0, lv2 ? 3 : 2);
  }
  if(sp.t >= dur + 0.24) ST.spin = null;
}

/* ================= 第64轮：举盾 / 破防 ================= */
function hasShield(){ return !!(E.ECO && E.ECO.shieldBracelet); }
function hasChip(){ return !!(E.ECO && E.ECO.overChip); }
function startGuard(){
  if(!hasShield() || ST.guard || ST.atk || ST.spin || ST.charge || ST.pull || ST.breakStun > 0) return;
  if(peaceZone()){ peaceDenied(); return; }
  if(ST.guardCd){
    if(ST.stamWarn <= 0){ ST.stamWarn = 0.8; addFloat(E.W.p.x, E.W.p.y - 40, '盾还没恢复…', '#bfe8ff'); }
    return;
  }
  if(stamNow() < STAM.block){ stamDenied(); return; }
  ST.guard = { st:'raise', t:0, walkT:0 };
  battleTouch();
  sfx('guard', .45);   /* 第107轮：举盾=格挡 */
}
function endGuard(){
  if(ST.guard){ ST.guard = null; }
}
function guardUpdate(dt){
  const g = ST.guard; if(!g) return;
  g.t += dt;
  if(g.st === 'raise' && g.t >= GUARD.raise){ g.st = 'hold'; g.t = 0; g.holdT = 0; }
  if(g.st === 'hold') g.holdT = (g.holdT || 0) + dt;   // 完美格挡窗口计时
  if(E.W.p.moving) g.walkT += dt*7; else g.walkT = 0;
}
function startBreak(){
  ST.guard = null;
  ST.breakStun = STAM.breakStun;
  ST.breakAnim = { t:0, dir:E.W.p.dir };
  ST.guardCd = true;
  ST.atk = ST.spin = ST.charge = null;
  shake(0.22, 0, 4);
  addFloat(E.W.p.x, E.W.p.y - 42, '破防！', '#ff9a8a');
  sfx('hurt', .6);
  /* 盾碎裂冰晶四溅 */
  sparks(E.W.p.x, E.W.p.y - 20, -Math.PI/2, 14, 1.6,
         [[170,235,255],[255,255,255],[120,200,255]], 150);
}
function blockFX(s, heavy, perfect){
  const p = E.W.p;
  const dv = DIRV[p.dir];
  const bx = p.x + dv[0]*14, by = p.y - 18 + dv[1]*8;
  const ang = DIRANG[p.dir];
  ST.arcs.push({ x:bx, y:by, ang, t:0, dur:perfect ? 0.26 : 0.14, r:perfect ? 17 : 13, heavy, perfect });
  /* 火花朝攻击来向反喷（盾面法线 = 玩家朝向） */
  sparks(bx, by, ang, perfect ? 16 : heavy ? 9 : 6, perfect ? 1.0 : 0.7,
         perfect ? [[255,210,90],[255,255,255],[255,240,170]]
                 : [[170,235,255],[255,255,255]], perfect ? 170 : heavy ? 130 : 90);
  /* 冲击环 */
  ST.rings.push({ x:bx, y:by, t:0, dur:perfect ? 0.4 : 0.25,
    r0:5, r1:perfect ? 42 : 24, col:perfect ? [255,210,90] : [170,235,255], w:perfect ? 3 : 2 });
  if(perfect){
    ST.rings.push({ x:bx, y:by, t:0, dur:0.3, r0:4, r1:26, col:[255,255,255], w:1.8 });
    popNum(p.x, p.y - 46, 0, 'perfect');
    ST.hitstop = Math.max(ST.hitstop, 0.1);
    ST.slow = 0.35;                       // 短慢放
    ST.flashA = Math.max(ST.flashA, 0.22);
    ST.flashC = [255,243,196];
    clangSfx(true);
    sfx('guard', .5);   /* 第107轮：完美格挡叠加成品格挡音 */
  } else {
    popNum(p.x, p.y - 44, 0, 'block');
    clangSfx(false);
    sfx('guard', .4);   /* 第107轮：普通格挡 */
    shake(0.1, dv[0]*-2, dv[1]*-2);
    ST.hitstop = Math.max(ST.hitstop, heavy ? 0.06 : 0.03);
  }
}
/* ================= 第64轮：C酱弹幕（L） ================= */
function fireShot(){
  if(!hasChip() || ST.shotCd > 0 || ST.pull || ST.breakStun > 0) return false;
  if(E.DLG.open || E.uiBusy() || E.W.fadeDir !== 0 || E.W.rest) return false;
  if(peaceZone()){ peaceDenied(); return false; }
  ST.shotCd = shotCdNow();          /* 第100轮：熟练度越高冷却越短（0级仍 0.5s） */
  ST.shotAnim = 0.3;
  battleTouch();
  /* 发射点 = C酱当前位置（引擎注入 cbotPos）；方向 = 锁定目标或玩家朝向 */
  const cb = E.cbotPos ? E.cbotPos() : { x:E.W.p.x, y:E.W.p.y - 26 };
  let dx, dy;
  const tgt = ST.lock && !ST.lock.dead ? ST.lock : null;
  if(tgt){
    dx = tgt.x - cb.x; dy = (tgt.y - 10) - cb.y;
  } else {
    const dv = DIRV[E.W.p.dir]; dx = dv[0]; dy = dv[1];
  }
  const d = Math.hypot(dx, dy) || 1;
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx<0?'left':'right') : (dy<0?'up':'down');
  ST.shots.push({ x:cb.x, y:cb.y, vx:dx/d*SHOT.speed, vy:dy/d*SHOT.speed,
                  t:0, dir, frame:0 });
  sfx('shoot', .4);   /* 第107轮：C酱弹幕=射击 */
  return true;
}
function shotUpdate(dt){
  if(ST.shotCd > 0) ST.shotCd -= dt;
  if(ST.shotAnim > 0) ST.shotAnim -= dt;
  if(ST.shotTeach103 > 0) ST.shotTeach103 -= dt;
  for(let i=ST.shots.length-1;i>=0;i--){
    const b = ST.shots[i];
    b.t += dt;
    b.frame = Math.floor(b.t*18)%6;
    b.x += b.vx*dt; b.y += b.vy*dt;
    let hit = false;
    for(const s of ST.slimes){
      if(s.dead) continue;
      const rr = s.fly ? 14 : 13;
      if(Math.hypot(s.x-b.x, (s.y-10-(s.z||0))-b.y) < rr){
        hurtSlime(s, scaleDmg(SHOT.dmg), b.x - b.vx*0.05, b.y - b.vy*0.05, false, true);
        /* 第100轮：只有打到「机械敌人」才涨熟练度（外面的野怪都是自然生物，
         * mech 标记由宿主给；地牢里的机器人一律算机械）。 */
        if(s.mech) shotGain(1);
        /* 第103轮：弹幕命中湖蛙 → 教学任务达成（宿主落剧情标记） */
        if(s.lake && E.dlgFlag103) E.dlgFlag103('frogShot103');
        hit = true;
        break;
      }
    }
    if(!hit){
      /* 第178轮：C酱弹幕同步支持命中通用外部锁定目标（小八 / 花苑地牢小怪与双 Boss / 未来新 Boss） */
      const exts = syncExternalTargets();
      for(const t of exts){
        if(t.dead || !t.onShot) continue;
        const rr = t.shotR || 20;
        const ty = t.y - (t.foot ? t.foot * 0.45 : 14) - (t.z || 0);
        if(Math.hypot(t.x - b.x, ty - b.y) < rr){
          const dealt = t.onShot(scaleDmg(SHOT.dmg), b);
          if(dealt !== false){
            hit = true;
            break;
          }
        }
      }
    }
    /* 弹幕也能打爆泡泡/劈落叶刃 */
    if(!hit) for(let j=ST.projs.length-1;j>=0;j--){
      const pr = ST.projs[j];
      if(pr.pop) continue;
      if(Math.hypot(pr.x-b.x, pr.y-b.y) < 11){
        if(pr.kind === 'bubble'){ pr.pop = true; pr.popT = 0; }
        else ST.projs.splice(j, 1);
        sparks(b.x, b.y, Math.atan2(b.vy,b.vx), 5, 0.8, [[140,240,255],[255,255,255]], 90);
        hit = true;
        break;
      }
    }
    if(hit || b.t >= SHOT.life || b.x < 4 || b.y < 4 || b.x > mapW()-4 || b.y > mapH()-4){
      if(!hit) sparks(b.x, b.y, Math.atan2(b.vy,b.vx), 3, 0.9, [[140,240,255]], 60);
      ST.shots.splice(i, 1);
    }
  }
}
/* ================= 第64/178轮：Q锁定 / Tab切换（全局通用敌对目标注册表） =================
 * 任何 Boss/地牢怪模块只需往 window.NEKO_LOCK_PROVIDERS.push(scene => [...]) 注册回调，
 * 返回 { id, name, x, y, z, foot, lockRange, breakRange, shotR, onShot } 即可自动获得：
 * Q 锁定、Tab 切换、角色自动面向/举盾侧移、C酱 L 弹幕追踪命中、脚下虚线圈 + 四箭头准星！ */
const EXT_LOCK_CACHE = Object.create(null);
function syncExternalTargets(){
  const sc = E.W && E.W.scene;
  const raw = [];
  if(E.extraTargets){
    try{ const r = E.extraTargets(sc); if(Array.isArray(r)) raw.push(...r); }catch(e){}
  }
  const provs = (typeof window !== 'undefined' && Array.isArray(window.NEKO_LOCK_PROVIDERS))
    ? window.NEKO_LOCK_PROVIDERS : null;
  if(provs){
    for(const fn of provs){
      try{ const r = fn(sc); if(Array.isArray(r)) raw.push(...r); }catch(e){}
    }
  }
  const seen = Object.create(null);
  const out = [];
  for(const item of raw){
    if(!item || !item.id || item.dead) continue;
    seen[item.id] = 1;
    let proxy = EXT_LOCK_CACHE[item.id];
    if(!proxy){
      proxy = { id: item.id, isExt: true };
      EXT_LOCK_CACHE[item.id] = proxy;
    }
    proxy.x = item.x; proxy.y = item.y; proxy.z = item.z || 0;
    proxy.name = item.name || '敌人';
    proxy.foot = item.foot || 44;
    proxy.lockRange = item.lockRange || LOCK.range;
    proxy.breakRange = item.breakRange || LOCK.breakRange;
    proxy.shotR = item.shotR || 20;
    proxy.onShot = item.onShot || null;
    proxy.dead = false;
    out.push(proxy);
  }
  for(const id in EXT_LOCK_CACHE){
    if(!seen[id]) EXT_LOCK_CACHE[id].dead = true;
  }
  return out;
}
function lockCandidates(){
  const p = E.W.p;
  const list = ST.slimes.filter(s=> !s.dead && Math.hypot(s.x-p.x, s.y-p.y) < LOCK.range);
  const exts = syncExternalTargets();
  for(const t of exts){
    if(!t.dead && Math.hypot(t.x - p.x, t.y - p.y) < (t.lockRange || LOCK.range)) list.push(t);
  }
  return list.sort((a,b)=> Math.hypot(a.x-p.x,a.y-p.y) - Math.hypot(b.x-p.x,b.y-p.y));
}
function toggleLock(){
  if(ST.lock){ ST.lock = null; lockToast('解除锁定', 'info', 0.9); return; }
  const c = lockCandidates();
  if(!c.length){ lockToast('附近没有可锁定目标', 'warn', 1.1); return; }
  ST.lock = c[0];
  ST.lockPop = 1;                     // 准星弹入
  battleTouch();
  sfx('chest', .3);
  lockToast('锁定 <b>' + mobName(ST.lock) + '</b>', 'lock', 1.2);
}
function cycleLock(){
  if(!ST.lock) return;
  const c = lockCandidates();
  if(c.length < 2) return;
  const i = c.indexOf(ST.lock);
  ST.lock = c[(i + 1) % c.length];
  ST.lockPop = 1;
  sfx('push', .3);
  lockToast('锁定 <b>' + mobName(ST.lock) + '</b>', 'lock', 1.2);
}
/* 第65轮（A1704）：锁定提示改顶部小胶囊（引擎可注入 capToast），1.2s 自动消失 */
function lockToast(html, type, dur){
  if(E.capToast) E.capToast(html, type, dur);
  else E.toast(html.replace(/<[^>]+>/g, ''));
}
function lockUpdate(){
  const t = ST.lock;
  if(!t) return;
  if(t.isExt) syncExternalTargets();
  const p = E.W.p;
  if(t.dead || Math.hypot(t.x-p.x, t.y-p.y) > (t.breakRange || LOCK.breakRange)){
    ST.lock = null;
    return;
  }
  /* 玩家尽量面向锁定怪（移动输入仍可自由走位——举盾后撤） */
  if(!ST.atk && !ST.spin && !ST.pull && ST.breakStun <= 0){
    const dx = t.x - p.x, dy = t.y - p.y;
    p.dir = Math.abs(dx) > Math.abs(dy) ? (dx<0?'left':'right') : (dy<0?'up':'down');
  }
}
/* ================= 第64轮：宝石 / 大师剑房道具 ================= */
function permCount(id){ return (E.ECO && E.ECO.gems && E.ECO.gems[id]) || 0; }
function applyGem(id){
  const g = GEMS.find(x=>x.id===id); if(!g) return;
  E.ECO.gems = E.ECO.gems || {};
  E.ECO.gems[id] = (E.ECO.gems[id] || 0) + 1;
  /* 上限 +5 / 背包 +1 由引擎 maxes() 读取；获得时顺带补满新增部分 */
  if(id === 'hp') E.ECO.hp = Math.min(100 + 5*E.ECO.gems.hp, E.hp() + 5);
  if(id === 'sp') E.ECO.stamina = Math.min(100 + 5*E.ECO.gems.sp, (E.stam?E.stam():100) + 5);
  if(id === 'fd') E.ECO.satiety = Math.min(100 + 5*E.ECO.gems.fd, E.ECO.satiety + 5);
  E.ecoWrite(E.ECO);
  E.notify('💎', '获得 <b>' + g.name + '</b>！' + g.desc + '（永久生效 · 不占背包）');
  sfx('get_gem', .7);   /* 第107轮：获得宝石 */
}
function spawnGem(id, x, y){
  ST.gems.push({ id, x, y, t:Math.random()*4, spin:Math.random()*16 });
}
function spawnRoomItem(id, x, y){
  ST.roomItems.push({ id, x, y, t:Math.random()*4 });
}
function pickupUpdate(dt){
  const p = E.W.p;
  for(let i=ST.gems.length-1;i>=0;i--){
    const g = ST.gems[i];
    g.t += dt; g.spin += dt*8;
    if(E.W.fadeDir === 0 && Math.hypot(p.x-g.x, p.y-g.y) < 16){
      applyGem(g.id);
      const cfg = GEMS.find(x=>x.id===g.id);
      ST.rings.push({ x:g.x, y:g.y - 6, t:0, dur:0.4, r0:4, r1:30, col:cfg.col });
      star(g.x, g.y - 12, 10, cfg.col);
      ST.gems.splice(i, 1);
    }
  }
  for(let i=ST.roomItems.length-1;i>=0;i--){
    const it = ST.roomItems[i];
    it.t += dt;
    if(E.W.fadeDir === 0 && Math.hypot(p.x-it.x, p.y-it.y) < 16){
      const cfg = ITEMS64.find(x=>x.id===it.id);
      if(it.id === 'chip'){
        E.ECO.overChip = true;
        E.notify('📡', '获得 <b>超载芯片</b>！C酱弹幕解锁：' + cfg.desc);
      } else {
        E.ECO.shieldBracelet = true;
        E.notify('🛡️', '获得 <b>护盾手镯</b>！' + cfg.desc);
      }
      E.ecoWrite(E.ECO);
      sfx('pick_item', .7);   /* 第107轮：捡到道具（芯片/手镯） */
      ST.rings.push({ x:it.x, y:it.y - 6, t:0, dur:0.4, r0:4, r1:30, col:cfg.col });
      ST.roomItems.splice(i, 1);
    }
  }
}

/* ================= 拔剑 ================= */
function startPull(){
  /* 第62轮：测试期允许无限次拔剑（方便妖精反复看动画），
   * 只在动画播放中禁止重入。之后做正式剧情时再收紧。 */
  if(ST.pull) return;
  /* 第81轮：取当前场景的石座（测试房 / 山洞2 都用同一套动画） */
  const S = swordScene() || E.SCENES.swordtest;
  ST.pull = { t:0, x:S.swordAt[0], y:S.swordAt[1] };
  E.W.p.x = S.swordAt[0]; E.W.p.y = S.swordAt[1];
  E.W.p.dir = 'down'; E.W.p.moving = false;
  sfx('chest', .5);
}
function pullUpdate(dt){
  const pl = ST.pull; if(!pl) return;
  pl.t += dt;
  const k = pl.t / PULL.dur;
  if(!pl.beamed && k >= 7/24){
    pl.beamed = true;
    ST.beams.push({ x:pl.x, y:pl.y - 6, t:0, dur:0.5 });
    star(pl.x, pl.y - 40, 14, [190,250,255]);
    sparks(pl.x, pl.y - 30, -Math.PI/2, 18, 0.9,
           [[255,255,255],[140,240,255],[255,190,230]], 160);
    shake(0.22, 0, 4);
    sfx('chest', .7);
  }
  if(k >= 1){
    ST.pull = null;
    const first = !ST.sword;
    ST.sword = true; E.ECO.sword = true; E.ecoWrite(E.ECO);
    saber('saber_on', { strength: .9 });   /* 第110轮：剑出鞘=点亮光剑（合成音） */
    E.notify('⚔️', first ? '获得 <b>大师剑</b>！J 攻击 · 按住 J 蓄力回旋斩'
                        : '拔剑完成～测试期可反复拔，随时再看');
    ST.rings.push({ x:pl.x, y:pl.y - 8, t:0, dur:0.4, r0:12, r1:48, col:[190,250,255] });
    /* 第63轮：拔完把悠怡送到座前可走位——动画站位在石座碰撞区里，
     * 不挪出去会卡住不能动。向下逐步探到首个可走点。 */
    const p = E.W.p;
    for(let dy = 4; dy <= 40; dy += 2){
      if(!E.blocked(p.x, pl.y + dy, true)){ p.y = pl.y + dy; break; }
    }
    p.dir = 'down'; p.moving = false;
  }
}

/* ================= 更新 ================= */
function update(dt){
  ST.swordGlow += dt;
  /* 第82轮：战斗UI保持计时——有战斗动作持续续期，停手 2.5s 后回落生活UI */
  if(ST.peaceWarn > 0) ST.peaceWarn -= dt;
  if(ST.atk || ST.spin || ST.charge || ST.guard || ST.pull || ST.shots.length) battleTouch();
  if(ST.battleUiT > 0) ST.battleUiT -= dt;
  if(ST.lockPop > 0) ST.lockPop = Math.max(0, ST.lockPop - dt*4);
  if(ST.hurtT > 0) ST.hurtT -= dt;
  if(ST.shake.t > 0) ST.shake.t -= dt;
  if(ST.zoom > 0) ST.zoom = Math.max(0, ST.zoom - dt*3.2);
  if(ST.flashA > 0) ST.flashA = Math.max(0, ST.flashA - dt*1.5);
  if(ST.comboT > 0) ST.comboT -= dt;
  if(ST.stamWarn > 0) ST.stamWarn -= dt;
  if(ST.blockRecT > 0) ST.blockRecT -= dt;   /* 第109轮：挡后回复抑制计时 */
  /* 第64轮：破防硬直 / 盾恢复门槛 */
  if(ST.breakStun > 0){
    /* 第116轮：钳到 0——别让硬直计时停在负数上（旧版会停在 -0.02 之类的小负数） */
    ST.breakStun = Math.max(0, ST.breakStun - dt);
    if(ST.breakAnim) ST.breakAnim.t += dt;
    E.W.p.moving = false;
  } else if(ST.breakAnim && ST.breakAnim.t >= BREAK.dur) ST.breakAnim = null;
  if(ST.guardCd && stamNow() >= STAM.reGuard){
    ST.guardCd = false;
    addFloat(E.W.p.x, E.W.p.y - 40, '盾恢复！', '#bfe8ff');
  }
  if(ST.guard) guardUpdate(dt);
  lockUpdate();
  shotUpdate(dt);
  projUpdate(dt);
  pickupUpdate(dt);
  if(ST.hitstop > 0){
    ST.hitstop -= dt;
  } else {
    /* 第65轮（A1704）：完美格挡短慢放——只放慢实体动作，UI/计时照常 */
    let edt = dt;
    if(ST.slow > 0){ ST.slow -= dt; edt = dt*0.35; }
    if(ST.atk) attackUpdate(edt);
    if(ST.spin) spinUpdate(edt);
    if(ST.pull) pullUpdate(edt);
    for(const s of ST.slimes){ slimeUpdate(s, edt); touchUpdate(s); }   /* 第109轮：贴身碰撞伤害 */
  }
  /* 第65轮：小怪血条白残影延迟回退 + 受击亮条计时 */
  for(const s of ST.slimes){
    if(s.barT > 0) s.barT -= dt;
    if(s.hpLag == null) s.hpLag = s.hp;
    if(s.lagT > 0) s.lagT -= dt;
    else if(s.hpLag > s.hp) s.hpLag += (s.hp - s.hpLag)*Math.min(1, dt*5);
    if(s.hpLag < s.hp) s.hpLag = s.hp;
  }
  if(ST.charge){
    const c = ST.charge;
    c.t += dt;
    if(c.t >= SPIN.full && !c.dingDone){
      c.dingDone = true; c.full = true; ding();
      /* 蓄满：脚下白环扩散 + 轻白闪（A1687） */
      ST.rings.push({ x:E.W.p.x, y:E.W.p.y - 2, t:0, dur:0.35, r0:8, r1:40, col:[255,255,255], w:2.6 });
      ST.flashA = Math.max(ST.flashA, 0.08);
    }
    /* 第104轮：二段蓄满（1.8s）——双音叮 + 青粉双大环 + 更强白闪 */
    if(c.t >= SPIN.full2 && !c.ding2Done){
      c.ding2Done = true; c.full2 = true; ding(); setTimeout(ding, 90);
      ST.rings.push({ x:E.W.p.x, y:E.W.p.y - 2, t:0, dur:0.45, r0:12, r1:62, col:CB, w:3.0 });
      ST.rings.push({ x:E.W.p.x, y:E.W.p.y - 2, t:0, dur:0.55, r0:8, r1:50, col:CA, w:2.2 });
      ST.flashA = Math.max(ST.flashA, 0.12);
    }
    if(Math.random() < dt*(c.full2?60:40)) chargeMote(E.W.p.x, E.W.p.y);
  }
  /* 刀光寿命衰减清理 */
  for(let i = trail61.length-1; i >= 0; i--){
    if(ST.swordGlow - trail61[i].t >= trail61[i].life) trail61.splice(i, 1);
  }
  for(let i = ST.parts.length-1; i >= 0; i--){
    const p = ST.parts[i];
    p.t += dt;
    if(p.k === 'line' || p.k === 'dust'){
      p.x += p.vx*dt; p.y += p.vy*dt;
      if(p.drag){ p.vx *= Math.pow(p.drag, dt*60); p.vy *= Math.pow(p.drag, dt*60); }
      if(p.k === 'dust') p.vy += 60*dt;
    } else if(p.k === 'mote'){
      p.x += (p.tx - p.x)*dt*9; p.y += (p.ty - p.y)*dt*9;
    } else if(p.k === 'shard'){
      p.vy += 320*dt; p.vx *= Math.pow(0.975, dt*60);
      p.x += p.vx*dt; p.y += p.vy*dt; p.rot += p.vr*dt;
    }
    if(p.t >= p.dur) ST.parts.splice(i, 1);
  }
  for(let i = ST.arcs.length-1; i >= 0; i--){
    ST.arcs[i].t += dt;
    if(ST.arcs[i].t >= ST.arcs[i].dur) ST.arcs.splice(i, 1);
  }
  for(let i = ST.rings.length-1; i >= 0; i--){
    ST.rings[i].t += dt;
    if(ST.rings[i].t >= ST.rings[i].dur) ST.rings.splice(i, 1);
  }
  for(let i = ST.beams.length-1; i >= 0; i--){
    ST.beams[i].t += dt;
    if(ST.beams[i].t >= ST.beams[i].dur) ST.beams.splice(i, 1);
  }
  for(let i = ST.floats.length-1; i >= 0; i--){
    const fp = ST.floats[i];
    fp.t += dt;
    fp.bump = Math.max(0, (fp.bump||0) - dt*5);
    if(fp.t >= fp.dur) ST.floats.splice(i, 1);
  }
  for(let i = ST.slimes.length-1; i >= 0; i--){
    if(ST.slimes[i].dead && ST.slimes[i].deadT > 0.5) ST.slimes.splice(i, 1);
  }
  coinUpdate(dt);
  heartUpdate(dt);
  bushUpdate(dt);
  /* 第103轮：map8 混编补波——场上活怪 ≤ 开局半数时计时，12s 后补一波
   *（只补到半数，点位离玩家 >90px 才补，不在脸边刷怪）。 */
  const rf = ST.reinforce103;
  if(rf && E.W.fadeDir === 0){
    const alive = ST.slimes.filter(s=>!s.dead).length;
    if(alive <= Math.floor(rf.spots.length/2)){
      rf.t -= dt;
      if(rf.t <= 0){
        rf.t = 12;
        let added = 0;
        for(const m of rf.spots){
          if(alive + added >= Math.ceil(rf.spots.length/2)) break;
          if(ST.slimes.some(s=>!s.dead && Math.hypot(s.homeX-m[0], s.homeY-m[1]) < 40)) continue;
          if(Math.hypot(m[0]-E.W.p.x, m[1]-E.W.p.y) < 90) continue;
          const s = spawnMob(m[2], m[0], m[1]);
          s.roam = true; s.roamT = 1 + Math.random()*3; s.roamGo = 0;
          s.patrol = true; s.aggro = false; s.leash = m[3] || 90;
          /* 第125轮：幻想区域的怪没剑也咬人——补波出来的同样算（这里没有 F80 局部变量，
           * 按当前场景查表；早先误写成 F80.aggro 会在补波时抛 ReferenceError） */
          if(FIELD80[E.W.scene] && FIELD80[E.W.scene].aggro) s.aggroAlways = true;
          added++;
        }
        if(added) E.toast && E.toast('草丛里又窜出来几只野怪…！');
      }
    } else rf.t = 12;
  }
  if(E.W.scene === 'battletest'){
    /* 第64轮：七种小怪各保 1 只 */
    ST.respawn -= dt;
    if(ST.respawn <= 0){
      ST.respawn = 4;
      const spots = [[80,140],[264,140],[172,100],[100,220],[244,220],[120,90],[240,230]];
      for(const ty of ['slime','mush','crab','bat','cone','frog','pear']){
        if(ST.slimes.some(s=>!s.dead && s.type===ty)) continue;
        const sp = spots[Math.random()*spots.length|0];
        if(Math.hypot(sp[0]-E.W.p.x, sp[1]-E.W.p.y) > 50) spawnMob(ty, sp[0], sp[1]);
        break;
      }
    }
  }
}

/* ================= 绘制 ================= */
/* 通用小怪绘制（史莱姆/蘑菇/晶石共用）：
 * 按 type+st 选表与帧；z 抬升（史莱姆扑击抛物线）；
 * 缩壳晶石叠淡青护罩微光提示无敌。 */
function drawSlime(s, cx, cy, ox, oy){
  const ctx = E.ctx, RS = E.RS;
  let im, imKey, cfg, col, nFrames;
  let cw = 0;
  if(s.type === 'bat'){
    cfg = BAT;
    const atking = (s.st === 'dash' || s.st === 'wind');
    imKey = atking ? 'batAtk' : 'bat';
    im = IMG[imKey];
    cw = atking ? BAT.atkCw : BAT.cw;
    nFrames = atking ? 6 : 5;
    col = s.st === 'wind' ? Math.min(1, Math.floor(s.wind/BAT.windup*2)) : s.frame;
  } else if(s.type === 'cone'){
    cfg = CONE;
    const atking = (s.st === 'rush');
    imKey = atking ? 'coneAtk' : 'cone';
    im = IMG[imKey];
    cw = CONE.cw;
    nFrames = atking ? 6 : 5;
    col = s.frame;
  } else if(s.type === 'frog'){
    cfg = FROG;
    const atking = (s.st === 'atk' || s.st === 'wind');
    imKey = atking ? 'frogAtk' : 'frog';
    im = IMG[imKey];
    cw = FROG.cw;
    nFrames = atking ? 6 : 5;
    col = s.st === 'wind' ? Math.min(2, Math.floor(s.wind/FROG.windup*3))
      : s.st === 'atk' ? Math.min(5, Math.floor(s.atkT/FROG.atkDur*6)) : s.frame;
  } else if(s.type === 'pear'){
    cfg = PEAR;
    const atking = (s.st === 'atk' || s.st === 'wind');
    imKey = atking ? 'pearAtk' : 'pear';
    im = IMG[imKey];
    cw = atking ? PEAR.atkCw : PEAR.cw;
    nFrames = atking ? 6 : 5;
    col = s.st === 'wind' ? Math.min(1, Math.floor(s.wind/PEAR.windup*2))
      : s.st === 'atk' ? Math.min(5, Math.floor(s.atkT/PEAR.atkDur*6)) : s.frame;
  } else if(s.type === 'bigmush'){
    /* 第125/200轮：大蘑菇——蓄力蹲伏(帧0→1) → 低姿冲刺(帧1) → 冲刺后摆臂出拳(帧2→帧3重拳) → 收拳硬直(帧4) */
    cfg = BIG;
    const followRest = (s.st === 'rest' && (s.restT || 0) < 0.24);
    const atking = (s.st === 'atk' || s.st === 'wind' || followRest);
    imKey = atking ? 'bigmushAtk' : 'bigmush';
    im = IMG[imKey];
    cw = atking ? BIG.acw : BIG.cw;      // 第129轮：攻击表 280 宽格
    nFrames = atking ? BIG.atkFrames : BIG.frames;
    if(s.st === 'wind'){
      col = s.wind < BIG.windup * 0.22 ? 0 : 1;
    } else if(s.st === 'atk'){
      const u = Math.min(1, s.atkT / BIG.rushDur);
      col = u < 0.25 ? 1 : u < 0.44 ? 2 : u < 0.90 ? 3 : 4;
    } else if(followRest){
      col = 4;
    } else {
      col = s.frame;
    }
  } else if(s.type === 'mush'){
    cfg = MU;
    const atking = (s.st === 'atk' || s.st === 'wind');
    imKey = atking ? 'mushAtk' : 'mush';
    im = IMG[imKey];
    nFrames = atking ? MU.atkFrames : MU.frames;
    col = s.st === 'wind' ? 0 : s.st === 'atk'
      ? Math.min(5, Math.floor(s.atkT/MU.atkDur*6)) : s.frame;
  } else if(s.type === 'crab'){
    cfg = CR;
    if(s.st === 'hideIn' || s.st === 'shell' || s.st === 'emerge'){
      imKey = 'crabDef'; im = IMG.crabDef; nFrames = 6;
      if(s.st === 'hideIn') col = Math.min(3, Math.floor(s.hideT/CR.hideT*4));
      else if(s.st === 'shell') col = 3 + (Math.floor(ST.swordGlow*1.2)%2);  // 壳中轻呼吸（帧3/4都是全壳）
      else col = Math.max(0, 3 - Math.floor(s.hideT/CR.emergeT*4));
    } else {
      const atking = (s.st === 'atk' || s.st === 'wind');
      imKey = atking ? 'crabAtk' : 'crab';
      im = IMG[imKey];
      nFrames = atking ? CR.atkFrames : CR.frames;
      col = s.st === 'wind' ? Math.min(1, Math.floor(s.wind/CR.windup*2))
        : s.st === 'atk' ? Math.min(5, Math.floor(s.atkT/CR.atkDur*6)) : s.frame;
    }
  } else {
    cfg = SL;
    const atking = (s.st === 'fly' || s.st === 'wind' || s.st === 'land');
    imKey = atking ? 'slimeAtk' : 'slime';
    im = IMG[imKey];
    nFrames = 5;
    col = s.st === 'wind' ? 0 : s.frame;
  }
  if(!im.ok) return;
  if(!cw) cw = cfg.cw;
  /* 第127轮：cfg.rows 优先（大蘑菇的行序和通用表不一样） */
  const row = (cfg.rows && cfg.rows[s.dir] != null) ? cfg.rows[s.dir] : (E.DIR_ROW[s.dir] || 0);
  const z = s.z || 0;
  const sx = s.x - cx + ox, sy = s.y - cy + oy;
  ctx.save();
  if(s.dead){
    const k = Math.min(1, s.deadT/0.5);
    ctx.globalAlpha = 1 - k;
    if(!s.boom){          // 自爆的松果不画压扁尸体（已经炸没了）
      ctx.translate(sx, sy);
      ctx.scale(1 + k*0.5, Math.max(0.05, 1 - k*0.7));
      ctx.translate(-sx, -sy);
    } else ctx.globalAlpha = 0;
  } else if(s.st === 'wind'){
    ctx.translate(Math.sin(s.wind*46)*1.2, 0);
  }
  ctx.globalAlpha *= (s.type === 'bigmush' ? 0.28 : 0.22);
  ctx.fillStyle = '#000';
  const shR = s.type === 'bigmush' ? 26 : s.type === 'crab' ? 13 : 10;
  const shY = s.type === 'bigmush' ? sy - 2 : sy + 1;
  const shRy = s.type === 'bigmush' ? 6.5 : 3.2;
  ctx.beginPath(); ctx.ellipse(sx, shY, shR*Math.max(0.5,1-z/50), shRy, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = s.dead ? (s.boom ? 0 : (1 - Math.min(1, s.deadT/0.5))) : 1;
  /* 第126/200轮：ds = 绘制缩放；大蘑菇走路表各朝向脚底高度按像素实测对齐，消除浮空感 */
  const ds = cfg.ds || 1;
  const dw = Math.round(cw*ds), dh = Math.round(cfg.ch*ds);
  const footY = (s.type === 'bigmush' && imKey === 'bigmush' && cfg.moveFeet && cfg.moveFeet[row] != null)
    ? cfg.moveFeet[row] : cfg.foot;
  const dx = Math.round(sx - dw/2), dy = Math.round(sy - footY*ds - z);
  E.smooth(true);
  ctx.drawImage(im, col*cw*RS, row*cfg.ch*RS, cw*RS, cfg.ch*RS,
    dx, dy, dw, dh);
  E.smooth(false);
  if(s.hurt > 0){
    const k = s.hurt/0.22;
    const white = k > 0.6;
    const ov = tintOf(imKey, im, white ? '#fff' : '#ff6a5a');
    ctx.globalAlpha = white ? 0.85 : k*0.9;
    E.smooth(true);
    ctx.drawImage(ov, col*cw*RS, row*cfg.ch*RS, cw*RS, cfg.ch*RS,
      dx, dy, dw, dh);
    E.smooth(false);
  }
  /* 松果引信：越接近爆炸闪红越快 + 膨胀感 */
  if(s.type === 'cone' && s.st === 'fuse' && !s.dead){
    const k = s.fuse / s.fuseMax;
    const freq = 4 + k*16;
    const on = Math.sin(s.fuse*freq*Math.PI) > 0;
    if(on){
      const ov = tintOf(imKey, im, '#ff4a3a');
      ctx.globalAlpha = 0.35 + k*0.45;
      E.smooth(true);
      ctx.drawImage(ov, col*cw*RS, row*cfg.ch*RS, cw*RS, cfg.ch*RS,
        dx, dy, dw, dh);
      E.smooth(false);
    }
    ctx.globalCompositeOperation = 'lighter';
    E.glowDot(sx, sy - 14, 12 + k*10, [255,90,60], (0.12 + k*0.3)*(on?1:0.4));
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  /* 第170轮：野怪攻击蓄力（wind）增加醒目红金预警星芒 + 地面威胁光圈，方便格挡/闪避 */
  if(!s.dead && s.st === 'wind'){
    const wf = 0.55 + 0.45 * Math.sin(ST.swordGlow * 28);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    /* 地面脉冲威胁圈 */
    const tr = (s.type === 'bigmush' ? 32 : 17) * (0.85 + 0.18 * wf);
    ctx.strokeStyle = 'rgba(255, 92, 110, ' + (0.42 + 0.35 * wf) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, tr, tr * 0.48, 0, 0, 7); ctx.stroke();
    /* 头顶/眼前红金危险闪星 ✦ */
    const gy2 = sy - cfg.foot * (cfg.ds || 1) * 0.72 - z;
    const sr = 5 + 3.5 * wf;
    E.glowDot(sx, gy2, sr * 2.2, [255, 110, 90], 0.55 * wf);
    ctx.fillStyle = 'rgba(255, 245, 220, ' + (0.85 * wf) + ')';
    ctx.fillRect(sx - sr, gy2 - 0.8, sr * 2, 1.6);
    ctx.fillRect(sx - 0.8, gy2 - sr, 1.6, sr * 2);
    ctx.restore();
  }
  /* 突进/冲刺攻击中补轻量风痕 */
  if(!s.dead && (s.st === 'dash' || s.st === 'rush' || (s.type === 'bigmush' && s.st === 'atk'))){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255, 210, 170, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(sx, sy - 10, 18, 8, 0, 0, 7); ctx.stroke();
    ctx.restore();
  }
  /* 缩壳无敌：淡青护罩呼吸微光 */
  if(s.type === 'crab' && s.st === 'shell'){
    ctx.globalCompositeOperation = 'lighter';
    E.glowDot(sx, sy - 14, 16 + Math.sin(ST.swordGlow*3)*2, [150,230,255], 0.16);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
  /* 第65轮（A1704）锁定标记：脚下流动虚线圈 + 身体四周旋转四箭头 + 名牌 */
  if(ST.lock === s && !s.dead){
    const gt = ST.swordGlow;
    const pop = ST.lockPop || 0;
    ctx.save();
    /* 脚下虚线圈（lineDash 流动） */
    ctx.translate(sx, sy + 1);
    ctx.scale(1, 0.42);
    ctx.setLineDash([4, 3]);
    ctx.lineDashOffset = -gt*14;
    ctx.strokeStyle = 'rgba(255,159,189,.9)';
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    /* 四箭头：绕身体中心旋转，锁定瞬间弹入放大 */
    const cy2 = sy - cfg.foot*(cfg.ds||1)*0.55 - z;
    const R = 15*(1 + pop*0.9) + Math.sin(gt*6)*1.2;
    ctx.save();
    ctx.translate(sx, cy2);
    ctx.lineJoin = 'round';
    for(let i=0;i<4;i++){
      ctx.save();
      ctx.rotate(gt*1.2 + i*Math.PI/2 + Math.PI/4);
      ctx.beginPath();
      ctx.moveTo(R-2, 0); ctx.lineTo(R+4.5, -3.6); ctx.lineTo(R+4.5, 3.6);
      ctx.closePath();
      ctx.lineWidth = 1.4; ctx.strokeStyle = '#5a3340'; ctx.stroke();
      ctx.fillStyle = '#ff9fbd'; ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    /* 名牌（奶油胶囊，血条上方） */
    const nm = mobName(s);
    ctx.font = '6px "NekoRound","Microsoft YaHei",sans-serif';
    const tw = ctx.measureText(nm).width + 7;
    const ny = sy - cfg.foot*(cfg.ds||1) - z - 17;
    ctx.fillStyle = '#fff6ec';
    ctx.strokeStyle = '#5a3340'; ctx.lineWidth = 1;
    ctx.beginPath();
    if(ctx.roundRect) ctx.roundRect(sx - tw/2, ny - 4.5, tw, 9, 4.5);
    else ctx.rect(sx - tw/2, ny - 4.5, tw, 9);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a3340';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(nm, sx, ny + 0.5);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  /* 第65轮（A1704）怪物血条：深棕描边 + 白残影慢退 + 颜色分级；
   * 受击后亮 3s，锁定目标常亮 */
  const barVis = ST.lock === s ? 1 : Math.min(1, s.barT || 0);
  if(!s.dead && barVis > 0 && s.st !== 'shell'){
    const bw = 24, bh = 3, bx = sx - bw/2, by = sy - cfg.foot - z - 7;
    const pk = Math.max(0, s.hp)/s.hpMax;
    const lk = Math.max(0, Math.min(1, (s.hpLag == null ? s.hp : s.hpLag)/s.hpMax));
    ctx.save();
    ctx.globalAlpha = barVis;
    ctx.fillStyle = '#5a3340';
    ctx.fillRect(bx-1.2, by-1.2, bw+2.4, bh+2.4);
    ctx.fillStyle = '#3a2430';
    ctx.fillRect(bx, by, bw, bh);
    if(lk > 0){ ctx.fillStyle = '#fff3d6'; ctx.fillRect(bx, by, bw*lk, bh); }
    if(pk > 0){
      ctx.fillStyle = pk > 0.5 ? '#7ee07a' : pk > 0.25 ? '#ffd25a' : '#ff6b7a';
      ctx.fillRect(bx, by, bw*pk, bh);
      if(bw*pk > 4){ ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(bx+1, by+0.5, bw*pk-2, 1); }
    }
    ctx.restore();
  }
}
function drawPlayerCombat(sx, sy){
  const ctx = E.ctx, RS = E.RS;
  /* 第64轮：破防动画（上下/左右两张 6帧2行表，按朝向选表选行） */
  if(ST.breakAnim){
    const ud = ST.breakAnim.dir === 'up' || ST.breakAnim.dir === 'down';
    const im = ud ? IMG.breakUD : IMG.breakLR;
    if(im.ok){
      const f = Math.min(5, Math.floor(ST.breakAnim.t/BREAK.dur*6));
      const row = ud ? (ST.breakAnim.dir === 'down' ? 0 : 1)
                     : (ST.breakAnim.dir === 'left' ? 0 : 1);
      if(ST.hurtT > 0 && ST.hurtT < 90 && Math.floor(ST.hurtT*14)%2 === 0) ctx.globalAlpha = 0.55;
      E.smooth(true);
      ctx.drawImage(im, f*GUARD.cw*RS, row*GUARD.ch*RS, GUARD.cw*RS, GUARD.ch*RS,
        Math.round(sx - GUARD.cw/2), Math.round(sy - GUARD.foot), GUARD.cw, GUARD.ch);
      E.smooth(false);
      ctx.globalAlpha = 1;
      return true;
    }
  }
  /* 第64轮：举盾（raise 播举盾表；hold 静止=举盾表末帧，移动=举盾移动表） */
  if(ST.guard){
    const g = ST.guard;
    const dir = E.W.p.dir;
    const ud = dir === 'up' || dir === 'down';
    let im, f, row;
    if(g.st === 'raise'){
      im = IMG.guard;
      f = Math.min(5, Math.floor(g.t/GUARD.raise*6));
      row = E.DIR_ROW[dir] || 0;
    } else if(E.W.p.moving){
      im = ud ? IMG.guardUD : IMG.guardLR;
      f = Math.floor(g.walkT)%6;
      row = ud ? (dir === 'down' ? 0 : 1) : (dir === 'left' ? 0 : 1);
    } else {
      im = IMG.guard;
      f = 5;
      row = E.DIR_ROW[dir] || 0;
    }
    if(im.ok){
      if(ST.hurtT > 0 && ST.hurtT < 90 && Math.floor(ST.hurtT*14)%2 === 0) ctx.globalAlpha = 0.55;
      E.smooth(true);
      ctx.drawImage(im, f*GUARD.cw*RS, row*GUARD.ch*RS, GUARD.cw*RS, GUARD.ch*RS,
        Math.round(sx - GUARD.cw/2), Math.round(sy - GUARD.foot), GUARD.cw, GUARD.ch);
      E.smooth(false);
      ctx.globalAlpha = 1;
      /* 盾面微光（提示防御生效方向） */
      if(g.st === 'hold'){
        const dv = DIRV[dir];
        ctx.globalCompositeOperation = 'lighter';
        E.glowDot(sx + dv[0]*13, sy - 20 + dv[1]*7, 9 + Math.sin(ST.swordGlow*3)*1.5,
                  [150,225,255], 0.12);
        ctx.globalCompositeOperation = 'source-over';
      }
      return true;
    }
  }
  if(ST.pull){
    const im = IMG.pull; if(!im.ok) return false;
    const f = Math.min(PULL.frames-1, Math.floor(ST.pull.t/PULL.dur*PULL.frames));
    const r = (f/6)|0, c = f%6;
    E.smooth(true);
    ctx.drawImage(im, c*PULL.cw*RS, r*PULL.ch*RS, PULL.cw*RS, PULL.ch*RS,
      Math.round(sx - PULL.cw/2), Math.round(sy - PULL.foot), PULL.cw, PULL.ch);
    E.smooth(false);
    return true;
  }
  if(ST.spin){
    const im = IMG.spin; if(!im.ok) return false;
    /* 第104轮：二段转 2 圈——帧序跑两轮（每圈 8 帧），一段仍是单轮 */
    const sp = ST.spin;
    const dur = sp.lv2 ? SPIN.dur2 : SPIN.dur;
    const cycles = sp.lv2 ? 2 : 1;
    const f = Math.min(SPIN.frames-1, Math.floor((sp.t/dur*cycles % 1)*SPIN.frames));
    const row = E.DIR_ROW[ST.spin.dir] || 0;
    E.smooth(true);
    ctx.drawImage(im, f*SPIN.cw*RS, row*SPIN.ch*RS, SPIN.cw*RS, SPIN.ch*RS,
      Math.round(sx - SPIN.cw/2), Math.round(sy - SPIN.foot), SPIN.cw, SPIN.ch);
    E.smooth(false);
    return true;
  }
  if(ST.atk){
    const im = IMG.atk; if(!im.ok) return false;
    const a = ST.atk, s = STEPS61[a.step];
    /* 5 帧表映射三段：wind=预备帧0，swing=挥砍帧1-3，rec=收招帧4。
     * 第62轮：帧数少，反手镜像帧序看着怪 → 三段统一正向帧序。 */
    let f;
    if(a.st === 'wind') f = 0;
    else if(a.st === 'swing'){
      const u = Math.min(0.999, a.t/s.swing);
      f = 1 + Math.floor(u*3);
    } else f = 4;
    const row = E.DIR_ROW[a.dir] || 0;
    E.smooth(true);
    ctx.drawImage(im, f*ATK.cw*RS, row*ATK.ch*RS, ATK.cw*RS, ATK.ch*RS,
      Math.round(sx - ATK.cw/2), Math.round(sy - ATK.foot), ATK.cw, ATK.ch);
    E.smooth(false);
    return true;
  }
  if(ST.charge){
    /* 第62轮：蓄力保持攻击表第 2 帧举剑姿势（随朝向换行），
     * 剑身叠青色呼吸辉光 → 光剑感（妖精参考截图）。 */
    const im = IMG.atk; if(!im.ok) return false;
    const row = E.DIR_ROW[E.W.p.dir] || 0;
    const dx = Math.round(sx - ATK.cw/2), dy = Math.round(sy - ATK.foot);
    /* 受击无敌闪烁沿用引擎同款节奏 */
    if(ST.hurtT > 0 && ST.hurtT < 90 && Math.floor(ST.hurtT*14)%2 === 0) ctx.globalAlpha = 0.45;
    E.smooth(true);
    ctx.drawImage(im, 1*ATK.cw*RS, row*ATK.ch*RS, ATK.cw*RS, ATK.ch*RS,
      dx, dy, ATK.cw, ATK.ch);
    E.smooth(false);
    drawSaberGlow(im, 1, row, dx, dy);
    ctx.globalAlpha = 1;
    return true;
  }
  return false;
}
/* 光剑辉光：预抠好的白青剑刃层（yuyi_saber_hd，与攻击表同规格）。
 * lighter 三层叠加：大范围淡晕 + 贴身亮晕 + 实心呼吸，蓄力越满越亮。
 * 不走运行时 getImageData —— file:// 下画布被污染读不回像素。 */
function drawSaberGlow(im, f, row, dx, dy){
  const sb = IMG.saber; if(!sb.ok) return;
  const ctx = E.ctx, RS = E.RS;
  const pulse = 0.5 + 0.5*Math.sin(ST.swordGlow*5.2);
  const k = ST.charge ? Math.min(1, ST.charge.t/SPIN.full) : 0;
  const sx = f*ATK.cw*RS, sy = row*ATK.ch*RS, sw = ATK.cw*RS, sh = ATK.ch*RS;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  E.smooth(true);
  ctx.globalAlpha = 0.14 + 0.08*pulse + k*0.10;
  ctx.drawImage(sb, sx, sy, sw, sh, dx-2.5, dy-2.5, ATK.cw+5, ATK.ch+5);
  ctx.globalAlpha = 0.22 + 0.12*pulse + k*0.16;
  ctx.drawImage(sb, sx, sy, sw, sh, dx-1, dy-1, ATK.cw+2, ATK.ch+2);
  ctx.globalAlpha = 0.28 + 0.20*pulse + k*0.18;
  ctx.drawImage(sb, sx, sy, sw, sh, dx, dy, ATK.cw, ATK.ch);
  E.smooth(false);
  ctx.restore();
}
/* 第81轮：石座 + 剑从「地面层」升格为画家算法参与者。
 * 原先整把剑画在 drawGround（所有角色之下），山洞2 站到座前
 * (628,660~696) 时角色头部会把剑刃中段吃掉，看着像剑穿过头顶。
 * 现在按「座底 y」参与排序：站座南侧（脚底 y > 座底）→ 人在剑前，合理；
 * 绕到座北侧 → 剑挡住人，也合理。深度取 sy+2，让脚底与座底同深时人仍在后。 */
function drawSwordProp(cx, cy, ox, oy){
  const S = swordScene(); if(!S) return;
  const ctx = E.ctx;
  const sx = S.swordAt[0] - cx + ox, sy = S.swordAt[1] - cy + oy;
  /* 第63轮：石座 28×14.7，剑体 17×49.3，剑尖插进座口 2px，
   * 整剑约 62 高（角色逻辑 48），与拔剑动画比例统一。
   * 拔剑动画帧自带石座 → 动画期间不画场景座（避免双座叠影）。 */
  if(!ST.pull && IMG.ped.ok){
    E.smooth(true);
    ctx.drawImage(IMG.ped, sx - 14, sy - 14.7, 28, 14.7);
    E.smooth(false);
  }
  /* 测试房拔完仍显示剑（可无限重拔）；正式场景（山洞2）拔走后只留空座 */
  const keepBlade = E.W.scene === 'swordtest' || !ST.sword;
  if(!ST.pull && keepBlade && IMG.blade.ok){
    const bob = Math.sin(ST.swordGlow*2.2)*0.5;
    const bw = 17, bh = 258/89*bw;            // ≈49.3
    E.smooth(true);
    ctx.drawImage(IMG.blade, sx - bw/2, sy - 12 - bh + bob, bw, bh);
    E.smooth(false);
    ctx.globalCompositeOperation = 'lighter';
    E.glowDot(sx, sy - 12 - bh*0.55 + bob, 8 + Math.sin(ST.swordGlow*2.2)*2, [140,240,255], 0.26);
    E.glowDot(sx, sy - 11 + bob, 6, [140,240,255], 0.20);
    ctx.globalCompositeOperation = 'source-over';
  }
}
/* 供引擎插入 renderList：世界 y 深度 + 绘制闭包；无石座的场景返回 null */
function swordActor(cx, cy, ox, oy){
  const S = swordScene(); if(!S) return null;
  return { y: S.swordAt[1] + 2, fy: S.swordAt[1],
           f: ()=> drawSwordProp(cx, cy, ox, oy) };
}
function drawGround(cx, cy, ox, oy){
  const ctx = E.ctx;
  /* 第63轮：草丛在 bg 之后、actors 之前铺底（草矮，角色踩上去盖住合理） */
  for(const b of ST.bushes) drawBush(b, cx, cy, ox, oy);
  /* 第64轮：地面旋转宝石 + 大师剑房测试道具 */
  drawPickups(cx, cy, ox, oy);
  if(ST.charge){
    /* 第61轮 A1687：6 段旋转弧 + 呼吸半径 + 蓄满青粉交替闪烁 + 白色外环。
     * 第104轮：二段蓄力光环再扩一圈（R 30→40）、转得更快、双星辉。 */
    const c = ST.charge;
    const k = Math.min(1, c.t/SPIN.full);
    const k2 = Math.max(0, Math.min(1, (c.t - SPIN.full)/(SPIN.full2 - SPIN.full)));
    const sx = E.W.p.x - cx + ox, sy = E.W.p.y - cy + oy - 1;
    const gt = ST.swordGlow;
    const col = c.full ? (Math.floor(gt*14)%2 ? CB : CA) : CA;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1, 0.55);
    const R = 30 + 10*k2;
    /* 内盘轻压暗（亮地板衬底） */
    const dim = ctx.createRadialGradient(0,0,R*0.2, 0,0,R);
    dim.addColorStop(0, 'rgba(24,40,66,' + (0.10 + k*0.14) + ')');
    dim.addColorStop(0.85, 'rgba(24,40,66,' + (0.08 + k*0.10) + ')');
    dim.addColorStop(1, 'rgba(24,40,66,0)');
    ctx.fillStyle = dim;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(0,0,0, 0,0,R);
    grad.addColorStop(0, E.lrgba(col, 0));
    grad.addColorStop(0.7, E.lrgba(col, 0.12*k + 0.04));
    grad.addColorStop(1, E.lrgba(col, 0.35*k + 0.08));
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
    ctx.lineCap = 'round';
    const rot = gt*(2 + k*10 + k2*6), rr = R*(0.85 + 0.05*Math.sin(gt*6));
    for(let i=0;i<6;i++){
      const a0 = rot + i*Math.PI/3;
      ctx.strokeStyle = E.lrgba(col, 0.35 + 0.5*k);
      ctx.lineWidth = 1.6 + 1.4*k + 0.6*k2;
      ctx.beginPath(); ctx.arc(0, 0, rr, a0, a0 + 0.5 + 0.4*k); ctx.stroke();
    }
    ctx.strokeStyle = E.lrgba([255,255,255], c.full ? 0.9 : 0.3*k);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.stroke();
    /* 二段进度外环（粉）：随 k2 闭合，闭合一圈 = 可以松手了 */
    if(k2 > 0){
      ctx.strokeStyle = E.lrgba(CB, 0.75);
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, R + 4, -Math.PI/2, -Math.PI/2 + k2*Math.PI*2); ctx.stroke();
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    /* 蓄满瞬间脚下白环扩散（在 update 里触发过一次，此处画剑尖星辉） */
    if(c.full){
      const gx = sx, gy = sy - 34;
      const s = (5 + 1.5*Math.sin(gt*20)) * (c.full2 ? 1.35 : 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      E.glowDot(gx, gy, s*1.6, Math.floor(gt*14)%2 ? CB : CA, 0.75);
      ctx.translate(gx, gy); ctx.rotate(gt*3);
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      diamond61(ctx, s*1.6, 1); ctx.rotate(Math.PI/2); diamond61(ctx, s*1.6, 1);
      /* 二段蓄满：左右再各挂一颗小星（一眼区别于一段） */
      if(c.full2){
        ctx.fillStyle = E.lrgba(CB, 0.9);
        ctx.save(); ctx.translate(-11, 4); ctx.rotate(-gt*4); diamond61(ctx, 4, 0.8); ctx.restore();
        ctx.save(); ctx.translate(11, 4); ctx.rotate(gt*4); diamond61(ctx, 4, 0.8); ctx.restore();
      }
      ctx.restore();
    }
  }
}
/* 第64轮：宝石（16帧旋转 + 浮动 + 同色微光）/ 道具（浮动 + 呼吸光圈） */
function drawPickups(cx, cy, ox, oy){
  const ctx = E.ctx, RS = E.RS;
  for(const g of ST.gems){
    const cfg = GEMS.find(x=>x.id===g.id);
    const im = IMG[cfg.img]; if(!im || !im.ok) continue;
    const sx = g.x - cx + ox, sy = g.y - cy + oy;
    const f = Math.floor(g.spin)%16;
    const r = (f/4)|0, c = f%4;
    const bob = Math.sin(g.t*2.4)*2;
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, 7, 2.4, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    E.smooth(true);
    ctx.drawImage(im, c*48*RS, r*48*RS, 48*RS, 48*RS,
      Math.round(sx - 12), Math.round(sy - 21 + bob), 24, 24);
    E.smooth(false);
    ctx.globalCompositeOperation = 'lighter';
    E.glowDot(sx, sy - 10 + bob, 10 + Math.sin(g.t*3)*2, cfg.col, 0.22);
    ctx.globalCompositeOperation = 'source-over';
  }
  for(const it of ST.roomItems){
    const cfg = ITEMS64.find(x=>x.id===it.id);
    const im = IMG[cfg.img]; if(!im || !im.ok) continue;
    const sx = it.x - cx + ox, sy = it.y - cy + oy;
    const bob = Math.sin(it.t*2.2)*2;
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, 8, 2.6, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    /* 呼吸光圈提示「这是个可捡的特殊道具」 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(sx, sy);
    ctx.scale(1, 0.5);
    ctx.strokeStyle = E.lrgba(cfg.col, 0.35 + 0.2*Math.sin(it.t*3));
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 13 + Math.sin(it.t*3)*1.5, 0, 7); ctx.stroke();
    ctx.restore();
    E.smooth(true);
    ctx.drawImage(im, Math.round(sx - cfg.w/2), Math.round(sy - cfg.h - 2 + bob), cfg.w, cfg.h);
    E.smooth(false);
    ctx.globalCompositeOperation = 'lighter';
    E.glowDot(sx, sy - cfg.h/2 - 2 + bob, 9, cfg.col, 0.18);
    ctx.globalCompositeOperation = 'source-over';
  }
}
/* 第64轮：敌方飞行物（泡泡/叶刃）与 C酱弹幕 */
function drawProjs(cx, cy, ox, oy){
  const ctx = E.ctx, RS = E.RS;
  for(const b of ST.projs){
    const sx = b.x - cx + ox, sy = b.y - cy + oy;
    if(b.kind === 'bubble'){
      const im = IMG.bubble; if(!im.ok) continue;
      let r, c;
      if(b.pop){ r = 2; c = Math.min(5, Math.floor(b.popT/BUB.popDur*6)); }
      else if(b.grow < 1){ r = 0; c = Math.min(5, Math.floor(b.grow*6)); }
      else { r = 1; c = Math.floor(b.t*6)%6; }
      /* 地面淡影（飘浮感） */
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.ellipse(sx, sy + 12, 5, 1.8, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 0.92;
      E.smooth(true);
      ctx.drawImage(im, c*BUB.cw*RS, r*BUB.ch*RS, BUB.cw*RS, BUB.ch*RS,
        Math.round(sx - BUB.cw/2), Math.round(sy - BUB.ch/2), BUB.cw, BUB.ch);
      E.smooth(false);
      ctx.globalAlpha = 1;
    } else {
      const im = IMG.leaf; if(!im.ok) continue;
      const f = Math.floor(b.spin)%8;
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.ellipse(sx, sy + 14, 5, 1.8, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      E.smooth(true);
      ctx.drawImage(im, f*LEAF.cw*RS, 0, LEAF.cw*RS, LEAF.ch*RS,
        Math.round(sx - LEAF.cw/2), Math.round(sy - LEAF.ch/2), LEAF.cw, LEAF.ch);
      E.smooth(false);
      /* 叶刃飞行拖尾微光 */
      ctx.globalCompositeOperation = 'lighter';
      E.glowDot(sx - b.vx*0.03, sy - b.vy*0.03, 6, [170,255,150], 0.15);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  /* C酱弹幕（自发光泪滴） */
  const bim = IMG.bullet;
  if(bim.ok) for(const b of ST.shots){
    const sx = b.x - cx + ox, sy = b.y - cy + oy;
    const row = E.DIR_ROW[b.dir] || 0;
    // 亮点沿弹速方向逐级收细，避免高速移动时看不清来向。
    ctx.save();
    ctx.translate(sx,sy); ctx.rotate(Math.atan2(b.vy,b.vx));
    ctx.fillStyle='#428ecb'; ctx.globalAlpha=.7;
    ctx.fillRect(-16,-1.5,14,3);
    ctx.fillStyle='#a8fff2'; ctx.fillRect(-19,-1,14,2);
    ctx.fillStyle='#fffbd6'; ctx.fillRect(-23,-1,2,2);
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    E.glowDot(sx, sy, 8, [120,235,255], 0.3);
    ctx.globalCompositeOperation = 'source-over';
    E.smooth(true);
    ctx.drawImage(bim, b.frame*SHOT.cw*RS, row*SHOT.ch*RS, SHOT.cw*RS, SHOT.ch*RS,
      Math.round(sx - SHOT.cw/2), Math.round(sy - SHOT.ch/2), SHOT.cw, SHOT.ch);
    E.smooth(false);
  }
}
function diamond61(ctx, l, w){
  ctx.beginPath();
  ctx.moveTo(-l, 0); ctx.lineTo(0, -w); ctx.lineTo(l, 0); ctx.lineTo(0, w);
  ctx.closePath(); ctx.fill();
}
/* 两个战斗场景共用弧面绘制，按人物前后分层。采样时间、半径仍由各自的攻击动作决定。 */
function drawSpinTrail(cx, cy, ox, oy, half){
  if(trail61.length < 2) return;
  const sx = E.W.p.x - cx + ox, sy = E.W.p.y - cy + oy - 10;
  drawBlade(E.ctx,trail61,ST.swordGlow,sx,sy,half);
}
function drawBlade(ctx,trail,gt,sx,sy,half){
  const low = window.NK_MOBILE_LOW;
  const band = (a0, a1, ra0, rb0, ra1, rb1, style) => {
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a0)*ra0, sy + Math.sin(a0)*ra0*0.55);
    ctx.lineTo(sx + Math.cos(a0)*rb0, sy + Math.sin(a0)*rb0*0.55);
    ctx.lineTo(sx + Math.cos(a1)*rb1, sy + Math.sin(a1)*rb1*0.55);
    ctx.lineTo(sx + Math.cos(a1)*ra1, sy + Math.sin(a1)*ra1*0.55);
    ctx.closePath(); ctx.fillStyle = style; ctx.fill();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for(let i=1;i<trail.length;i++){
    const s0 = trail[i-1], s1 = trail[i];
    if(s0.id !== s1.id) continue;
    const m = (s0.a + s1.a)/2;
    const front = Math.sin(m) > 0;
    if((half === 'front') !== front) continue;
    const k0 = Math.max(0, 1-(gt - s0.t)/s0.life);
    const k1 = Math.max(0, 1-(gt - s1.t)/s1.life);
    if(k1 <= 0) continue;
    const w0 = (s0.r1 - s0.r0)*k0*k0, w1 = (s1.r1 - s1.r0)*k1*k1;
    const col = s1.col;
    const edge = col[0]>200 ? [176,58,125] : [49,90,167];
    band(s0.a,s1.a,s0.r1-w0,s0.r1+1.5*k0,s1.r1-w1,s1.r1+1.5*k1,E.lrgba(edge,.62*k1));
    band(s0.a,s1.a,s0.r1-w0*.85,s0.r1,s1.r1-w1*.85,s1.r1,E.lrgba(col,.92*k1));
    band(s0.a,s1.a,s0.r1-w0*.24,s0.r1,s1.r1-w1*.24,s1.r1,E.lrgba([255,255,242],k1));
    if(!low && i%6===0){
      const r=s1.r1+3+(1-k1)*10;
      ctx.fillStyle=E.lrgba(col,k1);
      ctx.fillRect(Math.round(sx+Math.cos(m)*r),Math.round(sy+Math.sin(m)*r*.55),2,2);
    }
    if(i===trail.length-1 || trail[i+1].id!==s1.id){
      ctx.save();
      ctx.translate(sx+Math.cos(s1.a)*s1.r1,sy+Math.sin(s1.a)*s1.r1*.55);
      ctx.rotate(s1.a); ctx.scale(k1,k1);
      ctx.fillStyle=E.lrgba(col,k1); diamond61(ctx,8,2);
      ctx.rotate(Math.PI/2); ctx.fillStyle='#fffff1'; diamond61(ctx,6,1.6);
      ctx.restore();
    }
  }
  ctx.restore();
}
function drawFX(cx, cy, ox, oy){
  const ctx = E.ctx;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for(const a of ST.arcs){
    const k = a.t/a.dur;
    const sx = a.x - cx + ox, sy = a.y - cy + oy;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a.ang);
    ctx.scale(1, 0.62);
    const R = a.r * (0.8 + k*0.5);
    if(a.perfect){
      ctx.save();
      ctx.scale(1,1/.62);
      ctx.globalAlpha=1-k*k;
      ctx.globalCompositeOperation='source-over';
      ctx.strokeStyle='#ffe89b'; ctx.fillStyle='rgba(255,199,65,.23)'; ctx.lineWidth=1.6;
      ctx.beginPath();
      for(let j=0;j<6;j++){
        const t=j*Math.PI/3+k*.4;
        ctx.lineTo(Math.cos(t)*R*.78,Math.sin(t)*R*.78);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#fffbe5'; diamond61(ctx,9,2);
      ctx.rotate(Math.PI/2); diamond61(ctx,6,2);
      ctx.restore();
    }
    const al = (1-k) * (a.heavy ? 0.85 : 0.6);
    const grad = ctx.createRadialGradient(0,0,R*0.3, 0,0,R);
    grad.addColorStop(0, E.lrgba([255,255,255], 0));
    grad.addColorStop(0.72, E.lrgba([200,250,255], al*0.5));
    grad.addColorStop(0.92, E.lrgba([255,255,255], al));
    grad.addColorStop(1, E.lrgba([140,235,255], 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, R, -0.95, 0.95);
    ctx.arc(0, 0, R*0.55, 0.95, -0.95, true);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for(const p of ST.parts){
    const k = p.t/p.dur;
    const sx = p.x - cx + ox, sy = p.y - cy + oy;
    if(p.k === 'line'){
      const al = (1-k)*0.9;
      const vl = Math.hypot(p.vx, p.vy) || 1;
      const ux = p.vx/vl, uy = p.vy/vl;
      const L = p.len*(1-k*0.5);
      ctx.strokeStyle = E.lrgba(p.col, al);
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - ux*L, sy - uy*L);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    } else if(p.k === 'dust'){
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(196,178,150,' + ((1-k)*0.5) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, p.r*(1+k), 0, 7); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
    } else if(p.k === 'star'){
      const r = p.r*(0.6 + k*1.4), al = (1-k);
      E.glowDot(sx, sy, r*1.6, p.col, al*0.7);
      ctx.fillStyle = E.lrgba([255,255,255], al);
      ctx.fillRect(sx - r, sy - 0.8, r*2, 1.6);
      ctx.fillRect(sx - 0.8, sy - r, 1.6, r*2);
    } else if(p.k === 'mote'){
      E.glowDot(sx, sy, 3.2, p.col, (1-k)*0.8);
    } else if(p.k === 'shard'){
      /* 紫色菱形碎片（A1687），带旋转与重力，普通合成保持实色 */
      ctx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(p.rot);
      ctx.fillStyle = E.lrgba(p.col, 1-k);
      const s = p.r;
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s*0.6, 0); ctx.lineTo(0, s); ctx.lineTo(-s*0.6, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.globalCompositeOperation = 'lighter';
    }
  }
  for(const r of ST.rings){
    const k = r.t/r.dur;
    const e = 1 - Math.pow(1-k, 3);            // A1687 缓出扩散
    const R = r.r0 + (r.r1 - r.r0)*e;
    const sx = r.x - cx + ox, sy = r.y - cy + oy;
    ctx.strokeStyle = E.lrgba(r.col, (1-k)*0.85);
    ctx.lineWidth = (r.w || 2.5)*(1-k) + 0.5;
    ctx.beginPath(); ctx.ellipse(sx, sy, R, R*0.55, 0, 0, 7); ctx.stroke();
  }
  for(const b of ST.beams){
    const k = b.t/b.dur;
    const sx = b.x - cx + ox, sy = b.y - cy + oy;
    const al = k < 0.2 ? k/0.2 : 1-(k-0.2)/0.8;
    const H = 120, W2 = 7*(1-k*0.5);
    const grad = ctx.createLinearGradient(sx, sy - H, sx, sy);
    grad.addColorStop(0, E.lrgba([255,255,255], 0));
    grad.addColorStop(0.5, E.lrgba([220,250,255], al*0.85));
    grad.addColorStop(1, E.lrgba([255,255,255], al));
    ctx.fillStyle = grad;
    ctx.fillRect(sx - W2/2, sy - H, W2, H);
    E.glowDot(sx, sy - 6, 22*(1-k*0.4), [190,250,255], al*0.8);
  }
  ctx.restore();
  drawCoins(cx, cy, ox, oy);
  drawHearts(cx, cy, ox, oy);
  drawProjs(cx, cy, ox, oy);
  /* 第178轮：通用外部敌对目标的锁定准星（脚下流动虚线圈 + 旋转四箭头 + 名牌） */
  if(ST.lock && ST.lock.isExt && !ST.lock.dead){
    const s = ST.lock;
    const sx = s.x - cx + ox, sy = s.y - cy + oy, z = s.z || 0;
    const gt = ST.swordGlow, pop = ST.lockPop || 0;
    const foot = s.foot || 44;
    ctx.save();
    ctx.translate(sx, sy + 1);
    ctx.scale(1, 0.42);
    ctx.setLineDash([4, 3]);
    ctx.lineDashOffset = -gt * 14;
    ctx.strokeStyle = 'rgba(255,159,189,.9)';
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const cy2 = sy - foot * 0.52 - z;
    const R = 17 * (1 + pop * 0.9) + Math.sin(gt * 6) * 1.2;
    ctx.save();
    ctx.translate(sx, cy2);
    ctx.lineJoin = 'round';
    for(let i = 0; i < 4; i++){
      ctx.save();
      ctx.rotate(gt * 1.2 + i * Math.PI / 2 + Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(R - 2, 0); ctx.lineTo(R + 4.5, -3.6); ctx.lineTo(R + 4.5, 3.6);
      ctx.closePath();
      ctx.lineWidth = 1.4; ctx.strokeStyle = '#5a3340'; ctx.stroke();
      ctx.fillStyle = '#ff9fbd'; ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    const nm = mobName(s);
    ctx.save();
    ctx.font = '6px "NekoRound","Microsoft YaHei",sans-serif';
    const tw = ctx.measureText(nm).width + 8;
    const ny = sy - foot - z - 10;
    ctx.fillStyle = '#fff6ec';
    ctx.strokeStyle = '#5a3340'; ctx.lineWidth = 1;
    ctx.beginPath();
    if(ctx.roundRect) ctx.roundRect(sx - tw / 2, ny - 4.5, tw, 9, 4.5);
    else ctx.rect(sx - tw / 2, ny - 4.5, tw, 9);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a3340';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(nm, sx, ny + 0.5);
    ctx.restore();
  }
  /* 第65轮（A1704）：伤害数字改高分离屏层（drawPops），这里不再画 8px 灰字 */
  /* 第61轮：重击/蓄满/回旋收尾的全屏轻白闪；第65轮支持彩色（完美格挡金闪/受伤红闪） */
  if(ST.flashA > 0){
    const fc = ST.flashC || [255,255,255];
    ctx.fillStyle = 'rgba(' + fc[0] + ',' + fc[1] + ',' + fc[2] + ',' + ST.flashA.toFixed(3) + ')';
    ctx.fillRect(-8, -8, E.VW ? E.VW+16 : 496, E.VH ? E.VH+16 : 286);
    ST.flashC = null;
  }
}

/* ================= 第65轮（A1704）：高分辨率伤害数字层 =================
 * 独立 canvas 叠在游戏画布上（屏幕分辨率），文字描边渐变按真实像素画，
 * 不再被 480 逻辑画布放大糊掉。坐标 = 世界坐标 → 相机换算 → ×显示倍率。
 * 回弹：0.4→peak→1；往一侧飘 + 尾段上浮淡出；crit 金橙星芒 + 「暴击」小标；
 * 连击合并显示「N HIT」；block/perfect 带盾牌小图标。 */
let popCv = null, popCtx = null, popScale = 0;
function popLayer(){
  if(popCv) return popCv;
  const cv = document.getElementById('cv');
  if(!cv) return null;
  popCv = document.createElement('canvas');
  /* 第65轮黑屏修复：页面全局 canvas 规则带 background:#0a1420，
   * 这层若继承底色就是一块不透明黑布盖住整个游戏画布 → 必须显式透明 */
  popCv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:2;background:transparent;' +
    'width:' + (cv.style.width || '100%') + ';height:' + (cv.style.height || '100%');
  cv.parentNode.insertBefore(popCv, cv.nextSibling);
  popCtx = popCv.getContext('2d');
  return popCv;
}
function popResize(){
  const cv = document.getElementById('cv');
  if(!cv || !popCv) return;
  if(popCv.width !== cv.width || popCv.height !== cv.height){
    popCv.width = cv.width; popCv.height = cv.height;
  }
  popCv.style.width = cv.style.width || '100%';
  popCv.style.height = cv.style.height || '100%';
  popScale = cv.width / (E.VW || 480);
}
function popText(p){
  const v = typeof p.val === 'number' ? Math.round(p.val) : p.val;
  switch(p.kind){
    case 'heal': case 'coin': return '+' + v;
    case 'hurt': return '-' + v;
    case 'block': return '格挡';
    case 'perfect': return '完美格挡!';
    case 'miss': return 'MISS';
    case 'note': return p.txt;
    default: return String(v);
  }
}
function popStroke(g, txt, size, cols, tilt, a){
  g.save();
  if(tilt) g.rotate(tilt);
  g.globalAlpha = a;
  g.font = '900 ' + size + 'px ' + NUMS.font;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const w = g.measureText(txt).width;
  g.lineWidth = Math.max(1.5, size*0.26);
  g.strokeStyle = 'rgba(60,25,40,.45)';
  g.strokeText(txt, 0, size*0.07);
  g.strokeStyle = '#5a3340';
  g.strokeText(txt, 0, 0);
  const gr = g.createLinearGradient(0, -size*0.4, 0, size*0.4);
  gr.addColorStop(0, cols[0]); gr.addColorStop(0.35, cols[0]); gr.addColorStop(1, cols[1]);
  g.fillStyle = gr;
  g.fillText(txt, 0, 0);
  g.restore();
  return w;
}
function popBurst(g, r, col, a, rot){
  if(a <= 0) return;
  g.save();
  g.rotate(rot);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = a;
  g.fillStyle = col;
  g.beginPath();
  for(let i=0;i<16;i++){
    const an = i*Math.PI/8, rr = i%2 ? r*0.38 : r;
    g.lineTo(Math.cos(an)*rr, Math.sin(an)*rr);
  }
  g.closePath(); g.fill();
  g.restore();
}
function popShield(g, s, cols, a){
  g.save();
  g.globalAlpha = a; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(0,-s);
  g.quadraticCurveTo(s*0.5,-s*0.72, s*0.9,-s*0.8);
  g.quadraticCurveTo(s*0.95,s*0.25, 0,s);
  g.quadraticCurveTo(-s*0.95,s*0.25, -s*0.9,-s*0.8);
  g.quadraticCurveTo(-s*0.5,-s*0.72, 0,-s);
  g.closePath();
  const gr = g.createLinearGradient(0,-s,0,s);
  gr.addColorStop(0,cols[0]); gr.addColorStop(1,cols[1]);
  g.fillStyle = gr; g.fill();
  g.lineWidth = s*0.22; g.strokeStyle = '#5a3340'; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.8)';
  g.lineWidth = s*0.15; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-s*0.35,-s*0.45); g.lineTo(-s*0.35,s*0.2); g.stroke();
  g.restore();
}
function drawPops(cx, cy, ox, oy){
  if(!popLayer()) return;
  popResize();
  const g = popCtx, S = popScale || 2;
  g.setTransform(1,0,0,1,0,0);
  g.clearRect(0,0,popCv.width,popCv.height);
  if(!ST.floats.length) return;
  for(const p of ST.floats){
    const t = p.t;
    const k = Math.min(t/0.35, 1), e = 1 - Math.pow(1-k, 3);
    const fall = p.kind === 'miss';
    const fo = Math.max(0, t - (p.dur - 0.25));
    const a = fo > 0 ? Math.max(0, 1 - fo/0.25) : 1;
    const lx = p.x + p.dir*(fall ? 4 : 10)*e;
    const ly = p.y + (fall ? 12 : -26)*e - fo*30;
    const sx = (lx - cx + ox)*S, sy = (ly - cy + oy)*S;
    if(sx < -80*S || sx > popCv.width + 80*S || sy < -40*S || sy > popCv.height + 40*S) continue;
    const peak = p.kind === 'crit' ? 1.9 : p.kind === 'perfect' ? 1.7 : 1.45;
    let sc = t < 0.07 ? 0.4 + (peak-0.4)*t/0.07
           : t < 0.2 ? peak + (1-peak)*(t-0.07)/0.13 : 1;
    sc *= (1 + 0.45*(p.bump||0)) * (1 - 0.25*(1-a));
    const size = (NUMS.size[p.kind] || 10) * sc * S;
    const cols = p.kind === 'note' ? [p.col || '#fff', p.col || '#fff']
      : p.kind === 'coin' ? ['#fff6d8', p.col || '#ffd76a']
      : (NUMS.col[p.kind] || NUMS.col.normal);
    const tilt = p.kind === 'crit' ? -0.1 : 0;
    g.save();
    g.translate(sx, sy);
    if(p.kind === 'crit' && t < 0.35) popBurst(g, size*1.3, '#ffd25a', (1-t/0.35)*0.9*a, t*3);
    if(p.kind === 'perfect' && t < 0.5) popBurst(g, size*1.6, '#fff3a0', (1-t/0.5)*0.8, t*2);
    const tw = popStroke(g, popText(p), size, cols, tilt, a);
    if(p.kind === 'crit')
      { g.save(); g.translate(-tw*0.15, -size*0.72);
        popStroke(g, '暴击', size*0.36, ['#ffffff','#ff9fbd'], tilt, a); g.restore(); }
    if(p.hits > 1)
      { g.save(); g.translate(tw/2 + size*0.6, size*0.25);
        popStroke(g, p.hits + ' HIT', size*0.34, ['#ffffff','#ffd0e0'], 0, a); g.restore(); }
    if(p.kind === 'block' || p.kind === 'perfect')
      { g.save(); g.translate(-tw/2 - size*0.5, 0);
        popShield(g, size*0.42, cols, a); g.restore(); }
    g.restore();
  }
}

/* ================= 场景钩子 ================= */
/* 第81轮：石座不再只认测试房——凡场景表里带 swordAt 的都能拔。
 * 测试房（swordtest）保持「拔完还能再拔」方便反复看动画；
 * 正式场景（山洞2）拔走后剑就不在座上了，只剩空石座，不能重拔。 */
function swordScene(){
  const S = E.SCENES[E.W.scene];
  return (S && S.swordAt) ? S : null;
}
function nearSword(){
  if(ST.pull) return false;
  const S = swordScene(); if(!S) return false;
  if(E.W.scene !== 'swordtest' && ST.sword) return false;   // 正式场景拔过就没了
  const p = E.W.p, sx = S.swordAt[0], sy = S.swordAt[1];
  /* 座前一条带：左右 ±32，脚底 sy..sy+36。
   * 与第62轮测试房实测带 (x140~204 / y150~186) 完全等价，
   * 山洞2 石座 (628,660) 对应 x596~660 / y660~696，整片实测可走。 */
  return Math.abs(p.x - sx) < 32 && p.y > sy && p.y < sy + 36;
}
function onScene(key){
  ST.slimes.length = 0;
  ST.coins.length = 0; ST.bushes.length = 0; bushRespawns.length = 0;
  ST.hearts.length = 0;   /* 第107轮：换图清爱心 */
  ST.atk = ST.spin = ST.charge = ST.pull = null;
  ST.parts.length = 0; ST.arcs.length = 0; ST.rings.length = 0;
  ST.beams.length = 0; ST.floats.length = 0;
  trail61.length = 0; ST.comboT = 0; ST.flashA = 0;
  ST.hitstop = 0; ST.shake.t = 0; ST.zoom = 0;
  /* 第64轮清场 */
  ST.guard = null; ST.breakStun = 0; ST.breakAnim = null; ST.blockRecT = 0;
  ST.slow = 0; ST.flashC = null; ST.lockPop = 0;
  ST.projs.length = 0; ST.shots.length = 0; ST.lock = null;
  ST.gems.length = 0; ST.roomItems.length = 0;
  ST.battleUiT = 0; ST.peaceWarn = 0;   // 第82轮：换图回落生活UI
  if(key === 'battletest'){
    spawnMob('slime', 80, 140); spawnMob('mush', 264, 140); spawnMob('crab', 172, 100);
    /* 第64轮：4 新小怪各 1 只 */
    spawnMob('bat', 120, 90); spawnMob('cone', 240, 230);
    spawnMob('frog', 90, 230); spawnMob('pear', 250, 90);
    ST.respawn = 4;
    /* 草丛：绕地毯四角 + 墙边，4 种各至少一丛 */
    const bs = [[76,110],[268,110],[76,232],[268,232],[120,86],[224,86],[100,180],[246,180]];
    bs.forEach((p,i)=> spawnBush(p[0], p[1], i%4));
  }
  if(key === 'swordtest'){
    /* 试炼房也摆几丛草（试剑靶） */
    [[80,200],[264,200],[100,90],[244,90]].forEach((p,i)=> spawnBush(p[0], p[1], i%4));
    /* 第64轮：超载芯片 / 护盾手镯 测试道具（拾取后不再摆） */
    if(!E.ECO.overChip) spawnRoomItem('chip', 120, 150);
    if(!E.ECO.shieldBracelet) spawnRoomItem('shield', 224, 150);
    E.toast(ST.sword ? '测试期：站到座前按 J 可以反复拔剑看动画'
                     : '石座里插着一把光剑…站到座前按 J 试试');
  }
  /* ---- 第81轮：山洞2 —— 中央石座插大师剑，护盾手镯摆在右旁 ----
   * 剑座 (628,660)；手镯 (700,660) 在剑座右旁 72px，两点及中间
   * 整片 x560~718 / y620~716 逐格实测可走（tools/probe_r81.py）。
   * 已佩戴过就不再摆（同测试房规则，永久道具不重复发）。 */
  if(key === 'cave2'){
    if(!E.ECO.shieldBracelet) spawnRoomItem('shield', 700, 660);
  }
  /* ---- 第80轮：正式野外地图（map5 林间小径 / map6 山脚木屋）----
   * 草丛：大片草地上稀疏点缀（12 丛/图，4 种轮流），全部点位脚底圈
   *   + 周边 16px 余量实测可走，割了 18 秒原位补种（同测试房规则）。
   * 野怪：map5 土路上下各 3 只（史莱姆×2 + 蘑菇×1），只在自家草地上
   *   慢慢游动（见 roamUpdate），不追玩家；没拿到大师剑前也不伤人
   *   （hurtPlayer 里 ST.sword 门槛），符合「现在没有攻击手段，别靠近」。 */
  const F80 = FIELD80[key];
  if(F80){
    F80.bush.forEach((p,i)=> spawnBush(p[0], p[1], i%4));
    (F80.mobs||[]).forEach(m=>{
      const s = spawnMob(m[2], m[0], m[1]);
      s.roam = true; s.roamT = 1 + Math.random()*3; s.roamGo = 0;
      /* 第82轮：巡逻区（以出生点为家，leash 半径内活动）+ 激怒开关。
       * 表里第4位可覆写 leash；缺省 90。以后新怪照抄这三个字段即可。 */
      s.patrol = true; s.aggro = false; s.leash = m[3] || 90;
      /* 第125轮：幻想区域的怪没剑也咬人（F80.aggro） */
      if(F80.aggro) s.aggroAlways = true;
      /* 第103轮：表里第5位 'lake'=湖蛙——出生在湖面，游动圈限在水里 */
      if(m[4] === 'lake') s.lake = true;
    });
    /* 第103轮：map8 混编练手场——清光一波后 12s 补一波（只补到半数，
     * 给玩家喘息；重新进图按原表满编）。respawn103 存剩余点位循环用。 */
    if(F80.reinforce){ ST.reinforce103 = { t:F80.reinforce, spots:(F80.mobs||[]).slice() }; }
    else ST.reinforce103 = null;
  } else ST.reinforce103 = null;
}
/* 第80轮：野外点位表（tools/probe_r80.py 逐点实测，勿随手改坐标）
 * 第83轮：草放大一档后加密到 30 丛/图，点位由 tools/probe_r83_bush.py
 *   重新逐点实测生成（脚底圈可走 + 四周 20px 余量 + 两丛间距 ≥56px
 *   + 避开过图口/门口/野怪出生点）。改坐标请重跑那个脚本，别手填。 */
const FIELD80 = {
  /* ---- 第125轮：幻想区域（迷幻森林）----
   * 大蘑菇 ×2 + 蘑菇仔 ×3，摆在四条小径上（点位按红遮罩可走格实测）。
   * aggro:true —— 这里没剑也会主动咬人（幻想区域不是新手区）。 */
  fantasy1: {
    aggro: true,
    bush: [],
    /* 第126/200轮：大蘑菇退至林地内圈对角安全位（距四口均 ≥246px > 仇恨圈210px），避免进图秒吃一拳 */
    mobs: [[484,504,'bigmush',110],[848,820,'bigmush',110],
           [304,624,'mush',90],[1104,592,'mush',90],[416,820,'mush',90]]
  },
  /* ---- 第103轮：map7 双湖林地（点位由 tools/build_maps103.py 逐点实测）----
   * 上湖 3 蛙 + 下湖 3 蛙（出生点四周 26px 全水，游动不出湖）；
   * 右侧 4 晶石蟹（近战缩壳 → 教玩家用弹幕）；草 30 丛避湖避路。 */
  map7: {
    bush: [[204,564],[164,748],[172,844],[236,308],[356,532],[332,732],
           [292,996],[596,196],[492,212],[444,572],[572,692],[588,1004],
           [732,564],[660,732],[716,1012],[892,164],[924,316],[892,532],
           [972,708],[956,916],[1116,580],[1060,756],[268,492],[244,692],
           [548,500],[812,476],[1044,284],[1044,460],[860,692],[76,596]],
    /* 第104轮：右出口再加 2 只晶石蟹堵路（(1156,592)/(1164,672) 逐点实测可走）。
     * 卡土路两翼、leash 90 罩住整条出口路——但离 map8 回程落点 (1224,632)
     * 保持 70px+：贴落点放会在过图瞬间被钳击弹回右缘（r103 回归实测教训） */
    mobs: [[560,320,'frog',60,'lake'],[720,280,'frog',60,'lake'],[640,400,'frog',60,'lake'],
           [400,880,'frog',60,'lake'],[560,920,'frog',60,'lake'],[680,880,'frog',60,'lake'],
           [976,448,'crab'],[1040,336,'crab'],[992,672,'crab'],[1056,800,'crab'],
           [1156,592,'crab'],[1164,672,'crab']]
  },
  /* ---- 第103轮：map8 数据中心外围——混编 18 只（7 种全到齐），
   * 间距 ≥130 铺开整片草地；leash 收紧到 70 避免一拥而上，
   * 玩家沿路推进时逐群触发。清完 12s 补半波（reinforce）。 */
  map8: {
    bush: [[196,332],[108,508],[180,700],[164,836],[324,332],[404,532],
           [412,732],[356,932],[492,204],[524,372],[500,556],[548,708],
           [500,916],[780,172],[652,300],[644,532],[628,764],[652,900],
           [852,324],[868,548],[868,708],[844,956],[1084,628],[260,260],
           [228,500],[252,636],[460,300],[564,476],[420,860],[772,268]],
    mobs: [[384,240,'slime',70],[656,304,'mush',70],[848,208,'bat',70],
           [240,272,'pear',70],[480,336,'slime',70],[912,384,'crab',70],
           [192,400,'mush',70],[576,432,'cone',70],[432,464,'slime',70],
           [704,464,'bat',70],[288,496,'frog',70],[832,496,'mush',70],
           [528,560,'crab',70],[384,592,'slime',70],[656,592,'pear',70],
           [480,688,'cone',70],[304,704,'mush',70],[608,720,'slime',70]],
    reinforce: 12
  },
  map5: {
    /* 30 丛：林间空地均匀铺开，避开土路、树根与左右过图口 */
    bush: [[684,212],[316,228],[520,300],[760,330],[300,430],[950,430],
           [1116,452],[620,470],[188,516],[430,520],[880,540],[1132,596],
           [108,628],[284,628],[716,628],[988,628],[460,692],[844,692],
           [600,770],[188,772],[1132,772],[960,780],[330,800],[800,830],
           [560,860],[172,932],[332,964],[924,996],[540,1012],[700,1028]],
    mobs: [[400,350,'slime'],[620,320,'mush'],[840,380,'slime'],
           [420,880,'slime'],[640,900,'mush'],[860,860,'slime']]
  },
  map6: {
    bush: [[700,356],[844,372],[540,388],[420,430],[260,470],[950,480],
           [588,500],[780,500],[1132,548],[892,580],[316,612],[150,640],
           [1000,680],[844,692],[652,740],[204,756],[320,760],[1080,760],
           [492,788],[880,830],[280,850],[140,852],[748,852],[588,900],
           [950,900],[450,950],[316,964],[700,980],[844,1012],[588,1028]]
  }
};
/* 野外小怪「在周围游动」：以出生点为家，半径 46px 内随机挑目标慢走。
 * 不进追击/攻击状态机（roam 分支在 slimeUpdate 最前面拦下）。 */
function roamUpdate(s, dt){
  s.t += dt;
  s.roamT -= dt;
  const spd = s.type === 'mush' ? 20 : 16;
  if(s.roamGo > 0){
    s.roamGo -= dt;
    const dx = s.roamX - s.x, dy = s.roamY - s.y, d = Math.hypot(dx,dy);
    if(d > 1.5){
      const v = spd*dt;
      const nx = s.x + dx/d*v, ny = s.y + dy/d*v;
      if(!mobBlk(s, nx, s.y)) s.x = nx;
      if(!mobBlk(s, s.x, ny)) s.y = ny;
      faceTo(s, dx, dy);
      s.frame = s.type === 'mush' ? 1 + Math.floor(s.t*6)%4
                                  : Math.min(4, Math.floor(s.t*5)%4 + 1);
    } else s.roamGo = 0;
    if(s.roamGo <= 0) s.frame = 0;
    return;
  }
  s.frame = s.type === 'mush' ? (Math.floor(s.t*2)%2) : 0;
  if(s.roamT > 0) return;
  s.roamT = 2.4 + Math.random()*3.6;
  for(let i=0;i<8;i++){
    const a = Math.random()*6.28, r = 14 + Math.random()*32;
    const tx = s.homeX + Math.cos(a)*r, ty = s.homeY + Math.sin(a)*r*0.7;
    if(mobBlk(s, tx,ty)) continue;
    /* 第103轮：湖蛙游动圈限在水里（带 10px 余量，不贴岸探头） */
    if(s.lake && E.waterAt){
      let dry = false;
      for(const [dx,dy] of [[0,0],[-10,0],[10,0],[0,-8],[0,8]])
        if(!E.waterAt(tx+dx, ty+dy)){ dry = true; break; }
      if(dry) continue;
    }
    /* 别游到玩家脚边（保持「在周围游动」而不是贴脸） */
    if(Math.hypot(tx-E.W.p.x, ty-E.W.p.y) < 40) continue;
    s.roamX = tx; s.roamY = ty; s.roamGo = 1.2 + Math.random()*1.4;
    return;
  }
}

/* ================= 场景注入 ================= */
function install(){
  E.SCENES.swordtest = {
    title:'大师剑试炼之间', sub:'战斗测试 · 拔剑',
    bg:'../assets/rooms/swordtest_hd.webp', w:E.ROOM_W, h:E.ROOM_W, tod:'indoor',
    out:{to:'map2'}, swordAt:[172, 150]
  };
  E.SCENES.battletest = {
    title:'战斗练习场', sub:'战斗测试 · 史莱姆',
    bg:'../assets/rooms/battletest_hd.webp', w:E.ROOM_W, h:E.ROOM_W, tod:'indoor',
    out:{to:'map2'}
  };
  Object.assign(E.COLLIDE, COLLIDE_T60);
  Object.assign(E.ROOM_DOORS, ROOM_DOORS_T60);
  E.TOWN_EXITS.swordtest = [340, 120];
  /* 第66轮：battletest 从右上马路挪到 map2 上方第2个口（x 691-752 可行带），
   * 右上马路让给地图4。门口落点同步到第2口正下方。 */
  E.TOWN_EXITS.battletest = [722, 120];
  /* 第184轮（0.01 试玩版整理）：不再把 swordtest / battletest 测试房挂到 map2 上方路口，
   * 正式拔大师剑在山洞2（cave2），战斗在微风林道~永夜森林及双地牢完整体验。 */
  if(E.ECO.sword) ST.sword = true;
}

return {
  ST, IMG, init, install, update, onScene, canCombat, nearSword,
  /* 第82轮：生活区禁武 / 战斗UI / 野怪巡逻激怒 调试 */
  peaceZone, peaceDenied, battleTouch, PEACE82, mapW, mapH, FIELD80, MOB_CFG,
  startAttack, comboPress, startCharge, releaseCharge, startPull,
  drawGround, drawSwordProp, swordActor, drawSlime, drawPlayerCombat, drawSpinTrail, drawBlade, drawFX,
  /* 第65轮（A1704）：高分数字层 / 分类飘字 / 金属声 */
  drawPops, popNum, popLayer, popResize, mobName, NUMS,
  /* 第91轮：特效原语对外导出（科技地牢复用本体刀光/格挡/爆花，只增导出不改行为） */
  sparks, star, dust, chargeMote, hitBurst, blockFX, clangSfx, addFloat, shake,
  CA, CB, SHARD, ATK, STEPS61, GUARD, BREAK, DIRV, DIRANG,
  /* 第94轮：科技地牢接入「破防 / 蓄力回旋斩」——只增导出，不改本体行为。
   * SPIN/NUMS 是数值真值；startBreak/spinUpdate 让地牢复用同一套动作与特效；
   * spendStam/stamDenied/swept61/angDiff 是判定与体力口径，避免两边各写一份。 */
  SPIN, startBreak, spinUpdate, spendStam, stamDenied, swept61, angDiff, ding,
  /* 第104轮：隐藏绕圈键回旋（spinTap 记键 / spinCombo 验序列并出手）+ 二段真值 */
  spinTap104, spinCombo104, instantSpin104, spinSeqOk104, SPIN_SEQ104,
  /* 第105轮取证：蛙水陆两栖移动判定（mobBlk 水格豁免） */
  mobBlocked, mobBlk,
  /* 第106轮：安全复活点（室内门口→出生点→螺旋找可走点） */
  safeRevive,
  spawnSlime, spawnMob, spawnBush, dropCoins, cutBush, hurtSlime, sfx, COIN, BUSH,
  /* 第110轮（A1938）：光剑音效薄包装（地牢与本体共用同一份） */
  saber, saberStr,
  /* 第107轮：回血爱心（真值/掉落/更新）+ 成品音效表 */
  HEART, maybeDropHeart, heartUpdate, drawHearts, hpFrac107, SFX107,
  /* 第64轮 */
  startGuard, endGuard, tryGuard, fireShot, toggleLock, cycleLock,
  spawnGem, spawnRoomItem, applyGem, permCount, hasShield, hasChip,
  hurtPlayer, GEMS, ITEMS64, STAM, LOCK, SHOT, scaleDmg,
  /* 第109轮：碰撞伤害 / 格挡体力换算（黑魂中盾）——地牢共用同一份真值 */
  TOUCH, BLOCK, blockCost, touchUpdate,
  /* 第100轮：弹幕熟练度（等级/累计/当前冷却/加经验）——只增导出，0级行为不变 */
  SHOT_LV, shotLv, shotXp, shotCdNow, shotGain,
  get ready(){ return ready >= need; },
  get sword(){ return ST.sword; },
  set sword(v){ ST.sword = !!v; E.ECO.sword = !!v; E.ecoWrite(E.ECO); },
  /* 第62轮：蓄力不锁移动（25% 速度）；第64轮：举盾也不锁（引擎 60% 速度），
   * 破防硬直锁移动 */
  get busy(){ return !!(ST.atk || ST.spin || ST.pull || ST.breakStun > 0); },
  get slimes(){ return ST.slimes; }
};
})();
