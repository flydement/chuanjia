import type { GameState } from './types';
import { factor } from './state';

/** 族产：花大钱办给全族的事，一级一级往上添，年年要出一点维持的钱 */
export type WorkId = 'hall' | 'school' | 'grain' | 'road';
export const WORK_IDS: readonly WorkId[] = ['hall', 'school', 'grain', 'road'];
export const WORK_MAX = 5;
/** 各级造价，按当年物价折算 */
const COST = [80, 200, 500, 1200, 2500];
const UPKEEP = 0.6;

export const workLv = (s: GameState, id: WorkId): number => s.assets.works?.[id] ?? 0;
export const workCost = (s: GameState, id: WorkId): number => Math.round((COST[workLv(s, id)] ?? 0) * factor(s));
export const workUpkeep = (s: GameState): number => WORK_IDS.reduce((n, id) => n + workLv(s, id), 0) * UPKEEP * factor(s);

/** 名目随年代换：范仲淹以前没有义庄，明代以前百姓不称祠堂 */
export function workName(id: WorkId, year: number): string {
  if (id === 'hall') return year < 1368 ? '家庙' : year < 1980 ? '祠堂' : '宗祠';
  if (id === 'school') return year < 960 ? '族学' : year < 1980 ? '义学' : '助学金';
  if (id === 'grain') return year < 1049 ? '族仓' : year < 1980 ? '义田' : '互助金';
  return '修桥铺路';
}
export const WORK_NOTE: Record<WorkId, string> = {
  hall: '逢年聚族祭祖。名声更容易涨，在外的至亲也更愿意搬回来。',
  school: '族里的孩子都能来念书，家里的、在外的学问都长得快。',
  grain: '接济族里的老小。孩子和老人少夭亡，灾年、乱世也少死些人。',
  road: '路好走了，田租铺租都多些；每修一次，左邻右舍都念你的好。',
};
/** 眼下这一级的实际好处 */
export function workGain(id: WorkId, lv: number): string {
  if (id === 'hall') return `每年 ${lv * 12}% 机会名声 +1；劝回把握 +${lv * 4}%`;
  if (id === 'school') return `孩子每年长学问的机会 +${lv * 6}%`;
  if (id === 'grain') return `老小去世几率 −${lv * 4}%；灾乱死人 −${lv * 8}%`;
  return `田租铺租 +${lv * 4}%`;
}
/** 1950 年以后祠堂、学田归了公，到 1980 年才又兴起来；修路不受影响 */
export const workOpen = (id: WorkId, year: number): boolean => id === 'road' || year < 1950 || year >= 1980;
export function workWhy(s: GameState, id: WorkId): string | null {
  if (!workOpen(id, s.year)) return '这些年不兴办这个';
  if (workLv(s, id) >= WORK_MAX) return '已经办到头了';
  if (s.assets.cash + (s.assets.bank ?? 0) < workCost(s, id)) return '钱还不够';
  return null;
}
