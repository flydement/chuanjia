import { actor, home, spouseOf } from './state';
import type { Card, CardAlt, Fx, GameState, Member, Opt, TalentKey } from './types';

/** 入门的人带来的毛病，闹出来的事。点到谁，效果就落在谁身上 */
const O = (label: string, fx: Fx, r: string, need?: number): Opt => ({ label, fx, r, need });
const L = (label: string, p: number, key: TalentKey | undefined, good: [Fx, string], bad: [Fx, string], need?: number): Opt =>
  ({ label, fx: {}, need, luck: { p, key, good: { fx: good[0], r: good[1] }, bad: { fx: bad[0], r: bad[1] } } });
const mate = (flaw: string) => (s: GameState): Member[] => { const m = spouseOf(s, actor(s)); return m && !m.away && m.inLaw && m.flaw === flaw ? [m] : []; };
const kin = (flaw: string) => (s: GameState): Member[] =>
  home(s).filter((m) => m.inLaw && !m.concubine && m.flaw === flaw && m.id !== s.headId && m.id !== actor(s).id && m.spouseId !== actor(s).id && !!spouseOf(s, m));
const any = (flaw: string) => (s: GameState): Member[] => [...mate(flaw)(s), ...kin(flaw)(s)];

const c = (id: string, weight: number, title: string, text: string, options: Opt[], cast: (s: GameState) => Member[], alts?: CardAlt[]): Card =>
  ({ id: `fl_${id}`, kind: 'gen', decade: '家事', tags: ['家事'], weight, title, text, options, cast, alts, when: (s) => cast(s).length > 0 });

export const FLAW_CARDS: Card[] = [
  c('letter', 20, '压在箱底的信', '你在{who}的箱子底下看见一封没有落款的信，纸折得很旧，是成亲以前的人写来的。', [
    L('坐下来问个明白', 0.55, 'social', [{ who: { mend: true, bond: 10 }, style: 'honest' }, '{who}当着你的面把信烧了，往后再没提过那个人。'], [{ who: { bond: -14 } }, '话越说越重，{who}抱着被子去了西屋。']),
    O('放回原处，当没看见', { who: { bond: -5 } }, '箱子合上了，你们都比平日客气。'),
    O('请长辈来评理', { rep: -4, who: { mend: true, bond: -20 } }, '{who}跪着认了错，断了往来，可看你的眼神也变了。'),
  ], mate('有旧相好')),
  c('caller', 16, '有人要见{who}', '一个面生的人在巷口站了半天，说要见{who}一面。街坊都从门缝里往外看。', [
    L('让两人当面说清楚', 0.6, 'social', [{ rep: 1, who: { mend: true, bond: 8 } }, '{who}只说了一句“我有家了”，那人点点头，走了。'], [{ rep: -6, who: { leave: true } }, '第二天一早，{who}的枕头边只留下一封信。']),
    O('给几个钱，请那人走远', { cash: -6, who: { bond: -4 } }, '那人收了钱，走得不算快。'),
    O('好聚好散，放{who}走', { rep: -2, style: 'honest', who: { leave: true } }, '你写了一纸文书，送到巷口。'),
  ], mate('有旧相好')),
  c('gossip', 14, '{who}的闲话', '街上传开了，说{who}成亲以前有过一个相好，如今还有书信来往。', [
    L('让小两口自己说开', 0.55, undefined, [{ who: { mend: true, bond: 6 }, style: 'family' }, '屋里的灯亮了一夜，第二天两人一道出的门。'], [{ rep: -2, fam: -1, who: { bond: -12 } }, '屋里吵了一夜，谁劝也不听。']),
    O('请几位街坊吃饭，话就到这里', { cash: -4, rep: -1 }, '饭吃完了，这事没人再当面提。'),
    O('不去理它', { rep: -4 }, '闲话长了腿，走得比人快。'),
  ], kin('有旧相好')),
  c('temper', 14, '{who}摔了碗', '为一点小事，{who}在饭桌上摔了碗，一家人谁也没敢再动筷子。', [
    L('等气消了，慢慢劝', 0.5, 'social', [{ who: { mend: true, bond: 6 }, style: 'family' }, '{who}低着头把碎碗捡了，从那以后，火气小了许多。'], [{ who: { bond: -4 } }, '话没说两句，又摔了一只。']),
    O('当场说个对错', { fam: -2, who: { bond: -8 } }, '嗓门一个比一个高，隔壁都听见了。'),
    O('都让着些', { fam: -1, who: { bond: 3 } }, '碎碗扫了出去，饭接着吃。'),
  ], any('脾气差')),
  c('dice', 14, '{who}输了一夜', '天快亮时{who}才回来，钱袋是空的，欠条倒有三张。', [
    L('替着还清，立个字据', 0.5, undefined, [{ cash: -8, who: { mend: true, bond: 8 } }, '字据贴在灶台上，{who}果真再没去过。'], [{ cash: -8, who: { bond: -3 } }, '字据还在墙上，人又不见了。']),
    O('谁欠的谁去还', { rep: -3, who: { bond: -8, health: -6 } }, '{who}去给人做了两个月的苦工，才把账平了。'),
    O('不声不响还了', { cash: -8, rep: 1, who: { bond: 3 } }, '{who}看着你数钱，一句话也没说。'),
  ], any('嗜赌')),
  c('hidden', 14, '{who}瞒着的病', '{who}夜里疼得睡不着，才说出来，这是打小落下的病根。', [
    L('请最好的大夫来看', 0.6, undefined, [{ cash: -10, who: { mend: true, health: 15, bond: 8 } }, '换了三个方子，{who}的脸上总算有了血色。'], [{ cash: -10, who: { health: 4, bond: 5 } }, '大夫摇头，说只能慢慢养着。'], 10),
    O('重活都不让{who}沾手', { health: -2, who: { health: 6, bond: 5 } }, '你多担了些，{who}的气色好了一点。'),
    O('怪媒人当初没说实话', { rep: -2, who: { bond: -10 } }, '媒人赔着笑，{who}在里屋听得清清楚楚。'),
  ], any('身体有隐疾')),
  c('boast', 14, '{who}夸下的海口', '{who}在茶馆里说，你家能借出一百石粮。第二天一早，门口就排起了队。', [
    O('认了，能帮的都帮', { cash: -8, rep: 5, style: 'charity' }, '有的帮成了，有的没帮成，都说你家厚道。'),
    L('让{who}自己去圆', 0.45, undefined, [{ rep: 3 }, '{who}连说带比划，硬是把一队人哄得高高兴兴回了家。'], [{ rep: -4 }, '越圆越大，最后连你也被说了进去。']),
    O('一家一家去赔不是', { rep: -2, who: { mend: true, bond: -4 } }, '{who}跟在你后头走了一条街，脸红到耳根，往后话少了。'),
  ], any('好吹牛'), [{ from: 1950, text: '{who}在饭桌上跟人说，你家能帮着安排工作。第二天一早，门口就排起了队。' }]),
];
