import { demos, type DemoMeta, type Group } from './registry'

/*
 * The second way into the lab. `group` in registry.ts says how a demo is made; topics say what it is good for, what you
 * can do with it and what it is about. One line per demo:
 *   'id': 'topic topic | words people might search for that are not in its title or description'
 * A new demo without a line still shows up and can be found by its title, description and tags.
 */

export type Topic =
  | 'hero' | 'product' | 'ui' | 'data' | 'story'
  | 'play' | 'yours' | 'sound'
  | 'nature' | 'space' | 'animal' | 'city' | 'machine' | 'craft' | 'china' | 'paint' | 'light' | 'type' | 'screen' | 'science'

export const topicRows: { label: string; topics: { id: Topic; label: string }[] }[] = [
  {
    label: '用途',
    topics: [
      { id: 'hero', label: '首屏主视觉' },
      { id: 'product', label: '讲产品' },
      { id: 'ui', label: '界面组件' },
      { id: 'data', label: '数据与流程' },
      { id: 'story', label: '滚动与时间线' },
    ],
  },
  {
    label: '玩法',
    topics: [
      { id: 'play', label: '能玩一会儿' },
      { id: 'yours', label: '放自己的内容' },
      { id: 'sound', label: '有声音' },
    ],
  },
  {
    label: '题材',
    topics: [
      { id: 'nature', label: '自然天气' },
      { id: 'space', label: '太空' },
      { id: 'animal', label: '动物' },
      { id: 'city', label: '城市交通' },
      { id: 'machine', label: '机械' },
      { id: 'craft', label: '手工艺' },
      { id: 'china', label: '国风' },
      { id: 'paint', label: '绘画印刷' },
      { id: 'light', label: '光与玻璃' },
      { id: 'type', label: '文字' },
      { id: 'screen', label: '屏幕数码' },
      { id: 'science', label: '数理科学' },
    ],
  },
]
export const topicLabel = Object.fromEntries(topicRows.flatMap((r) => r.topics.map((t) => [t.id, t.label]))) as Record<Topic, string>
export const isTopic = (s: string | null): s is Topic => !!s && s in topicLabel

const TABLE: Record<string, string> = {
  'iso-isle': 'hero play | 浮岛 纪念碑谷 旅人 城堡',
  'iso-impossible': 'hero science | 彭罗斯 错觉 视错觉 logo',
  'iso-field': 'hero | 背景 波浪 柱子 方块',
  'iso-stack': 'product data | 架构图 分层 层级',
  'iso-town': 'hero city | 房子 汽车 昼夜 夜景',
  'iso-network': 'product data | 服务器 节点 拓扑 云',
  'iso-room': 'hero | 房间 书桌 台灯 工作室 室内',
  'iso-chart': 'data ui | 柱状图 折线 饼图 仪表盘 dashboard',
  'iso-pool': 'nature | 水 泳池 涟漪 下雨',
  'iso-stairs': 'science | 彭罗斯 错觉 视错觉 楼梯',
  'iso-builder': 'play yours city | 编辑器 建造 地图',
  'iso-factory': 'product data machine | 传送带 工业 生产线',
  'iso-fold': 'hero city | 盗梦空间 大楼',
  'iso-onboarding': 'product ui | 新手引导 清单 任务 进度',
  'iso-metro': 'data city | 火车 列车 换乘 路线图',
  'iso-shop': 'product data city | 物流 快递 仓库 机器人 电商',
  'iso-maze': 'play science | 算法 寻路 A星 游戏',
  'iso-park': 'city play | 摩天轮 过山车 夜景 游乐场',
  'iso-seasons': 'hero nature | 春天 夏天 秋天 冬天 樱花 下雪 天气',
  'iso-exploded': 'product machine story | 相机 拆解 拆开 镜头',
  'iso-railway': 'city machine play | 火车 列车 道岔 轨道',
  'iso-cafe': 'city story | 咖啡 店铺 时间轴 昼夜',
  'iso-datacenter': 'product data | 服务器 机柜 云计算 扩容',
  'iso-lock': 'machine city play science | 船 水闸 运河 剖面',
  'iso-parking': 'machine city play | 汽车 停车 升降机',
  'iso-lighthouse': 'nature play | 船 海 夜晚 礁石 灯',
  'iso-ski': 'nature play | 雪 缆车 冬天 山',
  'iso-ants': 'animal nature play | 蚂蚁 昆虫 地下 剖面 蘑菇',

  'particle-morph': 'hero | 粒子 形状 变形',
  'particle-plane': 'hero | 粒子 波浪 背景',
  'particle-lattice': 'hero science | 多面体 几何 线框',
  'particle-attractor': 'hero science | 混沌 洛伦兹 蝴蝶效应 轨迹',
  'particle-type': 'hero type yours | 粒子 标题 文字',
  'particle-flow': 'hero | 粒子 背景 鼠标 流动',
  'particle-globe': 'hero product data | 地图 世界 全球 城市 saas',
  'particle-voxel': 'hero | 方块 像素 爱心',
  'particle-audio': 'sound yours | 音乐 频谱 麦克风 播放器',
  'particle-hourglass': 'play | 沙子 时间 计时',
  'particle-webgpu': 'science | 性能 粒子 计算',
  'particle-boids': 'animal nature | 鸟 椋鸟 飞 群体',
  'particle-galaxy': 'space science | 宇宙 银河 引力',
  'particle-neural': 'product data | ai 人工智能 神经元 大脑 机器学习',
  'particle-fireworks': 'hero play sound | 节日 庆祝 新年 爱心 夜晚',
  'particle-smoke': 'hero | 烟 雾 背景',
  'particle-fireflies': 'animal nature science | 昆虫 夜晚 森林 同步',
  'particle-dandelion': 'nature play sound | 花 植物 吹气 风 麦克风',
  'particle-clock': 'type ui | 时间 数字 倒计时',
  'particle-magnet': 'science play | 磁场 物理 磁力线',
  'particle-chladni': 'science sound | 振动 驻波 沙子 花纹 音乐',
  'particle-lidar': 'product city science | 自动驾驶 汽车 点云 行人',
  'particle-orbital': 'science | 量子 化学 原子 氢',
  'particle-jellyfish': 'animal nature hero | 海洋 深海 发光',
  'particle-tornado': 'nature play | 风暴 天气 牛 谷仓',
  'particle-saturn': 'space science hero | 行星 卫星 宇宙 引力 冰',

  'shader-glass': 'hero light type | 透明 折射 背景',
  'shader-orb': 'hero product ui | ai 助手 语音 智能 球',
  'shader-gradient': 'hero | 背景 配色 颜色 流动',
  'shader-ribbon': 'hero | 背景 丝绸 安静',
  'shader-fluid': 'hero play | 水墨 颜料 烟 鼠标',
  'shader-holo': 'product ui light | 会员卡 信用卡 镭射 卡片 金融',
  'shader-metaballs': 'hero | 熔岩灯 液体 融合',
  'shader-rain': 'nature light city | 下雨 玻璃 夜景 水滴',
  'shader-ocean': 'nature hero | 大海 日落 船 波浪',
  'shader-blackhole': 'space science hero | 宇宙 引力 星际穿越',
  'shader-clouds': 'nature hero | 云 天空 飞行 日出',
  'shader-aurora': 'nature hero | 北极光 雪山 星空 湖',
  'shader-fire': 'nature | 火 火焰 营地 夜晚',
  'shader-bubbles': 'light play | 泡泡 彩虹 透明',
  'shader-caustics': 'nature light | 海底 水 光斑',
  'shader-frost': 'nature light play | 冰 冬天 雪 窗户',
  'shader-turing': 'science play | 图案 斑纹 珊瑚 生长',
  'shader-plasma': 'science light play | 闪电 电 玻璃球',
  'shader-sdftext': 'type yours hero | 标题 立体字 融化',
  'shader-kaleido': 'light play | 花纹 图案 镜子',
  'shader-ferro': 'science play | 磁铁 液体 尖刺 黑色',
  'shader-physarum': 'science nature play | 东京 铁路 路网 生长 霉菌',
  'shader-grass': 'nature animal | 草原 风 兔子 日落',
  'shader-gem': 'light product | 钻石 珠宝 红宝石 蓝宝石 奢侈品',
  'shader-lenticular': 'light animal | 猫 宇航员 卡片 荷花 贴纸',
  'shader-depthphoto': 'yours ui | 图片 上传 视差 景深 对焦',
  'shader-snowflake': 'nature science hero | 下雪 冬天 圣诞 冰 结晶',

  'stylize-switch': 'paint | 画风 滤镜 对比 全部风格',
  'shader-halftone': 'paint | 网点 海报 riso 丝网',
  'stylize-ascii': 'screen type | 代码雨 黑客帝国 终端 字符',
  'stylize-pixel': 'screen | 游戏 复古 8bit 像素',
  'stylize-dither': 'screen paint | 黑白 游戏 复古',
  'stylize-engrave': 'paint | 钞票 木刻 版画 铜版',
  'stylize-sketch': 'paint | 铅笔 手绘 线稿 钢笔 炭笔',
  'stylize-mosaic': 'craft | 乐高 积木 十字绣 瓷砖',
  'stylize-oil': 'paint | 油画 梵高 画布',
  'stylize-watercolor': 'paint | 水彩 颜料 手绘',
  'stylize-toon': 'paint | 动漫 动画 漫画 二次元 赛璐璐',
  'stylize-thermal': 'screen science | 红外 夜视 温度',
  'stylize-embroidery': 'craft | 绣花 丝线 布',
  'stylize-glass': 'craft light | 教堂 花窗',
  'stylize-papercut': 'craft paint | 纸 剪纸 灯箱',
  'stylize-crayon': 'paint | 儿童 蜡笔 手绘',
  'stylize-pointillism': 'paint | 修拉 印象派 点',
  'stylize-glitch': 'screen | 赛博 错位 坏掉',
  'stylize-cyanotype': 'paint | 蓝图 植物 照相 标本',
  'stylize-nianhua': 'china paint | 春节 过年 门神 传统',
  'stylize-ukiyoe': 'paint | 日本 葛饰北斋 海浪 富士山',
  'stylize-roman': 'craft | 石头 古罗马 瓷砖',
  'stylize-neon': 'light screen | 霓虹灯 赛博朋克 发光 夜晚',
  'stylize-topo': 'data paint | 地图 地形 海拔 等高线',
  'stylize-xray': 'science screen | 医学 透视 安检 骨骼',
  'stylize-inkwash': 'china paint | 国画 毛笔 宣纸 山水',
  'stylize-warhol': 'paint | 波普 海报 沃霍尔',
  'stylize-tattoo': 'paint | 纹身 线稿',
  'stylize-chalk': 'paint type | 黑板 学校 手写',
  'stylize-hologram': 'screen light | 科幻 投影 星球大战',
  'stylize-infrared': 'paint nature | 胶片 粉色 摄影',
  'stylize-puppet': 'china craft light | 皮影戏 灯影 传统 非遗',
  'stylize-cloisonne': 'china craft | 珐琅 铜丝 传统 非遗',
  'stylize-knit': 'craft | 毛衣 针织 圣诞',
  'stylize-manual': 'product paint | 宜家 拼装 线稿 图解',
  'stylize-newspaper': 'paint type | 新闻 复古 排版',
  'stylize-polaroid': 'paint | 照片 相机 胶片 复古',
  'stylize-qinghua': 'china craft | 瓷器 陶瓷 蓝白 传统',
  'stylize-reiniger': 'paint light | 黑白 默片 童话 剪影',
  'stylize-vaporwave': 'screen | 复古 80年代 落日 粉紫',
  'stylize-vector': 'screen | 游戏 街机 复古 线框',
  'stylize-paintbynumber': 'paint | 填色 涂色 数字油画',
  'stylize-tiedye': 'china craft | 蓝染 布 靛蓝 传统',
  'stylize-sand': 'paint | 沙子 灯箱',
  'stylize-marker': 'paint | 设计 手绘 产品草图',
  'stylize-raden': 'china craft animal | 贝壳 漆器 仙鹤 传统 日本',
  'stylize-dunhuang': 'china paint animal | 九色鹿 莫高窟 壁画 传统',
  'stylize-marquetry': 'craft | 木头 木皮 地板 拼花',
  'stylize-pcb': 'screen machine | 芯片 电子 科技 线路',
  'stylize-rubbing': 'china paint | 碑帖 石刻 车马 汉画像石 传统',
  'stylize-scratch': 'paint play animal | 猫头鹰 彩虹 刮刮乐',
  'stylize-felt': 'craft animal | 羊 绵羊 毛毡 可爱',
  'stylize-led': 'screen animal city | 金鱼 广告牌 大屏 字幕',
  'stylize-bamboo': 'china craft animal | 熊猫 竹子 编织 传统 非遗',

  'lab-scroll': 'story product hero | 滚动 礼盒 scrollytelling',
  'lab-css-iso': 'ui product | 界面 卡片 css 轻量',
  'lab-tilt': 'ui | 卡片 视差 热气球 鲸鱼',
  'lab-physics': 'hero play type | 积木 字母 掉落 重力',
  'lab-flap': 'type ui yours | 机场 车站 数字 倒计时',
  'lab-tunnel': 'hero space | 星空 穿越 隧道 速度',
  'lab-origami': 'craft product | 盒子 包装 纸',
  'lab-cloth': 'play | 旗子 布料 风',
  'lab-timeline': 'story product | 里程碑 历史 发展历程 滚动',
  'lab-prism': 'science light | 彩虹 光学 牛顿 三棱镜',
  'lab-shatter': 'play light sound | 破碎 玻璃 裂纹',
  'lab-config': 'product ui | 耳机 换色 电商 配置',
  'lab-curtain': 'product hero | 发布会 新品 揭幕 布',
  'lab-domino': 'play | 骨牌 连锁反应 物理',
  'lab-coverflow': 'ui product | 轮播 相册 专辑 carousel',
  'lab-book': 'ui | 画册 杂志 翻页 作品集',
  'lab-cube': 'play sound | 益智 还原 解谜',
  'lab-ropes': 'ui | 导航 菜单 吊牌',
  'lab-gacha': 'play product sound | 抽奖 盲盒 活动 扭蛋',
  'lab-hand': 'play ui | 扑克 卡牌 游戏 拖拽',
  'lab-pendulum': 'science sound | 摆 物理 波',
  'lab-safe': 'play ui sound machine | 密码 解锁 登录 旋钮',
  'lab-musicbox': 'sound yours machine play | 音乐 旋律 作曲',
  'lab-marble': 'play machine sound | 弹珠 小球 过山车 钢珠',
  'lab-orrery': 'space science machine | 行星 天文 日期 地球 星座',
  'lab-zoetrope': 'animal machine | 动画 鲸鱼 频闪 走马灯',
  'lab-kintsugi': 'craft play | 陶瓷 碗 修补 日本 金',
  'lab-popup': 'craft story | 纸 童话 船 翻页',
  'lab-dougong': 'china craft machine | 古建筑 榫卯 木头 故宫',
  'lab-fourier': 'science yours animal play | 猫 圆 数学 手绘',
  'lab-jiangshan': 'china story paint | 国画 山水 视差 长卷',
  'lab-window': 'light story city | 视差 火车 小镇 玩具 圣诞 裸眼3d',
  'lab-descent': 'story nature | 视差 滚动 深海 珠峰 鲸鱼',
  'lab-gallery': 'ui | 视差 图片 轮播 作品集 相册',
  'lab-watch': 'machine product | 手表 齿轮 钟表 时间 擒纵',
  'lab-stringart': 'craft yours animal | 猫 照片 钉子 线 眼睛 鹦鹉 上传',
}

export type Entry = { demo: DemoMeta; no: number; topics: Topic[]; words: string[] }
export const entries: Entry[] = demos.map((demo, i) => {
  const [t = '', w = ''] = (TABLE[demo.id] ?? '').split('|')
  return { demo, no: i + 1, topics: t.split(/\s+/).filter(isTopic), words: w.split(/\s+/).filter(Boolean) }
})
export const entryOf = Object.fromEntries(entries.map((e) => [e.demo.id, e]))

if (import.meta.env.DEV) {
  const known = new Set(demos.map((d) => d.id))
  for (const d of demos) if (!TABLE[d.id]) console.warn(`topics.ts: ${d.id} has no topics yet`)
  for (const [id, line] of Object.entries(TABLE)) {
    if (!known.has(id)) console.warn(`topics.ts: ${id} is not in the registry`)
    for (const t of line.split('|')[0].split(/\s+/)) if (t && !isTopic(t)) console.warn(`topics.ts: ${id} uses unknown topic "${t}"`)
  }
}

export type Filter = { group: Group | 'all'; topic: Topic | null }
export const passes = (e: Entry, f: Filter) => (f.group === 'all' || e.demo.group === f.group) && (!f.topic || e.topics.includes(f.topic))
