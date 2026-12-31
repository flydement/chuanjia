import type { GameState, Member } from '../engine/types';
import { ageOf } from '../engine/state';
import { TALENT_NAME } from '../engine/types';
import type { TalentKey } from '../engine/types';

export { moneyUnit as unit, formatMoney as money } from '../engine/state';
export const num = (n: number): string => Math.round(n).toLocaleString('zh-CN');
export const yearText = (y: number): string => `${y}年`;
export const pct = (v: number, max: number): number => Math.max(0, Math.min(100, Math.round((v / max) * 100)));
export const stageOf = (age: number): string => (age < 5 ? '幼' : age < 15 ? '少' : age < 25 ? '青' : age < 60 ? '壮' : '老');
export const originBadge = (m: Member): string => (m.origin === 'adopt_kin' ? '嗣' : m.origin === 'adopt_foster' || m.origin === 'adopt_legal' ? '养' : '');
/** 学问的说法；1895 年前出生的人没上过新式学堂，不说中学、大学 */
export const eduName = ({ edu: e, birth }: Pick<Member, 'edu' | 'birth'>): string => (e < 3 ? '识几个字' : e < 7 ? '读过书' : birth < 1895 ? (e < 12 ? '通文墨' : '饱读诗书') : e < 12 ? '中学' : '大学');
export const talentLine = (m: Member): string => (Object.keys(TALENT_NAME) as TalentKey[]).map((k) => `${TALENT_NAME[k]}${m.talents[k]}`).join(' ');
export const label = (s: GameState, m: Member): string => `${m.name}·${ageOf(s, m)}岁`;
export const SAVE_KEY = 'chuanjia-save-v1';
