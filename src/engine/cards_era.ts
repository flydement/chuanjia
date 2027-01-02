import type { Card, Fx, GameState, Member, Opt } from './types';
import { actor, ageOf, byId, flagYear, home, minors, spouseOf, withHomeCache } from './state';

type W = (s: GameState) => boolean;
const O = (label: string, fx: Fx, r: string): Opt => ({ label, fx, r });

// ——— 家里有没有这个人：卡片文案提到谁，就要在 when 里要求谁在 ———
/** 当家人的配偶（在世） */
export const spouseNow = (s: GameState): Member | undefined => spouseOf(s, actor(s));
/** 当家人的子女、孙辈（含养子女、继子女，含已去世配偶留下的），在世且住在家里 */
let kinCache: { s: GameState; list: Member[] } | null = null;
/** 一口气判断几百张卡时，儿孙名单只算一次。fn 里不能改动家里的人 */
export function withKinCache<T>(s: GameState, fn: () => T): T {
  kinCache = { s, list: findDescendants(s) };
  try {
    return withHomeCache(s, fn);
  } finally {
    kinCache = null;
  }
}
export const descendants = (s: GameState): Member[] => (kinCache?.s === s ? kinCache.list : findDescendants(s));
function findDescendants(s: GameState): Member[] {
  const a = actor(s);
  const roots = new Set<string>([a.id]);
  const sp = byId(s, a.spouseId);
  if (sp) roots.add(sp.id);
  for (let grew = true; grew; ) {
    grew = false;
    for (const m of s.members) if (!roots.has(m.id) && m.parents.some((p) => roots.has(p))) { roots.add(m.id); grew = true; }
  }
  roots.delete(a.id);
  if (sp) roots.delete(sp.id);
  return home(s).filter((m) => roots.has(m.id));
}
/** 自己的孩子里有没有 [a,b] 岁的（可限性别） */
export const kidAt = (s: GameState, a: number, b: number, sex?: 'm' | 'f'): boolean => descendants(s).some((m) => ageOf(s, m) >= a && ageOf(s, m) <= b && (!sex || m.sex === sex));
/** 与当家人同辈的兄弟姐妹（含开局的弟妹），在世、住在家里、不是配偶 */
export function siblings(s: GameState): Member[] {
  const a = actor(s);
  const sp = byId(s, a.spouseId);
  const desc = new Set(descendants(s).map((m) => m.id));
  return home(s).filter((m) => m.id !== a.id && m.id !== sp?.id && !m.inLaw && !desc.has(m.id) && !a.parents.includes(m.id) && (a.parents.length ? m.parents.some((p) => a.parents.includes(p)) : m.parents.length === 0));
}
export const siblingAt = (s: GameState, a: number, b: number, sex?: 'm' | 'f'): boolean => siblings(s).some((m) => ageOf(s, m) >= a && ageOf(s, m) <= b && (!sex || m.sex === sex));
/** 家里是否有 [a,b] 岁的男性晚辈或兄弟（后生） */
export const youngMale = (s: GameState, a = 16, b = 35): boolean => home(s).some((m) => m.id !== actor(s).id && m.sex === 'm' && !m.inLaw && ageOf(s, m) >= a && ageOf(s, m) <= b);
/** 遇到领养类事件的前提：当家人满 25 岁或已成家，且家里未成年的不到 3 个 */
export const canTakeIn: W = (s) => (ageOf(s, actor(s)) >= 25 || !!spouseNow(s)) && minors(s).length < 3;
/** 丧偶（有过配偶，现已去世） */
export const widowed: W = (s) => { const sp = byId(s, actor(s).spouseId); return !!sp && !sp.alive; };

const kid: W = (s) => kidAt(s, 5, 17);
const isF: W = (s) => actor(s).sex === 'f';

/** 年代卡：每档 5 张；decade 如 '1850s'，年份范围 [1850,1859]，2020s 到 2026 */
function era(decade: string, id: string, weight: number, title: string, text: string, options: Opt[], when?: W, tags: string[] = []): Card {
  const y0 = parseInt(decade, 10);
  const y1 = decade === '2020s' ? 2026 : y0 + 9;
  return {
    span: [y0, y1], id: `ec_${decade}_${id}`, kind: 'era', decade, tags: ['年代', ...tags], weight,
    title, text, options,
    when: (s) => s.year >= y0 && s.year <= y1 && (!when || when(s)),
  };
}

/** 跨代回响卡：flag 设下后隔 min–max 年回来；选完必须 unflag 触发 flag */
function echo(id: string, flag: string, min: number, max: number, title: string, text: string, options: Opt[]): Card {
  return {
    id: `ec_echo_${id}`, kind: 'echo', decade: '回响', tags: ['跨代回响'], weight: 40, title, text, options,
    when: (s) => {
      const y = flagYear(s, flag);
      return y !== null && s.year - y >= min && s.year - y <= max;
    },
  };
}

export const ERA_CARDS: Card[] = [
  // ───────── 1840s ─────────
  era('1840s', 'salt', 10, '盐价涨了', '县里的盐价一个月涨了两回，灶上的盐罐见底。隔壁说有人挑私盐过来，便宜一半。', [
    O('买私盐', { cash: 2, rep: -1, danger: 0.02 }, '你贪便宜买了私盐，心里不踏实。'),
    O('咬牙买官盐', { cash: -3, style: 'honest' }, '你照价买了官盐，盐罐又满了。'),
    O('少放盐，腌菜也省了', { cash: 1, fam: -1, style: 'thrift' }, '你把菜做淡了，一家人嘴里没味。'),
  ]),
  era('1840s', 'loom', 9, '织机吱呀', '你翻出家里那台旧织机，还能用。镇上布庄收土布，一匹给的钱不多，但年年有人要。', [
    O('夜里织布，攒几匹', { cash: 5, health: -2, style: 'work' }, '你熬夜织了十匹布，眼睛酸了。'),
    O('叫家里人也搭把手', { cash: 3, kid: 1, style: 'craft' }, '你手把手教家里人穿梭子。'),
    O('织机租给邻家', { cash: 2, rep: 1, style: 'social' }, '你把织机借给邻家，换了几个鸡蛋。'),
  ]),
  era('1840s', 'matchmaker', 9, '媒婆上门', '媒婆提着一包红糖上门，说东村有户人家想结亲。红糖是好的，话是真是假就难说了。', [
    O('留饭，慢慢打听', { cash: -2, rep: 1, style: 'family' }, '你留媒婆吃了饭，先把底细问清。'),
    O('当场应下', { cash: 2, rep: -1, danger: 0.01 }, '你一口应下，回头才觉得草率。'),
    O('推说还不是时候', { rep: -1, style: 'thrift' }, '你把媒婆客客气气送出门。'),
  ], (s) => (!spouseNow(s) && ageOf(s, actor(s)) <= 45) || kidAt(s, 15, 17), ['婚嫁']),
  era('1840s', 'smoke', 8, '烟枪', '街上烟馆越开越多，连隔壁的二哥都躺进去了。有人拉你去“见识见识”，说抽一口解乏。', [
    O('去试试', { health: -4, cash: -3, flag: 'ec_opium_door', rep: -2 }, '你抽了一口，头晕了三天。'),
    O('拒绝，还劝了二哥', { rep: 2, cash: -1, style: 'honest' }, '你劝二哥，他没听，但记得你。'),
    O('躲着走，换条路', { rep: 0, health: 1 }, '你每天绕远路，不走烟馆门前。'),
  ]),
  era('1840s', 'granary', 8, '义仓开仓', '秋里歉收，宗祠义仓要开仓放粮，按户按口登记。有人说多报两口人，没人查。', [
    O('照实登记', { cash: 2, rep: 2, style: 'honest' }, '你照实报了口数，领了小半袋米。'),
    O('多报两口', { cash: 5, rep: -3, danger: 0.01 }, '你多报了两口，被人看在眼里。'),
    O('把名额让给更苦的邻家', { cash: -1, rep: 3, favor: { who: '邻家', kind: '人欠我们', value: 1 }, style: 'charity' }, '你把名额让给了邻家的寡妇。'),
  ]),

  // ───────── 1850s ─────────
  era('1850s', 'flee', 11, '逃难路上', '消息说兵要过境，半个村子拖家带口往南走。你背着被褥和米，拖家带口赶路，路上有人倒在沟边。', [
    O('分半袋米给同路的人', { cash: -4, rep: 2, flag: 'ec_fed_stranger', style: 'charity' }, '你把半袋米分给了同路的一家。'),
    O('自家人要紧，不停脚', { fam: 1, rep: -2, style: 'family' }, '你护着家里人赶路，没回头。'),
    O('带着干粮绕小路', { cash: -2, health: -3, danger: 0.03 }, '你绕了山路，鞋底都磨穿了。'),
  ], undefined, ['逃难']),
  era('1850s', 'grain', 9, '粮贩子', '米价一天三变。粮贩子敲门，说愿意高价收你存的稻谷，来年再还你新米。', [
    O('卖掉存粮', { cash: 8, fam: -1, rep: -1, style: 'risk' }, '你卖了存粮，手里有钱心里发慌。'),
    O('留着，家里人先吃', { fam: 1, style: 'family' }, '你把稻谷锁进了缸里。'),
    O('借给族里穷户', { cash: -3, rep: 3, favor: { who: '族里', kind: '人欠我们', value: 1 }, style: 'charity' }, '你把稻谷借给了族里的穷户。'),
  ]),
  era('1850s', 'tuan', 9, '团练摊派', '乡里办团练，按户摊钱摊丁。保正说每户得出一个青壮。', [
    O('出钱，免丁', { cash: -6, rep: 1, style: 'thrift' }, '你交了团练钱，家里人没动。'),
    O('派个青壮去', { cash: 2, health: -2, rep: 2, style: 'family' }, '你送青壮去团练，一夜没睡。'),
    O('托人情，拖着不交', { cash: 1, rep: -3, favor: { who: '保正', kind: '欠人情', value: 1 } }, '你托保正拖了一阵，欠了人情。'),
  ]),
  era('1850s', 'wetnurse', 8, '寄养', '亲戚家逃难，把还吃奶的孩子托给你家养几个月，说回来再谢。', [
    O('收下，多一口饭', { adopt: 'kin', cash: -3, rep: 2, fam: -1, favor: { who: '亲戚', kind: '人欠我们', value: 1 }, style: 'family' }, '亲戚再没回来，孩子成了自家人。'),
    O('收下，并让对方留些钱', { adopt: 'kin', cash: 2, rep: -1 }, '钱留下了，孩子也就此留在你家。'),
    O('推了，自家都紧', { rep: -2, style: 'thrift' }, '你说自家也紧，没敢看对方的脸。'),
  ], canTakeIn),
  era('1850s', 'sell_shop', 8, '铺面贱卖', '街上有铺面主人要远走，铺子和货一并贱卖。价钱便宜，但谁知道乱世里能不能开下去。', [
    O('接下铺面', { cash: -8, land: 1, danger: 0.01, style: 'risk' }, '你顶下了铺面，赌它撑得过去。'),
    O('只收下一些货', { cash: -3, rep: 1, style: 'craft' }, '你只收了些便宜货，慢慢卖。'),
    O('看看就走', { rep: 0, style: 'thrift' }, '你在铺面前站了会儿，转身走了。'),
  ]),

  // ───────── 1860s ─────────
  era('1860s', 'returning', 10, '战后回乡', '仗打完了，田里长满了草，邻居家的屋只剩半面墙。你和乡亲们开始一点点修。', [
    O('先修邻家的屋', { cash: -4, rep: 3, favor: { who: '邻家', kind: '人欠我们', value: 1 }, style: 'charity' }, '你先帮邻家把屋顶盖上了。'),
    O('先翻自家的田', { cash: 4, health: -2, style: 'work' }, '你把荒地翻了一遍，腰直不起来。'),
    O('去城里找活', { cash: 5, health: -1, rep: -1 }, '你去城里找了几个月活。'),
  ]),
  era('1860s', 'lantern', 9, '灯会', '县里久违地办了灯会。街上人挤人，街上的孩子们都想看花灯，有人还卖糖人。', [
    O('带家里人去逛', { cash: -2, kid: 1, rep: 1, style: 'family' }, '你带着家里人逛了灯会，买了个糖人。'),
    O('在街边摆摊卖茶', { cash: 5, rep: 0, style: 'work' }, '你摆了一晚茶摊，赚了几十文。'),
    O('在家早睡', { health: 1, style: 'thrift' }, '你说灯有什么看的，早早睡了。'),
  ]),
  era('1860s', 'queue', 9, '剃头匠', '剃头匠挑着担子进了村，一个个给人梳辫子。有人想趁机剪个新式样，被老辈人骂。', [
    O('照老规矩', { rep: 1, style: 'family' }, '你照着老规矩梳了辫子。'),
    O('试试新式样', { rep: -1, talent: 'social' }, '你剪了个新式样，被人议论了好些天。'),
    O('给剃头匠打下手', { cash: 2, talent: 'craft' }, '你给剃头匠打了几天下手。'),
  ]),
  era('1860s', 'orphan_bowl', 8, '捡来的孩子', '清早在门口发现一个包着旧布的孩子，哭声很小，旁边没有人。', [
    O('收养', { adopt: 'foster', cash: -3, rep: 2, flag: 'ec_foundling', style: 'charity' }, '你把孩子抱了进来，煮了碗糊糊。'),
    O('送到善堂', { cash: -1, rep: 1 }, '你把孩子送到了善堂。'),
    O('等亲人来认', { cash: -1, rep: 0 }, '你把孩子留了几天，没人来认。'),
  ], canTakeIn),
  era('1860s', 'tea', 8, '茶叶过山', '有客商来收茶，说茶叶过了山、上了船，价钱能翻几倍。他想找本地人带路。', [
    O('带路，抽一成', { cash: 6, health: -2, style: 'risk' }, '你给客商带了路，走得脚底起泡。'),
    O('把自己的茶都卖了', { cash: 4, style: 'thrift' }, '你把自家的茶都卖了，价钱不低。'),
    O('谢绝，不愿远走', { rep: 0, health: 1, style: 'family' }, '你谢绝了，守着家里的灶。'),
  ]),

  // ───────── 1870s ─────────
  era('1870s', 'telegraph', 10, '电报', '县里立起了电线杆。听说一封电报一刻钟就能传到省城，钱庄掌柜天天往电报局跑。', [
    O('送年轻人去学收发', { cash: -5, kid: 1, style: 'study' }, '你托人把年轻人送去学电码。'),
    O('自己学认几个码', { cash: -2, talent: 'read' }, '你学着认了几个电码。'),
    O('用电报问生意行情', { cash: 4, rep: 1, style: 'risk' }, '你花钱发了封电报，抢在前头进了货。'),
  ]),
  era('1870s', 'watch', 9, '怀表', '同乡的客商来你家借宿，临走把一块洋怀表押在桌上，说回来再赎，缺钱就先拿去用。', [
    O('收好，借他一笔钱', { cash: -5, favor: { who: '客商', kind: '人欠我们', value: 2 }, flag: 'ec_lent_watch', style: 'honest' }, '你收下怀表，借了客商一笔钱。'),
    O('收好，不借钱', { rep: 1, flag: 'ec_lent_watch', style: 'honest' }, '你把怀表锁进了箱底。'),
    O('当了它', { cash: 7, rep: -3 }, '你把怀表当了，心里过意不去。'),
  ], undefined, ['物件']),
  era('1870s', 'famine', 9, '荒年', '北边传来大旱的消息，难民沿着官道一路往南。村口每天都有人讨水喝。', [
    O('支一口大锅施粥', { cash: -6, rep: 4, style: 'charity' }, '你在门口支起大锅，粥熬了一个月。'),
    O('收留一户', { cash: -3, rep: 2, fam: -1, favor: { who: '难民', kind: '人欠我们', value: 1 } }, '你让一户难民住进了柴房。'),
    O('关门闭户', { rep: -3, style: 'thrift' }, '你把门栓上，不敢看门外的人。'),
  ]),
  era('1870s', 'seamstress', 8, '洋布', '货郎带来了一匹洋布，又细又薄，颜色鲜亮。大姑娘们围着看，说想做件新衣裳。', [
    O('买一块做新衣', { cash: -4, rep: 1, fam: 1 }, '你买了块洋布，给家里人做了新衣。'),
    O('土布够用了', { cash: 1, style: 'thrift' }, '你说土布结实，洋布穿不久。'),
    O('代人裁剪赚手工钱', { cash: 3, talent: 'craft', style: 'craft' }, '你替人裁洋布衣裳，赚了些工钱。'),
  ], isF),
  era('1870s', 'school', 8, '私塾先生', '村里请来一位私塾先生，束脩是半担米加几百文。有的人家说读书无用，不如早点下田。', [
    O('送孩子去读', { cash: -4, kid: 1, style: 'study' }, '你把孩子送进了私塾。'),
    O('先让孩子下田，晚上旁听', { cash: 1, kid: 1, health: -1 }, '你让孩子白天下田，晚上旁听。'),
    O('不送，省这笔钱', { cash: 2, style: 'thrift' }, '你说读书是富人家的事。'),
  ], kid),

  // ───────── 1880s ─────────
  era('1880s', 'letters', 10, '替人写家书', '村里识字的人不多。过年前，一排人拿着空白信纸等你替他们给远在外头的亲人写信。', [
    O('一封不收钱', { rep: 4, flag: 'ec_wrote_letters', style: 'charity' }, '你替乡亲写了一排家书，没收钱。'),
    O('收几文润笔', { cash: 3, rep: 1, flag: 'ec_wrote_letters', talent: 'read' }, '你替人写信，收了几文润笔。'),
    O('推说没空', { rep: -1 }, '你说年关事多，让他们另请高明。'),
  ]),
  era('1880s', 'steamship', 9, '轮船', '码头上来了冒黑烟的轮船，比木船快得多。船主在招搬运和账房。', [
    O('去码头扛包', { cash: 5, health: -3, style: 'work' }, '你去码头扛了一阵包，肩膀磨破了。'),
    O('去应账房', { cash: 4, talent: 'calc', style: 'study' }, '你应了账房，打了一阵算盘。'),
    O('不凑热闹', { rep: 0, style: 'thrift' }, '你觉得木船用了几百年了。'),
  ]),
  era('1880s', 'footbind', 9, '裹脚', '亲戚说，姑娘家到年纪了，不裹脚将来不好嫁。孩子见着布条就哭。', [
    O('照规矩裹', { rep: 2, fam: -1, style: 'family' }, '你狠着心给孩子缠了布条。'),
    O('只松松缠一下', { rep: 0, fam: 0 }, '你给孩子缠得松，亲戚没发觉。'),
    O('不裹，让她下地', { rep: -3, fam: 1, kid: 1, style: 'honest' }, '你说不裹了，孩子能跑能跳。'),
  ], (s) => kidAt(s, 3, 12, 'f')),
  era('1880s', 'cholera', 8, '时疫', '村里传出霍乱，几户人家连着办丧。郎中说烧开水、勿饮生水，但没人当回事。', [
    O('烧开水，隔离病人', { cash: -2, fam: 1, rep: 1 }, '你家只喝开水，没人染上。'),
    O('请郎中给全家开方', { cash: -5, fam: 2, rep: 0 }, '你请郎中给全家开了预防的方子。'),
    O('照旧过日子', { fam: -2, health: -3, danger: 0.04 }, '你没当回事，家里有人病了几天。'),
  ]),
  era('1880s', 'pawn', 8, '当铺', '开春缺钱，当铺门口排着队。掌柜眼睛毒，看你拿的是祖传的银簪。', [
    O('当了应急', { cash: 8, rep: -1, style: 'risk' }, '你把银簪当了，换了春耕的钱。'),
    O('去向亲戚借', { cash: 4, favor: { who: '亲戚', kind: '欠人情', value: 1 }, style: 'family' }, '你向亲戚借了钱，欠了人情。'),
    O('勒紧裤带，不动', { cash: 0, fam: -1, style: 'thrift' }, '你说宁可饿着也不当祖传的东西。'),
  ]),

  // ───────── 1890s ─────────
  era('1890s', 'rail', 10, '铁路过村', '铁路修到了镇上。测量的人拉着尺在你家田边来回走，地价一天一个说法。', [
    O('趁涨价卖半亩地', { cash: 10, land: -1, rep: -1, style: 'risk' }, '你卖了半亩地，手里有了现钱。'),
    O('去工地做小工', { cash: 5, health: -2, style: 'work' }, '你去铁路工地干了几个月活。'),
    O('捂着地不卖', { rep: 1, flag: 'ec_kept_land', style: 'family' }, '你说祖宗的地一寸也不卖。'),
  ]),
  era('1890s', 'match', 9, '洋火', '货郎的担子里多了小盒的洋火，擦一下就着。比火镰省事多了，一盒才两文。', [
    O('买一包回家', { cash: -1, fam: 1 }, '你买了一包洋火，灶膛省了力气。'),
    O('进一批转手卖', { cash: 4, rep: 0, style: 'risk' }, '你进了一批洋火，赚了几十文。'),
    O('火镰用惯了', { cash: 1, style: 'thrift' }, '你觉得火镰用惯了，不必换。'),
  ]),
  era('1890s', 'foot_war', 8, '参军的后生', '远处在打仗，招兵的上门，说一个月能拿饷银。你家有个后生眼睛发亮。', [
    O('让他去', { cash: 6, rep: 1, danger: 0.02, style: 'risk' }, '你让后生去当兵，每天提心吊胆。'),
    O('拉住他，留在家', { rep: 0, fam: 1, style: 'family' }, '你把后生拉回来，让他多干点活。'),
    O('给他谋个差事', { cash: -3, favor: { who: '保长', kind: '欠人情', value: 1 } }, '你托保长给后生谋了个差事。'),
  ], (s) => youngMale(s, 16, 30)),
  era('1890s', 'midwife', 8, '接生婆', '邻居家的媳妇难产，叫了接生婆。你听说接生婆手艺好，也想让她给家里人看看。', [
    O('请她来看', { cash: -2, fam: 1, rep: 1 }, '你请接生婆给家里看了看。'),
    O('向她学几手', { talent: 'craft', cash: -1, style: 'craft' }, '你向接生婆学了几手接生的法子。'),
    O('自家人顾自家', { rep: 0 }, '你说家里的事自己来。'),
  ], isF),
  era('1890s', 'new_year', 8, '过年', '年关将近，家家户户忙着蒸馒头、贴春联。你家桌上能摆几个菜，全看今年收成。', [
    O('多备些酒肉，请亲戚', { cash: -5, rep: 3, fam: 1, style: 'social' }, '你请亲戚来过年，桌上摆满了菜。'),
    O('一家人安静过', { cash: -2, fam: 1, style: 'family' }, '你一家人安安静静吃了年饭。'),
    O('省着过，留钱', { cash: 2, rep: -1, style: 'thrift' }, '你过年也省着，邻居有话说。'),
  ]),

  // ───────── 1900s ─────────
  era('1900s', 'photo', 10, '第一张相', '镇上开了照相馆，师傅钻在黑布里一按，就把人留在了玻璃片上。邻居说照了相会被摄魂。', [
    O('全家去拍一张', { cash: -4, rep: 1, flag: 'ec_photo', style: 'family' }, '你领全家去照相馆拍了张全家福。'),
    O('只拍当家的一张', { cash: -2, flag: 'ec_photo' }, '你自己拍了张单人照。'),
    O('听邻居的，不拍', { cash: 1 }, '你觉得魂不能随便给人摄去。'),
  ], undefined, ['物件']),
  era('1900s', 'queue_cut', 9, '剪辫', '县里发告示，说辫子不剪的要受罚。老人们哭着说“祖宗的东西”，年轻人却偷偷剪了。', [
    O('剪了', { rep: -1, talent: 'social' }, '你剪了辫子，摸着后脑勺发凉。'),
    O('先藏起来，不剪', { rep: 1, style: 'family' }, '你把辫子盘进帽子里，躲着官差。'),
    O('劝老人别急，慢慢剪', { rep: 2, style: 'charity' }, '你劝着老辈人，一点点放下了。'),
  ]),
  era('1900s', 'newschool', 9, '新式学堂', '县里办了新式学堂，教算术、地理、洋文，不再背“四书”。学费不低，但先生说孩子学了能进洋行。', [
    O('送孩子进新学堂', { cash: -6, kid: 1, style: 'study' }, '你把孩子送进新学堂，学起了算术。'),
    O('先让孩子旁听一学期', { cash: -2, kid: 1 }, '你让孩子先旁听了一学期。'),
    O('私塾够了', { cash: 2, style: 'thrift' }, '你觉得私塾也一样教认字。'),
  ], kid),
  era('1900s', 'bicycle', 8, '脚踏车', '镇上有个洋行买办骑着脚踏车过街，街上的孩子们跟着跑。你看了半天，想问问价。', [
    O('攒钱买一辆', { cash: -8, rep: 2, style: 'risk' }, '你买了辆脚踏车，骑得歪歪扭扭。'),
    O('借来骑一圈', { rep: 0, health: 1, talent: 'body' }, '你借来骑了一圈，摔了一跤。'),
    O('不看了，干活去', { cash: 1, style: 'work' }, '你觉得骑车不如多干点活。'),
  ]),
  era('1900s', 'rainy', 8, '梅雨', '梅雨下了二十天，屋顶漏了好几处，粮食发了霉。', [
    O('请匠人来修', { cash: -6, fam: 1, style: 'craft' }, '你请匠人来修了屋顶，一家人能睡个干觉。'),
    O('自己爬上去补', { cash: -1, health: -3, talent: 'craft' }, '你爬上屋顶补漏，摔了一跤。'),
    O('用盆接，将就', { cash: 0, fam: -1, style: 'thrift' }, '你拿盆盆罐罐接了一夜水。'),
  ]),

  // ───────── 1910s ─────────
  era('1910s', 'silver', 10, '换了天', '大街上有人说皇帝没了，换了新章程。钱庄的银票忽然没人认，大家都想把现银攥紧。', [
    O('把银元埋进后院', { cash: -2, flag: 'ec_buried_silver', style: 'thrift' }, '你把银元埋在后院，没告诉旁人。'),
    O('换成粮食和布', { cash: -1, fam: 1, rep: 0 }, '你把钱换成了粮食和布。'),
    O('照常做生意', { cash: 3, health: -1, style: 'risk' }, '你说生意总得做，照旧开门。'),
  ]),
  era('1910s', 'flu', 9, '大流感', '一场流感从城里传来，有人发烧三天人就没了。药铺的板蓝根都抢光了。', [
    O('关门闭户一个月', { cash: -4, fam: 2, style: 'family' }, '你关了门，一家人都躲过了。'),
    O('照常下地，多喝姜汤', { fam: -1, health: -2, cash: 1, danger: 0.03 }, '你喝姜汤硬扛，咳了很久。'),
    O('去给邻家送药', { cash: -3, rep: 3, health: -2, style: 'charity' }, '你给邻家送了药，自己也咳了几天。'),
  ]),
  era('1910s', 'sewing_class', 9, '女学', '教会办了女学，招收十岁上下的女孩，教认字、算数、刺绣。学费减免，但要信教。', [
    O('送女孩去', { cash: -2, kid: 1, rep: -1, style: 'study' }, '你把女孩送进了女学，读起了书。'),
    O('等明年再说', { cash: 1 }, '你说再等一年，看看风声。'),
    O('不送，信教不行', { rep: 1, style: 'family' }, '你说祖宗的规矩不能改。'),
  ], (s) => kidAt(s, 8, 14, 'f')),
  era('1910s', 'warlord', 8, '兵过境', '一队兵路过村子，要借宿，还要伙食。领头的军官说“按价付钱”，但谁也没见到钱。', [
    O('老老实实招待', { cash: -5, rep: 1, danger: 0.02 }, '你出粮出柴，一夜没敢合眼。'),
    O('把粮食藏好，只给点咸菜', { cash: -1, rep: -1, style: 'thrift' }, '你把粮食藏好，只给了咸菜。'),
    O('让老小躲到亲戚家', { cash: -2, fam: 1, style: 'family' }, '你让老小躲到亲戚家去了。'),
  ]),
  era('1910s', 'opera', 8, '戏班', '戏班搭台，三天三夜。镇上热闹得很，连外村的人都来了。有人想在戏台边摆摊。', [
    O('摆个小吃摊', { cash: 5, health: -1, style: 'work' }, '你摆了三天小吃摊，累得直不起腰。'),
    O('带全家去看戏', { cash: -2, fam: 1, rep: 1, style: 'family' }, '你领着全家看了场戏，笑得很开心。'),
    O('借桌椅给戏班', { cash: 1, rep: 2, favor: { who: '戏班', kind: '人欠我们', value: 1 } }, '你借了桌椅给戏班，换了几张戏票。'),
  ]),

  // ───────── 1920s ─────────
  era('1920s', 'gramophone', 10, '留声机', '县城来了个摆摊的，抱着个带大喇叭的木箱，转一下，里面就唱出了戏。围了一圈人。', [
    O('咬牙买一台', { cash: -9, rep: 3, flag: 'ec_gramophone', style: 'risk' }, '你买了台留声机，邻居都来听。'),
    O('花几文听一曲', { cash: -1, fam: 1 }, '你花钱听了一曲，哼了好几天。'),
    O('不稀罕，回家', { cash: 1, style: 'thrift' }, '你说不稀罕，是戏就去戏台听。'),
  ], undefined, ['物件']),
  era('1920s', 'photo_studio', 9, '照相馆学徒', '镇上照相馆缺学徒，师傅说学会了冲洗、修底片，将来走到哪都有饭吃。', [
    O('送晚辈去学徒', { cash: -2, kid: 1, style: 'craft' }, '你把晚辈送去照相馆学徒。'),
    O('自己去学几个月', { cash: -3, talent: 'craft' }, '你自己去学了冲洗。'),
    O('当小工，搬东西', { cash: 3, health: -1, style: 'work' }, '你当了几个月小工，搬箱子。'),
  ]),
  era('1920s', 'qipao', 9, '旗袍', '城里姑娘穿起了窄身的旗袍，镇上的裁缝铺门前排着队。你家姑娘也想做一件。', [
    O('做一件', { cash: -4, rep: 1, fam: 1 }, '你让裁缝给孩子做了件旗袍。'),
    O('自己照着裁', { cash: -1, talent: 'craft', style: 'craft' }, '你自己照着样子裁了件旗袍。'),
    O('说太费布，不做', { cash: 1, style: 'thrift' }, '你说旗袍费布，不做。'),
  ], (s) => kidAt(s, 8, 17, 'f')),
  era('1920s', 'merchant_loan', 9, '合伙开铺', '同乡找你合伙开一家百货铺，说缺本钱，你出六成，他出人手和货源。', [
    O('入伙', { cash: -8, rep: 1, style: 'risk' }, '你出了钱，合伙开了铺。'),
    O('只借钱，要利息', { cash: -4, favor: { who: '同乡', kind: '人欠我们', value: 1 }, style: 'honest' }, '你借了钱，约好了年底还。'),
    O('谢绝，守本分', { rep: 0, style: 'thrift' }, '你谢了同乡，觉得合伙容易伤和气。'),
  ]),
  era('1920s', 'drought', 8, '大旱', '入夏不下雨，河底露了石头。井水渐浅，邻里为了争水吵了起来。', [
    O('带人挖新井', { cash: -5, rep: 3, health: -2, style: 'work' }, '你带邻居挖了口新井，大家都有水了。'),
    O('把水省给老小', { fam: 1, health: -1, style: 'family' }, '你每天只喝半碗水，剩下留给家里老小。'),
    O('趁机卖水', { cash: 6, rep: -4, style: 'risk' }, '你把井水卖给外村人，邻居不高兴。'),
  ]),

  // ───────── 1930s ─────────
  era('1930s', 'refugee', 10, '逃难的人', '北边的仗打得凶，逃难的人一批批涌来。一家四口蹲在你家门口，说想借住几天。', [
    O('让他们住进柴房', { cash: -4, rep: 3, flag: 'ec_refugee_taken', favor: { who: '逃难人', kind: '人欠我们', value: 2 }, style: 'charity' }, '你让一家逃难的人住进了柴房。'),
    O('给点粮，请他们走', { cash: -2, rep: 0 }, '你给了点粮，请他们另找去处。'),
    O('关好门，装没听见', { rep: -3, style: 'thrift' }, '你关了门，听着外面的哭声。'),
  ], undefined, ['逃难']),
  era('1930s', 'radio', 9, '收音机', '镇上的茶馆里装了台收音机，每晚有人围着听消息。你也想听听外头的情形。', [
    O('去茶馆听', { cash: -1, rep: 1, talent: 'social' }, '你每晚去茶馆听广播，知道了不少事。'),
    O('攒钱买一台', { cash: -8, rep: 2, style: 'risk' }, '你买了台收音机，全家晚上围着听。'),
    O('不听，免得烦心', { fam: 1, style: 'family' }, '你说听了心烦，不如睡觉。'),
  ]),
  era('1930s', 'bank', 9, '洋行', '县里开了洋行，说存钱有利息，取钱凭折。有人把一辈子的积蓄都存了进去。', [
    O('存一部分', { cash: -3, rep: 1, style: 'thrift' }, '你存了一部分钱，换回一本小折子。'),
    O('现银放家里最稳', { rep: 0, style: 'family' }, '你觉得折子哪有现银实在。'),
    O('全存，图利息', { cash: 4, danger: 0.01, style: 'risk' }, '你把积蓄全存了进去，睡不踏实。'),
  ]),
  era('1930s', 'bomb', 8, '空袭', '远处传来炸弹声，村里的孩子们吓得哭。村里挖了防空洞，每家要出几个人干活。', [
    O('出人出力挖洞', { cash: -2, health: -2, rep: 2, style: 'work' }, '你出力挖了防空洞，累得直不起腰。'),
    O('出钱买工具', { cash: -4, rep: 1 }, '你出钱买了铁锹和箩筐。'),
    O('带家里人躲进山里', { cash: -3, fam: 1, danger: 0.02, style: 'family' }, '你带着家里人躲进了山里。'),
  ]),
  era('1930s', 'tutor', 8, '家庭教师', '县里新来的教员，缺住处，愿意帮孩子补课换住宿。', [
    O('让他住下', { cash: -2, kid: 1, rep: 1, style: 'study' }, '你让教员住进了偏房，孩子的功课好了。'),
    O('收他房租，不补课', { cash: 4, rep: 0 }, '你收了房租，没提补课的事。'),
    O('谢绝，不愿陌生人住', { rep: 0, style: 'family' }, '你觉得陌生人住进家里不踏实。'),
  ], kid),

  // ───────── 1940s ─────────
  era('1940s', 'hunger', 10, '饿肚子的年头', '粮价天天涨，米缸见了底。街上有人拿衣服换米，也有人拿门板当柴烧。', [
    O('卖掉一件家当换粮', { cash: 4, fam: 1, rep: -1 }, '你卖了件家当，换回半袋粮。'),
    O('带家里人挖野菜', { fam: -1, health: -2, style: 'thrift' }, '你带家里人挖了几天野菜。'),
    O('向亲戚借', { cash: 3, favor: { who: '亲戚', kind: '欠人情', value: 1 }, flag: 'ec_borrowed_grain', style: 'family' }, '你向亲戚借了粮，欠下人情。'),
  ]),
  era('1940s', 'conscript', 9, '抓壮丁', '保长来了，说要抽壮丁。你家后生已到年龄，保长提醒你，“可以花钱消灾”。', [
    O('花钱免役', { cash: -8, rep: 0, style: 'family' }, '你花钱让后生免了役，一夜没睡。'),
    O('让后生躲山里', { cash: -2, fam: -1, danger: 0.03 }, '你让后生躲进了山，几个月没回家。'),
    O('认命，让他去', { cash: 4, rep: 1, danger: 0.05 }, '你让后生去当兵，不敢送他出村。'),
  ], (s) => youngMale(s, 16, 40)),
  era('1940s', 'currency', 9, '钞票成废纸', '手里的钞票一夜之间贬了值，去买半斤盐要提一篮钱。有人开始只认银元、金条和布匹。', [
    O('把钞票全花了', { cash: -3, fam: 1, style: 'risk' }, '你赶紧把钞票换成了米和布。'),
    O('藏好银元，慢慢用', { cash: 1, style: 'thrift' }, '你把银元缝进了棉袄里。'),
    O('跟人换物，以物易物', { cash: 2, rep: 1, talent: 'social' }, '你和邻居换物，各取所需。'),
  ]),
  era('1940s', 'night_school', 8, '夜校', '村里办了识字夜校，一晚只要半碗米，教大人认字。你听说学会了写自己的名字，能少吃亏。', [
    O('去学', { cash: -1, talent: 'read', style: 'study' }, '你去夜校学认字，写了自己的名字。'),
    O('带家里小的一起去', { cash: -2, kid: 1, rep: 1, style: 'family' }, '你带家里小的去夜校，两个人一起写字。'),
    O('白天累，晚上睡觉', { health: 1 }, '你说白天累得很，晚上睡觉。'),
  ]),
  era('1940s', 'wedding', 8, '凑合的婚事', '兵荒马乱，亲戚想给你家孩子办桩婚事。酒席只摆两桌，聘礼是半袋米。', [
    O('办，图个安稳', { cash: -3, rep: 2, fam: 1, style: 'family' }, '你办了桩简单的婚事，大家吃了顿饭。'),
    O('再等等，看世道', { cash: 1 }, '你说世道太乱，先别办。'),
    O('请族长做见证，不办酒', { rep: 1, style: 'honest' }, '你请族长做见证，不摆酒席。'),
  ], (s) => kidAt(s, 16, 35)),

  // ───────── 1950s ─────────
  era('1950s', 'ration', 11, '粮票', '买米买布都要票，票有粮票、布票、油票。月底快到了，票还剩几张，家里却有人想吃顿好的。', [
    O('省着用，攒起来', { cash: 2, fam: -1, style: 'thrift' }, '你把票一张张攒着，没舍得吃好的。'),
    O('请邻居吃一顿', { cash: -2, rep: 3, fam: 1, style: 'social' }, '你拿出几张票，请邻居吃了顿饭。'),
    O('用票换钱', { cash: 3, rep: -2 }, '你把多余的票换了钱，心里发虚。'),
  ]),
  era('1950s', 'sewing_machine', 10, '缝纫机', '百货商店里到了一台蝴蝶牌缝纫机，要攒好几个月的钱，还要工业券。有人说这是“三大件”之首。', [
    O('攒钱买一台', { cash: -9, rep: 3, flag: 'ec_sewing_machine', talent: 'craft', style: 'craft' }, '你买了台缝纫机，邻居都来看。'),
    O('借别人家的用', { cash: -1, rep: 0, favor: { who: '邻居', kind: '欠人情', value: 1 } }, '你借了邻居的缝纫机，欠了人情。'),
    O('手工缝，省这笔钱', { cash: 2, health: -1, style: 'thrift' }, '你说针线活不比机器差。'),
  ], undefined, ['物件']),
  era('1950s', 'coop', 9, '入社', '村里开始办合作社，要把地、牲口都合在一起。有人说入了社日子更稳，也有人说怕吃亏。', [
    O('第一批入社', { land: -1, rep: 3, style: 'social' }, '你带头入了社，领了个红本子。'),
    O('观望，等别人先', { rep: 0 }, '你说先看看别人家怎么样。'),
    O('入社，但留一块自留地', { cash: 2, rep: 1, style: 'thrift' }, '你入了社，留了块菜地。'),
  ]),
  era('1950s', 'marriage_law', 9, '新婚姻法', '村里有人在喊“自由恋爱”。你家孩子偷偷喜欢上了邻村的青年，不愿听媒人的安排。', [
    O('依孩子的心意', { rep: -1, fam: 1, style: 'honest' }, '你让孩子自己做了主，办了简单的婚事。'),
    O('先见一面，看人品', { cash: -1, rep: 1, style: 'family' }, '你让孩子带人来见了一面。'),
    O('不同意，照媒人说的办', { rep: 2, fam: -1 }, '你不同意，孩子几天没吃饭。'),
  ], (s) => kidAt(s, 16, 35)),
  era('1950s', 'iron', 8, '大炼钢铁', '村口架起土炉，要把铁锅铁勺都送去炼钢。有人偷偷藏下一口锅。', [
    O('全交，不留', { rep: 2, fam: -1, style: 'honest' }, '你把锅都交了，家里一时没得煮饭。'),
    O('偷偷藏一口锅', { rep: -1, fam: 1, danger: 0.01 }, '你偷偷埋了口锅，夜里才敢煮饭。'),
    O('出力炼铁，换几个工分', { cash: 2, health: -3, style: 'work' }, '你去炼铁，累得睡不着。'),
  ]),

  // ───────── 1960s ─────────
  era('1960s', 'loudspeaker', 10, '大喇叭', '村口挂了大喇叭，每天清早先放歌，再念通知。村里的孩子们学着腔调喊口号，声音传到田里。', [
    O('照着喊，别出头', { rep: 1, style: 'thrift' }, '你跟着大家喊，不落在最后。'),
    O('趁喇叭没响多睡会儿', { health: 1, rep: -1 }, '你说喇叭响前，先把觉睡够。'),
    O('带家里小的去听，学认字', { kid: 1, talent: 'read', style: 'study' }, '你带家里小的站在喇叭下，学着认字。'),
  ]),
  era('1960s', 'books', 9, '一箱旧书', '上头说要破“四旧”。你家箱底压着一箱旧书，是祖上传下来的，有的还写着批注。', [
    O('藏到房梁上', { cash: -1, rep: -1, flag: 'ec_kept_books', danger: 0.02, style: 'study' }, '你把旧书藏到了房梁上。'),
    O('交出去，保平安', { rep: 2, style: 'thrift' }, '你把旧书交了，一夜没吭声。'),
    O('烧掉，不留证据', { rep: 1, fam: -1, style: 'family' }, '你把书烧了，灰烬扫得干净。'),
  ], undefined, ['物件']),
  era('1960s', 'famine_year', 9, '难熬的春天', '春荒来了，树皮都被剥光。家里人饿得发慌，老老少少的脸又黄又瘦。', [
    O('省下口粮给老小', { fam: 1, health: -4, style: 'family' }, '你把粮留给家里老小，自己喝了碗水。'),
    O('挖野菜煮糊', { fam: 0, health: -2, style: 'thrift' }, '你挖了野菜煮糊，全家分着喝。'),
    O('走远路去亲戚家借', { cash: 3, health: -3, favor: { who: '亲戚', kind: '欠人情', value: 1 } }, '你走了几十里，向亲戚借了点粮。'),
  ]),
  era('1960s', 'barefoot', 8, '赤脚医生', '村里选了个赤脚医生，背着药箱挨家挨户送药，一根银针扎得很准。他想找个帮手。', [
    O('让孩子去学', { kid: 1, rep: 2, talent: 'craft', style: 'study' }, '你送孩子跟着赤脚医生学认草药。'),
    O('自己去学几个月', { cash: -2, health: 1, talent: 'body' }, '你跟着学了点针灸。'),
    O('不凑这个热闹', { cash: 1 }, '你觉得学医太费功夫。'),
  ], kid),
  era('1960s', 'worker', 8, '招工', '县里的工厂招工，一户限一个名额。你家有两个后生想去，但只能挑一个。', [
    O('让老大去', { cash: 6, rep: 1, style: 'family' }, '你让老大去了，每月寄钱回来。'),
    O('让会算账的去', { cash: 4, talent: 'calc', style: 'study' }, '你让会算账的去了厂里。'),
    O('抽签决定', { rep: 2, style: 'honest' }, '你让两个后生抽签，大家都服气。'),
  ], (s) => descendants(s).filter((m) => ageOf(s, m) >= 16 && ageOf(s, m) <= 40).length >= 2),

  // ───────── 1970s ─────────
  era('1970s', 'bike', 10, '凤凰自行车', '厂里分了一张自行车票，凭票能买一辆凤凰牌，二百来块。骑出去全村人都看你。', [
    O('买下，算全家的脸面', { cash: -9, rep: 3, style: 'risk' }, '你买了辆自行车，擦得锃亮。'),
    O('把票卖给别人', { cash: 5, rep: -1 }, '你把票卖了，换了几个月的钱。'),
    O('让给更需要的邻居', { cash: -1, rep: 4, favor: { who: '邻居', kind: '人欠我们', value: 2 }, style: 'charity' }, '你把票让给了邻居，对方记了你的好。'),
  ]),
  era('1970s', 'sent_down', 9, '知青', '几个城里来的知青安排在你家隔壁住，他们带着书和口琴，晚上会讲外头的事。', [
    O('请他们吃顿饭', { cash: -2, rep: 2, talent: 'social', flag: 'ec_zhiqing', style: 'social' }, '你请知青吃饭，听他们讲城里的事。'),
    O('跟他们学认字', { talent: 'read', style: 'study' }, '你跟知青学了不少字。'),
    O('保持距离，少说话', { rep: 0, style: 'thrift' }, '你说少和外人打交道，省麻烦。'),
  ]),
  era('1970s', 'tv_gather', 9, '黑白电视', '村里有一户买了黑白电视，晚上全村人带着板凳去看。屏幕只有巴掌大，却挤满了头。', [
    O('带全家去看', { cash: -1, fam: 1, rep: 1, style: 'family' }, '你带全家去看电视，笑得很开心。'),
    O('自己去，家里小的早睡', { fam: 0, kid: 1 }, '你让家里小的早睡，自己去看了一集。'),
    O('省灯油，不去', { cash: 1, style: 'thrift' }, '你说看了也不顶饭吃。'),
  ]),
  era('1970s', 'quota', 8, '工分', '年底分红，工分折算下来，一个劳力一天几毛钱。队长说多干活的可以多拿。', [
    O('抢着干，多拿工分', { cash: 4, health: -3, style: 'work' }, '你多干了活，年底分红多了点。'),
    O('带家里小的一起下地', { cash: 2, kid: 1, health: -1 }, '你带家里小的下地，工分涨了一点。'),
    O('少干点，留力气', { cash: -1, health: 1, rep: -1 }, '你留着力气，被人说偷懒。'),
  ]),
  era('1970s', 'school_back', 8, '恢复高考', '广播里说，高考要恢复了。你家有个孩子偷偷翻起了旧课本，晚上点着油灯做题。', [
    O('支持，省出灯油钱', { cash: -3, kid: 1, rep: 1, style: 'study' }, '你给孩子省出灯油，让他安心复习。'),
    O('让他边干活边复习', { kid: 1, health: -1 }, '你让孩子白天干活，夜里复习。'),
    O('不信，劝他踏实干活', { cash: 2, rep: 0, style: 'work' }, '你劝孩子别做梦，踏实干活。'),
  ], (s) => kidAt(s, 14, 30)),

  // ───────── 1980s ─────────
  era('1980s', 'sanzhuan', 11, '三转一响', '儿子谈了对象，媒人说娶媳妇要“三转一响”：自行车、缝纫机、手表，加一台收音机，少一样都不行。', [
    O('凑齐，风风光光', { cash: -10, rep: 3, style: 'social' }, '你凑齐了“三转一响”，风风光光办事。'),
    O('少一样，说清楚', { cash: -6, rep: 1, style: 'honest' }, '你对亲家说实话，少了一样。'),
    O('不办，等他自己挣', { cash: 1, rep: -2, style: 'thrift' }, '你说让孩子自己攒，别借债。'),
  ], (s) => kidAt(s, 18, 34, 'm')),
  era('1980s', 'video', 9, '录像厅', '镇上开了录像厅，五毛钱看一晚。街上的孩子们天天往那儿跑，回来满嘴武打招式。', [
    O('带家里人去看一次', { cash: -1, fam: 1, rep: 0 }, '你带家里人去了一次，也看得入了迷。'),
    O('也去开一家', { cash: -6, rep: -1, danger: 0.01, style: 'risk' }, '你借钱开了家录像厅，生意不错。'),
    O('不让家里小的去', { kid: 1, style: 'family' }, '你关了门，让家里小的留在家学习。'),
  ]),
  era('1980s', 'household', 9, '包产到户', '地分到了每家每户，自己种自己收，交完公粮都是自家的。大家一下子有了干劲。', [
    O('拼命种，多打粮', { cash: 6, health: -3, style: 'work' }, '你把地翻了又翻，粮多了一截。'),
    O('试着种经济作物', { cash: 4, rep: 1, style: 'risk' }, '你试种了经济作物，赚了点小钱。'),
    O('按老法子，稳妥', { cash: 2, health: 1, style: 'thrift' }, '你按老法子种，收成不差。'),
  ]),
  era('1980s', 'loan_friend', 9, '借钱做生意', '老同学来找你，说要南下进货做生意，想借一笔钱，年底就还。他说话时手心里全是汗。', [
    O('借给他', { cash: -8, favor: { who: '老同学', kind: '人欠我们', value: 2 }, flag: 'ec_xiahai_loan', style: 'honest' }, '你借了钱给老同学，握了握手。'),
    O('少借一点', { cash: -3, favor: { who: '老同学', kind: '人欠我们', value: 1 }, flag: 'ec_xiahai_loan' }, '你借了一小笔，对方点了点头。'),
    O('不借，说自己也紧', { rep: -2, style: 'thrift' }, '你说自己也紧，对方没再多说。'),
  ]),
  era('1980s', 'perm', 8, '烫头', '街上新开了理发店，墙上贴着港星的照片。你家姑娘盯着看了半天。', [
    O('让她去烫', { cash: -3, rep: 1, fam: 1 }, '你让孩子去烫了头，笑得合不拢嘴。'),
    O('自己学着卷', { cash: -1, talent: 'craft' }, '你自己用火钳学着卷头发。'),
    O('说败家，不给钱', { cash: 1, fam: -1, style: 'thrift' }, '你说烫头是败家，孩子赌气几天。'),
  ], (s) => kidAt(s, 12, 28, 'f')),

  // ───────── 1990s ─────────
  era('1990s', 'laid_off', 11, '下岗', '厂里宣布减员，你的名字在名单上。办公室里没人说话，只有风扇在转。', [
    O('去摆摊', { cash: 3, health: -2, flag: 'ec_laid_off', job: '__new', style: 'risk' }, '你下岗后摆起了小摊。'),
    O('找老关系托个活', { cash: 2, favor: { who: '老同事', kind: '欠人情', value: 1 }, flag: 'ec_laid_off', style: 'social' }, '你托老同事找了份活，欠了人情。'),
    O('先在家歇着，靠家里补贴', { cash: -3, fam: 1, flag: 'ec_laid_off', style: 'family' }, '你先在家歇着，靠家里补贴着过。'),
  ], undefined, ['下岗']),
  era('1990s', 'xiahai', 10, '下海', '朋友说深圳遍地是机会，让你把铺盖一卷南下。你想了一夜，想起家里还有一摊事。', [
    O('去闯一闯', { cash: 8, health: -3, rep: -1, style: 'risk' }, '你南下闯荡，半年才回来一趟。'),
    O('留下，在本地做点小生意', { cash: 3, rep: 1, style: 'work' }, '你在本地开了间小铺子。'),
    O('不去了', { cash: 0, style: 'family' }, '你说不去了，家里要紧。'),
  ]),
  era('1990s', 'bp', 9, 'BP机', '同事腰上别了个BP机，一响就跑去找公用电话。你也想有一个，说是显得有身份。', [
    O('买一个', { cash: -4, rep: 1, talent: 'social' }, '你买了个BP机，别在腰上。'),
    O('等手机便宜', { cash: 1, style: 'thrift' }, '你说等手机便宜了再买。'),
    O('不买，有座机', { rep: 0 }, '你觉得有座机就够了。'),
  ]),
  era('1990s', 'gaokao_fee', 9, '择校费', '孩子要上中学，好学校要交赞助费。有人说不交就只能去村里的初中。', [
    O('咬牙交', { cash: -8, kid: 1, style: 'study' }, '你咬牙交了择校费，孩子进了好学校。'),
    O('找关系，走后门', { cash: -2, rep: -1, favor: { who: '熟人', kind: '欠人情', value: 1 } }, '你托熟人走了后门，欠了人情。'),
    O('就近上，靠孩子自己', { cash: 2, kid: 1, rep: 1 }, '你让孩子在村里读，自己好好学。'),
  ], kid),
  era('1990s', 'lottery', 8, '彩票', '街口开了彩票站，一块钱一张，头奖几十万。老同事天天去买，说梦要有。', [
    O('买几张试试', { cash: -1, rep: 0, style: 'risk' }, '你买了几张彩票，没中。'),
    O('从不买', { cash: 1, style: 'thrift' }, '你说天上不会掉馅饼。'),
    O('劝同事别沉迷', { rep: 1, style: 'honest' }, '你劝同事别沉迷，对方点头不语。'),
  ]),

  // ───────── 2000s ─────────
  era('2000s', 'netbar', 10, '网吧', '街角开了网吧，孩子放学总往那儿钻，回来眼睛通红，嘴里全是游戏里的名字。', [
    O('蹲在门口把他拎回来', { fam: 1, rep: -1, style: 'family' }, '你去网吧把孩子拎回了家。'),
    O('跟他谈，约定时间', { kid: 1, rep: 1, style: 'honest' }, '你和孩子约好，每周只去两次。'),
    O('给孩子买电脑，在家看着', { cash: -8, kid: 1, style: 'study' }, '你买了台电脑，在家看着孩子玩。'),
  ], kid),
  era('2000s', 'demolish', 10, '拆迁', '村里贴出了拆迁告示，红章鲜亮。补偿按人头和面积算，有人想多占一间屋，有人想早点签。', [
    O('第一批签字', { cash: 12, rep: 1, land: -1, flag: 'ec_demolish', style: 'thrift' }, '你第一批签了字，拿到了补偿款。'),
    O('谈条件，要多一套', { cash: 6, rep: -1, health: -2, flag: 'ec_demolish', style: 'risk' }, '你和拆迁办磨了几个月，多要了一间。'),
    O('不签，守着老屋', { rep: 2, health: -1, style: 'family' }, '你说老屋不拆，一家人守着。'),
  ], undefined, ['拆迁']),
  era('2000s', 'migrant', 9, '外出打工', '村里年轻人一批批去南方进厂，过年回来，带着新手机和羽绒服。', [
    O('让家里后生也出去', { cash: 6, rep: 1, health: -1, style: 'work' }, '你让后生外出打工，寄回了钱。'),
    O('自己出去干一年', { cash: 8, health: -3, fam: -1 }, '你出去打了一年工，家里的事全错过了。'),
    O('留在家，守着土地', { cash: 1, fam: 1, style: 'family' }, '你守在家里，种地守家。'),
  ]),
  era('2000s', 'sars', 8, '非典', '电视里天天说非典。村口设了岗，进出要量体温，口罩一下子卖光了。', [
    O('囤口罩和药', { cash: -4, fam: 2, style: 'family' }, '你囤了口罩和药，全家平安。'),
    O('把口罩分给邻居', { cash: -5, rep: 3, style: 'charity' }, '你把口罩分给了邻居。'),
    O('不当回事', { cash: 1, fam: -2, health: -2, danger: 0.02 }, '你没当回事，家里有人发了烧。'),
  ]),
  era('2000s', 'mobile', 8, '手机', '身边的人都有了手机，铃声一响，满街的人都往口袋里掏。你也想换掉座机。', [
    O('买一部诺基亚', { cash: -4, rep: 1, talent: 'social' }, '你买了部诺基亚，到处打电话。'),
    O('买二手的', { cash: -2, style: 'thrift' }, '你买了部二手手机，够用了。'),
    O('不买，座机足够', { rep: 0 }, '你觉得座机够用，不必跟风。'),
  ]),

  // ───────── 2010s ─────────
  era('2010s', 'scan', 10, '扫码', '菜场的大妈也开始用手机扫码付钱了，零钱箱空了。你的手机在口袋里发烫。', [
    O('学会，也扫', { cash: 1, talent: 'social', style: 'study' }, '你学会了扫码付款，省了找零。'),
    O('让晚辈教你', { kid: 1, rep: 1, style: 'family' }, '你请晚辈教你用手机，笑出声。'),
    O('只用现金', { rep: 0, style: 'thrift' }, '你说现金才踏实，不会弄丢。'),
  ]),
  era('2010s', 'courier', 10, '快递', '门口堆满了快递盒，每天都有人敲门送货。你想想，也可以去跑快递。', [
    O('下班去送快递', { cash: 6, health: -3, flag: 'ec_courier', style: 'work' }, '你下班去送快递，累得睡着了。'),
    O('在家网上卖货', { cash: 4, talent: 'calc', flag: 'ec_courier', style: 'risk' }, '你在网上开了小店，卖点土货。'),
    O('不赶新潮', { cash: 1, style: 'thrift' }, '你说老老实实上班就好。'),
  ]),
  era('2010s', 'wechat_group', 9, '家族群', '手机里多了个家族群，亲戚们每天转发养生文章和红包。你不知道该不该点。', [
    O('抢红包，发红包', { cash: -2, rep: 2, style: 'social' }, '你在群里发了红包，亲戚们都夸你。'),
    O('只看不说话', { rep: 0, style: 'thrift' }, '你潜水，偶尔点个赞。'),
    O('劝大家别转谣言', { rep: -1, style: 'honest' }, '你在群里辟谣，被人嫌多事。'),
  ]),
  era('2010s', 'house_buy', 9, '买房', '孩子说结婚要有房，亲家说得首付。房价一年一个价，中介天天来电话。', [
    O('凑首付，贷款买', { cash: -10, land: 1, rep: 2, style: 'family' }, '你凑了首付，和孩子一起买了房。'),
    O('先租房，再等等', { cash: -3, rep: 0 }, '你让孩子先租房，再看行情。'),
    O('说买不起，劝孩子别硬撑', { rep: -1, fam: 1, style: 'thrift' }, '你劝孩子别硬撑，先把日子过好。'),
  ], (s) => kidAt(s, 22, 38)),
  era('2010s', 'second_child', 8, '二孩', '政策放开了，亲戚们在饭桌上起哄，“该要二胎了”。你们夫妻俩看了对方一眼。', [
    O('再要一个', { cash: -6, fam: 1, rep: 1, style: 'family' }, '你们决定再要一个，全家高兴。'),
    O('一个就够', { cash: 2, kid: 1, style: 'thrift' }, '你们说一个就够，好好养。'),
    O('领养一个', { adopt: 'legal', cash: -4, rep: 2, style: 'charity' }, '你们办手续领养了一个。'),
  ], (s) => { const sp = spouseNow(s); return !!sp && ageOf(s, sp) <= 44 && ageOf(s, actor(s)) <= 48 && canTakeIn(s); }),

  // ───────── 2020s ─────────
  era('2020s', 'takeout', 10, '外卖', '门口的小哥每天准时按铃，热乎的饭菜不到半小时就到。你想想自己也有过年轻时骑车的日子。', [
    O('下班去跑外卖', { cash: 6, health: -3, style: 'work' }, '你下班去骑外卖，赚了点零花。'),
    O('照常自己做饭', { cash: 1, fam: 1, style: 'thrift' }, '你说自家做的才踏实。'),
    O('偶尔点一单犒劳家人', { cash: -2, fam: 1, rep: 0 }, '你偶尔点顿外卖，全家吃得开心。'),
  ]),
  era('2020s', 'live', 9, '直播', '亲戚在直播间卖农产品，一晚上能卖几千单。他让你也试试，把你家的东西搬上去。', [
    O('开直播卖货', { cash: 8, health: -2, talent: 'social', style: 'risk' }, '你开了直播，嗓子都喊哑了。'),
    O('给亲戚供货', { cash: 4, rep: 1, style: 'work' }, '你给亲戚供货，赚了份稳当钱。'),
    O('不上镜，不好意思', { cash: 0, style: 'thrift' }, '你说不习惯对着镜头说话。'),
  ]),
  era('2020s', 'mask_home', 9, '居家', '小区忽然封了，大家都躲在家里。你学着用手机视频给亲戚拜年。', [
    O('和邻居互通有无', { cash: -2, rep: 3, favor: { who: '邻居', kind: '人欠我们', value: 1 }, flag: 'ec_lockdown_help', style: 'charity' }, '你把多余的菜分给了邻居。'),
    O('在家学着用手机视频', { fam: 1, style: 'study' }, '你在家学会了视频通话，天天给亲戚拜年。'),
    O('囤足物资，闭门', { cash: -4, fam: 1, style: 'family' }, '你囤足了米面，全家稳稳度过。'),
  ]),
  era('2020s', 'ai_job', 8, 'AI', '手机里的AI能写文章、画画，还能替人回消息。有人说你的活快被取代了。', [
    O('学着用，提高效率', { cash: 3, talent: 'read', style: 'study' }, '你学会用AI，工作快了一截。'),
    O('不信，继续用老办法', { cash: 0, style: 'honest' }, '你说老办法才靠谱，没学。'),
    O('让晚辈学，自己观望', { kid: 1, rep: 0 }, '你让晚辈去学，自己观望。'),
  ]),
  era('2020s', 'oldhome', 8, '回老家', '过年回老家，堂屋里的老物件还在，锅碗瓢盆还有爷爷用过的。大家围着旧桌子吃饭。', [
    O('把老物件擦干净摆好', { cash: -1, rep: 2, fam: 1, style: 'family' }, '你把老物件擦干净，摆在堂屋里。'),
    O('带晚辈逛老宅，讲老事', { kid: 1, rep: 1, style: 'study' }, '你带晚辈看了老宅，讲了旧事。'),
    O('说都过时了，换新的', { cash: -3, rep: -1 }, '你把老物件换成了新家具。'),
  ]),

  // ═════════ 跨代回响卡（10 张） ═════════
  echo('watch', 'ec_lent_watch', 40, 70, '怀表回来了', '一位陌生的年轻人敲门，手里捧着一块旧怀表。他说，这是他爷爷当年借住你家时押下的，传了三代，他想替爷爷还个人情。', [
    O('收下，请他吃饭', { rep: 3, cash: 3, unflag: 'ec_lent_watch', style: 'honest' }, '你收下怀表，请年轻人吃了顿饭。'),
    O('不要钱，只留下怀表做个纪念', { rep: 4, unflag: 'ec_lent_watch', style: 'family' }, '你只留下怀表，没要钱。'),
    O('让他把钱也带回去', { cash: -3, rep: 2, unflag: 'ec_lent_watch', style: 'charity' }, '你让他把钱带回去，说不用。'),
  ]),
  echo('rice', 'ec_fed_stranger', 45, 80, '那半袋米', '一位老人带着孙子找上门，说他父亲年轻时逃难，路上吃过你家祖辈分的半袋米。如今他在城里开了家饭馆，想请你们去坐坐。', [
    O('去，认个亲', { cash: 4, rep: 3, unflag: 'ec_fed_stranger', style: 'social' }, '你去了他的饭馆，聊了一下午。'),
    O('让晚辈去，自己守家', { kid: 1, rep: 2, unflag: 'ec_fed_stranger', style: 'family' }, '你让晚辈替你去，带回了一包点心。'),
    O('收下礼物，不去', { cash: 2, rep: 1, unflag: 'ec_fed_stranger', style: 'thrift' }, '你收下礼物，没去饭馆。'),
  ]),
  echo('letters', 'ec_wrote_letters', 40, 70, '一叠旧信', '你在老宅的墙缝里翻出一叠旧信，是当年替乡亲写的家书留下的底稿。信里的人，有的后人还在村里。', [
    O('一封封送回去', { rep: 4, cash: -1, unflag: 'ec_wrote_letters', style: 'charity' }, '你把旧信送回去，乡亲们哭了。'),
    O('留作家里的记忆', { rep: 1, kid: 1, unflag: 'ec_wrote_letters', style: 'study' }, '你把旧信收进木匣，留给后人看。'),
    O('烧掉，免得旧事再提', { rep: -1, unflag: 'ec_wrote_letters', style: 'thrift' }, '你把旧信烧了，不留痕迹。'),
  ]),
  echo('silver', 'ec_buried_silver', 40, 60, '后院的银元', '修后院墙时，工人铲出一个陶罐，里面全是银元，锈迹斑斑。你认出了祖辈留下的暗记。', [
    O('全拿去换钱', { cash: 12, rep: -1, unflag: 'ec_buried_silver', style: 'thrift' }, '你把银元拿去换了钱。'),
    O('留几块做传家物', { cash: 5, rep: 2, unflag: 'ec_buried_silver', style: 'family' }, '你留了几块银元，其余换了钱。'),
    O('上交，换个荣誉', { cash: 2, rep: 4, unflag: 'ec_buried_silver', style: 'honest' }, '你把银元上交了，得了张奖状。'),
  ]),
  echo('refugee', 'ec_refugee_taken', 40, 60, '逃难人的后代', '一位老教授在儿孙搀扶下来到你家，他说小时候你家的柴房救过全家。他想把你们家的晚辈接去城里读书。', [
    O('让晚辈去', { kid: 2, rep: 3, unflag: 'ec_refugee_taken', style: 'study' }, '你让晚辈去了城里读书。'),
    O('请他们先吃顿饭，再商量', { cash: -3, rep: 3, unflag: 'ec_refugee_taken', style: 'social' }, '你请教授一家吃了饭，谈了一下午。'),
    O('谢绝，只收一封信', { rep: 2, unflag: 'ec_refugee_taken', style: 'honest' }, '你谢绝了，只收了一封感谢信。'),
  ]),
  echo('sewing', 'ec_sewing_machine', 30, 50, '那台缝纫机', '阁楼里那台蝴蝶牌缝纫机落满了灰。家里年轻人翻出来，说想拿去网上卖旧货，有人愿出高价。', [
    O('卖了', { cash: 8, rep: -1, unflag: 'ec_sewing_machine', style: 'risk' }, '你把缝纫机卖了，心里空了一块。'),
    O('留着，教晚辈缝衣', { kid: 1, talent: 'craft', unflag: 'ec_sewing_machine', style: 'craft' }, '你留下缝纫机，教晚辈缝了件衣服。'),
    O('送给邻居老裁缝', { rep: 3, favor: { who: '老裁缝', kind: '人欠我们', value: 1 }, unflag: 'ec_sewing_machine', style: 'charity' }, '你把缝纫机送给了老裁缝。'),
  ]),
  echo('books', 'ec_kept_books', 35, 55, '房梁上的书', '翻修老屋，房梁上掉下一个油布包，裹着当年那箱旧书。纸页发黄，字迹却清楚。', [
    O('整理出来，捐给图书室', { rep: 4, unflag: 'ec_kept_books', style: 'charity' }, '你把旧书捐给了图书室。'),
    O('留给读书的晚辈', { kid: 2, unflag: 'ec_kept_books', style: 'study' }, '你把旧书留给晚辈，他读得入了迷。'),
    O('拍卖，换笔钱', { cash: 10, rep: -1, unflag: 'ec_kept_books', style: 'risk' }, '你把旧书拍卖了，价钱不错。'),
  ]),
  echo('loan', 'ec_xiahai_loan', 30, 45, '老同学的儿子', '一个西装笔挺的年轻人上门，说他父亲前年去世了，临终嘱咐一定要还清当年欠你的钱，连本带利。', [
    O('收下，不要利息', { cash: 8, rep: 3, unflag: 'ec_xiahai_loan', style: 'honest' }, '你收下本金，没要利息。'),
    O('连本带利，一并收下', { cash: 14, rep: 1, unflag: 'ec_xiahai_loan', style: 'thrift' }, '你把本带利都收了。'),
    O('不收，让他留着创业', { cash: 0, rep: 4, favor: { who: '老同学之子', kind: '人欠我们', value: 2 }, unflag: 'ec_xiahai_loan', style: 'charity' }, '你说不用还，让他好好做事。'),
  ]),
  echo('laid', 'ec_laid_off', 18, 30, '当年的老同事', '你在小区超市碰到当年同厂的老同事，他如今做了老板，说想请你去他公司帮忙，不为别的，只为当年你帮过他一把。', [
    O('去，当顾问', { cash: 8, rep: 2, health: -1, unflag: 'ec_laid_off', style: 'work' }, '你去老同事的公司做了顾问。'),
    O('收下好意，不去', { rep: 3, unflag: 'ec_laid_off', style: 'honest' }, '你收下好意，没去。'),
    O('推荐晚辈去', { kid: 1, rep: 2, unflag: 'ec_laid_off', style: 'family' }, '你把晚辈推荐给了老同事。'),
  ]),
  echo('photo', 'ec_photo', 55, 80, '全家福', '整理老屋时，你翻出一张发黄的全家福，背面写着年月。照片里的人你只认得几个，却觉得个个眉眼相似。', [
    O('翻拍放大，挂在堂屋', { cash: -2, rep: 2, fam: 1, unflag: 'ec_photo', style: 'family' }, '你把老相片翻拍挂在堂屋。'),
    O('带晚辈一一指认', { kid: 1, rep: 1, unflag: 'ec_photo', style: 'study' }, '你带晚辈认了照片里的每个人。'),
    O('收进箱底，不去惊动', { rep: 0, unflag: 'ec_photo', style: 'thrift' }, '你把照片收回了箱底。'),
  ]),
];
