import { affairKids, affairOf, affairsOf, naturalsOf, newNatural } from './affair';
import { chance, clamp, ri, rnd } from './rng';
import { growKid, tutorGain } from './growth';
import { bodyRisk, deathChance } from './mortality';
import { actor, ageOf, byId, factor, genName, talentsFrom } from './state';
import { mort } from './street';
import type { GameState, Natural } from './types';

/** 没上家谱的孩子：一样会病会老，也能读书、立业；认不认、管不管，由当家人定 */
export const natAge = (s: GameState, n: Natural): number => s.year - n.birth;
export const schoolFee = (s: GameState): number => 2 * factor(s);
export const careFee = (s: GameState): number => 3 * factor(s);
/** 生母还由当家人养着的，吃穿已经算在那边的开销里 */
export const keptBy = (s: GameState, n: Natural): string | undefined => affairOf(s, n.mum) && n.mum;
export const caredFor = (s: GameState, n: Natural): boolean => (affairOf(s, n.mum)?.servants ?? 0) > 0 || !!n.care;
export const mumName = (s: GameState, n: Natural): string | undefined => affairOf(s, n.mum)?.name ?? byId(s, n.mum)?.name ?? n.mumName;
export const inSchool = (s: GameState, n: Natural): boolean => !!n.school && natAge(s, n) >= 6 && natAge(s, n) <= 17;
/** 名字、本事、身体补齐：旧存档里只记了年纪和学问 */
export function readyNatural(s: GameState, n: Natural): Natural {
  n.name ??= genName(s, n.sex, s.familyName, n.birth);
  n.talents ??= talentsFrom(s, byId(s, n.dad), byId(s, n.mum));
  n.health ??= ri(s, 70, 95);
  return n;
}
/** 读取存档时就补齐，不搅动这一局的命数 */
export function readyNaturals(s: GameState): void {
  const keep = s.rng;
  s.rng = (s.seed * 31 + s.year) | 0;
  for (const n of naturalsOf(s)) readyNatural(s, n);
  s.rng = keep;
}
/** 一年里没了的几率：和家里人一样看年纪、年代、体质、健康、病；没人照看的高四成 */
export const natRisk = (s: GameState, n: Natural): number => Math.min(0.9, deathChance(s, { birth: n.birth, talents: n.talents ?? MID, health: n.health ?? 80, ill: n.ill ? { name: '病', since: n.ill } : undefined }) * (caredFor(s, n) ? 1 : 1.4));
const MID = { read: 5, calc: 5, craft: 5, social: 5, body: 5 };
/** 长大以后靠什么过日子，看读了几年书 */
export function natJob(s: GameState, n: Natural): string | null {
  if (natAge(s, n) < 16) return null;
  const now = s.year >= 1950;
  if (n.aimed && n.aim && n.aim !== 'read') return n.aim === 'calc' ? '做起了小买卖' : n.aim === 'craft' ? '靠手艺吃饭' : n.aim === 'social' ? '跟着商队跑远路' : now ? '在厂里出力气' : '在镖局里当差';
  if (n.edu >= 10) return now ? '在学校教书' : '在乡里教书';
  if (n.edu >= 6) return now ? '在单位管账' : '在铺子里管账';
  if (n.edu >= 3) return now ? '学了门技术' : '学了门手艺';
  return now ? '四处打零工' : '给人帮工';
}
/** 一年里的病、夭折、读书、立业，和新添的；返回要说的话 */
export function settleNaturals(s: GameState): string[] {
  const out: string[] = [];
  const keep: Natural[] = [];
  for (const n of naturalsOf(s)) {
    const dad = byId(s, n.dad);
    if (!dad) continue;
    readyNatural(s, n);
    n.mumName = mumName(s, n);
    n.mumBirth ??= affairOf(s, n.mum)?.birth ?? byId(s, n.mum)?.birth;
    const age = natAge(s, n);
    const who = `没上家谱的${n.name}`;
    // 供养、学费：拿不出钱就停了
    const due = (n.care && !keptBy(s, n) ? careFee(s) : 0) + (inSchool(s, n) ? schoolFee(s) : 0);
    if (due > s.assets.cash && due > 0) { n.care = undefined; n.school = undefined; out.push(`拿不出钱，${who}的供养和学费都停了。`); } else s.assets.cash -= due;
    if (age > 17) n.school = undefined;
    const a = affairOf(s, n.mum);
    const p = inSchool(s, n) ? 0.9 : (caredFor(s, n) && (a?.house ?? 1) > 0 ? 0.6 : 0.2) + (a?.temper === '知书达理' ? 0.35 : 0);
    if (age >= 6 && age <= 17 && chance(s, p)) n.edu += 1;
    if (caredFor(s, n)) tutorGain(s, n, () => rnd(s));
    if (chance(s, natRisk(s, n))) {
      s.natGone = [...(s.natGone ?? []), { name: n.name!, sex: n.sex, birth: n.birth, death: s.year, dad: dad.name, mum: n.mumName }].slice(-12);
      out.push(`${who}${n.ill ? '病了一场，' : ''}${age < 18 ? `夭折了，${age}岁` : age < 40 ? `英年早逝，才${age}岁` : `过世了，${age}岁`}。`);
      continue;
    }
    if (age > 60) { out.push(`${who}搬去了外乡，从此断了音信。`); continue; }
    if (n.ill) { if (chance(s, 0.45)) { n.ill = undefined; out.push(`${who}的病好了。`); } } else if (chance(s, (age < 6 ? 0.04 : age < 45 ? 0.015 : 0.04) * bodyRisk({ talents: n.talents! }) * (n.health! < 40 ? 1.8 : 1) * (caredFor(s, n) ? 1 : 1.4))) { n.ill = s.year; n.health = clamp(n.health! - 6, 5, 100); out.push(`${who}病了，可以请大夫去看看。`); }
    n.health = clamp(n.health! + (n.ill ? -10 : age < 18 ? 2 : age < 35 ? 0 : age < 60 ? -1 : -3) + (caredFor(s, n) ? 1 : 0), 5, 100);
    if (n.bond) n.bond = Math.max(0, n.bond - 2);
    const t = growKid(s, n);
    if (t) out.push(`没上家谱的${t}`);
    if (age === 16) out.push(`${who}长大了，${natJob(s, n)}。`);
    if (age >= 18 && (n.bond ?? 0) >= 50 && chance(s, 0.12)) { const g = (1 + n.edu * 0.25) * factor(s); s.assets.cash += g; out.push(`${who}托人捎来年礼，没有留话。`); }
    keep.push(n);
  }
  s.natural = keep;
  const man = actor(s);
  if (man.sex !== 'm' || ageOf(s, man) > 65) return out;
  for (const a of affairsOf(s)) {
    const age = s.year - a.birth;
    if (age < 18 || age > 42 || affairKids(s, a).length >= (s.year >= 1980 ? 2 : 4) || !chance(s, 0.08 + (a.bond ?? 55) * 0.0022)) continue;
    const n = newNatural(s, a.id, man.id);
    out.push(`${a.name}在外头生了个${n.sex === 'm' ? '儿子' : '女儿'}，叫${n.name}，还没有上家谱。`);
  }
  return out;
}
/** 今年过世的生母：家里的人看生死簿；断了往来的按年纪、年代走。还养在外头的另算，见 ageAffairs */
export function lostMums(s: GameState): { id: string; name: string; age?: number }[] {
  const out: { id: string; name: string; age?: number }[] = [];
  for (const id of new Set(naturalsOf(s).map((n) => n.mum).filter((x) => !affairOf(s, x)))) {
    const kid = naturalsOf(s).find((n) => n.mum === id);
    const name = affairOf(s, id)?.name ?? kid?.mumName ?? byId(s, id)?.name ?? '生母';
    const m = byId(s, id);
    if (m ? !m.alive : id.startsWith('p')) { if (kid) out.push({ id, name, age: m?.death !== undefined ? m.death - m.birth : undefined }); continue; }
    if (m) continue;
    const age = s.year - (affairOf(s, id)?.birth ?? kid?.mumBirth ?? (kid ? kid.birth - 24 : s.year - 30));
    if (chance(s, mort(s, age))) out.push({ id, name, age });
  }
  return out;
}
export const natBond = (n: Natural, d: number): void => { n.bond = clamp((n.bond ?? 20) + d, 0, 100); };
