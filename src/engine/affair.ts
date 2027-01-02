import { relationLabel } from './relations';
import { chance, clamp } from './rng';
import { staffOpen } from './staff';
import { actor, ageOf, byId, factor, home } from './state';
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
/** 外头可以不止一处，但处处都添风险 */
export const AFFAIR_MAX = 4;
export const affairsOf = (s: GameState): Affair[] => s.affairs ?? [];
/** 不指明哪一位时，就是最早的那位 */
export const affairOf = (s: GameState, id?: string): Affair | undefined => (id ? affairsOf(s).find((x) => x.id === id) : affairsOf(s)[0]);
export const affairKids = (s: GameState, x: Affair): Natural[] => naturalsOf(s).filter((n) => n.mum === x.id);
/** 小铺一年挣的，先抵那边的开销 */
export const SHOP_EARN = 4;
export const affairCost = (s: GameState, x: Affair): number => Math.max(1, affairSpend(s, x) - (x.shop ? SHOP_EARN : 0)) * factor(s);
const affairSpend = (s: GameState, x: Affair): number => ([5, 7, 16][x.house] + 1.5 * x.servants + 1.5 * affairKids(s, x).filter((n) => s.year - n.birth < 18).length) * (x.temper === '会过日子' ? 0.75 : x.temper === '爱排场' ? 1.3 : 1);
/** 每多一处，处处都多这么些走漏的几率 */
export const LEAK_MORE = 0.07;
/** 瞒得住瞒不住：自家宅院更隐蔽；家仆和孩子多了，嘴也多；多养一处，来回跑得更惹眼 */
export const leakChance = (s: GameState, x: Affair): number => clamp(([0.22, 0.12, 0.08][x.house] + 0.03 * x.servants + 0.04 * affairKids(s, x).length + (x.shop ? 0.03 : 0)) * (x.temper === '温顺' ? 0.7 : x.temper === '泼辣' ? 1.3 : 1) + LEAK_MORE * (affairsOf(s).length - 1), 0, 0.75);
/** 今年至少有一处走漏的几率 */
export const leakAny = (s: GameState): number => 1 - affairsOf(s).filter((x) => !x.known).reduce((p, x) => p * (1 - leakChance(s, x)), 1);
/** 那边今年盼着的一件事：按年份定，不花随机数 */
export type AskKind = 'visit' | 'gift' | 'outing' | 'teach' | 'house' | 'shop';
export const ASK_TEXT: Record<AskKind, string> = {
  visit: '盼你过去住一阵', gift: '提了两回，街上新到的料子好看', outing: '想出门走走，看看城外的山水', teach: '愁孩子没人教，盼你教一教', house: '说这屋子雨天漏水，想换个好些的住处', shop: '说闲着发慌，想开间小铺',
};
export const taughtKid = (s: GameState, x: Affair): Natural | undefined => affairKids(s, x).filter((n) => s.year - n.birth >= 5 && s.year - n.birth < 18).sort((a, b) => a.edu - b.edu)[0];
export function askOf(s: GameState, x: Affair): AskKind | null {
  if (x.met === s.year) return null;
  const all: AskKind[] = ['visit', 'gift', 'outing'];
  if (taughtKid(s, x)) all.push('teach');
  if (affairOpen(s.year)) { if (x.house < 2) all.push('house'); if (!x.shop) all.push('shop'); }
  return all[(s.year * 7 + (Number(x.id.slice(1)) || 0)) % all.length];
}
export const noteAffair = (s: GameState, x: Affair, text: string): void => { x.log = [...(x.log ?? []), [s.year, text] as [number, string]].slice(-12); };
export const affairWord = (year: number): string => (year >= 1950 ? '婚外的人' : '外室');

/** 来认亲的：孩子大了，外头又没了依靠 */
export const claimant = (s: GameState): Natural | undefined => naturalsOf(s).filter((n) => !affairOf(s, n.mum) && s.year - n.birth >= 12 && s.year - n.birth <= 45 && byId(s, n.dad)).sort((a, b) => a.birth - b.birth)[0];

/** 外头那一家一年里的添丁、夭折和读书；返回要说的话 */
export function settleNaturals(s: GameState): string[] {
  const out: string[] = [];
  s.natural = naturalsOf(s).filter((n) => {
    if (!byId(s, n.dad)) return false;
    const age = s.year - n.birth;
    if (age > 45) return false;
    const a = affairOf(s, n.mum);
    const cared = !!a && a.servants > 0;
    if (age >= 6 && age <= 17 && chance(s, (cared && a.house > 0 ? 0.6 : 0.2) + (a?.temper === '知书达理' ? 0.35 : 0))) n.edu += 1;
    const risk = (age < 3 ? 0.1 : age < 15 ? 0.015 : 0.01) * (s.year < 1900 ? 1 : 0.3) * (cared ? 0.5 : 1);
    if (!chance(s, risk)) return true;
    if (a) out.push('外头的孩子没留住一个。');
    return false;
  });
  const man = actor(s);
  if (man.sex !== 'm' || ageOf(s, man) > 65) return out;
  for (const a of affairsOf(s)) {
    const age = s.year - a.birth;
    if (age < 18 || age > 42 || affairKids(s, a).length >= (s.year >= 1980 ? 2 : 4) || !chance(s, 0.08 + (a.bond ?? 55) * 0.0022)) continue;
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
export const TIE_NAME: Record<Tie['kind'], string> = { widow: '叔嫂私情', foster: '养兄妹私情', inlaw: '公媳私情', blood: '血亲私情', sister: '叔伯与弟兄媳妇的私情', step: '与庶母的私情', cousin: '表亲私情', clan: '堂亲私情', aunt: '与婶母、舅母辈的私情', nwife: '与侄甥媳妇的私情', far: '族亲私情' };
/** 传开时掉的名声、门第。血亲另算：名誉扫地 */
export const TIE_COST: Record<Tie['kind'], [number, number]> = { widow: [7, 5], foster: [7, 5], inlaw: [12, 10], blood: [0, 0], sister: [9, 7], step: [14, 12], cousin: [4, 2], clan: [10, 8], aunt: [12, 10], nwife: [12, 10], far: [8, 6] };
/** 不能成亲的缘故；能成亲的返回 null */
export function tieBar(t: Tie, year: number): string | null {
  if (t.kind === 'inlaw' || t.kind === 'step' || t.kind === 'aunt' || t.kind === 'nwife') return '名分在，不能成亲';
  if (t.kind === 'blood') return '血亲不能成亲';
  if (t.kind === 'clan') return '同族不能成亲';
  if (t.kind === 'far') return '族里不答应';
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
/** 一年里传开的几率；当家人牵扯得越多（别处的私情、外头安置的人），处处都更容易漏 */
export const tieLeak = (t: Tie, s?: GameState): number => {
  const me = s && actor(s).id;
  const more = s && (t.a === me || t.b === me) ? tiesOf(s).filter((x) => x !== t && (x.a === me || x.b === me)).length + affairsOf(s).length : 0;
  return Math.min(0.75, (t.house ? 0.08 : 0.2) + LEAK_MORE * more);
};
/**
 * 当家人和这位异性算哪一种牵扯；null 是不行。
 * 一律双方成年。直系血亲（父母祖辈、儿女孙辈）、有血缘的侄甥辈、自己家养大的晚辈、带大自己的长辈都不算。
 */
export function tieKind(s: GameState, m: Member): Tie['kind'] | null {
  const a = actor(s);
  if (!m.alive || m.rewed || m.id === a.id || m.id === s.regentId || m.sex === a.sex || m.spouseId === a.id || a.spouseId === m.id || tieOf(s, m.id) || hiddenKin(a, m)) return null;
  if (ageOf(s, a) < 18 || ageOf(s, m) < 18 || ageOf(s, a) > 65 || ageOf(s, m) > 60) return null;
  const shares = (x: Member, y: Member): boolean => x.parents.some((p) => y.parents.includes(p));
  const mate = byId(s, m.spouseId);
  if (m.parents.includes(a.id) || a.parents.includes(m.id) || (!!a.spouseId && m.parents.includes(a.spouseId))) return null;
  if (!m.inLaw) {
    if (a.inLaw) return null;
    // 当家人接手时还没成年、又小五岁以上的弟妹，是当家人拉扯大的
    if (shares(a, m) && a.id === s.headId && s.headStartYear - m.birth < 18 && m.birth - a.birth > 5) return null;
    if (shares(a, m)) return a.origin === 'birth' && m.origin === 'birth' ? 'blood' : 'foster';
    const r = relationLabel(s, m);
    return /^堂[哥姐弟妹]$/.test(r) ? 'clan' : /^表[哥姐弟妹]$/.test(r) ? 'cousin' : null;
  }
  if (!mate || ageOf(s, m) < 20) return null;
  // 嫁进（入赘）来时当家人还小的父辈配偶，算是带大他的
  if (a.parents.includes(mate.id)) return m.concubine && Math.abs(m.birth - a.birth) <= 10 ? 'step' : null;
  if (mate.parents.includes(a.id) || (!!a.spouseId && mate.parents.includes(a.spouseId))) return 'inlaw';
  if (shares(a, mate)) return mate.alive ? 'sister' : 'widow';
  const up = a.parents.flatMap((p) => byId(s, p)?.parents ?? []);
  if (mate.parents.some((p) => up.includes(p))) return Math.abs(m.birth - a.birth) <= 20 ? 'aunt' : null;
  if (mate.parents.some((p) => { const q = byId(s, p); return !!q && shares(a, q); })) return 'nwife';
  return 'far';
}
export const tieHouseCost = (s: GameState): number => housePriceOf(s, 1);
export const tieUpkeep = (s: GameState): number => 4 * factor(s);
/** 当家人自己和这位家人能不能扯上私情：弟兄的媳妇、父亲的妾（父亲在不在世都算）、平辈的表亲堂亲。晚辈一律不算 */
export function selfTie(s: GameState, m: Member, kind: 'sister' | 'step' | 'cousin' | 'clan'): boolean {
  const a = actor(s);
  if (!m.alive || m.rewed || m.id === a.id || m.id === s.regentId || m.sex === a.sex || tieOf(s, m.id) || tieOf(s, a.id) || hiddenKin(a, m)) return false;
  if (Math.min(ageOf(s, m), ageOf(s, a)) < 18 || ageOf(s, m) > 50 || ageOf(s, a) > 60) return false;
  const mate = byId(s, m.spouseId);
  if (kind === 'sister') return a.sex === 'm' && !!m.inLaw && !m.concubine && !m.away && !!mate && mate.id !== a.id && mate.parents.some((p) => a.parents.includes(p));
  // 庶母只算年纪相近的，不算把他带大的
  if (kind === 'step') return Math.abs(m.birth - a.birth) <= 10 && a.sex === 'm' && !!m.inLaw && !!m.concubine && !m.away && !!mate && a.parents.includes(mate.id) && !a.parents.includes(m.id);
  if (m.inLaw || a.inLaw || mate?.alive) return false;
  const r = relationLabel(s, m);
  return /^[哥姐弟妹]$/.test(r.slice(1)) && r.startsWith(kind === 'clan' ? '堂' : '表');
}
/** 当家人的妾，和家里哪个年纪相当、还没成家的成年儿子走得近：她没有孩子，也不是带大他的人 */
export function sonFor(s: GameState, c: Member): Member | undefined {
  if (!c.alive || !c.concubine || c.rewed || c.away || c.spouseId !== actor(s).id || ageOf(s, c) < 18 || ageOf(s, c) > 45 || tieOf(s, c.id) || s.members.some((k) => k.parents.includes(c.id))) return undefined;
  return home(s).find((m) => m.sex === 'm' && !m.inLaw && m.parents.includes(c.spouseId!) && ageOf(s, m) >= 18 && Math.abs(m.birth - c.birth) <= 10 && !byId(s, m.spouseId)?.alive && !tieOf(s, m.id) && m.id !== s.headId && m.id !== s.regentId);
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
/** 因亲事进了族里的：伯叔舅家的（aunt）、侄子外甥家的（nwife），守寡的也算。都没有血缘，都要成年 */
export function wivesOf(s: GameState, kind: 'aunt' | 'nwife'): Member[] {
  const a = actor(s);
  if (a.sex !== 'm' || a.inLaw || !a.parents.length || ageOf(s, a) < 18 || ageOf(s, a) > 60 || tieOf(s, a.id)) return [];
  const up = new Set(a.parents.flatMap((p) => byId(s, p)?.parents ?? []));
  const sibs = kind === 'nwife' ? new Set(s.members.filter((m) => m.id !== a.id && m.parents.some((p) => a.parents.includes(p))).map((m) => m.id)) : up;
  if (!sibs.size) return [];
  return s.members.filter((m) => {
    if (!m.alive || hiddenKin(a, m) || !m.inLaw || m.sex !== 'f' || m.rewed || m.concubine || !m.spouseId || a.parents.includes(m.id) || m.id === s.regentId) return false;
    const age = ageOf(s, m);
    if (age < 20 || age > 50 || Math.abs(m.birth - a.birth) > (kind === 'aunt' ? 15 : 25) || tieOf(s, m.id)) return false;
    const mate = byId(s, m.spouseId);
    return !!mate && !a.parents.includes(mate.id) && mate.id !== a.id && mate.parents.some((p) => sibs.has(p));
  });
}
/** 私生孩子的生母不写在父母那一栏里：生母和孩子、同一个生母的孩子，都是至亲，不许有牵扯 */
export const hiddenKin = (x: Member, y: Member): boolean => x.natural === y.id || y.natural === x.id || [x.natural, ...x.parents].some((p) => !!p && (p === y.natural || y.parents.includes(p)) && (x.natural === p || y.natural === p));
/** 搬去别处住的那一位：不能是当家人、代管人 */
export const tieMover = (s: GameState, t: Tie): Member | undefined => [t.a, t.b].filter((id) => id !== s.headId && id !== s.regentId).map((id) => byId(s, id)).find((m) => !!m?.alive && !byId(s, m.spouseId)?.alive);
export const tieBreak = (s: GameState): number => clamp(0.35 + actor(s).talents.social * 0.04, 0.35, 0.75);
export function pruneTies(s: GameState): Tie[] {
  s.ties = tiesOf(s).filter((t) => holds(s, t));
  return s.ties;
}
/** 私下来往的两个人有了孩子：先记在没上家谱的名单里，哪一种私情都一样，算私生子女 */
export function tieChild(s: GameState, t: Tie): Natural | undefined {
  const [x, y] = [byId(s, t.a)!, byId(s, t.b)!];
  const [dad, mum] = x.sex === 'm' ? [x, y] : [y, x];
  if (ageOf(s, dad) < 18 || ageOf(s, mum) < 18 || ageOf(s, mum) > 42 || naturalsOf(s).filter((n) => n.mum === mum.id).length >= 2 || !chance(s, 0.1)) return undefined;
  const n: Natural = { id: `n${s.nextId++}`, mum: mum.id, dad: dad.id, sex: chance(s, 0.5) ? 'm' : 'f', birth: s.year, edu: 0 };
  s.natural = [...naturalsOf(s), n];
  return n;
}
