import { chance, clamp } from './rng';
import { staffOpen } from './staff';
import { actor, ageOf, byId, factor } from './state';
import type { Affair, GameState, Member, Natural, Tie } from './types';

/** 当家人在外头养的人：另置宅院、雇家仆，也可能有了孩子。只写家事和后果 */
export const AFFAIR_AGE = 25;
export const AFFAIR_START = 12;
export const AFFAIR_SERVANTS = 4;
export const affairHouse = (lv: number, year: number): string => (year >= 1950 ? ['租来的房子', '一套小公寓', '一套别墅'] : ['城外的租屋', '一处小院', '一座别院'])[lv];
/** 1950–1979 年不许私下买房雇人 */
export const affairOpen = (year: number): boolean => staffOpen('maid', year);
export const housePriceOf = (s: GameState, lv: number): number => [0, 40, 150][lv] * factor(s);
export const naturalsOf = (s: GameState): Natural[] => s.natural ?? [];
export const affairKids = (s: GameState): Natural[] => naturalsOf(s).filter((n) => n.mum === s.affair?.id);
export const affairCost = (s: GameState): number => (s.affair ? ([5, 7, 16][s.affair.house] + 1.5 * s.affair.servants + 1.5 * affairKids(s).filter((n) => s.year - n.birth < 18).length) * factor(s) : 0);
/** 瞒得住瞒不住：自家宅院更隐蔽，家仆和孩子多了，嘴也多 */
export const leakChance = (s: GameState): number => (s.affair ? clamp([0.22, 0.12, 0.08][s.affair.house] + 0.03 * s.affair.servants + 0.04 * affairKids(s).length, 0, 0.6) : 0);
export const affairWord = (year: number): string => (year >= 1950 ? '婚外的人' : '外室');

/** 来认亲的：孩子大了，外头又没了依靠 */
export const claimant = (s: GameState): Natural | undefined => (s.affair ? undefined : naturalsOf(s).filter((n) => s.year - n.birth >= 12 && s.year - n.birth <= 45 && byId(s, n.dad)).sort((a, b) => a.birth - b.birth)[0]);

/** 外头那一家一年里的添丁、夭折和读书；返回要说的话 */
export function settleNaturals(s: GameState): string[] {
  const out: string[] = [];
  const a = s.affair;
  const cared = (n: Natural): boolean => !!a && n.mum === a.id && a.servants > 0;
  s.natural = naturalsOf(s).filter((n) => {
    if (!byId(s, n.dad)) return false;
    const age = s.year - n.birth;
    if (age > 45) return false;
    if (age >= 6 && age <= 17 && chance(s, cared(n) && a!.house > 0 ? 0.6 : 0.2)) n.edu += 1;
    const risk = (age < 3 ? 0.1 : age < 15 ? 0.015 : 0.01) * (s.year < 1900 ? 1 : 0.3) * (cared(n) ? 0.5 : 1);
    if (!chance(s, risk)) return true;
    if (a && n.mum === a.id) out.push('外头的孩子没留住一个。');
    return false;
  });
  const man = actor(s);
  if (a && man.sex === 'm' && ageOf(s, man) <= 65 && s.year - a.birth >= 18 && s.year - a.birth <= 42 && affairKids(s).length < (s.year >= 1980 ? 2 : 4) && chance(s, 0.2)) {
    const n: Natural = { id: `n${s.nextId++}`, mum: a.id, dad: man.id, sex: chance(s, 0.5) ? 'm' : 'f', birth: s.year, edu: 0 };
    s.natural.push(n);
    out.push(`${a.name}在外头生了个${n.sex === 'm' ? '儿子' : '女儿'}，还没有上家谱。`);
  }
  return out;
}
export const newAffair = (s: GameState, name: string, birth: number): Affair => ({ id: `x${s.nextId++}`, of: actor(s).id, name, sex: actor(s).sex === 'm' ? 'f' : 'm', birth, since: s.year, house: 0, servants: 0 });

// ——— 家里人之间的牵扯 ———
/** 守寡的嫂子（分出去住的也算）和没有妻子的小叔子 */
export function widowFor(s: GameState, m: Member): Member | undefined {
  if (!m.alive || m.away || m.inLaw || tieOf(s, m.id) || m.sex !== 'm' || byId(s, m.spouseId)?.alive || ageOf(s, m) < 18 || ageOf(s, m) > 50) return undefined;
  return s.members.find((w) => {
    const d = w.alive && w.inLaw ? byId(s, w.spouseId) : undefined;
    return w.inLaw && !tieOf(s, w.id) && w.sex === 'f' && !w.concubine && !w.rewed && !!d && !d.alive && w.id !== s.headId && w.id !== s.regentId && ageOf(s, w) >= 18 && ageOf(s, w) <= 45
      && d.birth <= m.birth && d.id !== m.id && d.parents.some((p) => m.parents.includes(p)) && !m.parents.includes(w.id);
  });
}
/** 没有血缘、一道长大的养兄妹，都已成年、都没成家 */
export function fosterFor(s: GameState, m: Member): Member | undefined {
  const free = (x: Member): boolean => x.alive && !x.away && !x.inLaw && !tieOf(s, x.id) && !x.spouseId && ageOf(s, x) >= 18 && ageOf(s, x) <= 40 && x.id !== s.headId && x.id !== s.regentId;
  if (!free(m) || (m.origin !== 'adopt_foster' && m.origin !== 'adopt_legal')) return undefined;
  return s.members.find((x) => x.id !== m.id && x.sex !== m.sex && free(x) && x.origin === 'birth' && x.parents.some((p) => m.parents.includes(p)));
}

// ——— 不成亲、只私下来往 ———
export const TIE_NAME: Record<Tie['kind'], string> = { widow: '叔嫂私情', foster: '养兄妹私情', inlaw: '公媳私情', blood: '血亲私情' };
export const tiesOf = (s: GameState): Tie[] => s.ties ?? [];
export const tieOf = (s: GameState, id: string): Tie | undefined => tiesOf(s).find((t) => t.a === id || t.b === id);
export const tieMate = (s: GameState, id: string): Member | undefined => { const t = tieOf(s, id); return t && byId(s, t.a === id ? t.b : t.a); };
/** 还作数：两人都在世、都还是这家的人 */
const holds = (s: GameState, t: Tie): boolean => [t.a, t.b].every((id) => { const m = byId(s, id); return !!m?.alive && !m.rewed; });
/** 同父或同母的亲手足，一男一女，都已成年；不能成亲 */
export function bloodFor(s: GameState, m: Member): Member | undefined {
  const fit = (x: Member): boolean => x.alive && !x.inLaw && !x.rewed && x.origin === 'birth' && !tieOf(s, x.id) && x.id !== s.regentId && ageOf(s, x) >= 18 && ageOf(s, x) <= 50;
  if (!fit(m)) return undefined;
  const all = s.members.filter((x) => x.id !== m.id && x.sex !== m.sex && fit(x) && x.parents.some((p) => m.parents.includes(p)));
  return all.find((x) => x.id === s.headId) ?? all.find((x) => !x.away);
}
/** 同住一个院子，比外头更难瞒；另置了宅院就好些 */
export const tieLeak = (t: Tie): number => (t.house ? 0.08 : 0.2);
export const tieHouseCost = (s: GameState): number => housePriceOf(s, 1);
export const tieUpkeep = (s: GameState): number => 4 * factor(s);
/** 搬去别处住的那一位：不能是当家人、代管人 */
export const tieMover = (s: GameState, t: Tie): Member | undefined => [t.a, t.b].filter((id) => id !== s.headId && id !== s.regentId).map((id) => byId(s, id)).find((m) => !!m?.alive && !byId(s, m.spouseId)?.alive);
export const tieBreak = (s: GameState): number => clamp(0.35 + actor(s).talents.social * 0.04, 0.35, 0.75);
export function pruneTies(s: GameState): Tie[] {
  s.ties = tiesOf(s).filter((t) => holds(s, t));
  return s.ties;
}
/** 私下来往的两个人有了孩子：先记在没上家谱的名单里。公媳不写孩子 */
export function tieChild(s: GameState, t: Tie): Natural | undefined {
  const [x, y] = [byId(s, t.a)!, byId(s, t.b)!];
  const [dad, mum] = x.sex === 'm' ? [x, y] : [y, x];
  if (t.kind === 'inlaw' || t.kind === 'blood' || ageOf(s, mum) < 18 || ageOf(s, mum) > 42 || naturalsOf(s).filter((n) => n.mum === mum.id).length >= 2 || !chance(s, 0.1)) return undefined;
  const n: Natural = { id: `n${s.nextId++}`, mum: mum.id, dad: dad.id, sex: chance(s, 0.5) ? 'm' : 'f', birth: s.year, edu: 0 };
  s.natural = [...naturalsOf(s), n];
  return n;
}
