const sections=[
 {name:'购物',icons:{present:'礼盒',giftCard:'购物卡',coupon:'优惠券',bag:'购物袋',wallet:'零花钱',shirt:'衣服',sneaker:'鞋子',headphones:'耳机'}},
 {name:'美食',icons:{coffee:'咖啡',bubbleTea:'奶茶',cake:'蛋糕',iceCream:'冰淇淋',meal:'大餐',hotpot:'火锅',pizza:'披萨',tea:'茶饮'}},
 {name:'娱乐',icons:{film:'电影',gamepad:'游戏',music:'音乐',ticket:'演出',book:'书籍',puzzle:'拼图',camera:'摄影',palette:'绘画'}},
 {name:'出行',icons:{plane:'旅行',beach:'度假',mountain:'徒步',tent:'露营',bike:'骑行',car:'自驾',swim:'游泳',globe:'探索'}},
 {name:'放松',icons:{sofa:'追剧',pillow:'睡懒觉',flower:'鲜花',bath:'泡澡',skincare:'护肤',nail:'美甲',scissors:'理发',calm:'放空'}}
];
export const REWARD_ICON_GROUPS=sections.map(({name,icons})=>({name,icons:Object.keys(icons)}));
export const REWARD_ICONS=Object.assign({},...sections.map(group=>group.icons));

// A card or voucher takes precedence over the product it can buy.
const hints=[
 ['giftCard',/购物卡|礼品卡|礼物卡|礼金卡|储值卡|充值卡|预付卡|超市卡|京东\s*e\s*卡|天猫超市享淘卡|gift\s*card/i],
 ['coupon',/优惠券|代金券|礼券|兑换券|抵用券/],
 ['shirt',/衣服|衣物|衬衫|外套|裙子/],['sneaker',/鞋/],['headphones',/耳机/],
 ['wallet',/零花钱|红包/],['bag',/购物|逛街|包包/],
 ['coffee',/咖啡|拿铁|美式/],['bubbleTea',/奶茶|果茶/],['cake',/蛋糕|甜点|甜品/],
 ['iceCream',/冰淇淋|冰激凌|雪糕/],['hotpot',/火锅/],['pizza',/披萨|比萨/],
 ['tea',/喝茶|茶饮|下午茶/],['meal',/大餐|探店|聚餐|烤鱼|自助餐/],
 ['film',/电影|影院/],['gamepad',/游戏|主机|手柄/],['ticket',/演出|演唱会|音乐会|音乐节|话剧|门票/],
 ['music',/音乐|专辑|唱片/],['book',/书籍|本书|买书|书店|小说|漫画/],['puzzle',/拼图/],
 ['camera',/相机|摄影|拍照/],['palette',/画画|绘画|画展/],
 ['beach',/度假|海边|海岛/],['mountain',/徒步|爬山|登山/],['tent',/露营|野营/],
 ['bike',/骑行|单车|自行车/],['car',/自驾/],['swim',/游泳/],['plane',/旅行|旅游|机票|出游/],
 ['sofa',/追剧|看剧/],['pillow',/懒觉|午睡|睡觉/],['flower',/鲜花|束花|买花/],
 ['bath',/泡澡|温泉|spa/i],['skincare',/护肤|面膜/],['nail',/美甲/],['scissors',/理发|剪发|剪头发/],['calm',/放空|发呆/]
];
export function suggestRewardIcon(name){
 return hints.find(([,pattern])=>pattern.test(name))?.[0]||'present';
}

// Old rewards and redemption snapshots have a name but no stored icon.
export function rewardIconKey(item){
 return item.icon??suggestRewardIcon(item.name);
}
