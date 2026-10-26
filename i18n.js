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
    'nav.logo': 'Zihe Wang，平面设计师，回到作品页',
    'nav.title': '平面设计师',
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

    'play.machine': '抓娃娃机',
    'play.title': '抓一个作品',
    'play.how': '用 ← → 键（或下面的箭头按钮）移动爪子，再按 GRAB（或空格）抓。每抓到一个玩具，就打开我的一个作品。',
    'play.coin': '投币',
    'play.shelf': '我的架子',
    'play.empty': '清空架子',
    'play.tries': '次数',
    'play.grab': '抓',
    'play.move': '移动爪子',
    'play.left': '向左',
    'play.right': '向右',
    'play.got': '你抓到了',
    'play.open': '打开作品 →',
    'play.keep': '继续玩',
    'play.ready': '← → 移动 · 抓',
    'play.miss1': '差一点！',
    'play.miss2': '就差一点点！',
    'play.miss3': '再试一次',
    'play.slip': '哎呀，掉了',
    'play.win': '抓到了！',
    'play.noCoin': '没有次数了 · 请投币',
    'play.full': '架子满了！20 / 20',
    'play.offline': '抓娃娃机需要联网',

    'work.hi': '哈喽喽喽喽，',
    'work.name': '我是 Zihe Wang',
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

    'about.title': '警告：本人靠玩具能量运转',
    'about.intro': '我的架子上一直摆满了玩具。对我来说，它们从来都不只是玩具，而是我的朋友。每次看到它们，我都会得到一种特别的、快乐的能量。对玩具和电子游戏的热爱把我带进了平面设计。找不到想要的零件时，我就自己设计，再用 3D 打印机把它做出来。',
    'about.small': '我以前觉得，平面设计主要就是让东西更好看。我在意效果，在意怎么让一张图看起来更酷。现在我更在意图像诞生之前的事：怎么给它定下框架，怎么给它注入情感。一个好玩具不需要说明书，就能让人露出笑容。它一句话也不说，人们却能感受到。这就是我希望大家从我的作品里体会到的。',
    'about.closing': '我希望我设计的每一件东西，都能在某个人的架子上占有一席之地。',
    'about.portrait': 'Zihe Wang 戴着墨镜，坐在海边的悬崖上',
  },

  pages: {
    home: ['Zihe Wang，平面设计师 — 作品集', '平面设计师 Zihe Wang 的玩具箱。抓起玩具、扔出去，然后打开作品。'],
    work: ['作品 — Zihe Wang，平面设计师', '平面设计师 Zihe Wang 2023 到 2026 年的作品：六个作品大图展示，或者把 20 个作品全部列成表。'],
    about: ['关于我 — Zihe Wang，平面设计师', '关于 Zihe Wang，一个靠玩具能量运转的平面设计师。邮箱：ebadudu1234@gmail.com'],
    project: ['作品 — Zihe Wang，平面设计师', '平面设计师 Zihe Wang 的一个作品。'],
    play: ['游乐区 — Zihe Wang，平面设计师', '平面设计师 Zihe Wang 的抓娃娃机：抓到一个玩具，就打开一个作品。'],
  },

  tags: {
    BRAND: '品牌', SPACE: '空间', PACKAGING: '包装', WEB: '网页', PRODUCT: '产品',
    EDITORIAL: '编辑设计', EXHIBITION: '展览', EVENT: '活动', MOTION: '动态', MERCH: '周边',
    '3D': '3D', UI: 'UI', ZINE: '小刊', NEWSPAPER: '报纸', TYPOGRAPHY: '字体排印', POSTER: '海报',
    INFORMATION: '信息设计', GAME: '游戏', INTERACTIVE: '互动', WAYFINDING: '导视', DEVICE: '装置',
    STREETSCAPE: '街景', ENVIRONMENTAL: '环境设计', INTERIOR: '室内', VIDEO: '视频',
  },

  works: {
    '550-cafe': {
      subtitle: '品牌识别、空间、包装、网页',
      text: [
        '大多数珍珠奶茶和甜品都太甜了。网上很多人说传统珍珠奶茶“甜到发腻”，甚至“恶心”。同时，红糖通常被看作一种原料，而不是一种零食。我想改变这一点。5:50 是一家红糖咖啡馆，面向想在忙碌的一天里安静地重启一下的学生、创意工作者和通勤上班族（18 到 35 岁）。这里提供温暖、甜度平衡的奶茶和小点心，而不是浓烈、过甜的珍珠奶茶。到店的流程很简单：走进来，选一款红糖，配一份小点心，然后坐下来。',
        '整套系统来自八种风味：玉米、开心果、花生、腰果、茉莉、桂花、核桃和芝麻。每种风味都变成一个像小花一样的图标，有自己的形状和颜色，这些图标再重复拼成图案砖。logo 很简单：一个柔和的黄色圆形，里面有一个深色小圆点，再加上用弯曲的展示字体写的 5:50。色板有六个名字：Still、Caramel、Fuji Apples、Freshness、Sun Light 和 Warm Light。',
        '图案砖出现在每一个地方。店面上铺满了大块图案砖和漂浮的坚果形状。店里，柜台上有一圈半圆形的花朵图案砖，每张凳子的凳面都是一种风味。店员系着绿色图案围裙，别着风味图标的珐琅徽章。杯子有各自的图案，外带纸袋用风味贴纸封口，墙上的海报邀请大家来集章。我还做了“GO NUTS! AT 5:50 CAFE”海报、网站上的风味页面（腰果：“Toasted caramel sweetness, not loud sugar.”），以及一个“Collect the Moments”礼盒，里面装着小小的风味盒。',
      ],
    },
    switchback: {
      subtitle: '产品设计、品牌',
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
      subtitle: '包装设计',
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
      subtitle: '品牌识别、空间、UI',
      text: [
        'Code For Fun 是一个面向 9 岁及以上孩子的编程教育品牌。孩子想要好玩，家长想要真正的成果，学校需要能够规模化的东西。大多数平台要么只是好玩，要么太学术。我想要一个既好玩又认真的品牌。',
        'logo 来自大脑。我研究了孩子编程时大脑各个部分在做什么：逻辑和解决问题、做计划、记住语法和规则、读代码。然后我把它变成八个柔和的圆环，组合在一起就像一个大脑。颜色来自极光：极光绿（Aurora Green）和薄荷湖（Mint Lake），再加上蓝色和紫色。字体方面，长版 logo 用 Cy ExtraBold，短词用像素字体 CS League，正文用 Cascadia Code，让一切都带一点代码的感觉。角色是一块小屏幕，在 < > 括号之间有一张笑脸。它可以变换颜色和情绪。',
        '每门课都有自己的名字和海报：Pixel Lab（数字艺术）、Maker Hub（马达、传感器和电路）、Robo Lab（机器人）和 HTML Hero（真正的网页）。然后品牌走进了真实生活：大堂里写着“Where Play Meets Promise”的前台、一个展会展位、一个由彩色房间堆叠而成的快闪店、地铁车厢里、公交站和街头的海报、路灯杆上的旗帜、一个有学习时长和每日任务的学习 App、一个网站（“The power of joyful coding”）、一个 AR 眼镜界面、一个 Circuit Spark 套件盒、员工工牌、名片、信纸、帆布袋、T 恤和帽子。我还为大楼画了像素网格图标，比如洗手间、电梯和返回。',
      ],
    },
    'after-dada': {
      title: '做梦的眼睛',
      subtitle: '编辑设计、小刊',
      text: [
        '一本关于达达之后的事情——超现实主义——的小刊。它依次讲了概述、《超现实主义宣言》和超现实主义与芭蕾，最后以这句话结尾：“The imagination is on the verge of reclaiming its rights.”（想象力即将夺回它的权利。）',
        '封面是一个戴圆顶礼帽的男人，他的脸被遮住了，像一张超现实照片那样被剪开、拼贴。内页用了又高又窄的标题、大量留白和小号的衬线正文。物件被剪下来，漂浮在页面上：一本打开的书、一把剪刀、一把旧钥匙、一只鞋、一扇打开的门。绘画、照片和这些剪纸并排放在一起，一张图会把你带进另一张图，就像在梦里。',
      ],
    },
    'dada-newspaper': {
      subtitle: '编辑设计、报纸',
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
      subtitle: '互动游戏',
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
  font.href = 'https://cdn.jsdelivr.net/npm/@vp-tw/cjk-web-fonts-fusion-pixel-font@0.0.1/dist/12px/monospaced/zh_hans/Fusion-Pixel-12px-Monospaced-Simplified-Chinese.css';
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
