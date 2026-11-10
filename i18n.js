/* =========================================================
   EN / CH. The site is English first; the switch at the end of the nav pill (中文 / EN) shows it
   in Chinese. The choice is remembered (localStorage 'd4-lang'), so every page opens in it.
   Every Chinese word on the site is in this file:
   - UI     : the pages' fixed words, by key. In the HTML an element written data-i18n="key"
              takes ZH.ui[key] as its text (data-i18n-label / -alt / -title for those attributes);
              main.js asks t('key', 'English') for the words it writes itself.
   - PAGES  : each page's <title> and description, by <body data-page>.
   - TAGS   : the tag pills (data.js keeps the English ones as keys).
   - WORKS  : each work's title, subtitle and paragraphs, by slug, in data.js's order. Words that
              are printed on the work itself (slogans, quotes, names) stay in English; a work with
              no Chinese title keeps its own name (Code For Fun, Daily Sprout, 5:50 Cafe …).
   ========================================================= */
const LANG = (() => {
  try { return localStorage.getItem('d4-lang') === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; }
})();

const ZH = {
  ui: {
    'nav.main': '主导航',
    'nav.logo': 'Zihe Wang，UI 设计师，回到作品页',
    'nav.title': 'UI 设计师',
    'nav.project': '作品',
    'nav.work': '作品',
    'nav.play': '游乐区',
    'nav.about': '关于我',
    'nav.soon': '即将上线',
    'skip.work': '跳到作品',
    'skip.content': '跳到正文',

    'home.sticker': '看我的全部作品',
    'home.hint': '抓起玩具 · 扔出去',
    'home.shake': '摇一摇盒子 ↯',
    'home.skip': '跳过开场 →',
    'home.energy': '% 玩具能量',

    'play.coin': '投币',
    'play.loading': '加载中',
    'play.more': '更多作品',
    'play.back': '回到抓娃娃机',
    'play.toSheet': '回到作品列表',

    'work.hi': '哈喽喽喽喽，',
    'work.name': '我是 Zihe Wang',
    'work.good': '我擅长动态设计和 UI 设计。',
    'work.view': '视图',
    'work.gallery': '大图',
    'work.index': '列表',
    'work.six': '六个作品',
    'work.all': '全部作品',
    'index.work': '№ · 作品',
    'index.disc': '类别',
    'index.year': '年份',

    'project.missing': '这个地址没有作品。',
    'project.seeAll': '看全部作品 →',
    'project.next': '下一个作品',
    'project.back': '← 作品',
    'project.backTo': '回到作品',

    'about.title': '本人靠玩具能量运转',
    'about.intro': '我的架子上一直摆满了玩具，但对我来说，它们从来都不只是玩具，而是我的朋友。每次看到它们，我都会得到一种特别的、快乐的能量。对玩具和电子游戏的热爱把我带进了平面设计。找不到想要的零件时，我就自己设计，再用 3D 打印机把它做出来。',
    'about.small': '我以前觉得，平面设计主要就是让东西更好看，就是效果，就是怎么让一张图看起来更酷。现在我更在意图像诞生之前的事：怎么给它定下框架，怎么给它注入情感。',
    'about.closing': '一个好玩具不需要说明书，就能让人露出笑容，你自然能感受到。这就是我希望大家从我的设计作品里体会到的，也许它们甚至能在某个人的架子上占有一席之地。',
    'about.portrait': 'Zihe Wang 戴着墨镜，坐在海边的悬崖上',
    // the CV on the About page
    'about.cv': '履历', 'about.place': '加州帕萨迪纳',
    'about.cv.exp': '工作经历', 'about.cv.edu': '教育', 'about.cv.exh': '展览', 'about.cv.soft': '软件', 'about.cv.lang': '语言',
    'about.cv.exp1.when': '2023 年 7 月 – 10 月', 'about.cv.exp1.role': '游戏 UI 设计师，创梦天地',
    'about.cv.exp1.note': '为《地铁跑酷》中国版设计活动页面、角色选择界面，以及与《名侦探柯南》联动的界面。',
    'about.cv.exp2.when': '2022 年 12 月 – 2023 年 6 月', 'about.cv.exp2.role': 'UI 设计实习生，Shanghai Yitan Network Technology',
    'about.cv.exp2.note': '为一个早期团队的 MVP 移动应用设计核心页面、用户流程和组件，并为语音社交应用 Yu\'er 设计活动图形。',
    'about.cv.edu1.when': '2025 – 2027（预计）', 'about.cv.edu1.role': '平面设计 MFA，ArtCenter 设计学院', 'about.cv.edu1.note': '加州帕萨迪纳 · GPA 3.84',
    'about.cv.edu2.when': '2021 – 2025', 'about.cv.edu2.role': '环境设计学士，集美大学', 'about.cv.edu2.note': '中国厦门',
    'about.cv.exh1.when': '2026 年 6 月 – 12 月', 'about.cv.exh1.role': 'ArtCenter 学生画廊', 'about.cv.exh1.note': 'Under the Cyber Skin（书和海报）、5:50 Cafe（海报）',
    'about.cv.exh2.when': '2026 年 1 月 – 6 月', 'about.cv.exh2.role': 'ArtCenter 学生画廊', 'about.cv.exh2.note': 'Code For Fun（海报）',
    'about.cv.soft1': 'UI 与原型', 'about.cv.soft2': '平面设计', 'about.cv.soft3': '动态与三维', 'about.cv.soft4': '空间与 CAD',
    'about.cv.soft5': '创意编程与 AI', 'about.cv.soft6': '协作工具', 'about.cv.soft6.tools': 'Basecamp、飞书（Lark）',
    'about.cv.tools': 'Figma、Sketch、Photoshop、Illustrator、After Effects、Cinema 4D、Blender、SketchUp、AutoCAD、Unity、p5.js、Claude Code、Codex、FLORA AI、Basecamp、飞书（Lark）',
    'about.cv.lang1': '中文普通话（母语）、英语（流利）',
  },

  pages: {
    home: ['Zihe Wang，UI 设计师 — 作品集', 'UI 设计师 Zihe Wang 的玩具箱。抓起玩具、扔出去，然后打开作品。'],
    work: ['作品 — Zihe Wang，UI 设计师', 'UI 设计师 Zihe Wang 2023 到 2026 年的作品：六个作品大图展示，或者把 20 个作品全部列成表。'],
    about: ['关于我 — Zihe Wang，UI 设计师', '关于 Zihe Wang，一个靠玩具能量运转的UI 设计师。邮箱：ebadudu1234@gmail.com'],
    project: ['作品 — Zihe Wang，UI 设计师', 'UI 设计师 Zihe Wang 的一个作品。'],
    play: ['游乐区 — Zihe Wang，UI 设计师', 'UI 设计师 Zihe Wang 的抓娃娃机，里面装满了笑脸。投一个币，抓一个出来。'],
  },

  tags: {
    BRAND: '品牌', SPACE: '空间', PACKAGING: '包装', WEB: '网页', PRODUCT: '产品',
    EDITORIAL: '编辑设计', EXHIBITION: '展览', EVENT: '活动', MOTION: '动态', MERCH: '周边',
    '3D': '3D', UI: 'UI', ZINE: '小刊', NEWSPAPER: '报纸', TYPOGRAPHY: '字体排印', POSTER: '海报',
    INFORMATION: '信息设计', GAME: '游戏', INTERACTIVE: '互动', WAYFINDING: '导视', DEVICE: '装置',
    STREETSCAPE: '街景', ENVIRONMENTAL: '环境设计', INTERIOR: '室内', VIDEO: '视频',
    // the six on the WORK page: what was designed, and the client's field (data.js `field`)
    BRANDING: '品牌设计', 'RETAIL DESIGN': '零售空间设计', 'PACKAGE DESIGN': '包装设计', 'WEBSITE DESIGN': '网站设计',
    'EXHIBIT DESIGN': '展览设计', 'APP DESIGN': 'App 设计', 'ZINE DESIGN': '小刊设计', 'NEWSPAPER DESIGN': '报纸设计',
    'RETAIL DISPLAY DESIGN': '零售陈列设计', 'PRODUCT DESIGN': '产品设计',
    'ART HISTORY': '艺术史', 'CAFÉ': '咖啡馆', "KIDS' EDUCATION": '少儿教育', GARDENING: '园艺', 'PET GEAR': '宠物用品',
    'GAME DESIGN': '游戏设计', 'UI DESIGN': 'UI 设计', 'BOOK DESIGN': '书籍设计', MERCHANDISE: '周边设计', 'MENTAL HEALTH': '心理健康',
  },

  works: {
    '550-cafe': {
      subtitle: '咖啡馆品牌设计、零售空间设计、包装设计、网站设计',
      lead: '5:50 是一家红糖咖啡馆，面向想在忙碌的一天里安静地重启一下的学生、创意工作者和通勤上班族（18 到 35 岁）。',
      captions: {
        1: '柜台上半圆形的花朵图案砖，让整个空间变成了菜单。',
        2: '墙上的海报邀请大家来集章。',
        8: '杯子和餐具用的是和店里一样的风味图案。',
        10: '“Collect the Moments” 礼盒里，每种风味都有一个小盒子。',
      },
      blocks: [
        '大多数珍珠奶茶都太甜了，而红糖通常被看作一种原料，而不是一种零食。我的设计让红糖成为主角：走进来，选一种红糖，配一份小点，坐下来；店里的花朵图案砖和风味凳子，本身就是菜单。',
        '整套系统来自八种风味：玉米、开心果、花生、腰果、茉莉、桂花、核桃和芝麻。每种风味都变成一个像小花一样的图标，有自己的形状和颜色，这些图标再重复拼成图案砖。店员系着绿色图案围裙，别着风味图标的珐琅徽章，外带纸袋用风味贴纸封口。杯子也有各自的图案，所以温暖、甜度平衡的奶茶和小点心端上桌时，和整个空间说的是同一种语言。',
        'logo 很简单：一个柔和的黄色圆形，里面有一个深色小圆点，再加上用弯曲的展示字体写的 5:50。色板有六个名字：Still、Caramel、Fuji Apples、Freshness、Sun Light 和 Warm Light。墙上的海报邀请大家来集章，“GO NUTS! AT 5:50 CAFE”海报把图案砖带到了街上。“Collect the Moments”礼盒里装着小小的风味盒。',
        '网站给每种风味一个自己的页面，有它的图标、图案和一句话。腰果：“Toasted caramel sweetness, not loud sugar.” 网站开头是大大的 5:50 CAFE 字样和店面上的图案砖，让人觉得还在同一个地方。',
      ],
      text: [
        '大多数珍珠奶茶和甜品都太甜了。网上很多人说传统珍珠奶茶“甜到发腻”，甚至“恶心”。同时，红糖通常被看作一种原料，而不是一种零食。我想改变这一点。5:50 是一家红糖咖啡馆，面向想在忙碌的一天里安静地重启一下的学生、创意工作者和通勤上班族（18 到 35 岁）。这里提供温暖、甜度平衡的奶茶和小点心，而不是浓烈、过甜的珍珠奶茶。到店的流程很简单：走进来，选一款红糖，配一份小点心，然后坐下来。',
        '整套系统来自八种风味：玉米、开心果、花生、腰果、茉莉、桂花、核桃和芝麻。每种风味都变成一个像小花一样的图标，有自己的形状和颜色，这些图标再重复拼成图案砖。logo 很简单：一个柔和的黄色圆形，里面有一个深色小圆点，再加上用弯曲的展示字体写的 5:50。色板有六个名字：Still、Caramel、Fuji Apples、Freshness、Sun Light 和 Warm Light。',
        '图案砖出现在每一个地方。店面上铺满了大块图案砖和漂浮的坚果形状。店里，柜台上有一圈半圆形的花朵图案砖，每张凳子的凳面都是一种风味。店员系着绿色图案围裙，别着风味图标的珐琅徽章。杯子有各自的图案，外带纸袋用风味贴纸封口，墙上的海报邀请大家来集章。我还做了“GO NUTS! AT 5:50 CAFE”海报、网站上的风味页面（腰果：“Toasted caramel sweetness, not loud sugar.”），以及一个“Collect the Moments”礼盒，里面装着小小的风味盒。',
      ],
    },
    switchback: {
      subtitle: '宠物用品产品设计、品牌设计、包装设计',
      lead: 'Switchback 是一套日常用的狗狗系统，用于散步、乘车和喂食。',
      captions: {
        4: '反光滚边让傍晚散步时也看得见。',
        5: '斜挎小包前面带一个碗：几秒钟就能喂食。',
        9: '科技网面肩带和硅胶防滑：一副狗狗真正愿意穿的胸背带。',
        10: '背心的兜帽可以拉链拆装：兜帽一戴一摘，很快。',
      },
      blocks: [
        '和狗相处时，大多数失误都发生在一些小时刻：走出大楼、过马路、上车。三位狗主人告诉我，他们想要的是舒适和一整套系统，而不是更多科技，所以我设计了一副狗狗真正愿意穿的胸背带：稳固但不笨重。',
        '我采访了三位狗主人，他们说的都差不多。“智能”指的是舒适、合身和材料，而不是更多的科技。他们把所有东西当成一个系统来评判，而不是一件件单品。而且他们不喜欢带多余材料的胸背带。尼龙网布可能又扎又硬又热，绑带勒到腋下或肩膀，狗就会僵住不动。绑带很多的胸背带看起来很有保护性，但狗会抗拒穿它。所以缺的不是更多功能，而是一件狗真的愿意穿的胸背带：牢固，但不笨重。',
        'Switchback 是一套日常用的狗狗系统，用于散步、乘车和喂食。胸背带有科技网眼织带、硅胶防滑、荧光青柠色的五金件和一个利落的顶部织带提手。背心有防撕裂外层、打孔网布、反光滚边，还有一个可以用拉链拆装的兜帽：“Hood on, hood off, fast.” logo 是一根连续的线，绕成一个 S，灰色和荧光青柠色配黑色，一直延伸到挂卡包装。',
        '一位主人想要“两只碗的逻辑”：一只装食物，一只装水。出行时，有一个保温包，里面装着折叠碗和食物盒，还有一个正面带碗的小斜挎包。扣点即使在多层衣物下面也很容易摸到，所以出门、上车和中途喂食都又快又顺。“Feed stop in seconds.” “Build your kit.”',
      ],
      text: [
        '和狗相处时，大多数失误都发生在一些小时刻：走出大楼、过马路、上车。我从这些时刻出发，问自己：怎样设计一套宠物装备，让它穿着舒服、用起来简单，并且作为一个系统一起工作，让主人不必再“应付一团混乱”？',
        '我采访了三位狗主人，他们说的都差不多。“智能”指的是舒适、合身和材料，而不是更多的科技。他们把所有东西当成一个系统来评判，而不是一件件单品。而且他们不喜欢带多余材料的胸背带。绑带很多的胸背带看起来很有保护性，但狗会抗拒穿它。所以缺的不是更多功能，而是一件狗真的愿意穿的胸背带。',
        'Switchback 是一套日常用的狗狗系统，用于散步、乘车和喂食。胸背带有科技网眼织带、硅胶防滑、荧光青柠色的五金件和一个利落的顶部织带提手。背心有防撕裂外层、打孔网布、反光滚边、高可见度反光条，还有一个可以用拉链拆装的兜帽。扣点即使在多层衣物下面也很容易摸到。出行时，有一个保温包，里面装着折叠碗和食物盒，还有一个正面带碗的小斜挎包。',
        'logo 是一根连续的线，绕成一个 S。颜色是灰色和荧光青柠色，配黑色。我设计了挂卡包装、一个写着“Clip in. Under layers.”的店内陈列，以及配有短句的生活场景：“Reflect when it matters.” “One system. Two modes.” “Hood on, hood off, fast.” “Feed stop in seconds.” “Build your kit.”',
      ],
    },
    'under-the-cyber-skin': {
      title: '现代神话：赛博皮肤之下',
      subtitle: '编辑设计、展览',
      text: [
        '这是一本关于当代艺术家如何用身体、科技和历史建造新神话的杂志。它分为“艺术与神话”和“神话与艺术”等部分，有评论文章、访谈和艺术家专题，其中包括邱黯雄和马修·巴尼。',
        '封面上，“MODERN MYTHS”用又高又窄的粉色字母排出，字母被切开、拉长，旁边是小小的黑色斜体“Under the Cyber Skin”。内页的长文用经典的衬线字体，大幅的艺术作品图片打破网格。有些跨页让图片满版出血，有些把人物剪成剪影。',
        '然后我把这本杂志带进了空间，做成一个展览方案。标题墙上，大大的黑色字母“under the Cyber skin”环绕着一件雕塑。还有“Modern Myths”的导言墙、一个有大投影屏幕的暗房、一个陈列绘画和雕塑的白色展厅，以及街边的一个海报立方体。',
      ],
    },
    'planting-pen': {
      subtitle: '园艺包装设计、零售陈列设计',
      lead: 'Daily Sprout 是一套给新手的简单种植系统。',
      captions: {
        4: '自己的绿色货架，让 Daily Sprout 从千篇一律的种子包里跳出来。',
        5: '种植笔完成最难的一步：把种子直接放进土里。',
        7: '盒子展开就是一把尺子，教你种子间距和种植深度。',
        8: '每种植物都有自己的补充装盒和颜色，从草莓到香菜。',
      },
      blocks: [
        '对一位 26 岁、租公寓住、有个小阳台的女生来说，种花种菜让人望而却步，种子包看起来都一样，也很难记住种了什么。我的种植笔替你完成最难的一步，把种子直接放进土里；盒子展开就是一把尺子，教你种子间距和种植深度。',
        '我从手绘草图开始，再到干净的结构渲染。材料都是回收的或可回收的：E 楞瓦楞纸板、PaperFoam 托盘、模塑纸浆育苗杯、再生聚丙烯笔身和 PP 种子管。裱贴胶印让满版的绿色、小字、条形码和测量尺都保持清晰。',
        '套装里有一支播种笔、种子替换装、育苗杯，还有一把直接印在包装上的测量尺。打开后，盒子会展开成一把长长的直尺，上面印着“How to Use”，让你边种边学会种子间距和播种深度。里面有一个放六个育苗杯的黄色托盘，还有一个放笔的纸浆托盘。每种植物都有自己的替换盒和颜色：草莓、番茄、辣椒、生菜、罗勒和香菜。',
        'Daily Sprout 这个名字是从四十个备选名字里选出来的；它站在货架通道里，有自己的绿色店内展架，和那些看起来都一样的种子包不一样。',
      ],
      text: [
        'Daily Sprout 是一套给新手的简单种植系统。我为这样一个人设计它：一位 26 岁、租公寓住、有一个小阳台的女生。她工作时间很长，喜欢在家做饭，希望植物能帮她在下班后平静下来。但对她来说，园艺有点吓人：太多种子包看起来都一样，也很难记住自己种了什么。',
        '套装里有一支播种笔、种子替换装、育苗杯，还有一把直接印在包装上的测量尺。它帮你从六个育苗杯开始，学会种子间距和播种深度，之后再把植物移到后院的花园里。盒子是绿色的，配黄色图形，顶部有提手：“Planting Pen. 1 Pen + 5 Seed Refills + 6 Grow Cups.”打开后，盒子会展开成一把长长的直尺，上面印着“How to Use”。里面有一个放六个育苗杯的黄色托盘，还有一个放笔和种子芯的纸浆托盘。笔会把种子直接送进土里。',
        '每种植物都有自己的种子替换盒和颜色：草莓、番茄、辣椒、生菜、罗勒和香菜。材料都是回收的或可回收的：E 楞瓦楞纸板、PaperFoam 托盘、模塑纸浆育苗杯、再生聚丙烯笔身和 PP 种子管。外盒用裱贴胶印（litho-laminate），所以满版的绿色、小字、条形码和测量尺都能保持清晰。我从手绘草图开始，再到干净的结构渲染，最后做出完整的包装和一个 Daily Sprout 店内展架。',
      ],
    },
    sonar: {
      subtitle: '活动视觉、动态、周边',
      text: [
        '为电子音乐节 Sónar 做的视觉识别。它的核心是一个发光的放射状符号，带着柔和、波浪状的花瓣。它可以用不同的颜色：蓝白、紫色和金色，所以能随着舞台和夜晚变化。',
        '“sónar”字标用了锋利的定制字母。海报有三种配色：紫色、蓝色和金色，演出阵容用粗大的字体排出（Bicep (Live)、Richie Hawtin、Boys Noize、Dax J、Icemorph 等），还有 Electronic、Breakbeat、House 和 Techno 这样的曲风标签。',
        '在现场，符号出现在艺人身后的主舞台 LED 墙上；它的白色版本用于投影映射，配合激光打在人群上方。我为主舞台和竖屏做了循环动画，金色的符号在里面慢慢旋转、发光。一段广告牌动画把海报放到了街头的数字屏幕上。周边有一顶别着符号珐琅徽章的黑色渔夫帽，还有印着图案的音乐节服装。',
      ],
    },
    toyukukoku: {
      title: '面具之下',
      subtitle: '编辑设计',
      text: [
        '一本关于《假面骑士》视觉识别的杂志。核心观点是：这个英雄是被电影摄影塑造出来的。低角度构图、实拍动作和简单的特效造就了视觉奇观，战衣不只是一套服装，更是由轮廓、动作和镜头组成的视觉结构。',
        '整本杂志都是黑白的，像老电影的剧照。标题用全大写的粗斜体科技感字体，大大的日文竖排而下，比如“仮面”（面具）和“サイクロン号”（旋风号摩托）。锯齿状的星爆形状像爆炸一样冲进页面，早期的面具草图放在文字旁边。引言讲述幕后故事：“Actors performed amid real gunpowder explosions and motorcycle stunts.”（演员在真实的火药爆炸和摩托车特技中表演。）“Monsters were built from buttons, powder, oil, and handmade mechanisms.”（怪人是用纽扣、粉末、油和手工机关做出来的。）杂志最后讲到《新·假面骑士：序章》，以及拍摄如何从胶片转向数字。',
      ],
    },
    lotus: {
      title: '莲花香烟',
      subtitle: '三维动态图形',
      text: [
        '我的项目是为莲花香烟做的一支创意广告。莲花是一个很受欢迎的中国香烟品牌，和莲花这种花同名。动画一开始，用一种科技感的方式展示香烟如何由烟草、卷纸和滤嘴组装而成。点燃之后，一朵莲花从香烟里长出来，把场景变成一片莲池，烟盒最后才出现。通过把一个工业产品和一个自然而有意义的符号放在一起，我想给这个品牌一个更优雅、更出人意料的形象。',
        '我的情绪板关键词是纯净、生长、蜕变、生命力、涟漪和空灵。色板是粉色、珊瑚色、两种绿色、柔和的黄色和青色。我手绘了分镜，在 Cinema 4D 里用 Redshift 搭建场景、打光，在 After Effects 里做水面的光影，并用 AI 辅助的 UV 流程做了花瓣的材质。',
      ],
    },
    ocupus: {
      title: '人造章鱼',
      subtitle: '三维动态片头',
      text: [
        '一段关于一只被制造出来、而不是天生的章鱼的三维短片头。触手像机器一样搭建：白色的机械关节，上面像吸盘一样叠着一圈圈透明的蓝紫色圆环，里面是柔软的粉色部件。镜头一开始离得很近，沿着圆环滑过，然后拉远，你会看到整条触手在一个白色机械底座上方卷成螺旋。颜色是紫色、蓝色和粉色，配深色背景，圆环像玻璃一样，光从中穿过。',
      ],
    },
    leviairab: {
      subtitle: '包装、品牌',
      text: [
        '梦境回收部（Dream Recovery Department）是一个虚构的机构。它收集并保存人们醒来后遗忘的梦。每一瓶都是一份被找回的梦境样本：打开它，就像打开一段被封存的记忆，短暂地走进一个介于现实与潜意识之间的奇异世界。',
        '这个想法混合了两样东西。来自 H. P. 洛夫克拉夫特的克苏鲁，讲的是对未知的恐惧，那个世界像梦一样，摇摇欲坠。苦艾酒曾被称为“绿仙子”（The Green Fairy），和艺术家、幻觉与疯狂联系在一起。所以第一款产品是利维坦（Leviathan），一款优质苦艾酒（absinthe supérieure），用大苦艾、绿茴芹和茴香酿制，酒精度 68%，700 毫升。它面向城市里的创意人群、梦核（dreamcore）和克苏鲁爱好者，我的关键词是神秘、精致、空灵、仪式感和超现实。',
        '我从一长串备选名字里选定了这个名字。DRD 的 logo 是一扇带眼睛的门，外面是一个锋利的星形框。酒标是黑色的，框里是一只金色的章鱼，下面是一艘沉船。酒标用 UV 数码印刷在 Royal Sundance Eclipse Black 纸上，再烫上金属金色。一共有两个版本：绿色苦艾酒和透明瓶，另外还有一件背后印着章鱼的黑色卫衣，以及海滩上、泳池边和风暴中的场景。',
      ],
    },
    'code-for-fun': {
      subtitle: '少儿教育品牌设计、展览设计、网站设计、App 设计',
      lead: 'Code For Fun 是一个面向 9 岁及以上孩子的编程教育品牌。',
      captions: {
        0: '整栋楼都是品牌：图案砖外立面，和带笑脸的屏幕角色。',
        1: '在展会摊位上，像大脑一样的圆环和极光色变成了空间。',
        4: '前台写着品牌的承诺：“Where Play Meets Promise.”',
        10: '课程名称在任何尺寸下都清楚，从公交站到街头屏幕。',
        12: '网站以 “The power of joyful coding.” 开场。',
      },
      blocks: [
        '孩子想要好玩，家长想要真正的成果，学校需要能够规模化的东西，但大多数平台要么只是好玩，要么太学术。我设计了一个既好玩又认真的品牌，它的承诺就写在大堂前台后面：“Where Play Meets Promise.”',
        'logo 来自大脑。我研究了孩子编程时大脑各个部分在做什么：逻辑和解决问题、做计划、记住语法和规则、读代码。然后我把它变成八个柔和的圆环，组合在一起就像一个大脑。颜色来自极光：极光绿（Aurora Green）和薄荷湖（Mint Lake），再加上蓝色和紫色。在展会展位和彩色房间堆叠而成的快闪店里，圆环和极光色变成了空间。',
        '每门课都有自己的名字和海报。Pixel Lab 是数字艺术和设计。Maker Hub 是动手做工程，用马达、传感器和电路。Robo Lab 做会移动、会感知、会回应的机器人。HTML Hero 教孩子从零做出真正的网页。海报出现在街头的墙上、地铁车厢里和公交站。',
        '字体方面，长版 logo 用 Cy ExtraBold，短词用像素字体 CS League，正文用 Cascadia Code，让一切都带一点代码的感觉。课程名字放到多大都清楚：街头的广告牌、路灯杆上的旗帜和大屏幕上。',
        '网站上写着“The power of joyful coding”，学习 App 记录学习时长和每日任务。角色是一块小屏幕，在 < > 括号之间有一张笑脸，可以变换颜色和情绪。AR 眼镜界面把同一个世界带到了屏幕之外。',
        'Circuit Spark 套件是一套动手做的电子套装：孩子把马达、灯、传感器和声音模块扣在一起，就能看到电是怎么工作的，不需要工具，也不需要会编程。品牌继续延伸到名片、信纸、帆布袋、T 恤、帽子和员工工牌。我还为大楼画了像素网格图标，比如洗手间、电梯和返回。',
      ],
      text: [
        'Code For Fun 是一个面向 9 岁及以上孩子的编程教育品牌。孩子想要好玩，家长想要真正的成果，学校需要能够规模化的东西。大多数平台要么只是好玩，要么太学术。我想要一个既好玩又认真的品牌。',
        'logo 来自大脑。我研究了孩子编程时大脑各个部分在做什么：逻辑和解决问题、做计划、记住语法和规则、读代码。然后我把它变成八个柔和的圆环，组合在一起就像一个大脑。颜色来自极光：极光绿（Aurora Green）和薄荷湖（Mint Lake），再加上蓝色和紫色。字体方面，长版 logo 用 Cy ExtraBold，短词用像素字体 CS League，正文用 Cascadia Code，让一切都带一点代码的感觉。角色是一块小屏幕，在 < > 括号之间有一张笑脸。它可以变换颜色和情绪。',
        '每门课都有自己的名字和海报：Pixel Lab（数字艺术）、Maker Hub（马达、传感器和电路）、Robo Lab（机器人）和 HTML Hero（真正的网页）。然后品牌走进了真实生活：大堂里写着“Where Play Meets Promise”的前台、一个展会展位、一个由彩色房间堆叠而成的快闪店、地铁车厢里、公交站和街头的海报、路灯杆上的旗帜、一个有学习时长和每日任务的学习 App、一个网站（“The power of joyful coding”）、一个 AR 眼镜界面、一个 Circuit Spark 套件盒、员工工牌、名片、信纸、帆布袋、T 恤和帽子。我还为大楼画了像素网格图标，比如洗手间、电梯和返回。',
      ],
    },
    'after-dada': {
      title: '做梦的眼睛',
      subtitle: '艺术史小刊设计',
      blocks: [
        '一本关于达达之后的事情——超现实主义——的小刊。它在 1920 年代初诞生于巴黎，是对一战创伤的激进回应。它不拒绝意义，而是要释放藏在梦、欲望和潜意识里的思维结构。小刊依次讲了概述、《超现实主义宣言》和超现实主义与芭蕾。',
        '并置是超现实主义的核心策略，所以它也成了版式的方法。物件被剪下来，漂浮在页面上：一本打开的书、一把剪刀、一把旧钥匙、一只鞋、一扇打开的门。又高又窄的标题放在大量留白里，配小号的衬线正文。绘画、照片和这些剪纸并排放在一起，一张图会把你带进另一张图，就像在梦里。',
        '安德烈·布勒东 1924 年的《超现实主义宣言》提倡自动写作、梦的逻辑和思想的解放。1920 到 30 年代，这场运动在绘画、诗歌、电影和摄影中繁荣起来，达利、恩斯特、马格利特和曼·雷等艺术家创造出梦一般的图像和奇异的并置。这几个跨页让这些作品占满了版面。',
        '1926 年，马克斯·恩斯特和胡安·米罗受谢尔盖·佳吉列夫委托，为《罗密欧与朱丽叶》设计布景，巴黎首演还引发了一场超现实主义的风波。小刊最后是一条用六个大数字排出的时间线，从 1910 年代一直到今天，并以这句话结尾：“The imagination is on the verge of reclaiming its rights.”（想象力即将夺回它的权利。）',
      ],
      text: [
        '一本关于达达之后的事情——超现实主义——的小刊。它依次讲了概述、《超现实主义宣言》和超现实主义与芭蕾，最后以这句话结尾：“The imagination is on the verge of reclaiming its rights.”（想象力即将夺回它的权利。）',
        '封面是一个戴圆顶礼帽的男人，他的脸被遮住了，像一张超现实照片那样被剪开、拼贴。内页用了又高又窄的标题、大量留白和小号的衬线正文。物件被剪下来，漂浮在页面上：一本打开的书、一把剪刀、一把旧钥匙、一只鞋、一扇打开的门。绘画、照片和这些剪纸并排放在一起，一张图会把你带进另一张图，就像在梦里。',
      ],
    },
    'dada-newspaper': {
      subtitle: '艺术史报纸设计',
      lead: 'DADA! DADA! 是一份关于达达运动的报纸。',
      captions: {
        1: '封底把达达带到当下：“Dada never died, it just went online.”',
        4: '头版：巨大的窄体字，一条红色线描的腿踢过标题。',
        8: '拼贴跨页：“We don\'t make art, we expose the wound.”',
        10: '时间线跟着达达从苏黎世走到纽约、柏林、科隆和汉诺威。',
        11: '“Object = Art”：红色的城市名竖着贯穿整页。',
      },
      blocks: [
        '达达是一场艺术运动、一种思考方式，还是只是一些奇怪的字和古怪的图片？我的报纸用它自己的语气回答：“No rules. No order. Only DADA.”（没有规则，没有秩序，只有达达。）巨大的黑色窄体标题撞进图片里，红色是唯一的额外颜色。',
        '达达诞生于第一次世界大战的创伤。苏黎世没有被炸弹碰到，却没有躲过绝望，流亡的艺术家和作家聚集在咖啡馆和小工作室里；1916 年，雨果·巴尔和埃米·亨宁斯创办了伏尔泰酒馆。美已经失去意义，于是荒诞成了一种语言：偶然、现成品、拼贴、胡言乱语。后面是特里斯坦·查拉的《达达宣言 1918》、曼·雷和拉乌尔·豪斯曼的故事。',
        '一个拼贴跨页写着“We don\'t make art, we expose the wound”（我们不创作艺术，我们揭开伤口），DADA 这个词用红色字母剪出来。时间线跟着达达从苏黎世走到纽约、柏林、科隆和汉诺威。在纽约，“Object = Art”：马塞尔·杜尚 1917 年的《泉》把一个普通的小便池变成现成品，问出了谁来决定什么算艺术。红色的城市名沿着版面竖排而下。',
      ],
      text: [
        '一份关于达达运动的报纸。头版说明了一切：“DADA! DADA! No rules. No order. Only DADA.”（没有规则，没有秩序，只有达达。）',
        '标题巨大、黑色、窄长，直接撞进图片里。一个穿黑白条纹紧身衣的人在头版和封底的字母之间跳跃。红色是唯一的额外颜色：红色的城市名竖排而下（New York、Paris），一幅红色线描的腿从标题上踢过。内页有这样一些文章：“Dada Means \'Nothing\' Shakes the Art World”、特里斯坦·查拉的《达达宣言 1918》、“Object = Art”、“Riot on Stage”，还有一个拼贴跨页写着“We don\'t make art, we expose the wound”（我们不创作艺术，我们揭开伤口），DADA 这个词用红色字母剪出来。封底以“Blurring the Lines Between Art and Life”（模糊艺术与生活的界线）结束。',
      ],
    },
    'game-zine': {
      title: '电量不足，没有童年',
      subtitle: '编辑设计、小刊',
      text: [
        '一本关于我 2000 年代童年游戏的小刊。封面上，一个戴墨镜的小孩坐在一台老旧的米色电脑里，标题是“Low Battery, No Childhood”。',
        '每个跨页都是一段回忆：诺基亚手机上的老贪吃蛇、在学校玩的《Dad n\' Me》、《Crazy Flasher》、扔水球的《泡泡堂》，还有一页 Flash 小游戏，比如黄金矿工、森林冰火人、火柴人战争、Happy Wheels 和植物大战僵尸。标题用像素字体，正文用像旧屏幕一样的等宽字体，粉色的手写批注和页面“对话”：“Nahhh these gives me so much nostalgia.” “Flash games are crazy.” 小小的粉色像素方块、吃豆人的幽灵和迷你游戏角色待在角落里。',
      ],
    },
    'modular-typefaces': {
      title: '模块化字体',
      subtitle: '字体排印、海报、信息设计',
      text: [
        '我把课堂笔记变成了一套分类系统：四张海报，每张都承载着笔记里的基本信息。',
        '我用一种模块化字体来搭建字母：一个十字形的模块不断重复、堆叠成图案。每张海报给模块一种自己的表面：拼贴的太空照片周围是灰色的斜面，半调人像上覆盖着白色条纹，一组小图网格上方是带噪点的白色质感，一墙杂志剪报上叠着柔和的 3D 渐变。引语沿着边缘排列：“Art reveals hidden structures of society.”（徐坦）、“Art ought never to try to be popular.”（王尔德）和“First thought, best thought.”（杰克·凯鲁亚克）。',
      ],
    },
    allodox: {
      subtitle: '心理健康游戏设计、UI 设计、书籍设计、周边设计',
      lead: 'Allodox 是一款互动像素游戏，让你以一个很难做选择的人的身份去生活。',
      captions: {
        7: '开始界面定下基调：深蓝色的夜晚城市，和一个头是显示器的主角。',
        8: '每个选择都是一个对话框，连穿什么也是：运动服、西装、背带裤还是便装。',
        12: '房间和街道让玩家从一个小选择走向下一个。',
        16: '研究内容走出屏幕，变成一份关于缓解选择困难的折页。',
      },
      blocks: [
        '信息那么多、选择那么多，做决定会让人感到压力，甚至害怕；没有选择困难的人，很难理解有选择困难的人，很多人甚至把它误认为抑郁症。我的游戏让你以一个很难做选择的人的身份去生活，让人看到：做选择其实没那么难。',
        'Allodox 是一款互动像素游戏，让你以一个很难做选择的人的身份去生活。基于我自己遇到过的两难和我在游戏设计方面的实习，我设计了关卡、场景和任务。',
        '主角的头是一台显示器，脸是一块蓝屏，穿着西装、打着红领带。世界是一座深蓝色的夜晚城市，有房间和街道，小小的选择不断以对话框的形式弹出来。',
        '我还设计了 logo、开始、退出和 Game Over 画面、角色精灵图，以及一本解释研究过程的书。目标是帮助人们看到：做选择其实没那么难。',
      ],
      text: [
        '我的灵感来自日常生活。今天我们有那么多信息、那么多选择，做决定会让人感到压力，甚至害怕。但没有选择困难的人，很难理解有选择困难的人。很多人甚至把它误认为抑郁症，也不去在意它。',
        'Allodox 是一款互动像素游戏，让你以一个很难做选择的人的身份去生活。基于我自己遇到过的两难和我在游戏设计方面的实习，我设计了关卡、场景和任务。主角的头是一台显示器，脸是一块蓝屏，穿着西装、打着红领带。世界是一座深蓝色的夜晚城市，有房间和街道，小小的选择不断以对话框的形式弹出来。我还设计了 logo、开始、退出和 Game Over 画面、角色精灵图，以及一本解释研究过程的书。目标是帮助人们看到：做选择其实没那么难。',
      ],
    },
    'ungreen-shop': {
      title: 'Ungreen Shop（UGS）',
      subtitle: '品牌、动态图形、包装',
      text: [
        '很多人一听到“添加剂”这个词就害怕。在调研中，我发现大多数反对添加剂的人其实并不太了解它们，而包装上全是枯燥、难懂的文字和数字。Ungreen Shop 不假装零添加。它故意把添加剂和真实的用量展示出来，而且用一种好玩的方式。口号是：不宣传“0”，宣传食品添加剂的适量添加。它面向 10 到 30 多岁的年轻人。',
        '字体是品牌的核心。在显微镜下，很多添加剂，比如磷酸、苯甲酸钾、柠檬酸、碳酸氢钠和阿斯巴甜，都呈现出带小点的圆形结构。我提取了这个圆，用它搭建了一整套泡泡一样的字母和数字。logo 从“UNGREEN SHOP”变成了一个简短的“UGS”胶囊。',
        '每个包装都用大大的泡泡字母展示它的添加剂和用量，比如“Potassium Benzoate 0.05%”（苯甲酸钾）、“Gelatine 0.1%”（明胶）、“Bicarbonate 0.2%”（碳酸氢盐）和“Citric Acid 0.05%”（柠檬酸）。颜色是粉、紫、蓝、绿，带着闪亮的镭射感。有糖果、肉、苏打水、水果、无糖汽水、酸奶和牛奶的包装盒，每一个都摆在货架上，配着价签和二维码。动态部分，我做了像游戏一样的短视频，比如一个水中游戏、一台带 PUSH 按钮的自动售货机和一台掌上游戏机，泡泡字母在里面弹来弹去。',
      ],
    },
    yiwugo: {
      subtitle: '品牌、导视系统、前端设计',
      text: [
        '义乌小商品市场闻名全世界，但在那里很难找到路。规划很混乱，也没有清晰的品牌。这里的人也习惯成群结队、一起做生意。所以我选择蜜蜂作为 IP 角色，因为蜜蜂是群居的，而且很勤劳。',
        '蜜蜂穿着黄黑条纹上衣、黑裤子和一双大运动鞋。它搬箱子、推推车，在摊位之间跑来跑去。我画了它的三视图和很多姿势。“YIWUGO”logo 是手绘的粗黑字母，颜色是黄色、青柠绿和粉色。小小的黄色巴士和汽车在页面上跑过，像一条送货路线。',
        '品牌承诺是“Accept the world with tolerance, link the world with trust”（以包容接纳世界，以信任连接世界），品牌价值是“Add the wings of a dream for small goods”（为小商品插上梦想的翅膀）。从这里出发，我做了市场各区域的导视地图，各类商品（毛绒玩具、项链、戒指、气球、电动玩具等）和扶梯、电梯、厕所的图标，一个找店铺和物流的 App，一本讲述市场从 1980 到 2002 年历史的宣传册，一张“Yiwu Calendar”（义乌日历）海报，还有海报、帆布袋和 T 恤。',
      ],
    },
    'nuclear-tide': {
      title: '核潮进化者',
      subtitle: '互动装置设计',
      text: [
        '灵感来自日本排放核污水。截至 2024 年 11 月 4 日，福岛核电站已经完成第 10 次排放，总量达 78,300 吨。我相信生命是有韧性的，能进化来适应环境；但在恶劣的条件下，它可能会以越来越不正常的方式变异。我不希望这变成常态。所以我现在就把它想象出来，作为一个警告。',
        '装置是一张病床，一个由透明塑料做成的生物像触手一样铺在上面。床边立着一台钢制机器，上面有装着发光绿水的罐子，管子把水输送给生物，就像呼吸机。对我来说，强迫海洋生物呼吸核污水，就像人在临终时被家人用呼吸机维持着生命。骨骼是光敏树脂，身体是塑料，管子是 PVC，水是荧光染料，水壶是 PMMA，过滤器是玻璃，床和底座是不锈钢。我从对萤火鱿和鲎等海洋生物的研究开始，然后画草图、画图纸、做渲染，最后亲手把它做了出来。',
      ],
    },
    'old-street': {
      title: '旧墙新生：察阳老街更新改造',
      subtitle: '街景更新、环境设计',
      text: [
        '察阳老街位于福建福安阳头。明清时期，阳头是闽东内河上重要的商贸之地，如今是福建省省级历史文化街区。老街长约 260 米，宽只有约 4 米。这里还保留着一座老码头和明、清、民国时期的房屋，和六条小巷一起形成“一街六巷”的格局。',
        '但如今老街显得很疲惫。立面风格五花八门，已经和老街原本的气质不相符。墙面裸露、破旧，屋顶有违章加建，空调、电线和店招到处乱挂。街道狭窄，人车混行，也没有可以坐下来休息的地方。大多数店铺都是同一类，所以老街缺少活力。',
        '我想给老街一个新的生命，让它成为福安人每天可以慢下来、散散步、放松的地方。我保留了老建筑和它们的尺度，给木结构建筑做了木质店面，给砖混墙面贴上小青砖，并把电线埋到地下。我的重点是东、西两个入口和街道立面。',
      ],
    },
    restaurant: {
      title: '摩登律动，昼夜变换：餐厅设计',
      subtitle: '室内设计，团队项目 | 我负责：CAD 平面图和彩色平面图',
      text: [
        '为福建三明万达金街做的一个餐厅设计。我们的顾客是 20 到 40 岁的人，大多是 90 后，他们下班后想找一个好地方休息和玩乐。',
        '设计的出发点是闽江。一条柔和、弯曲的路径像河流一样穿过餐厅中间。它把人们引进来，并把空间分成两部分。平面包括一个户外区域，有石板路、草地和一把大伞下的圆形座位区；一个带“Hi~ Welcome Happy”玻璃墙的入口；室内用餐区、吧台和洗手间。亮点是一条长长的橙色丝带装置，它缠绕着一根柱子，然后变成吧台。材料有木材、水泥、大理石和不锈钢。',
        '在我们五个人的团队里，我负责画 CAD 平面图和彩色平面图。',
      ],
    },
  },
};

/* the word for `key` in the current language; `en` is the English (main.js keeps its own words) */
function t(key, en) {
  return LANG === 'zh' && key in ZH.ui ? ZH.ui[key] : en;
}
const tagName = (tag) => (LANG === 'zh' && ZH.tags[tag]) || tag;

if (LANG === 'zh') {
  document.documentElement.lang = 'zh-CN';
  // the pixel face for Chinese (Fusion Pixel, OFL), only loaded when the site is in Chinese:
  // it stands in for Sticky and Silkscreen, which have no Chinese letters
  const font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = 'assets/fonts/fusion-pixel/fusion-pixel.css';
  document.head.append(font);

  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n, el.textContent); });
  [['label', 'aria-label'], ['alt', 'alt'], ['title', 'title']].forEach(([k, attr]) => {
    document.querySelectorAll(`[data-i18n-${k}]`).forEach((el) => el.setAttribute(attr, t(el.getAttribute(`data-i18n-${k}`), el.getAttribute(attr))));
  });
  const page = ZH.pages[document.body.dataset.page];
  if (page) {
    document.title = page[0];
    document.querySelector('meta[name="description"]')?.setAttribute('content', page[1]);
  }
  PROJECTS.forEach((p) => Object.assign(p, ZH.works[p.slug]));
}
