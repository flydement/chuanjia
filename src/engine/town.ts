import { chance, clamp, pick, ri, rnd } from './rng';
import { ageOf, factor, home, placeOf, randomSurname, wealth } from './state';
import { mort } from './street';
import type { GameState, Member, NbFolk, Sex, Town } from './types';
import { GIVEN, nameBand } from './world';

/** 老家：迁走时留在当地的族人，各过各的日子；用自己的随机数，不搅动自家的命数 */
export const PLACES = ['桐川县', '云栖县', '临浦县', '枫溪县', '南浦县', '石桥县', '白鹭县', '梅岭县', '青浦县', '长汀口', '竹山县', '清溪县'];
export type Trait = 'land' | 'shop' | 'book' | 'hill';
const TRAIT: Record<string, Trait> = { 桐川县: 'land', 云栖县: 'hill', 临浦县: 'shop', 枫溪县: 'book', 南浦县: 'shop', 石桥县: 'land', 白鹭县: 'land', 梅岭县: 'hill', 青浦县: 'book', 长汀口: 'shop', 竹山县: 'hill' };
export const TRAIT_TEXT: Record<Trait, [string, string]> = {
  land: ['鱼米之乡', '田租多一成半'], shop: ['水陆码头', '铺租多一成半'], book: ['文风兴盛', '孩子学问长得快，考试把握多 5%'], hill: ['山深路远', '兵祸天灾死人少三成'],
};
export const traitOf = (place: string): Trait | undefined => TRAIT[place];
export const traitHere = (s: GameState, t: Trait): boolean => TRAIT[placeOf(s)] === t;

export const TOWN_MAX = 4;
const FOLK_CAP = 30;
export const townsOf = (s: GameState): Town[] => s.towns ?? [];
export const townAt = (s: GameState, place: string): Town | undefined => townsOf(s).find((t) => t.place === place);
export const townAge = (s: GameState, p: NbFolk): number => s.year - p.birth;
/** 眼下谁在老家主事：最年长的成年本姓人 */
export function elderOf(s: GameState, t: Town): NbFolk | undefined {
  const own = (p: NbFolk): number => (p.name.startsWith(s.familyName) ? 0 : 1);
  return t.folk.filter((p) => townAge(s, p) >= 18).sort((a, b) => own(a) - own(b) || a.birth - b.birth)[0];
}
/** 老家各户：一对夫妻带没成年的孩子 */
export function townHouses(s: GameState, t: Town): { a: NbFolk; b?: NbFolk; kids: NbFolk[] }[] {
  const used = new Set<string>();
  const out: { a: NbFolk; b?: NbFolk; kids: NbFolk[] }[] = [];
  const own = (p: NbFolk): number => (p.name.startsWith(s.familyName) ? 0 : 1);
  for (const a of [...t.folk].sort((x, y) => Number(townAge(s, x) < 18) - Number(townAge(s, y) < 18) || own(x) - own(y) || x.birth - y.birth)) {
    if (used.has(a.id)) continue;
    used.add(a.id);
    const b = t.folk.find((x) => x.id === a.mate && !used.has(x.id));
    if (b) used.add(b.id);
    const kids = townAge(s, a) < 18 ? [] : t.folk.filter((k) => townAge(s, k) < 18 && !used.has(k.id) && k.parents.some((x) => x === a.id || x === b?.id));
    kids.forEach((k) => used.add(k.id));
    out.push({ a, b, kids });
  }
  return out;
}

const own = <T>(s: GameState, fn: () => T): T => {
  const keep = s.rng;
  s.rng = s.townRng ?? ((s.seed * 6131 + s.year) | 0);
  const out = fn();
  s.townRng = s.rng;
  s.rng = keep;
  return out;
};
function born(s: GameState, t: Town, sur: string, sex: Sex, birth: number, parents: string[]): NbFolk {
  const pool = GIVEN[sex][nameBand(birth)];
  const taken = (x: string): boolean => townsOf(s).some((w) => w.folk.some((p) => p.name === x)) || s.members.some((m) => m.alive && m.name === x);
  let name = sur + pick(s, pool);
  for (let i = 0; i < 30 && taken(name); i++) name = sur + pick(s, i < 15 ? pool : GIVEN[sex][i % 5]);
  t.n = (t.n ?? 0) + 1;
  return { id: `w${t.left}_${t.n}`, name, sex, birth, parents };
}
const tell = (s: GameState, t: Town, text: string): void => { t.news = [...t.news, [s.year, text] as [number, string]].slice(-12); };

/** 封谱离开：没跟着走的族人留下来。同一个地方第二次离开，就并进原来那一处 */
export function leaveTown(s: GameState, place: string, stay: { m: Member; was: string }[], rep: number, bond: number): Town {
  const had = townAt(s, place);
  const t: Town = had ?? { place, left: s.year, bond, rep, folk: [], news: [] };
  t.left = s.year; t.rep = rep;
  t.bond = had ? Math.max(had.bond, bond) : bond;
  t.folk = [...t.folk, ...stay.map(({ m, was }): NbFolk => ({ id: m.id, name: m.name, sex: m.sex, birth: m.birth, parents: [...m.parents], mate: m.spouseId ?? undefined, was: was || undefined }))];
  const ids = new Set(t.folk.map((p) => p.id));
  for (const p of t.folk) if (p.mate && !ids.has(p.mate)) p.mate = undefined;
  s.towns = [...townsOf(s).filter((x) => x !== t), t].slice(-TOWN_MAX);
  return t;
}

/** 老家过完这一年；返回要告诉玩家的话 */
export function settleTowns(s: GameState): string[] {
  const out: string[] = [];
  if (!s.towns?.length) return out;
  own(s, () => {
    for (const t of s.towns!) {
      t.bond = clamp(t.bond - (t.place === placeOf(s) ? 0.5 : 1.5), 0, 100);
      if (!t.folk.length) continue;
      const lead = elderOf(s, t)?.id;
      for (const p of [...t.folk]) {
        if (!chance(s, mort(s, townAge(s, p)))) continue;
        t.folk = t.folk.filter((x) => x !== p);
        for (const x of t.folk) if (x.mate === p.id) x.mate = undefined;
        if (p.was || p.id === lead) tell(s, t, `${p.name}${p.was ? `（当年的${p.was}）` : ''}过世了，${townAge(s, p)}岁。`);
      }
      for (const p of [...t.folk]) {
        if (p.mate || townAge(s, p) < 18 || townAge(s, p) > 38 || !chance(s, 0.16)) continue;
        if (p.sex === 'f') { t.folk = t.folk.filter((x) => x !== p); tell(s, t, `${p.name}出了嫁。`); continue; }
        let sur = randomSurname(s);
        for (let i = 0; i < 8 && sur === s.familyName; i++) sur = randomSurname(s);
        const w = born(s, t, sur, 'f', s.year - clamp(townAge(s, p) - ri(s, 0, 4), 18, 38), []);
        w.mate = p.id; p.mate = w.id;
        t.folk.push(w);
        tell(s, t, `${p.name}成了亲，娶了${w.name}。`);
      }
      const big = t.folk.length;
      for (const w of [...t.folk]) {
        const m = w.sex === 'f' && w.mate ? t.folk.find((x) => x.id === w.mate) : undefined;
        if (!m || townAge(s, w) > 42 || t.folk.length >= FOLK_CAP) continue;
        const k = t.folk.filter((x) => x.parents.includes(w.id)).length;
        const p = s.year >= 1980 ? [0.28, 0.1][k] ?? 0 : Math.max(0, 0.26 - 0.05 * k) * (big > 20 ? 0.6 : 1);
        if (!chance(s, p)) continue;
        const sur = [m, w].some((x) => x.name.startsWith(s.familyName)) ? s.familyName : m.name[0];
        const kid = born(s, t, sur, chance(s, 0.5) ? 'm' : 'f', s.year, [w.id, m.id]);
        t.folk.push(kid);
        tell(s, t, `${m.name}家添了个${kid.sex === 'm' ? '儿子' : '女儿'}，叫${kid.name}。`);
      }
      if (!t.folk.length) {
        tell(s, t, '最后一户也没有人了，只剩祖坟和几间空屋。');
        out.push(`${t.place}的老家再没有人了，只剩祖坟和几间空屋。`);
      } else if (t.bond >= 60 && rnd(s) < 0.08) {
        const e = elderOf(s, t);
        if (e) { s.favors.push({ who: `${t.place}的${e.name}`, kind: '人欠我们', value: 1, year: s.year }); out.push(`${t.place}的${e.name}托人捎来一车土产，说老家都惦记着你们。`); }
      }
    }
  });
  return out;
}

// ——— 迁居 ———
export const MOVE_AP = 3;
export const MOVE_GAP = 10;
export const moveCost = (s: GameState, n: number): number => (4 + 1.2 * n) * factor(s);
export const travelCost = (s: GameState, t: Town): number => (t.place === placeOf(s) ? 0 : 2 * factor(s));
export const graveCost = (s: GameState): number => 30 * factor(s);
export const sendCost = (s: GameState): number => 3 * factor(s);
export const GRAVE_GAP = 10;
/** 三处新地方，按年份定下，不会点一次换一批；回老家另列 */
export function movePicks(s: GameState): string[] {
  const skip = new Set([placeOf(s), ...townsOf(s).map((t) => t.place), ...(s.oldBooks ?? []).slice(-4).map((b) => b.place)]);
  const free = PLACES.filter((p) => !skip.has(p) && TRAIT[p]);
  const k = Math.abs(s.seed + Math.floor(s.year / 5) * 7);
  const out: string[] = [];
  for (let i = 0; i < free.length && out.length < 3; i++) {
    const p = free[(k + i) % free.length];
    if (!out.some((x) => TRAIT[x] === TRAIT[p])) out.push(p);
  }
  return out;
}
/** 到了那里名声剩多少：生地方只剩三成半，回老家按当年在那里的名声算 */
export const repAt = (s: GameState, place: string): number => {
  const t = townAt(s, place);
  return Math.round(t ? Math.max(t.rep * 0.8, s.rep * 0.35) : s.rep * 0.35);
};
export const moveWealth = (s: GameState): number => wealth(s);
export const fetchable = (s: GameState, t: Town, parentAge: number): NbFolk[] => t.folk.filter((p) => p.name.startsWith(s.familyName) && townAge(s, p) >= 4 && townAge(s, p) <= 17 && parentAge - townAge(s, p) >= 16 && !s.members.some((m) => m.alive && m.name === p.name));
export const kidsHere = (s: GameState): Member[] => home(s).filter((m) => ageOf(s, m) >= 6 && ageOf(s, m) <= 17);
