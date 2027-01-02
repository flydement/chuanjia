import { AFFAIR_AGE, AFFAIR_START, bloodFor, cousinsOf, wivesOf, claimant, selfTie, sonFor, fosterFor, tieOf, widowFor } from './affair';
import { actor, ageOf, factor, head, home, spouseOf } from './state';
import type { Card, CardAlt, Fx, GameState, Member, Opt, TalentKey } from './types';

/** 婚外的牵扯和家里的闲话：只写流言、取舍和后果。牵涉的人都已成年 */
const O = (label: string, fx: Fx, r: string, need?: number): Opt => ({ label, fx, r, need });
const L = (label: string, p: number, key: TalentKey | undefined, good: [Fx, string], bad: [Fx, string]): Opt =>
  ({ label, fx: {}, luck: { p, key, good: { fx: good[0], r: good[1] }, bad: { fx: bad[0], r: bad[1] } } });
interface More { cast?: (s: GameState) => Member[]; when?: (s: GameState) => boolean; alts?: CardAlt[] }
const c = (id: string, weight: number, title: string, text: string, options: Opt[], more: More = {}): Card =>
  ({ id: `af_${id}`, kind: 'gen', decade: '家事', tags: ['家事'], weight, title, text, options, cast: more.cast, alts: more.alts, when: (s) => (!more.when || more.when(s)) && (!more.cast || more.cast(s).length > 0) });
const self = (s: GameState): boolean => actor(s).id === head(s).id;
const wifeOf = (s: GameState): Member | undefined => { const m = spouseOf(s, actor(s)); return m && !m.away ? m : undefined; };

export const AFFAIR_CARDS: Card[] = [
  c('meet', 5, '一个说得上话的人', '这阵子在外头常碰见一个人，话投机，一坐就是半天。回家的路，你走得一天比一天慢。', [
    O('从此绕道走', { style: 'family' }, '你换了条路回家，路远些，心里踏实些。'),
    L('只当个朋友', 0.5, 'social', [{ talent: 'social' }, '话说在明处，两家后来还成了常来往的朋友。'], [{ rep: -4 }, '你没当回事，街坊却当了回事。']),
    O('在城外赁间屋，把人安置下', { affair: 'start', cash: -AFFAIR_START }, '钥匙有两把，一把在你袖子里。', AFFAIR_START),
  ], { when: (s) => self(s) && !s.affairs?.length && ageOf(s, actor(s)) >= AFFAIR_AGE && ageOf(s, actor(s)) <= 60 && !!wifeOf(s) && s.assets.cash > 30 * factor(s), alts: [{ from: 1950, opts: [['从此绕道走', '你换了条路回家，路远些，心里踏实些。'], ['只当个朋友', '话说在明处，两家后来还成了常来往的朋友。'], ['在外头租间房，把人安置下', '钥匙有两把，一把藏在办公桌里。']] }] }),
  c('show', 22, '外头的人找上门来', '你在外头养着的人站在院门口，行李就搁在脚边，说不想再躲躲藏藏。', [
    O('开门，接进家里', { affair: 'home', rep: -2 }, '门开了，一院子的人都没有说话。'),
    O('当面说清，从此断了', { affair: 'end', cash: -8, rep: -1 }, '你给了一笔安家的钱，看着那人走出了巷子。'),
    L('哄回去，慢慢再说', 0.45, 'social', [{}, '好说歹说，总算把人送了回去。'], [{ rep: -6, affair: 'leak' }, '话没说完，家里人已经站在了门里。']),
  ], { when: (s) => self(s) && s.affairs?.[0]?.of === actor(s).id }),
  c('claim', 26, '门口来认亲的人', '门口站着一个人，手里攥着半块旧玉，说自己是你家留在外头的骨肉。另外半块，就压在家里的箱底。', [
    O('认下，写进家谱', { natural: 'take', rep: -2, style: 'family' }, '你在家谱上添了一行字，墨迹干得很慢。'),
    O('给一笔钱，请回', { natural: 'drop', cash: -12, rep: -1 }, '那人把钱放在石阶上，只带走了那半块玉。', 12),
    L('说认错了门', 0.5, 'social', [{ natural: 'drop', rep: -1 }, '那人看了你很久，说了声打扰。'], [{ natural: 'drop', rep: -8 }, '半块玉在街坊手里传了一圈，谁都看得出是一对。']),
  ], { when: (s) => self(s) && !!claimant(s) }),
  c('mate', 14, '{who}瞒着你的事', '街坊吞吞吐吐告诉你，{who}这些日子常往城东去，那里并没有亲戚。', [
    L('开诚布公谈一次', 0.5, 'social', [{ who: { bond: 18 }, style: 'honest' }, '{who}说，那人不过是肯听自己说话。你们说到了天亮。'], [{ who: { bond: -12 } }, '{who}只说了一句：你什么时候问过我？']),
    O('过不下去了，分开吧', { rep: -3, who: { leave: true } }, '东西分成了两份，{who}走的时候没有回头。'),
    O('当作不知道', { rep: -2, who: { bond: -6 } }, '你什么也没说，只是夜里睡得越来越晚。'),
  ], { cast: (s) => { const m = self(s) ? wifeOf(s) : undefined; return m?.inLaw && (m.bond ?? 50) < 38 ? [m] : []; } }),
  c('kin', 12, '{who}在外头有人了', '{who}隔三差五不回家，问起来，话总是对不上。家里人其实都看明白了。', [
    L('叫到跟前，说一说', 0.5, 'social', [{ who: { bond: 12 }, style: 'family' }, '{who}低头听完，第二天就把外头的事了断了。'], [{ rep: -3, who: { bond: -15 } }, '{who}嘴上认了错，没几天又不见了人。']),
    O('断了{who}的零用钱', { who: { bond: -4, health: -3 } }, '没了钱，外头的人也就散了，{who}消沉了好一阵。'),
    O('小两口的事，让他们自己理', { rep: -3, who: { bond: -12 } }, '屋里吵了半个月，后来连吵都不吵了。'),
  ], { cast: (s) => (self(s) ? home(s).filter((m) => !m.inLaw && m.id !== s.headId && ageOf(s, m) >= 22 && ageOf(s, m) <= 55 && !!spouseOf(s, m)) : []) }),
  c('widow', 40, '{who}和兄长的遗孀', '{who}隔三差五去替兄长的遗孀挑水劈柴，日子长了，两人说话都不看对方的眼睛。闲话已经传到了族里。', [
    O('问过两人的意思，成全他们', { rep: -6, who: { wed: 'widow' }, style: 'family' }, '没有摆酒，只在祖宗牌位前磕了三个头。族里好几位长辈没有来。'),
    O('不成亲，也不拦着，由他们私下来往', { who: { tie: 'widow' } }, '你什么也没说，只是夜里听见院门响，翻了个身。'),
    O('打发{who}出门谋生', { rep: -1, who: { away: true } }, '{who}走的那天，那扇窗子一直关着。'),
  ], { cast: (s) => (self(s) ? home(s).filter((m) => m.id !== s.headId && !!widowFor(s, m)) : []) }),
  c('inlaw', 7, '街上说的那句话', '街上有人嚼舌头，说你和儿媳{who}走得太近。话传到儿子耳朵里，饭桌上没有一个人开口。', [
    O('让小两口搬出去住', { rep: -1, who: { away: true } }, '车装好了，儿子朝你拱了拱手，没有说话。'),
    L('当着全家把话说清楚', 0.5, 'social', [{ rep: 2, style: 'honest' }, '话摊开来说，倒没什么说不清的。儿子给你添了碗饭。'], [{ rep: -7, fam: -2 }, '越说越乱，隔墙站满了听的人。']),
    O('是真的，只求瞒住', { who: { tie: 'inlaw', bond: -15 } }, '你没有辩白。从这天起，这个院子里有了一件不能说的事。'),
  ], { cast: (s) => { const a = actor(s); return self(s) && a.sex === 'm' && ageOf(s, a) >= 40 ? home(s).filter((m) => m.inLaw && m.sex === 'f' && !m.concubine && !tieOf(s, m.id) && !tieOf(s, a.id) && m.spouseId !== a.id && ageOf(s, m) >= 20 && !!spouseOf(s, m)?.parents.includes(a.id)) : []; } }),
  c('blood', 3, '{who}和你', '{who}和你一母同胞，小时候相依为命。近来你们都躲着对方的眼睛，也都不肯提说亲的事。你心里明白，这是说不出口的。', [
    O('划清界限，再不单独见面', { who: { health: -2 }, style: 'family' }, '那天以后，你们说话总隔着一张桌子。日子久了，也就真的只是手足了。'),
    O('送{who}去远处投亲', { who: { away: true } }, '车走得很慢，你站在门里，没有送出去。'),
    O('割舍不下，瞒着所有人', { who: { tie: 'blood' } }, '从这天起，你们有了一件到死都不能说的事。'),
  ], { cast: (s) => (self(s) ? home(s).filter((m) => m.id !== s.headId && bloodFor(s, m)?.id === s.headId) : []) }),
  c('sister', 6, '{who}递来的那碗汤', '{who}嫁进门有些年头了。你病的那几天，汤药都是{who}送来的，送得比谁都勤。病好了，碗还是照样端来。', [
    O('谢过，往后让别人送', { rep: 1, style: 'family' }, '碗从此由别人端来，汤淡了一些，日子清静了许多。'),
    O('劝那一房另过', { who: { away: true } }, '分家那天，{who}把那只碗留在了灶台上。'),
    O('把汤喝了，什么也不说', { who: { tie: 'sister' } }, '这件事只有你们两个知道。一个屋檐底下，最难瞒的也是这种事。'),
  ], { cast: (s) => (self(s) ? home(s).filter((m) => selfTie(s, m, 'sister')) : []) }),
  c('step', 14, '父亲的妾', '{who}是父亲的妾，住在西屋。年纪与你差不了许多，见了你却要按名分称呼。近来两人说话，越来越短。', [
    O('按长辈的礼数奉养', { cash: -2, rep: 2, style: 'family' }, '逢年过节，你按礼数问安，一次也没有落下。'),
    O('备一份钱，送{who}回娘家', { cash: -6, who: { away: true } }, '{who}收下了钱，临走在院子里站了很久。'),
    O('这份名分，谁也没守住', { who: { tie: 'step' } }, '古书里管这叫“烝”，写下来的都没有好结局。你们说话的声音，压得比风还低。'),
  ], { cast: (s) => (self(s) ? home(s).filter((m) => selfTie(s, m, 'step')) : []) }),
  c('son', 16, '西屋的灯', '夜里起身，你看见西屋的灯还亮着，{who}和家里那个年纪相当的儿子隔着窗说话，听见脚步声，两个人都停了。', [
    O('咳一声走开，只当没看见', { who: { tie: 'son' } }, '第二天饭桌上，谁的筷子都放得很轻。'),
    O('把{who}许给他，明着过', { who: { give: true }, rep: -5 }, '族里的老人摇着头走了。话难听，可总算不必再躲着人。'),
    O('还了身契，送{who}归家', { cash: -6, who: { leave: true }, rep: 1 }, '车走的那天，西屋的窗一直关着。'),
  ], { when: (s) => self(s) && s.year < 1950, cast: (s) => home(s).filter((m) => !!sonFor(s, m)) }),
  c('gift', 6, '一份推不掉的礼', '席散之后，做东的朋友叫出一位女子，说与你投缘，就把人送与你，身契也一并递了过来。她站在灯影里，始终没有抬头。', [
    O('收下，带回家里', { gift: true, rep: -1 }, '车里多坐了一个人，一路上谁也没有说话。'),
    O('推说家里清贫，谢绝了', { rep: 2, style: 'family' }, '朋友笑你迂，你也陪着笑了笑。'),
    O('收下身契，当场还给她', { cash: -5, rep: 4, style: 'charity' }, '她捧着那张纸看了很久。你另给了盘缠，让人送她回乡。', 5),
  ], { when: (s) => { const a = actor(s); return self(s) && s.year < 1912 && a.sex === 'm' && ageOf(s, a) >= 28 && ageOf(s, a) <= 60 && s.rep >= 40 && !!wifeOf(s) && !home(s).some((m) => m.concubine && m.spouseId === a.id); } }),
  c('cousin', 3, '{who}来信了', '表亲{who}来了一封信，说的都是小时候的事，末尾一句写了又涂掉，对着光还能认出来。', [
    O('回一封客气的信', { rep: 1 }, '信写得周全，连落款都挑不出毛病。往后来信渐渐少了。'),
    O('把信收进箱底，不回', { health: -1 }, '许多年后有人翻出来，问你这是谁写的，你说忘了。'),
    O('约在老地方见一面', { who: { tie: 'cousin' } }, '你们从小就认得那条路，闭着眼也走得到。'),
  ], { cast: (s) => (self(s) ? cousinsOf(s, 'cousin') : []) }),
  c('clan', 4, '同一个祖父', '祭祖那天，堂亲{who}跪在你旁边。起身的时候，两人的袖子搭在一处，谁也没有先抽开。', [
    O('往后祭祖，隔开站', { rep: 1, style: 'family' }, '族里没人看出什么。只有你知道，为什么换了位置。'),
    O('托人给{who}在外头找份差事', { cash: -3, who: { away: true, talent: 'social' } }, '{who}走得很远，逢年过节才有一句问候。'),
    O('瞒着全族，私下来往', { who: { tie: 'clan' } }, '同一个姓，同一本家谱。这件事要是传开，祠堂里是站不住脚的。'),
  ], { cast: (s) => (self(s) ? cousinsOf(s, 'clan') : []) }),
  c('blood_kin', 3, '{who}的心事', '你撞见{who}和一母同胞的手足在廊下相对落泪。两人都已成年，都不肯说亲。再往下想，你后背发凉。', [
    O('送{who}出远门，从此少见', { who: { away: true } }, '{who}走的那天没有回头。家里谁也没有问为什么。'),
    L('关起门来，把利害说清', 0.5, 'social', [{ style: 'family' }, '话说得很重，两个人都跪下了。往后再没有出过岔子。'], [{ rep: -4, fam: -2 }, '墙外有耳，闲话传了半条街，好在没有人拿得出凭据。']),
    O('装作什么也没看见', { who: { tie: 'blood' } }, '你转身走开，脚步放得很轻。有些事，看见了就再也忘不掉。'),
  ], { cast: (s) => (self(s) ? home(s).filter((m) => m.id !== s.headId && !m.spouseId && !!bloodFor(s, m) && bloodFor(s, m)!.id !== s.headId) : []) }),
  c('aunt', 5, '{who}留的那盏灯', '{who}嫁进族里这些年，论辈分你要低头行礼，论年纪其实差不了多少。天黑了你送东西过去，灯一直留到你走。', [
    O('放下东西就走，礼数做足', { rep: 1, style: 'family' }, '你在门外行了礼，没有进屋。往后东西都托人送去。'),
    O('逢年过节，叫上一大家子同去', { cash: -1, rep: 1 }, '人一多，话就好说了。那盏灯再没有单独为谁留过。'),
    O('坐到灯油燃尽', { who: { tie: 'aunt' } }, '辈分隔着一层，这层纸一旦破了，族里谁也不会替你们说话。'),
  ], { cast: (s) => (self(s) ? wivesOf(s, 'aunt') : []) }),
  c('nwife', 5, '{who}来借米', '{who}嫁进族里没有几年，日子过得冷清，隔些天就来借一回米。米借了又还，还了又借，缸里其实从没有空过。', [
    O('叫全家都在的时候来拿', { rep: 1, style: 'family' }, '往后院门大开着，米一升一升量得清清楚楚。'),
    O('送一石米去，免得再跑', { cash: -3, rep: 1 }, '{who}看着那石米，说了声谢，很久没有再来。'),
    O('米缸旁边，多说了几句话', { who: { tie: 'nwife' } }, '论辈分，你是长辈。正因为是长辈，这件事更见不得光。'),
  ], { cast: (s) => (self(s) ? wivesOf(s, 'nwife') : []) }),
  c('foster', 30, '{who}和一道长大的人', '{who}是抱养来的，和家里亲生的一道长大，没有血缘。如今两人都成年了，忽然一起跪在你面前，说想成亲。', [
    O('没有血缘，成全他们', { rep: -4, who: { wed: 'foster' }, style: 'family' }, '喜酒只摆了一桌。改口的时候，两个人都红了眼圈。'),
    O('不成亲，由他们私下来往', { who: { tie: 'foster' } }, '人前他们还是兄妹相称，只是谁都不再提说亲的事。'),
    O('让{who}出去闯几年再说', { who: { away: true, talent: 'social' } }, '{who}背着包袱走了，每个月都有信来，信封上写着两个人的名字。'),
  ], { cast: (s) => (self(s) ? home(s).filter((m) => !!fosterFor(s, m)) : []) }),
];
