/* ============================================================
 * 街角斗牌 · 共享数据层
 * 卡池 / 稀有度 / 存档 / 开包
 * cards.html 与 shop.html 都引用本文件
 * ============================================================ */

const RARITY = {
  common: { name:'普通', color:'#a9bccd', mint:3,  craft:15,  price:0 },
  rare:   { name:'稀有', color:'#7fb2ff', mint:8,  craft:40,  price:0 },
  epic:   { name:'史诗', color:'#c98bff', mint:20, craft:100, price:0 },
  /* 第40轮：传说 —— 专属金框卡面，开包 3%，合成 300，玩家一副卡组最多 2 张 */
  legend: { name:'传说', color:'#ffb84d', mint:50, craft:300, price:0 }
};

/* 关键词说明（卡面下方显示短句，悬浮显示完整说明） */
const KW = {
  taunt:     { short:'守护',  full:'敌方必须先攻击它' },
  charge:    { short:'疾驰',  full:'上场即可攻击，可打英雄' },
  rush:      { short:'突袭',  full:'上场那一回合即可攻击随从，但不能打英雄；自己的下个回合开始就能正常打英雄了' },
  stealth:   { short:'潜行',  full:'攻击前无法被主动指定为目标（对手点不到、也选不了它）；代价是群体法术和随机效果照样能打到它' },
  shield:    { short:'圣盾',  full:'免疫下一次伤害' },
  windfury:  { short:'风怒',  full:'每回合可攻击两次' },
  /* 第78轮：剧毒是「致死」而不是「打光当前血」，受击成长补的那 1 血也救不回来 */
  poison:    { short:'剧毒',  full:'对随从造成任何伤害就将其消灭（受击成长临时补的血也救不回来；圣盾、无敌、复生仍能挡）' },
  lifesteal: { short:'吸血',  full:'造成伤害时为自己回复等量生命' },
  reborn:    { short:'复生',  full:'首次死亡后以 1 点生命复活（攻击力保留，圣盾/潜行不保留）' },
  spellDmg:  { short:'法伤+1', full:'你的法术伤害 +1' },
  frozen:    { short:'冻结',  full:'被冻结的随从跳过下一次攻击机会：轮到它的回合时解冻，但那一回合不能攻击' },
  /* 第40轮新关键词 */
  invincible:{ short:'无敌',  full:'真·无敌：免疫一切伤害、消灭和法术效果（沉默/冻结也无效，敌我都一样）。代价是 8 费顶费——对策是速杀英雄，或用圣盾守护随从喂刀拖时间' },
  megaTaunt: { short:'超级嘲讽', full:'它在场时，敌方的一切攻击和单体法术（不论伤害还是治疗）都只能以它为目标' },
  spellImmune:{ short:'扰魔', full:'免疫一切法术效果，不论敌我：单体法术不能指定它，群体法术也跳过它' }
};

/* 通用机制词条：悬停详情里逐条展开 */
const MECH = {
  battlecry:   { name:'战吼',   full:'从手牌打出这张随从时立即触发一次的效果（被召唤上场不触发）' },
  deathrattle: { name:'亡语',   full:'这个随从死亡时触发的效果' },
  combo:       { name:'连击',   full:'本回合你已经打出过其它牌时，这张牌获得额外加成' },
  endTurn:     { name:'回合结束', full:'在你的回合结束时触发（点「结束回合」那一刻）' },
  weapon:      { name:'武器',   full:'装备后你的英雄获得攻击力，每回合可以亲自攻击一次；每次攻击消耗 1 点耐久，耐久归零武器碎裂。同一时间只能装备一把，换新的会顶掉旧的' },
  field:       { name:'场地',   full:'摆在场地槽里的持续效果，不占随从位、不能攻击也不会被攻击；同一时间只能有一张，打出新的会顶掉旧的' },
  token:       { name:'衍生牌', full:'由其它卡牌效果临时生成，不在卡池里，开包和卡组编辑都不会出现' }
};

/* ================= 卡池 =================
 * kind: 'unit'(默认) | 'spell' | 'weapon' | 'field'
 * kw: 关键词数组
 * battlecry:   dmg1 | draw1 | freeze | heal3 | giveBento | giveGoods | giveCoffee
 *              | buffAll11 | healAll2 | dmgAll1
 * deathrattle: summon11 | dmgFace1 | draw1
 * endTurn:     selfAtk1 | randHp1 | healHero1 | draw1
 * combo:       {atk,hp} 本回合已出过牌时的额外加成
 * spell:       dmg1 | heal4 | heal2 | draw1 | draw2 | freeze | mana1
 *              | buff11 | buff22 | healAll2 | aoe1 | freezeAll | buffAll11
 * weapon:      {atk,dur}   field: {field:'garden'}
 * target:      需要拖/点选目标的法术
 *              any=任意单位或英雄 / enemy=敌方单位或英雄 / friendlyUnit=友方随从
 */
const CARDS = [
  /* ---- 普通 ---- */
  { id:'clerk',   name:'店员',   cost:1, atk:1, hp:2, c:'#8fd3ff', rarity:'common', battlecry:'giveBento', d:'' },
  { id:'student', name:'学生',   cost:1, atk:1, hp:3, c:'#a8c4ff', rarity:'common', d:'' },
  { id:'cat',     name:'流浪猫', cost:1, atk:2, hp:1, c:'#ffa8c0', rarity:'common', endTurn:'selfAtk1', d:'' },
  { id:'courier', name:'快递猫', cost:1, atk:2, hp:1, c:'#9ff0c0', rarity:'common', kw:['charge'], d:'' },
  { id:'orange',  name:'小橙',   cost:2, atk:2, hp:3, c:'#ffb07a', rarity:'common', d:'' },
  { id:'gray',    name:'灰灰',   cost:2, atk:3, hp:2, c:'#b9a6d6', rarity:'common', d:'' },
  { id:'vendor',  name:'摊主',   cost:2, atk:2, hp:2, c:'#ffc08a', rarity:'common', battlecry:'giveGoods', d:'' },
  { id:'mech',    name:'修理工', cost:2, atk:2, hp:2, c:'#ffd27a', rarity:'common', endTurn:'randHp1', d:'' },
  { id:'barista', name:'咖啡师', cost:3, atk:3, hp:3, c:'#c8a2ff', rarity:'common', battlecry:'giveCoffee', d:'' },
  { id:'nurse',   name:'护士',   cost:3, atk:2, hp:5, c:'#ffb0c8', rarity:'common', endTurn:'healHurt1', d:'' },
  { id:'claw',    name:'猫爪',   cost:1, spell:'dmg1', target:'any', c:'#7a5299', rarity:'common', d:'' },
  { id:'cocoa',   name:'热可可', cost:2, spell:'heal4', target:'any', c:'#7a5299', rarity:'common', d:'' },
  /* 第39轮：卡面1 第一排 */
  { id:'berry',   name:'草莓猫', cost:1, atk:1, hp:2, c:'#ffc2d4', rarity:'common', battlecry:'heal3', d:'' },
  { id:'nap',     name:'打盹猫', cost:1, atk:1, hp:2, c:'#e8cfe0', rarity:'common', kw:['taunt'], d:'' },
  { id:'candy',   name:'星星糖', cost:1, spell:'buff11', target:'friendlyUnit', c:'#ffc8ea', rarity:'common', d:'' },
  { id:'pudding', name:'天使布丁', cost:2, atk:2, hp:2, c:'#ffe0a8', rarity:'common', kw:['reborn'], d:'' },

  /* ---- 稀有 ---- */
  { id:'bouncer', name:'保安猫', cost:2, atk:1, hp:4, c:'#9ad6c8', rarity:'rare', kw:['taunt'], d:'' },
  { id:'skater',  name:'滑板猫', cost:2, atk:3, hp:1, c:'#ff9a6a', rarity:'rare', kw:['rush'], d:'' },
  { id:'shadow',  name:'影猫',   cost:2, atk:3, hp:2, c:'#8b7fb8', rarity:'rare', kw:['stealth'], d:'' },
  { id:'glass',   name:'玻璃猫', cost:3, atk:2, hp:3, c:'#a8e0f0', rarity:'rare', kw:['shield'], d:'' },
  { id:'twin',    name:'双尾猫', cost:3, atk:2, hp:3, c:'#ffc0d8', rarity:'rare', kw:['windfury'], d:'' },
  { id:'viper',   name:'毒舌猫', cost:2, atk:1, hp:2, c:'#b9e07a', rarity:'rare', kw:['poison'], d:'' },
  { id:'night',   name:'夜行猫', cost:3, atk:3, hp:2, c:'#6f7fc4', rarity:'rare', kw:['lifesteal'], d:'' },
  { id:'worker',  name:'打工人', cost:2, atk:2, hp:2, c:'#d6c2a2', rarity:'rare', battlecry:'dmg1', d:'' },
  { id:'ghost',   name:'幽灵猫', cost:3, atk:2, hp:2, c:'#c8d8f0', rarity:'rare', deathrattle:'summon11', d:'' },
  { id:'idol',    name:'街头艺人', cost:2, atk:2, hp:2, c:'#ffb3e6', rarity:'rare', combo:{atk:2,hp:2}, d:'' },
  { id:'coffee',  name:'黑咖啡', cost:3, spell:'draw2', c:'#7a5299', rarity:'rare', d:'' },
  { id:'freeze',  name:'冰冻贴纸', cost:1, spell:'freeze', target:'enemy', c:'#7a5299', rarity:'rare', d:'' },
  /* 第39轮：卡面1 第二排 + 法杖 */
  { id:'basket',  name:'篮中兔', cost:2, atk:0, hp:6, c:'#ffd9e2', rarity:'rare', kw:['taunt'], endTurn:'healHero1', d:'' },
  { id:'shroom',  name:'蘑菇精', cost:2, atk:2, hp:2, c:'#f7bcd0', rarity:'rare', deathrattle:'draw1', d:'' },
  { id:'lotus',   name:'水晶莲', cost:2, spell:'healAll2', c:'#c9b6ff', rarity:'rare', d:'' },
  { id:'tome',    name:'月光书', cost:2, spell:'draw1spell', c:'#b9c8ff', rarity:'rare', d:'' },
  { id:'wand',    name:'星光法杖', cost:3, kind:'weapon', weapon:{atk:2,dur:3}, spellDmg:1, c:'#cdb4ff', rarity:'rare', d:'' },
  /* 第39轮：补两张群体法术（原来一张 AOE / 群 buff 都没有） */
  { id:'lullaby', name:'安眠曲',   cost:2, spell:'freezeAll',  c:'#c8b4f0', rarity:'rare', d:'' },
  { id:'feast',   name:'街角小宴', cost:3, spell:'buffAll12',  c:'#ffd0b0', rarity:'rare', d:'' },

  /* ---- 史诗 ---- */
  { id:'roly',   name:'不倒翁',   cost:3, atk:2, hp:3, c:'#ffd98a', rarity:'epic', kw:['reborn'], d:'' },
  { id:'fridge', name:'冰箱猫',   cost:2, atk:1, hp:3, c:'#a8d8f0', rarity:'epic', battlecry:'freeze', d:'' },
  { id:'book',   name:'书虫',     cost:2, atk:1, hp:3, c:'#c8b48a', rarity:'epic', kw:['spellDmg'], d:'' },
  { id:'big',    name:'大橘',     cost:4, atk:3, hp:6, c:'#ffb46a', rarity:'epic', kw:['taunt'], d:'' },
  /* 第76轮：原来只奶英雄 3 血，被同费的东裕完爆 → 改成指定任意单位回 6 */
  { id:'chef',   name:'主厨',     cost:4, atk:4, hp:4, c:'#ff9ec4', rarity:'epic', battlecry:'heal6', d:'' },
  { id:'blade',  name:'剪刀猫',   cost:4, atk:4, hp:3, c:'#9fb0ff', rarity:'epic', kw:['charge'], d:'' },
  /* 第39轮：卡面1 第三排 */
  { id:'phoenix', name:'白羽凰', cost:5, atk:4, hp:4, c:'#cfe4ff', rarity:'epic', kw:['reborn','lifesteal'], d:'' },
  { id:'garden',  name:'花庭秘境', cost:3, kind:'field', field:'garden', c:'#bfe8d0', rarity:'epic', d:'' },
  { id:'crown',   name:'水晶王冠', cost:4, kind:'weapon', weapon:{atk:3,dur:2}, battlecry:'buffAll11', c:'#d8c8ff', rarity:'epic', d:'' },

  /* ---- 第40轮：卡面4 十二角色（0xx 系列） ---- */
  /* 第76轮：回满太强 → 改成所有我方单位（含英雄）各治疗 3 */
  { id:'touyu',   name:'东裕',   cost:4, atk:3, hp:4, c:'#b9a0e8', rarity:'epic', battlecry:'healAll3', d:'' },
  { id:'nijine',  name:'虹音',   cost:3, atk:3, hp:3, c:'#ffd9ec', rarity:'epic', endTurn:'others111', d:'' },
  /* 第76轮：噬魂改成能吸到生命上限后强度上来了，身材 2/5 → 1/4：
     打 4 攻以上直接同归，打 4 攻以下的高血随从才能慢慢养大 */
  { id:'sakura',  name:'樱花',   cost:4, atk:1, hp:4, c:'#ffc0d8', rarity:'epic', kw:['poison'], harvest:true, d:'' },
  { id:'yui2',    name:'结衣',   cost:5, atk:3, hp:6, c:'#ff9ec4', rarity:'epic', kw:['taunt'], hitGrow:true, d:'' },
  { id:'whale',   name:'鲸鱼喵', cost:4, atk:4, hp:5, c:'#ffb4d0', rarity:'epic', kw:['stealth'], restealth:true, d:'' },
  { id:'yiyi',    name:'依依',   cost:4, atk:2, hp:5, c:'#a8d8ff', rarity:'epic', dodge:true, endTurn:'randHeal13', d:'' },
  /* 第122轮：拉斯蒂改版 —— 4 费 1/6，守护 + 扰魔，战吼随机沉默一个敌方随从。
   * 她不抢节奏，只安静地把对面最麻烦的那个按下去，然后替大家挡刀。
   * （扰魔：免疫一切法术效果，连沉默/冻结都吃不到，只能用随从换。） */
  { id:'lasty',   name:'拉斯蒂', cost:4, atk:1, hp:6, c:'#f0d8bc', rarity:'epic', kw:['taunt','spellImmune'], battlecry:'silenceRandom', d:'' },

  /* ---- 第40轮：传说 ---- */
  { id:'ruri',    name:'琉璃',   cost:5, atk:3, hp:4, c:'#9fc8ff', rarity:'legend', battlecry:'giveGoodsAll', d:'' },
  { id:'minai',   name:'眠奈',   cost:5, atk:6, hp:7, c:'#ffe0a8', rarity:'legend', sleep:2, d:'' },
  { id:'yousei',  name:'妖精桑', cost:8, atk:8, hp:8, c:'#ffd0e0', rarity:'legend', kw:['invincible'], battlecry:'winIn3', d:'' },
  { id:'fuzhu',   name:'夫诸',   cost:3, atk:2, hp:4, c:'#bfe8e0', rarity:'legend', endTurn:'randBattlecry', d:'' },
  /* 第122轮：琳 8 攻太强 → 7 攻（其余不变：风怒 + 突袭 + 无伤冲锋） */
  { id:'rin',     name:'琳',     cost:7, atk:7, hp:6, c:'#ffe89a', rarity:'legend', kw:['windfury','rush'], noRetal:true, d:'' },
  { id:'sophia',  name:'索菲娅', cost:5, atk:3, hp:5, c:'#e0b8ff', rarity:'legend', endTurn:'spellDmg2', d:'' },
  { id:'drw',     name:'w博士',  cost:8, atk:8, hp:8, c:'#c8d8ff', rarity:'legend', kw:['shield','reborn','megaTaunt'], d:'' },
  { id:'devcat',  name:'开发猫猫', cost:6, atk:2, hp:4, c:'#bcd8ff', rarity:'legend', kw:['stealth'], endTurn:'randBuff33', d:'' },
  { id:'darkcat', name:'黑化开发猫猫', cost:8, atk:10, hp:10, c:'#8b6fc8', rarity:'legend', kw:['spellImmune'], wipeAll:true, battlecry:'apocalypse', d:'' },
  { id:'vortex',  name:'毁灭旋涡', cost:6, spell:'destroyAll', c:'#7a5299', rarity:'legend', d:'' },

  /* ---- 第40轮：新法术（稀有） ---- */
  { id:'meteor',  name:'陨石术',   cost:4, spell:'dmg5', target:'any', c:'#ff9a5a', rarity:'rare', d:'' },
  { id:'arcmiss', name:'魔法连弹', cost:2, spell:'missiles3', c:'#9a8cff', rarity:'rare', d:'' },
  { id:'arcburst',name:'奥术爆发', cost:2, spell:'arcane1', c:'#8cb4ff', rarity:'rare', d:'' },

  /* ---- 第41轮：平衡补丁（5 张新卡，卡面待猫猫交稿，先用 emoji 主视觉） ---- */
  { id:'erase',   name:'橡皮擦',   cost:5, spell:'destroyOne', target:'enemyUnit', c:'#f0a8b8', rarity:'epic', d:'' },
  { id:'storm',   name:'墨雨',     cost:4, spell:'aoe2', c:'#7a8cd0', rarity:'rare', d:'' },
  { id:'hush',    name:'噤声贴纸', cost:2, spell:'silence', target:'unit', c:'#c8c0d8', rarity:'rare', d:'' },
  { id:'postcat', name:'邮差猫',   cost:2, atk:1, hp:1, c:'#a8e0c8', rarity:'common', battlecry:'draw1', d:'' },
  { id:'grow',    name:'魔力蓄积', cost:2, spell:'ramp', c:'#b8a0e0', rarity:'rare', d:'' },

  /* ---- 第42轮：圣盾守护对策墙（卡面待猫猫交稿，先用 emoji 主视觉） ---- */
  { id:'bulwark', name:'圣盾壁垒', cost:4, atk:3, hp:3, c:'#a8c8e8', rarity:'epic', kw:['shield','taunt'], d:'' }
];

/* 第40轮：随从专属被动（写在卡上，mkUnit 会带到场上） */
const TRAIT_TEXT = {
  sleep:     ['睡眠',       '上场后睡眠 2 个回合：期间无法主动攻击（可以照常挡刀）。睡眠结束时对所有敌方角色造成 3 点伤害'],
  harvest:   ['噬魂',       '它攻击消灭一个随从时，继承那个随从的攻击力，以及「猎物原血量 − 自己攻击力」的生命值（剧毒多扣的那部分不算；加到自己身上，生命上限同时提高）'],
  hitGrow:   ['受击成长',   '每次受到攻击时先获得 +1/+1（生命上限同时提高）再结算伤害，可能因此活下来；但剧毒是致死效果，成长补的血挡不住'],
  restealth: ['回潜',       '攻击后重新获得潜行'],
  noRetal:   ['无伤冲锋',   '主动攻击时不受任何伤害（不吃反击，也不吃剧毒）'],
  dodge:     ['闪避',       '受到攻击时有 50% 概率完全不受伤害']
};

/* 第39轮：衍生牌（token）—— 只由战吼生成，不进卡池 */
const BENTO = {
  id:'bento', name:'便当', cost:1, spell:'heal2', target:'any',
  c:'#ffd9a8', rarity:'common', token:true, d:''
};
/* 摊主战吼的「随机商品牌」候选（第40轮：星星糖也算商品） */
const GOODS_CARDS = ['cocoa','coffee','freeze','candy'];

/* 第38轮：幸运币 —— 后手补偿，0 费，用掉回复 1 点法力（可超出本回合上限）。
 * 不进卡池：开包 / 卡册 / 组牌 / AI 组牌都不会出现，只在开局发给后手那一方。 */
const LUCKY_COIN = {
  id:'luckycoin', name:'幸运币', cost:0, spell:'mana1',
  c:'#e8b64c', rarity:'common', token:true, d:''
};

/* 第40轮：幽灵猫亡语的猫崽 —— 有专属画稿的衍生牌，同样不进卡池 */
const SPRITE = {
  id:'sprite', name:'猫崽', cost:0, atk:1, hp:1,
  c:'#e8d8ff', rarity:'common', token:true, d:''
};

const CARD_BY_ID = {};
for(const c of CARDS) CARD_BY_ID[c.id] = c;
CARD_BY_ID[LUCKY_COIN.id] = LUCKY_COIN;   // 认得它（渲染/查表），但不在 CARDS 里
CARD_BY_ID[BENTO.id] = BENTO;
CARD_BY_ID[SPRITE.id] = SPRITE;

/* 牌的类型：随从 / 法术 / 武器 / 场地。老数据只写了 spell 字段，这里统一兜底 */
function cardKind(c){
  if(!c) return 'unit';
  if(c.kind) return c.kind;
  return c.spell ? 'spell' : 'unit';
}
function isMinion(c){ return cardKind(c) === 'unit'; }

/* ================= 卡面插画 =================
 * 有画稿的卡：assets/cards/art/<id>.webp（卡面2/3.webp 切出来的，已按卡窗比例裁好）
 * 没有的走程序化渐变 + 首字兜底
 */
const CARD_ART = [
  /* 卡面2 */
  'clerk','student','cat','courier','vendor','mech','barista','nurse',
  'claw','cocoa','bouncer','skater',
  /* 卡面3 */
  'shadow','glass','twin','viper','night','worker','ghost','idol',
  'coffee','freeze','roly','fridge',
  /* 卡面4（第28轮补） */
  'book',
  /* 第28轮夜补（猫猫逐张交付） */
  'orange',
  'gray',
  'big',
  'chef',
  'blade',
  /* 卡面1（第39轮补，12 张） */
  'berry','nap','candy','pudding',
  'basket','shroom','lotus','tome',
  'wand','phoenix','garden','crown',
  /* 第40轮：卡面4 十二角色 */
  'ruri','minai','touyu','yousei',
  'nijine','sakura','yui2','whale',
  'fuzhu','rin','sophia','yiyi',
  /* 第81轮：拉斯蒂（素材库没有整幅卡面稿，用本人半身立绘合成的插画） */
  'lasty',
  /* 第40轮：单图新卡 + 重画的书虫/猫崽 + 交稿的安眠曲/街角小宴 */
  'drw','devcat','darkcat','vortex',
  'meteor','arcmiss','arcburst',
  'lullaby','feast','sprite',
  'erase',
  'storm',
  'hush',
  'postcat',
  'grow',
  'bulwark',
  /* 第44轮：便当 / 幸运币 衍生牌也有真卡面了（猫猫交稿） */
  'bento',
  'luckycoin'
];
const ART_SET = Object.create(null);
for(const id of CARD_ART) ART_SET[id] = 1;
function artPath(id){ return ART_SET[id] ? '../assets/cards/art/' + id + '.webp' : null; }

/* ================= 效果文案（第39轮统一） =================
 * 每条效果 = { tag:分类标签, short:卡面短句, full:悬停完整说明 }
 * 卡面只显示 short（挤得下），悬停浮窗按 tag 分组展开 full。
 */
const BC_TEXT = {
  dmg1:      ['战吼：1 点伤害',  '战吼：选择一个敌方角色（随从或英雄）造成 1 点伤害。潜行的随从不能被选；敌方有超级嘲讽时只能选它'],
  draw1:     ['战吼：抽 1 张',   '战吼：从你的牌库抽 1 张牌（牌库空了会受疲劳伤害）'],
  freeze:    ['战吼：冻结 1 个', '战吼：冻结敌方攻击力最高的随从，使它跳过下一次攻击机会'],
  heal3:     ['战吼：奶 3',      '战吼：为你的英雄回复 3 点生命（上限 30）'],
  /* 第76轮 */
  heal6:     ['战吼：奶 6',      '战吼：选择任意一个角色（敌我随从或英雄）回复 6 点生命。随从不超生命上限，英雄上限 30'],
  healAll3:  ['战吼：全员奶 3',  '战吼：为所有友方角色（你的英雄和全部友方随从）各回复 3 点生命'],
  heal2:     ['战吼：奶 2',      '战吼：为你的英雄回复 2 点生命（上限 30）'],
  giveBento: ['战吼：给便当',    '战吼：将一张 1 费「便当」置入你的手牌。便当：为任意一个单位或英雄回复 2 点生命，拖动到目标上使用'],
  giveGoods: ['战吼：随机商品',  '战吼：随机将一张商品牌置入你的手牌（热可可 / 黑咖啡 / 冰冻贴纸 / 星星糖 四者之一）'],
  giveCoffee:['战吼：给黑咖啡',  '战吼：将一张「黑咖啡」置入你的手牌。黑咖啡：3 费，抽 2 张牌'],
  buffAll11: ['战吼：全体 +1/+1','战吼：使你场上所有其它随从获得 +1/+1'],
  healAll2:  ['战吼：全员奶 2',  '战吼：为所有友方角色回复 2 点生命'],
  dmgAll1:   ['战吼：全体 1 伤', '战吼：对所有敌方随从造成 1 点伤害'],
  /* 第40轮 */
  giveGoodsAll:['战吼：全套商品','战吼：将热可可 / 黑咖啡 / 冰冻贴纸 / 星星糖各一张置入你的手牌，这四张牌的费用各 -1（最低 0 费）'],
  winIn3:    ['战吼：4 回合后胜','战吼：开始倒数 4 个回合（敌方回合结束也计 1 次，对手共有 2 个回合应对），倒数结束时你直接赢得对局。倒数期间它离场则取消'],
  apocalypse:['战吼：毁灭一切',  '战吼：摧毁场上所有其他随从（无敌的除外），丢弃你的全部手牌并摧毁你的牌库——从下回合起开始承受疲劳伤害。它自己不会被毁灭类效果摧毁'],
  /* 第122轮：拉斯蒂 */
  silenceRandom:['战吼：随机沉默','战吼：随机挑一个敌方随从沉默——剥掉它的关键词/战吼/亡语/回合末效果。随机是无视潜行的：对面只剩一个潜行随从时，100% 就是它；扰魔/无敌是真免疫，会跳过']
};
const DR_TEXT = {
  summon11: ['亡语：召唤 1/1', '亡语：死亡时召唤一个 1/1 的猫崽'],
  dmgFace1: ['亡语：打脸 1',   '亡语：死亡时对敌方英雄造成 1 点伤害'],
  draw1:    ['亡语：抽 1 张',  '亡语：死亡时从你的牌库抽 1 张牌']
};
const ET_TEXT = {
  selfAtk1:  ['回合末：+1 攻',   '在你的回合结束时，这个随从获得 +1 攻击力（可以无限累积）'],
  randHp1:   ['回合末：随机 +1 血','在你的回合结束时，随机一个友方随从获得 +1 生命上限并回复 1 点生命'],
  healHero1: ['回合末：回 1 血',  '在你的回合结束时，为你的英雄回复 1 点生命'],
  healHurt1: ['回合末：奶受伤者', '在你的回合结束时，随机一个受伤的友方单位（随从或英雄）回复 1 点生命；没有受伤的就什么都不发生'],
  draw1:     ['回合末：抽 1 张',  '在你的回合结束时，从你的牌库抽 1 张牌'],
  /* 第40轮 */
  others111: ['回合末：全体 +1/+1','在你的回合结束时，其他友方随从各获得 +1/+1 并回复 1 点生命'],
  randHeal13:['回合末：奶 1~3',  '在你的回合结束时，随机一个受伤的友方单位（随从或英雄）回复 1~3 点生命'],
  randBattlecry:['回合末：随机战吼','在你的回合结束时，随机触发一个友方随从的战吼（以它的名义结算；传说随从的战吼太危险，不会被触发；没有可触发的战吼就什么都不发生）'],
  spellDmg2: ['回合末：法伤 +2',  '在你的回合结束时，你获得永久的法术伤害 +2（可以无限累积，它离场后依然保留）'],
  randBuff33:['回合末：随机 +3/+3','在你的回合结束时，随机一个友方随从获得 +3/+3（生命上限同时提高）']
};
const SP_TEXT = {
  dmg1:     ['1 点伤害',        '对任意一个单位或英雄造成 1 点伤害（受法术伤害加成）。拖动到目标上使用'],
  heal4:    ['回复 4 点',       '为任意一个单位或英雄回复 4 点生命（随从不超过其生命上限，英雄不超过 30）。拖动到目标上使用'],
  heal2:    ['回复 2 点',       '为任意一个单位或英雄回复 2 点生命（随从不超过其生命上限，英雄不超过 30）。拖动到目标上使用，敌方也可以被治疗'],
  draw2:    ['抽 2 张',         '从你的牌库抽 2 张牌。手牌上限 8 张，超出的牌会被丢掉'],
  draw1:    ['抽 1 张',         '从你的牌库抽 1 张牌'],
  draw1spell:['抽 1 · 法术再抽 1','从你的牌库抽 1 张牌；如果抽到的不是随从牌（法术 / 武器 / 场地都算），再额外抽 1 张'],
  freeze:   ['冻结 / 已冻 4 伤', '冻结一个敌方单位，使它跳过下一次攻击机会；如果目标已经被冻结，改为对它造成 4 点伤害。拖动到目标上使用'],
  mana1:    ['+1 法力',         '本回合获得 1 点额外法力，可以超出本回合上限（最多 9 点）'],
  buff11:   ['友方随从 +1/+1',  '使一个友方随从获得 +1/+1（生命上限同时提高）。拖动到目标上使用'],
  buff22:   ['友方随从 +2/+2',  '使一个友方随从获得 +2/+2（生命上限同时提高）。拖动到目标上使用'],
  healAll2: ['全员奶 2',        '为你的英雄和所有友方随从各回复 2 点生命'],
  aoe1:     ['敌方全体 1 伤',   '对所有敌方随从造成 1 点伤害（受法术伤害加成）'],
  freezeAll:['冻结全部敌人',     '冻结所有敌方随从，使它们各跳过下一次攻击机会（已经冻结的不会额外受伤）'],
  buffAll11:['全体 +1/+1',      '使你场上所有随从获得 +1/+1（生命上限同时提高）'],
  /* 第40轮 */
  buffAll12:['全体 +1/+2',      '使你场上所有随从获得 +1/+2（生命上限同时提高）'],
  dmg5:     ['5 点伤害',        '对任意一个单位或英雄造成 5 点法术伤害（受法术伤害加成）。拖动到目标上使用'],
  missiles3:['随机 3×1 伤',     '随机对敌方目标造成 3 次 1 点法术伤害，每次目标独立随机（敌方随从和英雄都可能被打中；随机无视潜行，潜行随从照样会挨打，只有扰魔的随从免疫；受法术伤害加成）'],
  arcane1:  ['敌方全体 1 伤',   '对所有敌方角色（随从和英雄）造成 1 点法术伤害（受法术伤害加成；扰魔的随从不吃）'],
  destroyAll:['毁灭全场随从',   '摧毁场上所有随从（敌我都算，触发亡语）。无敌的随从和黑化开发猫猫不吃这个效果'],
  /* 第41轮 */
  destroyOne:['消灭敌方随从',   '消灭一个敌方随从（触发亡语；复生会以 1 血复活一次）。无视守护和圣盾，但无敌/扰魔的随从不吃，潜行的不能被指定。拖动到目标上使用'],
  aoe2:     ['敌方随从 2 伤',   '对所有敌方随从造成 2 点法术伤害（受法术伤害加成；不打英雄，潜行的也吃，扰魔的不吃）'],
  silence:  ['沉默 1 个随从',   '移除一个随从的所有关键词、战吼、亡语、回合末效果和专属被动（圣盾/潜行/睡眠/胜利倒数等一并移除），已强化的属性保留。敌我随从都可以选（无敌和扰魔的不吃——无敌连沉默都免疫，潜行的敌方随从不能被指定）。拖动到目标上使用'],
  ramp:     ['法力上限 +1',     '永久获得 1 点法力上限（最多 8），不返还可用法力——花 2 费把下个回合的水晶提前存进来；上限已满时只返还 1 点本回合法力']
};
const FIELD_TEXT = {
  garden: ['回合末：全员回 1', '场地：在你的回合结束时，为你的英雄和所有友方随从各回复 1 点生命。同一时间只能存在一张场地牌']
};

/* ================= 第39轮：无画稿牌的程序化卡面 =================
 * 便当 / 幸运币是衍生牌，永远不进卡池也不会有猫娘画稿；
 * 安眠曲 / 街角小宴是补法术缺口加的，暂时也没画稿。
 * 这几张统一用 emoji 当主视觉，别落到「紫底 + 一个✦」的兜底。
 * 后续猫猫交了稿，只要把 id 加进 CARD_ART 就会自动改用真插画。 */
const CARD_GLYPH = {
  bento:   { e:'\uD83C\uDF71', bg:'radial-gradient(circle at 42% 30%,#ffe6bd,#c98b52 88%)' },
  /* 第41轮：5 张新卡先用 emoji 主视觉，交稿后加进 CARD_ART 即自动换真插画 */
  erase:   { e:'\uD83E\uDDFD', bg:'radial-gradient(circle at 42% 30%,#ffd6de,#b06a80 88%)' },
  storm:   { e:'\uD83C\uDF27\uFE0F', bg:'radial-gradient(circle at 42% 30%,#aab8e8,#3d4a7a 88%)' },
  hush:    { e:'\uD83E\uDD2B', bg:'radial-gradient(circle at 42% 30%,#e0d8ec,#7a6f92 88%)' },
  postcat: { e:'\uD83D\uDCEE', bg:'radial-gradient(circle at 42% 30%,#c8ecd8,#5a9a78 88%)' },
  grow:    { e:'\uD83D\uDD2E', bg:'radial-gradient(circle at 42% 30%,#d8c8f0,#6a4a9a 88%)' },
  /* 第42轮：圣盾守护对策墙 */
  bulwark: { e:'\uD83D\uDEE1\uFE0F', bg:'radial-gradient(circle at 42% 30%,#d0e4f8,#4a6a9a 88%)' }
};

/* 第40轮：传说卡用专属金框；其余用普通粉框 */
function framePath(c){
  return (c && c.rarity === 'legend') ? '../assets/cards/face_legend.webp'
                                      : '../assets/cards/face.webp';
}

/* 卡面下方显示的短句（第122轮重排）：
 * 之前把所有效果用「·」串成一条，长牌（比如守护+扰魔+战吼）会一路挤成一行、
 * 字号被压到看不清。现在按「本体（关键词/属性）」「触发（战吼/亡语）」「回合末」
 * 分成最多三行，每行只放同类信息，行内仍然用「·」。
 * 卡面 .txt 是 white-space:pre-line，所以这里的 \n 真的会换行。 */
function cardText(c){
  const lead = [], trig = [], tick = [];
  if(c.kw) for(const k of c.kw) lead.push(KW[k] ? KW[k].short : k);
  if(c.sleep) lead.push('睡眠 ' + c.sleep);
  if(c.harvest) lead.push(TRAIT_TEXT.harvest[0]);
  if(c.hitGrow) lead.push(TRAIT_TEXT.hitGrow[0]);
  if(c.restealth) lead.push(TRAIT_TEXT.restealth[0]);
  if(c.noRetal) lead.push(TRAIT_TEXT.noRetal[0]);
  if(c.dodge) lead.push(TRAIT_TEXT.dodge[0]);
  if(c.kind === 'weapon' && c.weapon) lead.push('武器 ' + c.weapon.atk + '/' + c.weapon.dur);
  if(c.spellDmg) lead.push('法伤+' + c.spellDmg);
  if(c.field && FIELD_TEXT[c.field]) lead.push(FIELD_TEXT[c.field][0]);
  if(c.spell && SP_TEXT[c.spell]) lead.push(SP_TEXT[c.spell][0]);
  if(c.battlecry && BC_TEXT[c.battlecry]) trig.push(BC_TEXT[c.battlecry][0]);
  if(c.deathrattle && DR_TEXT[c.deathrattle]) trig.push(DR_TEXT[c.deathrattle][0]);
  if(c.combo) trig.push('连击：额外 +' + c.combo.atk + '/+' + c.combo.hp);
  if(c.endTurn && ET_TEXT[c.endTurn]) tick.push(ET_TEXT[c.endTurn][0]);
  return [lead, trig, tick].filter(a => a.length).map(a => a.join(' · ')).join('\n');
}

/* 悬停详情：返回 [{tag, text}]，逐条完整解释 */
function cardDetail(c){
  const out = [];
  const kind = c.kind || (c.spell ? 'spell' : 'unit');
  if(kind === 'weapon'){
    out.push({ tag:'武器', text:MECH.weapon.full });
    if(c.weapon) out.push({ tag:'数值', text:'攻击力 ' + c.weapon.atk + ' · 耐久 ' + c.weapon.dur + '（可攻击 ' + c.weapon.dur + ' 次）' });
  } else if(kind === 'field'){
    out.push({ tag:'场地', text:MECH.field.full });
  } else if(kind === 'spell'){
    out.push({ tag:'法术', text:'使用后立刻结算，然后进入弃牌堆，不会留在场上' + (c.target ? '。需要指定目标：按住这张牌拖到目标上松手' : '') });
  } else {
    out.push({ tag:'随从', text:'上场后留在战场，可以攻击。刚上场的那个回合不能攻击（疾驰 / 突袭除外）' });
  }
  if(c.spellDmg) out.push({ tag:'法伤+' + c.spellDmg, text:'装备期间你的法术伤害 +' + c.spellDmg });
  if(c.battlecry && BC_TEXT[c.battlecry]) out.push({ tag:'战吼', text:BC_TEXT[c.battlecry][1] });
  if(c.deathrattle && DR_TEXT[c.deathrattle]) out.push({ tag:'亡语', text:DR_TEXT[c.deathrattle][1] });
  if(c.endTurn && ET_TEXT[c.endTurn]) out.push({ tag:'回合结束', text:ET_TEXT[c.endTurn][1] });
  if(c.combo) out.push({ tag:'连击', text:'本回合你已经打出过其它牌时，这张牌额外获得 +' + c.combo.atk + '/+' + c.combo.hp });
  if(c.field && FIELD_TEXT[c.field]) out.push({ tag:'场地效果', text:FIELD_TEXT[c.field][1] });
  if(c.spell && SP_TEXT[c.spell]) out.push({ tag:'效果', text:SP_TEXT[c.spell][1] });
  if(c.kw) for(const k of c.kw){
    const w = KW[k];
    if(w) out.push({ tag:w.short, text:w.full });
  }
  /* 第40轮：专属被动逐条展开 */
  if(c.sleep) out.push({ tag:'睡眠(' + c.sleep + ')', text:TRAIT_TEXT.sleep[1] });
  for(const k of ['harvest','hitGrow','restealth','noRetal','dodge']){
    if(c[k]) out.push({ tag:TRAIT_TEXT[k][0], text:TRAIT_TEXT[k][1] });
  }
  if(c.token) out.push({ tag:'衍生牌', text:MECH.token.full });
  return out;
}

/* 场上随从的当前状态说明（冻结 / 圣盾已破 / 复生已用等） */
function unitStateDetail(u){
  const out = [];
  if(u.silenced) out.push({ tag:'已沉默', text:'所有关键词和效果已被移除，只剩当前身材；已强化的属性保留' });
  if(u.frozen) out.push({ tag:'冻结', text:KW.frozen.full });
  if(u.sleepLeft > 0) out.push({ tag:'睡眠中', text:'还剩 ' + u.sleepLeft + ' 个回合醒来，期间无法主动攻击；醒来时对所有敌方角色造成 3 点伤害' });
  if(u.winCount != null) out.push({ tag:'胜利倒数', text:'还剩 ' + u.winCount + ' 个回合结束（敌我都算）就直接赢得对局；它离场则取消' });
  /* 第122轮：解冻那一回合 —— 以前完全没提示，看起来像「莫名其妙不能攻击」 */
  if(u.thawed) out.push({ tag:'刚解冻', text:'它上一回合被冻结，回合开始时解冻了；解冻的这一回合不能攻击（同一回合攻击次数已作废），下个回合恢复正常' });
  if(u.sick && !u.canAttack && !(u.sleepLeft > 0)) out.push({ tag:'刚上场', text:'这个随从本回合刚上场，还不能攻击' });
  /* 第76轮：突袭刚上场那一回合的打脸限制 */
  if(u.rushFaceLock && (u.kw || []).indexOf('rush') >= 0)
    out.push({ tag:'突袭待命', text:'刚上场这回合只能攻击随从，不能打英雄；你的下个回合开始就可以打英雄了' });
  if(u.rebornUsed) out.push({ tag:'复生已用', text:'这张卡的复生已经触发过，再死一次就真的离场了' });
  if(u.shield) out.push({ tag:'圣盾未破', text:'下一次受到的伤害会被完全免疫' });
  if(u.stealth) out.push({ tag:'潜行中', text:'攻击之前无法被敌方指定为目标（群体伤害仍能打到）' });
  if(u.spellDmgBonus > 0) out.push({ tag:'法伤+' + u.spellDmgBonus, text:'索菲娅累积的永久法术伤害 +' + u.spellDmgBonus });
  if(u.buffed) out.push({ tag:'已强化', text:'当前 ' + u.atk + '/' + u.hp + '，基础 ' + u.baseAtk + '/' + u.baseHp + '（生命上限 ' + u.maxHp + '）' });
  return out;
}

/* ================= 存档 ================= */
const SAVE_KEY = 'neko_cards_v1';
const PACK_PRICE = 60;          // 第43轮：卡池变大，卡包降价 100→60
const WIN_COIN = 50, LOSE_COIN = 20;   // 第69轮回滚：保持原值
const PITY_EPIC = 10;

function defaultSave(){
  const owned = {};
  // 新手包：所有普通卡各 2 张 + 3 张起手稀有（守护 / 突袭 / 潜行各一）
  for(const c of CARDS){
    if(c.rarity === 'common') owned[c.id] = 2;
  }
  for(const id of ['bouncer','skater','shadow']) owned[id] = 1;
  return { v:1, coins: 150, mint: 0, owned, pity: 0, packs: 0, wins: 0, plays: 0, diff: 2, deck: null };
}

let _mem = null;
function loadSave(){
  if(_mem) return _mem;
  let s = null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if(raw) s = JSON.parse(raw);
  } catch(e) { /* file:// 下可能被禁，退回内存 */ }
  if(!s || s.v !== 1 || !s.owned) s = defaultSave();
  /* 第108轮兜底：本体（city_town）与卡牌页共用 neko_cards_v1 —— 本体只关心
   * 金币/饱食/HP 这些经济字段，它的 ecoLoad 默认档写的是 owned:{}。
   * 于是「先在本体玩一会儿（ecoWrite 落盘）→ 再进卡牌页」时，这里读到的
   * owned 是空对象（v===1 且 owned 存在，旧判断认它有效），autoDeck 一张也
   * 组不出来，牌库只剩 2 张、起手抽 2 张。
   * 现在补一道：owned 一张卡都没有 = 从没开过卡包的新号，补发新手包。
   * 只补收藏，不动金币/难度/牌库偏好，已有收藏的玩家完全不受影响。 */
  if(!Object.keys(s.owned || {}).some(k => (s.owned[k] || 0) > 0)){
    const fresh = defaultSave();
    s.owned = fresh.owned;
    if(!Array.isArray(s.deck) || !s.deck.length) s.deck = null;
    writeSave(s);
  }
  _mem = s;
  return s;
}
function writeSave(s){
  _mem = s;
  if(typeof window!=='undefined' && window.NekoSave) return window.NekoSave.settle({eco:s});
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); return true; } catch(e) { return false; }
}
function resetSave(){
  _mem = defaultSave();
  try { localStorage.removeItem(SAVE_KEY); } catch(e) {}
  return _mem;
}

function ownedCount(save, id){ return save.owned[id] || 0; }

/* 已拥有多少种（用于图鉴进度） */
function ownedKinds(save){
  let n = 0;
  for(const c of CARDS) if(save.owned[c.id]) n++;
  return n;
}

/* ================= 开包 =================
 * 5 张：前 3 张普通偏多，第 4 张保底稀有+，第 5 张随机（含史诗）
 * 10 包没出史诗 → 保底一张史诗
 */
function rollRarity(min){
  const r = Math.random();
  /* 第40轮：任何一张牌都有 3% 概率升成传说 */
  if(r < 0.03) return 'legend';
  if(min === 'rare') return r < 0.74 ? 'rare' : 'epic';
  if(r < 0.70) return 'common';
  if(r < 0.94) return 'rare';
  return 'epic';
}
function pickCard(rarity){
  const pool = CARDS.filter(c=>c.rarity === rarity);
  return pool[Math.floor(Math.random()*pool.length)];
}

/* 第43轮：买包不再立刻开——买只是把包放进背包；拆包走 openOwnedPack（不扣金币）。
 * openPack 保留「扣钱+开包」语义供测试/旧调用兼容。 */
function openPack(save){
  save.coins -= PACK_PRICE;
  return openOwnedPack(save);
}
function openOwnedPack(save,persist=true){
  save.packs++;
  save.pity++;
  const out = [];
  const forceEpic = save.pity >= PITY_EPIC;
  for(let i=0;i<5;i++){
    let rar;
    if(i < 3) rar = rollRarity('common');
    else if(i === 3) rar = rollRarity('rare');
    else rar = rollRarity('common');
    if(forceEpic && i === 4) rar = 'epic';
    if(i === 4 && !forceEpic && rar === 'common') rar = 'rare';   // 每包至少两张不普通
    const card = pickCard(rar);
    const isNew = !save.owned[card.id];
    if(isNew) save.owned[card.id] = 1;
    else {
      save.owned[card.id]++;
      save.mint += RARITY[card.rarity].mint;
    }
    if(card.rarity === 'epic' || card.rarity === 'legend') save.pity = 0;
    out.push({ card, isNew, dup: !isNew });
  }
  if(persist) writeSave(save);
  return out;
}

/* 合成：用猫薄荷换一张指定卡 */
function craftCard(save, id){
  const c = CARD_BY_ID[id];
  if(!c) return false;
  if(save.owned[id]) return false;
  const cost = RARITY[c.rarity].craft;
  if(save.mint < cost) return false;
  save.mint -= cost;
  save.owned[id] = 1;
  writeSave(save);
  return true;
}

/* ================= 组牌 =================
 * 第40轮：一副 20 张；普通/稀有最多 2 张，史诗 1 张，传说单卡 1 张且全卡组最多 2 张
 */
const DECK_SIZE = 20;
const LEGEND_CAP = 2;
function deckCap(card){ return (card.rarity === 'epic' || card.rarity === 'legend') ? 1 : 2; }

/* 按拥有情况自动组一副 20 张：按费用曲线铺
 * 第39轮：武器 / 场地各最多 1 张（同时只能存在一张，塞多了浪费）
 * 第40轮：费用上限 8，曲线拉长；传说最多 2 张 */
function autoDeck(save){
  const owned = CARDS.filter(c => (save.owned[c.id] || 0) > 0);
  const byCost = {};
  for(const c of owned) (byCost[c.cost] = byCost[c.cost] || []).push(c);

  const out = [], cnt = {};
  let nWeapon = 0, nField = 0, nLegend = 0;
  const take = c => {
    if(!c || out.length >= DECK_SIZE) return false;
    if((cnt[c.id] || 0) >= deckCap(c)) return false;
    const k = cardKind(c);
    if(k === 'weapon' && nWeapon >= 1) return false;
    if(k === 'field' && nField >= 1) return false;
    if(c.rarity === 'legend' && nLegend >= LEGEND_CAP) return false;
    cnt[c.id] = (cnt[c.id] || 0) + 1;
    if(k === 'weapon') nWeapon++;
    if(k === 'field') nField++;
    if(c.rarity === 'legend') nLegend++;
    out.push(c);
    return true;
  };

  const plan = [[1,4],[2,5],[3,4],[4,3],[5,2],[6,1],[7,1]];
  for(const [cost, want] of plan){
    const list = byCost[cost] || [];
    let got = 0, guard = 0;
    while(got < want && out.length < DECK_SIZE && guard++ < 80){
      const pool = list.filter(c => (cnt[c.id] || 0) < deckCap(c) &&
                                    (c.rarity !== 'legend' || nLegend < LEGEND_CAP));
      if(!pool.length) break;
      if(take(pool[got % pool.length])) got++;
      else break;
    }
  }

  // 还有空位：按费用从低到高随便补
  for(const c of owned){
    if(out.length >= DECK_SIZE) break;
    take(c); take(c);
  }
  while(out.length < DECK_SIZE) out.push(CARD_BY_ID['clerk']);
  return out.slice(0, DECK_SIZE);
}

/* 玩家实际用哪副牌：优先用存档里编辑好的；不足 20 张就用自动组牌补齐（不改存档）
 * 第40轮：老存档 16 张会自动补到 20；超量传说 / 武器场地在补齐时一并修正 */
function buildPlayerDeck(save){
  const ids = Array.isArray(save.deck) ? save.deck : [];
  const out = [];
  const cnt = {};
  let nw = 0, nf = 0, nl = 0;
  for(const id of ids){
    const c = CARD_BY_ID[id];
    if(!c || c.token) continue;
    if((cnt[id] || 0) >= deckCap(c)) continue;
    const k = cardKind(c);
    if(k === 'weapon' && nw >= 1) continue;
    if(k === 'field' && nf >= 1) continue;
    if(c.rarity === 'legend' && nl >= LEGEND_CAP) continue;
    cnt[id] = (cnt[id] || 0) + 1;
    if(k === 'weapon') nw++;
    if(k === 'field') nf++;
    if(c.rarity === 'legend') nl++;
    out.push({ ...c });
  }
  if(out.length !== DECK_SIZE){
    for(const c of autoDeck(save)){
      if(out.length >= DECK_SIZE) break;
      const k = cardKind(c);
      if(k === 'weapon' && nw >= 1) continue;
      if(k === 'field' && nf >= 1) continue;
      if(c.rarity === 'legend' && nl >= LEGEND_CAP) continue;
      if((cnt[c.id] || 0) >= deckCap(c)) continue;
      cnt[c.id] = (cnt[c.id] || 0) + 1;
      if(k === 'weapon') nw++;
      if(k === 'field') nf++;
      if(c.rarity === 'legend') nl++;
      out.push({ ...c });
    }
  }
  if(!ids.length){
    save.deck = out.map(c => c.id);
    writeSave(save);
  }
  return out.slice(0, DECK_SIZE);
}

/* ================= AI 难度 =================
 * rare/epic 影响组牌质量，rand 是"犯迷糊"概率，smart 是决策水平
 */
const DIFFS = [
  { lv:1, name:'新手',   desc:'手里大半是杂牌，出牌没章法', rareN:2, epicN:0, legendN:0, minLegend:0, arch:null,    rand:0.45, smart:0.15 },
  { lv:2, name:'街头',   desc:'会出牌，但常常换错人',       rareN:4, epicN:0, legendN:0, minLegend:0, arch:null,    rand:0.28, smart:0.40 },
  { lv:3, name:'老手',   desc:'有套路了，但套路还比较单薄', rareN:5, epicN:1, legendN:0, minLegend:0, arch:'weak', rand:0.12, smart:0.72 },
  { lv:4, name:'高手',   desc:'成体系的卡组，知道保牌',     rareN:6, epicN:2, legendN:2, minLegend:0, arch:'pick', rand:0.04, smart:0.92 },
  { lv:5, name:'大师',   desc:'满配体系卡组，几乎不失误',   rareN:6, epicN:5, legendN:4, minLegend:2, arch:'best', rand:0.00, smart:1.00 },
  { lv:6, name:'传说',   desc:'满编史诗与传说牌的巅峰牌手，步步为营', rareN:4, epicN:7, legendN:6, minLegend:5, arch:'best', rand:0.00, smart:1.00 }
];

/* 套路：core 是体系核心，sup 是补位
 * 第77轮：补进第39~42轮的新卡，并新增「法术流」「成长流」两套体系 */
const ARCHS = {
  // 冲锋需要前排挡刀，所以支援位放守护
  charge: { name:'疾驰快攻', core:['courier','skater','blade','idol','candy','twin'],
            sup:['bouncer','glass','clerk','cat','feast','postcat'] },
  taunt:  { name:'守护厚墙', core:['bouncer','big','glass','roly','nap','bulwark'],
            sup:['chef','basket','mech','garden','touyu','lotus'] },
  poison: { name:'毒杀控制', core:['viper','shadow','night','ghost','sakura','hush'],
            sup:['bouncer','freeze','shroom','student','lullaby','erase'] },
  value:  { name:'均衡中速', core:['orange','gray','barista','chef','phoenix','nijine'],
            sup:['clerk','vendor','mech','wand','pudding','grow'] },
  /* 第77轮新增：法伤 + 直伤/群伤，书虫和索菲娅是发动机 */
  spell:  { name:'法术轰击', core:['book','wand','sophia','meteor','storm','arcmiss'],
            sup:['arcburst','coffee','tome','claw','cocoa','barista','postcat','grow'] },
  /* 第77轮新增：靠 buff / 受击成长 / 噬魂滚雪球 */
  grow:   { name:'养成滚雪球', core:['yui2','sakura','idol','candy','feast','nijine'],
            sup:['mech','pudding','cat','basket','roly','lotus','bouncer','nurse'] }
};
const ARCH_KEYS = ['charge','taunt','poison','value','spell','grow'];

/* 第77轮：001~012 各自的打牌人设 —— 主套路 + 副套路 + 必带的偏好牌。
 * 主套路决定骨架，副套路掺一点 flavor，偏好牌是"她本人会带的东西"。
 * 本人名字卡另外保底 1 张（第74轮规则），低难度也带。 */
const CAST_STYLE = {
  ruri:   { arch:'value',  mix:'charge', like:['vendor','clerk','barista','coffee','cocoa','postcat','berry'] },
  minai:  { arch:'taunt',  mix:'grow',   like:['nap','basket','nurse','lullaby','big','bulwark','chef'] },
  touyu:  { arch:'taunt',  mix:'value',  like:['nurse','cocoa','lotus','chef','basket','bouncer','bulwark'] },
  yousei: { arch:'grow',   mix:'spell',  like:['yousei','drw','devcat','sophia','rin','fuzhu','bulwark','lasty','yui2','phoenix','erase','crown','grow','storm','feast'] },
  nijine: { arch:'grow',   mix:'value',  like:['barista','coffee','candy','idol','feast','pudding','twin'] },
  sakura: { arch:'poison', mix:'grow',   like:['viper','hush','shroom','night','ghost','freeze','basket'] },
  yui2:   { arch:'taunt',  mix:'grow',   like:['bouncer','big','bulwark','nap','basket','feast','roly'] },
  whale:  { arch:'charge', mix:'poison', like:['skater','shadow','idol','courier','twin','candy','claw'] },
  fuzhu:  { arch:'spell',  mix:'value',  like:['lotus','cocoa','tome','book','wand','arcburst','nurse','touyu','sophia'] },
  rin:    { arch:'charge', mix:'taunt',  like:['blade','skater','twin','courier','crown','feast','glass'] },
  sophia: { arch:'spell',  mix:'poison', like:['book','wand','meteor','storm','arcmiss','tome','coffee'] },
  yiyi:   { arch:'value',  mix:'taunt',  like:['glass','pudding','roly','nurse','lotus','cocoa','ghost'] },
  /* 第81轮：拉斯蒂——温柔守护向。她不抢节奏，只把大家喂饱、替人挡刀。 */
  lasty:  { arch:'taunt',  mix:'value',  like:['basket','nurse','cocoa','lotus','chef','bulwark','nap'] }
};

/* 第77轮：各难度的目标费用曲线（20 张）。
 * 之前只按稀有度配额堆牌，lv4/5 平均只有 2 张 1~2 费，前期空过、
 * 后期抽一堆用不上的高费 —— 现在按曲线铺，前期有牌打、后期有终结手段。 */
const AI_CURVE = {
  1: [[1,7],[2,6],[3,4],[4,2],[5,1],[6,0],[7,0],[8,0]],
  2: [[1,6],[2,6],[3,4],[4,2],[5,1],[6,1],[7,0],[8,0]],
  3: [[1,5],[2,5],[3,4],[4,3],[5,2],[6,1],[7,0],[8,0]],
  4: [[1,4],[2,5],[3,4],[4,3],[5,2],[6,1],[7,1],[8,0]],
  5: [[1,3],[2,4],[3,4],[4,4],[5,2],[6,1],[7,1],[8,1]],
  6: [[1,2],[2,3],[3,3],[4,4],[5,4],[6,2],[7,1],[8,1]]
};
/* 每档 1~2 费牌的保底张数（含 1 费法术）——保证开局不至于干站着 */
const AI_LOW_MIN = { 1:10, 2:9, 3:8, 4:7, 5:6, 6:5 };
/* ≥7 费的终结牌上限：多了就是卡手 */
const AI_TOP_MAX = { 1:1, 2:1, 3:1, 4:2, 5:2, 6:3 };

/* 按难度 + 人设生成对手卡组
 * 第40轮：传说配额 —— 难度5 随机 0~4 张，难度4 随机 0~2 张，难度1~3 不用传说
 * 第74轮：signId = 对手本人的名字卡（001~012 花名册）——保底塞 1 张，
 *   本人的牌不计传说配额（妖精钦定：她们打牌至少带一张自己的牌）。
 * 第77轮：整个组牌流程改成「先定人设 → 按费用曲线逐格挑牌」。
 *   老版本只按稀有度配额乱堆，结果 lv4/5 平均只有 2 张 1~2 费、一堆 5 费以上，
 *   前期干站着、后期抽到的全是用不上的大牌（妖精反馈「打眠奈她后期不出牌」）。
 *   现在每档费用有目标张数、低费保底、≥7 费限额，并且优先挑人设/体系内的牌。 */
function aiDeckFor(lv, signId){
  const L = Math.max(1, Math.min(DIFFS.length, lv || 2));
  const cfg = DIFFS[L - 1];
  const style = signId ? CAST_STYLE[signId] : null;

  /* 1) 定套路：有花名册就用她本人的人设；路人按难度随机 */
  let arch = null;
  if(style) arch = style.arch;
  else if(cfg.arch === 'weak') arch = ['charge','poison','value'][Math.floor(Math.random() * 3)];
  else if(cfg.arch === 'pick') arch = ['taunt','value','charge','poison'][Math.floor(Math.random() * 4)];
  else if(cfg.arch === 'best') arch = ARCH_KEYS[Math.floor(Math.random() * ARCH_KEYS.length)];
  const A = arch ? ARCHS[arch] : null;
  /* 副套路：lv3 起掺一点，让人设更立体（眠奈厚墙里带养成，索菲娅法术里带毒） */
  const mixKey = style ? style.mix
    : (L >= 3 ? ARCH_KEYS[Math.floor(Math.random() * ARCH_KEYS.length)] : null);
  const B = (mixKey && mixKey !== arch) ? ARCHS[mixKey] : null;
  const like = style ? style.like : [];

  /* 2) 权重：本人偏好 > 主体系核心 > 主体系补位 > 副体系 > 其它 */
  const inList = (L2, id) => !!L2 && (L2.core.indexOf(id) >= 0 || L2.sup.indexOf(id) >= 0);
  const weight = c => {
    let w = 1;
    if(A && A.core.indexOf(c.id) >= 0) w = 9;
    else if(A && A.sup.indexOf(c.id) >= 0) w = 6;
    else if(inList(B, c.id)) w = 4;
    if(like.indexOf(c.id) >= 0) w += 8;
    /* 高难度少带会弃空自己牌库的黑化开发猫猫（除非偏好明确写明） */
    if(L >= 5 && c.id === 'darkcat' && like.indexOf('darkcat') < 0) w = 1;
    /* 低费格子里别老抽到法术：1~2 费随从优先，否则前期铺不出场面 */
    if(c.cost <= 2 && cardKind(c) === 'spell') w = Math.max(1, Math.round(w * 0.4));
    return w;
  };
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const wpick = list => {
    let tot = 0;
    for(const c of list) tot += weight(c);
    let r = Math.random() * tot;
    for(const c of list){ r -= weight(c); if(r <= 0) return c; }
    return list[list.length - 1];
  };

  const deck = [], counts = {};
  let nw = 0, nf = 0, nl = 0;
  const minL = cfg.minLegend || 0;
  const legendWant = cfg.legendN > 0 ? (minL + Math.floor(Math.random() * (cfg.legendN - minL + 1))) : 0;
  const sign = signId ? CARD_BY_ID[signId] : null;
  const topMax = AI_TOP_MAX[L];
  const curve = AI_CURVE[L];
  const want = {}; for(const [c, n] of curve) want[c] = n;
  const at = cost => deck.filter(c => c.cost === cost).length;
  const nSpell = () => deck.filter(c => cardKind(c) === 'spell').length;

  /* hard(c)：所有阶段都必须满足的硬约束（张数上限 / 武器场地 / 传说配额 / 终结位）
   * 费用格配额单独在 add 里判，兜底补位时可以放宽。 */
  const hard = c => {
    if(!c || deck.length >= DECK_SIZE) return false;
    if((counts[c.id] || 0) >= deckCap(c)) return false;
    const k = cardKind(c);
    if(k === 'weapon' && nw >= 1) return false;      // 第39轮：武器/场地各最多 1
    if(k === 'field' && nf >= 1) return false;
    /* 第74轮：本人名字卡不受传说配额限制 */
    if(c.rarity === 'legend' && nl >= legendWant && !(sign && c.id === sign.id)) return false;
    if(c.cost >= 7 && !(sign && c.id === sign.id) &&
       deck.filter(x => x.cost >= 7).length >= topMax) return false;
    /* 法术别塞太多：最多 6 张，且每档费用最多 2 张法术 */
    if(k === 'spell' && (nSpell() >= 6 ||
       deck.filter(x => x.cost === c.cost && cardKind(x) === 'spell').length >= 2)) return false;
    return true;
  };
  const put = c => {
    const k = cardKind(c);
    counts[c.id] = (counts[c.id] || 0) + 1;
    if(k === 'weapon') nw++;
    if(k === 'field') nf++;
    if(c.rarity === 'legend') nl++;
    deck.push({ ...c });
    return true;
  };
  /* soft=true：受费用格配额约束（铺曲线阶段）
   * soft=false：费用格最多超 1 张（保底/补位阶段） */
  const add = (c, soft) => {
    if(!hard(c)) return false;
    const isSign = sign && c.id === sign.id;
    if(!isSign && at(c.cost) >= (want[c.cost] || 0) + (soft ? 0 : 1)) return false;
    return put(c);
  };
  const addRaw = c => hard(c) ? put(c) : false;   // 兜底：只守硬约束

  /* 3) 本人名字卡保底（第74轮） */
  if(sign) add(sign);

  const pool = CARDS.filter(c => !c.token);
  const byCost = {};
  for(const c of pool) (byCost[c.cost] = byCost[c.cost] || []).push(c);
  const avail = cost => (byCost[cost] || []).filter(c => hard(c));

  /* 4) 稀有度配额：高难度先把史诗/传说名额落在中低费上，别全堆成大牌 */
  const quotaCosts = L >= 5 ? [2,3,4,4,4,5,5] : L >= 4 ? [2,3,4,3,2,4,5] : [2,3,4,3,2];
  let guard = 0;
  while(deck.filter(c => c.rarity === 'epic').length < cfg.epicN && guard++ < 120){
    const cost = pick(quotaCosts);
    const soft = guard < 60;
    const list = avail(cost).filter(c => c.rarity === 'epic' && (!soft || at(cost) < (want[cost] || 0)));
    if(!list.length) continue;
    add(wpick(list), soft);
  }
  guard = 0;
  while(nl < legendWant && guard++ < 140){
    /* 传说优先按权重挑曲线里的 3~6 费核心；7~8 费受 topMax 约束 */
    const cost = pick(L >= 6 ? [3,5,5,5,6,6,7,8] : [3,4,5,5,6,7,8]);
    const list = avail(cost).filter(c => c.rarity === 'legend');
    if(!list.length) continue;
    if(!add(wpick(list), guard < 60) && guard >= 100) addRaw(wpick(list));
  }
  guard = 0;
  while(deck.filter(c => c.rarity === 'rare').length < cfg.rareN && guard++ < 120){
    const cost = pick([1,2,2,3,3,4,4,5]);
    const list = avail(cost).filter(c => c.rarity === 'rare' && at(cost) < (want[cost] || 0));
    if(!list.length) continue;
    add(wpick(list), true);
  }

  /* 5) 按曲线逐格铺牌（从低费到高费，保证前期手感） */
  for(const [cost, n] of curve){
    guard = 0;
    while(at(cost) < n && deck.length < DECK_SIZE && guard++ < 60){
      const list = avail(cost);
      if(!list.length) break;
      if(!add(wpick(list), true)) break;
    }
  }

  /* 6) 低费保底：1~2 费不够就从低费池里补（每档仍最多超目标 1 张） */
  guard = 0;
  const lowN = () => deck.filter(c => c.cost <= 2).length;
  while(lowN() < AI_LOW_MIN[L] && guard++ < 80){
    const costs = [1, 2].filter(c => at(c) < (want[c] || 0) + 1);
    if(!costs.length) break;
    const list = avail(pick(costs));
    if(!list.length) continue;
    if(!add(wpick(list))) break;
  }

  /* 7) 随从保底：至少 13 个随从，不然场面撑不起来（法术流也一样） */
  guard = 0;
  const nUnit = () => deck.filter(c => cardKind(c) === 'unit').length;
  while(nUnit() < 13 && deck.length < DECK_SIZE && guard++ < 120){
    const costs = [1,2,2,3,3,4].filter(c => at(c) < (want[c] || 0) + 1);
    if(!costs.length) break;
    const list = avail(pick(costs)).filter(c => cardKind(c) === 'unit');
    if(!list.length) continue;
    if(!add(wpick(list))) break;
  }

  /* 8) 补满 20 张：只往「还没满的费用格」里补，绝不把某档堆爆。
   *    每档最多 want+1（保底阶段可能已经占了 +1 的额度）。 */
  guard = 0;
  const openCosts = () => curve.filter(([cost, n]) => at(cost) < n + 1).map(x => x[0]);
  while(deck.length < DECK_SIZE && guard++ < 300){
    const open = openCosts();
    if(!open.length) break;
    /* 优先补最空的格子，避免随机把某一档先塞满 */
    open.sort((a, b) => (at(a) - (want[a] || 0)) - (at(b) - (want[b] || 0)));
    const cost = open[0];
    const list = avail(cost);
    if(!list.length){
      /* 这一档没牌可挑（配额/上限用尽）→ 把它标记为满，换下一档 */
      want[cost] = at(cost) - 1;
      continue;
    }
    if(!add(wpick(list))) want[cost] = at(cost) - 1;
  }
  /* 兜底（理论上到不了）：只放开费用格配额，硬约束（稀有度/传说/终结位）照守 */
  guard = 0;
  while(deck.length < DECK_SIZE && guard++ < 200){
    const list = pool.filter(c => c.cost <= 4 && hard(c));
    if(!list.length) break;
    if(!addRaw(wpick(list))) break;
  }
  while(deck.length < DECK_SIZE) deck.push({ ...CARD_BY_ID['student'] });
  return deck.slice(0, DECK_SIZE);
}

