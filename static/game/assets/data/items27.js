// 第27轮物品表（与 city_town 同步）
const ITEMS = {
  burger:  { name:'汉堡',     food:35, price:25 },
  onigiri: { name:'饭团',     food:25, price:15 },
  milktea: { name:'奶茶',     food:15, price:12, buff:[1.5, 90] },
  energy:  { name:'能量饮料', food:10, price:10, buff:[2.0, 120] },
  water:   { name:'矿泉水',   food:5,  price:5,  buff:[1.3, 45] },
  tea:     { name:'茶饮料',   food:8,  price:8,  buff:[1.4, 60] },
  milk:    { name:'牛奶',     food:15, price:10, buff:[1.5, 90] },
  cola:    { name:'可乐',     food:8,  price:8,  buff:[1.6, 45] },
  ramen:   { name:'杯面',     food:30, price:20 },
  chips:   { name:'薯片',     food:12, price:10 },
  choco:   { name:'巧克力',   food:12, price:10 },
  gum:     { name:'口香糖',   food:3,  price:5 },
  sandwich:{ name:'三明治',   food:25, price:18 },
  oden:    { name:'关东煮',   food:30, price:20 },
  sausage: { name:'烤肠',     food:15, price:10 },
  bread:   { name:'吐司面包', food:20, price:12 },
  cake:    { name:'草莓蛋糕', food:40, price:30 },
  pudding: { name:'布丁',     food:25, price:18 },
  coffee:  { name:'咖啡',     food:20, price:25, buff:[1.8, 120] },
  /* ---- 第119轮：蛋糕店三种新蛋糕 / 咖啡店三种新咖啡（与 city_town 内联表同步） ---- */
  cakechoco:    { name:'巧克力蛋糕',   food:46, price:34, sugar:[0.8,180], img:'../assets/items/cakechoco_hd.webp' },
  cakeblue:     { name:'蓝莓芝士蛋糕', food:42, price:36, sugar:[0.8,180], img:'../assets/items/cakeblue_hd.webp' },
  cakematcha:   { name:'抹茶千层',     food:38, price:31, sugar:[0.8,180], img:'../assets/items/cakematcha_hd.webp' },
  coffeeice:    { name:'冰美式',       food:16, price:22, vigor:[1.2,180], img:'../assets/items/coffeeice_hd.webp' },
  coffeecaramel:{ name:'焦糖拿铁',     food:24, price:30, vigor:[1.2,180], img:'../assets/items/coffeecaramel_hd.webp' },
  coffeecap:    { name:'卡布奇诺',     food:22, price:28, vigor:[1.2,180], img:'../assets/items/coffeecap_hd.webp' },
  pack:    { name:'卡包',     food:0,  price:60 },
  /* ---- 第50轮：街区两个小游戏的产出（与 city_town 内联表保持同步） ----
   * 游戏厅抓娃娃机 → 三种玩偶 + 奶糖 + 卡包；面包房烤箱 → 三种现烤面包。 */
  plushfish:{ name:'小鱼干抱枕', food:0,  price:35 },
  lobster:  { name:'龙虾抱枕',   food:0,  price:50 },
  luckypaw: { name:'幸运猫脚',   food:0,  price:80 },
  nekocandy:{ name:'猫娘奶糖',   food:8,  price:12 },
  croissant:{ name:'黄油可颂',   food:28, price:20 },
  melonpan: { name:'菠萝包',     food:32, price:24 },
  baguette: { name:'法棍',       food:38, price:28 },
  /* ---- 第52轮：开发猫猫「烤面包」8连图，5 种新面包（面包房柜台有售） ---- */
  buttertoast: { name:'黄油蜂蜜吐司', food:30, price:22 },
  garlicbread: { name:'蒜香面包',     food:26, price:18 },
  azukibun:    { name:'红豆包',       food:24, price:16 },
  hotdogbun:   { name:'热狗面包',     food:34, price:26 },
  cinnamonroll:{ name:'肉桂卷',       food:32, price:24 },
  /* ---- 第74轮：医药品（医院药房有售）+ 任务道具 ----
   * heal=回血量（aed 回满）；guard=[减伤倍率,持续游戏分钟]（止痛药） */
  bandage: { name:'绷带',      food:0, price:20,  heal:25 },
  painkill:{ name:'止痛药',    food:0, price:35,  guard:[0.5, 180] },
  medkit:  { name:'小药包',    food:0, price:45,  heal:60 },
  aed:     { name:'AED急救包', food:0, price:120, heal:'full' },
  beans:   { name:'咖啡豆',    food:0, price:40 },
  wallet:  { name:'白色钱包',  food:0, price:0 },
  /* ---- 第80轮：星夜之馆（琳）免费招待——热牛奶 / 盖饭，每天各限一份 ---- */
  hotmilk: { name:'热牛奶',    food:20, price:0, buff:[1.5, 90] },
  ricebowl:{ name:'盖饭',      food:35, price:0 },
  /* ---- 第100轮：地牢深层挑战奖励（收藏品，不能吃不能卖） ---- */
  corebadge:{ name:'旧数据中心徽章', food:0, price:0 },
  /* ---- 第129轮：妖精桑削的口琴（走单图 icons，不吃 items_hd 图集） ---- */
  harp:    { name:'妖精桑的口琴', food:0, price:0, img:'../assets/items/harp_hd.webp' }
};
