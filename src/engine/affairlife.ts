import { affairsOf } from './affair';
import { lot } from './growth';
import { bodyRisk, deathChance } from './mortality';
import { chance, clamp } from './rng';
import type { Affair, GameState, Talents } from './types';

/** 外头的人也会病、会老、会过世，和家里人用同一套算法；不管是托人引见的还是街坊家的 */
const talents = (body: number): Talents => ({ read: 5, calc: 5, craft: 5, social: 5, body });
export const affairBody = (s: GameState, x: Affair): number => x.body ?? 4 + Math.floor(lot(s, x.id, 3) * 5);
export const affairHealth = (x: Affair): number => x.health ?? 82;
export const affairRisk = (s: GameState, x: Affair): number =>
  deathChance(s, { birth: x.birth, talents: talents(affairBody(s, x)), health: affairHealth(x), ill: x.ill ? { name: '病', since: x.ill } : undefined });
/** 一年里的病和老；过世的从外头的家里去掉，返回要说的话 */
export function ageAffairs(s: GameState): { news: string[]; dead: Affair[] } {
  const news: string[] = [];
  const dead: Affair[] = [];
  for (const x of affairsOf(s)) {
    const age = s.year - x.birth;
    x.body = affairBody(s, x);
    if (chance(s, affairRisk(s, x))) { dead.push(x); continue; }
    const help = Math.min(4, x.servants);
    if (x.ill) {
      if (chance(s, 0.4 + 0.05 * help)) { x.ill = undefined; news.push(`${x.name}的病好了。`); }
    } else if (chance(s, (age < 45 ? 0.015 : age < 65 ? 0.04 : 0.08) * bodyRisk({ talents: talents(x.body) }) * (affairHealth(x) < 40 ? 1.8 : 1) * (1 - 0.08 * help))) {
      x.ill = s.year;
      news.push(`外头的${x.name}病了，可以请大夫去看看。`);
    }
    x.health = clamp(affairHealth(x) + (x.ill ? -9 : age < 35 ? 1 : age < 60 ? -1 : -3) + (help ? 1 : 0), 5, 100);
  }
  return { news, dead };
}
