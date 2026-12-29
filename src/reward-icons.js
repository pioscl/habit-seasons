// Keep common vouchers first. Each category is four rows on a phone.
const sections=[
 {name:'购物',icons:{
  present:'礼盒',giftCard:'购物卡',skipPass:'豁免卡',wallet:'零花钱',homeGoods:'家居',
  shirt:'衣服',sneaker:'鞋子',handbag:'包包',jewel:'首饰',watch:'手表',
  perfume:'香水',skincare:'护肤',smallGoods:'小物件',flower:'鲜花',stationery:'文具',
  headphones:'耳机',phone:'数码',outdoorGear:'户外装备',blindBox:'盲盒',teddy:'玩偶'
 }},
 {name:'美食',icons:{
  coffee:'咖啡',bubbleTea:'奶茶',tea:'茶饮',juice:'果汁',iceCream:'冰淇淋',
  cake:'蛋糕',donut:'甜甜圈',bread:'面包',chocolate:'巧克力',snack:'零食',
  hotpot:'火锅',grilledFish:'烤鱼',skewer:'烧烤',sushi:'寿司',meal:'大餐',
  burger:'汉堡',chicken:'炸鸡',fries:'薯条',pizza:'披萨',ramen:'拉面'
 }},
 {name:'娱乐',icons:{
  film:'电影',ticket:'演出',museum:'看展',mic:'唱歌',ferrisWheel:'乐园',
  gamepad:'游戏',dice:'桌游',liveStream:'直播',podcast:'播客',escape:'密室',
  music:'音乐',vinyl:'专辑',merch:'周边',book:'书籍',webNovel:'网文',
  camera:'摄影',palette:'绘画',plane:'旅行',taxi:'打车',pillow:'睡懒觉'
 }}
];
export const REWARD_ICON_GROUPS=sections.map(({name,icons})=>({name,icons:Object.keys(icons)}));
export const REWARD_ICONS=Object.assign({},...sections.map(group=>group.icons));

// Saved icons remain valid in backups and edits, but are not choices for new rewards.
export const STORED_REWARD_ICONS={
 ...REWARD_ICONS,
 mountain:'徒步',tent:'露营',bike:'骑行',car:'自驾',swim:'游泳',globe:'探索',
 scissors:'理发',nail:'美甲',bath:'泡澡',sofa:'追剧',
 beach:'度假',hotel:'酒店',calm:'放空',puzzle:'拼图',claw:'抓娃娃',lipstick:'彩妆',
 coupon:'优惠券',bag:'购物袋'
};

// Match cards before their products, then specific items before broad categories.
const hints=[
 ['skipPass',/豁免|免打卡|免一次打卡|免签卡|跳过(?:一次)?打卡|跳过卡/],
 ['giftCard',/购物卡|礼品卡|礼物卡|礼金卡|储值卡|充值卡|预付卡|超市卡|京东\s*e\s*卡|天猫超市享淘卡|gift\s*card/i],
 ['wallet',/零花钱|红包/],
 // Gear is a purchase. Hiking, camping and the other activities earn points.
 ['outdoorGear',/^户外$|(?:户外|登山|徒步|露营|骑行|越野)(?:装备|用品|背包|包|鞋|服|裤|杖)|冲锋衣|冲锋裤|登山扣|速干衣|抓绒衣|防潮垫|睡袋|帐篷|头灯|露营灯|天幕/],
 ['taxi',/打(?:个|一次|辆|一辆)?车|叫(?:个|辆|一辆)?车|网约车|出租车|滴滴|打的回家|taxi/i],
 ['liveStream',/直播|live[ -]?stream(?:ing)?\b/i],['podcast',/播客|小宇宙|podcasts?\b/i],
 ['webNovel',/网文|网络小说|在线小说|追更|书币|订阅章节|解锁(?:付费|新|最新|\d+个?)?章节|付费章节|看(?:会儿?|一会儿?)?小说/],
 ['merch',/周边(?!游|旅)|谷子|徽章|立牌|小卡|应援棒/],['blindBox',/盲盒|扭蛋/],
 ['teddy',/玩偶|毛绒|(?:^|[^抓夹])娃娃(?!机)|公仔|手办/],
 ['homeGoods',/家居|家具|床品|床上用品|床单|床笠|床垫|被套|被罩|被子|四件套|枕头|枕套|抱枕|靠垫|毯子|毛毯|地毯|窗帘|沙发|床头柜|边几|茶几|边桌|书桌|餐桌|椅子|单人椅|凳子|小凳|书架|置物架|落地灯|台灯/],
 ['shirt',/衣服|衣物|衬衫|外套|裙子|卫衣|裤子|毛衣/],['sneaker',/鞋/],
 ['handbag',/包包|手提包|挎包|背包|买包|新包|皮包/],['jewel',/首饰|饰品|项链|手链|耳环|耳钉|戒指|珠宝/],
 ['watch',/手表|腕表|apple\s*watch/i],['perfume',/香水|香氛|香薰/],
 ['skincare',/护肤|面膜|面霜|精华液/],
 ['flower',/鲜花|束花|买花/],['stationery',/文具|钢笔|手帐|手账|胶带|贴纸/],
 ['headphones',/耳机|airpods/i],['phone',/数码|手机|平板|电脑|键盘|鼠标|ipad|iphone/i],
 ['smallGoods',/小物|杂货|日用品|收纳[盒篮筐箱]|杯垫|马克杯|咖啡杯|水杯|杯子|钥匙扣|冰箱贴|挂钩|纸巾盒/],
 ['iceCream',/冰淇淋|冰激凌|雪糕/],['donut',/甜甜圈|甜圈/],
 ['bread',/面包|可颂|吐司|贝果|牛角包/],['cake',/蛋糕|甜点|甜品|提拉米苏/],
 ['chocolate',/巧克力/],['snack',/零食|薯片|饼干|辣条|糖果|爆米花/],
 ['coffee',/咖啡|拿铁|美式/],['bubbleTea',/奶茶|果茶/],['juice',/果汁|橙汁|冰沙|气泡水/],
 ['tea',/喝茶|茶饮|下午茶/],['hotpot',/火锅|涮肉/],['grilledFish',/烤鱼/],
 ['skewer',/烧烤|烤肉|烤串|撸串|羊肉串/],['sushi',/寿司|日料|刺身/],
 ['burger',/汉堡/],['chicken',/炸鸡|鸡翅|鸡腿/],['fries',/薯条/],
 ['pizza',/披萨|比萨/],['ramen',/拉面|面馆|豚骨面/],['meal',/大餐|探店|聚餐|自助餐|西餐/],
 ['museum',/看展|观展|展览|画展|美术馆|博物馆|特展/],['mic',/唱歌|唱k|ktv|卡拉ok/i],
 ['ferrisWheel',/乐园|游乐场|摩天轮|迪士尼|环球影城/],['dice',/桌游|剧本杀|棋牌/],
 ['escape',/密室/],['vinyl',/专辑|唱片|黑胶/],
 ['film',/电影|影院/],['gamepad',/游戏|主机|手柄/],['ticket',/演出|演唱会|音乐会(?!员)|音乐节|话剧|音乐剧|脱口秀|门票/],
 ['music',/音乐/],['book',/书籍|本书|买书|书店|小说|漫画/],
 ['camera',/相机|摄影|拍照/],['palette',/画画|绘画/],
 ['plane',/旅行|旅游|机票|出游|周边游/],['pillow',/懒觉|午睡|睡觉/],
 // A store name alone is less specific than an item or voucher.
 ['smallGoods',/无印良品|名创|宜家|\b(?:muji|miniso|ikea)\b/i]
];
export function suggestRewardIcon(name){
 return hints.find(([,pattern])=>pattern.test(name))?.[0]||'present';
}

// Old rewards and redemption snapshots have a name but no stored icon.
export function rewardIconKey(item){
 return item.icon??suggestRewardIcon(item.name);
}
