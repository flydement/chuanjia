import { AFFAIR_AGE, AFFAIR_START, bloodFor, claimant, fosterFor, tieOf, widowFor } from './affair';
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
  ], { when: (s) => self(s) && !s.affair && ageOf(s, actor(s)) >= AFFAIR_AGE && ageOf(s, actor(s)) <= 60 && !!wifeOf(s) && s.assets.cash > 30 * factor(s), alts: [{ from: 1950, opts: [['从此绕道走', '你换了条路回家，路远些，心里踏实些。'], ['只当个朋友', '话说在明处，两家后来还成了常来往的朋友。'], ['在外头租间房，把人安置下', '钥匙有两把，一把藏在办公桌里。']] }] }),
  c('show', 22, '外头的人找上门来', '你在外头养着的人站在院门口，行李就搁在脚边，说不想再躲躲藏藏。', [
    O('开门，接进家里', { affair: 'home', rep: -2 }, '门开了，一院子的人都没有说话。'),
    O('当面说清，从此断了', { affair: 'end', cash: -8, rep: -1 }, '你给了一笔安家的钱，看着那人走出了巷子。'),
    L('哄回去，慢慢再说', 0.45, 'social', [{}, '好说歹说，总算把人送了回去。'], [{ rep: -6, affair: 'leak' }, '话没说完，家里人已经站在了门里。']),
  ], { when: (s) => self(s) && s.affair?.of === actor(s).id }),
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
  c('blood_kin', 3, '{who}的心事', '你撞见{who}和一母同胞的手足在廊下相对落泪。两人都已成年，都不肯说亲。再往下想，你后背发凉。', [
    O('送{who}出远门，从此少见', { who: { away: true } }, '{who}走的那天没有回头。家里谁也没有问为什么。'),
    L('关起门来，把利害说清', 0.5, 'social', [{ style: 'family' }, '话说得很重，两个人都跪下了。往后再没有出过岔子。'], [{ rep: -4, fam: -2 }, '墙外有耳，闲话传了半条街，好在没有人拿得出凭据。']),
    O('装作什么也没看见', { who: { tie: 'blood' } }, '你转身走开，脚步放得很轻。有些事，看见了就再也忘不掉。'),
  ], { cast: (s) => (self(s) ? home(s).filter((m) => m.id !== s.headId && !m.spouseId && !!bloodFor(s, m) && bloodFor(s, m)!.id !== s.headId) : []) }),
  c('foster', 30, '{who}和一道长大的人', '{who}是抱养来的，和你家亲生的孩子一道长大，没有血缘。如今两人都成年了，忽然一起跪在你面前，说想结为夫妻。', [
    O('没有血缘，成全他们', { rep: -4, who: { wed: 'foster' }, style: 'family' }, '喜酒只摆了一桌。改口的时候，两个人都红了眼圈。'),
    O('不成亲，由他们私下来往', { who: { tie: 'foster' } }, '人前他们还是兄妹相称，只是谁都不再提说亲的事。'),
    O('让{who}出去闯几年再说', { who: { away: true, talent: 'social' } }, '{who}背着包袱走了，每个月都有信来，信封上写着两个人的名字。'),
  ], { cast: (s) => (self(s) ? home(s).filter((m) => !!fosterFor(s, m)) : []) }),
];
