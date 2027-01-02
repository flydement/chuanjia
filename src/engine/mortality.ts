import { wornRisk } from './fun';
import { clamp } from './rng';
import type { GameState, Member } from './types';
import { workLv } from './works';
import { eraOf } from './world';

/** 算生死要看的几样；家里的人和没上家谱的孩子用同一套 */
export type Body = Pick<Member, 'birth' | 'talents' | 'health' | 'ill' | 'worn'>;
/**
 * 古代的死亡率。参照历史人口学的估计：出生时预期寿命约 25–30 岁，两三成婴儿活不过周岁，
 * 近半数孩子长不到成年；熬过二十岁的人大多活到五十上下，“人生七十古来稀”。
 */
const OLD_DEATH: [number, number][] = [[1, 0.23], [4, 0.075], [14, 0.015], [24, 0.009], [34, 0.012], [44, 0.017], [54, 0.028], [64, 0.058], [74, 0.135], [84, 0.27], [200, 0.4]];
const BASE_DEATH: [number, number][] = [[4, 0.025], [14, 0.004], [24, 0.005], [34, 0.007], [44, 0.012], [54, 0.022], [64, 0.04], [74, 0.08], [84, 0.16], [200, 0.3]];
/** 体质对生死的影响：6 是常人，每高一点，去世、得病的几率少约一成半，每低一点就多约一成 */
export const bodyRisk = (m: Pick<Body, 'talents'>): number => (m.talents.body >= 6 ? 0.86 : 0.92) ** (m.talents.body - 6);
export function deathChance(s: GameState, m: Body): number {
  const age = s.year - m.birth;
  const now = BASE_DEATH.find(([a]) => age <= a)![1];
  const old = OLD_DEATH.find(([a]) => age <= a)![1];
  // 二十世纪上半叶逐步过渡到新中国成立后的水平
  const t = clamp((s.year - 1900) / 50, 0, 1);
  const b = old + (now - old) * t;
  const hf = m.health < 30 ? 1.8 : m.health > 75 ? 0.85 : 1;
  const care = age < 15 || age >= 60 ? 1 - 0.04 * workLv(s, 'grain') : 1;
  return Math.min(0.9, b * eraOf(s.year).mort * hf * bodyRisk(m) * (m.ill ? 1.6 : 1) * care * wornRisk(m));
}
