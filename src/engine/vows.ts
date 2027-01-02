import { degLv, examShut, recommendEra, tierName } from './exam';
import { gateOf, rankOn } from './rank';
import { clamp } from './rng';
import { landCap, shopCap } from './staff';
import { ageOf, byId, clampHealth, factor, head, home, kidsOf, moneyText, wealth } from './state';
import type { GameState, Member, Vow, VowKind } from './types';
import { WORK_IDS, workLv, workOpen } from './works';

/** 平生所愿：每位当家人挑一桩，自己没做成的，后人可以接着做 */
export const VOW_WAIT = 2;
/** 一桩心愿最多往下传几回 */
export const VOW_PASS = 3;
const works = (s: GameState): number => WORK_IDS.reduce((n, id) => n + workLv(s, id), 0);
const topDeg = (s: GameState): number => Math.max(0, ...home(s).map(degLv));
const grandkids = (s: GameState, h: Member): number => new Set(kidsOf(s, h).flatMap((k) => kidsOf(s, k)).filter((m) => m.alive).map((m) => m.id)).size;
const bestKid = (s: GameState): number => Math.max(0, ...home(s).filter((m) => !m.inLaw && m.id !== s.headId && m.birth > head(s).birth).map((m) => m.edu));
const close = (s: GameState): number => (s.neighbors?.length ? s.neighbors.reduce((n, x) => n + x.relation, 0) / s.neighbors.length : 0);

interface Def {
  now: (s: GameState) => number;
  /** 眼下适合立的目标；不合适就不出 */
  aim: (s: GameState) => number | null;
  /** 世道变了，这桩再也做不成 */
  dead?: (s: GameState) => boolean;
  text: (s: GameState, n: number) => string;
  how: string;
}
const DEFS: Record<VowKind, Def> = {
  wealth: {
    now: wealth, aim: (s) => (wealth(s) < 1500 ? Math.max(40, Math.round((wealth(s) * 2) / 10) * 10) : null),
    text: (s, n) => `家底攒到 ${moneyText(s, n * factor(s))}`, how: '现钱、存款和田宅铺子都算',
  },
  land: {
    now: (s) => s.assets.land, aim: (s) => { const n = s.assets.land + Math.max(4, Math.round(s.assets.land * 0.4)); return s.year < 1930 && n <= landCap(s) ? n : null; },
    dead: (s) => s.year >= 1950, text: (_, n) => `田产添到 ${n} 亩`, how: '在“商街”的“置业”里买',
  },
  shops: {
    now: (s) => s.assets.shops ?? 0, aim: (s) => { const n = (s.assets.shops ?? 0) + 2; return s.year < 1930 && wealth(s) > 60 && n <= shopCap(s) ? n : null; },
    dead: (s) => s.year >= 1950, text: (_, n) => `门面开到 ${n} 间`, how: '在“商街”的“商铺”里置办',
  },
  house: { now: (s) => (s.assets.houseOwned ? 1 : 0), aim: (s) => (s.assets.houseOwned ? null : 1), text: () => '给家里置一座自己的宅院', how: '在“商街”的“置业”里买' },
  rep: { now: (s) => s.rep, aim: (s) => (s.rep < 75 ? Math.round(s.rep) + 20 : null), text: (_, n) => `让家里的名声涨到 ${n}`, how: '多走动、多行善，少去不该去的地方' },
  deg: {
    now: topDeg, aim: (s) => { const n = recommendEra(s.year) ? 2 : topDeg(s) + 1; return s.year < 1880 && !examShut(s.year) && topDeg(s) < n && n <= 3 ? n : null; },
    dead: (s) => s.year > 1904,
    text: (s, n) => (recommendEra(s.year) ? `让家里出一位${tierName(s.year, 2)}` : `让家里出一位${tierName(s.year, n)}`), how: '教孩子读书，到了年份送去应考；家里有人得了就算',
  },
  grand: { now: (s) => grandkids(s, head(s)), aim: (s) => (grandkids(s, head(s)) < 2 ? 2 : null), text: (_, n) => `抱上 ${n} 个孙辈`, how: '儿女成了家才有指望；在外的也算' },
  edu: { now: bestKid, aim: (s) => (bestKid(s) < 10 ? (s.year < 1900 ? 10 : 15) : null), text: (_, n) => `供出一个读满 ${n} 年书的后人`, how: '常教孩子，办了义学长得更快' },
  works: {
    now: works, aim: (s) => (s.year < 1930 && wealth(s) > 250 && works(s) < 16 && WORK_IDS.some((id) => workOpen(id, s.year)) ? works(s) + 2 : null),
    dead: (s) => s.year >= 1950, text: (s, n) => `再替族里办 ${Math.max(1, n - works(s))} 件事`, how: '在“商街”的“族产”里办',
  },
  close: { now: close, aim: (s) => (close(s) < 60 ? 70 : null), text: (_, n) => `街坊平均好感到 ${n}`, how: '常去“街坊”页走动' },
  debt: { now: (s) => (s.assets.debt > 0 ? 0 : 1), aim: (s) => (s.assets.debt > 5 * factor(s) ? 1 : null), text: () => '还清家里的债', how: '在“家产”页还' },
};
export const vowText = (s: GameState, v: Vow): string => (v.done ? v.said ?? '' : DEFS[v.kind].text(s, v.target));
export const vowHow = (v: Vow): string => DEFS[v.kind].how;
/** 0–1，做到几成 */
export const vowRate = (s: GameState, v: Vow): number => (v.done ? 1 : clamp(DEFS[v.kind].now(s) / v.target, 0, 1));

/** 性子不同，想做的事也不同 */
const TASTE: Record<string, VowKind[]> = {
  勤快: ['land', 'house'], 精明: ['wealth', 'shops'], 倔强: ['deg', 'house'], 温厚: ['grand', 'close'], 爱热闹: ['grand', 'close'],
  寡言: ['edu', 'land'], 好强: ['deg', 'wealth'], 胆小: ['house', 'land'], 仗义: ['works', 'rep'], 心细: ['edu', 'shops'],
};
/** 摆出三桩：前人没做完的排头一桩，其次合他性子的 */
export function offerVows(s: GameState): void {
  s.vow = null;
  s.vowOffer = [];
  const h = head(s);
  if (!h?.alive || ageOf(s, h) < 18) return;
  const make = (kind: VowKind): Vow | null => { const n = DEFS[kind].aim(s); return n === null ? null : { kind, target: n, by: h.id, year: s.year }; };
  const out: Vow[] = [];
  const left = s.vowLeft;
  s.vowLeft = null;
  if (left && !DEFS[left.kind].dead?.(s) && vowRate(s, left) < 1) out.push({ ...left, by: h.id, year: s.year });
  let rest = (Object.keys(DEFS) as VowKind[]).filter((k) => k !== left?.kind && make(k));
  const own = (TASTE[h.trait] ?? []).filter((k) => rest.includes(k));
  if (rest.includes('debt')) own.unshift('debt');
  for (const k of own) if (out.length < 2) { out.push(make(k)!); rest = rest.filter((x) => x !== k); }
  // 按开局种子和年份算定，不占用家里的运气
  const at = Math.abs((s.seed | 0) * 31 + s.year * 7);
  while (out.length < 3 && rest.length) { const k = rest[(at + out.length * 5) % rest.length]; out.push(make(k)!); rest = rest.filter((x) => x !== k); }
  s.vowOffer = out;
  s.vowAsked = s.year;
}
export function takeVow(s: GameState, i: number): string {
  const v = s.vowOffer?.[i];
  if (!v) return '眼下没有这桩';
  s.vow = { ...v, year: s.year };
  s.vowOffer = [];
  return `${head(s).name}立下平生所愿：${v.from ? `替${v.from}` : ''}${vowText(s, v)}。`;
}
/** 年底看一眼：成了就报喜；没立的过两年自己定；世道变了做不成的另立。返回要说的话 */
export function settleVow(s: GameState): string[] {
  for (const w of s.wishes) if (!w.done && w.check === 'debt' && s.assets.debt <= 0) w.done = true;
  const h = head(s);
  if (!h?.alive || ageOf(s, h) < 18) return [];
  const v = s.vow;
  if (!v) {
    if (!s.vowOffer?.length) offerVows(s);
    else if (s.year - (s.vowAsked ?? s.year) >= VOW_WAIT) return [takeVow(s, 0)];
    return [];
  }
  if (v.done) return [];
  if (DEFS[v.kind].dead?.(s)) { const text = vowText(s, v); offerVows(s); return [`世道变了，“${text}”这桩心愿做不成了。`]; }
  if (vowRate(s, v) < 1) return [];
  v.said = vowText(s, v);
  v.done = s.year;
  s.vowsDone = (s.vowsDone ?? 0) + 1;
  s.rep = clamp(s.rep + (v.from ? 6 : 4), 0, 100);
  if (rankOn(s)) s.gate = clamp(gateOf(s) + (v.from ? 6 : 4), 0, 100);
  for (const m of home(s)) m.health = clampHealth(m.health + 5);
  return [`${h.name}了却了平生所愿：${v.from ? `替${v.from}` : ''}${v.said}。`];
}
/** 交班：没做成的留给后人，传过三回就放下了 */
export function leaveVow(s: GameState): string | null {
  const v = s.vow;
  s.vowLeft = null;
  s.vowOffer = [];
  if (!v || v.done) return null;
  const pass = (v.pass ?? 0) + 1;
  if (pass <= VOW_PASS && !DEFS[v.kind].dead?.(s)) s.vowLeft = { kind: v.kind, target: v.target, by: '', year: s.year, from: v.from ?? byId(s, v.by)?.name ?? '前人', pass };
  return vowText(s, v);
}
