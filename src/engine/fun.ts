import type { GameState } from './types';
import { actor, factor } from './state';

/** 消遣：花钱买一时痛快。青楼赌坊会上瘾，1950 年起都关了门 */
export type FunId = 'opera' | 'feast' | 'race' | 'brothel' | 'gamble' | 'trip';
export const FUN_IDS: readonly FunId[] = ['opera', 'feast', 'race', 'brothel', 'gamble', 'trip'];
/** 瘾头到这个数就管不住自己，年年都去 */
export const HOOKED = 4;
const RANGE: Record<FunId, [number, number]> = { opera: [1, 9999], feast: [1, 9999], race: [1, 1949], brothel: [1, 1949], gamble: [1, 1949], trip: [1980, 9999] };
const BASE: Record<FunId, number> = { opera: 4, feast: 15, race: 40, brothel: 30, gamble: 0, trip: 20 };
export const funOpen = (id: FunId, year: number): boolean => year >= RANGE[id][0] && year <= RANGE[id][1];
/** lavish：包场、摆阔，十倍的价 */
export const funCost = (s: GameState, id: FunId, lavish = false): number => Math.round(BASE[id] * (lavish ? 10 : 1) * factor(s));
export function funName(id: FunId, year: number): string {
  if (id === 'opera') return year < 960 ? '看百戏' : year < 1368 ? '勾栏听曲' : year < 1950 ? '戏园听戏' : year < 1980 ? '看戏' : '看电影';
  if (id === 'feast') return year < 1980 ? '酒楼摆宴' : '饭店摆宴';
  if (id === 'race') return '斗鸡走马';
  if (id === 'brothel') return year < 960 ? '倡楼饮酒' : '怡红院';
  if (id === 'gamble') return '赌坊';
  return '带全家出游';
}
export const FUN_NOTE: Record<FunId, string> = {
  opera: '全家健康 +2。包场请街坊同看，邻里好感 +6。',
  feast: '名声 +1，邻里好感 +4，自己健康 −2。大宴宾客名声 +4，邻里好感 +10。',
  race: '养好马、斗名鸡。三成半机会出风头，名声 +3；不然名声 −1。摆阔时加倍。',
  brothel: '听曲喝酒，挥金如土。交际有三成机会 +1；名声 −2，家里人不痛快，也可能染病。包下全场花得更多，名声 −4。会上瘾。',
  gamble: '赢面四成三，赢了翻一番，输了全没。名声 −1。会上瘾。',
  trip: '全家健康 +5。玩得阔气些 +8。',
};
/** 一注押多少：现钱的几成 */
export const BETS: readonly [string, number][] = [['小押', 0.05], ['大押', 0.2], ['豪赌', 0.5]];
export const betOf = (s: GameState, share: number): number => Math.floor(s.assets.cash * share);
export const habitOf = (s: GameState): number => actor(s).habit ?? 0;
export const habitWord = (n: number): string => (n >= HOOKED ? '已经上了瘾，年年都要去' : n >= 2 ? '有点放不下了' : n >= 1 ? '偶尔去去' : '');
