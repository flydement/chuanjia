import { landCap } from './staff';
import { home, factor } from './state';
import type { GameState } from './types';

/** 年景：1950 年以前靠天吃饭。由种子和年份算定，同一局里读档重来也一样 */
export const HARVEST_END = 1949;
export const HARVEST = ['大熟', '丰年', '平年', '歉年', '荒年'] as const;
export const FAMINE = 4;
const SHARE = [0.1, 0.2, 0.46, 0.17, 0.07];
/** 史上有名的大灾年 */
const BAD = new Set([2, 1640, 1641, 1877, 1878, 1928, 1942]);
const LAND = [1.5, 1.2, 1, 0.6, 0.2];
const FOOD = [0.92, 0.96, 1, 1.15, 1.45];
const PRICE = [0.6, 0.8, 1, 1.6, 3];
const NOTE = ['仓都装不下，粮价大跌，正好囤粮', '收成好，粮价便宜', '不好不坏', '田里收得少，粮价涨了', '颗粒难收，粮价翻了三倍，街上有讨饭的'];

export function harvestOf(s: Pick<GameState, 'seed' | 'year'>): number {
  if (s.year > HARVEST_END) return 2;
  if (BAD.has(s.year)) return FAMINE;
  let h = Math.imul(s.seed ^ 0x5bd1e995, 2654435761) ^ Math.imul(s.year, 1597334677);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  let r = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  for (let i = 0; i < SHARE.length; i++) { r -= SHARE[i]; if (r < 0) return i; }
  return 2;
}
export const harvestOn = (s: GameState): boolean => s.year <= HARVEST_END;
export const landYield = (s: GameState): number => LAND[harvestOf(s)];
export const foodCost = (s: GameState): number => FOOD[harvestOf(s)];
export const harvestText = (s: GameState): string => `${HARVEST[harvestOf(s)]}：${NOTE[harvestOf(s)]}`;

// ——— 粮仓 ———
export const GRAIN_CAP = 300;
export const GRAIN_LOT = 50;
export const GRAIN_ROT = 0.08;
/** 一石的平价与眼下的市价 */
export const grainPar = (s: GameState): number => 0.2 * factor(s);
export const grainPrice = (s: GameState): number => grainPar(s) * PRICE[harvestOf(s)];

// ——— 赋税 ———
/** 家里有举人以上功名，或有人做官，田赋全免，捐输减半 */
export const taxFree = (s: GameState): boolean => home(s).some((m) => (m.deg?.lv ?? 0) >= 2 || m.job === 'guan');
const RICH = 500;
export function taxOf(s: GameState): { land: number; levy: number; free: boolean } {
  if (s.year > HARVEST_END) return { land: 0, levy: 0, free: false };
  const f = factor(s);
  const free = taxFree(s);
  const over = Math.max(0, s.assets.cash + (s.assets.bank ?? 0) - RICH * f);
  // 荒年照例蠲免田赋
  return { land: free || harvestOf(s) === FAMINE ? 0 : Math.min(s.assets.land, landCap(s)) * 0.12 * f, levy: over * 0.03 * (free ? 0.5 : 1), free };
}
