import type { GameState, Member } from '../engine/types';
import { ageOf } from '../engine/state';
import { TALENT_NAME } from '../engine/types';
import type { TalentKey } from '../engine/types';

/** 钱的单位按年代：清末按“两”，民国按“银元”，之后“元” */
export const unit = (year: number): string => (year < 1912 ? '两' : year < 1935 ? '银元' : '元');
export const money = (n: number, year: number): string => {
  const v = Math.round(n);
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  const body = a >= 100000000 ? `${(a / 100000000).toFixed(1)}亿` : a >= 100000 ? `${(a / 10000).toFixed(1)}万` : a.toLocaleString('zh-CN');
  return `${sign}${body}${unit(year)}`;
};
export const num = (n: number): string => Math.round(n).toLocaleString('zh-CN');
export const yearText = (y: number): string => `${y}年`;
export const pct = (v: number, max: number): number => Math.max(0, Math.min(100, Math.round((v / max) * 100)));
export const stageOf = (age: number): string => (age < 5 ? '幼' : age < 15 ? '少' : age < 25 ? '青' : age < 60 ? '壮' : '老');
export const originBadge = (m: Member): string => (m.origin === 'adopt_kin' ? '嗣' : m.origin === 'adopt_foster' || m.origin === 'adopt_legal' ? '养' : '');
export const eduName = (e: number): string => (e < 3 ? '识几个字' : e < 7 ? '读过书' : e < 12 ? '中学' : '大学');
export const talentLine = (m: Member): string => (Object.keys(TALENT_NAME) as TalentKey[]).map((k) => `${TALENT_NAME[k]}${m.talents[k]}`).join(' ');
export const label = (s: GameState, m: Member): string => `${m.name}·${ageOf(s, m)}岁`;
export const SAVE_KEY = 'chuanjia-save-v1';
