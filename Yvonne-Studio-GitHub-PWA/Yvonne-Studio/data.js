/* ==========================================================================
   Yvonne's Studio · data.js
   --------------------------------------------------------------------------
   这里是整个工作台的“静态配置层”：
   - 站点名、副标题、主题、问候语
   - 72 条设计师网站导航
   - 36 套风格色卡
   - 24 条 AI 提示词
   - 8 份风格档案 + 2026 年度色种子缓存
   - 节假日、便签色、内置拼贴素材、环境音配置
   只改这个文件，就能替换大部分初始内容；页面内新增/修改的数据会另存到 localStorage。
   ========================================================================== */

(function () {
  'use strict';

  const APP = {
    name: "Yvonne's Studio",
    subtitle: 'PERSONAL WORKSPACE',
    owner: 'Yvonne',
    schemaVersion: 1,
    defaultTheme: 'rose',
    storagePrefix: 'ah.v1',
    quotes: [
      'quiet progress is still progress.',
      'collect slowly, create deliberately.',
      'make room for the unfinished.',
      'soft by nature, wild at heart.',
      'small hours, deep work.',
      'a little order, a little wonder.'
    ]
  };

  /* ------------------------------------------------------------------------
     皮肤：只改 CSS 变量，不碰结构
     ------------------------------------------------------------------------ */
  const THEMES = {
    rose: {
      label: '粉雾',
      en: 'ROSE HAZE',
      note: '毛绒 · 雾粉卡纸',
      swatches: ['#EEC5CB', '#F4E7DF', '#221A17']
    },
    noir: {
      label: '夜航',
      en: 'NIGHT FLIGHT',
      note: '炭黑 · 奶油字',
      swatches: ['#1A1716', '#D9C9BC', '#B88993']
    },
    blush: {
      label: '浅樱',
      en: 'PALE BLUSH',
      note: '浅粉条纹 · 米白纸',
      swatches: ['#F4DBD7', '#FBF5EC', '#5B3D3B']
    }
  };

  /* ------------------------------------------------------------------------
     栏目
     ------------------------------------------------------------------------ */
  const NAV_ITEMS = [
    { id: 'today', label: '今日', icon: 'flower', en: 'TODAY' },
    { id: 'plan', label: '计划', icon: 'check', en: 'PLAN' },
    { id: 'mood', label: '灵感板', icon: 'spark', en: 'MOOD' },
    { id: 'library', label: '集萃室', icon: 'grid', en: 'LIBRARY' },
    { id: 'trends', label: '风向', icon: 'wind', en: 'TRENDS' },
    { id: 'studio', label: '画室', icon: 'pen', en: 'STUDIO' },
    { id: 'room', label: '房间', icon: 'moon', en: 'ROOM' },
    { id: 'role', label: '角色', icon: 'user', en: 'ROLE' },
    { id: 'moodlog', label: '心情', icon: 'heart', en: 'MOOD LOG' }
  ];

  const VIEW_META = {
    today: {
      title: '今日',
      kicker: 'TODAY',
      sub: '先把今天过成一张干净的纸。'
    },
    plan: {
      title: '计划',
      kicker: 'PLAN',
      sub: '分类、拆解，然后一件一件完成。'
    },
    mood: {
      title: '灵感板',
      kicker: 'MOODBOARD',
      sub: '三块拼贴画布，收住正在发生的事情。'
    },
    library: {
      title: '集萃室',
      kicker: 'LIBRARY',
      sub: '灵感、色卡与提示词的私人资料架。'
    },
    trends: {
      title: '风向',
      kicker: 'TRENDS',
      sub: '年度色、风格档案，以及正在发生的审美。'
    },
    studio: {
      title: '画室',
      kicker: 'STUDIO',
      sub: '一块不需要对任何人解释的画布。'
    },
    room: {
      title: '房间',
      kicker: 'ROOM',
      sub: '便签、插画与一点白噪音。'
    },
    role: {
      title: '角色',
      kicker: 'ROLE ENGINE',
      sub: '让虚拟角色按概率写待办、便签与心情。'
    },
    moodlog: {
      title: '心情',
      kicker: 'MOOD LOG',
      sub: '把情绪按时间挂在一条会呼吸的树上。'
    }
  };

  /* ------------------------------------------------------------------------
     任务分类 / 便签色
     ------------------------------------------------------------------------ */
  const TASK_CATEGORIES = [
    { id: 'cat-work', name: '品牌项目', color: '#B87882', order: 0 },
    { id: 'cat-studio', name: '个人创作', color: '#8C9A83', order: 1 },
    { id: 'cat-study', name: '学习输入', color: '#7E91A0', order: 2 },
    { id: 'cat-life', name: '生活杂事', color: '#B79A70', order: 3 }
  ];

  const NOTE_COLORS = [
    { id: 'rose', label: '雾粉', paper: '#F2CCD0', ink: '#4B2C31' },
    { id: 'butter', label: '奶油黄', paper: '#F3E2B7', ink: '#4D4025' },
    { id: 'sage', label: '鼠尾草', paper: '#D8E0CE', ink: '#38432F' },
    { id: 'sky', label: '雾蓝', paper: '#D5E2E5', ink: '#31464B' },
    { id: 'lilac', label: '丁香', paper: '#DED3E5', ink: '#43364D' },
    { id: 'cream', label: '米白', paper: '#F1E8D9', ink: '#4A4033' }
  ];

  /* 便签形状：新建时随机选择，CSS clip-path 渲染 */
  const NOTE_SHAPES = [
    {
      id: 'square',
      label: '方形',
      clip: 'inset(0 round 7px)'
    },
    {
      id: 'circle',
      label: '圆形',
      clip: 'circle(50% at 50% 50%)'
    },
    {
      id: 'heart',
      label: '心形',
      clip: 'polygon(50% 100%, 4% 56%, 4% 27%, 23% 7%, 50% 24%, 77% 7%, 96% 27%, 96% 56%)'
    },
    {
      id: 'diamond',
      label: '菱形',
      clip: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)'
    },
    {
      id: 'leaf',
      label: '叶形',
      clip: 'polygon(4% 9%, 96% 0, 88% 96%, 0 88%)'
    },
    {
      id: 'ticket',
      label: '票根',
      clip: 'polygon(0 8%, 10% 0, 90% 0, 100% 8%, 100% 92%, 90% 100%, 10% 100%, 0 92%)'
    }
  ];

  const MOOD_EMOJIS = ['😄', '🥰', '😌', '😐', '🥲', '😤'];

  /* 全站心情 Emoji 池；角色引擎也直接复用这一份，不单独配置 */
  const globalEmojiPool = MOOD_EMOJIS;

  /* 虚拟角色初始配置；用户编辑后的版本会写入 localStorage.ah.v1.roles */
  const roleSystem = {
    roles: [{
      id: 'r1',
      name: '小明',
      settings: {
        todoRate: 0.3,
        noteRate: 0.2,
        moodRate: 0.3,
        chatRate: 0.5,
        autoCompleteRate: 0.8,
        cooldownValue: 1,
        cooldownUnit: 'hours'
      },
      pools: {
        todos: ['去买咖啡', '整理灵感板'],
        notes: ['今天阳光真好', '记得多喝水'],
        chats: ['我也这么觉得', '好累啊想休息']
      }
    }]
  };

  /* ------------------------------------------------------------------------
     节假日：只标法定节日主日期，可在后续年份继续补
     ------------------------------------------------------------------------ */
  const HOLIDAYS = {
    '2026-01-01': '元旦',
    '2026-02-17': '春节',
    '2026-04-05': '清明',
    '2026-05-01': '劳动节',
    '2026-06-19': '端午',
    '2026-09-25': '中秋',
    '2026-10-01': '国庆',
    '2027-01-01': '元旦',
    '2027-02-06': '春节',
    '2027-04-05': '清明',
    '2027-05-01': '劳动节',
    '2027-06-09': '端午',
    '2027-09-15': '中秋',
    '2027-10-01': '国庆'
  };

  /* ------------------------------------------------------------------------
     集萃室 · 72 个网站（12 类 × 6）
     ------------------------------------------------------------------------ */
  const SITES = [
    /* 01 灵感采集 */
    { name: 'Behance', url: 'https://www.behance.net/', category: '灵感采集', description: '全球创意作品集，先看完整项目再看局部。' },
    { name: 'Pinterest', url: 'https://www.pinterest.com/', category: '灵感采集', description: '图片瀑布流，用来建立视觉情绪与关键词。' },
    { name: 'Dribbble', url: 'https://dribbble.com/', category: '灵感采集', description: '界面、图标与视觉细节的短平快灵感。' },
    { name: 'Are.na', url: 'https://www.are.na/', category: '灵感采集', description: '无算法的内容收藏与主题研究空间。' },
    { name: 'Cosmos', url: 'https://www.cosmos.so/', category: '灵感采集', description: '更安静、更策展化的视觉收藏夹。' },
    { name: 'Savee', url: 'https://savee.it/', category: '灵感采集', description: '设计师常用的高密度视觉参考流。' },

    /* 02 UI/UX 参考 */
    { name: 'Mobbin', url: 'https://mobbin.com/', category: 'UI/UX 参考', description: '真实 App / Web 界面截图与流程拆解。' },
    { name: 'Godly', url: 'https://godly.website/', category: 'UI/UX 参考', description: '偏先锋、重排版的网页灵感目录。' },
    { name: 'Land-book', url: 'https://land-book.com/', category: 'UI/UX 参考', description: '落地页版式与内容结构参考。' },
    { name: 'Awwwards', url: 'https://www.awwwards.com/', category: 'UI/UX 参考', description: '获奖级网页体验与动效案例。' },
    { name: 'Httpster', url: 'https://httpster.net/', category: 'UI/UX 参考', description: '干净、有态度的网站收录。' },
    { name: 'Lapa Ninja', url: 'https://www.lapa.ninja/', category: 'UI/UX 参考', description: '落地页与营销站的高质量合集。' },

    /* 03 网页与作品集 */
    { name: 'Framer', url: 'https://www.framer.com/', category: '网页与作品集', description: '高完成度作品集与营销站搭建工具。' },
    { name: 'Webflow', url: 'https://webflow.com/', category: '网页与作品集', description: '可视化建站与交互动效。' },
    { name: 'Cargo', url: 'https://cargo.site/', category: '网页与作品集', description: '设计师作品集的老牌选择。' },
    { name: 'Readymag', url: 'https://readymag.com/', category: '网页与作品集', description: '编辑器友好的编辑式网页。' },
    { name: 'Semplice', url: 'https://www.semplice.com/', category: '网页与作品集', description: '基于 WordPress 的作品集系统。' },
    { name: 'Tilda', url: 'https://tilda.cc/', category: '网页与作品集', description: '模块化页面与长页叙事。' },

    /* 04 字体排印 */
    { name: 'Typewolf', url: 'https://www.typewolf.com/', category: '字体排印', description: '字体搭配与网页排印案例。' },
    { name: 'Fonts In Use', url: 'https://fontsinuse.com/', category: '字体排印', description: '真实项目里的字体使用档案。' },
    { name: 'Google Fonts', url: 'https://fonts.google.com/', category: '字体排印', description: '免费可商用字体与配对建议。' },
    { name: 'Future Fonts', url: 'https://www.futurefonts.xyz/', category: '字体排印', description: '独立字体厂的实验字体。' },
    { name: 'Fontshare', url: 'https://www.fontshare.com/', category: '字体排印', description: '免费高质量字体库。' },
    { name: 'Pangram Pangram', url: 'https://pangrampangram.com/', category: '字体排印', description: '当代商业字体与视觉样张。' },

    /* 05 色彩工具 */
    { name: 'Coolors', url: 'https://coolors.co/', category: '色彩工具', description: '快速生成、锁定与导出配色。' },
    { name: 'Color Hunt', url: 'https://colorhunt.co/', category: '色彩工具', description: '社区策展的四色方案。' },
    { name: 'Adobe Color', url: 'https://color.adobe.com/', category: '色彩工具', description: '色轮、对比度与主题提取。' },
    { name: 'Happy Hues', url: 'https://www.happyhues.co/', category: '色彩工具', description: '带场景示例的配色灵感。' },
    { name: 'Realtime Colors', url: 'https://www.realtimecolors.com/', category: '色彩工具', description: '在真实页面上即时预览配色。' },
    { name: 'Khroma', url: 'https://www.khroma.co/', category: '色彩工具', description: '用 AI 学习你的色彩偏好。' },

    /* 06 图标与插画 */
    { name: 'Iconify', url: 'https://iconify.design/', category: '图标与插画', description: '聚合多套开源图标的统一入口。' },
    { name: 'Phosphor Icons', url: 'https://phosphoricons.com/', category: '图标与插画', description: '多字重、气质柔和的图标系统。' },
    { name: 'Lucide', url: 'https://lucide.dev/', category: '图标与插画', description: '干净一致的线性图标集。' },
    { name: 'Streamline', url: 'https://www.streamlinehq.com/', category: '图标与插画', description: '大量风格化图标与插画。' },
    { name: 'Blush', url: 'https://blush.design/', category: '图标与插画', description: '可组合的插画生成器。' },
    { name: 'Open Doodles', url: 'https://www.opendoodles.com/', category: '图标与插画', description: '松弛的手绘人物涂鸦素材。' },

    /* 07 图片与纹理 */
    { name: 'Unsplash', url: 'https://unsplash.com/', category: '图片与纹理', description: '免费高分辨率摄影图库。' },
    { name: 'Pexels', url: 'https://www.pexels.com/', category: '图片与纹理', description: '免费图片与视频素材。' },
    { name: 'Freepik', url: 'https://www.freepik.com/', category: '图片与纹理', description: '矢量、照片与模板综合库。' },
    { name: 'Pixel Surplus', url: 'https://pixelsurplus.com/', category: '图片与纹理', description: '设计师向免费素材与纹理。' },
    { name: 'Resource Boy', url: 'https://resourceboy.com/', category: '图片与纹理', description: '高质量样机、纹理与笔刷。' },
    { name: 'Texture Labs', url: 'https://texturelabs.org/', category: '图片与纹理', description: '可商用纸张、墙面与自然纹理。' },

    /* 08 3D 与动效 */
    { name: 'Spline', url: 'https://spline.design/', category: '3D 与动效', description: '浏览器里的轻量 3D 与互动场景。' },
    { name: 'LottieFiles', url: 'https://lottiefiles.com/', category: '3D 与动效', description: 'Lottie 动效素材与预览。' },
    { name: 'Rive', url: 'https://rive.app/', category: '3D 与动效', description: '实时交互动画与状态机。' },
    { name: 'Jitter', url: 'https://jitter.video/', category: '3D 与动效', description: '快速做产品动效与社交视频。' },
    { name: 'Blender', url: 'https://www.blender.org/', category: '3D 与动效', description: '开源 3D 建模、渲染与动画。' },
    { name: 'Cinema 4D', url: 'https://www.maxon.net/en/cinema-4d', category: '3D 与动效', description: '商业 3D 与动态设计主力工具。' },

    /* 09 AI 创作 */
    { name: 'Midjourney', url: 'https://www.midjourney.com/', category: 'AI 创作', description: '以审美见长的图像生成工具。' },
    { name: 'Adobe Firefly', url: 'https://www.adobe.com/products/firefly.html', category: 'AI 创作', description: '与 Adobe 工作流衔接的生成式工具。' },
    { name: 'Ideogram', url: 'https://ideogram.ai/', category: 'AI 创作', description: '擅长文字与海报排版的图像模型。' },
    { name: 'Recraft', url: 'https://www.recraft.ai/', category: 'AI 创作', description: '面向品牌与矢量资产的 AI 设计工具。' },
    { name: 'Krea', url: 'https://www.krea.ai/', category: 'AI 创作', description: '实时生成、放大与视觉实验。' },
    { name: 'Playground', url: 'https://playground.com/', category: 'AI 创作', description: '画布式 AI 图像编辑与生成。' },

    /* 10 设计系统 */
    { name: 'Design Systems Repo', url: 'https://designsystemsrepo.com/', category: '设计系统', description: '公开设计系统与组件规范索引。' },
    { name: 'Material Design', url: 'https://m3.material.io/', category: '设计系统', description: 'Google 的 Material 3 规范与组件。' },
    { name: 'Apple HIG', url: 'https://developer.apple.com/design/human-interface-guidelines/', category: '设计系统', description: 'Apple 平台的人机界面指南。' },
    { name: 'Untitled UI', url: 'https://www.untitledui.com/', category: '设计系统', description: '大体量 Figma UI 组件与页面。' },
    { name: 'Tailwind UI', url: 'https://tailwindui.com/', category: '设计系统', description: '成体系的 Tailwind 页面与组件。' },
    { name: 'Radix', url: 'https://www.radix-ui.com/', category: '设计系统', description: '无样式、可访问性优先的组件原语。' },

    /* 11 学习与社区 */
    { name: 'Nielsen Norman Group', url: 'https://www.nngroup.com/', category: '学习与社区', description: '可用性、研究与方法论的长期资料库。' },
    { name: 'Smashing Magazine', url: 'https://www.smashingmagazine.com/', category: '学习与社区', description: '前端、设计与体验的深度文章。' },
    { name: 'A List Apart', url: 'https://alistapart.com/', category: '学习与社区', description: '网页标准与内容设计的经典站点。' },
    { name: 'Interaction Design Foundation', url: 'https://www.interaction-design.org/', category: '学习与社区', description: '交互设计系统课程与术语库。' },
    { name: 'Figma Community', url: 'https://www.figma.com/community', category: '学习与社区', description: '社区文件、插件与设计系统。' },
    { name: "It's Nice That", url: 'https://www.itsnicethat.com/', category: '学习与社区', description: '全球创意行业的人物与作品报道。' },

    /* 12 效率工具 */
    { name: 'Notion', url: 'https://www.notion.so/', category: '效率工具', description: '文档、数据库与个人知识库。' },
    { name: 'Figma', url: 'https://www.figma.com/', category: '效率工具', description: '界面设计、原型与协作。' },
    { name: 'Miro', url: 'https://miro.com/', category: '效率工具', description: '无限白板与工作坊协作。' },
    { name: 'Linear', url: 'https://linear.app/', category: '效率工具', description: '克制、快速的项目与问题管理。' },
    { name: 'Raycast', url: 'https://www.raycast.com/', category: '效率工具', description: 'macOS 上的快捷启动与自动化。' },
    { name: 'Notion Calendar', url: 'https://www.notion.com/product/calendar', category: '效率工具', description: '与 Notion 数据库相连的日历。' }
  ].map(function (site, index) {
    return Object.assign({}, site, {
      id: 'site-' + (index + 1),
      order: index
    });
  });

  /* ------------------------------------------------------------------------
     集萃室 · 36 套色卡
     ------------------------------------------------------------------------ */
  const PALETTES = [
    /* 柔雾粉彩 */
    { name: '雾粉晨曦', category: '柔雾粉彩', colors: ['#F6EDE9', '#E8C9C4', '#C98F92', '#7D5B62', '#2E2426'] },
    { name: '奶油樱花', category: '柔雾粉彩', colors: ['#FBF4EC', '#F4D9D5', '#E7B2B7', '#B87B86', '#5D3A42'] },
    { name: '灰紫低语', category: '柔雾粉彩', colors: ['#F3EFF3', '#D9CFDD', '#B5A3BE', '#7D6B8A', '#423847'] },
    { name: '鼠尾草雾', category: '柔雾粉彩', colors: ['#F1F0E8', '#D9DEC9', '#AEB99E', '#7A8874', '#394038'] },
    { name: '海盐蓝调', category: '柔雾粉彩', colors: ['#EEF4F4', '#CCDDE0', '#92B6BD', '#567F87', '#253E43'] },
    { name: '杏桃奶油', category: '柔雾粉彩', colors: ['#FFF3E4', '#F6D8B8', '#E8AF83', '#B97955', '#5A3928'] },

    /* 复古纸感 */
    { name: '旧报纸', category: '复古纸感', colors: ['#F1E8D8', '#D8C6AA', '#A98E6C', '#6E5740', '#2C2720'] },
    { name: '烟草与墨', category: '复古纸感', colors: ['#E9DFCD', '#C8B08A', '#8A6A4A', '#4B3A2E', '#1C1713'] },
    { name: '褪色玫瑰', category: '复古纸感', colors: ['#EAD8D2', '#C9A6A0', '#A57874', '#6D4C4B', '#2B2223'] },
    { name: '橄榄书房', category: '复古纸感', colors: ['#E6E2CE', '#C2C0A1', '#8A8C69', '#565A41', '#23251B'] },
    { name: '砖红电影', category: '复古纸感', colors: ['#F0DDD2', '#D8A58F', '#B0664F', '#71392E', '#241715'] },
    { name: '奶油咖啡', category: '复古纸感', colors: ['#F5EBDD', '#E0C9AE', '#BE9B79', '#7C5D49', '#2F231B'] },

    /* 静谧自然 */
    { name: '苔原晨雾', category: '静谧自然', colors: ['#EEF0E9', '#CDD4C4', '#9FAA95', '#667363', '#2F3830'] },
    { name: '森林深处', category: '静谧自然', colors: ['#E6E9DD', '#BCC8B3', '#7F967C', '#4C654E', '#1B2A20'] },
    { name: '沙丘日落', category: '静谧自然', colors: ['#F7E8D5', '#E9C49B', '#CE8F62', '#8E573C', '#3D271F'] },
    { name: '冰川湖', category: '静谧自然', colors: ['#EFF5F6', '#CBE0E3', '#99C0C9', '#5E8894', '#2B3E45'] },
    { name: '稻田金', category: '静谧自然', colors: ['#F7EFD7', '#E7D39A', '#BFA35A', '#806A37', '#34301E'] },
    { name: '雨后石', category: '静谧自然', colors: ['#EDF0EE', '#CDD5D1', '#9AA7A1', '#5F6F69', '#2B3531'] },

    /* 高对比夜色 */
    { name: '午夜霓虹', category: '高对比夜色', colors: ['#0F1115', '#1C2230', '#415A77', '#A3C4D9', '#E8B4B8'] },
    { name: '黑胶粉', category: '高对比夜色', colors: ['#121012', '#2B2026', '#6D3A4B', '#C77C93', '#F2D6DC'] },
    { name: '深空蓝', category: '高对比夜色', colors: ['#0B1320', '#182A44', '#2E4E75', '#7FA5C4', '#E8D9C5'] },
    { name: '墨绿剧场', category: '高对比夜色', colors: ['#0E1512', '#1C2A23', '#3B5547', '#9A8E6B', '#E7D9BD'] },
    { name: '红酒暗房', category: '高对比夜色', colors: ['#160F12', '#331B22', '#65303B', '#A9606B', '#EBC9C2'] },
    { name: '黑白银幕', category: '高对比夜色', colors: ['#0D0D0D', '#1F1F1F', '#5E5E5E', '#BDBDBD', '#F4F1EA'] },

    /* 甜酷金属 */
    { name: '液态银', category: '甜酷金属', colors: ['#F2F3F5', '#D5D9E0', '#A7AFBA', '#666E7C', '#22252B'] },
    { name: '香槟金', category: '甜酷金属', colors: ['#F8F0E3', '#E9D6B8', '#C9A86B', '#8A6A3E', '#30261B'] },
    { name: '铬粉', category: '甜酷金属', colors: ['#F6E8EF', '#E5BCCC', '#C987A5', '#7D4B67', '#2D1E28'] },
    { name: '冰蓝金属', category: '甜酷金属', colors: ['#EEF4F8', '#CFE0EA', '#9DBCD0', '#5C7F99', '#243441'] },
    { name: '铜锈绿', category: '甜酷金属', colors: ['#E9EEE7', '#C5D2C8', '#8FA79A', '#A9744C', '#45332A'] },
    { name: '极光紫', category: '甜酷金属', colors: ['#F0ECF7', '#D9CCEB', '#B49BD8', '#775A9E', '#2D243B'] },

    /* 极简中性 */
    { name: '纸白', category: '极简中性', colors: ['#FBF9F4', '#F0EDE5', '#D8D2C5', '#8E887C', '#2F2C27'] },
    { name: '石墨铅笔', category: '极简中性', colors: ['#F4F4F1', '#DEDEDA', '#B8B8B1', '#77776F', '#292927'] },
    { name: '亚麻灰', category: '极简中性', colors: ['#F2EEE8', '#DFD8CD', '#C1B7A7', '#8C8273', '#3A352E'] },
    { name: '燕麦奶', category: '极简中性', colors: ['#FAF4EA', '#EDE0CE', '#D8C3A5', '#A18A6D', '#493D30'] },
    { name: '冷调水泥', category: '极简中性', colors: ['#F0F1F1', '#D9DCDD', '#B4B9BC', '#7E8589', '#303538'] },
    { name: '黑咖啡', category: '极简中性', colors: ['#F4EFE9', '#DCD2C6', '#B5A697', '#6B5C4D', '#241E19'] }
  ].map(function (palette, index) {
    return Object.assign({}, palette, {
      id: 'palette-' + (index + 1),
      tags: [palette.category],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    });
  });

  /* ------------------------------------------------------------------------
     集萃室 · 24 条 AI 提示词（8 类 × 3）
     ------------------------------------------------------------------------ */
  const PROMPTS = [
    {
      title: '水彩小鹿 · 站姿白底',
      category: '插画风格',
      prompt: 'a small watercolor fawn, standing full body, soft cream background, delicate brush strokes, light brown spots, lots of negative space, storybook illustration',
      tags: ['水彩', '动物', '留白']
    },
    {
      title: '纸艺分层拼贴',
      category: '插画风格',
      prompt: 'layered paper cut-out collage, torn paper edges, subtle drop shadows between layers, muted cream and dusty pink palette, flat lay, editorial illustration',
      tags: ['纸艺', '拼贴', '编辑感']
    },
    {
      title: '单色线稿 · 无阴影',
      category: '插画风格',
      prompt: 'clean single-weight ink line art, no shading, minimal contour drawing, coloring-book style, pure black on warm white paper, generous white space',
      tags: ['线稿', '极简', '黑白']
    },
    {
      title: '哑光充气织物',
      category: '质感材质',
      prompt: 'matte inflatable nylon fabric, puffy quilted surface, soft diffuse sheen, fine woven texture, no plastic gloss, soft studio light, close-up',
      tags: ['织物', '哑光', '充气']
    },
    {
      title: '液态铬金属',
      category: '质感材质',
      prompt: 'liquid chrome metal, mirror-polished surface, sharp reflections, iridescent pink-purple rim light, dark studio backdrop, macro product photography',
      tags: ['铬', '金属', '高光']
    },
    {
      title: 'Riso 孔版颗粒',
      category: '质感材质',
      prompt: 'risograph print texture, two spot inks only, visible halftone dots, slight color misregistration, grainy uncoated paper, retro print feel',
      tags: ['Riso', '颗粒', '印刷']
    },
    {
      title: '窗边柔光静物',
      category: '摄影布光',
      prompt: 'quiet still life by a window, soft north-facing daylight, sheer curtain diffusion, gentle shadows, dust in the air, muted film colors, 50mm lens',
      tags: ['柔光', '静物', '胶片']
    },
    {
      title: '闪光灯直打 · 派对',
      category: '摄影布光',
      prompt: 'direct on-camera flash party photography, harsh flash, candid motion, deep shadows, slightly overexposed skin, 1990s point-and-shoot aesthetic, grainy 35mm film',
      tags: ['直闪', '派对', '90s']
    },
    {
      title: '博物馆展陈光',
      category: '摄影布光',
      prompt: 'museum display lighting, precise spotlights, dark ambient room, warm halo on a single object, deep falloff, luxurious quiet atmosphere, architectural photography',
      tags: ['展陈', '聚光', '暗调']
    },
    {
      title: '静奢品牌识别',
      category: '品牌视觉',
      prompt: 'quiet luxury brand identity, warm ivory and tobacco brown palette, high-contrast serif wordmark, generous margins, blind emboss on textured paper, minimal art direction',
      tags: ['静奢', '品牌', '衬线']
    },
    {
      title: '手作护肤品牌',
      category: '品牌视觉',
      prompt: 'artisanal skincare brand identity, botanical line illustrations, recycled kraft paper, muted sage and oat palette, stamped logo, soft natural light, tactile packaging',
      tags: ['护肤', '手作', '自然']
    },
    {
      title: '独立杂志封面',
      category: '品牌视觉',
      prompt: 'independent magazine cover, editorial grid, oversized serif headline, one striking cropped photograph, limited two-color print, visible paper grain, smart negative space',
      tags: ['杂志', '编辑', '排版']
    },
    {
      title: '雨天咖啡馆窗边',
      category: '空间氛围',
      prompt: 'cozy cafe interior on a rainy afternoon, condensation on the window, warm amber pendant lights, worn wooden tables, quiet cinematic mood, soft film grain',
      tags: ['咖啡馆', '雨天', '暖光']
    },
    {
      title: '深夜书房',
      category: '空间氛围',
      prompt: 'late-night studio, single warm desk lamp, stacked books and paper samples, deep shadows, quiet creative atmosphere, muted brown and charcoal palette, film photography',
      tags: ['书房', '深夜', '暖灯']
    },
    {
      title: '日式侘寂卧室',
      category: '空间氛围',
      prompt: 'japandi bedroom, lime plaster walls, low oak platform bed, linen bedding, one ceramic vase, soft morning light, wabi-sabi imperfection, calm neutral palette',
      tags: ['Japandi', '侘寂', '晨光']
    },
    {
      title: '玻璃感 3D 产品',
      category: '3D 产品',
      prompt: 'translucent frosted glass 3D product, soft internal glow, rounded bevels, pastel gradient backdrop, caustic light patterns, octane render, minimalist composition',
      tags: ['3D', '玻璃', '产品']
    },
    {
      title: '柔软黏土角色',
      category: '3D 产品',
      prompt: 'soft clay 3D character, fingerprint texture, rounded shapes, pastel palette, studio softbox lighting, shallow depth of field, playful handcrafted look',
      tags: ['黏土', '角色', '柔光']
    },
    {
      title: '金属香氛瓶',
      category: '3D 产品',
      prompt: 'brushed metal perfume bottle on a travertine plinth, hard directional light, long elegant shadow, warm gray backdrop, luxury product photography, high detail',
      tags: ['香氛', '金属', '商业']
    },
    {
      title: '安静的少女肖像',
      category: '角色设定',
      prompt: 'portrait of a quiet young woman, soft freckles, natural brows, loose dark hair, oversized linen shirt, window light, gentle film grain, understated editorial beauty',
      tags: ['肖像', '自然', '编辑']
    },
    {
      title: '复古绘本小狐狸',
      category: '角色设定',
      prompt: 'a small fox in a vintage storybook, gouache on textured paper, warm muted palette, charming imperfect shapes, cozy forest background, hand-painted children book illustration',
      tags: ['绘本', '狐狸', '水粉']
    },
    {
      title: 'Y2K 数字少女',
      category: '角色设定',
      prompt: 'Y2K digital girl, chrome accessories, glossy lip, butterfly hair clips, iridescent lavender lighting, dreamcore haze, early 2000s magazine aesthetic, soft bloom',
      tags: ['Y2K', '梦核', '铬']
    },
    {
      title: '瑞士网格海报',
      category: '海报排版',
      prompt: 'Swiss international style poster, strict modular grid, oversized Helvetica headline, one red accent, generous white space, precise alignment, offset print texture',
      tags: ['瑞士', '网格', '海报']
    },
    {
      title: '手写拼贴海报',
      category: '海报排版',
      prompt: 'mixed-media collage poster, torn paper, handwritten annotations, masking tape, xerox texture, off-register black type, warm cream background, raw zine energy',
      tags: ['拼贴', '手写', 'Zine']
    },
    {
      title: '东方留白书封',
      category: '海报排版',
      prompt: 'eastern minimalist book cover, rice paper texture, vertical calligraphic title, one small red seal, vast negative space, subtle deboss, quiet literary atmosphere',
      tags: ['东方', '留白', '书封']
    }
  ].map(function (prompt, index) {
    return Object.assign({}, prompt, {
      id: 'prompt-' + (index + 1),
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    });
  });

  /* ------------------------------------------------------------------------
     风向 · 8 份风格档案（本地种子缓存）
     ------------------------------------------------------------------------ */
  const TREND_SEED = {
    year: 2026,
    colorOfYear: {
      name: 'Cloud Dancer',
      cnName: '云上舞白',
      hex: '#F0EEE9',
      pantone: 'PANTONE 11-4201',
      story: '一束轻盈、带呼吸感的白色，像一张被光擦亮的空白纸。它不抢夺视线，而是为别的颜色留出位置，提醒我们在喧闹里重新获得安静与专注。',
      sourceName: 'Pantone Color Institute',
      sourceUrl: 'https://www.pantone.com/articles/press-releases/pantone-announces-color-of-the-year-2026-cloud-dancer',
      publishedAt: '2025-12-04'
    },
    profiles: [
      {
        id: 'style-quiet-luxury',
        name: 'Quiet Luxury',
        cnName: '静奢',
        tagline: '不靠 Logo，用材质和留白说话。',
        description: '低饱和的中性色、昂贵的触感、克制的字体层级。重点不是“看起来贵”，而是每一处都经得起靠近看。',
        keywords: ['羊绒', '亚麻', '暖米白', '盲压', '衬线'],
        colors: ['#F3EDE3', '#D8C7B3', '#A88C6E', '#5C4A3B', '#211C18'],
        typography: '高对比衬线标题 + 极小号无衬线辅助信息',
        material: '羊毛、亚麻、磨砂玻璃、盲压纸',
        layout: '大留白、窄栏文字、单点视觉',
        promptTip: 'quiet luxury, tactile neutral palette, blind emboss, editorial spacing'
      },
      {
        id: 'style-coquette',
        name: 'Coquette',
        cnName: '浪漫娇俏',
        tagline: '丝带、蕾丝和一点点不讲道理的甜。',
        description: '把少女感从幼稚里捞出来：用低饱和粉、细密蕾丝、丝带和柔焦，做成带一点旧时光气的浪漫。',
        keywords: ['丝带', '蕾丝', '樱花粉', '柔焦', '珍珠'],
        colors: ['#F7E8E5', '#EFC8CA', '#D79AA3', '#9A5E68', '#3D2529'],
        typography: '优雅手写体 + 高对比衬线',
        material: '缎面、蕾丝、珍珠、薄纱',
        layout: '中心对称、椭圆画框、叠加装饰',
        promptTip: 'coquette aesthetic, silk ribbon, lace, soft focus, pearl details'
      },
      {
        id: 'style-neo-brutalism',
        name: 'Neo-Brutalism',
        cnName: '新粗野',
        tagline: '把边框、黑字和原色直接摊在桌面上。',
        description: '拒绝过度修饰。粗黑描边、硬边色块、可见网格和略带冒犯的排版，让信息本身成为装饰。',
        keywords: ['粗描边', '原色', '硬阴影', '网格', '系统字'],
        colors: ['#F7F3EA', '#111111', '#E6533B', '#F2C230', '#3C5BD6'],
        typography: '粗重无衬线 + 等宽标签',
        material: '未涂布纸、荧光油墨、胶带',
        layout: '硬边分区、错位网格、巨大编号',
        promptTip: 'neo-brutalist layout, thick black outlines, raw primary colors, visible grid'
      },
      {
        id: 'style-japandi',
        name: 'Japandi',
        cnName: '日式侘寂',
        tagline: '让材料的老去也成为设计的一部分。',
        description: '日式的空与北欧的暖相遇。灰米色、亚麻、原木、手工陶器，以及不完美的边缘。',
        keywords: ['灰米', '亚麻', '原木', '手工陶', '留白'],
        colors: ['#F1EDE4', '#D8D1C2', '#A9A18E', '#6F6A5D', '#2A2924'],
        typography: '细字重无衬线 + 温和衬线',
        material: '亚麻、原木、粗陶、灰泥',
        layout: '低重心、不对称、自然光',
        promptTip: 'japandi interior, lime plaster, linen, wabi-sabi, soft morning light'
      },
      {
        id: 'style-y2k-chrome',
        name: 'Y2K Chrome',
        cnName: '千禧铬',
        tagline: '银色、膨胀、闪光，像 2000 年的未来。',
        description: '把数字乌托邦做得更精致：液态铬、气泡感 3D、冰蓝与粉色渐变，以及一点刻意的失真。',
        keywords: ['液态铬', '气泡', '冰蓝', '粉色渐变', '闪光'],
        colors: ['#EAF4FA', '#B9D8E8', '#C8A7D8', '#875FA3', '#1E1B2A'],
        typography: '细长无衬线 + 装饰性斜体',
        material: '镜面金属、透明亚克力、闪光膜',
        layout: '中心漂浮、环形构图、强反光',
        promptTip: 'Y2K chrome, liquid metal, iridescent gradient, dreamcore, soft bloom'
      },
      {
        id: 'style-cottagecore',
        name: 'Cottagecore',
        cnName: '田园手作',
        tagline: '花园、果酱、晒过太阳的亚麻布。',
        description: '不追求效率的浪漫。手绘植物、格纹、奶油黄和陶土色，像一本被翻旧的乡间食谱。',
        keywords: ['手绘植物', '格纹', '奶油黄', '陶土', '果酱'],
        colors: ['#F8F0DA', '#E7D3A8', '#B8C29A', '#A8735A', '#4A3A2A'],
        typography: '手写体 + 旧式衬线',
        material: '棉麻、陶土、藤编、蜡纸',
        layout: '满版小图案、手账式拼贴、柔边',
        promptTip: 'cottagecore, hand-painted botanicals, gingham, warm cream, rustic still life'
      },
      {
        id: 'style-dopamine',
        name: 'Dopamine',
        cnName: '多巴胺',
        tagline: '高饱和不是吵闹，是给情绪一个出口。',
        description: '在灰扑扑的日常里放几颗糖。亮黄、珊瑚、钴蓝与草绿，用大色块和圆润形状提升情绪。',
        keywords: ['亮黄', '珊瑚', '钴蓝', '圆润', '大色块'],
        colors: ['#FFF3B0', '#FF7A59', '#3D6BFF', '#79C267', '#1F1F1F'],
        typography: '圆润无衬线 + 超粗标题',
        material: '亮面塑料、毛毡、彩色亚克力',
        layout: '色块碰撞、超大字号、俏皮图标',
        promptTip: 'dopamine colors, bold color blocking, rounded shapes, playful editorial design'
      },
      {
        id: 'style-editorial-minimal',
        name: 'Editorial Minimal',
        cnName: '编辑极简',
        tagline: '像一本只印了必要信息的杂志。',
        description: '精准的网格、克制的黑白、单张强图与足够大的标题。每一个元素都有位置，没有一个是多余的。',
        keywords: ['网格', '黑白', '强图', '大标题', '细线'],
        colors: ['#FAF8F3', '#E3DED3', '#9A958A', '#3B3934', '#111111'],
        typography: '大号衬线标题 + 小号中性无衬线',
        material: '哑光纸、黑白摄影、细线',
        layout: '严格栏格、非对称留白、图片出血',
        promptTip: 'editorial minimalism, strict grid, oversized serif, one strong image, paper texture'
      }
    ],
    updatedAt: '2026-11-28T00:00:00.000Z',
    source: 'seed',
    lastError: ''
  };

  /* ------------------------------------------------------------------------
     灵感板 · 内置素材库（内联 SVG，保证 Canvas 导出不污染）
     ------------------------------------------------------------------------ */
  const MATERIALS = [
    {
      id: 'mat-torn-paper',
      name: '奶油撕纸',
      w: 480,
      h: 320,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#5b4237" flood-opacity=".20"/></filter><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fffaf0"/><stop offset="1" stop-color="#eadbc7"/></linearGradient></defs><g filter="url(#s)"><path d="M38 40 L442 26 L456 272 L410 286 L360 276 L310 294 L260 280 L210 296 L160 280 L110 294 L54 278 L30 250 Z" fill="url(#p)"/><path d="M56 66 L420 50" stroke="#c8b49c" stroke-width="1" opacity=".7"/></g><text x="96" y="166" font-family="Georgia,serif" font-size="42" fill="#3d3028" letter-spacing="2">notes to self</text><text x="100" y="206" font-family="Arial,sans-serif" font-size="12" fill="#8c7764" letter-spacing="4">KEEP THE GOOD ONES</text></svg>`
    },
    {
      id: 'mat-rose-tape',
      name: '玫瑰胶带',
      w: 520,
      h: 170,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="170" viewBox="0 0 520 170"><defs><filter id="s"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#4a2731" flood-opacity=".22"/></filter></defs><g transform="rotate(-7 260 85)" filter="url(#s)"><rect x="20" y="42" width="480" height="84" rx="2" fill="#e6b7bd" opacity=".78"/><rect x="20" y="42" width="480" height="84" fill="none" stroke="#d79aa3" stroke-dasharray="2 5" opacity=".55"/><g fill="#fff" opacity=".28"><circle cx="80" cy="64" r="1.4"/><circle cx="140" cy="100" r="1.2"/><circle cx="220" cy="70" r="1.3"/><circle cx="300" cy="104" r="1.1"/><circle cx="390" cy="72" r="1.3"/><circle cx="460" cy="100" r="1.2"/></g><text x="252" y="95" text-anchor="middle" font-family="Courier New,monospace" font-size="15" fill="#6d3c47" letter-spacing="6">SAVE THIS MOMENT</text></g></svg>`
    },
    {
      id: 'mat-botanical',
      name: '橄榄枝',
      w: 360,
      h: 480,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="480" viewBox="0 0 360 480"><rect width="360" height="480" fill="#f7f0e4"/><g fill="none" stroke="#6f7a58" stroke-width="2.2" stroke-linecap="round"><path d="M182 420 C166 336 160 266 190 190 C208 142 224 112 240 78"/><path d="M175 354 C138 338 126 306 132 284 C163 286 178 312 184 342"/><path d="M166 300 C128 286 118 254 124 230 C155 234 172 260 178 288"/><path d="M166 252 C202 232 220 206 218 178 C186 182 166 208 164 240"/><path d="M186 202 C220 182 238 154 236 124 C202 130 184 158 182 190"/><path d="M204 154 C236 136 252 110 250 82 C218 88 200 116 198 146"/><path d="M216 112 C242 100 256 80 254 58 C226 64 212 86 210 108"/></g><circle cx="242" cy="76" r="5" fill="#b47b61"/><circle cx="254" cy="55" r="4" fill="#b47b61"/><text x="48" y="452" font-family="Georgia,serif" font-style="italic" font-size="18" fill="#6f7a58">grow slowly</text></svg>`
    },
    {
      id: 'mat-ticket',
      name: '旧票根',
      w: 520,
      h: 260,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="260" viewBox="0 0 520 260"><defs><filter id="s"><feDropShadow dx="0" dy="7" stdDeviation="8" flood-color="#3a2722" flood-opacity=".2"/></filter></defs><g filter="url(#s)"><path d="M20 32 H500 V108 C486 108 486 132 500 132 V228 H20 V132 C34 132 34 108 20 108 Z" fill="#f3e6d3"/><path d="M20 32 H500 V108 C486 108 486 132 500 132 V228 H20 V132 C34 132 34 108 20 108 Z" fill="none" stroke="#b49a7b" stroke-width="1.5"/><line x1="390" y1="36" x2="390" y2="224" stroke="#b49a7b" stroke-dasharray="4 6"/><text x="54" y="92" font-family="Georgia,serif" font-style="italic" font-size="36" fill="#4b342a">Museum</text><text x="58" y="122" font-family="Arial,sans-serif" font-size="10" fill="#8d715c" letter-spacing="4">REDISCOVERING MISSING PIECES</text><text x="58" y="192" font-family="Courier New,monospace" font-size="12" fill="#6f5545" letter-spacing="2">ADMIT ONE · 2026</text><g fill="#6f5545"><rect x="420" y="72" width="2" height="34"/><rect x="428" y="72" width="1" height="34"/><rect x="433" y="72" width="4" height="34"/><rect x="442" y="72" width="1" height="34"/><rect x="447" y="72" width="3" height="34"/><rect x="455" y="72" width="1" height="34"/><rect x="461" y="72" width="2" height="34"/></g></g></svg>`
    },
    {
      id: 'mat-chrome-heart',
      name: '铬色心',
      w: 360,
      h: 360,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360"><defs><linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f6d8e4"/><stop offset=".25" stop-color="#c9d9e9"/><stop offset=".5" stop-color="#ffffff"/><stop offset=".72" stop-color="#b79bc8"/><stop offset="1" stop-color="#e9b3c4"/></linearGradient><filter id="s"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#4a2d3b" flood-opacity=".25"/></filter></defs><path filter="url(#s)" d="M180 304 C98 246 54 196 54 138 C54 88 92 58 132 58 C154 58 171 68 180 84 C189 68 206 58 228 58 C268 58 306 88 306 138 C306 196 262 246 180 304 Z" fill="url(#c)" stroke="#ffffff" stroke-opacity=".8" stroke-width="2"/><path d="M112 100 C132 80 158 82 172 96" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none" opacity=".55"/></svg>`
    },
    {
      id: 'mat-ribbon',
      name: '缎带蝴蝶结',
      w: 420,
      h: 320,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="320" viewBox="0 0 420 320"><defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f4c6ce"/><stop offset="1" stop-color="#c77f8d"/></linearGradient><filter id="s"><feDropShadow dx="0" dy="7" stdDeviation="8" flood-color="#5a3039" flood-opacity=".22"/></filter></defs><g filter="url(#s)"><path d="M210 156 C174 116 120 92 82 110 C46 128 52 180 88 198 C122 214 172 190 210 156 Z" fill="url(#r)" stroke="#f9dfe3" stroke-width="2"/><path d="M210 156 C246 116 300 92 338 110 C374 128 368 180 332 198 C298 214 248 190 210 156 Z" fill="url(#r)" stroke="#f9dfe3" stroke-width="2"/><path d="M194 168 C174 206 166 246 186 274 C202 296 218 296 234 274 C254 246 246 206 226 168 Z" fill="url(#r)" stroke="#f9dfe3" stroke-width="2"/><path d="M210 154 C196 178 186 196 188 218" stroke="#9d5e6b" stroke-width="1" fill="none" opacity=".55"/><path d="M210 156 C224 180 234 198 232 220" stroke="#9d5e6b" stroke-width="1" fill="none" opacity=".55"/><rect x="188" y="142" width="44" height="30" rx="14" fill="#e4a3b0" stroke="#f9dfe3" stroke-width="2"/></g></svg>`
    },
    {
      id: 'mat-grid-note',
      name: '方格便签',
      w: 380,
      h: 380,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="380" viewBox="0 0 380 380"><defs><pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#c9d4d0" stroke-width=".7"/></pattern><filter id="s"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#3d4a45" flood-opacity=".18"/></filter></defs><g filter="url(#s)" transform="rotate(3 190 190)"><rect x="30" y="28" width="320" height="320" fill="#f9f6ea"/><rect x="30" y="28" width="320" height="320" fill="url(#g)"/><text x="58" y="94" font-family="Courier New,monospace" font-size="13" fill="#74827b" letter-spacing="2">THINGS I NOTICED</text><text x="58" y="134" font-family="Georgia,serif" font-size="25" fill="#37413c">soft light,</text><text x="58" y="166" font-family="Georgia,serif" font-size="25" fill="#37413c">slow morning.</text><path d="M58 208 C88 196 106 204 126 194 C146 184 162 190 184 180" stroke="#b17a82" stroke-width="2" fill="none"/><circle cx="276" cy="278" r="18" fill="none" stroke="#b17a82" stroke-width="1.5"/><path d="M266 278 L286 278 M276 268 L276 288" stroke="#b17a82" stroke-width="1.5"/></g></svg>`
    },
    {
      id: 'mat-serif-type',
      name: '衬线字样',
      w: 520,
      h: 260,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="260" viewBox="0 0 520 260"><rect width="520" height="260" fill="#f2e9dc"/><text x="260" y="128" text-anchor="middle" font-family="Didot,Georgia,serif" font-size="78" font-style="italic" fill="#211a17">Atelier</text><text x="260" y="168" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" fill="#7b6657" letter-spacing="8">HOURS OF QUIET WORK</text><line x1="140" y1="198" x2="380" y2="198" stroke="#b8a18d"/></svg>`
    },
    {
      id: 'mat-film-strip',
      name: '电影胶片',
      w: 460,
      h: 180,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="180" viewBox="0 0 460 180"><rect width="460" height="180" fill="#171412"/><g fill="#e8dfd2"><rect x="12" y="18" width="14" height="9" rx="2"/><rect x="40" y="18" width="14" height="9" rx="2"/><rect x="68" y="18" width="14" height="9" rx="2"/><rect x="96" y="18" width="14" height="9" rx="2"/><rect x="124" y="18" width="14" height="9" rx="2"/><rect x="152" y="18" width="14" height="9" rx="2"/><rect x="180" y="18" width="14" height="9" rx="2"/><rect x="208" y="18" width="14" height="9" rx="2"/><rect x="236" y="18" width="14" height="9" rx="2"/><rect x="264" y="18" width="14" height="9" rx="2"/><rect x="292" y="18" width="14" height="9" rx="2"/><rect x="320" y="18" width="14" height="9" rx="2"/><rect x="348" y="18" width="14" height="9" rx="2"/><rect x="376" y="18" width="14" height="9" rx="2"/><rect x="404" y="18" width="14" height="9" rx="2"/><rect x="432" y="18" width="14" height="9" rx="2"/><rect x="12" y="153" width="14" height="9" rx="2"/><rect x="40" y="153" width="14" height="9" rx="2"/><rect x="68" y="153" width="14" height="9" rx="2"/><rect x="96" y="153" width="14" height="9" rx="2"/><rect x="124" y="153" width="14" height="9" rx="2"/><rect x="152" y="153" width="14" height="9" rx="2"/><rect x="180" y="153" width="14" height="9" rx="2"/><rect x="208" y="153" width="14" height="9" rx="2"/><rect x="236" y="153" width="14" height="9" rx="2"/><rect x="264" y="153" width="14" height="9" rx="2"/><rect x="292" y="153" width="14" height="9" rx="2"/><rect x="320" y="153" width="14" height="9" rx="2"/><rect x="348" y="153" width="14" height="9" rx="2"/><rect x="376" y="153" width="14" height="9" rx="2"/><rect x="404" y="153" width="14" height="9" rx="2"/><rect x="432" y="153" width="14" height="9" rx="2"/></g><rect x="28" y="38" width="404" height="104" fill="#8d6e57"/><rect x="28" y="38" width="404" height="104" fill="#d1b18d" opacity=".28"/><text x="230" y="100" text-anchor="middle" font-family="Courier New,monospace" font-size="12" fill="#f3e8d8" letter-spacing="3">A QUIET FRAME · 08</text></svg>`
    },
    {
      id: 'mat-stamp',
      name: '花卉邮票',
      w: 300,
      h: 360,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="360" viewBox="0 0 300 360"><defs><filter id="s"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#4b332a" flood-opacity=".2"/></filter></defs><g filter="url(#s)"><path d="M22 22 H278 V338 H22 Z" fill="#f3e6d4"/><path d="M22 22 H278 V338 H22 Z" fill="none" stroke="#b89a7c" stroke-width="2" stroke-dasharray="3 5"/><rect x="40" y="42" width="220" height="230" fill="#dfc8c3"/><g fill="#8c6f5b"><circle cx="150" cy="146" r="18"/><circle cx="120" cy="166" r="14"/><circle cx="180" cy="166" r="14"/><circle cx="130" cy="190" r="12"/><circle cx="170" cy="190" r="12"/><circle cx="150" cy="210" r="10"/></g><path d="M150 214 C150 242 148 260 146 286" stroke="#6f7a58" stroke-width="2.5" fill="none"/><path d="M149 252 C132 246 122 232 124 218 C140 222 149 234 150 248 Z" fill="#7b8762"/><text x="150" y="308" text-anchor="middle" font-family="Courier New,monospace" font-size="11" fill="#7b5c49" letter-spacing="4">POST · 2026</text></g></svg>`
    },
    {
      id: 'mat-lace',
      name: '蕾丝圆环',
      w: 400,
      h: 400,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><g fill="none" stroke="#b88b91" stroke-width="1.2" opacity=".9"><circle cx="200" cy="200" r="132"/><circle cx="200" cy="200" r="110" stroke-dasharray="2 6"/><circle cx="200" cy="200" r="86" stroke-dasharray="1 4"/><g><circle cx="200" cy="56" r="9"/><circle cx="252" cy="68" r="9"/><circle cx="296" cy="102" r="9"/><circle cx="330" cy="148" r="9"/><circle cx="342" cy="200" r="9"/><circle cx="330" cy="252" r="9"/><circle cx="296" cy="298" r="9"/><circle cx="252" cy="332" r="9"/><circle cx="200" cy="344" r="9"/><circle cx="148" cy="332" r="9"/><circle cx="104" cy="298" r="9"/><circle cx="70" cy="252" r="9"/><circle cx="58" cy="200" r="9"/><circle cx="70" cy="148" r="9"/><circle cx="104" cy="102" r="9"/><circle cx="148" cy="68" r="9"/></g><path d="M200 118 L232 182 L296 200 L232 218 L200 282 L168 218 L104 200 L168 182 Z" stroke-width="1.6"/><circle cx="200" cy="200" r="22"/></g></svg>`
    },
    {
      id: 'mat-ink-swash',
      name: '墨迹笔触',
      w: 520,
      h: 180,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="180" viewBox="0 0 520 180"><path d="M36 108 C92 44 162 30 230 52 C300 74 392 46 476 68 C430 78 380 94 322 104 C260 116 170 148 96 140 C60 136 42 124 36 108 Z" fill="#1d1917"/><path d="M82 118 C158 96 242 84 330 80 C378 78 414 74 450 68" stroke="#f4e9dc" stroke-width="2" fill="none" opacity=".22"/><g fill="#1d1917"><circle cx="472" cy="86" r="3"/><circle cx="484" cy="102" r="2"/><circle cx="462" cy="112" r="1.5"/><circle cx="52" cy="64" r="2"/></g></svg>`
    }
  ];

  /* ------------------------------------------------------------------------
     房间 · 本地合成白噪音（Web Audio，无外链）
     ------------------------------------------------------------------------ */
  const AMBIENT_TRACKS = [
    { id: 'rain', name: '雨窗', en: 'RAIN ON WINDOW', desc: '柔和白噪 + 低频雨幕', icon: 'rain' },
    { id: 'cafe', name: '咖啡馆', en: 'SLOW CAFE', desc: '暖褐噪 + 远处人声感', icon: 'cup' },
    { id: 'fire', name: '炉火', en: 'FIRESIDE', desc: '低频噼啪 + 轻微爆裂', icon: 'fire' },
    { id: 'night', name: '夜风', en: 'NIGHT BREEZE', desc: '带呼吸感的低通风声', icon: 'moon' }
  ];

  /* ------------------------------------------------------------------------
     趋势接口：留空时只展示本地缓存；填入支持 CORS 的 JSON 地址即可覆盖
     ------------------------------------------------------------------------ */
  const TREND_CONFIG = {
    endpoint: '',
    timeoutMs: 6000,
    // TODO: 后续接入时，把 endpoint 改成自己的 CORS JSON 地址。
    // 返回结构应与 TREND_SEED 完全一致：{ year, colorOfYear, profiles, updatedAt, source }
    headers: {}
  };

  window.APP_DATA = {
    APP: APP,
    THEMES: THEMES,
    NAV_ITEMS: NAV_ITEMS,
    VIEW_META: VIEW_META,
    TASK_CATEGORIES: TASK_CATEGORIES,
    NOTE_COLORS: NOTE_COLORS,
    NOTE_SHAPES: NOTE_SHAPES,
    MOOD_EMOJIS: MOOD_EMOJIS,
    globalEmojiPool: globalEmojiPool,
    roleSystem: roleSystem,
    HOLIDAYS: HOLIDAYS,
    SITES: SITES,
    PALETTES: PALETTES,
    PROMPTS: PROMPTS,
    TREND_SEED: TREND_SEED,
    TREND_CONFIG: TREND_CONFIG,
    MATERIALS: MATERIALS,
    AMBIENT_TRACKS: AMBIENT_TRACKS,
    SCENES: [
      { src: 'assets/scenes/scene-coffee-rain.gif', name: '雨窗咖啡', en: 'COFFEE & RAIN' },
      { src: 'assets/scenes/scene-night-park.gif', name: '夜游公园', en: 'NIGHT PARK' },
      { src: 'assets/scenes/scene-rain-cat.gif', name: '雨与猫', en: 'RAIN & CAT' },
      { src: 'assets/scenes/scene-taxi.gif', name: '深夜出租车', en: 'MIDNIGHT TAXI' }
    ]
  };
})();
