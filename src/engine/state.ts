import type { GameState, Member, Origin, Sex, Talents, TalentKey } from './types';
import { GIVEN, SPOUSE_SURNAMES, SURNAMES, TRAITS, nameBand, costFactor } from './world';
import { pick, ri, rnd, clamp } from './rng';

export const ageOf = (s: GameState, m: Member): number => (m.alive ? s.year : (m.death ?? s.year)) - m.birth;
/** 编号 → 名册里的位置。每次取用都核对，名册增删过也不会拿错人 */
const places = new WeakMap<Member[], Map<string, number>>();
export const byId = (s: GameState, id: string | null): Member | undefined => {
  if (!id) return undefined;
  const list = s.members;
  let ix = places.get(list);
  if (!ix) places.set(list, (ix = new Map()));
  const at = ix.get(id);
  if (at !== undefined && list[at]?.id === id) return list[at];
  const i = list.findIndex((m) => m.id === id);
  if (i < 0) return undefined;
  ix.set(id, i);
  return list[i];
};
export const head = (s: GameState): Member => byId(s, s.headId)!;
/** 实际当家的人：继承人未成年时由代管人顶上 */
export const actor = (s: GameState): Member => {
  if (ageOf(s, head(s)) < 18 && s.regentId) {
    const r = byId(s, s.regentId);
    if (r && r.alive) return r;
  }
  return head(s);
};
export const alive = (s: GameState): Member[] => s.members.filter((m) => m.alive);
let homeCache: { s: GameState; list: Member[] } | null = null;
/** 一口气判断几百张卡时，“家里有谁”只算一次。fn 里不能改动家里的人 */
export function withHomeCache<T>(s: GameState, fn: () => T): T {
  homeCache = { s, list: home(s) };
  try {
    return fn();
  } finally {
    homeCache = null;
  }
}
export const home = (s: GameState): Member[] => (homeCache?.s === s ? homeCache.list.slice() : s.members.filter((m) => m.alive && !m.away));
export const spouseOf = (s: GameState, m: Member): Member | undefined => {
  const sp = byId(s, m.spouseId);
  return sp && sp.alive ? sp : undefined;
};
export const kidsOf = (s: GameState, m: Member): Member[] => s.members.filter((k) => k.parents.includes(m.id));
export const minors = (s: GameState): Member[] => home(s).filter((m) => ageOf(s, m) < 18);
export const hasKidAt = (s: GameState, a: number, b: number): boolean => home(s).some((m) => ageOf(s, m) >= a && ageOf(s, m) <= b && m.id !== s.headId);
export const factor = (s: GameState): number => costFactor(s.year);
export const hasFlag = (s: GameState, id: string): boolean => s.flags.some((f) => f.id === id);
export const flagYear = (s: GameState, id: string): number | null => s.flags.find((f) => f.id === id)?.year ?? null;
/** 离某个 flag 过去几年（没有则 -1） */
export const since = (s: GameState, id: string): number => {
  const y = flagYear(s, id);
  return y === null ? -1 : s.year - y;
};
export const hasAdoptedChild = (s: GameState): boolean => home(s).some((m) => m.origin !== 'birth' && !m.inLaw);
export const fixedAssetsValue = (s: GameState): number => {
  const f = factor(s);
  const landVal = s.assets.land * 5 * landMult(s.year);
  const shopVal = (s.assets.shops ?? 0) * 14 * landMult(s.year);
  const houseBonus = s.assets.houseOwned ? 18 * landMult(s.year) : 0;
  return (landVal + shopVal + houseBonus) * f;
};
export const wealth = (s: GameState): number =>
  (s.assets.cash + (s.assets.bank ?? 0) + fixedAssetsValue(s) - s.assets.debt) / factor(s);
/** 地产/房产行情：改革后拆迁、房价暴涨 */
export function landMult(year: number): number {
  if (year < 1950) return 1;
  if (year < 1980) return 0.5;
  if (year < 1990) return 1.4;
  if (year < 2000) return 3;
  if (year < 2010) return 6;
  return 9;
}
export const rich = (s: GameState): number => (wealth(s) > 300 ? 1 : 0);

export function talentsFrom(s: GameState, a?: Member, b?: Member): Talents {
  const keys: TalentKey[] = ['read', 'calc', 'craft', 'social', 'body'];
  const t = {} as Talents;
  for (const k of keys) {
    const base = a && b ? (a.talents[k] + b.talents[k]) / 2 : a ? a.talents[k] : ri(s, 3, 6);
    t[k] = clamp(Math.round(base + (rnd(s) * 4 - 2)), 1, 10);
  }
  return t;
}

export function newId(s: GameState): string {
  return 'p' + s.nextId++;
}

/** 在世的人，和近三代（70 年内）去世的人，名字不再用 */
function takenGiven(s: GameState): { name: string }[] {
  const used: { name: string }[] = s.members.filter((m) => m.alive || (m.death ?? 0) >= s.year - 70);
  for (const x of s.affairs ?? []) used.push(x);
  for (const n of s.natural ?? []) if (n.name) used.push({ name: n.name });
  return used;
}
export function genName(s: GameState, sex: Sex, surname: string, year = s.year): string {
  const pool = GIVEN[sex][nameBand(year)];
  const used = takenGiven(s);
  // 名字都是一到三个字：收进集合里比，省得一个个去对
  const tails = new Set(used.flatMap((m) => [m.name.slice(-1), m.name.slice(-2), m.name.slice(-3)]));
  const free = pool.filter((g) => !tails.has(g));
  if (free.length) return surname + pick(s, free);
  // 名字都用过了：先退到同名不同姓，再不行就换别的年代的名字，保证在世的人不重名
  const fresh = (list: string[]): string[] => list.filter((g) => !s.affairs?.some((x) => x.name === surname + g) && !s.natural?.some((x) => x.name === surname + g) && !s.members.some((m) => m.alive && m.name === surname + g));
  const rest = fresh(pool);
  const any = rest.length ? rest : fresh(Object.values(GIVEN[sex]).flat());
  return surname + pick(s, any.length ? any : pool);
}
/** 钱的单位按年代：明中叶以前按“贯”，到清末按“两”，民国按“银元”，之后“元” */
/** 现在住的县 */
export const placeOf = (s: GameState): string => s.place ?? '清溪县';
/** 这一局从哪年算起 */
export const startOf = (s: GameState): number => s.startYear ?? s.oldBooks?.[0]?.from ?? s.ledger[0]?.year ?? 1840;
/** 自开局的始祖算起，当家人是第几代 */
export const totalGen = (s: GameState): number => s.gen + (s.oldBooks ?? []).reduce((n, b) => n + b.heads, 0);
export const moneyUnit = (year: number): string => (year < 1436 ? '贯' : year < 1912 ? '两' : year < 1935 ? '银元' : '元');
/** 引擎文案和界面共用的金额写法：大数折成万、亿 */
export const formatMoney = (n: number, year: number): string => {
  const v = Math.round(n);
  const a = Math.abs(v);
  const body = a >= 1e8 ? `${(a / 1e8).toFixed(1)}亿` : a >= 1e5 ? `${(a / 1e4).toFixed(1)}万` : a.toLocaleString('zh-CN');
  return `${v < 0 ? '-' : ''}${body}${moneyUnit(year)}`;
};
export const moneyText = (s: GameState, n: number): string => formatMoney(n, s.year);

export function makeMember(s: GameState, o: Partial<Member> & { sex: Sex; name: string; birth: number }): Member {
  return {
    id: newId(s),
    spouseId: null,
    parents: [],
    talents: talentsFrom(s),
    trait: pick(s, TRAITS),
    health: ri(s, 75, 95),
    edu: 0,
    job: null,
    jobYears: 0,
    alive: true,
    away: false,
    origin: 'birth' as Origin,
    bornTo: null,
    surnameFrom: 'head',
    ...o,
  };
}

export const spouseSurname = (s: GameState): string => pick(s, SPOUSE_SURNAMES.filter((x) => x !== s.familyName));
export const randomSurname = (s: GameState): string => pick(s, SURNAMES);

export const clampHealth = (n: number): number => clamp(Math.round(n), 0, 100);
export const title = (s: GameState, m: Member): string => `${m.name}（${ageOf(s, m)}岁）`;
