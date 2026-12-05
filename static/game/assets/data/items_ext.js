// 第32轮（A1528）：物品扩展表——分类/稀有度/叠加上限/简介（共享）
/* 第32轮（A1528 格子背包）：物品分类 / 稀有度 / 叠加上限 / 简介 */
const ITEM_EXT = {
  burger:  {type:'food', rarity:2, stack:5, desc:'夹着厚厚肉饼的招牌汉堡，刚出炉还冒着热气。'},
  onigiri: {type:'food', rarity:1, stack:9, desc:'海苔包着的三角饭团，里面是金枪鱼蛋黄酱。'},
  sandwich:{type:'food', rarity:1, stack:5, desc:'火腿和生菜夹得满满的，适合赶路时吃。'},
  bread:   {type:'food', rarity:1, stack:5, desc:'松软的吐司面包，早餐的好搭档。'},
  ramen:   {type:'food', rarity:2, stack:5, desc:'倒进热水等三分钟，深夜的救赎。'},
  oden:    {type:'food', rarity:2, stack:5, desc:'咕嘟咕嘟的关东煮，萝卜炖得透亮。'},
  sausage: {type:'food', rarity:1, stack:9, desc:'收银台旁边转个不停的烤肠，路过的猫都会多看两眼。'},
  chips:   {type:'food', rarity:1, stack:9, desc:'咔嚓咔嚓停不下来的薯片。'},
  choco:   {type:'food', rarity:2, stack:9, desc:'甜里带一点苦，心情不好时来一块。'},
  gum:     {type:'food', rarity:1, stack:9, desc:'嚼一嚼提神，其实不太顶饱。'},
  cake:    {type:'food', rarity:3, stack:3, desc:'限量的草莓奶油蛋糕，樱花的拿手作品。'},
  pudding: {type:'food', rarity:2, stack:5, desc:'晃一晃会抖的焦糖布丁，吃了心情会变好。'},
  water:   {type:'drink', rarity:1, stack:9, desc:'干干净净的矿泉水，解渴必备。'},
  tea:     {type:'drink', rarity:1, stack:9, desc:'清爽的茶饮料，微微回甘。'},
  milk:    {type:'drink', rarity:1, stack:9, desc:'冰冰凉凉的鲜牛奶，猫猫的最爱。'},
  cola:    {type:'drink', rarity:1, stack:9, desc:'一打开就嘶嘶冒泡，喝完想打嗝。'},
  milktea: {type:'drink', rarity:2, stack:5, desc:'珍珠给得很大方的奶茶。'},
  energy:  {type:'drink', rarity:3, stack:5, desc:'喝完能连打三局牌，就是有点心慌。'},
  coffee:  {type:'drink', rarity:2, stack:5, desc:'虹音手冲的咖啡，夜班续命神器。'},
  pack:    {type:'card', rarity:4, stack:20, desc:'林悠怡传说扩展卡包，每包 5 张，有机会出闪卡（支持连拆与 5/10 连开）。'},
  /* ---- 第50轮：小游戏产出 ---- */
  plushfish:{type:'keep', rarity:2, stack:3, desc:'游戏厅抓出来的小鱼干抱枕，抱着睡午觉格外香。'},
  lobster:  {type:'keep', rarity:3, stack:3, desc:'红通通的龙虾抱枕，钳子软软的，一点也不夹手。'},
  /* 第87轮：叠上限 1→9——抓娃娃机连出猫脚时一地板都能捡走（妖精反馈） */
  luckypaw: {type:'keep', rarity:4, stack:9, desc:'据说挂在包上就能抓到好东西的幸运猫脚，稀有奖品。'},
  nekocandy:{type:'food', rarity:1, stack:9, desc:'印着猫猫脸的奶糖，甜得眯眼睛。'},
  croissant:{type:'food', rarity:2, stack:5, desc:'自己烤的黄油可颂，层层酥皮一碰就掉渣。'},
  melonpan: {type:'food', rarity:2, stack:5, desc:'格纹酥皮的菠萝包，趁热吃最幸福。'},
  baguette: {type:'food', rarity:3, stack:3, desc:'烤得脆响的法棍，掰开来里面还冒着热气。'},
  /* ---- 第52轮：新面包 ---- */
  buttertoast: {type:'food', rarity:2, stack:5, desc:'厚切吐司上放一块黄油，蜂蜜顺着边往下淌。'},
  garlicbread: {type:'food', rarity:2, stack:5, desc:'蒜香黄油烤得金黄，隔着两条街都闻得到。'},
  azukibun:    {type:'food', rarity:1, stack:9, desc:'圆滚滚的红豆包，馅儿甜得刚刚好。'},
  hotdogbun:   {type:'food', rarity:2, stack:5, desc:'软面包夹着整根烤肠，一口下去超满足。'},
  cinnamonroll:{type:'food', rarity:3, stack:3, desc:'一圈一圈的肉桂卷，配咖啡是绝配。'},
  /* ---- 第74轮：医药品 + 任务道具 ---- */
  bandage: {type:'med', rarity:1, stack:5, desc:'干净的弹性绷带，缠一缠伤口就不疼了。使用回复 25 生命。'},
  painkill:{type:'med', rarity:2, stack:5, desc:'东裕配的小药片。使用后 3 游戏小时内受到的伤害减半。'},
  medkit:  {type:'med', rarity:2, stack:3, desc:'绿色十字小药包，纱布药水一应俱全。使用回复 60 生命。'},
  aed:     {type:'med', rarity:4, stack:1, desc:'红色 AED 急救包，医院压箱底的好东西。使用立刻回满生命。'},
  beans:   {type:'quest', rarity:3, stack:5, desc:'一小袋油亮的咖啡豆。送去咖啡店给虹音，她会高兴坏的。'},
  wallet:  {type:'quest', rarity:3, stack:1, desc:'绣着红蝴蝶结的白色钱包，里面夹着便利店的小票…是谁丢的呢？'},
  /* ---- 第80轮：星夜之馆（琳）免费招待 ---- */
  hotmilk: {type:'drink', rarity:2, stack:3, desc:'琳温好的热牛奶，捧在手心暖暖的。喝完体力恢复 ×1.5，持续 90 分钟。'},
  ricebowl:{type:'food', rarity:2, stack:3, desc:'热腾腾的一大碗盖饭，酱汁拌进米饭里。琳说不要钱，但一天只能来一碗。'},
  /* ---- 第100轮：地牢深层挑战奖励 ---- */
  corebadge:{type:'keep', rarity:4, stack:3, desc:'旧数据中心的齿轮徽章，核心还在微微发烫。深层挑战打通一天的纪念。'},
  /* ---- 第129轮：口琴（任务/演奏道具，按 G 使用） ---- */
  harp:    {type:'quest', rarity:4, stack:1, desc:'妖精桑亲手削的口琴，木头边缘还留着刀痕。按 G 拿出来，A S D F H J K L 是 do 到高音 do。'}
};
/* keep = 珍藏（玩偶/挂饰）：不能吃、不进冰箱，只能收藏或摆着看
 * 第74轮：med = 药品（医院有售，使用回血/减伤）；quest = 任务道具（送人用） */
const BAG_TYPES = {food:{n:'食物',c:'#ff9f6b'}, drink:{n:'饮料',c:'#5fb0f0'},
  card:{n:'卡包',c:'#b48cff'}, keep:{n:'珍藏',c:'#f58fb4'},
  med:{n:'药品',c:'#6fd0b8'}, quest:{n:'任务',c:'#ffd36b'}};
const BAG_RAR = [null, {n:'普通',c:'#d9c3cd'}, {n:'精良',c:'#6fc28a'}, {n:'稀有',c:'#6fb6ff'}, {n:'传说',c:'#ffb84d'}];
