import { traitHere } from './town';
import { clamp } from './rng';
import { ageOf, factor } from './state';
import { rankOf, rankOn } from './rank';
import { workLv } from './works';
import { jobById } from './world';
import type { GameState, Member } from './types';

/** 功名：隋以前靠举荐，607 年起开科，1905 年停科举。元初停了三十多年 */
export const EXAM_END = 1904;
export const recommendEra = (year: number): boolean => year < 607;
export const examShut = (year: number): string | null =>
  year > EXAM_END ? '科举已经停了' : year >= 1279 && year < 1315 ? '这些年停了科举' : null;
/** 三年一科；举荐也是三年一回 */
export const examYear = (year: number): boolean => !examShut(year) && year % 3 === 0;
export function nextExam(year: number): number | null {
  for (let y = year; y <= EXAM_END; y++) if (examYear(y)) return y;
  return null;
}
const NEED = [3, 5, 7];
const FEE = [2, 8, 25];
export const EXAM_AGE: readonly [number, number] = [15, 60];
export const degLv = (m: Member): number => m.deg?.lv ?? 0;
/** 去考哪一级：1–3；举荐一步就到能做官的 2 级 */
export const examTier = (s: GameState, m: Member): number => (recommendEra(s.year) ? 2 : degLv(m) + 1);
export function tierName(year: number, lv: number): string {
  if (year < 220) return '孝廉';
  if (year < 607) return '中正上品';
  return [year < 1368 ? '乡贡' : '秀才', '举人', '进士'][lv - 1] ?? '';
}
export const examNeed = (s: GameState, m: Member): number => (recommendEra(s.year) ? 4 : NEED[examTier(s, m) - 1] ?? 99);
export const examFee = (s: GameState, m: Member): number => Math.round((recommendEra(s.year) ? 6 : FEE[examTier(s, m) - 1] ?? 0) * factor(s));
export function examChance(s: GameState, m: Member): number {
  const rank = rankOn(s) ? rankOf(s) : 0;
  const wit = (m.talents.read - 6) * 0.05 + (m.edu - examNeed(s, m)) * 0.02;
  const back = (s.backed === s.year ? 0.12 : 0) + (traitHere(s, 'book') ? 0.05 : 0);
  // 举荐看名声和出身，魏晋以后出身更要紧；开科以后主要凭文章
  if (recommendEra(s.year)) return clamp(0.1 + (s.rep - 40) * 0.004 + rank * (s.year < 220 ? 0.05 : 0.13) + wit + back, 0.03, 0.85);
  return clamp([0.35, 0.2, 0.14][examTier(s, m) - 1] + wit + rank * 0.02 + workLv(s, 'school') * 0.01 + back, 0.03, 0.85);
}
/** 这个人够不够格去考；不管今年是不是科年、有没有钱 */
export function examFit(s: GameState, m: Member): string | null {
  const shut = examShut(s.year);
  if (shut) return shut;
  if (!m.alive || m.away) return '不在家里';
  if (m.sex !== 'm') return recommendEra(s.year) ? '只举荐男子' : '科场只收男子';
  if (degLv(m) >= (recommendEra(s.year) ? 2 : 3)) return '功名到头了';
  const age = ageOf(s, m);
  if (age < EXAM_AGE[0]) return `要满 ${EXAM_AGE[0]} 岁`;
  if (age > EXAM_AGE[1]) return '年纪大了';
  const short = examNeed(s, m) - m.edu;
  return short > 0 ? `学问还差 ${short} 年` : null;
}

// ——— 官场 ———
export const POST_MAX = 3;
const POSTS_OLD = ['县丞', '县令', '太守', '朝官'];
const POSTS = ['县丞', '知县', '知府', '京官'];
export const postName = (year: number, post: number): string => (year < 960 ? POSTS_OLD : POSTS)[post];
/** 行当的叫法；做官的按官阶叫 */
export function jobTitle(m: Member): string | undefined {
  if (m.job === 'guan' && m.post) return postName(m.death ?? m.birth + 40, m.post);
  return jobById(m.job)?.name;
}
export const postOf = (m: Member): number => (m.job === 'guan' ? m.post ?? 0 : 0);
export const postPay = (m: Member): number => 1 + 0.5 * postOf(m);
export const riseChance = (s: GameState, m: Member): number =>
  postOf(m) >= POST_MAX ? 0 : (0.06 + 0.03 * degLv(m) + 0.01 * (rankOn(s) ? rankOf(s) : 0)) / (postOf(m) + 1);
/** 官越大越险 */
export const fallChance = (m: Member): number => 0.006 * (postOf(m) + 1) ** 1.5;
export const bribeCost = (s: GameState, m: Member): number => Math.round(80 * (postOf(m) + 1) * factor(s));
export const BRIBE_OK = 0.5;
export const BRIBE_BAD = 0.15;
/** 月月都能打点，可一年里去得越勤越惹眼：每多一回，被参的几率加 10%，最多 50% */
export const bribeBad = (s: GameState): number => Math.min(0.5, BRIBE_BAD + 0.1 * s.acted.filter((t) => t === 'bribe').length);
