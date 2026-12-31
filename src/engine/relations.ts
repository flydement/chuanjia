import type { GameState, Member } from './types';

/** 成员相对当家人的称谓，例如「儿子」「侄女」「弟媳」「孙子」「本人」。由家庭逻辑线实现。 */
export function relationLabel(s: GameState, m: Member): string {
  if (m.id === s.headId) return '当家';
  return '';
}
