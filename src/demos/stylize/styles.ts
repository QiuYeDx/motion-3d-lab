import type { StylizeEffect } from '../../lib/stylize'
import { asciiMeta, asciiModes, createAsciiEffect, setAsciiMode, type AsciiMode } from './effects/ascii'
import { createPixelEffect, pixelMeta, pixelModes, setPixelMode, type PixelMode } from './effects/pixel'
import { createDitherEffect, ditherMeta, ditherModes, setDitherMode, type DitherMode } from './effects/dither'
import { createEngraveEffect, engraveMeta, engraveModes, setEngraveMode, type EngraveMode } from './effects/engrave'
import { createHalftoneEffect, halftoneMeta, halftoneModes, setHalftoneMode, type HalftoneMode } from './effects/halftone'
import { createMosaicEffect, mosaicMeta, mosaicModes, setMosaicMode, type MosaicMode } from './effects/mosaic'
import { createSketchEffect, setSketchMode, sketchMeta, sketchModes, type SketchMode } from './effects/sketch'

import { createToonEffect, toonMeta, toonModes, setToonMode, type ToonMode } from './effects/toon'
import { createThermalEffect, thermalMeta, thermalModes, setThermalMode, type ThermalMode } from './effects/thermal'
import { createOilEffect, oilMeta, oilModes, setOilMode, type OilMode } from './effects/oil'
import { createWatercolorEffect, rebloomWatercolor, watercolorMeta, watercolorModes, setWatercolorMode, type WatercolorMode } from './effects/watercolor'
import { createEmbroideryEffect, stitchInEmbroidery, embroideryMeta, embroideryModes, setEmbroideryMode, type EmbroideryMode } from './effects/embroidery'
import { createCyanotypeEffect, developCyanotype, cyanotypeMeta, cyanotypeModes, setCyanotypeMode, type CyanotypeMode } from './effects/cyanotype'
import { createGlitchEffect, glitchMeta, glitchModes, setGlitchMode, type GlitchMode } from './effects/glitch'
import { createGlassEffect, glassMeta, glassModes, setGlassMode, type GlassMode } from './effects/stainedglass'
import { createPapercutEffect, papercutMeta, papercutModes, setPapercutMode, type PapercutMode } from './effects/papercut'
import { createCrayonEffect, drawCrayon, crayonMeta, crayonModes, setCrayonMode, type CrayonMode } from './effects/crayon'
import { createPointillismEffect, pointillismMeta, pointillismModes, setPointillismMode, type PointillismMode } from './effects/pointillism'
import { createNeonEffect, powerOnNeon, neonMeta, neonModes, setNeonMode, type NeonMode } from './effects/neon'
import { createXrayEffect, xrayMeta, xrayModes, setXrayMode, type XrayMode } from './effects/xray'
import { createNianhuaEffect, printNianhua, nianhuaMeta, nianhuaModes, setNianhuaMode, type NianhuaMode } from './effects/nianhua'
import { createUkiyoeEffect, ukiyoeMeta, ukiyoeModes, setUkiyoeMode, type UkiyoeMode } from './effects/ukiyoe'
import { createRomanEffect, romanMeta, romanModes, setRomanMode, type RomanMode } from './effects/roman'
import { createTopoEffect, topoMeta, topoModes, setTopoMode, type TopoMode } from './effects/topo'
import { createPopEffect, popMeta, popModes, setPopMode, type PopMode } from './effects/popscreen'
import { createTattooEffect, tattooMeta, tattooModes, setTattooMode, type TattooMode } from './effects/tattoo'
import { createInkwashEffect, paintInkwash, inkwashMeta, inkwashModes, setInkwashMode, type InkwashMode } from './effects/inkwash'
import { createChalkEffect, drawChalk, chalkMeta, chalkModes, setChalkMode, type ChalkMode } from './effects/chalk'
import { createHologramEffect, hologramMeta, hologramModes, setHologramMode, type HologramMode } from './effects/hologram'
import { createInfraredEffect, infraredMeta, infraredModes, setInfraredMode, type InfraredMode } from './effects/infrared'
import { createKnitEffect, knitIn, knitMeta, knitModes, setKnitMode, type KnitMode } from './effects/knit'
import { createManualEffect, manualMeta, manualModes, setManualMode, type ManualMode } from './effects/manual'
import { createNewspaperEffect, newspaperMeta, newspaperModes, setNewspaperMode, type NewspaperMode } from './effects/newspaper'
import { createPolaroidEffect, developPolaroid, polaroidMeta, polaroidModes, setPolaroidMode, type PolaroidMode } from './effects/polaroid'
import { createPuppetEffect, puppetMeta, puppetModes, setPuppetMode, type PuppetMode } from './effects/puppet'
import { createCloisonneEffect, cloisonneMeta, cloisonneModes, setCloisonneMode, type CloisonneMode } from './effects/cloisonne'
import { createVaporwaveEffect, vaporwaveMeta, vaporwaveModes, setVaporwaveMode, type VaporwaveMode } from './effects/vaporwave'
import { createVectorEffect, vectorMeta, vectorModes, setVectorMode, type VectorMode } from './effects/vector'
import { createQinghuaEffect, qinghuaMeta, qinghuaModes, setQinghuaMode, type QinghuaMode } from './effects/qinghua'
import { createReinigerEffect, reinigerMeta, reinigerModes, setReinigerMode, type ReinigerMode } from './effects/reiniger'
import { createPbnEffect, fillPaintByNumber, pbnMeta, pbnModes, setPbnMode, type PbnMode } from './effects/paintbynumber'
import { createSandEffect, pourSand, sandMeta, sandModes, setSandMode, type SandMode } from './effects/sand'
import { createMarkerEffect, drawMarker, markerMeta, markerModes, setMarkerMode, type MarkerMode } from './effects/marker'
/** Every stylize effect the switcher can show, in display order. */
export type StyleCat = 'print' | 'hand' | 'craft' | 'line' | 'digital' | 'imaging'

import { bloomTieDye, createTieDyeEffect, setTieDyeMode, tiedyeMeta, tiedyeModes, type TieDyeMode } from './effects/tiedye'
import { createRadenEffect, radenMeta, radenModes, setRadenMode, type RadenMode } from './effects/raden'
import { createRubbingEffect, restartRubbing, rubbingMeta, rubbingModes, setRubbingMode, type RubbingMode } from './effects/rubbing'
import { bambooMeta, bambooModes, createBambooEffect, setBambooMode, type BambooMode } from './effects/bamboo'
import { createLedEffect, ledMeta, ledModes, setLedMode, type LedMode } from './effects/led'
import { createFeltEffect, feltMeta, feltModes, setFeltMode, type FeltMode } from './effects/felt'
import { createScratchEffect, scratchMeta, scratchModes, setScratchMode, type ScratchMode } from './effects/scratch'
import { createDunhuangEffect, dunhuangMeta, dunhuangModes, setDunhuangMode, type DunhuangMode } from './effects/dunhuang'
import { createMarquetryEffect, marquetryMeta, marquetryModes, setMarquetryMode, type MarquetryMode } from './effects/marquetry'
import { createPcbEffect, pcbMeta, pcbModes, setPcbMode, type PcbMode } from './effects/pcb'
/** rail groups, in display order */
export const STYLE_CATS: { id: StyleCat; label: string }[] = [
  { id: 'print', label: '印刷与版画' },
  { id: 'hand', label: '手绘' },
  { id: 'craft', label: '手工' },
  { id: 'line', label: '线条与卡通' },
  { id: 'digital', label: '数字' },
  { id: 'imaging', label: '成像' },
]

export type StyleDef = {
  id: string
  cat: StyleCat
  short?: string
  note?: string
  meta: { title: string; en: string; background: string; theme: 'light' | 'dark' }
  create: () => StylizeEffect
  /** a mode may override the page tone: `dark: true` (blueprint, LED) or `tone` either way (x-ray scanner is light) */
  modes?: readonly { id: string; label: string; dark?: boolean; tone?: 'light' | 'dark' }[]
  setMode?: (fx: StylizeEffect, id: string) => void
  /** called when the switcher wipes this style in (e.g. restart an intro animation) */
  onEnter?: (fx: StylizeEffect) => void
}

// assign instead of spreading so effects that keep state on themselves (fx.sketch, fx.mosaic …) stay intact
const withBg = (create: () => StylizeEffect, background: string) => () => Object.assign(create(), { background })

export const STYLES: StyleDef[] = [
  {
    id: 'halftone',
    cat: 'print',
    short: '半调',
    note: 'AM 网点 · 分色',
    meta: halftoneMeta,
    create: withBg(createHalftoneEffect, halftoneMeta.background),
    modes: halftoneModes,
    setMode: (fx, id) => setHalftoneMode(fx, id as HalftoneMode),
  },
  {
    id: 'cyanotype',
    cat: 'print',
    short: '蓝晒',
    note: '普鲁士蓝 · 刷涂边缘',
    meta: cyanotypeMeta,
    create: withBg(createCyanotypeEffect, cyanotypeMeta.background),
    modes: cyanotypeModes,
    setMode: (fx, id) => setCyanotypeMode(fx, id as CyanotypeMode),
    onEnter: (fx) => developCyanotype(fx),
  },
  {
    id: 'dither',
    cat: 'print',
    short: '抖动',
    note: '两色 · 世界稳定网点',
    meta: ditherMeta,
    create: withBg(() => createDitherEffect({ world: false }), ditherMeta.background),
    modes: ditherModes,
    setMode: (fx, id) => setDitherMode(fx, id as DitherMode),
  },
  {
    id: 'engrave',
    cat: 'print',
    short: '版画',
    note: '线条随形体起伏',
    meta: engraveMeta,
    create: withBg(createEngraveEffect, engraveMeta.background),
    modes: engraveModes,
    setMode: (fx, id) => setEngraveMode(fx, id as EngraveMode),
  },
  {
    id: 'nianhua',
    cat: 'print',
    short: '年画',
    note: '墨线版 · 套色',
    meta: nianhuaMeta,
    create: withBg(createNianhuaEffect, nianhuaMeta.background),
    modes: nianhuaModes,
    setMode: (fx, id) => setNianhuaMode(fx, id as NianhuaMode),
    onEnter: (fx) => printNianhua(fx),
  },
  {
    id: 'ukiyoe',
    cat: 'print',
    short: '浮世绘',
    note: '平涂 · 晕刷',
    meta: ukiyoeMeta,
    create: withBg(createUkiyoeEffect, ukiyoeMeta.background),
    modes: ukiyoeModes,
    setMode: (fx, id) => setUkiyoeMode(fx, id as UkiyoeMode),
  },
  {
    id: 'warhol',
    cat: 'print',
    short: '丝印',
    note: '撞色四联 · 套版错位',
    meta: popMeta,
    create: withBg(createPopEffect, popMeta.background),
    modes: popModes,
    setMode: (fx, id) => setPopMode(fx, id as PopMode),
  },
  {
    id: 'newspaper',
    cat: 'print',
    short: '老报纸',
    note: '粗网点 · 透印 · 折痕',
    meta: newspaperMeta,
    create: withBg(createNewspaperEffect, newspaperMeta.background),
    modes: newspaperModes,
    setMode: (fx, id) => setNewspaperMode(fx, id as NewspaperMode),
  },
  {
    id: 'rubbing',
    cat: 'print',
    short: '拓片',
    note: '拓包扑墨 · 刻线留白',
    meta: rubbingMeta,
    create: withBg(createRubbingEffect, rubbingMeta.background),
    modes: [...rubbingModes],
    setMode: (fx, id) => setRubbingMode(fx, id as RubbingMode),
    onEnter: (fx) => restartRubbing(fx),
  },
  {
    id: 'sketch',
    cat: 'hand',
    short: '素描',
    note: '排线 · 手绘轮廓',
    meta: sketchMeta,
    create: withBg(createSketchEffect, sketchMeta.background),
    modes: sketchModes,
    setMode: (fx, id) => setSketchMode(fx, id as SketchMode),
  },
  {
    id: 'crayon',
    cat: 'hand',
    short: '蜡笔',
    note: '蜡质笔触 · 纸纹留白',
    meta: crayonMeta,
    create: withBg(createCrayonEffect, crayonMeta.background),
    modes: crayonModes,
    setMode: (fx, id) => setCrayonMode(fx, id as CrayonMode),
    onEnter: (fx) => drawCrayon(fx),
  },
  {
    id: 'marker',
    cat: 'hand',
    short: '马克笔',
    note: '平行笔触 · 白笔高光',
    meta: markerMeta,
    create: withBg(createMarkerEffect, markerMeta.background),
    modes: markerModes,
    setMode: (fx, id) => setMarkerMode(fx, id as MarkerMode),
    onEnter: (fx) => drawMarker(fx),
  },
  {
    id: 'chalk',
    cat: 'hand',
    short: '粉笔',
    note: '侧锋铺色 · 擦痕',
    meta: chalkMeta,
    create: withBg(createChalkEffect, chalkMeta.background),
    modes: chalkModes,
    setMode: (fx, id) => setChalkMode(fx, id as ChalkMode),
    onEnter: (fx) => drawChalk(fx),
  },
  {
    id: 'pbn',
    cat: 'hand',
    short: '填色',
    note: '编号色块 · 逐块涂满',
    meta: pbnMeta,
    create: withBg(createPbnEffect, pbnMeta.background),
    modes: pbnModes,
    setMode: (fx, id) => setPbnMode(fx, id as PbnMode),
    onEnter: (fx) => fillPaintByNumber(fx),
  },
  {
    id: 'oil',
    cat: 'hand',
    short: '油画',
    note: 'Kuwahara · 厚涂笔触',
    meta: oilMeta,
    create: withBg(createOilEffect, oilMeta.background),
    modes: oilModes,
    setMode: (fx, id) => setOilMode(fx, id as OilMode),
  },
  {
    id: 'watercolor',
    cat: 'hand',
    short: '水彩',
    note: '边缘积色 · 颗粒沉淀',
    meta: watercolorMeta,
    create: withBg(createWatercolorEffect, watercolorMeta.background),
    modes: watercolorModes,
    setMode: (fx, id) => setWatercolorMode(fx, id as WatercolorMode),
    onEnter: (fx) => rebloomWatercolor(fx),
  },
  {
    id: 'inkwash',
    cat: 'hand',
    short: '水墨',
    note: '墨分五色 · 飞白洇染',
    meta: inkwashMeta,
    create: withBg(createInkwashEffect, inkwashMeta.background),
    modes: inkwashModes,
    setMode: (fx, id) => setInkwashMode(fx, id as InkwashMode),
    onEnter: (fx) => paintInkwash(fx),
  },
  {
    id: 'pointillism',
    cat: 'hand',
    short: '点彩',
    note: '并置纯色 · 视觉混合',
    meta: pointillismMeta,
    create: withBg(createPointillismEffect, pointillismMeta.background),
    modes: pointillismModes,
    setMode: (fx, id) => setPointillismMode(fx, id as PointillismMode),
  },
  {
    id: 'dunhuang',
    cat: 'hand',
    short: '敦煌',
    note: '叠晕 · 铁线描 · 剥落',
    meta: dunhuangMeta,
    create: withBg(createDunhuangEffect, dunhuangMeta.background),
    modes: [...dunhuangModes],
    setMode: (fx, id) => setDunhuangMode(fx, id as DunhuangMode),
  },
  {
    id: 'scratch',
    cat: 'hand',
    short: '刮画',
    note: '刮开黑蜡 · 露出彩虹',
    meta: scratchMeta,
    create: withBg(createScratchEffect, scratchMeta.background),
    modes: [...scratchModes],
    setMode: (fx, id) => setScratchMode(fx, id as ScratchMode),
  },
  {
    id: 'embroidery',
    cat: 'craft',
    short: '刺绣',
    note: '缎面针 · 丝线光泽',
    meta: embroideryMeta,
    create: withBg(createEmbroideryEffect, embroideryMeta.background),
    modes: embroideryModes,
    setMode: (fx, id) => setEmbroideryMode(fx, id as EmbroideryMode),
    onEnter: (fx) => stitchInEmbroidery(fx),
  },
  {
    id: 'glass',
    cat: 'craft',
    short: '玻璃',
    note: '铅条 · 背光透射',
    meta: glassMeta,
    create: withBg(createGlassEffect, glassMeta.background),
    modes: glassModes,
    setMode: (fx, id) => setGlassMode(fx, id as GlassMode),
  },
  {
    id: 'papercut',
    cat: 'craft',
    short: '剪纸',
    note: '分层 · 投影',
    meta: papercutMeta,
    create: withBg(createPapercutEffect, papercutMeta.background),
    modes: papercutModes,
    setMode: (fx, id) => setPapercutMode(fx, id as PapercutMode),
  },
  {
    id: 'sand',
    cat: 'craft',
    short: '沙画',
    note: '灯箱 · 颗粒 · 指痕',
    meta: sandMeta,
    create: withBg(createSandEffect, sandMeta.background),
    modes: sandModes,
    setMode: (fx, id) => setSandMode(fx, id as SandMode),
    onEnter: (fx) => pourSand(fx),
  },
  {
    id: 'puppet',
    cat: 'craft',
    short: '皮影',
    note: '镂刻透光 · 灯影',
    meta: puppetMeta,
    create: withBg(createPuppetEffect, puppetMeta.background),
    modes: puppetModes,
    setMode: (fx, id) => setPuppetMode(fx, id as PuppetMode),
  },
  {
    id: 'cloisonne',
    cat: 'craft',
    short: '景泰蓝',
    note: '金丝 · 彩釉',
    meta: cloisonneMeta,
    create: withBg(createCloisonneEffect, cloisonneMeta.background),
    modes: cloisonneModes,
    setMode: (fx, id) => setCloisonneMode(fx, id as CloisonneMode),
  },
  {
    id: 'qinghua',
    cat: 'craft',
    short: '青花',
    note: '钴蓝分水 · 釉面',
    meta: qinghuaMeta,
    create: withBg(createQinghuaEffect, qinghuaMeta.background),
    modes: qinghuaModes,
    setMode: (fx, id) => setQinghuaMode(fx, id as QinghuaMode),
  },
  {
    id: 'tiedye',
    cat: 'craft',
    short: '扎染',
    note: '防染花纹 · 蓝靛',
    meta: tiedyeMeta,
    create: withBg(createTieDyeEffect, tiedyeMeta.background),
    modes: tiedyeModes,
    setMode: (fx, id) => setTieDyeMode(fx, id as TieDyeMode),
    onEnter: (fx) => bloomTieDye(fx),
  },
  {
    id: 'roman',
    cat: 'craft',
    short: '镶嵌',
    note: '石子沿轮廓排布',
    meta: romanMeta,
    create: withBg(createRomanEffect, romanMeta.background),
    modes: romanModes,
    setMode: (fx, id) => setRomanMode(fx, id as RomanMode),
  },
  {
    id: 'knit',
    cat: 'craft',
    short: '毛线',
    note: 'V 形针目 · 提花',
    meta: knitMeta,
    create: withBg(createKnitEffect, knitMeta.background),
    modes: knitModes,
    setMode: (fx, id) => setKnitMode(fx, id as KnitMode),
    onEnter: (fx) => knitIn(fx),
  },
  {
    id: 'raden',
    cat: 'craft',
    short: '螺钿',
    note: '贝片干涉 · 金粉勾线',
    meta: radenMeta,
    create: withBg(createRadenEffect, radenMeta.background),
    modes: [...radenModes],
    setMode: (fx, id) => setRadenMode(fx, id as RadenMode),
  },
  {
    id: 'marquetry',
    cat: 'craft',
    short: '木镶嵌',
    note: '木皮拼花 · 纹理随光',
    meta: marquetryMeta,
    create: withBg(createMarquetryEffect, marquetryMeta.background),
    modes: [...marquetryModes],
    setMode: (fx, id) => setMarquetryMode(fx, id as MarquetryMode),
  },
  {
    id: 'felt',
    cat: 'craft',
    short: '羊毛毡',
    note: '羊毛纤维 · 毛边 · 针脚',
    meta: feltMeta,
    create: withBg(createFeltEffect, feltMeta.background),
    modes: [...feltModes],
    setMode: (fx, id) => setFeltMode(fx, id as FeltMode),
  },
  {
    id: 'bamboo',
    cat: 'craft',
    short: '竹编',
    note: '深浅竹篾 · 挑压显影',
    meta: bambooMeta,
    create: withBg(createBambooEffect, bambooMeta.background),
    modes: [...bambooModes],
    setMode: (fx, id) => setBambooMode(fx, id as BambooMode),
  },
  {
    id: 'toon',
    cat: 'line',
    short: '卡通',
    note: '赛璐璐分色 · 墨线',
    meta: toonMeta,
    create: withBg(createToonEffect, toonMeta.background),
    modes: toonModes,
    setMode: (fx, id) => setToonMode(fx, id as ToonMode),
  },
  {
    id: 'neon',
    cat: 'line',
    short: '霓虹',
    note: '发光轮廓 · 灯管闪烁',
    meta: neonMeta,
    create: withBg(createNeonEffect, neonMeta.background),
    modes: neonModes,
    setMode: (fx, id) => setNeonMode(fx, id as NeonMode),
    onEnter: (fx) => powerOnNeon(fx),
  },
  {
    id: 'tattoo',
    cat: 'line',
    short: '刺青',
    note: '粗描边 · 点刺阴影',
    meta: tattooMeta,
    create: withBg(createTattooEffect, tattooMeta.background),
    modes: tattooModes,
    setMode: (fx, id) => setTattooMode(fx, id as TattooMode),
  },
  {
    id: 'reiniger',
    cat: 'line',
    short: '剪影',
    note: '黑纸花边 · 默片',
    meta: reinigerMeta,
    // keep the effect's own key-colour background; show the tinted sky while the shader compiles
    create: () => Object.assign(createReinigerEffect(), { previewBackground: reinigerMeta.background }),
    modes: reinigerModes,
    setMode: (fx, id) => setReinigerMode(fx, id as ReinigerMode),
  },
  {
    id: 'manual',
    cat: 'line',
    short: '说明书',
    note: '等宽线 · 两阶平涂',
    meta: manualMeta,
    create: withBg(createManualEffect, manualMeta.background),
    modes: manualModes,
    setMode: (fx, id) => setManualMode(fx, id as ManualMode),
  },
  {
    id: 'ascii',
    cat: 'digital',
    short: '字符',
    note: '字形图集 · 轮廓感知',
    meta: asciiMeta,
    create: withBg(createAsciiEffect, asciiMeta.background),
    modes: asciiModes,
    setMode: (fx, id) => setAsciiMode(fx, id as AsciiMode),
  },
  {
    id: 'pixel',
    cat: 'digital',
    short: '像素',
    note: '低分辨率 · 调色板量化',
    meta: pixelMeta,
    create: withBg(createPixelEffect, pixelMeta.background),
    modes: pixelModes,
    setMode: (fx, id) => setPixelMode(fx, id as PixelMode),
  },
  {
    id: 'glitch',
    cat: 'digital',
    short: '故障',
    note: 'RGB 错位 · 像素排序',
    meta: glitchMeta,
    create: withBg(createGlitchEffect, glitchMeta.background),
    modes: glitchModes,
    setMode: (fx, id) => setGlitchMode(fx, id as GlitchMode),
  },
  {
    id: 'vaporwave',
    cat: 'digital',
    short: '蒸汽波',
    note: '落日网格 · 渐变映射',
    meta: vaporwaveMeta,
    create: withBg(createVaporwaveEffect, vaporwaveMeta.background),
    modes: vaporwaveModes,
    setMode: (fx, id) => setVaporwaveMode(fx, id as VaporwaveMode),
  },
  {
    id: 'vector',
    cat: 'digital',
    short: '矢量屏',
    note: '线框 · 荧光余辉',
    meta: vectorMeta,
    create: withBg(createVectorEffect, vectorMeta.background),
    modes: vectorModes,
    setMode: (fx, id) => setVectorMode(fx, id as VectorMode),
  },
  {
    id: 'hologram',
    cat: 'digital',
    short: '全息',
    note: '菲涅尔辉光 · 扫描线',
    meta: hologramMeta,
    create: withBg(createHologramEffect, hologramMeta.background),
    modes: hologramModes,
    setMode: (fx, id) => setHologramMode(fx, id as HologramMode),
  },
  {
    id: 'mosaic',
    cat: 'digital',
    short: '拼贴',
    note: '实体单元重拼',
    meta: mosaicMeta,
    create: withBg(createMosaicEffect, mosaicMeta.background),
    modes: mosaicModes,
    setMode: (fx, id) => setMosaicMode(fx, id as MosaicMode),
  },
  {
    id: 'pcb',
    cat: 'digital',
    short: '电路板',
    note: '双层走线 · 镀金铜皮',
    meta: pcbMeta,
    create: withBg(createPcbEffect, pcbMeta.background),
    modes: [...pcbModes],
    setMode: (fx, id) => setPcbMode(fx, id as PcbMode),
  },
  {
    id: 'led',
    cat: 'digital',
    short: 'LED 大屏',
    note: '红绿蓝灯珠 · 模组拼缝',
    meta: ledMeta,
    create: withBg(createLedEffect, ledMeta.background),
    modes: [...ledModes],
    setMode: (fx, id) => setLedMode(fx, id as LedMode),
  },
  {
    id: 'thermal',
    cat: 'imaging',
    short: '热像',
    note: '温度映射 · 传感器噪声',
    meta: thermalMeta,
    create: withBg(createThermalEffect, thermalMeta.background),
    modes: thermalModes,
    setMode: (fx, id) => setThermalMode(fx, id as ThermalMode),
  },
  {
    id: 'infrared',
    cat: 'imaging',
    short: '红外',
    note: '叶绿素发亮 · 光晕',
    meta: infraredMeta,
    create: withBg(createInfraredEffect, infraredMeta.background),
    modes: infraredModes,
    setMode: (fx, id) => setInfraredMode(fx, id as InfraredMode),
  },
  {
    id: 'polaroid',
    cat: 'imaging',
    short: '拍立得',
    note: '一次成像 · 漏光 · 显影',
    meta: polaroidMeta,
    create: withBg(createPolaroidEffect, polaroidMeta.background),
    modes: polaroidModes,
    setMode: (fx, id) => setPolaroidMode(fx, id as PolaroidMode),
    onEnter: (fx) => developPolaroid(fx),
  },
  {
    id: 'xray',
    cat: 'imaging',
    short: 'X光',
    note: '厚度即密度 · 胶片',
    meta: xrayMeta,
    create: withBg(createXrayEffect, xrayMeta.background),
    modes: xrayModes.map((m) => (m.id === 'scan' ? { ...m, tone: 'light' as const } : m)),
    setMode: (fx, id) => setXrayMode(fx, id as XrayMode),
  },
  {
    id: 'topo',
    cat: 'imaging',
    short: '等高线',
    note: '深度即海拔',
    meta: topoMeta,
    create: withBg(createTopoEffect, topoMeta.background),
    modes: topoModes,
    setMode: (fx, id) => setTopoMode(fx, id as TopoMode),
  },
]
