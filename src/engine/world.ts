import type { Fx, Sex, TalentKey } from './types';
import { ANCIENT_ERAS, ANCIENT_HEIRLOOMS, ANCIENT_JOBS, ANCIENT_NEWS, JOB_NEED } from './ancient';

/** 公元元年。历史上没有公元 0 年，公元前 1 年之后就是公元 1 年 */
export const START_YEAR = 1;
/** 近代的起点：往前按朝代分段，往后每十年一档 */
export const MODERN_YEAR = 1840;
export const END_YEAR = 2026;

export interface Era {
  y: number; // 十年档起点
  tag: string; // 世道
  idx: number; // 生活成本指数
  marriage: string;
  news: string; // 县城纪事 / 年度观感
  price: string; // 当年最敏感的物价
  thing: string; // 家里最常见的物件
  school: string;
  novelty: string; // 当年冒出来的新鲜事
  neighbor: string; // 街坊求助的由头
  food: string;
  tough: boolean; // 世道艰难（死亡率修正）
  mort: number;
}

const E = (y: number, tag: string, idx: number, marriage: string, news: string, price: string, thing: string, school: string, novelty: string, neighbor: string, food: string, mort = 1): Era => ({ y, tag, idx, marriage, news, price, thing, school, novelty, neighbor, food, tough: mort > 1, mort });

/** 世界时钟表：1840 年起 19 个十年档 */
export const ERAS: Era[] = [
  E(1840, '晚清·乱世初开', 100, '父母之命，媒妁之言', '通商洋货进了街', '米价', '油灯', '私塾', '街上多了洋火和洋布', '想借钱给孩子抓药', '糙米粥'),
  E(1850, '战乱·灾年', 112, '早婚常见', '外头在打仗，粮道时断', '米价', '陶罐', '私塾', '逃难的人在码头歇脚', '粮缸见底，来借半斗米', '野菜糊', 1.5),
  E(1860, '战后·洋货进街', 108, '媒人牵线，看门第', '洋货铺开张', '布价', '洋布', '私塾', '街上第一家洋货铺', '想借本钱进一批洋货', '白米饭'),
  E(1870, '洋务·电报入县', 105, '媒人牵线，看门第', '电报局挂牌', '丝价', '座钟', '私塾', '电线杆立到了街口', '想让孩子去电报局当差，借点打点钱', '年糕'),
  E(1880, '新学·排字', 104, '开始“相看”', '街角有了排字铺', '纸价', '洋灯', '蒙馆', '照相馆的洋人来了', '想送孩子去新学堂，缺学费', '糕点'),
  E(1890, '清末·新政', 112, '相看', '报纸每天一份进县', '盐价', '挂钟', '新学堂', '铁路勘线的人住进客栈', '铺子周转，借三个月', '洋饼干', 1.1),
  E(1900, '新政·巡警', 120, '相看＋自由恋爱萌芽', '巡警上街，剪辫子的越来越多', '煤油价', '自鸣钟', '新学堂', '街上跑起了第一辆脚踏车', '孩子上学堂，缺一身新衣', '煤油灯下的夜宵'),
  E(1910, '民国初年', 132, '新式婚礼', '县里换了旗，邮差骑车送信', '米价', '留声机', '小学堂', '邮局开了，写信成了时兴事', '想合伙开铺，差一点本钱', '洋面包'),
  E(1920, '民国·摩登', 150, '自由恋爱', '照相馆橱窗里挂满了新娘照', '布价', '收音机', '小学', '电影院放起了活动影戏', '儿子要去省城念书，路费不够', '咖啡与蛋糕', 0.95),
  E(1930, '动荡', 158, '自由恋爱＋新式婚礼', '街上贴满了告示，铺面时开时关', '米价', '电话机', '小学', '电话接进了县衙', '货压在手里，想借钱周转', '杂粮饼', 1.2),
  E(1940, '战火', 260, '一切从简', '战火封路，物价一天一个样', '米价', '防空洞里的油灯', '逃难学校', '逃难的人挤满了祠堂', '一家老小断了粮，来借米', '糠菜团', 2.2),
  E(1950, '建设年代', 120, '单位介绍、双职工', '供销社开张，粮票发到了户', '粮票', '缝纫机', '小学', '街上办起了合作社', '单位分房，想借点钱添家具', '玉米糊', 0.85),
  E(1960, '集体', 118, '单位介绍', '大喇叭每天早晚响', '粮票', '自行车', '小学', '电影放映员下乡', '家里孩子多，吃不饱', '红薯干', 1.15),
  E(1970, '集体末段', 126, '介绍人', '街上办起了机修社', '布票', '手表', '中学', '街口有了第一台电视机', '想给儿子娶亲，缺彩礼', '凭票的肉', 0.8),
  E(1980, '改革开放', 160, '介绍人＋三转一响', '街边摆起了个体摊位', '电器价', '黑白电视', '中学', '录像厅开门了', '想做点小生意，缺本钱', '街边的炒粉', 0.6),
  E(1990, '下海潮', 250, '相亲角开始出现', '有人辞了铁饭碗下海', '房价', '彩电', '中学', '街上多了打工回乡的人', '厂子倒了，想借钱做买卖', '快餐', 0.5),
  E(2000, '城市化', 320, '相亲角、婚恋网站', '县城在拆旧街盖新楼', '房价', '电脑', '中学', '网吧开到了街口', '想贷款买房，差首付', '外卖', 0.45),
  E(2010, '移动互联网', 420, '婚恋 App', '快递车塞满了街', '房价', '智能手机', '中学', '扫码支付一夜之间普及', '孩子补习班学费涨了', '手机点单', 0.42),
  E(2020, '当代', 520, '自由恋爱、相亲角并存', '直播卖货、社区团购', '房价', '平板电脑', '中学', '街上跑满了外卖电动车', '想转行做电商，需要启动资金', '预制菜', 0.4),
];

/** 从公元元年起的全部世道：前面按朝代，后面按十年 */
export const ALL_ERAS: Era[] = [...ANCIENT_ERAS.map((x) => E(...x)), ...ERAS];

export const eraOf = (year: number): Era => {
  let e = ALL_ERAS[0];
  for (const x of ALL_ERAS) {
    if (year < x.y) break;
    e = x;
  }
  return e;
};
/** 年份的写法：古代的年份带上“公元”，免得和“几年”混起来 */
export const yearName = (year: number): string => (year === 1 ? '公元元年' : year < 1000 ? `公元${year}年` : `${year}年`);
export const decadeOf = (year: number): string => `${Math.floor(year / 10) * 10}s`;

/** 生活成本系数：1840=1。年内线性插值，1950 换币制处不插值 */
export function costFactor(year: number): number {
  if (year < MODERN_YEAR) return eraOf(year).idx / 100;
  const i = ERAS.findIndex((e) => e.y === Math.floor(year / 10) * 10);
  const e = ERAS[Math.max(0, i)];
  const n = ERAS[i + 1];
  if (!n || n.y === 1950) return e.idx / 100;
  const t = (year - e.y) / 10;
  return (e.idx + (n.idx - e.idx) * t) / 100;
}

/** 十年档每个档 6–8 张年代卡的世道条目 */
export const NEWS: Record<number, string> = {
  ...ANCIENT_NEWS,
  1840: '通商洋货进街', 1872: '电报局挂牌', 1905: '新学堂开学', 1923: '照相馆开业', 1938: '战火封路', 1952: '供销社开张',
  1978: '恢复高考', 1984: '录像厅开门', 1992: '有人下海', 2001: '网吧开到街口', 2010: '快递进县', 2020: '直播卖货',
};

export interface Palette { name: string; from: number; to: number; c: [string, string, string, string, string] }
export const PALETTES: Palette[] = [
  { name: '漆器', from: 1, to: 219, c: ['#1F1310', '#6B2A20', '#B5673A', '#DDB98A', '#F2E6CF'] },
  { name: '青瓷', from: 220, to: 617, c: ['#1B2622', '#3E5A50', '#85A08F', '#C8D3BE', '#EEEDDD'] },
  { name: '三彩', from: 618, to: 959, c: ['#2A1C12', '#7A4218', '#C98A34', '#E3CB8C', '#F6EED8'] },
  { name: '天青', from: 960, to: 1367, c: ['#1C2A30', '#41606B', '#86A7AC', '#C9DAD6', '#F2EFE4'] },
  { name: '青花', from: 1368, to: 1839, c: ['#16233D', '#2F4A7A', '#7C98BD', '#C9D6E4', '#F3F0E6'] },
  { name: '烟土', from: 1840, to: 1869, c: ['#241A14', '#5E3B22', '#A06A3C', '#D2B180', '#EFE2C4'] },
  { name: '靛蓝', from: 1870, to: 1899, c: ['#172633', '#2E4B63', '#6A8CA3', '#C2D2DB', '#F1EADB'] },
  { name: '海报', from: 1900, to: 1929, c: ['#2A1A2E', '#8C2F3C', '#D18B2E', '#E9CB8E', '#F5EEE2'] },
  { name: '战火', from: 1930, to: 1949, c: ['#1D1D1F', '#4A4039', '#8A7A63', '#C9BBA2', '#E8DFCF'] },
  { name: '搪瓷', from: 1950, to: 1978, c: ['#1E3832', '#40695A', '#C6D4C5', '#E9E4D4', '#B03A2E'] },
  { name: '暖黄', from: 1979, to: 2009, c: ['#2B1E12', '#7C4E1C', '#E2A53A', '#F3D58C', '#F8EDD2'] },
  { name: '霓虹', from: 2010, to: 2026, c: ['#0F1318', '#283442', '#E9EEF3', '#5AD1C8', '#FF6B57'] },
];
export const paletteOf = (year: number): Palette => PALETTES.find((p) => year >= p.from && year <= p.to) ?? PALETTES[year > END_YEAR ? PALETTES.length - 1 : 0];

export interface Job { id: string; name: string; from: number; to: number; sex: 'all' | 'f' | number; base: number; talent: TalentKey }
const J = (id: string, name: string, from: number, to: number, sex: Job['sex'], base: number, talent: TalentKey): Job => ({ id, name, from, to, sex, base, talent });
/** 职业：sex 为数字表示该年起女性可从事（此前只收男性）；'f' 为女性职业 */
export const JOBS: Job[] = [
  ...ANCIENT_JOBS.map((x) => J(...x)),
  J('huolang', '货郎', 960, 1979, 1900, 8, 'social'),
  J('chuangong', '船工', 1, 1969, 1930, 9, 'body'),
  J('xutu', '铺面学徒', 1, 1949, 'all', 6, 'craft'),
  J('langzhong', '郎中', 960, 1949, 1900, 12, 'read'),
  J('sishu', '教书先生', 1, 1904, 1890, 10, 'read'),
  J('xiuniang', '绣坊绣娘', 618, 1969, 'f', 8, 'craft'),
  J('chalou', '茶楼帮工', 960, 1979, 'all', 7, 'social'),
  J('jiesheng', '接生婆', 1, 1959, 'f', 9, 'social'),
  J('meipo', '媒婆', 1, 1969, 'f', 9, 'social'),
  J('zhangfang', '账房', 1400, 1919, 1900, 11, 'calc'),
  J('rangfang', '染坊工', 1, 1969, 'all', 7, 'craft'),
  J('maiban', '洋行买办', 1860, 1949, 1920, 20, 'social'),
  J('fanyi', '翻译', 1865, 2026, 1910, 16, 'read'),
  J('dianbao', '电报生', 1870, 1949, 1900, 11, 'read'),
  J('sishang', '丝商', 1870, 1939, 1920, 18, 'calc'),
  J('qianzhuang', '钱庄账房', 1875, 1949, 1920, 16, 'calc'),
  J('paizi', '排字工', 1880, 1989, 'all', 9, 'craft'),
  J('jiaoxi', '学堂教习', 1885, 1949, 'all', 10, 'read'),
  J('zhaoxiang', '照相馆师傅', 1890, 1989, 'all', 11, 'craft'),
  J('jizhe', '报纸编辑·记者', 1890, 2026, 1910, 12, 'read'),
  J('xiyi', '西医', 1895, 2026, 1905, 22, 'read'),
  J('tielu', '铁路工人', 1895, 1999, 1950, 10, 'body'),
  J('xunjing', '巡警', 1900, 2026, 1960, 11, 'body'),
  J('huli', '护士', 1905, 2026, 'f', 9, 'social'),
  J('siji', '司机', 1910, 2026, 1950, 12, 'body'),
  J('fangying', '放映员', 1920, 2005, 'all', 9, 'craft'),
  J('kuaiji', '会计', 1920, 2026, 'all', 12, 'calc'),
  J('jishi', '实业技师·技术员', 1920, 2026, 1940, 15, 'craft'),
  J('gongren', '工厂技工·工人', 1930, 2005, 'all', 11, 'craft'),
  J('gongxiao', '供销社营业员', 1950, 1989, 'all', 9, 'social'),
  J('jiaoshi', '教师', 1950, 2026, 'all', 10, 'read'),
  J('xiangyi', '乡村医生', 1960, 2026, 'all', 10, 'body'),
  J('xiuli', '修理工', 1970, 2026, 1980, 11, 'craft'),
  J('getihu', '个体户', 1980, 2026, 'all', 18, 'social'),
  J('waimao', '外贸业务员', 1980, 2026, 'all', 20, 'social'),
  J('changzhang', '厂长', 1990, 2026, 'all', 28, 'calc'),
  J('chengxuyuan', '程序员', 1990, 2026, 'all', 24, 'read'),
  J('dagong', '打工者', 1990, 2026, 'all', 10, 'body'),
  J('wangdian', '网店店主', 2000, 2026, 'all', 18, 'calc'),
  J('zhongjie', '房产中介', 2000, 2026, 'all', 17, 'social'),
  J('kuaidi', '快递员', 2005, 2026, 'all', 12, 'body'),
  J('wangyue', '网约车司机', 2010, 2026, 'all', 13, 'body'),
  J('zhubo', '主播', 2010, 2026, 'all', 20, 'social'),
  J('sheji', '设计师', 2010, 2026, 'all', 22, 'craft'),
  J('dianshang', '电商运营', 2020, 2026, 'all', 24, 'calc'),
  J('aixun', 'AI 训练师', 2020, 2026, 'all', 22, 'read'),
  J('tuanzhang', '社区团购团长', 2020, 2026, 'all', 14, 'social'),
];
export const FALLBACK_JOB: Job = J('duangong', '短工', 1, 2026, 'all', 5, 'body');
export const jobById = (id: string | null): Job | null => (id ? JOBS.find((j) => j.id === id) ?? (id === FALLBACK_JOB.id ? FALLBACK_JOB : null) : null);
export const jobOpen = (j: Job, year: number, sex: Sex): boolean => year >= j.from && year <= j.to && (j.sex === 'all' ? true : j.sex === 'f' ? sex === 'f' : sex === 'm' || year >= j.sex);
export const jobsFor = (year: number, sex: Sex, edu = 99): Job[] => JOBS.filter((j) => jobOpen(j, year, sex) && edu >= (JOB_NEED[j.id] ?? 0));
export const jobLevel = (years: number): number => (years < 5 ? 1 : years < 15 ? 2 : 3);
export const LEVEL_NAME = ['', '初级', '熟手', '师傅'];

export interface HeirloomDef { id: string; name: string; from: number; to: number; desc: string; effect: Fx; base: number }
export const HEIRLOOMS: HeirloomDef[] = [
  ...ANCIENT_HEIRLOOMS.map(([id, name, from, to, desc, effect, base]) => ({ id, name, from, to, desc, effect, base })),
  { id: 'jiaozi', name: '木匠刨子', from: 1, to: 1989, desc: '刨过三代人的门窗，刃口还亮。', effect: { incomePct: 4 }, base: 6 },
  { id: 'suanpan', name: '紫檀算盘', from: 1400, to: 2026, desc: '珠子被磨得油亮，响起来像下雨。', effect: { incomePct: 5 }, base: 8 },
  { id: 'yandai', name: '铜烟袋', from: 1600, to: 1979, desc: '祖父抽了一辈子，铜锅上有一道牙印。', effect: { fam: 1 }, base: 3 },
  { id: 'xiubeng', name: '绣花绷子', from: 618, to: 1969, desc: '绷子上还绷着一幅没绣完的鸳鸯。', effect: { incomePct: 3 }, base: 4 },
  { id: 'yaonian', name: '祖传药碾', from: 1, to: 1989, desc: '碾过的药，救过半条街的人。', effect: { fam: 2 }, base: 7 },
  { id: 'zupu', name: '族谱抄本', from: 1, to: 2026, desc: '一页一页，记着谁是谁的谁。', effect: { rep: 3 }, base: 2 },
  { id: 'huaibiao', name: '怀表', from: 1890, to: 1969, desc: '洋行买来的，走时差不了一分钟。', effect: { incomePct: 4 }, base: 14 },
  { id: 'zhaoxiangji', name: '老式照相机', from: 1900, to: 1989, desc: '皮腔已经发脆，里面还夹着半卷底片。', effect: { rep: 2, incomePct: 2 }, base: 12 },
  { id: 'fengrenji', name: '缝纫机', from: 1920, to: 1999, desc: '“蝴蝶牌”，一家人的衣裳都是它踩出来的。', effect: { incomePct: 4 }, base: 15 },
  { id: 'zixingche', name: '永久牌自行车', from: 1930, to: 2009, desc: '大梁上有一道漆，是第一次载新娘子时蹭的。', effect: { incomePct: 3 }, base: 14 },
  { id: 'shoubiao', name: '上海牌手表', from: 1950, to: 2026, desc: '三转一响里最难攒的一件。', effect: { rep: 2 }, base: 12 },
  { id: 'shouyinji', name: '收音机', from: 1920, to: 1999, desc: '拧开就是《新闻和报纸摘要》。', effect: { rep: 1, fam: 1 }, base: 9 },
  { id: 'cikou', name: '搪瓷缸', from: 1950, to: 2026, desc: '“劳动模范”四个红字已经磨掉了半边。', effect: { fam: 1 }, base: 2 },
  { id: 'menpai', name: '老门牌', from: 1, to: 2026, desc: '钉在祖宅大门上，门牌号换了三回。', effect: { rep: 3 }, base: 3 },
  { id: 'dianshi', name: '黑白电视机', from: 1970, to: 2009, desc: '街坊都曾挤在你家门口看过《霍元甲》。', effect: { rep: 3 }, base: 15 },
  { id: 'jingkuang', name: '文凭镜框', from: 1900, to: 2026, desc: '里面是家里第一张文凭。', effect: { rep: 2, incomePct: 2 }, base: 5 },
  { id: 'zhangben', name: '老账本', from: 1, to: 2026, desc: '一笔一笔，谁欠谁，写得明明白白。', effect: { incomePct: 3 }, base: 3 },
  { id: 'yinsuo', name: '银锁', from: 960, to: 1979, desc: '孩子满月时锁在脖子上的，传了几代。', effect: { fam: 1, rep: 1 }, base: 10 },
  { id: 'yuzhuo', name: '玉镯', from: 1, to: 2026, desc: '婆婆传给媳妇的，换过三个锦盒。', effect: { rep: 2 }, base: 20 },
  { id: 'jiashuxia', name: '家书匣', from: 1900, to: 2026, desc: '匣里一叠叠信，邮戳一个比一个新。', effect: { fam: 1, rep: 1 }, base: 2 },
  { id: 'cunzhe', name: '旧存折', from: 1980, to: 2026, desc: '最后一笔存款停在了一九九一年。', effect: { incomePct: 2 }, base: 6 },
];

export interface StyleDef { name: string; desc: string; living?: number; income?: number; edu?: number; rep?: number; favor?: number }
export const STYLES: StyleDef[] = [
  { name: '耕读传家', desc: '孩子读书事半功倍', edu: 1 },
  { name: '精打细算', desc: '日常开销减一成五', living: -0.15 },
  { name: '和气生财', desc: '做生意更顺，名声常有人帮', income: 0.05, rep: 1 },
  { name: '乐善好施', desc: '名声涨得快，也容易被人求', rep: 2 },
  { name: '敢闯敢拼', desc: '收入起伏更大，但机会多', income: 0.08 },
  { name: '手艺传家', desc: '行当越做越熟', income: 0.06 },
  { name: '勤俭持家', desc: '开销减一成', living: -0.1 },
  { name: '诚信为本', desc: '人情账不容易断', favor: 1, rep: 1 },
  { name: '重情重义', desc: '家人间走得近，外人也肯帮', favor: 1, rep: 1 },
  { name: '书香门第', desc: '孩子读书更好，教书挣钱更多', edu: 2, income: 0.03 },
];
export const styleDef = (name: string): StyleDef | undefined => STYLES.find((s) => s.name === name);

export const HOUSES = ['祖宅三间', '临街铺面楼', '带天井的老屋', '二进院落', '砖瓦平房', '洋式小楼', '石库门里弄', '单位宿舍', '筒子楼两间', '自建二层楼', '单元楼房', '电梯房', '新城公寓', '旧改回迁房', '书香宅院', '三进官宅'];
/** 民国以前士人家的宅院，比寻常人家大；数字是第几等 */
export const SCHOLAR_HOUSES: Record<string, number> = { 书香宅院: 1, 三进官宅: 2 };
export function houseFor(year: number, rich: number): string {
  const band = year < 1870 ? 0 : year < 1900 ? 1 : year < 1930 ? 2 : year < 1950 ? 3 : year < 1980 ? 4 : year < 2000 ? 5 : 6;
  const table: [string, string][] = [
    ['祖宅三间', '带天井的老屋'], ['临街铺面楼', '二进院落'], ['砖瓦平房', '洋式小楼'], ['石库门里弄', '砖瓦平房'], ['单位宿舍', '筒子楼两间'], ['自建二层楼', '单元楼房'], ['电梯房', rich >= 1 ? '旧改回迁房' : '新城公寓'],
  ];
  return table[band][rich >= 1 && band < 6 ? 1 : 0];
}

export const SURNAMES = ['周', '陈', '林', '黄', '吴', '郑', '许', '蔡', '徐', '沈', '何', '叶', '顾', '方', '谢', '江'];
const GIVEN_M: Record<number, string[]> = {
  3: ['安', '平', '广', '胜', '武', '延', '通', '汤', '融', '禹', '充', '向', '歆', '雄', '丰', '恢', '商', '章', '固', '超', '勇', '衡', '邕', '瑗', '寔', '密', '登', '嘉', '谦', '肃', '亮', '瑜', '权', '策', '逊', '抗', '羡', '预', '祥', '览', '导', '敦', '侃', '浩', '温', '冲', '坦', '恺', '绰', '珣', '玄', '石', '琰', '牢', '渊', '弘', '谌', '逵', '潜', '晔', '骏', '冰', '翼', '彬', '述', '舒', '昶', '畅', '钧', '基', '毅', '会', '艾', '尚', '晏', '弼', '咸', '秀', '籍', '康', '戎', '遵', '楷', '绍', '统', '靖', '协', '昭', '晃', '褒', '仁', '奉', '嵩', '淮', '泰'],
  4: ['仲文', '伯玉', '子昂', '景行', '元振', '思贤', '怀玉', '知章', '光羲', '承嗣', '令言', '处默', '文远', '德裕', '居易', '从简', '仲舒', '彦章', '审言', '守礼', '敬之', '延嗣', '继勋', '匡义', '怀信', '彦卿', '德昭', '惟吉', '从善', '仲淹', '希文', '子瞻', '师道', '观复', '与义', '去非', '致远', '汝霖', '彦博', '光弼', '安道', '介甫', '子固', '尧臣', '舜钦', '大年', '百药', '千里', '万顷', '三省', '九龄', '十朋', '天祥', '君宝', '应龙', '梦得', '必大', '成大', '师颜', '务观', '幼安', '同甫', '希孟', '若水', '如晦', '知白', '惟寅', '仲实', '伯生', '子昭', '士谦', '文卿', '元礼', '克明', '仁裕', '义方', '思齐', '彦深', '世隆', '崇义', '道济', '行俭', '弘道', '怀古', '孝先', '敬宗', '遵诲', '廷玉'],
  0: ['有田', '长根', '阿贵', '福生', '大有', '三郎', '永泰', '光宗', '来喜', '守仁', '德海', '文炳', '永昌', '兆祥', '宝贵', '金山', '启明', '万福', '双喜', '得胜', '世荣', '元亨', '怀仁', '天佑', '承业', '大海', '满仓', '树根', '长庚', '玉堂', '鸿志', '延年', '厚生', '广财', '成林', '银锁', '连升', '保田', '怀远', '春生', '根宝', '德旺', '用和', '同福'],
  1: ['建国', '志远', '学明', '耀华', '振邦', '国良', '永康', '海生', '家骏', '明德', '国强', '卫东', '伟民', '建华', '立新', '胜利', '跃进', '红兵', '志强', '德胜', '秉文', '宏图', '新民', '光明', '怀远', '为民', '树人', '长青', '春雷', '东升', '继业', '世昌', '福来', '玉林', '保国', '兴华', '金龙', '大伟', '小军', '文斌', '海涛', '雪松', '成才', '永刚'],
  2: ['子轩', '浩然', '俊杰', '宇航', '明哲', '嘉豪', '思远', '一鸣', '昊天', '博文', '锦程', '泽宇', '俊豪', '子墨', '梓睿', '承泽', '亦辰', '星河', '知远', '景行', '修远', '嘉树', '予安', '沐阳', '清和', '云帆', '亦扬', '正阳', '安宇', '弘毅', '书恒', '礼诚', '朗然', '屹然', '以诺', '柏舟', '逸飞', '晨曦', '乐知', '慕白', '怀瑾', '思齐', '尚文', '启航'],
};
const GIVEN_F: Record<number, string[]> = {
  3: ['娥', '姬', '嫣', '婉', '贞', '淑', '静', '姜', '嫱', '娴', '媛', '妍', '姝', '娟', '琰', '英', '华', '芳', '兰', '蕙', '芝', '芸', '桑', '罗', '绢', '素', '绮', '锦', '绫', '珠', '玉', '环', '珥', '瑛', '琼', '瑶', '璧', '佩', '荇', '葭', '薇', '蘋', '芷', '荷', '菱', '桃', '李', '棠', '梅', '杏', '燕', '莺', '鸾', '凤', '雀', '鸿', '月', '星', '云', '霞', '雪', '露', '春', '秋', '夏', '冬', '晓', '宁', '顺', '柔', '惠', '慧', '敏', '端', '庄', '懿', '徽', '容', '仪', '巧', '纤', '细', '小', '阿', '季', '孟', '仲'],
  4: ['秋娘', '采苹', '念奴', '红线', '五娘', '十一娘', '三娘', '七娘', '令娴', '令仪', '婉儿', '若昭', '若莘', '宜芬', '月华', '玉环', '文君', '飞燕', '师师', '盼盼', '小蛮', '樊素', '莺莺', '双成', '阿蛮', '真娘', '云英', '云容', '惠香', '素娥', '琼枝', '蕙娘', '芸娘', '淑真', '清照', '朝云', '琴操', '月娘', '秀娘', '丽华', '念娘', '小怜', '夜来', '采薇', '采蘩', '如意', '宝钗', '玉箫', '玉清', '金莲', '细君', '妙常', '妙音', '静婉', '贞娘', '顺娘', '寿娘', '胜娘', '福娘', '庆娘', '喜娘', '燕娘', '莲娘', '兰芝', '蕙兰', '巧娘', '锦娘', '罗敷', '桃叶', '桃根', '碧玉', '绿珠', '解愁', '灵芸', '灵犀', '舜华', '舜英', '静姝', '令姜', '道韫', '季兰', '玄机', '洪度', '宛若', '幼薇'],
  0: ['秀英', '阿桂', '招弟', '桂香', '春妹', '兰姑', '玉珍', '翠莲', '二妹', '福姑', '金花', '巧云', '月娥', '菊香', '银凤', '腊梅', '小翠', '大妞', '喜鹊', '素贞', '彩云', '杏花', '荷花', '凤仙', '满妹', '细妹', '香兰', '梅香', '瑞芳', '玉梅', '来娣', '盼弟', '引弟', '素云', '桂英', '双喜', '秋菊', '水莲', '春桃', '锦绣', '碧玉', '惠娘', '淑贞', '青莲'],
  1: ['淑芬', '丽华', '玉兰', '美玲', '秀珍', '惠芳', '素琴', '雅琴', '爱华', '桂芳', '红梅', '晓燕', '秀兰', '玉梅', '建华', '美英', '亚琴', '桂兰', '冬梅', '翠萍', '凤英', '月英', '小红', '春花', '兰芳', '晓红', '丽娟', '慧敏', '海燕', '艳红', '燕萍', '素芬', '玲玲', '彩霞', '金凤', '淑英', '瑞英', '雪梅', '丽君', '静芳', '芳芳', '娟子', '学琴', '宝珍'],
  2: ['欣怡', '佳琪', '梓涵', '雨桐', '诗涵', '梦琪', '婉清', '语嫣', '思琪', '依诺', '安然', '子琪', '诗雨', '可馨', '若汐', '雨萱', '梓萱', '亦菲', '紫涵', '语桐', '婉儿', '清妍', '子衿', '芷若', '念慈', '星晚', '知夏', '南乔', '映雪', '书瑶', '雅静', '晴川', '兮然', '沐晴', '亦欣', '安琪', '宛平', '嘉怡', '云舒', '以宁', '锦书', '悦然', '舒窈', '明玥'],
};
/** 汉晋多用单字名，唐宋起双字名多起来 */
export const nameBand = (year: number): number => (year < 420 ? 3 : year < 1368 ? 4 : year < 1920 ? 0 : year < 1990 ? 1 : 2);
export const GIVEN = { m: GIVEN_M, f: GIVEN_F };
export const SPOUSE_SURNAMES = ['王', '李', '张', '刘', '杨', '赵', '孙', '胡', '朱', '高', '马', '罗', '梁', '宋', '唐', '韩'];

export const TRAITS = ['勤快', '精明', '倔强', '温厚', '爱热闹', '寡言', '好强', '胆小', '仗义', '心细'];

/** 十二种结局，按判定先后排列；hint 是给玩家看的条件，和 game.ts 的 endingIdOf 对应 */
export const ENDING_DEFS: { id: string; title: string; hint: string }[] = [
  { id: 'duandai', title: '断了香火', hint: '家里再没有人能接班' },
  { id: 'piaoling', title: '半世飘零', hint: '收场时欠着重债，名声又低' },
  { id: 'dongshan', title: '东山再起', hint: '曾被债压垮，后来又攒下厚实家业' },
  { id: 'fujia', title: '富甲一方', hint: '家产做到全县数一数二' },
  { id: 'xiangyan', title: '香烟不绝', hint: '在世 40 人以上，现在这部家谱传到 8 代' },
  { id: 'shouyi', title: '手艺传家', hint: '接连四任当家人都做同一行' },
  { id: 'shuxiang', title: '书香门第', hint: '有“书香门第”家风，在世的读书人不少于 5 位' },
  { id: 'laozhai', title: '老宅春秋', hint: '修过祖宅、一直没卖，手里还有田' },
  { id: 'xinzhi', title: '新枝', hint: '收养过 4 个以上的孩子，至少 3 位在世' },
  { id: 'sanluo', title: '散落四方', hint: '在外的旁支达到 30 人' },
  { id: 'yijin', title: '衣锦还乡', hint: '名声 70 以上，家底殷实' },
  { id: 'pingfan', title: '平凡是福', hint: '平平安安过完该过的日子' },
];
