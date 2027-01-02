import { descendants } from './cards_era';
import { harvestOf } from './harvest';
import { staffOf, staffOpen, type StaffId } from './staff';
import { actor, ageOf, factor, head } from './state';
import type { Card, CardAlt, Fx, GameState, Member, Opt, TalentKey } from './types';

/** 土匪、天灾，和家里雇工的事 */
const O = (label: string, fx: Fx, r: string): Opt => ({ label, fx, r });
const L = (label: string, p: number, key: TalentKey | undefined, good: [Fx, string], bad: [Fx, string], guard = false): Opt =>
  ({ label, fx: {}, luck: { p, key, guard, good: { fx: good[0], r: good[1] }, bad: { fx: bad[0], r: bad[1] } } });
type W = (s: GameState) => boolean;
interface More { when?: W; cast?: (s: GameState) => Member[]; alts?: CardAlt[]; odds?: (s: GameState) => number }

export const PERIL_CARDS: Card[] = [];
const c = (tag: string, id: string, [a, b]: [number, number], weight: number, title: string, text: string, options: Opt[], more: More = {}): void => {
  PERIL_CARDS.push({
    span: [a, b], id: `p_${id}`, kind: 'gen', decade: tag, tags: [tag], weight, title, text, options, cast: more.cast, alts: more.alts, odds: more.odds,
    when: (s) => s.year >= a && s.year <= b && (!more.when || more.when(s)) && (!more.cast || more.cast(s).length > 0),
  });
};
const OLD: [number, number] = [1, 1949];
const rich = (n: number): W => (s) => s.assets.cash > n * factor(s);
/** 乱世土匪多；家底厚招贼，家丁多挡贼 */
const TROUBLE: [number, number][] = [[9, 40], [184, 280], [291, 450], [525, 589], [611, 628], [755, 790], [874, 979], [1120, 1145], [1270, 1290], [1350, 1372], [1627, 1665], [1850, 1873], [1912, 1949]];
export const troubled = (year: number): boolean => TROUBLE.some(([a, b]) => year >= a && year <= b);
export const banditOdds = (s: GameState): number =>
  (troubled(s.year) ? 2.4 : 0.5) * Math.min(2, 0.6 + s.assets.cash / (400 * factor(s))) / (1 + 0.15 * staffOf(s, 'guard')) * (harvestOf(s) >= 3 ? 1.5 : 1);
const bandit = (id: string, weight: number, title: string, text: string, options: Opt[], more: More = {}): void => c('土匪', id, OLD, weight, title, text, options, { odds: banditOdds, ...more });

// ——— 土匪 ———
bandit('raid', 8, '半夜砸门', '三更天，狗叫了两声就没了动静。门外火把通明，有人拿刀背一下一下砸着门板。', [
  L('抄起家伙，死守大门', 0.4, 'body', [{ rep: 5, style: 'risk' }, '守到鸡叫，门板裂了三道缝，他们退了。'], [{ rob: 0.35, health: -14, fam: -3 }, '门还是破了。箱子翻了个底朝天，你头上挨了一棍。'], true),
  O('把钱箱抬到院里，由他们拿', { rob: 0.2, rep: -3 }, '领头的掂了掂箱子，说了句“识相”。'),
  O('带着家里人从后门走', { rob: 0.3, style: 'family' }, '你们在坟地里蹲了一夜。回来时屋里空了，人都在。'),
], { when: rich(20) });
bandit('kidnap', 6, '{who}被绑走了', '{who}出门没回来。第二天，门缝里塞进一张字条，还有{who}的一只鞋。', [
  O('照数给钱，赎人', { rob: 0.3, who: { health: -6 }, style: 'family' }, '第三天夜里，{who}自己走了回来，一句话也不说。'),
  L('托道上的人去说情', 0.5, 'social', [{ rob: 0.08, who: { health: -4 } }, '中间人两头跑，赎金砍去一大半，{who}回来了。'], [{ rob: 0.3, who: { health: -22 } }, '对方嫌你拖，{who}挨了打才放回来。']),
  L('带上人，摸黑去抢回来', 0.3, 'body', [{ rep: 6, who: { health: -3 }, style: 'risk' }, '你们摸上山，把{who}从柴房里背了出来。'], [{ health: -18, rob: 0.25, who: { health: -25 } }, '走漏了风声，你受了伤，最后还是拿钱赎的。'], true),
], { cast: (s) => (actor(s).id === head(s).id ? descendants(s).filter((m) => ageOf(s, m) >= 8 && ageOf(s, m) <= 45 && m.id !== s.headId) : []), when: rich(30) });
bandit('road', 5, '山道上跳出几个人', '你押着一车货过岭，林子里跳出几个蒙面的，把路拦住了。', [
  O('货留下，人走', { rob: 0.12 }, '你空着手走了二十里，天黑才到家。'),
  L('报个熟人的名号', 0.45, 'social', [{ rep: 2, favor: { who: '岭上的当家', kind: '人欠我们', value: 1 } }, '对方愣了一下，让开了路，还送了你们一程。'], [{ rob: 0.15, health: -5 }, '对方说，没听过这号人。']),
  L('赶车硬闯过去', 0.45, 'body', [{ rep: 2, style: 'risk' }, '马受了惊，一口气跑出五里地，货一件没丢。'], [{ rob: 0.15, health: -12 }, '车翻在沟里，你摔断了两根肋骨。'], true),
], { when: rich(10) });
bandit('tribute', 5, '山寨送来帖子', '山寨送来一张红帖，客客气气写着：每年孝敬一份，保你家平安。', [
  O('认了，花钱买平安', { cash: -12, rep: -2, flag: 'pe_tribute', style: 'thrift' }, '往后你家的车过岭，没人敢动。'),
  L('联络四乡，办起乡勇', 0.55, 'social', [{ cash: -10, rep: 7, style: 'social' }, '四个村子轮流打更，山寨的人再没下来过。'], [{ cash: -14, health: -6 }, '钱花了，人没凑齐，夜里还挨了一回抢。'], true),
  O('帖子烧了，只当没看见', { rob: 0.15, style: 'honest' }, '过了一个月，你家的草垛着了火，牲口也少了两头。'),
], { when: rich(40) });
bandit('captive', 4, '抓着一个小贼', '后院逮住一个翻墙的，瘦得只剩一把骨头。他说家里老娘三天没吃饭了。', [
  O('给他一袋粮，放他走', { cash: -2, rep: 2, flag: 'pe_thief', style: 'charity' }, '他磕了三个头，扛着粮走了。'),
  O('捆起来送官', { rep: 1, style: 'honest' }, '县里打了他二十板子。'),
  O('留下来干活抵债', { cash: 3, rep: -1, style: 'thrift' }, '他闷头干了半年，一天夜里走了，什么也没拿。'),
]);
c('跨代回响', 'e_thief', OLD, 40, '当年放走的人', '一个满脸风霜的汉子，提着两条鱼站在门口。他说，那年翻你家墙，你家给过他一袋粮。', [
  O('请他进来喝一碗酒', { rep: 3, unflag: 'pe_thief', favor: { who: '当年放走的汉子', kind: '人欠我们', value: 2 }, style: 'family' }, '他说如今跑船，往后有事，捎个话就行。'),
  O('劝他带人巡夜，护着这条街', { rep: 5, unflag: 'pe_thief', style: 'social' }, '那年冬天，街上一户也没丢东西。'),
], { when: (s) => { const f = s.flags.find((x) => x.id === 'pe_thief'); return !!f && s.year - f.year >= 8 && s.year - f.year <= 40; } });

// ——— 天灾 ———
const disaster = (id: string, years: [number, number], weight: number, title: string, text: string, options: Opt[], more: More = {}): void => c('天灾', id, years, weight, title, text, options, more);
const hard: W = (s) => harvestOf(s) >= 3;
disaster('quake', [1, 2026], 5, '地动', '天还没亮，井水忽然翻花，鸡飞上了房。接着整条街都晃了起来。', [
  L('冲进去，把人一个个拽出来', 0.6, 'body', [{ cash: -8, rep: 3, style: 'family' }, '最后一个人刚出来，西墙就塌了。'], [{ cash: -10, health: -18, toll: 0.03 }, '房梁砸了下来，你被人从土里刨出来。']),
  O('先到空地上，再清点人数', { cash: -12, toll: 0.03 }, '人站稳了，屋子倒了一半。'),
  O('自家收拾完，去帮邻居挖人', { cash: -12, health: -5, rep: 7, style: 'charity' }, '你们刨了一天一夜，救出来三个人。'),
], { alts: [{ from: 1900, title: '地震了' }] });
disaster('fire', [1, 2026], 8, '走水了', '灶房的火星子蹿上了柴堆，等看见的时候，火舌已经舔着房檐。', [
  L('喊街坊排成一队，递水灭火', 0.6, 'social', [{ cash: -4, rep: 2 }, '水桶从井边一路传过来，只烧掉半间灶房。'], [{ cash: -16, fam: -2 }, '风一转，连厢房也烧着了。'], true),
  O('先抢祖宗牌位和家谱', { cash: -12, health: -4, rep: 2, style: 'family' }, '你抱着牌位冲出来，眉毛烧掉了一边。'),
  O('拆掉隔间，断了火路', { cash: -8, style: 'work' }, '房子少了一间，火停在了那里。'),
], { alts: [{ from: 1900, title: '着火了', text: '半夜里闻见焦味，推门一看，灶间已经烧着了。' }] });
disaster('flood', [1, 2026], 9, '大水进了村', '雨下了十几天，河水漫过了堤，屋里的板凳漂了起来。', [
  L('撑着门板，去接困住的人', 0.6, 'body', [{ rep: 8, cash: -5, style: 'charity' }, '你一趟趟地撑，接回来十几口人。'], [{ health: -16, cash: -6, rep: 4 }, '门板翻了，你抱着树在水里泡了一夜。']),
  O('带全家上高处，东西不要了', { cash: -14, style: 'family' }, '水退之后，墙上留下一道齐胸的泥印。'),
  O('守着粮食和箱子', { cash: -5, fam: -5, toll: 0.02, style: 'thrift' }, '箱子保住了，一家人轮着发烧。'),
], { when: (s) => s.year >= 1950 || hard(s) });
disaster('hail', OLD, 24, '一场冰雹', '麦子眼看要收了，天忽然黑下来，鸡蛋大的冰雹砸了一顿饭工夫。', [
  O('补种一茬荞麦', { cash: -3, health: -2, style: 'work' }, '入冬前收上来几袋，好歹没荒着。'),
  O('把砸倒的麦子抢回来', { cash: -5, fam: -1 }, '青麦子磨出来的面，吃着发涩。'),
  O('给佃户免了租', { cash: -7, rep: 5, style: 'charity' }, '佃户们凑钱，给你家送了一面旗。'),
], { when: (s) => s.assets.land >= 2 && hard(s) });
disaster('snow', [1, 2026], 7, '大雪封门', '雪下了三天三夜，早上推不开门，柴也快烧完了。', [
  O('把全家叫到一间屋里，省着烧', { cash: -2, style: 'thrift' }, '一家人挤在一个炕上，讲了三天的老话。'),
  L('踩着雪去换柴换药', 0.65, 'body', [{ fam: 2, cash: -2 }, '你背回来一捆柴和两包药。'], [{ health: -12, cash: -2 }, '你在雪里迷了路，脚冻坏了。']),
  O('开门收留冻着的路人', { cash: -4, rep: 5, style: 'charity' }, '灶上的粥熬了三锅。'),
], { alts: [{ from: 1950, text: '雪下了三天三夜，路断了，电也停了。', opts: [['全家挤一间屋，省着烧煤', '一家人围着炉子，讲了三天的老话。'], ['踩着雪去买煤买药', '']] }] });
disaster('wind', [1, 2026], 7, '大风揭了屋顶', '风刮了一夜，早上抬头，能看见天。瓦片落得满街都是。', [
  O('自己上房修', { cash: -3, health: -3, talent: 'craft', style: 'work' }, '你在房上趴了三天，补得严严实实。'),
  O('请匠人重新盖一遍', { cash: -9 }, '新瓦铺上去，下雨再也不漏了。'),
  O('先替隔壁老人家修', { cash: -5, rep: 4, style: 'charity' }, '老人端来一碗热汤，非看着你喝完。'),
]);

// ——— 雇工 ———
const staff = (id: string, who: StaffId, title: string, text: string, options: Opt[], more: More = {}): void =>
  c('雇工', id, [1, 2026], 14, title, text, options, { ...more, when: (s) => staffOpen(who, s.year) && staffOf(s, who) > 0 && (!more.when || more.when(s)) });
staff('guard_mole', 'guard', '家丁里有内鬼', '有人看见你家的一个家丁，夜里跟生面孔在墙根说话。', [
  L('不动声色，设个套', 0.6, 'calc', [{ rep: 3, staff: { guard: -1 } }, '人赃俱获。你把他送了官，一伙贼也跟着落了网。'], [{ rob: 0.12, staff: { guard: -1 } }, '他先动了手，卷了一包银钱跑了。']),
  O('当面问个明白', { rep: 1, style: 'honest' }, '他红着脸说，是他欠了赌债。你替他还了一半。'),
  O('全都敲打一遍，再加工钱', { cash: -6, style: 'social' }, '往后守夜的人，没有再打过瞌睡。'),
], { alts: [{ from: 1912, title: '护院里有内鬼', text: '有人看见你家的一个护院，夜里跟生面孔在墙根说话。' }] });
staff('guard_hero', 'guard', '家丁替你挡了一刀', '夜里进了贼，守夜的家丁替你挨了一刀，伤得不轻。', [
  O('请最好的大夫，养他一辈子', { cash: -10, rep: 5, style: 'charity' }, '他后来瘸了一条腿，逢人就说你家厚道。'),
  O('给一笔养伤钱，让他回乡', { cash: -5, rep: 1, staff: { guard: -1 } }, '他背着包袱走的那天，你送到了村口。'),
  O('扣掉请大夫的钱，照旧当差', { cash: -1, rep: -5, style: 'thrift' }, '剩下的几个人，守夜时都站得远远的。'),
], { alts: [{ from: 1912, title: '护院替你挡了一刀', text: '夜里进了贼，守夜的护院替你挨了一刀，伤得不轻。' }] });
staff('maid_wed', 'maid', '婢女要回家成亲', '在你家做了七八年的婢女，攒够了钱，想回乡成亲。', [
  O('送一份嫁妆，风风光光送她走', { cash: -5, rep: 4, staff: { maid: -1 }, style: 'family' }, '她走到巷口，回头朝大门拜了三拜。'),
  O('结清工钱，让她走', { cash: -1, rep: 1, staff: { maid: -1 } }, '她把钥匙一把把交还给你。'),
  O('加些工钱，劝她再留两年', { cash: -4, rep: -1 }, '她想了一夜，留下了，只是话少了。'),
], { alts: [{ from: 1912, title: '女佣要回家成亲', text: '在你家做了七八年的女佣，攒够了钱，想回乡成亲。' }, { from: 1980, title: '保姆要回老家', text: '在你家做了好几年的保姆，说老家盖了新房，想回去成家。' }] });
staff('maid_save', 'maid', '婢女救了孩子', '孩子掉进了水缸，是婢女听见响动，一把捞了上来。', [
  O('认她做干亲，年节走动', { cash: -3, rep: 3, fam: 1, style: 'family' }, '孩子后来一直管她叫姑姑。'),
  O('重重赏她', { cash: -6, rep: 2 }, '她拿这笔钱，给老家的爹娘盖了两间屋。'),
  O('教孩子识水性', { cash: -1, kid: 1, style: 'work' }, '那个夏天，孩子学会了凫水。'),
], { when: (s) => descendants(s).some((m) => ageOf(s, m) <= 10), alts: [{ from: 1912, title: '女佣救了孩子', text: '孩子掉进了水缸，是女佣听见响动，一把捞了上来。' }, { from: 1980, title: '保姆救了孩子', text: '孩子掉进了水塘，是保姆跳下去，一把捞了上来。' }] });
staff('hand_raise', 'hand', '长工要涨工钱', '秋收前，几个长工一起来找你，说邻村的工钱涨了。', [
  O('照涨', { cash: -5, rep: 3, style: 'charity' }, '那年的稻子，收得又快又干净。'),
  L('坐下来慢慢谈', 0.6, 'social', [{ cash: -2, rep: 1 }, '添了两身衣裳、一坛酒，话就说开了。'], [{ cash: -4, staff: { hand: -1 } }, '谈崩了，第二天少了一个人。']),
  O('不涨，爱干不干', { staff: { hand: -1 }, rep: -3, style: 'thrift' }, '有一个当天就卷了铺盖。'),
]);
staff('clerk_book', 'clerk', '账对不上', '你翻了翻账本，有几笔数目，怎么算都对不上。', [
  L('自己从头查一遍', 0.5, 'calc', [{ cash: 10, style: 'study' }, '查出三年的虚账，追回来一大笔。'], [{ cash: -4 }, '查了半个月没查明白，账房先生的脸色倒不好看了。']),
  O('换一个账房', { cash: -3, staff: { clerk: -1 } }, '他收拾算盘走了，新的人还没找着。'),
  O('请他喝酒，把话点到', { cash: -2, rep: 1, style: 'social' }, '第二天，柜上多出来一笔钱，说是早先记漏了。'),
]);
