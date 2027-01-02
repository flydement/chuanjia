import { closeness as close } from './street';
import { HOOKED } from './fun';
import { officialsOf, RANK_MAX, rankOf, rankOn } from './rank';
import { ageOf, alive, factor, home, startOf, totalGen, wealth } from './state';
import type { GameState, Member } from './types';

/** 家里的“头一回”：做到过就记下年份，往后败了也不抹掉 */
export interface Feat { id: string; group: string; title: string; desc: string; test: (s: GameState) => boolean }
const any = (s: GameState, f: (m: Member) => boolean): boolean => s.members.some(f);
const works = (s: GameState): number[] => Object.values(s.assets.works ?? {}).map((x) => x ?? 0);
const staff = (s: GameState): number => Object.values(s.assets.staff ?? {}).reduce((a, b) => a + (b ?? 0), 0);
/** 家里同时住着几辈人 */
export function roofGens(s: GameState): number {
  const list = home(s);
  const memo = new Map<string, number>();
  const up = (m: Member): number => {
    const had = memo.get(m.id);
    if (had) return had;
    memo.set(m.id, 1);
    const n = 1 + Math.max(0, ...list.filter((x) => m.parents.includes(x.id)).map(up));
    memo.set(m.id, n);
    return n;
  };
  return Math.max(0, ...list.map(up));
}

export const FEATS: Feat[] = [
  { id: 'house', group: '家业', title: '置业安家', desc: '买下自己的宅院', test: (s) => !!s.assets.houseOwned },
  { id: 'land', group: '家业', title: '有产人家', desc: '农田有 5 亩', test: (s) => s.assets.land >= 5 },
  { id: 'land50', group: '家业', title: '良田连片', desc: '农田有 50 亩', test: (s) => s.assets.land >= 50 },
  { id: 'land100', group: '家业', title: '百亩之家', desc: '农田有 100 亩，得有长工照看', test: (s) => s.assets.land >= 100 },
  { id: 'shop', group: '家业', title: '临街掌柜', desc: '有一间门面', test: (s) => (s.assets.shops ?? 0) >= 1 },
  { id: 'shop_lv', group: '家业', title: '老字号东家', desc: '门面扩建到“老字号”', test: (s) => (s.assets.shopLevel ?? 1) >= 2 },
  { id: 'shop12', group: '家业', title: '半条街', desc: '门面有 12 间', test: (s) => (s.assets.shops ?? 0) >= 12 },
  { id: 'bank', group: '家业', title: '钱庄大户', desc: '存款够一家人吃用好几年', test: (s) => (s.assets.bank ?? 0) / factor(s) >= 100 },
  { id: 'rich', group: '家业', title: '富甲一方', desc: '家底折合晚清 3000 两', test: (s) => wealth(s) >= 3000 },
  { id: 'staff', group: '家业', title: '仆从满院', desc: '同时雇着 10 个人', test: (s) => staff(s) >= 10 },
  { id: 'grand', group: '人丁', title: '三代同堂', desc: '家里同时住着三辈人', test: (s) => roofGens(s) >= 3 },
  { id: 'great', group: '人丁', title: '四世同堂', desc: '家里同时住着四辈人', test: (s) => roofGens(s) >= 4 },
  { id: 'crowd', group: '人丁', title: '人丁兴旺', desc: '在世的族人有 30 位', test: (s) => alive(s).length >= 30 },
  { id: 'clan', group: '人丁', title: '枝繁叶茂', desc: '在世的族人有 80 位', test: (s) => alive(s).length >= 80 },
  { id: 'old', group: '人丁', title: '古稀老人', desc: '家里有人活过 70 岁', test: (s) => home(s).some((m) => ageOf(s, m) >= 70) },
  { id: 'older', group: '人丁', title: '耄耋高寿', desc: '家里有人活过 90 岁', test: (s) => home(s).some((m) => ageOf(s, m) >= 90) },
  { id: 'deg1', group: '功名', title: '头巾在首', desc: '家里有人得了功名：举荐、乡贡或秀才', test: (s) => any(s, (m) => (m.deg?.lv ?? 0) >= 1) },
  { id: 'deg3', group: '功名', title: '金榜题名', desc: '家里出一位进士', test: (s) => any(s, (m) => (m.deg?.lv ?? 0) >= 3) },
  { id: 'guan', group: '功名', title: '吃上官粮', desc: '家里有人做官', test: (s) => any(s, (m) => m.job === 'guan') },
  { id: 'post3', group: '功名', title: '位列朝堂', desc: '家里有人做到京官（宋以前叫朝官）', test: (s) => any(s, (m) => m.job === 'guan' && (m.post ?? 0) >= 3) },
  { id: 'guan3', group: '功名', title: '三代为官', desc: '出过三位做官的当家人', test: (s) => officialsOf(s) >= 3 },
  { id: 'gate', group: '功名', title: '门第极盛', desc: '门第到最高一等', test: (s) => rankOn(s) && rankOf(s) >= RANK_MAX },
  { id: 'neighbor', group: '名望', title: '邻里交好', desc: '最熟的四家街坊平均好感到 65', test: (s) => close(s) >= 65 },
  { id: 'rep', group: '名望', title: '有口皆碑', desc: '名声满 100', test: (s) => s.rep >= 100 },
  { id: 'work', group: '名望', title: '替族里办事', desc: '办起一样族产', test: (s) => works(s).some((x) => x >= 1) },
  { id: 'works', group: '名望', title: '泽被乡里', desc: '四样族产都办到三级', test: (s) => works(s).filter((x) => x >= 3).length >= 4 },
  { id: 'wish', group: '名望', title: '心愿已遂', desc: '有当家人了却了平生所愿', test: (s) => (s.vowsDone ?? 0) > 0 || s.wishes.some((w) => w.done) },
  { id: 'heirloom', group: '传承', title: '传世宝物', desc: '传家宝有 3 件', test: (s) => s.heirlooms.length >= 3 },
  { id: 'style', group: '传承', title: '家风已成', desc: '同时立着四样家风', test: (s) => s.houseStyles.length >= 4 },
  { id: 'gen4', group: '传承', title: '四代相传', desc: '传到第 4 代当家人', test: (s) => totalGen(s) >= 4 },
  { id: 'gen20', group: '传承', title: '二十代人', desc: '从始祖算起，传到第 20 代', test: (s) => totalGen(s) >= 20 },
  { id: 'gen50', group: '传承', title: '五十代人', desc: '从始祖算起，传到第 50 代', test: (s) => totalGen(s) >= 50 },
  { id: 'y500', group: '传承', title: '五百年人家', desc: '这个家走过 500 年', test: (s) => s.year - startOf(s) >= 500 },
  { id: 'y1000', group: '传承', title: '千年人家', desc: '这个家走过 1000 年', test: (s) => s.year - startOf(s) >= 1000 },
  { id: 'moved', group: '传承', title: '异乡重立', desc: '离开旧地之后，在新地方又传了一代', test: (s) => !!s.oldBooks?.length && s.gen >= 2 },
  { id: 'roots', group: '传承', title: '认祖寻根', desc: '离开以后，又回老家对上了谱', test: (s) => !!s.towns?.some((t) => t.seen) },
  { id: 'move3', group: '传承', title: '四海为家', desc: '先后离开过三个地方', test: (s) => (s.oldBooks?.length ?? 0) >= 3 },
  { id: 'natural', group: '人丁', title: '骨肉归宗', desc: '接回一个没上家谱的孩子', test: (s) => any(s, (m) => !!m.natural) },
  { id: 'reform', group: '传承', title: '浪子回头', desc: '替上了瘾的家人戒掉', test: (s) => any(s, (m) => m.alive && m.reformed === true && (m.habit ?? 0) < HOOKED) },
];

/** 年底盘一遍，返回今年头一回做到的。旧存档第一次盘时，以前就做到的只补记，不当新鲜事说 */
export function stampFeats(s: GameState): Feat[] {
  const late = !s.feats && s.stats.yearsPlayed > 0;
  const had = (s.feats ??= {});
  const fresh = FEATS.filter((x) => had[x.id] === undefined && x.test(s));
  for (const x of fresh) had[x.id] = s.year;
  return late ? [] : fresh;
}
export interface AchievementItem extends Feat { done: boolean; year?: number }
export const familyAchievementsOf = (s: GameState): AchievementItem[] =>
  FEATS.map((x) => ({ ...x, year: s.feats?.[x.id], done: s.feats?.[x.id] !== undefined || x.test(s) }));
