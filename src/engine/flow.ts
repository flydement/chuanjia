import { CARDS } from './events';
import type { GameState, Member } from './types';
import { act, choose, curCard, endPlan } from './game';
import { ownCall, pickOption } from './bot';
import { ageOf, byId, factor, formatMoney, wealth } from './state';
import { relationLabel } from './relations';
import { END_YEAR, JOBS, MODERN_YEAR, NEWS, eraOf } from './world';

/** 快进一次最多走几年 */
export const FF_MAX_YEARS = 5;
/** “快进到交班”一次最多走几年 */
export const FF_GEN_YEARS = 40;

export type PersonTag = '添丁' | '故去' | '成亲' | '外出' | '入门' | null;
export interface SummaryPerson { id: string; name: string; age: number; tag: PersonTag }
export interface YearSummary {
  year: number;
  /** 当年的开年一句话 */
  opening: string;
  income: number;
  cost: number;
  gains?: [string, number][];
  spends?: [string, number][];
  /** 年内现金、名声、家产的增减（现金含当年的行动开销） */
  dCash: number;
  dRep: number;
  dWealth: number;
  debt: number;
  dDebt: number;
  people: SummaryPerson[];
  lines: string[];
  goal: { text: string; done: boolean } | null;
  nextGoal: string | null;
  /** 这一年有没有该让玩家停下来看的事 */
  stops: StopKind[];
  /** 这一年选过的事和结果 */
  picks: { title: string; text: string; ok?: boolean }[];
}
export type StopKind = 'epoch' | 'echo' | 'adopt' | 'affair' | 'birth' | 'death' | 'marriage' | 'succession' | 'over';
export interface DigestRow { year: number; text: string; stop: StopKind | null }
export interface Digest { from: number; to: number; rows: DigestRow[]; reason: string }
/** 快进结果。pending 是停在卡上的那一年的开年快照，供之后继续算这一年的小结 */
export type FastForward = Digest & { pending: GameState | null };

/** 开年：世道、物价、新行当出现与退场，一句话 */
export function openingOf(year: number): string {
  const e = eraOf(year);
  const parts: string[] = [];
  if (year === e.y) parts.push(e.y < MODERN_YEAR ? `世道换了：${e.tag}。` : `进了${e.y}年代，${e.tag}。`);
  else parts.push(`${e.tag}。`);
  if (NEWS[year]) parts.push(`这一年：${NEWS[year]}。`);
  else parts.push(`${e.news}。`.replace(/。。$/, '。'));
  const fresh = JOBS.filter((j) => j.from === year).map((j) => j.name);
  const gone = JOBS.filter((j) => j.to === year - 1).map((j) => j.name);
  if (fresh.length) parts.push(`街上新添了${fresh.slice(0, 3).join('、')}。`);
  if (gone.length) parts.push(`${gone.slice(0, 3).join('、')}的营生关了门。`);
  else parts.push(`物价：${e.price}。`);
  return parts.join('');
}

function tagOf(prev: GameState, m: Member): PersonTag {
  const p = byId(prev, m.id);
  if (!p) return m.parents.length ? '添丁' : '入门';
  if (p.alive && !m.alive) return '故去';
  if (p.spouseId === null && m.spouseId !== null) return '成亲';
  if (!p.away && m.away) return '外出';
  return null;
}

/** prev 是这一年开始时的状态，next 是结算后的状态 */
export function buildSummary(prev: GameState, next: GameState): YearSummary {
  const y = prev.year;
  const f = factor(next);
  const people: SummaryPerson[] = [];
  for (const m of next.members) {
    const tag = tagOf(prev, m);
    const inHome = m.alive && !m.away;
    if (!tag && !inHome) continue;
    people.push({ id: m.id, name: m.name, age: ageOf(next, m), tag });
  }
  const stops: StopKind[] = [];
  // 在外的远房族亲添丁、成亲、去世只记一笔，不拦下快进
  const near = (tag: PersonTag): boolean => people.some((p) => {
    if (p.tag !== tag) return false;
    const m = byId(next, p.id)!;
    return !m.away || relationLabel(next, m) !== '族亲';
  });
  if (near('添丁')) stops.push('birth');
  if (near('故去')) stops.push('death');
  if (near('成亲')) stops.push('marriage');
  if (next.phase === 'succession') stops.push('succession');
  if (next.phase === 'over') stops.push('over');
  const goalDone = (next.goalsDone ?? 0) > (prev.goalsDone ?? 0);
  return {
    year: y,
    opening: openingOf(y),
    income: next.report?.income ?? 0,
    cost: next.report?.cost ?? 0,
    gains: next.report?.gains,
    spends: next.report?.spends,
    dCash: next.assets.cash - prev.assets.cash,
    dRep: Math.round(next.rep - prev.rep),
    dWealth: wealth(next) * f - wealth(prev) * factor(prev),
    debt: next.assets.debt,
    dDebt: next.assets.debt - prev.assets.debt,
    people,
    lines: next.report?.lines ?? [],
    goal: prev.goal ? { text: prev.goal.text, done: goalDone } : null,
    nextGoal: next.goal?.text ?? null,
    stops,
    picks: next.picks ?? [],
  };
}

/** 一年里该停下的卡：时代大事、回响、领养（必须由玩家自己拿主意） */
export function mustDecide(s: GameState): StopKind | null {
  const c = curCard(s);
  if (!c) return null;
  if (c.kind === 'epoch' || c.big) return 'epoch';
  if (c.kind === 'echo') return 'echo';
  if (c.kind === 'adopt' || c.options.some((o) => o.fx.adopt)) return 'adopt';
  if (c.options.filter((o) => ownCall(o.fx)).length > 1) return 'affair';
  return null;
}

/** 自动过年/快进能不能替玩家选当前这张卡：大事、回响、领养一律不能 */
export const autoPickable = (s: GameState): boolean => s.phase === 'cards' && !!curCard(s) && mustDecide(s) === null;

/** 打听指定的一位对象（引擎的 act('ask') 只会揭开第一位没打听过的，这里先把别人暂时标成已揭开）。扣 1 点行动。 */
export function askSuitor(s: GameState, id: string): string {
  const t = s.suitors.find((x) => x.id === id);
  if (!t || t.revealed) return '这位已经打听过了';
  const others = s.suitors.filter((x) => x.id !== id && !x.revealed);
  others.forEach((x) => { x.revealed = true; });
  const msg = act(s, 'ask');
  others.forEach((x) => { x.revealed = false; });
  return msg;
}

/** 插画节制：同一年只留一张（交班 > 葬礼 > 时代 > 成亲 > 领养 > 出生）；普通出生不弹，只有当家人的头一个孩子才弹 */
const PIC_RANK = ['handover', 'funeral', 'wedding', 'adopt', 'birth'];
const picRank = (k: string): number => { const i = PIC_RANK.indexOf(k); return i < 0 ? 2 : i; };
export function trimPics(s: GameState): NonNullable<GameState['pics']> {
  const pics = s.pics ?? [];
  const h = byId(s, s.headId);
  const sp = h?.spouseId ? byId(s, h.spouseId) : undefined;
  const kids = s.members.filter((m) => m.parents.includes(s.headId) || (sp && m.parents.includes(sp.id))).length;
  const keep = pics.filter((p) => p.kind !== 'birth' || kids <= 1);
  const byYear = new Map<number, (typeof pics)[number]>();
  for (const p of keep) {
    const c = byYear.get(p.year);
    if (!c || picRank(p.kind) < picRank(c.kind)) byYear.set(p.year, p);
  }
  return keep.filter((p) => byYear.get(p.year) === p);
}

/**
 * 推进一年：开始计划 → 逐张自动选普通卡 → 年终结算。
 * 遇到必须玩家拿主意的卡就停在卡上（年份不动）。年份最多 +1。
 */
export function stepYear(s: GameState, skipEcho = false): StopKind | null {
  if (s.phase === 'plan') endPlan(s);
  while ((s.phase as string) === 'cards') {
    const stop = mustDecide(s);
    if (stop && !(skipEcho && stop === 'echo')) return stop;
    const c = curCard(s);
    if (!c) break;
    choose(s, pickOption(s, c.options, true));
  }
  return null;
}

const STOP_TEXT: Record<StopKind, string> = {
  epoch: '遇到时代大事', echo: '旧事有了回响', adopt: '有人托孤，要你拿主意', affair: '家里有桩为难的事，要你拿主意', birth: '家里添了人口', death: '家里有人故去',
  marriage: '家里办了喜事', succession: '该交班了', over: '这一世走到了头',
};
/** 快进时替你应下的旧事回响 */
const echoText = (sm: YearSummary): string => sm.picks.filter((p) => ECHO_TITLES.has(p.title)).map((p) => `；旧事回响——${p.title}：${p.text}`).join('');
const ECHO_TITLES = new Set(CARDS.filter((c) => c.kind === 'echo').map((c) => c.title));
const digestLine = (sm: YearSummary): string => {
  const bits: string[] = [];
  for (const t of ['添丁', '故去', '成亲', '外出', '入门'] as const) {
    const ns = sm.people.filter((p) => p.tag === t).map((p) => p.name);
    if (ns.length) bits.push(`${t}：${ns.slice(0, 4).join('、')}${ns.length > 4 ? `等 ${ns.length} 人` : ''}`);
  }
  const d = Math.round(sm.dCash);
  bits.unshift(`现金${d >= 0 ? '▲' : '▼'}${formatMoney(Math.abs(d), sm.year)}`);
  if (sm.dRep) bits.push(`名声${sm.dRep > 0 ? "▲" : "▼"}${Math.abs(sm.dRep)}`);
  if (sm.goal?.done) bits.push('小目标达成');
  return bits.join('；');
};

/**
 * 快进到下一件大事，最多 FF_MAX_YEARS 年。
 * onlyMajor：生老嫁娶、旧事回响只记一笔不停下，一直走到交班或非玩家拿主意不可的事。
 * 停的条件：时代大事/回响/托孤卡（停在卡上，不替玩家选）、出生、死亡、成亲、交班、终局。
 */
export function fastForwardBig(s: GameState, max = FF_MAX_YEARS, onlyMajor = false): FastForward {
  const from = s.year;
  const rows: DigestRow[] = [];
  let reason = `走满 ${max} 年`;
  let pending: GameState | null = null;
  while (s.year < from + max && s.phase === 'plan' && s.year <= END_YEAR) {
    const prev = structuredClone(s);
    const stop = stepYear(s, onlyMajor);
    if (stop) {
      reason = STOP_TEXT[stop];
      rows.push({ year: s.year, text: `${STOP_TEXT[stop]}，先停一停。`, stop });
      pending = prev;
      break;
    }
    const sm = buildSummary(prev, s);
    const first = (onlyMajor ? sm.stops.find((x) => x === 'succession' || x === 'over') : sm.stops[0]) ?? null;
    if (!onlyMajor || sm.stops.length || echoText(sm)) rows.push({ year: sm.year, text: digestLine(sm) + (onlyMajor ? echoText(sm) : ''), stop: first });
    if (first) {
      reason = STOP_TEXT[first];
      break;
    }
  }
  return { from, to: s.year, rows, reason, pending };
}

/** 自动过年的慢节奏停留时间（毫秒）：1x 一年约 20+ 秒，2x 约 11 秒，留出阅读与回味的空间 */
export const AUTO_MS = {
  1: { plan: 8000, card: 6000, summary: 6500 },
  2: { plan: 4000, card: 3500, summary: 3500 },
} as const;
