// Order in each section is also the order in the two-row phone picker.
const sections=[
 {name:'清洁',icons:{home:'居家',clean:'扫地',mop:'拖地',spray:'擦洗',windowPane:'窗户',toilet:'马桶',sink:'水槽',bin:'垃圾桶'}},
 {name:'换洗',icons:{bedding:'床品',sneaker:'鞋子',shirt:'衣物',towel:'毛巾',pillow:'枕头',curtain:'窗帘',rug:'地毯',sofa:'沙发'}},
 {name:'家电',icons:{vacuum:'扫地机',washer:'洗衣机',aircon:'空调',filter:'滤芯',fridge:'冰箱',hood:'油烟机',fan:'风扇',kettle:'水壶'}},
 {name:'护理',icons:{toothbrush:'牙刷',scissors:'理发',shampoo:'洗护',skincare:'护肤',tooth:'口腔',glasses:'眼镜',nail:'指甲',exam:'体检'}},
 {name:'日常',icons:{plant:'绿植',pet:'宠物',water:'饮水',coffee:'咖啡',bike:'单车',car:'汽车',wrench:'维修',battery:'电池'}},
 {name:'缴费',icons:{waterBill:'水费',powerBill:'电费',gasBill:'燃气费',phoneBill:'话费',broadbandBill:'宽带费',propertyBill:'物业费',heatingBill:'供暖费',rentBill:'房租'}}
];
export const ACTIVITY_ICON_GROUPS=sections.map(({name,icons})=>({name,icons:Object.keys(icons)}));
export const ACTIVITY_ICONS=Object.assign({},...sections.map(group=>group.icons));

// Match the object before the action. A robot, for instance, is more specific than sweeping.
const hints=[
 ['waterBill',/水费|水[卡表]充值|充水卡/],['powerBill',/电费|电[卡表]充值|充电卡|购电/],
 ['gasBill',/(?:燃气|天然气|煤气)(?:费|充值|缴费|$)|燃气卡充值|购气/],
 ['phoneBill',/话费|手机费|手机充值|座机费/],['broadbandBill',/宽带|网费|网络费/],
 ['propertyBill',/物业费|物业管理费|物管费/],['heatingBill',/供暖费|取暖费|供热费|暖气费|采暖费/],
 ['rentBill',/房租|租金/],
 ['vacuum',/扫地机|扫拖机|扫地机器人|扫拖机器人|吸尘器/],
 ['filter',/滤芯|滤网|滤材|过滤器/],['washer',/洗衣机|烘干机|洗烘机/],
 ['aircon',/空调/],['fridge',/冰箱|冰柜/],['hood',/油烟机|抽烟机/],['fan',/风扇|电扇/],
 ['kettle',/水壶|茶壶|烧水|水垢/],['battery',/电池/],
 ['pillow',/枕/],['bedding',/被套|被罩|被子|被褥|床单|床品|床罩|床笠|床垫|铺床/],
 ['sneaker',/鞋/],['towel',/毛巾|浴巾|洗脸巾/],['curtain',/窗帘|纱帘/],['rug',/地毯|地垫|脚垫/],
 ['sofa',/沙发/],['shirt',/衣服|衣物|洗衣|晾衣|换季|衬衫|外套|羽绒服|裤子|袜子/],
 ['toothbrush',/牙刷|刷头/],['tooth',/洁牙|洗牙|看牙|牙科|口腔|牙线/],
 ['scissors',/理发|剪发|剪头发|修发|染发|烫发/],['shampoo',/洗头|洗发|护发|沐浴/],
 ['skincare',/护肤|面膜|面霜|护手霜|洁面/],['glasses',/眼镜|镜片|隐形|验光/],
 ['nail',/指甲|美甲|趾甲/],['exam',/体检|复查|检查身体/],
 ['plant',/浇水|浇花|绿植|盆栽|植物|施肥|换土|换盆/],['pet',/猫|狗|宠物|驱虫/],
 ['coffee',/咖啡/],['water',/饮水|喝水|换水|水杯/],['bike',/单车|自行车|骑车/],
 ['car',/洗车|汽车|保养车|车胎|机油/],['wrench',/维修|修理|工具|检修/],
 ['windowPane',/窗|玻璃/],['toilet',/马桶|坐便|卫生间|厕所/],['sink',/水槽|洗手池|洗手盆|水池|水龙头|下水道/],
 ['bin',/垃圾/],['mop',/拖地|拖把|地板/],['clean',/扫地|打扫|扫除/],['spray',/擦洗|擦桌|消毒|清洁|除尘/]
];
export function suggestActivityIcon(name){
 return hints.find(([,pattern])=>pattern.test(name))?.[0]||'home';
}
