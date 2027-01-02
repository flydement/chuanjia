import { chance, clamp, pick, ri, rnd } from './rng';
import { randomSurname } from './state';
import type { GameState, NbFolk, Neighbor, Sex, StreetLove } from './types';
import { GIVEN, nameBand, yearName } from './world';

/** 街坊有自己的日子：恋爱、成亲、添丁、私情、老去、搬家。用自己的随机数，不搅动自家的命数 */
export const HOUSES = 8;
const ROLES: [number, [string, string][]][] = [
  [960, [['酒肆', '自家酿的浊酒，街坊赊着账喝。'], ['织坊', '机杼声从早响到晚，一匹绢织得又密又匀。'], ['铁匠铺', '打得一手好犁头，嗓门比锤子还响。'], ['乡学先生', '领着孩子们念书，谁家来信都找他家读。'], ['医工家', '屋檐下挂满草药，谁家头疼脑热都来敲门。'], ['屠户', '逢年过节最忙，肉案子前总围着人。'], ['陶窑', '烧的碗碟不算细，可街上家家都在用。'], ['车马店', '南来北往的客人歇脚，外头的消息最先到他家。'], ['渔户', '清早挑一担活鱼进街，卖完就收摊。']]],
  [1912, [['豆腐坊', '天不亮就磨豆子，街坊都买他家热浆。'], ['木匠铺', '手艺稳当，常帮邻里修门窗桌椅。'], ['私塾先生', '知书达理，巷口孩子识字多靠他家。'], ['裁缝铺', '针脚细密，逢年过节门庭若市。'], ['郎中家', '家里备着草药，谁家头疼脑热都爱敲门。'], ['茶馆', '一壶茶能坐半天，闲话都从这里出去。'], ['米铺', '斗量得平，荒年也不乱涨价。'], ['银匠铺', '叮叮当当敲到天黑，嫁妆首饰多出自他家。'], ['染坊', '门口晾着一匹匹蓝布，风一吹满街都是。']]],
  [1950, [['杂货铺', '柴米油盐样样齐，消息也最灵通。'], ['修车摊', '会修黄包车和洋车，为人爽快。'], ['西医诊所', '巷尾新开的诊所，邻里信得过。'], ['教书先生', '新学堂老师，常带着旧书来串门。'], ['点心铺', '桂花糕出炉香气飘半条街。'], ['照相馆', '橱窗里摆着全街人的笑脸。'], ['剃头铺', '一条热毛巾，一肚子新闻。'], ['布庄', '新到的洋布总先给街坊留两尺。'], ['报馆校对', '夜里灯最晚熄，清早带回还没干的报纸。']]],
  [1980, [['厂里工人', '勤快热心，谁家搬重物都搭把手。'], ['居委会干部', '嗓门亮心眼好，哪家有难事第一个到。'], ['赤脚医生', '背着药箱走街串巷，人缘极好。'], ['供销社售货员', '消息灵，常帮街坊留意紧俏货。'], ['小学教师', '最爱督促院里孩子按时写作业。'], ['食堂师傅', '剩下的肉汤总给隔壁端一碗。'], ['邮递员', '自行车铃一响，就知道谁家来信了。'], ['电影放映员', '放露天电影那天，全街都搬着板凳跟他走。'], ['纺织女工家', '三班倒，院里说话都压着嗓子。']]],
  [9999, [['早餐店老板', '包子豆浆热乎，上班路上总能打个照面。'], ['维修师傅', '水电家电样样通，随叫随到。'], ['社区工作者', '热心肠，常帮着照看孩子收快递。'], ['开小店邻居', '人活络，常分享点进货和赚钱门道。'], ['中学教师', '爱下棋养花，乐意给孩子辅导功课。'], ['出租车司机', '天南地北都聊得来，半夜也肯送你去医院。'], ['理发店', '办卡的话说了十年，手艺倒是真好。'], ['护士家', '谁家老人要量血压，都去敲门。'], ['程序员', '灯亮到半夜，见人先笑后打招呼。']]],
];
export const rolesFor = (y: number): [string, string][] => ROLES.find(([to]) => y < to)![1];

const inStreet = <T>(s: GameState, fn: () => T): T => {
  const st = (s.street ??= { rng: (s.seed * 7919 + s.year) | 0, id: 1, loves: [], news: [] });
  const keep = s.rng;
  s.rng = st.rng;
  const out = fn();
  st.rng = s.rng;
  s.rng = keep;
  return out;
};
const nid = (s: GameState): string => `q${s.street!.id++}`;
export const folkAge = (s: GameState, p: NbFolk): number => s.year - p.birth;
const grown = (s: GameState, p: NbFolk): boolean => folkAge(s, p) >= 18;
const folks = (s: GameState): { n: Neighbor; p: NbFolk }[] => (s.neighbors ?? []).flatMap((n) => (n.folk ?? []).map((p) => ({ n, p })));
export const folkById = (s: GameState, id: string): { n: Neighbor; p: NbFolk } | undefined => {
  for (const n of s.neighbors ?? []) for (const p of n.folk ?? []) if (p.id === id) return { n, p };
  return undefined;
};
export const mateOf = (n: Neighbor, p: NbFolk): NbFolk | undefined => n.folk?.find((x) => x.id === p.mate);
export const loveOf = (s: GameState, id: string): StreetLove | undefined => s.street?.loves.find((l) => l.a === id || l.b === id);
const single = (s: GameState, p: NbFolk): boolean => grown(s, p) && !p.mate && !loveOf(s, p.id);
/** 称呼：跟户主的关系 */
export function folkRole(n: Neighbor, p: NbFolk): string {
  const h = n.folk!.find((x) => x.id === n.host)!;
  const f = p.sex === 'f';
  if (p.id === h.id) return '户主';
  if (p.mate === h.id) return f ? '妻子' : '丈夫';
  if (p.parents.includes(h.id) || (h.mate && p.parents.includes(h.mate))) return f ? '女儿' : '儿子';
  if (h.parents.includes(p.id)) return f ? '母亲' : '父亲';
  if (p.parents.some((x) => h.parents.includes(x))) return f ? '姐妹' : '兄弟';
  const m = n.folk!.find((x) => x.id === p.mate);
  if (m?.parents.some((x) => x === h.id || x === h.mate)) return f ? '儿媳' : '女婿';
  if (p.parents.some((x) => n.folk!.find((y) => y.id === x)?.parents.includes(h.id))) return f ? '孙女' : '孙子';
  return '家里人';
}
const old = (s: GameState): boolean => s.year < 1950;
function mk(s: GameState, sur: string, sex: Sex, age: number, parents: string[] = []): NbFolk {
  const birth = s.year - age;
  const pool = GIVEN[sex][nameBand(birth)];
  // 整条街和自家在世的人都不重名
  const taken = (x: string): boolean => (s.affairs ?? []).some((y) => y.name === x) || (s.neighbors ?? []).some((n) => n.folk?.some((p) => p.name === x)) || s.members.some((m) => m.alive && m.name === x);
  let name = sur + pick(s, pool);
  for (let i = 0; i < 40 && taken(name); i++) name = sur + pick(s, i < 20 ? pool : GIVEN[sex][i % 5]);
  return { id: nid(s), name, sex, birth, parents };
}
const spouseSur = (s: GameState, not: string): string => { let x = randomSurname(s); for (let i = 0; i < 8 && (x === not || x === s.familyName); i++) x = randomSurname(s); return x; };
/** 户主的样子同步到这一户的门牌上 */
function sync(s: GameState, n: Neighbor): void {
  const h = n.folk!.find((x) => x.id === n.host)!;
  n.name = h.name; n.sex = h.sex; n.age = folkAge(s, h);
}
function settleIn(s: GameState, n: Neighbor): void {
  const h = mk(s, n.sex === 'm' ? n.familyName : spouseSur(s, n.familyName), n.sex, clamp(n.age, 22, 75));
  n.host = h.id;
  n.folk = [h];
  const age = folkAge(s, h);
  if (age < 70 && chance(s, 0.85)) {
    const m = mk(s, h.sex === 'm' ? spouseSur(s, n.familyName) : n.familyName, h.sex === 'm' ? 'f' : 'm', clamp(age + (h.sex === 'm' ? -ri(s, 0, 5) : ri(s, 0, 5)), 20, 78));
    h.mate = m.id; m.mate = h.id;
    n.folk.push(m);
    const mum = h.sex === 'f' ? h : m;
    for (let i = ri(s, 0, s.year >= 1980 ? 2 : 3); i > 0; i--) {
      const ka = folkAge(s, mum) - ri(s, 19, 36);
      if (ka >= 0 && ka < 30) n.folk.push(mk(s, n.familyName, chance(s, 0.5) ? 'm' : 'f', ka, [h.id, m.id]));
    }
  }
  sync(s, n);
}
function freshRole(s: GameState, n: Neighbor): void {
  const used = new Set(s.neighbors!.filter((x) => x !== n).map((x) => x.role));
  const [role, desc] = pick(s, rolesFor(s.year).filter(([r]) => !used.has(r)));
  n.role = role; n.desc = desc;
}
function newHouse(s: GameState): Neighbor {
  const used = new Set([s.familyName, ...s.neighbors!.map((n) => n.familyName)]);
  let sur = randomSurname(s);
  for (let i = 0; i < 20 && used.has(sur); i++) sur = randomSurname(s);
  const n: Neighbor = { id: `nb_${nid(s)}`, name: '', familyName: sur, role: '', sex: chance(s, 0.7) ? 'm' : 'f', age: ri(s, 26, 52), relation: ri(s, 38, 55), desc: '', helped: false };
  freshRole(s, n);
  settleIn(s, n);
  return n;
}
/** 补足八户；旧存档里只有一个名字的街坊，给他家添上家人 */
export function fillStreet(s: GameState): Neighbor[] {
  s.neighbors ??= [];
  if (s.neighbors.length >= HOUSES && s.neighbors.every((n) => n.folk?.length)) return s.neighbors;
  inStreet(s, () => {
    for (const n of s.neighbors!) if (!n.folk?.length) settleIn(s, n);
    while (s.neighbors!.length < HOUSES) s.neighbors!.push(newHouse(s));
  });
  return s.neighbors;
}

/** 记一笔：这一户的旧事，和整条街的新闻 */
function tell(s: GameState, text: string, ...ns: (Neighbor | undefined)[]): void {
  const st = s.street!;
  st.news = [...st.news, [s.year, text] as [number, string]].slice(-24);
  for (const n of new Set(ns)) if (n) n.log = [...(n.log ?? []), [s.year, text] as [number, string]].slice(-8);
}
const call = (n: Neighbor, p: NbFolk): string => `${n.role}${n.role.endsWith('家') ? '' : '家'}的${p.name}`;
/** 一个人离开这条街（出嫁、搬走、过世），牵着的情缘也了了 */
function drop(s: GameState, id: string): void {
  const at = folkById(s, id);
  if (!at) return;
  for (const { p } of folks(s)) if (p.mate === id) p.mate = undefined;
  s.street!.loves = s.street!.loves.filter((l) => l.a !== id && l.b !== id);
  at.n.folk = at.n.folk!.filter((x) => x.id !== id);
}
/** 户主没了：成年的儿女、配偶接着过；没有成年人就搬走，换一户新的 */
function rehost(s: GameState, n: Neighbor): void {
  if (!n.folk!.some((x) => x.id === n.host)) {
    const next = [...n.folk!].filter((x) => grown(s, x)).sort((a, b) => Number(b.name.startsWith(n.familyName)) - Number(a.name.startsWith(n.familyName)) || Number(b.sex === 'm') - Number(a.sex === 'm') || a.birth - b.birth)[0];
    if (!next) {
      const left = n.folk!.length;
      const was = n.role;
      for (const x of [...n.folk!]) drop(s, x.id);
      const i = s.neighbors!.indexOf(n);
      const fresh = (s.neighbors![i] = newHouse(s));
      tell(s, `${was}${was.endsWith('家') ? '' : '家'}${left ? '的孩子被亲戚接走了，' : ''}门板上了锁。后来搬来一户姓${fresh.familyName}的，是${fresh.role}。`, fresh);
      return;
    }
    n.host = next.id;
    n.relation = Math.max(35, Math.round(n.relation * 0.85));
  }
  sync(s, n);
}
const kinOf = (p: NbFolk): string[] => [...p.parents, ...(p.real ? [p.real] : [])];
const related = (a: NbFolk, b: NbFolk): boolean => kinOf(a).some((x) => x === b.id || kinOf(b).includes(x)) || kinOf(b).includes(a.id);
function wedIn(s: GameState, man: { n: Neighbor; p: NbFolk }, wife: NbFolk, from?: Neighbor): string {
  const crowded = man.n.folk!.length >= 8 || man.n.folk!.some((x) => x.id !== man.p.id && x.mate && folkRole(man.n, x) === '儿子');
  if (from) from.folk = from.folk!.filter((x) => x.id !== wife.id);
  if (crowded && man.n.host !== man.p.id) {
    man.n.folk!.push(wife);
    drop(s, wife.id);
    drop(s, man.p.id);
    return '小两口搬到城外另过';
  }
  man.n.folk!.push(wife);
  man.p.mate = wife.id;
  wife.mate = man.p.id;
  return `${wife.name}进了${man.n.role}的门`;
}
/** 私情传开：有家室的，配偶可能走人 */
function expose(s: GameState, l: StreetLove): string {
  const a = folkById(s, l.a)!;
  const b = folkById(s, l.b)!;
  let t = `${call(a.n, a.p)}和${call(b.n, b.p)}的私情传开了`;
  s.street!.loves = s.street!.loves.filter((x) => x !== l);
  for (const { n, p } of [a, b]) {
    const m = mateOf(n, p);
    if (!m || !chance(s, 0.4)) continue;
    t += `，${m.name}${old(s) ? '写了和离书' : '离了婚'}，搬走了`;
    const wasHost = n.host === m.id;
    drop(s, m.id);
    if (wasHost) n.host = p.id;
  }
  const kid = folks(s).find((x) => x.p.real && !x.p.known && [a.p.id, b.p.id].includes(x.p.real) && [a.p.id, b.p.id].some((id) => x.p.parents.includes(id)));
  if (kid) { kid.p.known = true; t += `。街坊算了算日子，都说${kid.p.name}不像这家的孩子`; }
  tell(s, `${t}。`, a.n, b.n);
  for (const n of [a.n, b.n]) rehost(s, n);
  return `${t}。`;
}
export const mort = (s: GameState, age: number): number => (s.year < 1900
  ? age < 5 ? 0.03 : age < 45 ? 0.006 : age < 60 ? 0.022 : age < 70 ? 0.055 : age < 80 ? 0.12 : 0.28
  : age < 45 ? 0.001 : age < 60 ? 0.005 : age < 70 ? 0.015 : age < 80 ? 0.045 : 0.14);

/** 街坊过完这一年；返回最值得说的一件 */
export function settleStreet(s: GameState): string | null {
  fillStreet(s);
  return inStreet(s, () => {
    const seen = s.street!.news.length ? s.street!.news[s.street!.news.length - 1] : null;
    for (const n of [...s.neighbors!]) {
      n.helped = false;
      if (!rolesFor(s.year).some(([r]) => r === n.role) && chance(s, 0.2)) {
        const was = n.role;
        freshRole(s, n);
        tell(s, `${n.name}家不做${was}了，如今是${n.role}。`, n);
      }
      for (const p of [...n.folk!]) {
        if (!chance(s, mort(s, folkAge(s, p)))) continue;
        tell(s, `${call(n, p)}过世了，${folkAge(s, p)}岁。`, n);
        drop(s, p.id);
      }
      rehost(s, n);
    }
    // 添丁
    for (const n of s.neighbors!) for (const w of [...n.folk!]) {
      const m = w.sex === 'f' ? mateOf(n, w) : undefined;
      const age = folkAge(s, w);
      if (!m || age < 18 || age > 42 || n.folk!.length >= 9) continue;
      const k = n.folk!.filter((x) => x.parents.includes(w.id)).length;
      if (!chance(s, s.year >= 1980 ? [0.28, 0.1][k] ?? 0 : Math.max(0, 0.24 - 0.05 * k))) continue;
      const l = loveOf(s, w.id);
      const kid = mk(s, n.familyName, chance(s, 0.5) ? 'm' : 'f', 0, [w.id, m.id]);
      if (l?.kind === 'affair' && chance(s, 0.5)) kid.real = l.a === w.id ? l.b : l.a;
      n.folk!.push(kid);
      tell(s, `${call(n, w)}生了个${kid.sex === 'm' ? '儿子' : '女儿'}，叫${kid.name}。`, n);
    }
    // 情缘的去向
    for (const l of [...s.street!.loves]) {
      const a = folkById(s, l.a);
      const b = folkById(s, l.b);
      if (!a || !b || !s.street!.loves.includes(l)) continue;
      if (l.kind === 'court') {
        if (s.year > l.since && chance(s, 0.45)) {
          s.street!.loves = s.street!.loves.filter((x) => x !== l);
          const [man, wife] = a.p.sex === 'm' ? [a, b] : [b, a];
          if (wife.n.host === wife.p.id) continue;
          tell(s, `${call(man.n, man.p)}和${call(wife.n, wife.p)}成了亲，${wedIn(s, man, wife.p, wife.n)}。`, man.n, wife.n);
        } else if (chance(s, 0.14)) {
          s.street!.loves = s.street!.loves.filter((x) => x !== l);
          tell(s, `${call(a.n, a.p)}和${call(b.n, b.p)}散了，两家见面都不大说话。`, a.n, b.n);
        }
      } else if (chance(s, 0.1)) expose(s, l);
      else if (chance(s, 0.08)) s.street!.loves = s.street!.loves.filter((x) => x !== l);
      else {
        const w = a.p.sex === 'f' ? a : b;
        const o = w === a ? b : a;
        if (!w.p.mate && folkAge(s, w.p) <= 40 && w.n.folk!.length < 9 && !folks(s).some((x) => x.p.parents.includes(w.p.id)) && chance(s, 0.2)) {
          const kid = mk(s, w.n.familyName, chance(s, 0.5) ? 'm' : 'f', 0, [w.p.id]);
          kid.real = o.p.id;
          w.n.folk!.push(kid);
          tell(s, `${call(w.n, w.p)}没有成亲，却生了个${kid.sex === 'm' ? '儿子' : '女儿'}，问起父亲是谁，只是摇头。`, w.n);
        }
      }
    }
    // 新的情缘：没成家的相好、说亲；成了家的也有人走岔了路
    for (const { n, p } of folks(s)) {
      if (!n.folk!.includes(p) || !grown(s, p) || loveOf(s, p.id)) continue;
      const age = folkAge(s, p);
      const far = (gap: number, ok: (q: NbFolk) => boolean): { n: Neighbor; p: NbFolk } | null => {
        const l = folks(s).filter((x) => x.n !== n && x.p.sex !== p.sex && grown(s, x.p) && Math.abs(x.p.birth - p.birth) <= gap && !loveOf(s, x.p.id) && !related(p, x.p) && ok(x.p));
        return l.length ? pick(s, l) : null;
      };
      if (!p.mate && age <= 40) {
        const q = chance(s, old(s) ? 0.07 : 0.12) ? far(8, (x) => !x.mate) : null;
        if (q) {
          s.street!.loves.push({ a: p.id, b: q.p.id, kind: 'court', since: s.year, seen: s.year });
          tell(s, `${call(n, p)}和${call(q.n, q.p)}好上了，${old(s) ? '隔着墙头递过两回东西' : '常一道去看电影'}。`, n, q.n);
        } else if (chance(s, old(s) ? 0.16 : 0.07)) {
          if (p.sex === 'f' && p.id !== n.host) {
            tell(s, `${call(n, p)}出嫁了，婆家在外乡。`, n);
            drop(s, p.id);
          } else if (p.sex === 'm') {
            const wife = mk(s, spouseSur(s, n.familyName), 'f', clamp(age - ri(s, -1, 5), 18, 45));
            tell(s, `${call(n, p)}娶了亲，${wedIn(s, { n, p }, wife)}。`, n);
          }
        }
      } else if (p.mate && age <= 55 && chance(s, 0.013)) {
        const q = far(12, () => true);
        if (q) s.street!.loves.push({ a: p.id, b: q.p.id, kind: 'affair', since: s.year });
      }
    }
    for (const n of s.neighbors!) rehost(s, n);
    const news = s.street!.news;
    const at = seen ? news.lastIndexOf(seen) : -1;
    return news.slice(at + 1).map(([, t]) => t).find((t) => /私情|没有成亲|成了亲/.test(t)) ?? null;
  });
}

// ——— 自家和街坊 ———
/** 已经知道的私情 */
export const knownAffair = (s: GameState, n: Neighbor): StreetLove | undefined => s.street?.loves.find((l) => l.kind === 'affair' && l.seen && n.folk?.some((p) => p.id === l.a || p.id === l.b));
/** 串门听来的：熟了才肯说 */
export function overhear(s: GameState, n: Neighbor): string {
  if (n.relation < 55) return '';
  const l = s.street?.loves.find((x) => x.kind === 'affair' && !x.seen && n.folk?.some((p) => p.id === x.a || p.id === x.b));
  if (!l || !inStreet(s, () => chance(s, 0.5))) return '';
  l.seen = s.year;
  const a = folkById(s, l.a)!;
  const b = folkById(s, l.b)!;
  return `你看出${call(a.n, a.p)}和${call(b.n, b.p)}之间有些不寻常。`;
}
export function meddle(s: GameState, n: Neighbor, how: 'hush' | 'part' | 'tell'): string {
  const l = knownAffair(s, n);
  if (!l) return '没有这回事';
  const a = folkById(s, l.a)!;
  const b = folkById(s, l.b)!;
  const near = (d: number): void => { for (const x of new Set([a.n, b.n])) x.relation = clamp(x.relation + d, 0, 100); };
  if (how === 'tell') {
    near(-22);
    s.rep = clamp(s.rep - 2, 0, 100);
    return inStreet(s, () => expose(s, l)) + '有人说，话是从你家传出去的。';
  }
  if (how === 'hush') {
    near(10);
    l.seen = undefined;
    return `你替${a.p.name}和${b.p.name}圆了一回谎，两人都记着你的情。`;
  }
  const ok = inStreet(s, () => rnd(s) < 0.55);
  near(ok ? 4 : -8);
  if (ok) s.street!.loves = s.street!.loves.filter((x) => x !== l);
  return ok ? `你劝了半宿，${a.p.name}和${b.p.name}答应断了。` : `${a.p.name}听完沉下脸，说这不关你的事。`;
}
/** 能替这家的谁做媒：两边都单身、都成年、年纪相当、不是亲戚 */
export function matchFor(s: GameState, n: Neighbor): { a: NbFolk; b: NbFolk; to: Neighbor } | null {
  for (const a of n.folk ?? []) {
    if (!single(s, a) || folkAge(s, a) > 45) continue;
    const q = folks(s).find((x) => x.n !== n && x.p.sex !== a.sex && single(s, x.p) && Math.abs(x.p.birth - a.birth) <= 8 && !related(a, x.p) && !(a.sex === 'f' ? a.id === n.host : x.p.id === x.n.host));
    if (q) return { a, b: q.p, to: q.n };
  }
  return null;
}
export function makeMatch(s: GameState, n: Neighbor): string {
  const m = matchFor(s, n);
  if (!m) return '眼下没有合适的';
  const ok = inStreet(s, () => rnd(s) < 0.65);
  if (!ok) return `你替${m.a.name}和${m.b.name}牵了线，两人见了一面，都说再看看。`;
  s.street!.loves.push({ a: m.a.id, b: m.b.id, kind: 'court', since: s.year, seen: s.year });
  for (const x of [n, m.to]) x.relation = clamp(x.relation + 8, 0, 100);
  s.rep = clamp(s.rep + 1, 0, 100);
  tell(s, `你做的媒，${m.a.name}和${m.b.name}处上了。`, n, m.to);
  return `你做的媒，${m.a.name}和${m.b.name}处上了，两家都来道谢。`;
}
/** 街坊家里合适的单身人：给自家说亲、或外头的牵扯用 */
export function folkFor(s: GameState, sex: Sex, from: number, to: number, close = 0): { n: Neighbor; p: NbFolk } | undefined {
  return folks(s).find(({ n, p }) => p.sex === sex && p.id !== n.host && n.relation >= close && single(s, p) && folkAge(s, p) >= Math.max(18, from) && folkAge(s, p) <= to
    && !s.members.some((m) => m.alive && m.name === p.name));
}
/** 这个人离开街坊家，到你这边来了 */
export function leaveFolk(s: GameState, id: string | undefined, rel: number, text: string): Neighbor | undefined {
  const at = id ? folkById(s, id) : undefined;
  if (!at) return undefined;
  at.n.relation = clamp(at.n.relation + rel, 0, 100);
  drop(s, at.p.id);
  tell(s, text, at.n);
  return at.n;
}
/** 最熟的四家平均好感 */
export function closeness(s: GameState): number {
  const top = (s.neighbors ?? []).map((n) => n.relation).sort((a, b) => b - a).slice(0, 4);
  return top.length ? top.reduce((a, b) => a + b, 0) / top.length : 0;
}
export const newsText = ([y, t]: [number, string]): string => `${yearName(y)}　${t}`;
