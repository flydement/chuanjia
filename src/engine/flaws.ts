import { clamp } from './rng';
import type { GameState, Member, Suitor } from './types';

/** 入门的人可能带着的毛病，和夫妻情分 */
export const FLAWS = ['脾气差', '有旧相好', '身体有隐疾', '嗜赌', '好吹牛'] as const;
export const SICKLY = '身体有隐疾';
export const FLAW_NOTE: Record<string, string> = {
  脾气差: '常为小事闹起来，掉名声，夫妻情分也一年年淡',
  有旧相好: '情分淡得快，旧事说不定哪天被翻出来，名声大跌；那人也许会找上门，闹得不好，人会跟着走',
  身体有隐疾: '进门时身子就弱，年年掉健康，也不容易有孩子',
  嗜赌: '十年里有三年要输掉一笔，家底越厚输得越多，情分也跟着淡',
  好吹牛: '隔些年就夸下海口，多半丢些名声，偶尔也能唬住人',
};
/** 才干管持家：好的省吃用，差的费钱 */
export const keepRate = (m: Member | undefined): number => (m?.keep === undefined ? 1 : 1 - 0.02 * (m.keep - 5));
/** 刚成亲的情分：看品性和相貌 */
export const firstBond = (su: Suitor): number => clamp(50 + (su.virtue - 6) * 4 + (su.looks - 6) * 3, 20, 80);
export const suitTraits = (su: Suitor): Pick<Member, 'bond' | 'virtue' | 'keep'> => ({ bond: firstBond(su), virtue: su.virtue, keep: su.skill });
export const bondWord = (n: number): string => (n >= 75 ? '恩爱' : n >= 55 ? '和睦' : n >= 35 ? '平淡' : n >= 18 ? '冷淡' : '形同陌路');
/** 情分好的更容易有孩子 */
export const bondBirth = (m: Member): number => (m.bond === undefined ? 1 : 0.7 + m.bond * 0.006) * (m.flaw === SICKLY ? 0.7 : 1);
/** 规劝（隐疾是调养）有几成把握 */
export function mendChance(s: GameState, m: Member): number {
  if (m.flaw === SICKLY) return s.year < 1900 ? 0.35 : s.year < 1950 ? 0.45 : 0.65;
  return clamp(0.15 + ((m.virtue ?? 6) - 3) * 0.05 + ((m.bond ?? 50) - 50) / 200, 0.08, 0.75);
}
export const addBond = (m: Member, n: number): void => { m.bond = clamp((m.bond ?? 50) + n, 0, 100); };
