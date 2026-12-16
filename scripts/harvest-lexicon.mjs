/**
 * 语料挖掘流水线：把《全宋词》等古人词作语料变成词库扩充
 * ─────────────────────────────────────────────────────────────
 * 流程（对应产品的「先看谱再落笔」哲学，这里是「先审再入库」）：
 *
 *   ① 切句     按词牌名（含别名）识别作品 → 按标点切分句读；
 *   ② 抽词块   在句读内滑窗抽取 2 / 3 字候选，全语料统计频次，
 *              过滤虚词词头与被更长候选包含的低频块；
 *   ③ 校平仄   用引擎的 toneOfChar（由现有词库 + 韵尾库构建）逐字标注；
 *              含未知读音（◐）的块标为「待标注」，不出现在审核表，
 *              需要先在 tone-map 补充字典里给字定声；
 *   ④ 归韵部   候选末字若落在《词林正韵》某部的字表内、且声调与该部
 *              相符 → 同时产出「韵脚尾块」候选（供 RHYME_TAILS 扩充）；
 *   ⑤ 打标签   用 lexicon.js 的 KEYWORD_MAP 在词块与所在句读中找关键词，
 *              自动建议意境标签，审核时可改；
 *   ⑥ 人工审核 产出 harvest/review.md 审核表，人工在「保留」列填「是」、
 *              可改标签 → 用 --apply 并入 shared/harvest-data.js。
 *
 * 关键设计：lexicon.js 与 rhyme.js 各加三行接线，把 harvest-data.js 的
 * 数据并进 ALL_PHRASES / RHYME_TAILS——engine.js 一行不用改。
 *
 * 用法：
 *   node scripts/harvest-lexicon.mjs --demo                 # 内置样例语料试跑
 *   node scripts/harvest-lexicon.mjs --corpus 全宋词.json   # 正式挖掘
 *   node scripts/harvest-lexicon.mjs --apply                # 读取审核表并入词库
 *
 * 语料格式：支持 chinese-poetry 仓库的宋词 JSON
 *   （数组，元素形如 { author, rhythmic: '词牌名·题序', paragraphs: [...] }）
 *   或纯文本（每行一首：词牌名 + 顿号空格 + 正文）。
 */

import fs from 'node:fs'
import { pinyin } from 'pinyin-pro'
import path from 'node:path'
import { ALL_CIPAI } from '../shared/cipai.js'
import { RHYME_BU, lookupChar, BU_BY_ID } from '../shared/rhyme.js'
import { toneOfChar } from '../shared/engine.js'
import { ALL_PHRASES, KEYWORD_MAP } from '../shared/lexicon.js'

// ────────────────────────────────────────── CLI

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const val = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT_DIR = path.join(ROOT, 'harvest')
const TONE_MAP_FILE = path.join(ROOT, 'scripts', 'harvest-tone-map.json')
const DATA_FILE = path.join(ROOT, 'shared', 'harvest-data.js')
const REVIEW_FILE = path.join(OUT_DIR, 'review.md')
const CAND_FILE = path.join(OUT_DIR, 'candidates.jsonl')

// ────────────────────────────────────────── ① 语料加载与切句

const DEMO = [
  { author: '李清照', rhythmic: '如梦令·昨夜雨疏风骤', paragraphs: ['昨夜雨疏风骤，浓睡不消残酒。试问卷帘人，却道海棠依旧。知否，知否？应是绿肥红瘦。'] },
  { author: '李清照', rhythmic: '如梦令·常记溪亭日暮', paragraphs: ['常记溪亭日暮，沉醉不知归路。兴尽晚回舟，误入藕花深处。争渡，争渡，惊起一滩鸥鹭。'] },
  { author: '晏殊', rhythmic: '浣溪沙·一曲新词酒一杯', paragraphs: ['一曲新词酒一杯，去年天气旧亭台。夕阳西下几时回？无可奈何花落去，似曾相识燕归来。小园香径独徘徊。'] },
  { author: '苏轼', rhythmic: '浣溪沙·游蕲水清泉寺', paragraphs: ['山下兰芽短浸溪，松间沙路净无泥，萧萧暮雨子规啼。谁道人生无再少？门前流水尚能西！休将白发唱黄鸡。'] },
  { author: '苏轼', rhythmic: '卜算子·黄州定慧院寓居作', paragraphs: ['缺月挂疏桐，漏断人初静。谁见幽人独往来，缥缈孤鸿影。惊起却回头，有恨无人省。拣尽寒枝不肯栖，寂寞沙洲冷。'] },
  { author: '李煜', rhythmic: '相见欢·无言独上西楼', paragraphs: ['无言独上西楼，月如钩。寂寞梧桐深院锁清秋。剪不断，理还乱，是离愁。别是一般滋味在心头。'] },
  { author: '白居易', rhythmic: '忆江南·江南好', paragraphs: ['江南好，风景旧曾谙。日出江花红胜火，春来江水绿如蓝。能不忆江南？'] },
  { author: '秦观', rhythmic: '浣溪沙·漠漠轻寒上小楼', paragraphs: ['漠漠轻寒上小楼，晓阴无赖似穷秋。淡烟流水画屏幽。自在飞花轻似梦，无边丝雨细如愁。宝帘闲挂小银钩。'] }
]

/** 词牌名 → 归一化名（含别名反查） */
const CIPAI_INDEX = new Map()
for (const c of ALL_CIPAI) {
  CIPAI_INDEX.set(c.name, c.name)
  for (const a of c.alias || []) CIPAI_INDEX.set(a, c.name)
}

/** 从一行/标题里识别词牌，返回 [归一化词牌名, 正文] */
function matchCipai(line) {
  // 形如「浣溪沙·漠漠轻寒上小楼」或「浣溪沙 漠漠轻寒……」
  const m = line.match(/^\s*([^\s·，。！？；]{2,8})(?:·|\s+)(.*)$/)
  if (m && CIPAI_INDEX.has(m[1])) return [CIPAI_INDEX.get(m[1]), m[2]]
  // 整行就是词牌名
  const t = line.trim()
  if (CIPAI_INDEX.has(t)) return [CIPAI_INDEX.get(t), '']
  return null
}

function loadWorks(corpusPaths) {
  const works = []
  for (const p of corpusPaths) {
    const raw = fs.readFileSync(p, 'utf-8')
    let parsed = null
    try { parsed = JSON.parse(raw) } catch { /* 纯文本 */ }
    if (Array.isArray(parsed)) {
      for (const it of parsed) {
        const body = (it.paragraphs || []).join('')
        const head = String(it.rhythmic || it.title || '')
        const hit = matchCipai(head)
        if (hit) works.push({ cipai: hit[0], author: it.author || '', body })
      }
    } else {
      for (const line of raw.split(/\r?\n/)) {
        if (!line.trim()) continue
        const hit = matchCipai(line)
        if (hit && hit[1]) works.push({ cipai: hit[0], author: '', body: hit[1] })
      }
    }
  }
  return works
}

/** 句读切分：按标点切成短句，滤掉过长（疑似小序）与过短 */
function clausesOf(body) {
  return String(body)
    .split(/[，。！？；、：「」『』（）\r\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 12 && /^[\u4e00-\u9fa5]+$/.test(s))
}

// ────────────────────────────────────────── ② 抽词块

const STOPCHARS = new Set([...('之乎者也了的无在是一不人我你他她谁莫未更休且但怎如似处中里上下 来去有把被而于其后也焉哉兮些')])

// 词块 → 使用过它的作者集合（auto 模式用：至少 3 位不同作者才算通用语汇）
const AUTHOR_BY_BLOCK = new Map()
function authorsBy(w) {
  if (!AUTHOR_BY_BLOCK.has(w)) AUTHOR_BY_BLOCK.set(w, new Set())
  return AUTHOR_BY_BLOCK.get(w)
}

function extractCandidates(clauses, authors) {
  const freq2 = new Map()
  const freq3 = new Map()
  const ctxOf = new Map() // 词块 → 若干出现句读（用于打标签，取到标签为止）
  const CTX_CAP = 8
  const bump = (map, w, ctx) => {
    map.set(w, (map.get(w) || 0) + 1)
    if (!ctxOf.has(w)) ctxOf.set(w, [])
    const list = ctxOf.get(w)
    if (list.length < CTX_CAP && !list.includes(ctx)) list.push(ctx)
  }
  for (let k = 0; k < clauses.length; k++) {
    const cl = clauses[k]
    const au = authors ? authors[k] : ''
    for (let i = 0; i + 2 <= cl.length; i++) {
      const w = cl.slice(i, i + 2)
      bump(freq2, w, cl)
      if (au) authorsBy(w).add(au)
    }
    for (let i = 0; i + 3 <= cl.length; i++) {
      const w = cl.slice(i, i + 3)
      bump(freq3, w, cl)
      if (au) authorsBy(w).add(au)
    }
  }
  // 过滤：含虚词字、含非常用结构
  const ok = (w) => ![...w].some((ch) => STOPCHARS.has(ch))
  let two = [...freq2].filter(([w]) => ok(w))
  let three = [...freq3].filter(([w]) => ok(w))
  return { two, three, ctxOf }
}

// ────────────────────────────────────────── ③ 平仄标注

function loadToneMap() {
  try {
    const j = JSON.parse(fs.readFileSync(TONE_MAP_FILE, 'utf-8'))
    const m = new Map()
    for (const [ch, t] of Object.entries(j)) {
      if (t === '○' || t === '●' || t === '◐') m.set(ch, t)
    }
    return m
  } catch {
    return new Map()
  }
}

function annotateBlock(w, extraTones) {
  return [...w].map((ch) => {
    const t = toneOfChar(ch)
    if (t !== '◐') return t
    return extraTones.get(ch) || '◐'
  })
}

/* ═══════════════════════════════════════════════════════════════
   --auto 全自动模式的平仄三层判定
   ─────────────────────────────────────────────────────────────
   优先级从高到低（谁可信听谁的）：
   ① 《词林正韵》19 部字表：字在某平声部 → ○，在某仄声部 → ●，
      同时出现在平仄两部 → ◐（两读字，弃权）；
   ② 现有词库/韵尾库沉淀的 TONE_DICT（非◐时）；
   ③ 拼音库 + 入声字表：入声字一律判仄（不信任普通话声调），
      其余按普通话 1/2 声→○、3/4 声→●。
   三层都判不动的字仍为◐，auto 模式下该候选直接丢弃，不进词库。
   ═══════════════════════════════════════════════════════════════ */

// 常见入声字表（平水韵入声十七部常用字精选，全部判仄）
const RU_SHENG = new Set([
  ...'一七八不发出入白百柏剥拨迫泊薄笔必璧碧别鳖撇瞥匹僻辟霹雳力立笠粒栗律率绿鹿六陆录禄缕屡属竹烛逐粥轴妯筑祝足族卒簇叔俗速宿肃缩读独毒犊牍渎禄谷哭斛斛屋沃曲局菊橘觉决绝爵嚼角脚括阔活泼摸末沫莫膜寞漠墨默北得德特勒刻克黑塞涩瑟瑟色啬穑侧测策册责泽宅择翟窄摘宅只织职汁执直值植殖侄质掷蛰哲折辙辄褶褶涩湿十什拾石时实识食蚀失室疾嫉集及极急级吉即鲫脊积迹席袭媳习夕锡析晰昔惜腊蜡猎烈裂列冽灭篾蔑蝶迭叠跌舌蛇设涉摄叶页业烨月越粤悦阅乐药钥约跃岳疟虐略掠郭廓霍壑鹤壑渴喝葛割蛤鸽合盒盍阖瞌磕瞎辖峡侠狭匣狎黠洽恰呷祫匣协胁挟狭侠泱戌侐恤血穴雪血绝传导托脱拓橐洛落烙络酪骆磊磊砾历沥枥雳沥昉访佛拂弗物勿屈倔掘崛厥蕨獗橛噎谒遏谒曷褐喝渴竭羯碣歇蝎薛噎悦阅说'.split('')
])
const RU_SHENG_NOTE = '入声字表判仄'

/** 三层平仄判定：返回 '○' | '●' | '◐'（无法判定） */
function toneDeep(ch, extraTones) {
  // ① 韵书字表（可信度最高，含入声五部——入声字在这里直接判仄）
  const t0 = toneOfChar(ch)
  if (t0 !== '◐') return t0
  // ② 补充字典
  const t1 = extraTones.get(ch)
  if (t1) return t1
  // ③a 入声字表
  if (RU_SHENG.has(ch)) return '●'
  // ③b 拼音
  try {
    const num = pinyin(ch, { toneType: 'num', type: 'array' })[0]
    if (num) {
      const tone = Number(num[num.length - 1])
      if (tone <= 2) return '○'
      if (tone >= 3) return '●'
    }
  } catch { /* 拼音库不可用时降级 */ }
  return '◐'
}

// ────────────────────────────────────────── ④ 韵部归档

/** 候选末字若落在某韵部且声调相符 → 返回该部 id，否则 null */
function tailBuOf(w, tones) {
  const last = w[w.length - 1]
  const lastTone = tones[tones.length - 1]
  if (lastTone === '◐') return null
  const bus = lookupChar(last)
  for (const id of bus) {
    const bu = BU_BY_ID[id]
    if (bu && (bu.tone === '平' ? lastTone === '○' : lastTone === '●')) return id
  }
  return null
}

// ────────────────────────────────────────── ⑤ 打标签

const KW_KEYS = Object.keys(KEYWORD_MAP).sort((a, b) => b.length - a.length)

function suggestTags(w, ctxList) {
  // 逐个上下文尝试：命中即用（首个上下文未必带意境词）
  for (const ctx of ctxList) {
    const hit = new Set()
    const hay = w + '|' + ctx
    for (const k of KW_KEYS) {
      if (hay.includes(k)) for (const t of KEYWORD_MAP[k]) hit.add(t)
      if (hit.size >= 3) break
    }
    if (hit.size) return [...hit].slice(0, 2)
  }
  return []
}

// ────────────────────────────────────────── 主流程：mine

function mine(corpusPaths, minFreq, autoMode) {
  const works = corpusPaths.length ? loadWorks(corpusPaths) : DEMO.map((d) => ({ cipai: CIPAI_INDEX.get(String(d.rhythmic).split(/[·\s]/)[0]) || '未识别', author: d.author, body: d.paragraphs.join('') }))
  if (!works.length) {
    console.error('✗ 没有识别到任何作品：请检查语料格式（JSON 数组或「词牌名 正文」逐行文本）')
    process.exit(1)
  }
  const clauses = []
  const clauseAuthors = []
  for (const w of works) {
    for (const cl of clausesOf(w.body)) {
      clauses.push(cl)
      clauseAuthors.push(w.author)
    }
  }
  console.log(`识别作品 ${works.length} 首，有效句读 ${clauses.length} 条${autoMode ? '（auto 模式）' : ''}`)

  const { two, three, ctxOf } = extractCandidates(clauses, clauseAuthors)
  const existWords = new Set(ALL_PHRASES.map((p) => p.w))
  const extraTones = loadToneMap()

  // 频次门槛
  const keep2 = two.filter(([w, f]) => f >= minFreq)
  const keep3 = three.filter(([w, f]) => f >= minFreq)
  const set3 = new Set(keep3.map(([w]) => w))

  // 最大块过滤：二字块若被保留的三字块包含且频次不高出太多，丢弃（保留信息量更大的长块）
  const kept2 = keep2.filter(([w, f]) => {
    for (const [w3, f3] of keep3) {
      if (w3.includes(w) && f3 >= f) return false
    }
    return true
  })

  const rows = []
  let unknown = 0
  for (const [w, f] of [...kept2, ...keep3]) {
    if (existWords.has(w)) continue // 与现有词库去重
    // auto 模式用三层判定，平仄必须全部可判定；留余量给人工模式
    const tones = autoMode
      ? [...w].map((ch) => toneDeep(ch, extraTones))
      : annotateBlock(w, extraTones)
    if (tones.includes('◐')) { unknown++; continue }
    const tstr = tones.join('')
    const ctxList = ctxOf.get(w) || []
    const tags = suggestTags(w, ctxList)
    const bu = tailBuOf(w, tones)
    // auto 模式质量门槛：≥3 位不同作者用过、标签必顿命中（无标签的块引擎也选不中）
    if (autoMode) {
      if (authorsBy(w).size < 3) continue
      if (!tags.length) continue
    }
    rows.push({ w, len: w.length, tones: tstr, freq: f, tags, bu })
  }

  rows.sort((a, b) => b.freq - a.freq)
  fs.mkdirSync(OUT_DIR, { recursive: true })
  fs.writeFileSync(CAND_FILE, rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
  writeReview(rows)

  const byLen = [0, 0]
  let tails = 0
  for (const r of rows) { byLen[r.len - 2]++; if (r.bu) tails++ }
  console.log(`候选词块 ${rows.length} 条（二字 ${byLen[0]} / 三字 ${byLen[1]}），其中韵脚尾块 ${tails} 条`)
  console.log(`因读音无法判定而丢弃 ${unknown} 条`)
  if (autoMode) {
    // 直接并入：审核表仅作留档
    const minAuthors = 3
    const approved = rows.map((r) => ({ w: r.w, tones: r.tones, freq: r.freq, tags: r.tags, bu: r.bu ? BU_BY_ID[r.bu].short : '' }))
    mergeApproved(approved)
    console.log(`\nauto 模式：已直接并入 ${rows.length} 条（门槛：频次≥${minFreq}、≥${minAuthors} 位作者、标签命中、平仄全判）`)
    console.log(`审核表已留档 ${path.relative(ROOT, REVIEW_FILE)}（无需填写），验证：npm run test:engine`)
  } else {
    console.log(`因读音未收录而暂扣 ${unknown} 条——需要时把它们加入 scripts/harvest-tone-map.json 后重跑`)
    console.log(`\n下一步：人工编辑 ${path.relative(ROOT, REVIEW_FILE)}，在「保留」列填「是」（标签可改），然后运行：`)
    console.log(`  node scripts/harvest-lexicon.mjs --apply`)
  }
}

// ────────────────────────────────────────── ⑥ 审核表与并入

function esc(s) { return String(s).replaceAll('|', '／') }

function writeReview(rows) {
  const head = `# 词库扩充审核表（自动生成于 ${new Date().toISOString().slice(0, 10)}）

> 审核办法：
> 1. 逐行检查「词块 / 平仄 / 标签」，标签用 / 分隔，可改为词库已有标签（见 lexicon.js 的 ALL_TAGS），也可自己造新标签；
> 2. 该条要入库 → 在「保留」列填 **是**；不要就不动；
> 3. 韵脚尾块（韵部列非空）入库后会同时并入 RHYME_TAILS 对应韵部，请确认末字确实是该部的常押字；
> 4. 改完保存，运行 \`node scripts/harvest-lexicon.mjs --apply\`。
`
  const table = (title, list) => {
    const lines = [`\n## ${title}\n`, '| 词块 | 平仄 | 频次 | 标签 | 韵部 | 保留 |', '|---|---|---|---|---|---|']
    for (const r of list) {
      lines.push(`| ${r.w} | ${r.tones} | ${r.freq} | ${r.tags.length ? r.tags.join('/') : '待标'} | ${r.bu ? BU_BY_ID[r.bu].short : ''} | |`)
    }
    return lines.join('\n') + '\n'
  }
  const two = rows.filter((r) => r.len === 2)
  const three = rows.filter((r) => r.len === 3)
  fs.writeFileSync(REVIEW_FILE, head + table('二字词块', two) + table('三字词块', three))
}

/** 解析审核表 → 已批准条目 */
function parseReview() {
  const text = fs.readFileSync(REVIEW_FILE, 'utf-8')
  const approved = []
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue
    const cells = line.split('|').map((s) => s.trim())
    if (cells.length < 8) continue
    const [_, w, tones, freq, tagCell, buCell, keep] = cells
    if (!w || w === '词块' || /^-+$/.test(w)) continue
    if (!/^[\u4e00-\u9fa5]{2,3}$/.test(w)) continue
    if (!/^[○●◐]{2,3}$/.test(tones)) continue
    if (!['是', '✅', 'y', 'Y'].includes(keep)) continue
    const tags = tagCell && tagCell !== '待标' ? tagCell.split('/').map((s) => s.trim()).filter(Boolean) : []
    if (!tags.length) {
      console.error(`✗ 「${w}」标签为空，请填写后再并入（用 / 分隔）`)
      process.exit(1)
    }
    approved.push({ w, tones, freq: Number(freq) || 0, tags, bu: buCell || '' })
  }
  return approved
}

/** 直接并入（auto 模式）：与 apply() 共用落盘逻辑 */
function mergeApproved(approved) {
  const prev = fs.existsSync(DATA_FILE) ? fs.readFileSync(DATA_FILE, 'utf-8') : ''
  const prevWords = new Set([...prev.matchAll(/'([\u4e00-\u9fa5]{2,3})'/g)].map((m) => m[1]))
  const fresh = approved.filter((r) => !prevWords.has(r.w))
  const phrases = fresh.map((r) => ({ w: r.w, t: r.tones, tags: r.tags, tier: r.w.length }))
  const tails = {}
  for (const r of fresh) {
    if (!r.bu) continue
    const buId = Object.values(BU_BY_ID).find((b) => b.short === r.bu)?.id
    if (!buId) continue
    ;(tails[buId] ||= {})[r.w.length] ||= []
    tails[buId][r.w.length].push([r.w, r.tones, ...r.tags])
  }
  // 与既有 harvest 数据合并（保留历史，不覆盖）
  let oldPhrases = []
  let oldTails = {}
  if (prev) {
    try {
      oldPhrases = JSON.parse(prev.match(/HARVEST_PHRASES = (\[[\s\S]*?\n\])/)[1] || '[]')
      oldTails = JSON.parse(prev.match(/HARVEST_TAILS = (\{[\s\S]*?\n\})/)[1] || '{}')
    } catch { /* 首次生成 */ }
  }
  const allPhrases = [...oldPhrases, ...phrases]
  const allTails = { ...oldTails }
  for (const [buId, byLen] of Object.entries(tails)) {
    allTails[buId] = allTails[buId] || {}
    for (const [len, list] of Object.entries(byLen)) {
      allTails[buId][len] = [...(allTails[buId][len] || []), ...list]
    }
  }
  const content = `/**
 * 语料挖掘并入数据（由 scripts/harvest-lexicon.mjs 自动生成）
 * ─────────────────────────────────────────────────────────────
 * 本文件是「古人词作语料 → 词库」流水线的落点：
 *   HARVEST_PHRASES 并入 lexicon.js 的 ALL_PHRASES；
 *   HARVEST_TAILS   并入 rhyme.js 的 RHYME_TAILS（会被规范化流程校验）。
 * 全部条目均经过自动质量门槛或人工审核。
 * 更新本文件请走流水线，不要手改。
 */

export const HARVEST_PHRASES = ${JSON.stringify(allPhrases, null, 2)}

export const HARVEST_TAILS = ${JSON.stringify(allTails, null, 2)}
`
  fs.writeFileSync(DATA_FILE, content)
  const tailCount = Object.values(allTails).reduce((n, g) => n + Object.values(g).reduce((m, l) => m + l.length, 0), 0)
  console.log(`✓ harvest-data.js：词块共 ${allPhrases.length} 条（本次新增 ${phrases.length}），韵脚尾块共 ${tailCount} 条`)
}

function apply() {
  if (!fs.existsSync(REVIEW_FILE)) {
    console.error(`✗ 找不到 ${REVIEW_FILE}，先运行挖掘生成审核表`)
    process.exit(1)
  }
  const approved = parseReview()
  if (!approved.length) {
    console.error('✗ 审核表里没有标记「保留=是」的条目')
    process.exit(1)
  }

  // 与已并入数据去重（读现有 harvest-data.js）
  const prev = fs.existsSync(DATA_FILE) ? fs.readFileSync(DATA_FILE, 'utf-8') : ''
  const prevWords = new Set([...prev.matchAll(/'([\u4e00-\u9fa5]{2,3})'/g)].map((m) => m[1]))
  const fresh = approved.filter((r) => !prevWords.has(r.w))
  const dropped = approved.length - fresh.length

  // 生成 harvest-data.js
  const phrases = fresh.map((r) => ({ w: r.w, t: r.tones, tags: r.tags, tier: r.w.length }))
  const tails = {}
  for (const r of fresh) {
    if (!r.bu) continue
    const buId = Object.values(BU_BY_ID).find((b) => b.short === r.bu)?.id
    if (!buId) { console.error(`✗ 「${r.w}」韵部「${r.bu}」无法识别，跳过尾块并入`); continue }
    ;(tails[buId] ||= {})[r.w.length] ||= []
    tails[buId][r.w.length].push([r.w, r.tones, ...r.tags])
  }
  const content = `/**
 * 语料挖掘并入数据（由 scripts/harvest-lexicon.mjs --apply 自动生成）
 * ─────────────────────────────────────────────────────────────
 * 本文件是「古人词作语料 → 词库」流水线的落点：
 *   HARVEST_PHRASES 并入 lexicon.js 的 ALL_PHRASES；
 *   HARVEST_TAILS   并入 rhyme.js 的 RHYME_TAILS（会被规范化流程校验）。
 * 全部条目均经人工审核（harvest/review.md 保留=是）。
 * 上次并入：${new Date().toISOString().slice(0, 10)}，本次 ${fresh.length} 条（与既有数据去重后）。
 * 更新本文件请走流水线，不要手改——手改内容会在下次 --apply 时丢失。
 */

export const HARVEST_PHRASES = ${JSON.stringify(phrases, null, 2)}

export const HARVEST_TAILS = ${JSON.stringify(tails, null, 2)}
`
  fs.writeFileSync(DATA_FILE, content)

  const tailCount = Object.values(tails).reduce((n, g) => n + Object.values(g).reduce((m, l) => m + l.length, 0), 0)
  console.log(`✓ 已并入 ${fresh.length} 条（其中韵脚尾块 ${tailCount} 条）→ shared/harvest-data.js`)
  if (dropped) console.log(`  与既有数据重复而跳过 ${dropped} 条`)
  console.log(`\n验证：npm run test:engine 应当全绿；韵尾数据的规范化校验会在加载时自动执行（audit-rhyme）。`)
}

// ────────────────────────────────────────── 入口

if (flag('--apply')) {
  apply()
} else {
  // --corpus 可重复传：--corpus a.json --corpus b.json（避免逐个跑时 review.md 被覆盖）
  const corpora = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--corpus' && args[i + 1] && !args[i + 1].startsWith('--')) {
      corpora.push(args[i + 1])
      i++
    }
  }
  const minFreq = Number(val('--min-freq')) || 3
  mine(corpora, minFreq, flag('--auto'))
}
