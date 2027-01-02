import { affairsOf, tiesOf } from './affair';
import { examShut, examYear } from './exam';
import { actor, byId, factor } from './state';
import type { GameState } from './types';
import { workLv } from './works';

/** 名声：过了 60 会慢慢被人淡忘，越高淡得越快；有祠堂的记得久些。攒着的名声也能拿来办事 */
export const FAME_KEEP = 60;
export const fameFade = (s: GameState): number => Math.max(0, s.rep - FAME_KEEP) * 0.12 * (1 - 0.1 * workLv(s, 'hall'));

export type FameUse = 'hush' | 'back' | 'aid';
export const FAME_USES: readonly FameUse[] = ['hush', 'back', 'aid'];
export const FAME_NEED = 50;
export const FAME_COST: Record<FameUse, number> = { hush: 12, back: 8, aid: 10 };
export const FAME_TEXT: Record<FameUse, [string, string]> = {
  hush: ['压下闲话', '请几位老人出面，让传开的一桩私情不再有人提起'],
  back: ['替子弟说话', '今年家里人赴考、举荐的把握都加 12%'],
  aid: ['请乡里凑钱', '手头紧或背着债时，街坊凑一笔钱给你'],
};
export const BACK_UP = 0.12;
export const aidSum = (s: GameState): number => 20 * factor(s);
/** 压下传开的一桩：先压外头养的，再压当家人自己的，返回是谁的事 */
export function hushOne(s: GameState): string {
  const me = actor(s).id;
  const a = affairsOf(s).find((x) => x.known);
  const t = a ? undefined : tiesOf(s).filter((x) => x.known).sort((p, q) => Number([q.a, q.b].includes(me)) - Number([p.a, p.b].includes(me)))[0];
  if (a) { a.known = undefined; return a.name; }
  if (!t) return '';
  t.known = undefined;
  return [t.a, t.b].map((id) => byId(s, id)?.name).join('和');
}
export function fameWhy(s: GameState, use: FameUse): string | null {
  if (s.fameUsed === s.year) return '今年已经托过一回人情';
  if (s.rep < FAME_NEED) return `名声要到 ${FAME_NEED}`;
  if (use === 'hush' && !affairsOf(s).some((x) => x.known) && !tiesOf(s).some((x) => x.known)) return '没有传开的闲话';
  if (use === 'back' && (examShut(s.year) || !examYear(s.year))) return '今年不是开科、举荐的年份';
  if (use === 'aid' && s.assets.debt <= 0 && s.assets.cash + (s.assets.bank ?? 0) >= 20 * factor(s)) return '家里眼下不缺钱';
  return null;
}
