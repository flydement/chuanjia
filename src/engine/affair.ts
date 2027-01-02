import { relationLabel } from './relations';
import { chance, clamp } from './rng';
import { staffOpen } from './staff';
import { actor, ageOf, byId, factor } from './state';
import type { Affair, AffairPick, GameState, Member, Natural, Tie } from './types';

/** 当家人在外头养的人：另置宅院、雇家仆，也可能有了孩子。只写家事和后果 */
export const AFFAIR_AGE = 25;
export const AFFAIR_START = 12;
export const AFFAIR_SERVANTS = 4;
/** 外头的人都年轻，和当家人的岁数无关；一律成年 */
export const PICK_AGE: [number, number] = [18, 26];
/** 各人的性子，各有各的好处和难处 */
export const TEMPERS: Record<string, string> = {
  温顺: '不声张，走漏风声的几率低三成',
  泼辣: '情分淡得慢，可走漏风声的几率高三成',
  会过日子: '每年的开销省两成半',
  爱排场: '每年的开销多三成，情分淡得慢',
  知书达理: '孩子在外头也有人教，学问长得快',
};
export const looksWord = (n: number): string => (n >= 10 ? '容貌出众，见过的人都忘不掉' : n >= 9 ? '很漂亮' : n >= 8 ? '漂亮' : '清秀');
export const pickPrice = (s: GameState, looks: number): number => (AFFAIR_START + Math.max(0, looks - 7) * 3) * factor(s);
export const affairHouse = (lv: number, year: number): string => (year >= 1950 ? ['租来的房子', '一套小公寓', '一套别墅'] : ['城外的租屋', '一处小院', '一座别院'])[lv];
/** 1950–1979 年不许私下买房雇人 */
export const affairOpen = (year: number): boolean => staffOpen('maid', year);
export const housePriceOf = (s: GameState, lv: number): number => [0, 40, 150][lv] * factor(s);
export const naturalsOf = (s: GameState): Natural[] => s.natural ?? [];
export const affairKids = (s: GameState): Natural[] => naturalsOf(s).filter((n) => n.mum === s.affair?.id);
export const affairCost = (s: GameState): number => (s.affair ? ([5, 7, 16][s.affair.house] + 1.5 * s.affair.servants + 1.5 * affairKids(s).filter((n) => s.year - n.birth < 18).length) * (s.affair.temper === '会过日子' ? 0.75 : s.affair.temper === '爱排场' ? 1.3 : 1) * factor(s) : 0);
/** 瞒得住瞒不住：自家宅院更隐蔽，家仆和孩子多了，嘴也多 */
export const leakChance = (s: GameState): number => (s.affair ? clamp(([0.22, 0.12, 0.08][s.affair.house] + 0.03 * s.affair.servants + 0.04 * affairKids(s).length) * (s.affair.temper === '温顺' ? 0.7 : s.affair.temper === '泼辣' ? 1.3 : 1), 0, 0.6) : 0);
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
    if (age >= 6 && age <= 17 && chance(s, (cared(n) && a!.house > 0 ? 0.6 : 0.2) + (a && n.mum === a.id && a.temper === '知书达理' ? 0.35 : 0))) n.edu += 1;
    const risk = (age < 3 ? 0.1 : age < 15 ? 0.015 : 0.01) * (s.year < 1900 ? 1 : 0.3) * (cared(n) ? 0.5 : 1);
    if (!chance(s, risk)) return true;
    if (a && n.mum === a.id) out.push('外头的孩子没留住一个。');
    return false;
  });
  const man = actor(s);
  if (a && man.sex === 'm' && ageOf(s, man) <= 65 && s.year - a.birth >= 18 && s.year - a.birth <= 42 && affairKids(s).length < (s.year >= 1980 ? 2 : 4) && chance(s, 0.08 + (a.bond ?? 55) * 0.0022)) {
    const n: Natural = { id: `n${s.nextId++}`, mum: a.id, dad: man.id, sex: chance(s, 0.5) ? 'm' : 'f', birth: s.year, edu: 0 };
    s.natural.push(n);
    out.push(`${a.name}在外头生了个${n.sex === 'm' ? '儿子' : '女儿'}，还没有上家谱。`);
  }
  return out;
}
export const newAffair = (s: GameState, p: AffairPick): Affair => ({ ...p, of: actor(s).id, since: s.year, house: 0, servants: 0, bond: 60 });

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
export const TIE_NAME: Record<Tie['kind'], string> = { widow: '叔嫂私情', foster: '养兄妹私情', inlaw: '公媳私情', blood: '血亲私情', sister: '叔伯与弟兄媳妇的私情', step: '与庶母的私情', cousin: '表亲私情', clan: '堂亲私情' };
/** 传开时掉的名声、门第。血亲另算：名誉扫地 */
export const TIE_COST: Record<Tie['kind'], [number, number]> = { widow: [7, 5], foster: [7, 5], inlaw: [12, 10], blood: [0, 0], sister: [9, 7], step: [14, 12], cousin: [4, 2], clan: [10, 8] };
/** 不能成亲的缘故；能成亲的返回 null */
export function tieBar(t: Tie, year: number): string | null {
  if (t.kind === 'inlaw' || t.kind === 'step') return '名分在，不能成亲';
  if (t.kind === 'blood') return '血亲不能成亲';
  if (t.kind === 'clan') return '同族不能成亲';
  if (t.kind === 'cousin' && year >= 1981) return '近亲不许成亲';
  return null;
}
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
/** 当家人自己和这位家人能不能扯上私情：弟兄的媳妇、父亲过世后的庶母、平辈的表亲堂亲。晚辈一律不算 */
export function selfTie(s: GameState, m: Member, kind: 'sister' | 'step' | 'cousin' | 'clan'): boolean {
  const a = actor(s);
  if (!m.alive || m.rewed || m.id === a.id || m.id === s.regentId || m.sex === a.sex || tieOf(s, m.id) || tieOf(s, a.id)) return false;
  if (Math.min(ageOf(s, m), ageOf(s, a)) < 18 || ageOf(s, m) > 50 || ageOf(s, a) > 60) return false;
  const mate = byId(s, m.spouseId);
  if (kind === 'sister') return a.sex === 'm' && !!m.inLaw && !m.concubine && !m.away && !!mate && mate.id !== a.id && mate.parents.some((p) => a.parents.includes(p));
  // 庶母只算年纪相近的，不算把他带大的
  if (kind === 'step') return Math.abs(m.birth - a.birth) <= 10 && a.sex === 'm' && !!m.inLaw && !!m.concubine && !m.away && !!mate && !mate.alive && a.parents.includes(mate.id) && !a.parents.includes(m.id);
  if (m.inLaw || a.inLaw || mate?.alive) return false;
  const r = relationLabel(s, m);
  return /^[哥姐弟妹]$/.test(r.slice(1)) && r.startsWith(kind === 'clan' ? '堂' : '表');
}
/** 当家人平辈的表亲、堂亲：直接从叔伯姑舅往下找，不用把全族的称呼都算一遍 */
export function cousinsOf(s: GameState, kind: 'cousin' | 'clan'): Member[] {
  const a = actor(s);
  if (!a.parents.length || a.inLaw) return [];
  const gp = new Set(a.parents.flatMap((p) => byId(s, p)?.parents ?? []));
  if (!gp.size) return [];
  const uncles = new Set(s.members.filter((m) => !a.parents.includes(m.id) && m.parents.some((p) => gp.has(p))).map((m) => m.id));
  return uncles.size ? s.members.filter((m) => m.alive && m.parents.some((p) => uncles.has(p)) && selfTie(s, m, kind)) : [];
}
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
  if ((t.kind !== 'widow' && t.kind !== 'foster') || ageOf(s, mum) < 18 || ageOf(s, mum) > 42 || naturalsOf(s).filter((n) => n.mum === mum.id).length >= 2 || !chance(s, 0.1)) return undefined;
  const n: Natural = { id: `n${s.nextId++}`, mum: mum.id, dad: dad.id, sex: chance(s, 0.5) ? 'm' : 'f', birth: s.year, edu: 0 };
  s.natural = [...naturalsOf(s), n];
  return n;
}
