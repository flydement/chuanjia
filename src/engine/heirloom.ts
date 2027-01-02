import { lot } from './growth';
import { clamp } from './rng';
import { ageOf, byId, factor, home } from './state';
import type { GameState, Heirloom, Member, TalentKey } from './types';
import { HEIRLOOMS } from './world';

/** 传家宝：会旧、能修、交给谁保管、一件件记着来历 */
const TEACH: Record<TalentKey, string[]> = {
  read: ['zupu', 'zhujian', 'yantai', 'xiejing', 'diaoban', 'jiashuxia', 'jingkuang'],
  calc: ['wuzhu', 'kaiyuan', 'suanpan', 'zhangben', 'cunzhe', 'huaibiao'],
  craft: ['tieli', 'fangche', 'jiaozi', 'xiubeng', 'fengrenji', 'zhaoxiangji'],
  social: ['tongjing', 'yupei', 'qingci', 'hutie', 'menpai', 'dianshi', 'yuzhuo', 'shouyinji', 'shoubiao', 'yandai', 'cikou'],
  body: ['yaonian', 'cizhen', 'zixingche', 'yinsuo'],
};
const keyOf = (h: Heirloom): string => h.id.replace(/^h_/, '').replace(/_\d+$/, '');
const baseOf = (h: Heirloom): number => HEIRLOOMS.find((x) => x.id === keyOf(h))?.base ?? 3;
/** 孩子带着它，哪样本事会长 */
export const heirTalent = (h: Heirloom): TalentKey => (Object.keys(TEACH) as TalentKey[]).find((k) => TEACH[k].includes(keyOf(h))) ?? 'social';
/** 残破了就不顶用，修好才算数 */
export const heirSound = (h: Heirloom): boolean => (h.worn ?? 0) < 100;
export const wornText = (h: Heirloom): string => { const w = h.worn ?? 0; return w < 25 ? '完好' : w < 60 ? '有些旧' : w < 100 ? '磨损得厉害' : '残破'; };
export const noteHeir = (s: GameState, h: Heirloom, text: string): void => { h.log = [...(h.log ?? []), [s.year, text] as [number, string]].slice(-12); };
/** 估价：年头越久越值钱，越旧越不值钱。界面标价、典当、变卖都用这一个数 */
export const heirloomValue = (s: GameState, h: Heirloom): number => {
  const y = s.year - h.year;
  return Math.round(baseOf(h) * factor(s) * (y >= 300 ? 3 : y >= 100 ? 2 : y >= 40 ? 1.5 : 1) * (1 - 0.4 * (h.worn ?? 0) / 100));
};
export const repairCost = (s: GameState, h: Heirloom): number => Math.max(1, Math.round(baseOf(h) * 0.5 * factor(s) * (h.worn ?? 0) / 100));
export function repairWhy(s: GameState, h: Heirloom): string | null {
  if (s.phase !== 'plan') return '现在不能办';
  if ((h.worn ?? 0) < 25) return '还完好，不用修';
  return s.assets.cash < repairCost(s, h) ? '现钱不够' : null;
}
function mend(s: GameState, h: Heirloom): void {
  s.assets.cash -= repairCost(s, h);
  h.worn = 0;
  noteHeir(s, h, '请匠人修好了。');
}
export function repairHeirloom(s: GameState, id: string): string {
  const h = s.heirlooms.find((x) => x.id === id);
  if (!h) return '没有这件东西';
  const why = repairWhy(s, h);
  if (why) return why;
  mend(s, h);
  return `“${h.name}”修好了。`;
}
/** 交给家里谁保管；who 为空是收回来。一个人只管一件 */
export function giveHeirloom(s: GameState, id: string, who: string): string {
  const h = s.heirlooms.find((x) => x.id === id);
  if (!h || s.phase !== 'plan') return '现在不能办';
  if (!who) { h.keeper = undefined; return `“${h.name}”收回来，放进柜里。`; }
  const m = home(s).find((x) => x.id === who);
  if (!m) return '这个人不在家里';
  const had = heldBy(s, m);
  if (had === h) return '已经在这个人手里了';
  if (had) had.keeper = undefined;
  h.keeper = m.id;
  noteHeir(s, h, `交给${m.name}保管。`);
  return `“${h.name}”交给了${m.name}。`;
}
export const heldBy = (s: GameState, m: Member): Heirloom | undefined => s.heirlooms.find((h) => h.keeper === m.id);
export const TEACH_P = 0.14;
/** 过了一年：东西旧一些，带着它的孩子长些本事；不在家了就送回来。返回要说的话 */
export function settleHeirlooms(s: GameState): string[] {
  const out: string[] = [];
  for (const h of s.heirlooms) {
    const m = h.keeper ? byId(s, h.keeper) : undefined;
    if (h.keeper && (!m || !m.alive || m.away)) {
      noteHeir(s, h, m ? `${m.name}${m.alive ? '离了家，把它留下了' : '过世，东西收了回来'}。` : '收了回来。');
      h.keeper = undefined;
    } else if (m) {
      const age = ageOf(s, m);
      const k = heirTalent(h);
      // 用按局按人的定数，不动这一局的随机数
      if (age >= 6 && age < 18 && heirSound(h) && m.talents[k] < 9 && lot(s, `${h.id}${m.id}`, s.year) < TEACH_P) {
        m.talents[k] += 1;
        out.push(`${m.name}天天摆弄“${h.name}”，${{ read: '书读得更进去了', calc: '账算得更清了', craft: '手更巧了', social: '更会跟人说话了', body: '身子更结实了' }[k]}。`);
      }
    }
    const was = h.worn ?? 0;
    h.worn = clamp(was + (h.keeper ? 0.4 : 0.8), 0, 100);
    // 家里宽裕，不用等人吩咐就修了
    if (h.worn >= 70 && s.assets.cash > repairCost(s, h) * 20) mend(s, h);
    else if (was < 100 && h.worn >= 100) out.push(`“${h.name}”残破了，要修好才顶用。`);
  }
  return out;
}
/** 交班：每件都记上传到了谁手里；百年的旧物让人敬重 */
export function passHeirlooms(s: GameState, heir: Member): string | null {
  const old = s.heirlooms.filter((h) => s.year - h.year >= 100 && heirSound(h));
  for (const h of s.heirlooms) {
    noteHeir(s, h, h.keeper === heir.id ? `${heir.name}一直带着它，如今当了家。` : `传到${heir.name}手里。`);
    h.passed = (h.passed ?? 0) + 1;
  }
  if (!old.length) return null;
  const n = Math.min(3, old.length);
  s.rep = clamp(s.rep + n, 0, 100);
  return `“${old[0].name}”${old.length > 1 ? `等 ${old.length} 件旧物` : ''}传了上百年，乡里都敬着（名声 +${n}）。`;
}
