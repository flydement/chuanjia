import { JOB_NEED, jobClass } from './ancient';
import { workLv } from './works';
import { clamp } from './rng';
import { actor, factor, hasFlag, home } from './state';
import { jobsFor, type Job } from './world';
import type { GameState, Member } from './types';

/** 门第：几代人做官、读书、行善攒下的身份，1950 年起不作数 */
export const RANK_END = 1949;
const STEP = [0, 20, 45, 75];
export const RANK_MAX = 3;
/** 世家还得祖上出过至少两代官，光有钱、有名声到不了 */
export const RANK_OFFICIALS = 2;
export const rankOn = (s: GameState): boolean => s.year <= RANK_END;

/** 旧存档没有门第分：按眼下的名声和还记得的几任当家人估一个 */
export function officialsOf(s: GameState): number {
  return s.officials ?? s.jobChain.filter((j) => j === 'guan').length + (actor(s).job === 'guan' ? 1 : 0);
}
export const gateOf = (s: GameState): number =>
  s.gate ?? clamp(s.rep * 0.25 + Math.min(4, officialsOf(s)) * 16 + s.jobChain.slice(-4).filter((j) => jobClass(j) === '士' && j !== 'guan').length * 6, 0, 100);
export function rankOf(s: GameState): number {
  const g = gateOf(s);
  const lv = STEP.filter((x) => g >= x).length - 1;
  return lv === RANK_MAX && officialsOf(s) < RANK_OFFICIALS ? RANK_MAX - 1 : lv;
}
export function rankName(lv: number, year: number): string {
  if (year >= 1912) return ['寻常人家', '体面人家', '大户', '名门'][lv];
  if (year >= 960) return ['寒门', '良家', '缙绅', '世宦之家'][lv];
  return ['寒门', '良家', '士族', '世家'][lv];
}
/** 两晋南北朝最讲门第，亲事上看得加倍重 */
export const rankWeight = (year: number): number => (year >= 220 && year < 618 ? 2 : 1);
/** 做官要识几年字。九品中正时看出身，开科以后世家只剩一点门荫 */
export function guanNeed(s: GameState): number {
  return rankOn(s) ? (s.year < 607 ? [10, 10, 7, 5] : [10, 10, 9, 8])[rankOf(s)] : JOB_NEED.guan;
}
export const jobNeed = (s: GameState, id: string): number => (id === 'guan' ? guanNeed(s) : JOB_NEED[id] ?? 0);
export const openJobs = (s: GameState, m: Member): Job[] => jobsFor(s.year, m.sex).filter((j) => canDo(s, m, j.id));
/** 识字够年数，或有举人以上的功名（只管做官） */
export const canDo = (s: GameState, m: Member, id: string): boolean => m.edu >= jobNeed(s, id) || (id === 'guan' && (m.deg?.lv ?? 0) >= 2);

/** 每年的涨落，门第越高掉得越快：不做官、不读书，几代人就败下来 */
export function gateDelta(s: GameState): number {
  const a = actor(s);
  const cls = jobClass(a.job ?? '');
  const up = (a.job === 'guan' ? 2 + 0.3 * (a.post ?? 0) : cls === '士' ? 0.8 : 0)
    + (home(s).some((m) => m.id !== a.id && m.job === 'guan') ? 0.6 : 0)
    + 0.2 * Math.max(0, ...home(s).map((m) => m.deg?.lv ?? 0))
    + (s.rep >= 70 ? 0.6 : s.rep >= 45 ? 0.3 : 0)
    + 0.05 * (workLv(s, 'hall') + workLv(s, 'school') + workLv(s, 'grain'));
  return up - gateOf(s) * 0.02 - (s.assets.debt > 35 * factor(s) ? 1 : 0);
}
/** 年终结算门第；升降时返回要告诉玩家的话 */
export function settleRank(s: GameState): string | null {
  if (!rankOn(s)) return null;
  const officials = officialsOf(s);
  s.officials = officials;
  const before = rankOf(s);
  const first = s.gate === undefined;
  s.gate = clamp(gateOf(s) + gateDelta(s), 0, 100);
  // 每一代只记一回官
  const tag = `guan_gen_${s.gen}`;
  if (actor(s).job === 'guan' && !hasFlag(s, tag)) {
    s.flags.push({ id: tag, year: s.year });
    if (!first) s.officials = officials + 1;
  }
  const now = rankOf(s);
  if (now === before) return null;
  const name = rankName(now, s.year);
  return now > before ? `${s.familyName}家门第升了，如今外头都称${name}。` : `${s.familyName}家门第落了，如今只算${name}。`;
}
/** 下一级还差什么 */
export function rankNext(s: GameState): string {
  const lv = rankOf(s);
  if (lv >= RANK_MAX) return '已经是最高一等，几代不做官、不读书会落下来';
  const g = gateOf(s);
  const need = STEP[lv + 1];
  const short = g < need ? `还差 ${Math.ceil(need - g)} 分` : '';
  const off = lv + 1 === RANK_MAX && officialsOf(s) < RANK_OFFICIALS ? `要出过 ${RANK_OFFICIALS} 代做官的当家人（现有 ${officialsOf(s)} 代）` : '';
  return `升到${rankName(lv + 1, s.year)}：${[short, off].filter(Boolean).join('，')}`;
}
export function rankGain(s: GameState): string {
  const lv = rankOf(s);
  if (!lv) return '做官、读书、有名声，一代代攒起来';
  const out = ['说亲的对象家境更好', `亲事把握 +${Math.round(lv * 3 * rankWeight(s.year))}%`];
  if (s.year < 1912 && guanNeed(s) < JOB_NEED.guan) out.push(`做官只要识 ${guanNeed(s)} 年字（常人 ${JOB_NEED.guan} 年）`);
  return out.join('；');
}
