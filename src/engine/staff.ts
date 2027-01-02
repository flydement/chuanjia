import { factor } from './state';
import type { GameState } from './types';

/** 雇工：都是雇来的成年人，年底发工钱。1950 年遣散，1980 年后可以请保姆 */
export type StaffId = 'guard' | 'maid' | 'hand' | 'clerk' | 'tutor';
export const STAFF_IDS: readonly StaffId[] = ['guard', 'maid', 'hand', 'clerk', 'tutor'];
export const STAFF_MAX: Record<StaffId, number> = { guard: 8, maid: 4, hand: 10, clerk: 3, tutor: 2 };
const WAGE: Record<StaffId, number> = { guard: 3, maid: 2.5, hand: 2.5, clerk: 6, tutor: 7 };
export const staffOpen = (id: StaffId, year: number): boolean => year < 1950 || ((id === 'maid' || id === 'tutor') && year >= 1980);
export const staffName = (id: StaffId, year: number): string =>
  id === 'guard' ? (year < 1912 ? '家丁' : '护院') : id === 'maid' ? (year < 1912 ? '婢女' : year < 1950 ? '女佣' : '保姆') : id === 'hand' ? '长工' : id === 'clerk' ? '账房先生' : year < 1950 ? '教书先生' : '家教';
export const staffOf = (s: GameState, id: StaffId): number => (staffOpen(id, s.year) ? s.assets.staff?.[id] ?? 0 : 0);
export const wageOf = (s: GameState, id: StaffId): number => WAGE[id] * factor(s);
export const wageBill = (s: GameState): number => STAFF_IDS.reduce((n, id) => n + staffOf(s, id) * wageOf(s, id), 0);
/** 每个家丁让防贼、守宅的把握多这么多 */
export const GUARD_EDGE = 0.05;
export const STAFF_NOTE: Record<StaffId, string> = {
  guard: '看家护院。防土匪、守宅院时，每人让把握多 5 个百分点；家丁越多，土匪越不爱来。',
  maid: '照料起居。每人让全家健康每年 +1，生病的几率少 8%，病了也好得快些。',
  hand: '帮着种地。每人多照看 8 亩田：这些田都收足租，能置办的田也多 8 亩。',
  clerk: '管铺子和租子。每人多照看 3 间门面：这些门面都收足租，能买的门面也多 3 间。',
  tutor: '教家里六到十七岁的孩子，有人照看的没上家谱的孩子也跟着念。每位让孩子一年多三成机会长一年学问，志向对应的本事也会长。',
};
/** 收足租的田、铺各多少；再多就照看不过来。雇了人能照看得更多，也能置办得更多 */
export const LAND_CAP = 50;
export const SHOP_CAP = 12;
export const landFull = (s: GameState): number => 12 + 8 * staffOf(s, 'hand');
export const shopFull = (s: GameState): number => 4 + 3 * staffOf(s, 'clerk');
export const landCap = (s: GameState): number => LAND_CAP + 8 * staffOf(s, 'hand');
export const shopCap = (s: GameState): number => SHOP_CAP + 3 * staffOf(s, 'clerk');
