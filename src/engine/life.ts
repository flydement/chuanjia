import type { GameState, Member } from './types';
import { ageOf, factor, head, placeOf, startOf } from './state';
import { eraOf, yearName } from './world';

export type LifeStageId = 'childhood' | 'youth' | 'prime' | 'steward' | 'twilight';

export interface LifeStage {
  id: LifeStageId;
  name: string;
  range: string;
  min: number;
  max: number;
  motto: string;
}

export const LIFE_STAGES: readonly LifeStage[] = [
  { id: 'childhood', name: '幼年', range: '0–11岁', min: 0, max: 11, motto: '蒙学初开，依偎膝下' },
  { id: 'youth', name: '少年', range: '12–17岁', min: 12, max: 17, motto: '求学立志，初窥世事' },
  { id: 'prime', name: '成家立业', range: '18–39岁', min: 18, max: 39, motto: '成家立业，耕耘世间' },
  { id: 'steward', name: '壮年持家', range: '40–59岁', min: 40, max: 59, motto: '承前启后，守业传家' },
  { id: 'twilight', name: '暮年传薪', range: '60岁+', min: 60, max: 95, motto: '鬓霜话旧，托付家火' },
];

export function lifeStageOf(age: number): LifeStage {
  if (age <= 11) return LIFE_STAGES[0];
  if (age <= 17) return LIFE_STAGES[1];
  if (age <= 39) return LIFE_STAGES[2];
  if (age <= 59) return LIFE_STAGES[3];
  return LIFE_STAGES[4];
}

/** 当前人生阶段的进度（0–100） */
export function lifeStageProgress(age: number): number {
  const st = lifeStageOf(age);
  const span = Math.max(1, st.max - st.min);
  return Math.max(0, Math.min(100, Math.round(((age - st.min) / span) * 100)));
}

export interface SeasonBeat {
  id: 'spring' | 'summer' | 'autumn' | 'winter';
  label: string;
  short: string;
  whisper: string;
}

/** 一年四季的慢节奏节拍 */
export const SEASON_BEATS: readonly SeasonBeat[] = [
  { id: 'spring', label: '春·启岁', short: '启岁', whisper: '新芽初绽，且看今年世道' },
  { id: 'summer', label: '夏·安排', short: '安排', whisper: '日长风暖，斟酌家中几件事' },
  { id: 'autumn', label: '秋·世事', short: '世事', whisper: '风吹檐铃，时代浪潮敲门' },
  { id: 'winter', label: '冬·结岁', short: '结岁', whisper: '围炉夜话，盘算一年的得失' },
];

export const MONTH_NAMES: readonly string[] = [
  '正月', '二月', '三月', '四月', '五月', '六月',
  '七月', '八月', '九月', '十月', '冬月', '腊月',
];

export function monthNameOf(month: number): string {
  const m = Math.max(1, Math.min(12, Math.round(month)));
  return MONTH_NAMES[m - 1];
}

export function seasonOfMonth(month: number): { id: SeasonBeat['id']; name: string; tip: string } {
  const m = Math.max(1, Math.min(12, Math.round(month)));
  if (m <= 3) return { id: 'spring', name: '春', tip: '春回大地，宜谋生计、走动邻里' };
  if (m <= 6) return { id: 'summer', name: '夏', tip: '日长夏暖，宜钻研手艺、教导孩子' };
  if (m <= 9) return { id: 'autumn', name: '秋', tip: '秋高气爽，宜置办田产、寄信旁支' };
  return { id: 'winter', name: '冬', tip: '岁暮天寒，宜休养身心、备年结岁' };
}

export interface MonthFestival {
  name: string;
  bonusActs: string[];
  hint: string;
}

export const MONTH_FESTIVALS: Record<number, MonthFestival> = {
  1: { name: '新春拜年', bonusActs: ['social', 'neighbor'], hint: '走动人情 / 邻里串门享额外好感与名声' },
  3: { name: '清明祭祖', bonusActs: ['temple'], hint: '祭祖祈福额外涨名声与全家气色' },
  5: { name: '端午安康', bonusActs: ['rest', 'teach'], hint: '休养 / 教孩子获额外增益' },
  8: { name: '中秋团圆', bonusActs: ['letter', 'branch'], hint: '寄家书 / 走动旁支获额外人情或土仪' },
  10: { name: '秋收集市', bonusActs: ['market', 'work'], hint: '打理营生 / 赶集置办额外增收' },
  12: { name: '腊月备年', bonusActs: ['rest', 'write'], hint: '休养 / 记《传家簿》为来年攒福气' },
};

export function festivalOfMonth(month: number): MonthFestival | null {
  return MONTH_FESTIVALS[Math.max(1, Math.min(12, Math.round(month)))] ?? null;
}

export function seasonWhisperOf(year: number, phase: 'plan' | 'cards' | 'summary', month = 1, place = '清溪县'): string {
  const e = eraOf(year);
  if (phase === 'cards') return `风吹过${place}，${e.tag}，一桩世事等着你定夺。`;
  if (phase === 'summary') return `岁末围炉，${yearName(year)}的光阴落进传家簿里。`;
  const se = seasonOfMonth(month);
  const f = festivalOfMonth(month);
  return f ? `${monthNameOf(month)}（${se.name}）· ${f.name}：${f.hint}。` : `${monthNameOf(month)}（${se.name}）· ${se.tip}。`;
}

/** 时代浪潮分区（用于角色立绘与家族年表分期） */
export type EraBucket = 'han' | 'jin' | 'tang' | 'song' | 'ming' | 'qing' | 'republic' | 'midcentury' | 'contemporary';

export interface EraBucketInfo {
  id: EraBucket;
  label: string;
  years: string;
  from: number;
  to: number;
  tide: string;
}

export const ERA_BUCKETS: readonly EraBucketInfo[] = [
  { id: 'han', label: '两汉岁月', years: '公元元年–219', from: 1, to: 219, tide: '编户齐民，春耕秋敛，简牍上刻下祖宗的名字' },
  { id: 'jin', label: '魏晋南北朝', years: '220–588', from: 220, to: 588, tide: '衣冠南渡，坞堡与寺塔之间，讨一口安稳饭' },
  { id: 'tang', label: '隋唐五代', years: '589–959', from: 589, to: 959, tide: '科举开了寒门，盛世之后又是离乱' },
  { id: 'song', label: '宋元市井', years: '960–1367', from: 960, to: 1367, tide: '夜市通明，海船远去，北人又一次南来' },
  { id: 'ming', label: '大明田舍', years: '1368–1643', from: 1368, to: 1643, tide: '户帖、里甲、织机声，银子慢慢流进村里' },
  { id: 'qing', label: '清时旧岁', years: '1644–1911', from: 1644, to: 1911, tide: '青砖黛瓦，祖业耕读，洋务与新政悄然叩门' },
  { id: 'republic', label: '民国风云', years: '1912–1949', from: 1912, to: 1949, tide: '新旧交锋，学堂与商号并立，家书抵万金' },
  { id: 'midcentury', label: '建设岁月', years: '1950–1978', from: 1950, to: 1978, tide: '集体奔忙，票证与院落烟火，熬过风雪守家灯' },
  { id: 'contemporary', label: '时代新潮', years: '1979–2026', from: 1979, to: 2026, tide: '高考下海，楼宇拔地，家族在变迁中寻找归处' },
];

export function eraBucketOf(year: number): EraBucketInfo {
  return [...ERA_BUCKETS].reverse().find((b) => year >= b.from) ?? ERA_BUCKETS[0];
}

/** 家风 → 家训，键与 world.ts 的 STYLES 一一对应 */
const STYLE_MOTTO: Record<string, string> = {
  耕读传家: '晴耕雨读守本心',
  精打细算: '算盘打得响，日子过得长',
  和气生财: '和气迎人，生意自来',
  乐善好施: '德厚自能载物',
  敢闯敢拼: '风浪里自撑船',
  手艺传家: '一艺在身，走遍天下',
  勤俭持家: '一粥一饭念来处',
  诚信为本: '诚信行万里',
  重情重义: '守望相助暖',
  书香门第: '诗书继世长',
};
/** 还没凝成家风时，按做得最多的一类事给家训；键是 styleCount 里的计数名 */
const COUNT_MOTTO: Record<string, string> = {
  study: '诗书继世长', thrift: '勤俭持家久', work: '勤俭持家久', social: '和气待人宽', charity: '守望相助暖',
  risk: '敢为人先闯', craft: '手艺不负人', honest: '诚信经营稳', family: '一家和气万事兴',
};

/** 依据家风与世代提炼家训 */
export function familyMottoOf(s: GameState): string {
  for (const st of s.houseStyles) {
    if (STYLE_MOTTO[st]) return STYLE_MOTTO[st];
  }
  const top = Object.entries(s.styleCount ?? {}).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] >= 2 && COUNT_MOTTO[top[0]]) return COUNT_MOTTO[top[0]];
  if (s.gen >= 4) return '代代相传不断火';
  if (s.gen >= 2) return '承前启后守家风';
  return '慢慢过日子，把根留住';
}

/** 家族传承跨度摘要 */
export function legacySpanOf(s: GameState): { startYear: number; currentYear: number; years: number; head: Member; stage: LifeStage; progress: number; era: EraBucketInfo; motto: string } {
  const h = head(s);
  const age = ageOf(s, h);
  const startYear = startOf(s);
  return {
    startYear,
    currentYear: s.year,
    years: Math.max(0, s.year - startYear),
    head: h,
    stage: lifeStageOf(age),
    progress: lifeStageProgress(age),
    era: eraBucketOf(s.year),
    motto: familyMottoOf(s),
  };
}

/** 家族门楣评级；钱按当年物价折回 1840 年算，不让通胀白送“百年世家” */
export function familyStandingOf(s: GameState): { title: string; score: number } {
  const net = (s.assets.cash + (s.assets.bank ?? 0) - s.assets.debt) / factor(s) / 10
    + s.assets.land * 3
    + (s.assets.shops ?? 0) * 8 * (s.assets.shopLevel ?? 1)
    + (s.assets.houseOwned ? 15 : 0);
  const score = Math.round(net + s.rep * 0.6 + Math.min(8, s.gen) * 12 + s.heirlooms.length * 4 + s.houseStyles.length * 6);
  if (score >= 160) return { title: '百年世家', score };
  if (score >= 100) return { title: `${placeOf(s).replace(/[县口]$/, '')}望族`, score };
  if (score >= 55) return { title: '殷实中户', score };
  if (score >= 25) return { title: '温饱小户', score };
  return { title: '清贫人家', score };
}

export interface AchievementItem { id: string; title: string; desc: string; done: boolean }
export function familyAchievementsOf(s: GameState): AchievementItem[] {
  const nbs = s.neighbors ?? [];
  const avgRel = nbs.length ? nbs.reduce((sum, x) => sum + x.relation, 0) / nbs.length : 0;
  return [
    { id: 'house', title: '置业安家', desc: '购置并搬入自购宅院', done: !!s.assets.houseOwned },
    { id: 'land', title: '有产人家', desc: '农田达到 5 亩', done: s.assets.land >= 5 },
    { id: 'shop', title: '临街掌柜', desc: '拥有商铺门面', done: (s.assets.shops ?? 0) >= 1 },
    { id: 'shop_lv', title: '老字号东家', desc: '商铺扩建至「老字号」或以上', done: (s.assets.shopLevel ?? 1) >= 2 },
    { id: 'bank', title: '钱庄大户', desc: '存款够一家人吃用好几年（折晚清 100 两）', done: (s.assets.bank ?? 0) / factor(s) >= 100 },
    { id: 'heirloom', title: '传世宝物', desc: '传家宝达到 3 件', done: s.heirlooms.length >= 3 },
    { id: 'gen4', title: '四世同堂', desc: '传至第 4 代当家', done: s.gen >= 4 },
    { id: 'neighbor', title: '邻里交好', desc: '街坊平均好感 ≥ 65', done: avgRel >= 65 },
    { id: 'wish', title: '心愿已遂', desc: '完成至少 1 桩心愿', done: s.wishes.some((w) => w.done) },
  ];
}
