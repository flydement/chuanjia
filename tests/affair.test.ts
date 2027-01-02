import { describe, expect, it } from 'vitest';
import { checkInvariants } from '../scripts/invariants';
import { leakChance, tieKind, tieBar, wivesOf, selfTie, bloodFor, tieLeak, affairKids, fosterFor, pruneTies, tieOf, tiesOf, widowFor, sonFor, TIE_NAME, tieChild, hiddenKin, tieTitle } from '../src/engine/affair';
import { AFFAIR_CARDS } from '../src/engine/cards_affair';
import { mustDecide } from '../src/engine/flow';
import { pickOption, playYear, STRATEGIES } from '../src/engine/bot';
import { courtKin, meetTie, affairWhy, applyFx, meetAffair, visitAffair, succeed, affairMove, affairServant, applyWho, endPlan, endTie, houseTie, tieWedWhy, wedTie, bringHome, bringWhy, choose, curCard, enrolNatural, marry, quitAffair, startAffair, concubinesOf, sendConcubine, sendWhy } from '../src/engine/game';
import { migrateSave } from '../src/engine/save';
import { bereft, kinTitle, relationLabel } from '../src/engine/relations';
import { actor, ageOf, byId, head, home, makeMember, spouseOf, factor } from '../src/engine/state';
import type { GameState, Member, Suitor, Tie } from '../src/engine/types';
import { newGame } from './helper';

const su = (o: Partial<Suitor> = {}): Suitor => ({ id: 'z', name: '李秀兰', sex: 'f', age: 24, family: 3, virtue: 6, skill: 5, looks: 5, dowry: 0, widowed: false, hasKid: false, flaw: null, revealed: true, talents: { read: 5, calc: 5, craft: 5, social: 5, body: 6 }, ...o });
function wedded(year = 1850): GameState {
  const s = newGame(5, 'm', '周');
  s.year = year;
  const h = head(s);
  h.birth = year - 35; h.spouseId = null;
  s.headStartYear = year;
  marry(s, su(), '娶妻');
  s.assets.cash = 100000; s.phase = 'plan'; s.ap = 9; s.acted = [];
  return s;
}
const child = (s: GameState) => { s.natural = [{ id: 'n1', mum: s.affairs![0].id, dad: s.headId, sex: 'm', birth: s.year - 5, edu: 0 }]; };

describe('外头的家', () => {
  it('安置、置别院、添家仆、断了往来', () => {
    const s = wedded();
    startAffair(s);
    expect(s.year - s.affairs![0].birth).toBeGreaterThanOrEqual(18);
    affairMove(s, 2); affairServant(s, 1);
    expect([s.affairs![0].house, s.affairs![0].servants]).toEqual([2, 1]);
    quitAffair(s);
    expect(s.affairs).toEqual([]);
  });
  it('引见三位，都是 18–26 岁、相貌出挑，不随当家人的岁数；挑谁就是谁', () => {
    const s = wedded();
    head(s).birth = s.year - 62;
    meetAffair(s);
    const l = s.affairPicks!.list;
    expect(new Set(l.map((p) => p.name)).size).toBe(3);
    expect(new Set(l.map((p) => p.temper)).size).toBe(3);
    for (const p of l) { expect(s.year - p.birth).toBeGreaterThanOrEqual(18); expect(s.year - p.birth).toBeLessThanOrEqual(26); expect(p.looks).toBeGreaterThanOrEqual(7); }
    const ap = s.ap;
    meetAffair(s);
    expect([s.affairPicks!.list, s.ap]).toEqual([l, ap]);
    startAffair(s, l[2].id);
    expect([s.affairs![0].name, s.affairs![0].temper, s.affairPicks, s.ap]).toEqual([l[2].name, l[2].temper, null, ap - 1]);
    const b = s.affairs![0].bond!;
    visitAffair(s);
    expect(s.affairs![0].bond!).toBeGreaterThan(b);
  });
  it('可以安置几处，最多四处；越多越容易走漏，传开时名声掉得更多', () => {
    const s = wedded();
    const at: number[] = [];
    for (let i = 0; i < 4; i++) { startAffair(s); at.push(leakChance(s, s.affairs![0])); }
    expect(new Set(s.affairs!.map((x) => x.id)).size).toBe(4);
    expect(at[3]).toBeGreaterThan(at[0] + 0.15);
    expect(affairWhy(s)).toContain('四处');
    const [, b, c] = s.affairs!;
    affairServant(s, 1, b.id);
    quitAffair(s, c.id);
    expect([s.affairs!.length, s.affairs![1].servants, s.affairs!.includes(c)]).toEqual([3, 1, false]);
    const drop = (known: number): number => { const t = structuredClone(s); t.rep = 80; t.affairs!.forEach((x, i) => { x.known = i < known ? 1 : undefined; }); t.affairs = t.affairs!.slice(0, known + 1); applyFx(t, {}); t.natural = [{ id: 'n1', mum: t.affairs[known].id, dad: t.headId, sex: 'm', birth: t.year - 5, edu: 0 }]; enrolNatural(t, 'n1'); return 80 - t.rep; };
    expect(drop(2)).toBe(drop(0) + 6);
  });
  it('旧存档里外头的那一位，读进来还在', () => {
    const s = wedded();
    startAffair(s);
    const raw = JSON.parse(JSON.stringify(s));
    raw.affair = raw.affairs[0]; delete raw.affairs;
    expect(migrateSave(raw)!.affairs!.map((x) => x.name)).toEqual([s.affairs![0].name]);
  });
  it('当家的换了人，外头的人也就断了，不会接错门', () => {
    const s = wedded();
    startAffair(s);
    s.affairs![0].of = 'p999';
    expect(bringWhy(s)).toBe('外头没有人');
    endPlan(s);
    while (curCard(s)) choose(s, pickOption(s, curCard(s)!.options));
    expect(s.affairs).toEqual([]);
  });
  it('私生子女认回来：进家谱，事情也瞒不住', () => {
    const s = wedded();
    startAffair(s); child(s);
    const rep = s.rep;
    enrolNatural(s, 'n1');
    const k = home(s).find((m) => m.natural)!;
    expect([k.parents, s.natural!.length, !!s.affairs![0].known]).toEqual([[s.headId], 0, true]);
    expect(s.rep).toBeLessThan(rep);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('接进门：妻子在世算作妾，孩子算庶出；1950 年起不行', () => {
    const s = wedded();
    startAffair(s); child(s);
    bringHome(s);
    const w = s.members.find((m) => m.concubine)!;
    const k = s.members.find((m) => m.shu)!;
    expect([w.alive, k.parents, s.affairs]).toEqual([true, [s.headId, w.id], []]);
    expect(checkInvariants(s)).toEqual([]);
    const t = wedded(1990);
    startAffair(t);
    expect(bringWhy(t)).toContain('先和家里的分开');
  });
  it('配偶过世后接进门，就是正经成亲', () => {
    const s = wedded();
    startAffair(s); child(s);
    const w = spouseOf(s, head(s))!;
    w.alive = false; w.death = s.year;
    bringHome(s);
    expect(s.members.filter((m) => m.concubine)).toHaveLength(0);
    expect(spouseOf(s, head(s))!.id).not.toBe(w.id);
    expect(checkInvariants(s)).toEqual([]);
  });
});

describe('快进', () => {
  it('不替玩家养外室；找上门、认亲要停下来问', () => {
    const s = wedded();
    const opts = AFFAIR_CARDS.find((c) => c.id === 'af_meet')!.options;
    for (let i = 0; i < 40; i++) expect(opts[pickOption(s, opts, true)].fx.affair).toBeUndefined();
    startAffair(s); child(s);
    s.phase = 'cards'; s.cur = 'af_show';
    expect(mustDecide(s)).toBe('affair');
    s.affairs = []; s.natural![0].birth = s.year - 15; s.cur = 'af_claim';
    expect(mustDecide(s)).toBe('affair');
  });
});

describe('家里人的牵扯', () => {
  it('叔嫂：要嫂子守寡、两人都成年、都没有配偶', () => {
    const s = wedded();
    const h = head(s);
    const mk = (o: object) => { const m = makeMember(s, { sex: 'm', name: '周某', birth: s.year - 25, parents: [h.id], ...o }); s.members.push(m); return m; };
    const a = mk({ name: '周大', birth: s.year - 28 });
    const b = mk({ name: '周二', birth: s.year - 24 });
    const w = mk({ name: '王氏', sex: 'f', parents: [], inLaw: true, spouseId: a.id });
    a.spouseId = w.id;
    expect(widowFor(s, b)).toBeUndefined();
    a.alive = false; a.death = s.year;
    expect(widowFor(s, b)?.id).toBe(w.id);
    b.birth = s.year - 17;
    expect(widowFor(s, b)).toBeUndefined();
    b.birth = s.year - 24;
    w.away = true;
    s.phase = 'cards'; s.cur = 'af_widow';
    expect(curCard(s)!.whoId).toBe(b.id);
    choose(s, 0);
    expect([b.spouseId, w.spouseId, w.away]).toEqual([w.id, b.id, false]);
  });
  it('私下来往：不成亲也行，会传开、能断、也能再成全；只在成年人之间', () => {
    const s = wedded();
    const h = head(s);
    const mk = (o: object) => { const m = makeMember(s, { sex: 'm', name: '周某', birth: s.year - 20, parents: [h.id, h.spouseId!], origin: 'birth', ...o }); s.members.push(m); return m; };
    spouseOf(s, h)!.birth = s.year - 42;
    const a = mk({ name: '周养', birth: s.year - 20, origin: 'adopt_foster' });
    const b = mk({ name: '周女', sex: 'f', birth: s.year - 20 });
    const card = () => { s.phase = 'cards'; s.cur = 'af_foster'; const c = curCard(s)!; choose(s, c.options.findIndex((o) => o.fx.who?.tie)); s.phase = 'plan'; s.ap = 9; };
    card();
    expect([tieOf(s, a.id)?.b, a.spouseId ?? null, fosterFor(s, a)]).toEqual([b.id, null, undefined]);
    for (let i = 0; i < 40 && tieOf(s, a.id); i++) { s.ap = 9; endTie(s, a.id); }
    expect(tieOf(s, a.id)).toBeUndefined();
    card();
    s.natural = [{ id: 'n9', mum: b.id, dad: a.id, sex: 'f', birth: s.year - 1, edu: 0 }];
    const msg = wedTie(s, a.id);
    const k = s.members.find((m) => m.birth === s.year - 1 && m.parents[0] === a.id)!;
    expect(msg).toContain('成全了');
    expect([a.spouseId, k.parents, k.natural, tiesOf(s).length]).toEqual([b.id, [a.id, b.id], undefined, 0]);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('血亲私情：两人都要成年，不能成亲，可以另置宅院，传开就名誉扫地', () => {
    const s = wedded();
    const h = head(s);
    const mk = (o: object) => { const m = makeMember(s, { sex: 'm', name: '周某', birth: s.year - 20, parents: [h.id, h.spouseId!], origin: 'birth', ...o }); s.members.push(m); return m; };
    spouseOf(s, h)!.birth = s.year - 42;
    const a = mk({ name: '周兄' });
    const b = mk({ name: '周妹', sex: 'f', birth: s.year - 17 });
    expect(bloodFor(s, a)).toBeUndefined();
    b.birth = s.year - 19;
    expect(bloodFor(s, a)?.id).toBe(b.id);
    s.ties = [{ a: a.id, b: b.id, kind: 'blood', since: s.year }];
    expect(tieWedWhy(s, a.id)).toBe('血亲不能成亲');
    wedTie(s, a.id);
    expect(a.spouseId ?? null).toBeNull();
    const before = tieLeak(tieOf(s, a.id)!);
    houseTie(s, a.id);
    expect([a.away, tieLeak(tieOf(s, a.id)!) < before]).toEqual([true, true]);
    s.rep = 90;
    for (let i = 0; i < 80 && tieOf(s, a.id) && !tieOf(s, a.id)!.known; i++) { s.assets.cash = 9999; s.rep = 90; s.phase = 'plan'; endPlan(s); while (curCard(s)) choose(s, pickOption(s, curCard(s)!.options)); }
    if (tieOf(s, a.id)?.known) expect(s.rep).toBeLessThan(20);
    for (const n of s.natural ?? []) expect([n.mum, n.dad].sort()).toEqual([a.id, b.id].sort()); // 有了孩子，只算私生子女
  });
  it('婶母、舅母、侄媳、外甥媳：没有血缘、都已成年才算，守寡的也算；不能成亲', () => {
    const s = wedded();
    const h = head(s);
    const mk = (o: object) => { const m = makeMember(s, { sex: 'm', name: '周某', birth: s.year - 40, ...o }); s.members.push(m); return m; };
    const [g, d, u] = [mk({ alive: false, death: 1800 }), mk({ alive: false, death: 1840 }), mk({})];
    d.parents = [g.id]; u.parents = [g.id]; h.parents = [d.id];
    for (const m of s.members) if (m !== h && !m.inLaw && ![g, d, u].includes(m)) m.parents = [d.id];
    const sib = mk({ parents: [d.id], sex: 'f' });
    const nephew = mk({ parents: [sib.id], birth: s.year - 22, alive: false, death: s.year - 1 });
    const aunt = mk({ sex: 'f', inLaw: true, spouseId: u.id, birth: h.birth - 6 });
    const wife = mk({ sex: 'f', inLaw: true, spouseId: nephew.id, birth: s.year - 21 });
    expect([wivesOf(s, 'aunt').map((m) => m.id), wivesOf(s, 'nwife').map((m) => m.id)]).toEqual([[aunt.id], [wife.id]]);
    wife.birth = s.year - 17;
    aunt.birth = h.birth - 30;
    expect([...wivesOf(s, 'aunt'), ...wivesOf(s, 'nwife')]).toEqual([]);
    for (const kind of ['aunt', 'nwife'] as const) expect(tieBar({ a: h.id, b: aunt.id, kind, since: 1 }, s.year)).toContain('不能成亲');
  });
  it('主动私下来往：直系血亲、侄甥、自家养大的、未成年、同性一律不行；每月可试、可见面', () => {
    const s = wedded();
    const h = head(s);
    const w = spouseOf(s, h)!;
    const mk = (o: object) => { const m = makeMember(s, { sex: 'f', name: '周某', birth: s.year - 24, ...o }); s.members.push(m); return m; };
    const dad = mk({ sex: 'm', alive: false, death: 1840, birth: s.year - 70 });
    const mum = mk({ birth: s.year - 55, inLaw: true, spouseId: dad.id });
    h.parents = [dad.id, mum.id];
    const bro = mk({ sex: 'm', parents: h.parents });
    const no = [mum, w, mk({ parents: [h.id, w.id] }), mk({ parents: [w.id] }), mk({ parents: [h.id], origin: 'adopt_foster' }), mk({ parents: [bro.id] }), mk({ sex: 'm', parents: [mum.id] }), mk({ inLaw: true, spouseId: bro.id, birth: s.year - 17 })];
    for (const m of no) { expect(tieKind(s, m)).toBeNull(); expect(courtKin(s, m.id)).toBe('不能有这样的牵扯'); }
    const wife = mk({ inLaw: true, spouseId: bro.id });
    expect([tieKind(s, wife), tieKind(s, mk({ parents: h.parents }))]).toEqual(['sister', 'blood']);
    const ap = s.ap;
    let n = 0;
    while (!tieOf(s, wife.id) && s.ap > 2) { courtKin(s, wife.id); n++; }
    expect([s.ap, !!tieOf(s, wife.id)]).toEqual([ap - n, true]);
    const t = tieOf(s, wife.id)!;
    meetTie(s, wife.id);
    expect(s.ap).toBe(ap - n - 1);
    const one = tieLeak(t, s);
    s.ties!.push({ a: h.id, b: 'zz', kind: 'far', since: s.year });
    expect(tieLeak(t, s)).toBeGreaterThan(one);
  });
  it('父亲的妾：父亲在世也算，传开了父亲气病；带大自己的、生母不算', () => {
    const s = wedded();
    const h = head(s);
    const mk = (o: object) => { const m = makeMember(s, { sex: 'f', name: '周某', birth: h.birth - 3, ...o }); s.members.push(m); return m; };
    const dad = mk({ sex: 'm', birth: h.birth - 24, health: 80, name: '周父' });
    const mum = mk({ birth: h.birth - 22, inLaw: true, spouseId: dad.id });
    dad.spouseId = mum.id;
    h.parents = [dad.id, mum.id];
    const c = mk({ inLaw: true, concubine: true, spouseId: dad.id, name: '秦氏女' });
    const old = mk({ inLaw: true, concubine: true, spouseId: dad.id, birth: h.birth - 15 });
    expect([tieKind(s, c), tieKind(s, old), tieKind(s, mum)]).toEqual(['step', null, null]);
    expect(selfTie(s, c, 'step')).toBe(true);
    s.ties = [{ a: c.id, b: h.id, kind: 'step', since: s.year }];
    for (let i = 0; i < 60 && !s.ties![0].known; i++) { s.ap = 9; meetTie(s, c.id); }
    expect([s.ties![0].known, dad.health]).toEqual([s.year, 68]);
    applyWho(s, c, { away: true });
    expect([c.away, !!c.rewed, dad.away, mum.away]).toEqual([true, true, false, false]);
  });
  it('成亲时只把两人自己的孩子算作亲生，别人的私生孩子不算', () => {
    const s = wedded();
    const h = head(s);
    const mk = (o: object) => { const m = makeMember(s, { sex: 'm', name: '周某', birth: s.year - 24, parents: [h.id], ...o }); s.members.push(m); return m; };
    const a = mk({ origin: 'adopt_foster' });
    const other = mk({});
    const b = mk({ sex: 'f' });
    s.ties = [{ a: a.id, b: b.id, kind: 'foster', since: s.year }];
    s.natural = [{ id: 'n81', mum: b.id, dad: a.id, sex: 'm', birth: s.year - 1, edu: 0 }, { id: 'n82', mum: b.id, dad: other.id, sex: 'f', birth: s.year - 3, edu: 0 }];
    s.ap = 9;
    expect(wedTie(s, a.id)).toContain('成全了');
    expect(s.natural!.map((n) => n.id)).toEqual(['n82']);
    expect(s.members.filter((m) => m.parents.includes(b.id)).map((m) => m.parents)).toEqual([[a.id, b.id]]);
  });
  it('哪一种私情生的孩子都是私生子女：两人都成年才有；认回来只记父亲，和生母也算至亲', () => {
    const s = wedded();
    const h = head(s);
    const bro = makeMember(s, { sex: 'm', name: '周二', birth: h.birth - 1, parents: h.parents });
    const w = makeMember(s, { sex: 'f', name: '秦氏女', birth: s.year - 26, inLaw: true, spouseId: bro.id });
    bro.spouseId = w.id;
    s.members.push(bro, w);
    for (const kind of Object.keys(TIE_NAME) as Tie['kind'][]) {
      s.natural = [];
      const t: Tie = { a: w.id, b: h.id, kind, since: s.year };
      for (let i = 0; i < 300 && !s.natural!.length; i++) tieChild(s, t);
      expect([kind, s.natural![0]?.mum, s.natural![0]?.dad]).toEqual([kind, w.id, h.id]);
    }
    const was = w.birth;
    w.birth = s.year - 17;
    s.natural = [];
    for (let i = 0; i < 300; i++) expect(tieChild(s, { a: w.id, b: h.id, kind: 'sister', since: s.year })).toBeUndefined();
    w.birth = was;
    s.natural = [{ id: 'n77', mum: w.id, dad: h.id, sex: 'm', birth: s.year - 1, edu: 0 }];
    s.ap = 9;
    enrolNatural(s, 'n77');
    const k = s.members.find((m) => m.natural === w.id)!;
    expect([k.parents, hiddenKin(k, w), hiddenKin(w, k), hiddenKin(h, w)]).toEqual([[h.id], true, true, false]);
  });
  it('自家的妾：可以放归、转赠，也可能和儿子走到一处；民国以后不能送人', () => {
    const mkS = (): [GameState, Member, Member] => {
      const s = wedded();
      const h = head(s);
      h.birth = s.year - 48;
      spouseOf(s, h)!.birth = s.year - 44;
      const son = makeMember(s, { sex: 'm', name: '周长', birth: s.year - 22, parents: [h.id, h.spouseId!] });
      const c = makeMember(s, { sex: 'f', name: '秦小满', birth: s.year - 24, inLaw: true, concubine: true, spouseId: h.id });
      s.members.push(son, c);
      s.assets.cash = 500 * factor(s);
      return [s, c, son];
    };
    const card = (s: GameState, n: number): void => { s.phase = 'cards'; s.cur = 'af_son'; expect(curCard(s)!.whoId).toBeTruthy(); choose(s, n); };
    for (const how of ['free', 'gift'] as const) {
      const [s, c] = mkS();
      expect(sendConcubine(s, c.id, how)).toContain(c.name);
      expect([c.away, concubinesOf(s, head(s)).length, kinTitle(s, c), bereft(s, c)]).toEqual([true, 0, '前妾', '已离家']);
      expect(checkInvariants(s)).toEqual([]);
    }
    const [a, c1, s1] = mkS();
    expect(sonFor(a, c1)?.id).toBe(s1.id);
    card(a, 0);
    expect([tieOf(a, c1.id)?.b, tieOf(a, c1.id)?.kind]).toEqual([s1.id, 'step']);
    const [b, c2, s2] = mkS();
    card(b, 1);
    expect([c2.spouseId, s2.spouseId, c2.concubine]).toEqual([s2.id, c2.id, undefined]);
    expect(checkInvariants(b)).toEqual([]);
    const [d, c3, s3] = mkS();
    s3.birth = d.year - 17;
    expect(sonFor(d, c3)).toBeUndefined();
    d.year = 1920;
    expect(sendWhy(d, c3, 'gift')).toContain('不许');
  });
  it('养兄妹成了亲，一方接班，另一方不会被当手足分出去', () => {
    const s = wedded();
    const h = head(s);
    spouseOf(s, h)!.birth = s.year - 42;
    const mk = (o: object) => { const m = makeMember(s, { sex: 'm', name: '周某', birth: s.year - 20, parents: [h.id, h.spouseId!], origin: 'birth', ...o }); s.members.push(m); return m; };
    const a = mk({ name: '周养', origin: 'adopt_foster' });
    const b = mk({ name: '周女', sex: 'f' });
    a.spouseId = b.id; b.spouseId = a.id; a.wed = b.wed = s.year;
    h.birth = s.year - 65;
    s.phase = 'succession';
    succeed(s, a.id, 0.5);
    expect([s.headId, a.away, b.away]).toEqual([a.id, false, false]);
  });
  it('私情不牵涉未成年人和晚辈：侄女、外甥女、女儿都不在内', () => {
    let n = 0;
    for (let i = 0; i < 8; i++) {
      const s = newGame(820 + i, i % 2 ? 'f' : 'm', '周');
      for (let g = 0; g < 180 && s.phase !== 'over'; g++) {
        playYear(s, STRATEGIES[i % 8]);
        const a = actor(s);
        for (const k of ['sister', 'step', 'cousin', 'clan'] as const) for (const m of s.members) if (selfTie(s, m, k)) {
          n++;
          expect(Math.min(ageOf(s, m), ageOf(s, a))).toBeGreaterThanOrEqual(18);
          expect(m.parents.includes(a.id)).toBe(false);
          expect(relationLabel(s, m)).not.toMatch(/女儿|侄|甥|孙/);
        }
      }
    }
    expect(n).toBeGreaterThan(0);
  });
  it.each([0, 1, 2])('遇上就由着私下来往，一直跑下去：家谱自洽，两人都成年、都在世（第 %i 组）', (k) => {
    let n = 0;
    let known = 0;
    for (let i = k * 4; i < k * 4 + 4; i++) {
      const s = newGame(700 + i, 'm', '周');
      for (let g = 0; g < 190 && s.phase !== 'over'; g++) {
        if (s.phase === 'plan') for (const id of ['af_widow', 'af_foster', 'af_inlaw', 'af_blood', 'af_blood_kin', 'af_sister', 'af_step', 'af_cousin', 'af_clan', 'af_aunt', 'af_nwife', 'af_son']) {
          if (!AFFAIR_CARDS.find((c) => c.id === id)!.when(s)) continue;
          s.phase = 'cards'; s.cur = id; s.queue = ['af_none'];
          const c = curCard(s)!;
          const fx = c.options.find((o) => o.fx.who?.tie)!.fx;
          s.phase = 'plan'; s.cur = null; s.queue = [];
          applyWho(s, byId(s, c.whoId!)!, fx.who!);
          n++;
          if (n % 2) houseTie(s, c.whoId!);
        }
        playYear(s, STRATEGIES[i % 2]);
        expect(checkInvariants(s)).toEqual([]);
        known += tiesOf(s).filter((t) => t.known).length;
        for (const t of pruneTies(s)) for (const id of [t.a, t.b]) expect(ageOf(s, byId(s, id)!)).toBeGreaterThanOrEqual(18);
      }
    }
    expect(n).toBeGreaterThan(0);
    expect(known).toBeGreaterThan(0);
  });
  it('养兄妹：一方必须是抱养的，亲兄妹、过继的都不算', () => {
    const s = wedded();
    const h = head(s);
    const mk = (o: object) => { const m = makeMember(s, { sex: 'm', name: '周某', birth: s.year - 20, parents: [h.id], origin: 'birth', ...o }); s.members.push(m); return m; };
    const a = mk({});
    mk({ sex: 'f' });
    expect(fosterFor(s, a)).toBeUndefined();
    a.origin = 'adopt_kin';
    expect(fosterFor(s, a)).toBeUndefined();
    a.origin = 'adopt_foster';
    expect(fosterFor(s, a)).toBeDefined();
    a.birth = s.year - 17;
    expect(fosterFor(s, a)).toBeUndefined();
  });
  it('各张卡点名的人都满 18 岁', () => {
    for (let i = 0; i < 6; i++) {
      const s = newGame(40 + i, 'm', '周');
      for (let g = 0; g < 180 && s.phase !== 'over'; g++) {
        playYear(s, STRATEGIES[i % 2]);
        for (const c of AFFAIR_CARDS) for (const m of c.cast?.(s) ?? []) expect(ageOf(s, m)).toBeGreaterThanOrEqual(18);
      }
    }
  });
  it.each([0, 1, 2])('年年养着外头的家跑下去，家谱自洽（第 %i 组）', (k) => {
    let born = 0;
    for (let i = k * 3; i < k * 3 + 3; i++) {
      const s = newGame(500 + i, 'm', '周');
      for (let g = 0; g < 190 && s.phase !== 'over'; g++) {
        if (s.phase === 'plan') {
          s.assets.cash += 30;
          startAffair(s);
          if (g % 7 === 0 && s.affairs?.length) { born += affairKids(s, s.affairs![0]).length; const n = affairKids(s, s.affairs![0])[0]; if (n) enrolNatural(s, n.id); }
          if (g % 23 === 0) bringHome(s);
        }
        playYear(s, STRATEGIES[i % 2]);
        expect(checkInvariants(s)).toEqual([]);
        for (const n of s.natural ?? []) expect(byId(s, n.dad)).toBeDefined();
      }
    }
    expect(born).toBeGreaterThan(0);
  });
});

describe('私情怎么称呼', () => {
  it('媳妇照旧，女婿侄婿叫姻亲私情，堂亲不变', () => {
    const s = newGame(4, 'f', '周');
    const a = s.members[0];
    const man = makeMember(s, { sex: 'm', name: '孙大成', birth: s.year - 25, inLaw: true });
    const wife = makeMember(s, { sex: 'f', name: '李秀英', birth: s.year - 25, inLaw: true });
    expect(tieTitle('nwife', a, man)).toBe('姻亲私情');
    expect(tieTitle('nwife', { ...a, sex: 'm' }, wife)).toBe(TIE_NAME.nwife);
    expect(tieTitle('clan', a, man)).toBe(TIE_NAME.clan);
  });
});
