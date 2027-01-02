import type { Card, CardAlt, Fx, GameState, Member, Opt, TalentKey } from './types';
import { descendants, siblings } from './cards_era';
import { actor, ageOf, factor, head, home, spouseOf } from './state';

/** 家事卡：{who} 是卡上点名的那位家人，{rel} 是称谓。带 luck 的选项成不成看本事和运气 */
const O = (label: string, fx: Fx, r: string): Opt => ({ label, fx, r });
const L = (label: string, p: number, key: TalentKey | undefined, good: [Fx, string], bad: [Fx, string], by?: 'who'): Opt =>
  ({ label, fx: {}, luck: { p, key, by, good: { fx: good[0], r: good[1] }, bad: { fx: bad[0], r: bad[1] } } });

type Cast = (s: GameState) => Member[];
/** 当家人未成年、由人代管时不出家事卡 */
const own = (f: Cast): Cast => (s) => (actor(s).id === head(s).id ? f(s).filter((m) => m.id !== s.headId && m.id !== s.regentId) : []);
const aged = (s: GameState, m: Member, a: number, b: number): boolean => ageOf(s, m) >= a && ageOf(s, m) <= b;
const kids = (a: number, b: number): Cast => own((s) => descendants(s).filter((m) => aged(s, m, a, b)));
const grown = (a = 18, b = 50, ok: (s: GameState, m: Member) => boolean = () => true): Cast =>
  own((s) => [...descendants(s), ...siblings(s)].filter((m) => aged(s, m, a, b) && ok(s, m)));
const inlaw: Cast = own((s) => home(s).filter((m) => m.inLaw && aged(s, m, 18, 55) && m.id !== spouseOf(s, actor(s))?.id && !!spouseOf(s, m)));
const elder = (a: number): Cast => own((s) => home(s).filter((m) => ageOf(s, m) >= a));
/** 分出去住的亲生、收养儿女，不含嫁出去的 */
const outKid = (a = 18): Cast => own((s) => s.members.filter((m) => m.alive && m.away && !m.out && !m.inLaw && ageOf(s, m) >= a && m.parents.includes(s.headId)));

interface More { cast?: Cast; when?: (s: GameState) => boolean; alts?: CardAlt[] }
const c = (id: string, [a, b]: [number, number], weight: number, title: string, text: string, options: Opt[], more: More = {}): Card => ({
  span: [a, b], id: `l_${id}`, kind: 'gen', decade: '家事', tags: ['家事'], weight, title, text, options, cast: more.cast, alts: more.alts,
  when: (s) => s.year >= a && s.year <= b && (!more.when || more.when(s)) && (!more.cast || more.cast(s).length > 0),
});
const ALL: [number, number] = [1, 2026];

export const LIFE_CARDS: Card[] = [
  // ——— 小的 ———
  c('gift', ALL, 9, '{who}有点天分', '先生捎话来，说{who}学东西比旁人快一截，问你肯不肯下本钱栽培。', [
    L('下本钱，请人好好教', 0.65, undefined, [{ cash: -6, who: { talent: 'read', edu: 2 }, style: 'study' }, '钱没白花，{who}学得又快又稳。'], [{ cash: -6, who: { edu: 1 } }, '{who}新鲜了两个月，又撂下了。']),
    O('带在身边，教点实在的', { who: { talent: 'craft' }, style: 'craft' }, '{who}跟着你学了一手活。'),
    O('别惯着，该干活干活', { cash: 2, who: { health: -1 }, style: 'work' }, '{who}低头应了一声。'),
  ], { cast: kids(8, 16) }),
  c('truant', [1900, 2026], 8, '{who}逃学了', '学堂来人说，{who}已经三天没去上课，人是在河边找着的。', [
    L('坐下来，慢慢问缘由', 0.5, 'social', [{ who: { edu: 1, health: 2 }, fam: 1 }, '原来是受了欺负。说开了，{who}又去上学了。'], [{ rep: -1 }, '{who}咬着嘴唇，一个字也不肯说。']),
    O('狠狠训一顿', { who: { edu: 1, health: -3 } }, '{who}回了学堂，好些天没跟你说话。'),
    O('由着去野两天', { who: { talent: 'body' }, rep: -1 }, '{who}晒得黢黑，水性倒是练出来了。'),
  ], { cast: kids(8, 16), alts: [{ from: 1990, text: '班主任打来电话，说{who}已经三天没去上课，人是在游戏厅找着的。' }, { from: 2012, text: '班主任在群里找你，说{who}三天没来上课，一个人躲在屋里打游戏。' }] }),
  c('note', ALL, 7, '{who}留了张字条', '天没亮，{who}的铺盖空了，桌上压着一张字条，说要去外头闯一闯。', [
    L('追到渡口去劝', 0.55, 'social', [{ fam: 2, who: { talent: 'social' } }, '你在渡口拦住了{who}，两人一路走回来，说了很多话。'], [{ cash: -3, who: { health: -5 } }, '没追上。半个月后{who}自己回来了，瘦了一圈。']),
    O('托人捎点盘缠去', { cash: -5, who: { talent: 'body', health: -2 }, style: 'risk' }, '{who}在外头混了几个月，回来像换了个人。'),
    O('等着，饿了就回来', { who: { health: -4 }, rep: -1 }, '{who}过了十来天才灰头土脸地回来。'),
  ], { cast: kids(14, 17), alts: [{ from: 1950, opts: [['追到车站去劝', '你在车站拦住了{who}，两人一路走回来，说了很多话。']] }] }),
  c('lost', ALL, 8, '{who}走丢了', '赶集的人一散，{who}不见了。天眼看就要黑下来。', [
    L('自己沿街一条巷一条巷找', 0.6, 'body', [{ health: -1, fam: 1 }, '你在桥洞底下找着了{who}，正抱着一只小狗。'], [{ health: -3, cash: -3, who: { health: -5 } }, '找到半夜才找着，{who}冻得直哆嗦，又请了大夫。']),
    O('央求街坊一起找', { cash: -2, favor: { who: '帮忙找人的街坊', kind: '欠人情', value: 1 } }, '满街都是喊声，不到一个时辰就找着了。'),
  ], { cast: kids(3, 8), alts: [{ from: 1990, text: '商场里人挤人，一转身{who}不见了。广播喊了两遍也没人应。', opts: [['自己一层一层找', '你在电梯口找着了{who}，正盯着橱窗看。'], ['请保安和街坊帮忙', '保安调了监控，不到一个钟头就找着了。']] }] }),
  c('ask', ALL, 7, '{who}问起祖上', '{who}趴在你膝头问：咱家的老祖宗，长什么样？', [
    O('翻出家谱，从头讲起', { who: { edu: 1 }, style: 'family', rep: 1, flag: 'le_story' }, '{who}听到一半睡着了，手里还攥着家谱的一角。'),
    O('编一个热闹的', { who: { talent: 'social' }, fam: 1 }, '你说祖上会飞。{who}第二天讲给了满街的人听。'),
    O('忙着呢，改天再说', { cash: 1, style: 'work' }, '{who}哦了一声，自己玩去了。'),
  ], { cast: kids(4, 9) }),
  c('fall', ALL, 8, '{who}摔断了胳膊', '{who}爬树掏鸟窝，一脚踩空，胳膊肿得老高。', [
    O('请接骨的师傅', { cash: -5, who: { health: 2 } }, '接得正，不到两个月就又上树了。'),
    L('自己上夹板', 0.45, 'craft', [{ cash: -1, who: { health: -1 }, style: 'thrift' }, '居然接得挺好，老师傅看了都点头。'], [{ cash: -4, who: { health: -9 } }, '接歪了，只好重新折开再接，{who}疼得直哭。']),
  ], { cast: kids(5, 13), alts: [{ from: 1960, opts: [['送医院打石膏', '石膏上画满了画，不到两个月就又上树了。']] }] }),
  c('friend', ALL, 7, '{who}交了几个朋友', '{who}近来总跟几个半大小子混在一处，回家身上带着酒气。', [
    L('请那帮人来家里吃饭，看看底细', 0.55, 'social', [{ cash: -2, who: { talent: 'social' }, rep: 1 }, '几个都是实诚人，往后还常来帮你搬货。'], [{ cash: -5, rep: -1 }, '饭吃完，柜上少了一把铜钱。{who}羞得抬不起头。']),
    O('不许再来往', { who: { health: -2, edu: 1 } }, '{who}摔了门，倒也真没再去。'),
    O('装作不知道', { who: { health: -3, talent: 'body' }, rep: -1 }, '你想，谁年轻时没混过几天。'),
  ], { cast: kids(13, 17), alts: [{ from: 1950, opts: [['请那帮人来家里吃饭，看看底细', '几个都是实诚人，往后还常来帮你搬东西。']] }] }),
  c('exam', ALL, 9, '{who}要下场考试', '县试的日子近了，{who}屋里的灯一直亮到半夜。', [
    L('请名师押题，再备份厚礼', 0.5, 'read', [{ cash: -8, rep: 4, who: { edu: 3 }, style: 'study' }, '榜上有{who}的名字，报喜的锣一直敲到门口。'], [{ cash: -8, who: { health: -2, edu: 1 } }, '榜上从头看到尾，没有{who}的名字。'], 'who'),
    L('就凭自己的本事去考', 0.3, 'read', [{ rep: 4, who: { edu: 3 }, style: 'honest' }, '一文钱没多花，{who}考中了，街坊都来道贺。'], [{ who: { edu: 1 } }, '没考中。{who}说，明年再来。'], 'who'),
    O('别考了，学门手艺', { cash: 2, who: { talent: 'craft' }, style: 'craft' }, '{who}收起书本，拜了个师傅。'),
  ], { cast: kids(14, 18), when: (s) => s.year >= 607 && !(s.year >= 1966 && s.year <= 1976), alts: [
    { from: 607, text: '州县取士的日子近了，{who}屋里的灯一直亮到半夜。' },
    { from: 1370 },
    { from: 1906, text: '新学堂招考的日子近了，{who}屋里的灯一直亮到半夜。' },
    { from: 1952, text: '升学考试的日子近了，{who}屋里的灯一直亮到半夜。', opts: [['请老师开小灶', '红榜上有{who}的名字，你在榜前站了很久。'], ['就凭自己的本事去考', '没多花一分钱，{who}考上了，街坊都来道贺。']] },
    { from: 1990, text: '升学考试只剩一个月，{who}屋里的灯一直亮到半夜。', opts: [['报最好的补习班', '录取通知书到了，你把它看了三遍。'], ['就凭自己的本事去考', '没上一天补习班，{who}考上了，街坊都来道贺。']] },
  ] }),
  c('name', ALL, 6, '给{who}取个小名', '{who}还不会走路，一家人围着，争着要给取个小名。', [
    O('按字辈排，规规矩矩', { rep: 1, style: 'family' }, '你翻着家谱，一笔一画写下来。'),
    O('取个贱名，好养活', { who: { health: 4 }, style: 'thrift' }, '从此满街都喊{who}“铁蛋”。'),
    O('谁带得多听谁的', { fam: 1 }, '吵吵闹闹，最后谁也没听谁的。'),
  ], { cast: kids(0, 2) }),

  // ——— 成年的 ———
  c('gambled', ALL, 8, '{who}欠了赌债', '两个生面孔堵在门口，说{who}在赌桌上欠了钱，今天就要。', [
    O('替{who}还了', { cash: -12, who: { health: 1 }, style: 'family' }, '你把钱数给他们，一句话也没说。{who}跪了半宿。'),
    L('跟他们讲理，先还一半', 0.5, 'social', [{ cash: -5, rep: 1 }, '对方见你不慌不忙，收了一半走了。'], [{ cash: -13, who: { health: -6 }, rep: -2 }, '话没说完就动了手，钱一分没少要。']),
    O('谁欠的谁还', { who: { health: -9, talent: 'body' }, rep: -2 }, '{who}去码头扛了半年活，才把账清了。'),
  ], { cast: grown(), alts: [
    { from: 1950, title: '{who}欠了钱', text: '两个生面孔堵在门口，说{who}在外头欠了一笔钱，今天就要。', opts: [['替{who}还了', '你把钱数给他们，一句话也没说。{who}红着眼站了半宿。'], ['跟他们讲理，先还一半', '对方见你不慌不忙，收了一半走了。'], ['谁欠的谁还', '{who}打了半年零工，才把账清了。']] },
    { from: 2014, title: '{who}借了网贷', text: '催收的电话打到了你这里，你才知道{who}在网上借了一圈，利滚着利。', opts: [['替{who}还清，删掉那些软件', '你一笔一笔还清。{who}把手机递过来，让你看着删。'], ['找平台谈，只还本金', '你翻着条文一条条念，对方松了口。'], ['谁借的谁还', '{who}白天上班夜里跑单，半年才把账清了。']] },
  ] }),
  c('venture', ALL, 9, '{who}想自己开个铺子', '{who}把算盘推到你面前，账算了一夜：只差一笔本钱。', [
    L('本钱全出', 0.45, 'calc', [{ cash: 20, who: { talent: 'calc' }, rep: 1, style: 'risk' }, '头一年就回了本，{who}把红利双手捧给你。'], [{ cash: -14, who: { health: -3 } }, '铺子撑了八个月，关张那天{who}一个人擦了招牌。'], 'who'),
    L('只出一半，让{who}自己凑', 0.5, 'calc', [{ cash: 8, who: { talent: 'social' } }, '{who}拉来了搭伙的人，小本生意站住了脚。'], [{ cash: -6 }, '生意不温不火，最后盘给了别人。'], 'who'),
    O('劝{who}安稳做事', { who: { health: -1 }, style: 'thrift' }, '{who}把那张纸折好，收进了抽屉。'),
  ], { cast: grown(20, 45), when: (s) => s.year < 1953 || s.year > 1980, alts: [{ from: 1981, title: '{who}想自己单干', text: '{who}把一张写满数字的纸推到你面前，账算了一夜：只差一笔本钱。' }, { from: 2005, title: '{who}想创业', text: '{who}打开做了一夜的表格给你看，每一行都写着：只差一笔本钱。' }] }),
  c('posting', ALL, 8, '{who}要被派去外地', '东家看中了{who}，要派到外县去管一摊事，工钱多，可一年回不来两趟。', [
    O('去吧，家里有我', { cash: 8, rep: 1, who: { away: true, talent: 'social' }, style: 'work' }, '{who}背着铺盖走了，走到街口又回头看了一眼。'),
    O('留在家里，一家人在一处', { fam: 2, who: { health: 2 }, style: 'family' }, '{who}回绝了东家，晚上多吃了一碗饭。'),
  ], { cast: grown(20, 45, (_s, m) => !!m.job), alts: [{ from: 1950, text: '单位看中了{who}，要调到外省去，待遇高一截，可一年回不来两趟。', opts: [['去吧，家里有我', '{who}上了火车，隔着车窗一直挥手。'], ['留在家里，一家人在一处', '{who}推掉了调令，晚上多吃了一碗饭。']] }] }),
  c('hurt', ALL, 8, '{who}做工受了伤', '{who}被人抬了回来，腿上裹着血布，说是做活时出的事。', [
    L('去讨个说法', 0.5, 'social', [{ cash: 9, who: { health: -5 }, rep: 1, style: 'honest' }, '你一句不让，对方赔了药钱和误工钱。'], [{ cash: -3, rep: -1, who: { health: -8 } }, '对方推得一干二净，你白跑了几趟。']),
    O('先把人治好要紧', { cash: -7, who: { health: 1 }, style: 'family' }, '请了最好的大夫，{who}没落下病根。'),
    O('在家慢慢养', { cash: -2, who: { health: -9 } }, '养了三个月，阴雨天还是疼。'),
  ], { cast: grown(18, 55, (_s, m) => !!m.job) }),
  c('single', ALL, 7, '{who}的婚事', '有人在饭桌上问起{who}怎么还不成家，屋里一下子安静了。', [
    O('替{who}挡回去', { who: { health: 3 }, fam: 1 }, '你说各人有各人的日子。{who}给你添了一碗汤。'),
    O('跟着数落两句', { who: { health: -3 }, rep: 1 }, '{who}放下筷子，回屋去了。'),
  ], { cast: grown(26, 45, (s, m) => !spouseOf(s, m)) }),
  c('medal', ALL, 6, '{who}给家里长了脸', '{who}在外头救了个落水的人，人家敲锣打鼓把匾送上了门。', [
    O('摆两桌，请街坊都来', { cash: -5, rep: 5, style: 'social', flag: 'le_medal' }, '匾挂在堂屋正中，{who}红着脸喝了三杯。'),
    O('把匾收好，照常过日子', { rep: 2, who: { health: 2 }, style: 'honest' }, '{who}说，换了谁都会跳下去。'),
  ], { cast: grown(16, 50), alts: [{ from: 1950, text: '{who}在外头救了个落水的人，人家敲锣打鼓把锦旗送上了门。', opts: [['摆两桌，请街坊都来', '锦旗挂在墙上，{who}红着脸喝了三杯。'], ['把锦旗收好，照常过日子', '{who}说，换了谁都会跳下去。']] }] }),
  c('quarrel_in', ALL, 8, '{who}红着眼收拾包袱', '灶间里拌了几句嘴，{who}一声不吭地收拾起了包袱。', [
    L('两头劝，把话说开', 0.6, 'social', [{ fam: 2, who: { health: 2 }, style: 'family' }, '话说开了，原来只是为了一把盐。'], [{ fam: -2 }, '越劝越乱，一家人三天没在一张桌上吃饭。']),
    O('替{who}说句公道话', { who: { health: 4 }, fam: -1, style: 'honest' }, '{who}把包袱放下了，眼泪也下来了。'),
    O('装作没听见', { fam: -2, who: { health: -3 } }, '包袱在床头放了半个月。'),
  ], { cast: inlaw }),
  c('inlaw_need', ALL, 8, '{who}本家有难处', '{who}本家来了信，说遭了事，想借一笔钱。{who}攥着信，没好意思开口。', [
    O('不等开口，先把钱备好', { cash: -8, rep: 2, who: { health: 4 }, favor: { who: '亲家', kind: '人欠我们', value: 3 }, style: 'charity', flag: 'le_inlaw' }, '{who}转过身去，好一会儿没说话。'),
    O('量力帮一点', { cash: -3, who: { health: 1 }, favor: { who: '亲家', kind: '人欠我们', value: 1 } }, '{who}说，这就很好了。'),
    O('说家里也紧', { who: { health: -4 }, rep: -1, style: 'thrift' }, '{who}把信折好，再没提过。'),
  ], { cast: inlaw }),
  c('inlaw_skill', ALL, 7, '{who}的好手艺', '{who}做的点心端出去，街坊吃了都问哪里买的。', [
    L('支个摊子试试', 0.55, 'craft', [{ cash: 9, who: { talent: 'social' }, style: 'craft' }, '不到晌午就卖光了，还有人来订。'], [{ cash: -4 }, '一连下了十天雨，点心都便宜了自家人。'], 'who'),
    O('留着自家吃', { fam: 2 }, '一家人都胖了些。'),
    O('教给街坊们', { rep: 3, who: { talent: 'social' }, style: 'charity' }, '满街都飘着同一种香味。'),
  ], { cast: inlaw }),

  // ——— 老的 ———
  c('birthday', ALL, 8, '{who}的大寿', '{who}要过大寿了，嘴上说不办，却悄悄把新衣裳拿出来晒了晒。', [
    O('大办，请一台戏', { cash: -12, rep: 5, fam: 2, style: 'family' }, '{who}坐在正中间，笑得合不拢嘴。'),
    O('一家人吃碗长寿面', { cash: -2, fam: 1, who: { health: 3 }, style: 'thrift' }, '{who}把荷包蛋夹给了最小的。'),
    O('把酒席钱捐给穷人', { cash: -7, rep: 6, style: 'charity' }, '{who}说，这个寿过得值。'),
  ], { cast: elder(69), alts: [{ from: 1970, opts: [['大办，在饭店摆十桌', '{who}坐在正中间，笑得合不拢嘴。']] }] }),
  c('slip', ALL, 8, '{who}摔了一跤', '夜里一声闷响，{who}摔在了门槛边，半天起不来。', [
    O('连夜请大夫', { cash: -7, who: { health: 2 }, style: 'family' }, '幸好没伤着骨头。'),
    L('自己推拿敷药', 0.4, 'craft', [{ cash: -1, who: { health: -2 } }, '敷了半个月草药，{who}能下地了。'], [{ cash: -3, who: { health: -14 } }, '拖了几天才发现伤了骨头，{who}再没离开过拐杖。']),
  ], { cast: elder(62), alts: [{ from: 1970, text: '夜里一声闷响，{who}摔在了卫生间，半天起不来。', opts: [['连夜送医院', '拍了片子，幸好没伤着骨头。'], ['在家贴膏药看看', '贴了半个月膏药，{who}能下地了。']] }] }),
  c('cheated', ALL, 7, '{who}买了“神药”', '{who}从走方郎中手里买回一包“神药”，说包治百病，钱已经给了。', [
    L('追上去把钱要回来', 0.5, 'calc', [{ cash: 2, rep: 2, style: 'honest' }, '你在下一条街堵住了他，当众拆穿，钱也退了。'], [{ cash: -5 }, '人早没影了，你白跑了二里地。']),
    O('陪{who}聊聊，不提钱的事', { cash: -4, who: { health: 3 }, style: 'family' }, '{who}说，其实就是想有个人说说话。'),
    O('当面数落一顿', { cash: -3, who: { health: -4 } }, '{who}把药藏到了枕头底下，照吃不误。'),
  ], { cast: elder(62), alts: [{ from: 1990, title: '{who}买了保健品', text: '{who}听了一场“健康讲座”，领回两斤鸡蛋，和一柜子保健品。', opts: [['找上门去退钱', '你带着发票堵在门口，对方退了大半。'], ['陪{who}聊聊，不提钱的事', '{who}说，那边的年轻人天天喊得亲热。'], ['当面数落一顿', '{who}把盒子藏到了床底下，照吃不误。']] }] }),
  c('last_words', ALL, 7, '{who}交代后事', '{who}把你叫到床前，说有几句话，趁还清楚，要先讲明白。', [
    O('一条条记下来', { rep: 1, wish: '把家里的故事写下来', style: 'family' }, '你写满了三页纸，{who}在末尾按了手印。'),
    O('岔开话，说您还硬朗着呢', { who: { health: 3 }, fam: 1 }, '{who}笑了笑，说那就明年再讲。'),
    O('请大夫来调养', { cash: -6, who: { health: 7 } }, '调养了一季，{who}又能去街口晒太阳了。'),
  ], { cast: elder(72) }),

  // ——— 在外的 ———
  c('out_letter', ALL, 9, '{who}来信了', '{who}的信写得很短，绕了半天，末了才说手头有些紧。', [
    O('把钱寄过去', { cash: -7, who: { health: 4 }, favor: { who: '在外的家人', kind: '人欠我们', value: 1 }, style: 'family' }, '过了一个月，{who}回信说都好，字写得比上封大。'),
    L('劝{who}搬回来住', 0.5, 'social', [{ who: { back: true }, fam: 1 }, '年底，{who}带着行李站在了门口。'], [{ who: { health: -1 } }, '{who}回信说，再熬一熬。']),
    O('回信讲讲道理', { who: { talent: 'calc', health: -3 }, style: 'thrift' }, '{who}很久没有再来信。'),
  ], { cast: outKid(), when: (s) => home(s).length <= 9, alts: [{ from: 1990, title: '{who}打来电话', text: '{who}在电话里东拉西扯，临挂断才说手头有些紧。', opts: [['把钱转过去', '过了一个月，{who}打来电话说都好，嗓门亮了不少。'], ['劝{who}搬回来住', '年底，{who}带着行李站在了门口。'], ['在电话里讲讲道理', '{who}很久没有再打来。']] }] }),
  c('out_visit', ALL, 8, '{who}回来过节', '{who}提着大包小包进了门，屋里一下子坐不下了。', [
    O('杀鸡打酒，留住几天', { cash: -4, fam: 2, who: { health: 3 }, style: 'family' }, '走的那天，{who}的包比来时还重。'),
    O('趁人齐，把家事商量了', { rep: 2, who: { talent: 'social' } }, '一桌人说到后半夜，把几件拖着的事都定了。'),
    O('收下东西，早点送出门', { cash: 3, fam: -1, style: 'thrift' }, '{who}在门口站了一会儿，才走。'),
  ], { cast: outKid() }),
  c('out_ill', ALL, 8, '{who}在外头病倒了', '同乡捎来口信，说{who}病倒在外头，身边没个人照应。', [
    O('连夜赶过去照看', { cash: -6, health: -2, who: { cure: true, health: 10 }, style: 'family' }, '{who}睁眼看见你，叫了一声，眼泪就下来了。'),
    O('托人带药带钱', { cash: -4, who: { health: 4 } }, '药到了，人慢慢好起来。'),
    O('先等等消息', { who: { health: -10 }, rep: -1 }, '等来的消息说，人算是熬过来了。'),
  ], { cast: outKid() }),

  // ——— 家业 ———
  c('drought', ALL, 9, '地里旱了', '两个月没下雨，你家田里的土裂开了口子。', [
    L('出钱打一口井', 0.65, undefined, [{ cash: -4, rep: 3, style: 'work', flag: 'le_well' }, '打到三丈深，水冒了出来，半条街都来挑。'], [{ cash: -9 }, '打了两处都是干的，工钱照付。']),
    O('免了今年的租子', { cash: -5, rep: 4, style: 'charity' }, '种地的人家在你门口放了一篮鸡蛋。'),
    O('租子照收', { cash: 3, rep: -4 }, '收是收上来了，背后的话不好听。'),
  ], { when: (s) => s.assets.land >= 2 }),
  c('tenant', ALL, 8, '铺子的租客拖了租', '租你家门面的那户人家，已经三个月没交租了，说生意不好做。', [
    L('坐下来，帮他盘盘账', 0.5, 'calc', [{ cash: 6, rep: 2 }, '你点出两处漏洞，下个月他就把租金补齐了。'], [{ cash: -3 }, '账越盘越亏，租金还是没影。']),
    O('再宽限半年', { cash: -4, rep: 2, favor: { who: '铺子的租客', kind: '人欠我们', value: 2 }, style: 'charity', flag: 'le_tenant' }, '他连着给你作了三个揖。'),
    O('收回铺子另租', { cash: 2, rep: -2, style: 'thrift' }, '他搬走那天，把地扫得干干净净。'),
  ], { when: (s) => (s.assets.shops ?? 0) > 0 }),
  c('rival', ALL, 8, '对面开了一家一样的', '你家门面的正对面，开了一家卖一样东西的，价钱还低一成。', [
    L('比手艺，不比价钱', 0.55, 'craft', [{ cash: 9, rep: 2, style: 'craft' }, '老主顾试了一圈，又都回来了。'], [{ cash: -5 }, '好东西也怕便宜货，这一季亏了。']),
    L('跟着降价，看谁先撑不住', 0.45, 'calc', [{ cash: 7 }, '三个月后，对面挂出了转让的牌子。'], [{ cash: -9 }, '两家都亏，便宜了满街的人。']),
    O('上门喝杯茶，各卖各的', { cash: -1, rep: 2, favor: { who: '对门掌柜', kind: '人欠我们', value: 1 }, style: 'social' }, '两家说好，你卖早市，他卖晚市。'),
  ], { when: (s) => (s.assets.shops ?? 0) > 0 }),
  c('bank_run', [1845, 1948], 8, '钱庄门口排起了队', '街上都在传你存钱的那家要倒，门口挤满了人。', [
    O('赶紧去挤，折价也取', { cash: -3, health: -1, style: 'thrift' }, '你挤掉了一只鞋，总算把手续办了。'),
    L('信得过掌柜，不去凑热闹', 0.6, undefined, [{ cash: 5, rep: 2, style: 'honest' }, '风波过去，掌柜亲自上门谢你，添了一份红利。'], [{ cash: -10 }, '虽没倒，却赖掉了一截，说是“折让”。']),
  ], { when: (s) => (s.assets.bank ?? 0) > 5 * factor(s) }),
  c('dun', ALL, 10, '债主上门', '债主坐在堂屋里，茶喝了三遍，就是不走。', [
    L('诉诉难处，求他宽限', 0.5, 'social', [{ cash: 5, rep: 1 }, '他叹了口气，抹掉了一截利钱。'], [{ cash: -3, rep: -2 }, '他冷笑一声，利钱又添了一笔。']),
    O('变卖几件家什先还些', { cash: 4, fam: -2 }, '屋里空了一角，心里倒松快了些。'),
    O('写下字据，做工抵债', { cash: 7, health: -5, style: 'work' }, '你给他家干了整整一季。'),
  ], { when: (s) => s.assets.debt > 10 * factor(s) }),
  c('bridge', ALL, 8, '修桥的来募捐', '街口的桥塌了半边，领头的人捧着簿子，头一个就来敲你家的门。', [
    O('捐大头，刻上家名', { cash: -18, rep: 7, style: 'charity', flag: 'le_bridge' }, '桥头的石碑上，头一行就是你家。'),
    O('捐一份，不留名', { cash: -8, rep: 3, style: 'honest' }, '簿子上写着“无名氏”，可谁都猜得到。'),
    O('说最近手头不便', { rep: -3, style: 'thrift' }, '领头的人看了看你家的门楼，没说什么。'),
  ], { when: (s) => s.assets.cash > 60 * factor(s) }),
  c('heirloom', ALL, 7, '有人想看看传家宝', '一位懂行的先生打听到你家有件老东西，想借去看几天。', [
    L('借给他看', 0.7, undefined, [{ cash: 5, rep: 4, style: 'social' }, '先生写了一篇文章，你家的名字传到了省城。'], [{ rep: 1, cash: -2 }, '还回来时磕了个角，先生赔了不少不是。']),
    O('请他到家里来看', { cash: -1, rep: 2 }, '先生戴着眼镜看了一下午，茶凉了都没喝。'),
    O('推说早就没了', { rep: -1, style: 'thrift' }, '你把箱子又往里推了推。'),
  ], { when: (s) => s.heirlooms.length > 0 }),

  // ——— 街上 ———
  c('contest', ALL, 8, '街上比手艺', '行会摆开台子比手艺，彩头是一块写着“巧手”的木牌。', [
    L('上台比一场', 0.4, 'craft', [{ cash: 6, rep: 4, style: 'craft' }, '你最后一个收手，满场喝彩。'], [{ rep: 1, health: -1 }, '输了半分，可也没人笑话你。']),
    L('在台下押一注', 0.4, 'calc', [{ cash: 8, rep: -1, style: 'risk' }, '你押的那位赢了。'], [{ cash: -6, rep: -1, style: 'risk' }, '你押的那位手抖了。']),
    O('看个热闹', { fam: 1 }, '一家人看到散场才回。'),
  ], { alts: [{ from: 1950, text: '街上办技能比赛，奖品是一张奖状和一只搪瓷盆。' }, { from: 1995, text: '社区办手艺大赛，头奖是一笔奖金，还能上本地新闻。' }] }),
  c('boat', ALL, 7, '龙舟缺个划手', '端午前一天，街上的龙舟队少了一个人，领队急得满街转。', [
    L('你顶上', 0.45, 'body', [{ rep: 4, health: 2, cash: 3 }, '你们快了半个船头，满河都是锣鼓声。'], [{ rep: 1, health: -4 }, '船在弯道翻了，一船人笑着爬上岸。']),
    O('出钱给大家做身衣裳', { cash: -5, rep: 3, style: 'social' }, '背后印着你家的字号，远远就能看见。'),
    O('在岸上喊两嗓子', { fam: 1 }, '你把嗓子喊哑了。'),
  ]),
  c('chess', ALL, 7, '桥头的棋局', '桥头摆着一盘残棋，围了一圈人。摆棋的老头说，破了局，彩头翻倍。', [
    L('坐下来试试', 0.3, 'calc', [{ cash: 9, rep: 2 }, '你走了一步没人想到的，老头愣了半晌，认了输。'], [{ cash: -5 }, '七步之后你才看明白，那是个套。']),
    O('站着看，回家慢慢想', { talent: 'calc', cash: 0 }, '你在饭桌上用花生摆了三个晚上。'),
    O('劝大家别上当', { rep: 2, style: 'honest' }, '老头收了棋盘，换了座桥。'),
  ]),
  c('purse', ALL, 8, '捡到一个钱袋', '天刚亮，你在街心捡到一个沉甸甸的钱袋，四下没人。', [
    O('坐在原地等失主', { rep: 4, health: -1, style: 'honest', favor: { who: '丢钱的客商', kind: '人欠我们', value: 1 }, flag: 'le_purse' }, '等到晌午，一个客商跌跌撞撞跑来，要给你磕头。'),
    L('先收着，没人问再说', 0.5, undefined, [{ cash: 9, style: 'risk' }, '过了一年也没人来问。'], [{ cash: -2, rep: -5 }, '第三天失主找上门，满街的人都在看。']),
    O('交给官面上', { rep: 2 }, '人家给你写了张收条。'),
  ], { alts: [{ from: 1990, title: '捡到一个钱包', text: '天刚亮，你在公交站捡到一个鼓鼓的钱包，四下没人。', opts: [['坐在原地等失主', '等到中午，一个年轻人跌跌撞撞跑来，连声道谢。'], ['先收着，没人问再说', '过了一年也没人来问。'], ['交给派出所', '民警给你写了张收条。']] }] }),
  c('rumor', ALL, 8, '街上在传你家闲话', '你一进茶馆，说话声就停了。有人在传你家的钱来路不正。', [
    L('当众把话说清楚', 0.5, 'social', [{ rep: 5, style: 'honest' }, '你一句一句说完，传话的人自己先红了脸。'], [{ rep: -4 }, '越描越黑，第二天传得更离谱了。']),
    O('请大家喝茶，一笑了之', { cash: -4, rep: 1, style: 'social' }, '茶喝到第三碗，就没人提这事了。'),
    O('不理会', { rep: -2, health: -1 }, '过了大半年，闲话才换了别人家。'),
  ]),
  c('broker', ALL, 8, '请你做个中人', '两家为一笔买卖争得面红耳赤，都说只信得过你，请你来断。', [
    L('一碗水端平，仔细断', 0.55, 'social', [{ rep: 5, cash: 3, favor: { who: '买卖两家', kind: '人欠我们', value: 1 }, style: 'honest', flag: 'le_broker' }, '两家都服气，当场握了手。'], [{ rep: -3 }, '两家都觉得你偏了心。']),
    L('先查账，再说话', 0.6, 'calc', [{ rep: 3, cash: 4 }, '错在一笔旧账上，查清了，谁都不欠谁。'], [{ health: -2 }, '账本缺了三页，熬了几夜也没查清。']),
    O('推辞不去', { rep: -1 }, '他们另请了别人。'),
  ]),
  c('dog', ALL, 6, '门口来了条狗', '一条瘦狗在门口趴了三天，赶也赶不走。', [
    O('养下来看门', { cash: -1, fam: 1, style: 'charity' }, '它认了门，夜里有动静就叫。'),
    O('喂一顿，送给乡下亲戚', { cash: -1, rep: 1 }, '它坐在车尾，一直看着你家的门。'),
    O('关上门不理', { rep: -1 }, '第四天早上，它不在了。'),
  ]),
  c('storm', ALL, 8, '一夜大风', '风刮了一夜，街上的招牌吹落了一半，几户人家的墙也倒了。', [
    O('先帮孤老家砌墙', { health: -3, rep: 5, favor: { who: '砌墙的那户', kind: '人欠我们', value: 1 }, style: 'charity', flag: 'le_wall' }, '你一身泥回到家，天已经黑透了。'),
    O('先修自己家', { cash: -5, fam: 1 }, '墙补好了，还加固了一道。'),
    L('贩一批砖瓦来卖', 0.55, 'calc', [{ cash: 11, rep: -2, style: 'risk' }, '砖瓦还没卸车就卖光了。'], [{ cash: -6, rep: -1 }, '等你运到，官家的砖瓦也到了，还不要钱。']),
  ]),
  c('plague', [1840, 1949], 8, '街上起了时疫', '一条街上倒下了好几个，家家门上都挂着艾草。', [
    O('关门闭户，熏屋子', { cash: -4, fam: -1, style: 'thrift' }, '一家人闷了四十天，总算躲过去了。'),
    L('出钱施药', 0.6, 'read', [{ cash: -8, rep: 7, style: 'charity', flag: 'le_plague' }, '方子对路，救下了十几个人，街坊送来一块匾。'], [{ cash: -8, rep: 2, fam: -4 }, '药施出去了，病气也带回了家。']),
    O('送家里老小去乡下', { cash: -6, fam: 1 }, '你独自守着空屋子过了一个月。'),
  ]),
  c('night_class', [1912, 1990], 7, '夜校招人', '街口的祠堂办起了夜校，点着汽灯，不收钱，就是费工夫。', [
    O('去学识字算账', { cash: -2, talent: 'read', style: 'study' }, '你把自己的名字写了一整页。'),
    O('去教一门手艺', { rep: 3, health: -1, style: 'craft' }, '学生里有人比你还大两轮。'),
    O('白天太累，不去了', { health: 2 }, '你听着隔壁的读书声睡着了。'),
  ], { alts: [{ from: 1950, text: '街道办起了夜校，拉着电灯，不收钱，就是费工夫。' }] }),
  c('wages', ALL, 8, '工钱拖着不发', '做了一季的活，工钱却一拖再拖，工友们都看着你。', [
    L('带头去要', 0.5, 'social', [{ cash: 9, rep: 4, style: 'honest' }, '几十号人往院里一站，当天就结了账。'], [{ cash: -4, rep: 2, health: -3 }, '钱没要到，还丢了这份活计的下半季。']),
    O('私下找管事的说说', { cash: 4, rep: -2 }, '你的那份给了，别人的没给。'),
    O('再等等', { cash: -4 }, '等到年底，只发了七成。'),
  ], { when: (s) => !!actor(s).job }),
  c('tomb', ALL, 7, '清明上坟', '清明那天，坟头的草长得比人高，碑上的字也看不清了。', [
    O('重新描红，修一修', { cash: -5, rep: 2, style: 'family' }, '你一笔一笔描完，天刚好放晴。'),
    O('带一家老小去除草', { fam: 1, health: -1 }, '年轻的跑在前头，老的在后头慢慢讲。'),
    O('烧点纸，早去早回', { cash: 0, style: 'thrift' }, '纸灰打着旋儿往上飞。'),
  ]),
  c('jar', ALL, 6, '墙缝里的罐子', '拆旧灶台时掉出一个罐子，里面包着钱，不知是哪一辈藏的。', [
    O('拿来贴补家用', { cash: 9 }, '灶台砌得比原来还高了一截。'),
    O('原样藏回去，留给后人', { rep: 1, style: 'family', flag: 'jar_kept' }, '你又往里添了几枚，封上了泥。'),
    L('拿去做笔买卖', 0.45, 'calc', [{ cash: 18, style: 'risk' }, '祖上的运气还在，翻了一番。'], [{ cash: 2 }, '折腾一圈，只剩了个罐子和零头。']),
  ], { when: (s) => !s.flags.some((f) => f.id === 'jar_kept') }),
  c('show', ALL, 7, '戏班子进了街', '戏班子在街口搭了台，锣鼓一响，活计都没心思做了。', [
    O('带全家去看', { cash: -3, fam: 2, style: 'family' }, '回来的路上，一家人都在学唱。'),
    L('在台下摆摊卖瓜子', 0.7, 'social', [{ cash: 6, style: 'work' }, '戏没看着，瓜子卖了三大筐。'], [{ cash: -2 }, '开演就下雨，瓜子全潮了。']),
    O('在家赶活', { cash: 3, health: -1, style: 'work' }, '锣鼓声隔着墙传进来，你跟着打拍子。'),
  ], { alts: [{ from: 1950, title: '街口放露天电影', text: '街口挂起了白布，天没黑，板凳就摆满了。' }, { from: 1995, title: '广场上有演出', text: '文化广场搭起了舞台，音响一开，整条街都听得见。' }] }),
];

/** 家事卡种下的因，隔几十年回来 */
const back = (flag: string, [a, b]: [number, number], title: string, text: string, options: [string, Fx, string][]): Card => ({
  id: `e_${flag}`, kind: 'echo', decade: '回响', tags: ['跨代回响'], weight: 40, title, text, callback: flag,
  options: options.map(([label, fx, r]) => O(label, { ...fx, unflag: flag }, r)),
  when: (s) => { const f = s.flags.find((x) => x.id === flag); return !!f && s.year - f.year >= a && s.year - f.year <= b; },
});
export const LIFE_ECHOES: Card[] = [
  back('le_purse', [12, 60], '丢钱的客商又来了', '一个生人在门口打听，说家里长辈当年丢了钱袋，是你家的人坐在街心等了半天。', [
    ['请进来喝茶', { rep: 3, favor: { who: '客商一家', kind: '人欠我们', value: 2 }, style: 'social' }, '他说，那笔钱后来救活了一家铺子。'],
    ['收下他带来的谢礼', { cash: 10, rep: 1 }, '谢礼沉甸甸的，比当年那个钱袋还重。'],
  ]),
  back('le_bridge', [20, 100], '桥头的石碑', '桥要重修，工匠从泥里挖出一块石碑，头一行刻着你家的名字。', [
    ['再捐一回，把碑立回去', { cash: -8, rep: 6, style: 'family' }, '新桥旧碑，过桥的人都要停下来看一眼。'],
    ['拓一份挂在堂屋', { cash: -1, rep: 2, fam: 1 }, '一家老小围着认那些磨平了的字。'],
  ]),
  back('le_plague', [15, 70], '当年施药救下的人', '来人进门就鞠躬，说那年街上闹时疫，是你家的药把他从鬼门关拉了回来。', [
    ['问问他如今的日子', { rep: 3, style: 'charity' }, '他如今也开了间药铺，穷人来抓药不收钱。'],
    ['托他带家里人学点医理', { kid: 1, talent: 'read', style: 'study' }, '他把那张旧方子一味一味讲给你听。'],
  ]),
  back('le_wall', [12, 60], '那堵墙还在', '当年大风过后你家帮着砌墙的那户，如今日子好了，听说你家要修房，扛着瓦刀来了。', [
    ['让他们搭把手', { cash: 6, fam: 1 }, '三天就完了工，一分工钱不肯收。'],
    ['留下吃饭，工钱照给', { cash: -3, rep: 4, style: 'honest' }, '推了半天，最后把钱塞进了他家老人手里。'],
  ]),
  back('le_well', [20, 100], '那口老井', '县里来人登记老井，问这口井是谁家打的，满街的人都指向你家。', [
    ['立块牌子，接着让人用', { rep: 5, style: 'charity' }, '牌子上只写了一行字：井水不要钱。'],
    ['让公家接过去管', { cash: 8, rep: 1 }, '公家给了一笔补偿，井沿也重新砌过。'],
  ]),
  back('le_inlaw', [10, 50], '亲家的回礼', '亲家那边缓过来了，赶着车上门，说当年那笔钱不等开口就送到，一辈子忘不了。', [
    ['收下，两家常走动', { cash: 12, fam: 1, style: 'social' }, '车上装着粮食、布匹，还有两坛老酒。'],
    ['只收两坛酒', { rep: 4, style: 'honest' }, '酒当晚就开了，两家人喝到月亮偏西。'],
  ]),
  back('le_story', [18, 70], '小时候听的故事', '家里的小辈缠着人讲祖上的事，讲的正是当年趴在膝头听来的那一段，一个字没差。', [
    ['在旁边补上漏掉的', { fam: 2, kid: 1, style: 'family' }, '一屋子人听到灯油见底。'],
    ['写下来，订成一册', { rep: 2, talent: 'read', style: 'study' }, '封皮上写着：家里的事。'],
  ]),
  back('le_medal', [20, 90], '堂屋的旧匾', '有人上门认匾，说当年落水被救起来的，就是他家的老人。', [
    ['摆饭，两家认个亲', { cash: -3, rep: 4, favor: { who: '落水人的后代', kind: '人欠我们', value: 2 }, style: 'social' }, '老人临终前一直念着这件事。'],
    ['说都是该做的', { rep: 3, style: 'honest' }, '他在匾前站了很久，才告辞。'],
  ]),
  back('le_tenant', [8, 45], '当年拖租的租客', '当年拖租、你家宽限了半年的那个租客，如今生意做大了，专程回来还这份情。', [
    ['请他带带自家生意', { cash: 14, style: 'risk' }, '他把进货的门路全告诉了你。'],
    ['叙叙旧就好', { rep: 3, fam: 1 }, '他说，那半年要是没宽限，就没有后来了。'],
  ]),
  back('le_broker', [12, 60], '还是信得过你家', '当年你家断过的那笔买卖，两家的后人又为别的事争了起来，说老规矩，还找你家。', [
    ['照老规矩，一碗水端平', { rep: 5, health: -1, style: 'honest' }, '两家当着你的面，又握了一回手。'],
    ['让他们自己坐下谈', { rep: 1, talent: 'social' }, '茶续了四回，他们自己谈妥了。'],
  ]),
  back('jar_kept', [25, 110], '又见那个罐子', '拆灶台的时候，那个罐子又掉了出来，里头除了老钱，还多了几枚当年添进去的。', [
    ['添上几枚，再封回去', { cash: -2, rep: 2, fam: 1, style: 'family' }, '你在封泥上按了个手印。'],
    ['这回派上用场了', { cash: 14, style: 'thrift' }, '你对着空灶台作了个揖，把钱收下了。'],
  ]),
];

/** 通用卡的年代说法：同一件事，民国、新社会、如今各有各的讲法。选项效果不变 */
export const GEN_ALTS: Record<string, CardAlt[]> = {
  g_sick: [{ from: 1980, text: '换季流感，你也没躲过去，烧了两天，浑身发软。', opts: [['去医院看看', '挂了三天水，人好了大半。'], ['扛着，多喝热水', '你硬扛过去，人瘦了一圈。'], ['喝姜汤发汗', '出了一身汗，松快了些。']] }],
  g_kid_sick: [{ from: 1965, text: '半夜里孩子烧得滚烫，体温计的红线一直往上走。', opts: [['抱去医院挂急诊', '天亮时，烧退了。'], ['在家擦身子守着', '烧退得慢，熬了几天。']] }],
  g_wedding: [{ from: 1992, text: '街坊在酒店办喜酒，请帖上印着烫金的字，红包的行情又涨了。', opts: [['包个厚红包', '主家送你到门口，连声道谢。'], ['随个普通的', '你随了常例。'], ['帮忙张罗车队和酒席', '你忙前忙后，被请到了主桌。']] }],
  g_funeral: [{ from: 1992, text: '街坊去世了，灵堂设在小区楼下，缺人手。' }],
  g_cheat: [
    { from: 1950, text: '一个自称“上头有人”的人，说能替你弄到紧俏的批条。' },
    { from: 1992, text: '一个多年不见的熟人，拉你去听一堂“改变命运”的课。', opts: [['交钱入伙', '你的钱打了水漂。'], ['只买一套产品', '你吃了个小亏。'], ['当场拆穿', '']] },
    { from: 2008, text: '你被拉进一个“理财群”，群里天天有人晒收益。', opts: [['跟着投', '群一夜之间解散了，钱打了水漂。'], ['投一点试试', '你吃了个小亏。'], ['当场拆穿', '']] },
  ],
  g_roof: [{ from: 1992, title: '楼上漏水', text: '天花板上洇出一大片水渍，滴滴答答落在床头。', opts: [['请师傅重做防水', '修好了，墙也重新刷了。'], ['自己踩着凳子补', '你自己补了，腰酸了几天。'], ['拿盆接着', '一家人床边摆了几个盆。']] }],
  g_thief: [{ from: 1950, opts: [['报派出所', '东西没找回来，倒是有了个说法。']] }, { from: 1992, opts: [['报警', '东西没找回来，倒是有了个说法。'], ['自认倒霉', '你把锁换了。'], ['装一道防盗门', '夜里踏实多了。']] }],
  g_quarrel: [
    { from: 1950, opts: [['找他理论', '两家吵了一顿，最后各让一步。'], ['忍让', '你把话咽了回去，街坊都说你厚道。'], ['请居委会评理', '居委会各打五十大板。']] },
    { from: 1998, text: '邻居把杂物堆到了楼道里，你家的门只能开一半。', opts: [['找他理论', '两家吵了一顿，最后各让一步。'], ['忍让', '你侧着身子进出，邻居自己不好意思了。'], ['请物业评理', '物业贴了张告示，各打五十大板。']] },
  ],
  g_old: [{ from: 1975, text: '家里的老人住了院，一家人轮流守在床边。' }],
  g_job_lost: [{ from: 2000, text: '你这一行越来越不景气，群里天天有人说要散伙。' }],
  g_help: [{ from: 1985, text: '远房亲戚带着孩子进城找活，说要在你家住一阵。', opts: [['收下孩子，当自家的养', '大人进厂干活，孩子从此留在你家。'], ['只留他们住一阵', '他们在客厅支了张床，两个月后租到了房子。']] }],
  g_lucky: [{ from: 1992, text: '一笔你早就不指望的旧账，忽然有人连本带利还了回来。' }],
};
