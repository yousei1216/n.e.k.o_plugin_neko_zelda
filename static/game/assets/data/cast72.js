/* 第72轮：001~012 角色花名册（妖精钦定编号）
 * 头像统一放 assets/ui/face/cast/<编号>.webp（256×256，源图 1254 缩放）。
 * 用法：
 *  - NPC 定义里加 cast:'0xx' → 对话头像自动用花名册头像；
 *  - 没写 cast 的 NPC 会查 byNpc 反查表（老 id 兼容）；
 *  - 表情差分命名 <编号>_<后缀>.webp，如 002_genki.webp（眠奈元气），
 *    NPC 设 castMood:'genki' 即用差分，缺文件自动回退主头像。
 * 之后新增 001~012 的角色：roster 里补一行 + NPC 写 cast 编号即可。
 */
window.CAST72 = {
  dir: '../assets/ui/face/cast/',
  roster: {
    '001': { name:'琉璃',   npc:'s001',  card:'ruri' },
    '002': { name:'眠奈',   npc:'minai', card:'minai' },
    '003': { name:'东裕',   npc:'touyu', card:'touyu' },
    '004': { name:'妖精桑', npc:'yousei1', card:'yousei' },
    '005': { name:'虹音',   npc:'clerk', card:'nijine' },
    '006': { name:'樱花',   npc:'s006',  card:'sakura' },
    '007': { name:'结衣',   npc:'yui2',  card:'yui2' },
    '008': { name:'鲸鱼喵', npc:'whale', card:'whale' },
    '009': { name:'夫诸',   npc:'fuzhu', card:'fuzhu' },
    '010': { name:'琳',     npc:'rin',    card:'rin' },
    '011': { name:'索菲娅', npc:'sophia', card:'sophia' },
    '012': { name:'依依',   npc:'yiyi',   card:'yiyi' },
    /* 第81轮：街角面包房店员 */
    '013': { name:'拉斯蒂', npc:'lasty',  card:'lasty' }
  },
  /* 老 NPC id → 编号 反查（NPC 没写 cast 时用）
   * 第74轮：妖精桑 7 个分身（yousei1..7）都算 004 */
  byNpc: { s001:'001', clerk:'005', s006:'006',
    minai:'002', touyu:'003', yui2:'007', whale:'008', fuzhu:'009',
    yousei1:'004', yousei2:'004', yousei3:'004', yousei4:'004',
    yousei5:'004', yousei6:'004', yousei7:'004', yousei8:'004', yousei9:'004',
    rin:'010', sophia:'011', yiyi:'012', lasty:'013' },
  /* 第74轮：角色对应的本人卡牌 id（打牌时对手至少带 1 张自己的牌） */
  cardOf(n){
    const num = this.numOf(n);
    return (num && this.roster[num] && this.roster[num].card) || null;
  },
  /* 取某 NPC 的花名册编号；不在册返回 null */
  numOf(n){
    if(!n) return null;
    if(n.cast && this.roster[n.cast]) return n.cast;
    return this.byNpc[n.id] || null;
  },
  /* 取头像路径（含表情差分回退由调用侧 onerror 处理） */
  faceOf(n, mood){
    const num = this.numOf(n);
    if(!num) return null;
    return this.dir + num + (mood ? '_' + mood : '') + '.webp';
  }
};