import { factor } from './state';
import type { GameState } from './types';

/** 交代下去的事：勾上以后，每年结岁前照办一遍，快进也一样 */
export type OrderId = 'heal' | 'grain' | 'fill' | 'estate' | 'save';
export const ORDER_IDS: readonly OrderId[] = ['heal', 'grain', 'fill', 'estate', 'save'];
export const orderOpen = (id: OrderId, year: number): boolean => (id !== 'grain' && id !== 'fill') || year < 1950;
/** 手头至少留这么多，余下的才拿去办事 */
export const ORDER_KEEP = 100;
export const keepOf = (s: GameState): number => ORDER_KEEP * factor(s);
export const ORDER_TEXT: Record<OrderId, [string, string]> = {
  heal: ['有人病了就请大夫', '每位病人请一回，照样一回花一个月；剩下的月份不够就不请了。'],
  grain: ['丰年囤粮，荒年平价粜', '收成好就买满粮仓；歉年荒年先留够自家吃的，多出来的平价卖给乡邻。'],
  fill: ['粮仓年年补满', '平年也照市价买米，把仓填满；歉年荒年粮贵，留着吃，不去抢购。'],
  estate: ['有余钱就添田，随田雇长工', '只添到照看得过来为止，不够人手就雇长工。'],
  save: ['余钱存起来', '存款有息，土匪也抢不走。'],
};
