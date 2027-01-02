import { DAILY_CARDS } from './cards_daily';
import { AFFAIR_CARDS } from './cards_affair';
import { FLAW_CARDS } from './cards_flaw';
import { PERIL_CARDS } from './cards_peril';
import type { Card, Fx, GameState, Opt } from './types';
import { ERA_CARDS, canTakeIn, kidAt, siblingAt, spouseNow, widowed } from './cards_era';
import { GEN_ALTS, LIFE_CARDS, LIFE_ECHOES } from './cards_life';
import { ANCIENT_CARDS, ANCIENT_EPOCHS } from './cards_ancient';
import { JOB_CARDS } from './cards_job';
import { ALL_ERAS, decadeOf, eraOf } from './world';
import { actor, ageOf, hasAdoptedChild, hasFlag, hasKidAt, home, since, wealth } from './state';

type W = (s: GameState) => boolean;
const O = (label: string, fx: Fx, r?: string, more?: Partial<Opt>): Opt => ({ label, fx, r, ...more });
const isF: W = (s) => actor(s).sex === 'f';
const isM: W = (s) => actor(s).sex === 'm';
const flagPre = (s: GameState, pre: string): { id: string; year: number } | undefined => s.flags.find((f) => f.id.startsWith(pre));

function card(id: string, kind: Card['kind'], range: [number, number], weight: number, title: string, text: string, options: Opt[], more?: { when?: W; tags?: string[]; big?: boolean; callback?: string }): Card {
  const w = more?.when;
  return {
    span: range, id, kind, decade: decadeOf(range[0]), tags: more?.tags ?? [], weight, title, text, options, big: more?.big, callback: more?.callback,
    when: (s) => s.year >= range[0] && s.year <= range[1] && (!w || w(s)),
  };
}

/** 时代大事：固定年份，停表选择，同年先于普通卡 */
const EPOCH: Card[] = [];
const ep = (year: number, title: string, text: string, options: Opt[], when?: W): void => {
  const c = card(`epoch_${year}`, 'epoch', [year, year], 1000, title, text, options, { big: true, tags: ['时代大事'], when });
  EPOCH.push(c);
};
ep(1840, '洋货进街', '通商的消息传到了清溪县。街口多了一家卖洋火、洋布的铺子，货郎们都在议论。', [
  O('赊一批洋货试着卖', { cash: -4, flag: 'yanghuo', style: 'risk' }, '你赊了一批洋货，在街上摆开。'),
  O('守着老货，不动', { rep: 1, style: 'thrift' }, '你说老主顾要的是老东西。'),
  O('去看看热闹', { talent: 'social' }, '你在洋货铺门口站了半天，认识了几个人。'),
]);
ep(1853, '战乱逼近', '外头在打仗，逃难的人涌进县城，粮价一天一个样。有人说要往南走，有人说守着祖宅最稳。', [
  O('守家', { cash: -3, rep: 2, flag: 'stayed_53', style: 'family' }, '你关紧大门，守着祖宅熬过了乱年。'),
  O('举家迁走', { flee: 0.08, flag: 'migrated' }, '你锁上祖宅的门，带着家人往南走。'),
  O('花钱雇人护院', { cash: -12, rep: 1 }, '你出钱雇了两个护院。'),
]);
ep(1872, '电报局挂牌', '电线杆立到了街口。听说一封电报一刻钟就能到省城，钱庄和丝商都在抢着学。', [
  O('送年轻人去学收发电报', { cash: -6, kid: 1, style: 'study' }, '你托人把年轻人送进了电报局。'),
  O('自己去学两手', { cash: -3, talent: 'read' }, '你学会了看电码。'),
  O('不凑这个热闹', { cash: 1 }, '你觉得手里的营生更踏实。'),
]);
ep(1895, '铁路勘线', '铁路的勘线人住进了客栈。有人说铁路要从你家老屋后头过，地价要涨，也有人说要拆。', [
  O('趁早买下后街一块地', { cash: -10, land: 1, flag: 'bought_rail', style: 'risk' }, '你咬牙买了一块地。'),
  O('观望', { rep: 0 }, '你什么也没做，等着看。'),
  O('把地卖了换现钱', { cash: 8, land: -1 }, '你卖掉一块地，换了现钱。'),
]);
ep(1905, '新学堂开学', '县里办起了新学堂，教洋算术、地理，不收束修。老先生们摇头，年轻人却挤着去报名。', [
  O('送家里年幼的进新学堂', { cash: -4, kid: 1, style: 'study', flag: 'newschool' }, '你把家里年幼的送进了新学堂。'),
  O('捐一点钱给学堂', { cash: -5, rep: 3, flag: 'school_donate', style: 'charity' }, '你捐了一笔钱，学堂在墙上刻了你的名字。'),
  O('仍旧请先生进门教', { cash: -2, style: 'thrift' }, '你仍请老先生进门教书。'),
]);
ep(1911, '换了旗', '县衙换了旗，街上有人剪辫子，有人躲在屋里。邮差骑着脚踏车开始往各家送信。', [
  O('早早剪了辫子', { rep: 1, talent: 'social' }, '你是街上第一批剪辫子的人。'),
  O('关起门来过日子', { cash: 1 }, '你关上门，该做买卖做买卖。'),
  O('订一份报纸', { cash: -2, talent: 'read', style: 'study' }, '你订了报纸，每天饭后念给家里人听。'),
]);
ep(1923, '照相馆开业', '街口照相馆开业，橱窗里挂满了新娘的照片。有人说照相会摄魂，有人排起长队。', [
  O('一家人拍张全家福', { cash: -5, rep: 1, flag: 'photo_family', style: 'family' }, '你们一家站在幕布前，一动不敢动。'),
  O('只拍一张单人照', { cash: -2 }, '你拍了人生第一张照片。'),
  O('不拍，省下这笔钱', { cash: 1, style: 'thrift' }, '你觉得照相是浪费。'),
]);
ep(1931, '世道不稳', '外面的战事传到了县里，商路时通时断，米铺门口排起长队，谣言一天一个。', [
  O('囤粮', { cash: -8, flag: 'hoard_31', style: 'thrift' }, '你囤了几石粮食。'),
  O('照常做买卖', { cash: 2, style: 'work' }, '你说该干活就干活。'),
  O('把银元缝进棉袄里', { cash: -1, flag: 'hid_silver' }, '你把银元缝进了棉袄。'),
]);
ep(1938, '战火封路', '战火封了路，货进不来，货也出不去。有人往后方逃，祠堂里挤满了外乡人。', [
  O('收留一户逃难的人', { cash: -6, rep: 3, flag: 'helped_refugee', style: 'charity', favor: { who: '逃难的外乡人', kind: '人欠我们', value: 2 } }, '你把西屋腾出来，收留了一户外乡人。'),
  O('举家往后方逃', { flee: 0.12 }, '你们跟着人流，走了一个多月。'),
  O('关门自保', { cash: -1, rep: -2 }, '你关紧大门，谁来也不应。'),
]);
ep(1945, '战事过去', '战事停了。街上陆续开张，有人从外地回来，有人再也没回来。', [
  O('重开铺面', { cash: -6, rep: 1, style: 'work' }, '你把旧铺面刷了一遍，重新挂上招牌。'),
  O('先把家人聚齐', { fam: 3, style: 'family' }, '你托人四处打听，把散落的家人一个个接回。'),
  O('去外地闯闯', { cash: -4, talent: 'social', style: 'risk' }, '你去了一趟省城。'),
]);
ep(1952, '供销社开张', '街中间的供销社开张了，凭票供应。私人铺子慢慢并进了合作社。', [
  O('把铺子并进合作社', { cash: 6, job: '__new', rep: 1 }, '你把铺子并了进去，换了一份稳当的差事。'),
  O('留着小摊自己做', { cash: -2, style: 'risk' }, '你留下一个小摊，偷偷卖点杂货。'),
  O('把祖传手艺教给合作社', { rep: 3, style: 'craft', talent: 'craft' }, '你把手艺教了出去，成了大家敬重的师傅。'),
]);
ep(1960, '缺粮的年头', '粮食紧张，粮票只够糊口。有人在背后换黑粮，有人去山里挖野菜。', [
  O('把粮食匀给老人和年幼的', { fam: 2, health: -4, style: 'family' }, '你自己少吃，把粮食匀给老人和年幼的。'),
  O('托人换点黑粮', { cash: -6, fam: 1, rep: -1 }, '你托人换了几升黑粮。'),
  O('带着全家去山里挖野菜', { fam: 0, health: -2, style: 'work' }, '你带着全家挖了一个月野菜。'),
]);
ep(1978, '恢复高考', '广播里传来恢复高考的消息。一家人围着收音机听完，沉默了一阵。', [
  O('让家里年轻人拼一把', { cash: -4, kid: 2, style: 'study', flag: 'gaokao' }, '你把家里最亮的灯让给读书的人。'),
  O('自己也去试一试', { talent: 'read', health: -2, style: 'study' }, '你也夹着旧课本去了考场。'),
  O('该做工的做工', { cash: 3, style: 'work' }, '你说书能读就读，活也不能耽误。'),
]);
ep(1984, '录像厅开门', '街角开了录像厅，一张票一毛钱，街上的孩子们挤得走廊都是人。', [
  O('自己也开一间', { cash: -10, rep: 0, flag: 'videohall', style: 'risk' }, '你借了钱，也租了个门面。'),
  O('带家里人去看一场', { cash: -1, fam: 1 }, '你带家里人去看了一场电影。'),
  O('管着家里年幼的不让去', { kid: 1, style: 'thrift' }, '你说读书要紧。'),
]);
ep(1992, '有人下海', '县里有人辞了铁饭碗去南方闯，也有人回来开厂。街上到处是“发财”的消息。', [
  O('辞职下海', { cash: -8, job: '__new', style: 'risk', flag: 'xiahai' }, '你辞了职，揣着全部积蓄南下。'),
  O('留在原单位', { cash: 3, style: 'work' }, '你选了稳当。'),
  O('入股亲戚的小厂', { cash: -10, flag: 'smallfactory', favor: { who: '做厂的亲戚', kind: '人欠我们', value: 1 } }, '你拿出一笔钱入了股。'),
]);
ep(1999, '老街要改造', '县里公布了旧城规划。有人说新楼盖起来，老街要没了；也有人在算补偿能换几套房。', [
  O('把祖宅修缮一遍', { cash: -10, rep: 2, flag: 'house_kept', style: 'family' }, '你把祖宅整修一遍，换了新瓦。'),
  O('早早签了补偿协议', { cash: 20, land: -1, flag: 'house_sold' }, '你签了协议，拿到一笔补偿。'),
  O('等等看补偿涨不涨', { rep: 0, flag: 'house_wait' }, '你决定再等等。'),
]);
ep(2001, '网吧开到街口', '网吧的灯牌一夜之间亮了。街上的孩子们在里面一待就是一天，年轻人说要“上网”。', [
  O('买台电脑放在家里', { cash: -8, kid: 2, style: 'study' }, '你买了台电脑放在家里。'),
  O('自己学着打字', { talent: 'read', cash: -2 }, '你笨拙地学起了拼音。'),
  O('不让年轻人靠近网吧', { rep: 0, style: 'thrift' }, '你扣了年轻人的零花钱。'),
]);
ep(2008, '旧街拆迁', '推土机开进了老街，祖宅所在的那一片被红漆圈了一个“拆”字。补偿要谈，也要决定：是拿钱，还是回迁。', [
  O('要现金补偿', { cash: 60, land: -2, flag: 'house_sold' }, '你拿了现金补偿，搬进了租来的房子。'),
  O('要回迁房', { land: 1, flag: 'house_back', style: 'family' }, '你选了回迁房，等了两年才分到手。'),
  O('死活不签字', { rep: -2, health: -4, flag: 'nail_house' }, '你守着老屋，谈了半年，最后被劝服了。'),
], (s) => s.assets.land > 0 || s.year === 2008);
ep(2010, '快递进县', '快递车塞满了街，连街上的老人也学会了扫码收货。网上店铺一天比一天多。', [
  O('开一家网店', { cash: -6, job: '__new', flag: 'netshop', style: 'risk' }, '你注册了一个网店，一个人发货到半夜。'),
  O('替人跑腿送件', { cash: 4, style: 'work' }, '你也加入了送件的队伍。'),
  O('只给家里买点东西', { cash: -1 }, '你开始习惯网购。'),
]);
ep(2020, '直播卖货', '一场新年之后，街上突然多了许多直播的人。社区团购也一夜之间开了遍地。', [
  O('学着直播卖家乡货', { cash: -5, job: '__new', rep: 1, flag: 'livestream' }, '你支起手机，对着镜头说了第一句话。'),
  O('帮街坊做团购', { cash: 3, favor: { who: '街坊邻居', kind: '人欠我们', value: 1 }, style: 'social' }, '你给整条街的人拉了个群。'),
  O('不凑这个热闹', { cash: 1, style: 'thrift' }, '你还是习惯面对面谈事。'),
]);

/** 手写年代卡与专属卡 */
const HAND: Card[] = [];
const hc = (id: string, kind: Card['kind'], range: [number, number], weight: number, title: string, text: string, options: Opt[], more?: { when?: W; tags?: string[]; big?: boolean; callback?: string }): void => {
  HAND.push(card(id, kind, range, weight, title, text, options, more));
};

// —— 女性专属（20）
hc('f_table', 'female', [1, 1920], 12, '族里不让上桌议事', '族里议事，有人说“妇道人家，不必来了”。你站在门口，听见屋里有人在算你家的地。', [
  O('把账本拿到桌上念一遍', { rep: 2, talent: 'calc', flag: 'f_spoke' }, '你把账一笔笔念出来，屋里一时没人说话。'),
  O('送一份厚礼，请族长撑腰', { cash: -6, rep: 1 }, '族长点了点头。'),
  O('忍下来', { health: -2, rep: -1 }, '你一个人回了屋。'),
], { when: isF });
hc('f_gossip', 'female', [1, 1930], 10, '乡里闲话', '有人在井边说：“一个女人撑门户，能撑几年？”', [
  O('当面对质', { rep: 1, health: -2 }, '你当着众人的面说清楚。'),
  O('用事实回击：把铺面多开一天', { cash: 4, health: -2, style: 'work' }, '你默默把铺面多开了一天。'),
  O('置之不理', { rep: -1 }, '你装作没听见。'),
], { when: isF });
hc('f_widow', 'female', [1, 1950], 10, '劝你改嫁', '有人托人上门，劝你趁年轻改嫁，说一个人撑门户太苦。', [
  O('婉拒，守着家业', { rep: 2, style: 'family' }, '你谢过媒人，说这个家离不开你。'),
  O('听听对方条件', { rep: 0, flag: 'listen_marry' }, '你说想想。'),
  O('反问：为什么不来入赘？', { rep: 1, talent: 'social' }, '媒人一时没话说。'),
], { when: (s) => isF(s) && widowed(s) && !spouseNow(s) && ageOf(s, actor(s)) < 45 });
hc('f_zhaoxu', 'female', [1, 1949], 8, '劝你招个女婿', '族里有人上门，劝你早点招个女婿，说一个姑娘家撑门户不是长久之计。', [
  O('婉拒，先把家业撑稳', { rep: 1, style: 'family' }, '你谢过来人，说家业还没站稳。'),
  O('请媒人留意', { rep: 0, flag: 'push_match' }, '你说那就劳烦留意着。'),
  O('反问：为什么不能由我自己挑？', { rep: 1, talent: 'social' }, '来人一时没接上话。'),
], { when: (s) => isF(s) && !spouseNow(s) && !widowed(s) && ageOf(s, actor(s)) >= 18 && ageOf(s, actor(s)) <= 40 });
hc('f_embroider', 'female', [1, 1960], 9, '绣坊来活', '绣坊掌柜上门，要你接一批喜帐。工期紧，价钱给得好。', [
  O('熬夜赶工', { cash: 7, health: -3, talent: 'craft' }, '你熬了七个晚上。'),
  O('分一半给街坊女伴', { cash: 3, favor: { who: '街坊女伴', kind: '人欠我们', value: 1 }, style: 'social' }, '你把活分给女伴们一起做。'),
  O('不接，家里要人照应', { fam: 1 }, '你谢绝了。'),
], { when: isF });
hc('f_school', 'female', [1840, 1925], 9, '女儿不让进学堂', '先生说“女孩子认几个字够了”，孩子站在窗外听了一下午。', [
  O('请先生私下教她', { cash: -3, kid: 1, style: 'study' }, '孩子在灯下写了第一个字。'),
  O('送她去女学堂', { cash: -6, kid: 2, rep: 1, style: 'study' }, '县里新开了女学堂。'),
  O('让她留在家学针线', { cash: 2 }, '孩子低头缝着鞋面。'),
], { when: (s) => kidAt(s, 6, 16, 'f') });
hc('f_midwife', 'female', [1, 1959], 8, '半夜被叫去接生', '半夜有人敲门，说头胎难产。你家是街上公认的“接生婆”之家。', [
  O('立刻去', { cash: 3, rep: 3, health: -2, favor: { who: '产妇一家', kind: '人欠我们', value: 1 } }, '天亮时婴儿哭了，你也累瘫了。'),
  O('让别人去', { rep: -1 }, '你睡到了天亮。'),
], { when: (s) => isF(s) && actor(s).job === 'jiesheng' });
hc('f_equal', 'female', [1900, 1990], 10, '同工不同酬', '同样的活，女工的工钱比男工低一截。你听见有人在议论。', [
  O('带头找管事理论', { rep: 2, cash: 2, health: -2 }, '管事答应补一半。'),
  O('换去别处', { cash: -3, job: '__new' }, '你换了一个地方。'),
  O('忍着，先挣钱', { cash: 3 }, '你把话咽了回去。'),
], { when: (s) => isF(s) && !!actor(s).job });
hc('f_shop', 'female', [1900, 1960], 8, '女掌柜的招牌', '铺子要换招牌。有人建议随便写个男人的名号撑场面，有人说该写你自己的。', [
  O('写自己的名字', { rep: 3, style: 'risk' }, '新招牌上写的是你自己的名号。'),
  O('沿用老招牌', { rep: 0 }, '你说老字号不改。'),
], { when: isF });
hc('f_house', 'female', [1980, 2026], 9, '“你一个女人买什么房？”', '中介半真半假地劝你，说这套房“最好让先生来签字”。', [
  O('现场签字', { cash: -20, land: 1, rep: 1, flag: 'bought_house' }, '你一字一句看完了合同。'),
  O('换一家中介', { cash: -1 }, '你挑了家更靠谱的。'),
], { when: isF });
hc('f_doubt', 'female', [1, 1900], 8, '亡夫的族兄上门', '亡夫的族兄说祖宅应由族里“照应”，言下之意是想把你挤出去。', [
  O('请族长出面作证', { cash: -4, rep: 2, flag: 'f_deedkept' }, '族长当众说，地契是你的。'),
  O('把地契托给娘家人保管', { rep: 0, flag: 'deed_with_family' }, '你把地契托给了娘家人。'),
  O('给点好处息事', { cash: -8 }, '你破财免灾。'),
], { when: (s) => isF(s) && widowed(s) });

// —— 男性专属（15）
hc('m_conscript', 'male', [1, 1949], 11, '抽丁', '官差来抽丁。你家的名字在册子上。', [
  O('花钱免役', { cash: -10, rep: 0 }, '你托人疏通，花钱消灾。'),
  O('躲到乡下亲戚家', { cash: -4, rep: -2, flag: 'dodged' }, '你在亲戚家的柴房躲了两个月。'),
  O('去应卯', { cash: 8, health: -10, danger: 0.12, rep: 1 }, '你被带走了。'),
], { when: isM });
hc('m_pier', 'male', [1, 1960], 9, '码头扛活伤了腰', '你在码头扛货时扭了腰，大夫说要躺一个月。', [
  O('咬牙继续扛', { cash: 6, health: -8 }, '你拖着伤腰又扛了一个月。'),
  O('躺下养伤', { cash: -3, health: 4 }, '你养了一个月。'),
  O('托同行顶几天工', { cash: 1, rep: 0 }, '同行替你顶了几天工。'),
], { when: (s) => isM(s) && ['chuangong', 'huolang', 'jiaofu'].includes(actor(s).job ?? '') });
hc('m_brothers', 'male', [1, 1980], 8, '兄弟分家', '兄弟提出要分家，族里长辈都在等你表态。', [
  O('把祖宅让给兄弟', { land: -1, rep: 4, favor: { who: '兄弟', kind: '人欠我们', value: 2 }, style: 'family' }, '你让了祖宅，兄弟红着眼接了地契。'),
  O('按老规矩平分', { cash: -4, rep: 1 }, '你们当着族老的面分了家。'),
  O('不分，大家一起过', { cash: -2, fam: 1, flag: 'no_split' }, '你说兄弟一场，不分了。'),
], { when: (s) => siblingAt(s, 18, 80, 'm') });
hc('m_late', 'male', [1, 1930], 9, '族长劝你早点成家', '族长说：“你都这岁数了，再不成家，家业靠谁？”', [
  O('请媒人上门', { flag: 'push_match' }, '你让媒婆多跑几趟。'),
  O('说自己还不想', { rep: -1 }, '族长摇头走了。'),
], { when: (s) => isM(s) && !spouseNow(s) && ageOf(s, actor(s)) >= 25 && ageOf(s, actor(s)) <= 45 });
hc('m_apprentice', 'male', [1, 1949], 8, '带徒弟', '一个后生想跟你学手艺。收了徒，要添口饭；不收，又怕断了传承。', [
  O('收下他', { cash: -3, rep: 2, style: 'craft', favor: { who: '徒弟', kind: '人欠我们', value: 1 } }, '你收了个徒弟。'),
  O('不收，手艺传自家', { style: 'family' }, '你说手艺只传自家人。'),
], { when: (s) => isM(s) && !!actor(s).job });
hc('m_gambling', 'male', [1, 1949], 8, '赌桌上的诱惑', '街上有人约你去赌两手。有人说一夜能翻身。', [
  O('去赌一把', { cash: -8, danger: 0, rep: -1, flag: 'gamble' }, '你输了。'),
  O('只在门口看看', { rep: 0 }, '你看了一晚上，一分钱没押。'),
  O('拒绝并劝别人别赌', { rep: 2, style: 'honest' }, '有人记住了你。'),
], { when: isM });

// —— 领养主题（8）
hc('a_foundling', 'adopt', [1, 1990], 9, '门口的弃婴', '清晨，门口的箩筐里躺着一个婴儿，襁褓里塞了张纸条，写着生辰。', [
  O('收养', { cash: -3, adopt: 'foster', rep: 2, style: 'family', flag: 'adopt_foundling' }, '你抱起孩子，决定养下来。'),
  O('送去育婴堂', { cash: -1, rep: 0 }, '你托人把孩子送去了育婴堂。'),
  O('帮着找生父母', { cash: -2, rep: 1 }, '你贴了告示。'),
], { when: canTakeIn });
hc('a_orphan_kin', 'adopt', [1, 2026], 9, '亲戚托孤', '亲戚过世，留下的孩子没人管，一屋子人都看向你。', [
  O('过继来养', { cash: -4, adopt: 'kin', rep: 3, style: 'family', flag: 'adopt_kin' }, '你把孩子接进门，写进了家谱。'),
  O('每月送点钱粮', { cash: -3, rep: 1 }, '你每月送点粮食过去。'),
  O('婉拒', { rep: -2 }, '亲戚们摇了摇头。'),
], { when: canTakeIn });
hc('a_hungry', 'adopt', [1, 1960], 8, '养不起的孩子', '邻居家第五个孩子，实在养不活了。他们红着眼来问你。', [
  O('抱养', { cash: -3, adopt: 'foster', rep: 3, favor: { who: '孩子的生父母', kind: '人欠我们', value: 2 }, flag: 'adopt_hungry' }, '你收下了这个孩子。'),
  O('接济他们一点米', { cash: -3, rep: 1, favor: { who: '邻居', kind: '人欠我们', value: 1 } }, '你匀出一点米。'),
  O('说自己也难', { rep: -1 }, '他们低着头走了。'),
], { when: canTakeIn });
hc('a_work_orphan', 'adopt', [1895, 1990], 7, '工伤孤儿', '工友在做工时出了事，留下一个半大孩子。', [
  O('领回家养', { cash: -4, adopt: 'foster', rep: 3, style: 'charity' }, '你把孩子领回了家。'),
  O('凑钱送他去学艺', { cash: -4, rep: 2 }, '你托人给他找了个师傅。'),
], { when: (s) => !!actor(s).job && canTakeIn(s) });
hc('a_welfare', 'adopt', [1992, 2026], 8, '福利院来信', '福利院的来信说有一个孩子在等家人。你可以去看看。', [
  O('办手续领养', { cash: -10, adopt: 'legal', rep: 2, style: 'family', flag: 'adopt_legal' }, '你填了很多表，孩子叫了第一声。'),
  O('每年去探望并资助', { cash: -3, rep: 1 }, '你每年去一趟。'),
  O('没准备好', { rep: 0 }, '你把信放进了抽屉。'),
], { when: canTakeIn });
hc('a_gossip', 'adopt', [1, 1980], 9, '“外姓人”', '族里有人当面说，抱来的孩子终究不是自家人，祖宅传不得。', [
  O('请族长作证：他就是自家人', { cash: -4, rep: 2, flag: 'adoptee_accepted' }, '族长当众认了这个孩子。'),
  O('送一份厚礼，堵住嘴', { cash: -6, rep: 0 }, '嘴是堵上了，话还在。'),
  O('带孩子回乡下避避风头', { rep: -1, health: -1 }, '你们躲了半年。'),
], { when: (s) => hasAdoptedChild(s) && !(hasFlag(s, 'adoptee_accepted') && since(s, 'adoptee_accepted') < 40) });
hc('a_reunion', 'adopt', [1900, 2026], 8, '生母找上门', '一个陌生的妇人在街角站了很久，说想看看孩子。', [
  O('让她见一面', { rep: 2, kid: 0, flag: 'reunion_done' }, '孩子叫了她一声“阿姨”，她哭了。'),
  O('拒绝，怕孩子难受', { rep: -1 }, '你关上了门。'),
  O('让她留下吃顿饭', { cash: -1, rep: 3, favor: { who: '孩子的生母', kind: '人欠我们', value: 1 } }, '两家从此多了一门亲戚。'),
], { when: (s) => hasAdoptedChild(s) && (hasFlag(s, 'adopt_foundling') || hasFlag(s, 'adopt_hungry')) });

// —— 回响（12 手写，另有到期自动回响）
const echo = (id: string, pre: string, min: number, max: number, title: string, text: string, options: Opt[], when?: W): void => {
  HAND.push({
    id, kind: 'echo', decade: '回响', tags: ['跨代回响'], weight: 40, title, text, options, callback: pre,
    when: (s) => {
      const f = flagPre(s, pre);
      return !!f && s.year - f.year >= min && s.year - f.year <= max && (!when || when(s));
    },
  });
};
echo('e_lent', 'lent_', 20, 70, '邻居的孙子上门了', '一个年轻人在门口自报家门，说他爷爷当年借过你们家的钱，一直没还上。', [
  O('收下他带来的钱', { cash: 12, rep: 3, unflag: 'lent_', favor: { who: '邻居的孙子', kind: '人欠我们', value: 1 } }, '他把钱一张张数给你，眼圈红红的。'),
  O('不收，算了', { rep: 4, unflag: 'lent_', style: 'charity' }, '你摆摆手，说都是老账。'),
  O('他是来借钱的', { cash: -6, unflag: 'lent_', rep: 1 }, '你借给了他一笔钱。'),
]);
echo('e_hoard', 'hoard_31', 5, 30, '当年的粮食', '你翻出当年囤粮时留下的一张收据，街坊都听说了，有人想来借。', [
  O('把收据烧了，借给他们', { rep: 3, cash: -4, unflag: 'hoard_31' }, '你把粮食借了出去。'),
  O('卖给出价最高的', { cash: 10, rep: -2, unflag: 'hoard_31' }, '你卖得不错。'),
]);
echo('e_refugee', 'helped_refugee', 20, 60, '逃难的外乡人回来了', '一位白发老人带着儿孙，站在你家门前。他说当年你收留过他。', [
  O('请他们进屋吃饭', { cash: -4, rep: 4, favor: { who: '当年的外乡人', kind: '人欠我们', value: 3 }, unflag: 'helped_refugee' }, '他们带来了一块匾。'),
  O('请他们帮忙做生意', { cash: 14, rep: 2, unflag: 'helped_refugee' }, '他们在外地做了生意，愿意带你家。'),
]);
echo('e_yanghuo', 'yanghuo', 30, 80, '老洋货铺的人情', '街口那家老洋货铺的后人上门，说当年你赊货时他们家没少帮忙。', [
  O('请他们入伙', { cash: 10, rep: 2, unflag: 'yanghuo' }, '两家合伙做起了新生意。'),
  O('只叙旧', { rep: 3, unflag: 'yanghuo' }, '你们聊到半夜。'),
]);
echo('e_migrate', 'migrated', 50, 100, '南洋来信', '一封辗转多年的信送到了祖宅，是当年迁走的亲人后代写的，想回乡寻根。', [
  O('回信邀请他们回来', { cash: 8, rep: 3, favor: { who: '海外的亲戚', kind: '人欠我们', value: 2 }, unflag: 'migrated' }, '他们带着礼物回来了。'),
  O('请他们资助修祠堂', { cash: 12, rep: 2, unflag: 'migrated' }, '祠堂修好了。'),
]);
echo('e_house', 'house_kept', 5, 60, '老宅又被人看中了', '有人想出高价买下祖宅，说要改成民宿。', [
  O('不卖，留作传家', { rep: 3, style: 'family', unflag: 'house_kept', flag: 'house_guard' }, '你说祖宅不卖。'),
  O('卖掉', { cash: 40, land: -1, unflag: 'house_kept' }, '你签了合同。'),
]);
echo('e_photo', 'photo_family', 40, 120, '翻出的老照片', '你整理旧物，翻出了一张老照片。上面是五代人的合影，有一张脸你已经不认识了。', [
  O('把照片放大裱起来', { cash: -2, rep: 2, style: 'family', unflag: 'photo_family' }, '照片挂在了客厅正中。'),
  O('捐给县里的档案馆', { rep: 3, unflag: 'photo_family' }, '档案馆给了你一张证书。'),
]);
echo('e_school', 'school_donate', 20, 90, '学堂老同学', '学堂校庆，请了你家的人，说当年你捐的那笔钱，培养出了几十个人。', [
  O('出席并致辞', { rep: 4, flag: 'school_return', unflag: 'school_donate' }, '你在台上说了几句。'),
  O('低调不去', { rep: 1, unflag: 'school_donate' }, '你托人送了束花。'),
]);
echo('e_deed', 'bought_rail', 20, 90, '那块地', '当年买下的地，现在被划进了规划，有人来谈合作。', [
  O('合作开发', { cash: 30, land: -1, unflag: 'bought_rail' }, '你分到了一笔钱。'),
  O('留着不动', { rep: 1, unflag: 'bought_rail' }, '你把地留给了下一代。'),
]);
echo('e_promise', 'promise_kid', 10, 60, '许下的婚约', '有人拿着一纸旧约上门，说两家的孩子当年定过亲。', [
  O('认下这门亲', { cash: -4, rep: 3, unflag: 'promise_' }, '两家重新走动起来。'),
  O('赔礼，解除婚约', { cash: -6, rep: -1, unflag: 'promise_' }, '你赔了礼。'),
]);
echo('e_xiahai', 'xiahai', 10, 30, '当年下海的同伴', '当年一起下海的同伴上门，他说他做成了，想拉你家一把。', [
  O('入股', { cash: 18, rep: 1, unflag: 'xiahai' }, '你分到了一份红利。'),
  O('谢绝', { rep: 1, unflag: 'xiahai' }, '你说自己够了。'),
]);
echo('e_gaokao', 'gaokao', 10, 40, '当年考上的那位', '当年考上大学的孩子回来看你了，他在城里做得不错，给家里带了东西。', [
  O('接受帮助', { cash: 14, rep: 2, unflag: 'gaokao' }, '他给家里寄了一笔钱。'),
  O('说你们自己行', { rep: 3, unflag: 'gaokao' }, '你拍拍他的肩。'),
]);

// —— 通用生活卡
hc('g_sick', 'gen', [1, 2026], 10, '一场病', '换季的时候，你染上了风寒，连着几天起不来床。', [
  O('请医生开药', { cash: -4, health: 5 }, '药吃了三天，人好了大半。'),
  O('扛着不请医生', { health: -5, cash: 1 }, '你硬扛过去，人瘦了一圈。'),
  O('用土方子', { health: 1, cash: -1, style: 'thrift' }, '老方子治好了个大概。'),
]);
hc('g_kid_sick', 'gen', [1, 2026], 10, '孩子发了高烧', '半夜里孩子烧得滚烫，全家人手忙脚乱。', [
  O('背着孩子去求医', { cash: -5, fam: 2, rep: 0 }, '孩子退了烧。'),
  O('守着用土方子', { fam: -2, cash: -1, kid: 0 }, '烧退得慢，熬了几天。'),
], { when: (s) => hasKidAt(s, 0, 12) });
hc('g_wedding', 'gen', [1, 2026], 9, '街坊办喜事', '街坊办喜事，请你家去吃席，随礼的账本已经摆在桌上。', [
  O('随一份厚礼', { cash: -4, rep: 2, style: 'social' }, '你包了厚厚一份礼。'),
  O('随一份薄礼', { cash: -1 }, '你随了常例。'),
  O('帮忙张罗', { health: -1, rep: 3, favor: { who: '办喜事的街坊', kind: '人欠我们', value: 1 } }, '你忙前忙后，成了座上宾。'),
]);
hc('g_funeral', 'gen', [1, 2026], 8, '街坊办丧事', '街坊去世了，灵堂缺人手。', [
  O('去帮忙守灵', { health: -2, rep: 3, favor: { who: '丧家', kind: '人欠我们', value: 1 }, style: 'charity' }, '你守了一夜。'),
  O('送份奠仪', { cash: -2, rep: 1 }, '你送了奠仪。'),
]);
hc('g_cheat', 'gen', [1, 2026], 9, '被骗了', '一个自称“有门路”的人，说能让你的钱翻番。', [
  O('相信他', { cash: -8, rep: -1, style: 'risk' }, '你的钱打了水漂。'),
  O('将信将疑，只给一点', { cash: -2 }, '你吃了个小亏。'),
  O('拆穿他', {}, '', { luck: { p: 0.6, key: 'calc', good: { fx: { rep: 3, style: 'honest' }, r: '你当众拆穿了他，街坊都夸你机灵。' }, bad: { fx: { rep: -2 }, r: '你没说到点子上，反被他倒打一耙。' } } }),
]);
hc('g_roof', 'gen', [1, 2026], 9, '房子漏雨', '大雨之后，屋顶漏了。', [
  O('请人整修', { cash: -5, fam: 1 }, '屋顶修好了。'),
  O('自己爬上去补', { health: -3, cash: -1, style: 'thrift' }, '你自己补了，腰酸了几天。'),
  O('凑合着住', { fam: -2 }, '一家人床边摆了几个盆。'),
]);
hc('g_thief', 'gen', [1, 2026], 8, '贼进了门', '半夜里响起了动静，贼摸走了你家的一点东西。', [
  O('报官', { cash: -2, rep: 1 }, '东西没找回来，倒是有了个说法。'),
  O('自认倒霉', { cash: -4 }, '你把锁换了。'),
  O('养条狗', { cash: -1, fam: 0 }, '家里添了条看门的狗。'),
]);
hc('g_quarrel', 'gen', [1, 2026], 8, '邻里纠纷', '隔壁翻修，占了你家半尺地。', [
  O('找他理论', { rep: 0, health: -1 }, '两家吵了一顿，最后各让一步。'),
  O('忍让', { rep: 2, cash: -1, style: 'charity' }, '你把话咽了回去，街坊都说你厚道。'),
  O('请族长评理', { cash: -2, rep: 1 }, '族长各打五十大板。'),
]);
hc('g_old', 'gen', [1, 2026], 9, '老人病重', '家里的老人病了，一家人守在床边。', [
  O('请最好的医生', { cash: -8, fam: 2, rep: 1, style: 'family' }, '老人多撑了两个月。'),
  O('守在身边', { fam: 1, health: -2, rep: 2 }, '你守了整整一个月。'),
  O('量力而行', { cash: -2, rep: -1 }, '你尽了力。'),
], { when: (s) => home(s).some((m) => ageOf(s, m) >= 65) });
hc('g_job_lost', 'gen', [1, 2026], 9, '行当没落', '你的行当越来越不景气，同行一家接一家地关门。', [
  O('转行', { cash: -4, job: '__new' }, '你咬咬牙换了行当。'),
  O('硬撑', { cash: -2, health: -2 }, '你再撑一年。'),
  O('改做小生意', { cash: 1, talent: 'social' }, '你支起小摊。'),
], { when: (s) => { const j = actor(s).job; return !!j; } });
hc('g_help', 'gen', [1, 2026], 8, '亲戚来投靠', '远房亲戚带着孩子来投靠，说要在你家住一阵。', [
  O('收下孩子，当自家的养', { cash: -4, adopt: 'kin', rep: 3, favor: { who: '远房亲戚', kind: '人欠我们', value: 1 }, style: 'family' }, '大人出远门找活，孩子从此留在你家。'),
  O('只留他们住一阵', { cash: -3, rep: 1 }, '他们在后屋住了两个月，千恩万谢地走了。'),
  O('给点钱打发', { cash: -3, rep: -1 }, '你给了点路费。'),
], { when: canTakeIn });
hc('g_promise', 'gen', [1, 1960], 6, '许下娃娃亲', '街坊和你喝酒，酒酣耳热，说两家的孩子可以定个娃娃亲。', [
  O('一口答应', { rep: 1, flag: 'promise_kid' }, '你们击了掌。'),
  O('婉拒', { rep: 0 }, '你说孩子大了自己拿主意。'),
], { when: (s) => kidAt(s, 0, 10) });
hc('g_lucky', 'gen', [1, 2026], 8, '天上掉下的好事', '一笔多年没人要的旧账，忽然被人送了回来。', [
  O('收下', { cash: 8, rep: 1 }, '你收下了。'),
  O('分一半给街坊', { cash: 4, rep: 3, style: 'charity' }, '街坊都说你厚道。'),
]);
hc('g_proud', 'gen', [1, 2026], 8, '孩子懂事了', '孩子今天主动帮你扫了地，还把自己的衣裳洗了。', [
  O('夸他一顿', { kid: 1, fam: 1 }, '他红着脸笑了。'),
  O('给他一点零花', { cash: -1, kid: 1 }, '孩子很高兴。'),
], { when: (s) => hasKidAt(s, 6, 15) });
hc('g_fire', 'gen', [1, 1990], 7, '隔壁起火', '半夜隔壁起火，火势朝你家蔓延。', [
  O('冲进去救人', { health: -6, rep: 5, style: 'charity' }, '你救出了两个孩子。'),
  O('先保住自家', { cash: -2, rep: -1 }, '你抢出了家里的细软。'),
], { when: () => true });
hc('g_elder', 'gen', [1, 2026], 8, '老人讲古', '难得一家都闲，老人讲起了你小时候的事。', [
  O('把故事记进家谱', { rep: 2, style: 'family', wish: '把家里的故事写下来' }, '你拿出纸笔，一字一句记。'),
  O('只是听听', { fam: 1 }, '一家人听到了半夜。'),
], { when: (s) => home(s).some((m) => ageOf(s, m) >= 60) });

/** 每段世道的生成卡：各 5 张 */
const GEN: Card[] = [];
ALL_ERAS.forEach((e, i) => {
  const a = e.y;
  const b = i + 1 < ALL_ERAS.length ? ALL_ERAS[i + 1].y - 1 : 2026;
  const d = `${a}s`;
  GEN.push(
    card(`${d}_price`, 'era', [a, b], 9, /票/.test(e.price) ? `${e.price}不够用` : `${e.price}变了`, /票/.test(e.price) ? `这个月${e.price}的定量又紧了一档，家里的账得重新算。` : `街口一夜之间换了价牌，${e.price}又变了，街坊都在重新算账。`, [
      O('咬牙多买一些', { cash: -4, fam: 1, style: 'thrift' }, '你多备了一些。'),
      O('把存货卖了', { cash: 6, rep: -1 }, '你把存货出手了。'),
      O('关上门硬熬', { fam: -2, health: -1, style: 'work' }, '你们全家勒紧了裤腰带。'),
    ], { tags: [e.tag, e.price] }),
    card(`${d}_neighbor`, 'era', [a, b], 10, '街坊来求助', `邻居上门，${e.neighbor}。`, [
      O('借给他', { cash: -6, flag: `lent_${a}`, favor: { who: '街坊邻居', kind: '人欠我们', value: 1 }, rep: 1, style: 'social' }, '你借出了一笔钱。'),
      O('借一半', { cash: -3, rep: 0 }, '你借了一半。'),
      O('婉拒', { rep: -1, style: 'thrift' }, '你说自己也紧。'),
    ], { tags: [e.tag, '人情'] }),
    card(`${d}_school`, 'era', [a, b], 9, `${e.school}的事`, `家里的孩子到了上${e.school}的年纪。${e.thing}旁边，孩子捏着一支笔。`, [
      O('送去上学', { cash: -5, kid: 1, style: 'study' }, '孩子背着书包出了门。'),
      O('供最聪明的一个', { cash: -3, kid: 1 }, '你把希望压在一个孩子身上。'),
      O('留在家里帮工', { cash: 3, style: 'work' }, '孩子在铺子里帮忙。'),
    ], { when: (s) => hasKidAt(s, 6, 15), tags: [e.tag, '教育'] }),
    card(`${d}_festival`, 'era', [a, b], 8, '年节', `又到年节。桌上摆着${e.food}，屋里最常见的物件是${e.thing}。`, [
      O('热热闹闹过年', { cash: -4, rep: 1, fam: 1, style: 'social' }, '一家人坐满了桌。'),
      O('省着过', { cash: 1, style: 'thrift' }, '你们过了个朴素的年。'),
      O('请街坊来坐', { cash: -6, rep: 2, favor: { who: '街坊', kind: '人欠我们', value: 1 } }, '街坊带来了自家的菜。'),
    ], { tags: [e.tag, '年节'] }),
    card(`${d}_novelty`, 'era', [a, b], 8, '新鲜事', `${e.novelty}。街上都在议论。`, [
      O('学着做', { cash: -5, talent: 'social', job: '__new', style: 'risk' }, '你试着做起了新营生。'),
      O('掏钱凑个热闹', { cash: -2, rep: 1 }, '你也凑了份热闹。'),
      O('先观望', { cash: 0, style: 'thrift' }, '你说等等再看。'),
    ], { tags: [e.tag, '新鲜事'] }),
  );
});

for (const c of GEN) c.weight = Math.max(3, Math.round(c.weight * 0.45));
for (const c of HAND) if (GEN_ALTS[c.id]) c.alts = GEN_ALTS[c.id];
export const CARDS: Card[] = [...ANCIENT_EPOCHS, ...EPOCH, ...HAND, ...ERA_CARDS, ...ANCIENT_CARDS, ...JOB_CARDS, ...GEN, ...LIFE_CARDS, ...LIFE_ECHOES, ...PERIL_CARDS, ...FLAW_CARDS, ...AFFAIR_CARDS, ...DAILY_CARDS];
const BY_ID = new Map(CARDS.map((c) => [c.id, c]));
export const cardById = (id: string): Card | undefined => BY_ID.get(id);

export function cardStats(): { total: number; era: number; epoch: number; echo: number; female: number; male: number; adopt: number; gen: number } {
  const n = (k: Card['kind']): number => CARDS.filter((c) => c.kind === k).length;
  return { total: CARDS.length, era: n('era'), epoch: n('epoch'), echo: n('echo'), female: n('female'), male: n('male'), adopt: n('adopt'), gen: n('gen') };
}

export const eraNews = (year: number): string => eraOf(year).news;
export { wealth, since };
