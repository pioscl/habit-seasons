export const HABIT_ICON_GROUPS = [
  {
    "name": "身心健康",
    "icons": [
      "leaf",
      "water",
      "moon",
      "sun",
      "heart",
      "calm",
      "pill",
      "tooth"
    ]
  },
  {
    "name": "运动活力",
    "icons": [
      "run",
      "dumbbell",
      "bike",
      "walk",
      "swim",
      "stretch",
      "ball",
      "mountain"
    ]
  },
  {
    "name": "学习创作",
    "icons": [
      "book",
      "pencil",
      "code",
      "language",
      "music",
      "palette",
      "camera",
      "brain"
    ]
  },
  {
    "name": "生活日常",
    "icons": [
      "home",
      "coffee",
      "meal",
      "fruit",
      "clean",
      "plant",
      "pet",
      "wallet"
    ]
  },
  {
    "name": "专注成长",
    "icons": [
      "target",
      "timer",
      "phone",
      "journal",
      "smile",
      "people",
      "globe",
      "briefcase"
    ]
  }
];
export const HABIT_ICONS = {
  "leaf": "健康",
  "water": "喝水",
  "moon": "睡眠",
  "sun": "早起",
  "heart": "关爱",
  "calm": "冥想",
  "pill": "用药",
  "tooth": "护齿",
  "run": "跑步",
  "dumbbell": "力量",
  "bike": "骑行",
  "walk": "散步",
  "swim": "游泳",
  "stretch": "拉伸",
  "ball": "球类",
  "mountain": "徒步",
  "book": "阅读",
  "pencil": "写作",
  "code": "编程",
  "language": "语言",
  "music": "音乐",
  "palette": "绘画",
  "camera": "摄影",
  "brain": "学习",
  "home": "日常",
  "coffee": "休息",
  "meal": "饮食",
  "fruit": "水果",
  "clean": "清洁",
  "plant": "植物",
  "pet": "宠物",
  "wallet": "储蓄",
  "target": "目标",
  "timer": "专注",
  "phone": "少看手机",
  "journal": "日记",
  "smile": "心情",
  "people": "社交",
  "globe": "探索",
  "briefcase": "工作"
};
// Each glyph uses a shared 24-unit grid. Broad silhouettes stay legible at 22–28 px.
const tint='var(--tint)',deep='var(--deep)',paper='var(--paper)',solid='currentColor';
const line=(d,w=1.85,color=solid)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
const shape=(d,color=solid)=>`<path d="${d}" fill="${color}"/>`;
const dot=(x,y,r,color=solid)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const box=(x,y,w,h,r,color=solid)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
const group=(angle,body)=>`<g transform="rotate(${angle} 12 12)">${body}</g>`;
const twinkle=(x,y,scale,color=solid)=>`<g transform="translate(${x} ${y}) scale(${scale})">${shape("M0-5C.9-1.6 1.6-.9 5 0 1.6.9.9 1.6 0 5-.9 1.6-1.6.9-5 0-1.6-.9-.9-1.6 0-5",color)}</g>`;

export const PAINT={
 sage:['#42936d','#95d6a0','#20765d'],
 jade:['#18988b','#79d2c0','#106d63'],
 tide:['#288eaa','#89d3df','#176780'],
 plum:['#9274c0','#cfc0ec','#68459a'],
 iris:['#7374c4','#bfc2ed','#515598'],
 rose:['#da6866','#f6b5a4','#b54751'],
 peach:['#e78142','#ffce83','#bb552d'],
 gold:['#dc9828','#fbd482','#aa6715'],
 cocoa:['#aa7256','#eac09a','#75503f'],
 slate:['#577b87','#a7c9cc','#3c5766']
};
const face=(color=deep)=>dot(8.8,10.2,1.1,color)+dot(15.2,10.2,1.1,color)+line("M8.5 14.1q3.5 4 7 0",1.8,color);
const foot=shape('M4 15c-.6-2.3-2.2-5.5-.4-8.3 1.6-2.6 5.4-2.1 6.2.7.7 2.4-.5 5.6-.7 7.6z')+shape('M4.2 16.6h5v1.6a2.5 2.5 0 0 1-5 0z');
const wave='M2.2 15.4q2.5 2.2 4.9 0t4.9 0 4.9 0 4.9 0';
const muscle=box(1.1,9,2.3,6,1.1,deep)+box(3.6,5.8,4.3,12.4,1.9);
const petal=shape('M12 20C5.2 20 2 16.6 1.8 9.6c6 .5 9.4 4 10.2 10.4',tint);
const leafLeft=shape('M11.8 14.3c-6.2.1-9-3.4-9.4-9.2 5.4-.1 9.4 2.7 9.4 9.2',tint);
const tooth='M12 4.3c4.4-2.4 9.5-.8 8.8 5.3-.3 2.9-1.5 4-2.1 7.6-.4 2.6-1.4 4.4-2.9 4.4-2.2 0-1.4-7.8-3.8-7.8s-1.6 7.8-3.8 7.8c-1.5 0-2.5-1.8-2.9-4.4-.6-3.6-1.8-4.7-2.1-7.6-.7-6.1 4.4-7.7 8.8-5.3';
export const HABIT_ART={
 leaf:['sage',shape('M4.4 18.4C.8 9 6.7 4.6 18.9 2.8c1.4-.2 2 .3 2 1.6.4 12.2-5.7 19.4-16.5 14')+shape('M4.4 18.4C.8 9 6.7 4.6 18.9 2.8L4.4 18.4',tint)+line('m3 21 12.6-12.6M9.1 14.9H15M11.4 12.6V9.5',1.8,deep)],
 water:['tide',shape('M12 1.5c-1.2 0-7.9 8.1-7.9 12.6a7.9 7.9 0 0 0 15.8 0C19.9 9.6 13.2 1.5 12 1.5')+shape('M12 1.5C9 9 8.6 17.7 16.6 20.5c-5 3.9-12.5.4-12.5-6.4C4.1 9.6 10.8 1.5 12 1.5',tint)+line('M7.4 14.2q.3 2.6 2.6 3.6',1.65,paper)],
 moon:['plum',shape('M11.2 2.4a.9.9 0 0 1 .7 1.5c-4.5 6.2 1.8 14 8.3 11.1 1.1-.5 1.6.4 1.1 1.3A10 10 0 1 1 11.2 2.4')+shape('M11.2 2.4a.9.9 0 0 1 .7 1.5C8.6 8.5 11 14.2 16 15.4 8.7 16.5 5.8 8.2 11.2 2.4',tint)+twinkle(18.1,6.5,1,'var(--spark)')+dot(14.7,10.3,1,tint)],
 sun:['gold',Array.from({length:8},(_,i)=>group(i*45,line('M12 1.6V4',2.1))).join('')+dot(12,12,5.95,tint)+shape('M6.2 10.5A6 6 0 0 0 17.7 14c-5.6 1.9-10.4-.5-11.5-3.5')],
 heart:['rose',shape('M12 21a1.7 1.7 0 0 1-1-.4C5.1 16.3 1.5 13 1.5 8.9A5.9 5.9 0 0 1 12 5.2 5.9 5.9 0 0 1 22.5 9c0 4-3.6 7.3-9.5 11.6a1.7 1.7 0 0 1-1 .4')+line('M5 9a2.6 2.6 0 0 1 2.6-2.6',1.8,tint)],
 calm:['plum',petal+group(0,'<g transform="translate(24 0) scale(-1 1)">'+petal+'</g>')+shape('M12 2.1c6.8 6.9 6.1 12.8 0 17.9-6.1-5.1-6.8-11 0-17.9')+line('M12 12.7v5.2',1.4,tint)],
 pill:['rose',group(43,box(6.5,1.3,11,21.4,5.5,tint)+shape('M6.5 12h11v5.2a5.5 5.5 0 0 1-11 0z')+line('M9.5 7q0-2.1 2-2.5',1.8,paper)+line('M7.1 12h9.8',1.45,paper))],
 tooth:['tide',shape(tooth,tint)+line('M6.6 9.3q0-3 2.8-2.4',1.9,paper)+twinkle(18.6,5.6,1.06)],
 run:['peach',dot(15.2,4.3,2.65)+line('M3 11.1 7 7l4.3 1.4M9.1 13.2 6.8 17H2.4',2.5,deep)+line('M20.8 10.7h-4L13.6 8l-4.1 6.2 5.4 2.1 1.8 4.7',2.95)+line('m13.6 8-4.1 6.2',4.5)],
 dumbbell:['slate',group(-32,box(5,10.3,14,3.4,1,tint)+muscle+group(180,muscle))],
 bike:['jade',line('M6 12.6a4.1 4.1 0 1 0 0 8.2 4.1 4.1 0 1 0 0-8.2m12 0a4.1 4.1 0 1 0 0 8.2 4.1 4.1 0 1 0 0-8.2',2.05,deep)+line('M5.9 16.7 9 8h6.5l-4.2 8.7H6m3-8.7 2.3 8.7M18 16.7 14.5 4h3.3',1.95)+line('M6.8 6h4',2.2,deep)],
 walk:['sage','<g transform="rotate(-13 6 14) translate(0 1)">'+foot+'</g><g transform="translate(24 -3) scale(-1 1) rotate(-13 6 14)" style="color:var(--tint)">'+foot+'</g>'],
 swim:['tide',line('M3.9 12.6 9 7.5l6.4 4.9M8.9 7.4l4.6-4.2 4.3 1.3',2.45,deep)+dot(18.2,9.2,2.45)+line(wave,2.35)+`<g transform="translate(0 4)">${line(wave,2.25,tint)}</g>`],
 stretch:['jade',dot(12,4.3,2.5)+line('M3.1 6.5C7.8 12 16.2 12 20.9 6.5',2.7)+line('M12 10v5.4',4.6)+line('m6.2 20.7 5.8-5.3 5.8 5.3',2.85,deep)],
 ball:['peach',dot(12,12,10.1)+group(-27,shape('M12 2a10 10 0 0 1 0 20',tint)+line('M12 2.6v18.8M2.4 12h19.2M6 4.5q7.2 7.5 0 15m12 0q-7.2-7.5 0-15',1.3,deep))],
 mountain:['sage',dot(17.8,5.5,3.15,'var(--spark)')+shape('M7.6 19.9 15 8.6q1-1.6 2 .1l5.4 9.5q.9 1.7-1.1 1.7z',tint)+shape('M1.5 18.2 8.4 5.4q1.1-1.9 2.3 0l7.1 12.8q1 1.7-.9 1.7H2.5q-1.9 0-1-1.7')+shape('m6.2 11.6 3.4-6 3.4 6-2.1-.8-1.3 1.3-1.3-1.3z',paper)],
 book:['peach',shape('M1.4 5.3q0-1.4 1.4-1.4 5.4-.5 9.2 2.1 3.8-2.6 9.2-2.1 1.4 0 1.4 1.4v13c0 .8-.6 1.3-1.5 1.2A16.2 16.2 0 0 0 12 21a16.2 16.2 0 0 0-9.1-1.5c-.9.1-1.5-.4-1.5-1.2z',deep)+shape('M2.4 3.3q0-1 1.2-1Q8 2.2 12 5.1v13.8Q8.3 16.4 2.4 17z',tint)+shape('M21.6 3.3q0-1-1.2-1Q16 2.2 12 5.1v13.8q3.7-2.5 9.6-1.9z')+shape('M16.3 3.2q1.3-.5 3-.8v7.9l-1.5-1-1.5 1.9z',paper)+line('M12 5.1v13.8',1,paper)],
 pencil:['gold',group(40,box(8,2,8,16,1.5)+shape('m8 17 4 5 4-5z',tint)+shape('m10.1 19.7 1.9 2.6 1.9-2.6z',deep)+box(8,1.4,8,4.4,1.4,deep)+line('M8 6h8',1.2,paper)+line('M10.3 8.5V15',1.5,tint))],
 code:['slate',box(1.3,3.6,21.4,16.8,3.4)+dot(4.8,6.7,.95,tint)+dot(8.2,6.7,.95,tint)+line('m7.3 11-2.5 2.2 2.5 2.2m9.3 0 2.6-2.2-2.6-2.2M13.1 9.4l-2.2 7.4',1.65,paper)],
 language:['jade',shape('M6.3 2.5h6.4a5 5 0 0 1 5 5v3.2a5 5 0 0 1-5 5H7l-3.4 2.5q-1 .8-1-.6V14a4.8 4.8 0 0 1-1.3-3.3V7.5a5 5 0 0 1 5-5z')+line('m5.9 12 2.6-6 2.6 6m-4.3-1.9h3.5',1.55,paper)+shape('M18.1 9.1a5 5 0 0 1 4.8 5v1.1q0 1.7-1.4 3.2v2.8q0 1.1-.9.6l-3.3-2h-2.2a5.4 5.4 0 0 1-5.3-5.4c0-3.2 2.2-5.3 5.6-5.3z',tint)+line('M13.8 13.3h5.4m-5.4 2.6h3.4',1.3,deep)],
 music:['rose',dot(6,17.8,3.6)+dot(17.3,15.8,3.6)+shape('M7 18V6a1.9 1.9 0 0 1 1.6-2l10-2q2.3-.4 2.3 1.8v12h-2.5V7L9.6 8.8v9.1z')+line('m9.1 6.1 9.3-1.8',1.1,tint)],
 palette:['plum',shape('M12 2a10 10 0 1 0 0 20c3.4 0 3.6-2.8 2.2-4.6-1.3-1.7-.1-3 2.1-3 3.8 0 6.1-1.6 6.1-4.5C22.4 5.6 16.7 2 12 2')+dot(6.4,13.9,1.7,tint)+dot(7.3,8.9,1.7,paper)+dot(12,6.3,1.75,'var(--spark)')+dot(17.4,8.3,1.7,paper)],
 camera:['slate',box(1.5,5.8,21,14.9,3.5)+box(7.2,3,9.6,5.4,2.1)+dot(12,13.2,5.3,tint)+dot(12,13.2,3.1,deep)+dot(13.1,12,1.05,paper)+dot(19,9.2,1.1,'var(--spark)')],
 brain:['rose',shape('M11.3 5.4c-.7-4.7-7.5-3.5-7 1.5-3.3 1.1-3.6 6-.9 7.5C1 18.2 6.7 23.9 10.4 21q1-.8.9-2.8z')+shape('M12.7 5.4c.7-4.7 7.5-3.5 7 1.5 3.3 1.1 3.6 6 .9 7.5C23 18.2 17.3 23.9 13.6 21q-1-.8-.9-2.8z',tint)+line('M4.1 7q3 0 3 2.8m.6 4.6q-2.8 0-2.2 3.7M16.7 9.8q0-2.8 3-2.8m-3.3 7.4q2.8 0 2.2 3.7',1.45,paper)],
 home:['peach',box(4,9,16,12.5,2.9,tint)+shape('M1.7 10.3 10.4 3q1.6-1.4 3.2 0l8.7 7.3c1.5 1.4-.6 3.5-2.2 2.4L12 6l-8.1 6.7c-1.6 1.1-3.7-1-2.2-2.4')+shape('M9 21.5v-5.3c0-4.3 6-4.3 6 0v5.3',deep)],
 coffee:['cocoa',line('M15.6 9.8c8.5-2.1 7.8 7.1-.2 6.1',2.2,deep)+shape('M2.5 9.4q0-1.1 1.2-1.1h12.4q1.1 0 1.1 1.1v4a6 6 0 0 1-6 6H8.6a6 6 0 0 1-6.1-6z')+line('M3.4 21.3h14.3',1.6,tint)+line('M7.6 5.6q-1.2-1.2 0-3.3m4.3 3.3q-1.1-1.2 0-3.3',1.8,tint)],
 meal:['gold',line('M6 3.1v4.6m3.1-4.6v4.6m3.1-4.6v4.6',2.1)+shape('M4.9 7.2h8.4c0 3-1.2 4.7-4.2 4.7s-4.2-1.7-4.2-4.7')+line('M9.1 10v10.4',3)+shape('M19.2 3.4q0-1.7-1.2-1c-3 2.7-3.6 6.9-3.6 10.4q0 1.3 1.3 1.3h.5v6.2a1.5 1.5 0 0 0 3 0z',deep)],
 fruit:['rose',shape('M12 7.7C5.1 4.1.6 10 4.6 18c3.3 6.5 5.7 3.1 7.4 3.1s4.1 3.4 7.4-3.1C23.4 10 19 4.1 12 7.7')+shape('M11.9 6.2q0-4.5 6-4.6-.3 4.9-6 4.6',deep)+line('M6.5 13.7q-.1-2.9 2.1-3.2',1.8,tint)],
 clean:['jade',group(25,line('M12 2.2v9.2',2.8,deep)+box(7.3,9,9.4,5.7,2)+shape('M7.3 13h9.4l1.9 6.9q.3 1.2-1.3 1.2H6.7q-1.5 0-1.2-1.2z',tint)+line('m10.5 16-.5 4m3.5-4 .5 4',1.4))+twinkle(19.8,9.6,.73,'var(--spark)')],
 plant:['sage',leafLeft+shape('M12 11.8C11.4 6 15 2.2 21.7 2c.1 7.2-3.3 9.7-9.7 9.8')+line('M12 9.9V16',1.9,deep)+shape('M5.8 14.5q-.2-.8.8-.8h10.8q1 0 .8.8l-1.1 5.3q-.4 2-2.5 2H9.4q-2.1 0-2.5-2z',deep)],
 pet:['cocoa',dot(3.9,10,2.25,tint)+dot(8.9,5.9,2.58)+dot(15.1,5.9,2.58)+dot(20.1,10,2.25,tint)+shape('M12 10.4c-3.2 0-7.3 4.6-7.3 7.5 0 2.5 1.6 3.6 3.7 3.6 1.3 0 2.2-.8 3.6-.8s2.3.8 3.6.8c2.1 0 3.7-1.1 3.7-3.6 0-2.9-4.1-7.5-7.3-7.5')],
 wallet:['jade',shape('M2 9V7q0-1.7 2-2.2l12.4-2.2q2-.4 2 1.6V9z',deep)+box(2,6.5,19.5,14.6,3.4)+box(13.3,11,9.4,5.9,2.4,tint)+dot(16.6,14,1.1,deep)],
 target:['rose',dot(11.2,12.7,9.5)+dot(11.2,12.7,6.7,paper)+dot(11.2,12.7,4.65,tint)+dot(11.2,12.7,2.4,deep)+line('m11.2 12.7 7.2-7.2',1.9,deep)+shape('M16.6 7.5V4.8L20 1.4v2.7h2.6L19.2 7.5z',deep)],
 timer:['peach',box(8.6,1.1,6.8,2.6,1.2,deep)+line('M12 3v3m6.1 1.4 2.4-2.2',2.2,deep)+dot(12,13.4,8.95)+shape('M12 6.9a6.5 6.5 0 0 1 6.5 6.5H12z',tint)+line('M12 8.1v5.3l3 2.1',1.9,paper)+dot(12,13.4,1.4,paper)],
 phone:['slate',box(4.8,1.2,14.4,21.6,3.8)+box(6.7,3.3,10.6,14.9,2.1,tint)+box(9,2.2,6,2.5,1,deep)+line('M10.8 20.4h2.4',1.5,paper)],
 journal:['plum',box(4.1,2,16.5,20,2.8)+box(7,2,1.5,20,.7,tint)+line('M3 7h2.3m-2.3 5h2.3M3 17h2.3',2,deep)+line('M11.5 8.2h5.3m-5.3 3.3h3.6',1.65,paper)+shape('M14 22v-5.9h3.5V22l-1.75-1.2z',tint)],
 smile:['gold',dot(12,12,10.2,tint)+face()],
 people:['iris',dot(16.6,7.5,3.6,tint)+shape('M11 20.5v-3.4a5.6 5.6 0 0 1 11.2 0v1.2q0 2.2-2.3 2.2z',tint)+dot(9.1,6.7,4.35)+shape('M1.6 18.4a7.5 6.5 0 0 1 15 0q0 2.6-2.6 2.6H4.2q-2.6 0-2.6-2.6')],
 globe:['tide',dot(12,12,10)+line('M12 2.8c-6 4.2-6 14.2 0 18.4m0-18.4c6 4.2 6 14.2 0 18.4M2.9 9h18.2M2.9 15h18.2',1.5,paper)],
 briefcase:['cocoa',line('M8 7V4.6q0-1.6 1.8-1.6h4.4Q16 3 16 4.6V7',2.1,deep)+box(1.6,6,20.8,15.1,3.1)+shape('M1.6 9.1A3.1 3.1 0 0 1 4.7 6h14.6a3.1 3.1 0 0 1 3.1 3.1v2.2q-9.8 4.1-20.8 0z',tint)+box(10.4,11,3.2,5.2,1.2,deep)]
};
