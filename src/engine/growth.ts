import { staffOf } from './staff';
import { ageOf, home } from './state';
import type { GameState, Member, Natural, Talents, TalentKey } from './types';

/** 孩子怎么长大：抓周、立志、跟先生念书。家里的和没上家谱的都一样 */
export type Kid = Pick<Member, 'id' | 'birth' | 'edu' | 'zhua' | 'aim' | 'aimed'> & { talents?: Talents };
const KEYS: TalentKey[] = ['read', 'calc', 'craft', 'social', 'body'];
export const AIM_AGE = 12;
export const ZHUA: Record<TalentKey, (y: number) => string> = {
  read: (y) => (y < 1950 ? '一支毛笔' : '一支钢笔'), calc: (y) => (y < 1400 ? '一把算筹' : y < 1990 ? '一把算盘' : '一个计算器'),
  craft: () => '一把小刨子', social: () => '一只铜铃铛，逢人就摇', body: (y) => (y < 1950 ? '一把木刀' : '一个皮球'),
};
export const AIM_TEXT: Record<TalentKey, string> = { read: '读书出头', calc: '做买卖', craft: '学一门好手艺', social: '走南闯北见世面', body: '练一身好本事' };

/** 按局、按人算出来的定数：不动这一局的随机数，重开存档也不变 */
export function lot(s: GameState, id: string, salt: number): number {
  let h = (s.seed ^ (salt * 0x9e3779b1)) | 0;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
/** 天赋越高越容易选中 */
function lean(s: GameState, k: Kid, salt: number): TalentKey {
  const w = KEYS.map((x) => (k.talents?.[x] ?? 5) ** 2);
  let r = lot(s, k.id, salt) * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < KEYS.length; i++) if ((r -= w[i]) < 0) return KEYS[i];
  return 'read';
}
/** 还来得及成全或劝改：十二岁立志，到自立之前 */
export const aimOpen = (s: GameState, k: Kid & { job?: string | null }): boolean => !!k.aim && !k.aimed && !k.job && s.year - k.birth < 18;
/** 劝他改主意：那一样天赋越好越肯听 */
export const turnChance = (k: Kid, key: TalentKey): number => Math.min(0.9, 0.25 + (k.talents?.[key] ?? 5) * 0.06);
export const AIM_KEYS = KEYS;
/** 一个孩子这一年的长进；返回要说的话 */
export function growKid(s: GameState, k: Kid & { name?: string }): string | null {
  const age = s.year - k.birth;
  if (age === 1 && !k.zhua) { k.zhua = lean(s, k, 1); return `${k.name}抓周，抓起了${ZHUA[k.zhua](s.year)}。`; }
  if (age >= AIM_AGE && age < 16 && !k.aim) { k.aim = lean(s, k, 2); return `${k.name}${age}岁了，说往后想${AIM_TEXT[k.aim]}。`; }
  return null;
}
/** 家里请了先生：六到十七岁的孩子跟着念，学问长得快，天赋也长些 */
export function tutorGain(s: GameState, k: Kid, roll: () => number): void {
  const n = staffOf(s, 'tutor');
  const age = s.year - k.birth;
  if (!n || age < 6 || age > 17) return;
  if (roll() < 0.3 * n) k.edu += 1;
  const key = k.aim ?? 'read';
  if (k.talents && k.talents[key] < 8 && roll() < 0.1 * n) k.talents[key] += 1;
}
export const homeKids = (s: GameState): Member[] => home(s).filter((m) => !m.inLaw && ageOf(s, m) < 18);
export const asKid = (n: Natural): Kid & { name?: string } => n;
