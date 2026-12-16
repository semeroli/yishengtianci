/**
 * 语料挖掘并入数据（由 scripts/harvest-lexicon.mjs --apply 自动生成）
 * ─────────────────────────────────────────────────────────────
 * 本文件是「古人词作语料 → 词库」流水线的落点：
 *   HARVEST_PHRASES 并入 lexicon.js 的 ALL_PHRASES；
 *   HARVEST_TAILS   并入 rhyme.js 的 RHYME_TAILS（会被规范化流程校验）。
 * 全部条目均经人工审核（harvest/review.md 保留=是）。
 * 更新本文件请走流水线，不要手改——手改内容会在下次 --apply 时丢失。
 */

export const HARVEST_PHRASES = []

export const HARVEST_TAILS = {}
