import { describe, expect, it } from 'vitest';
import { ensureNeighbors, genSuitors, marry, newGame, startAffair, streetAct, meetAffair, visitNeighbor } from '../src/engine/game';
import { ageOf, head, makeMember } from '../src/engine/state';
import { folkAge, folkById, HOUSES, knownAffair, matchFor, settleStreet } from '../src/engine/street';
import type { GameState, NbFolk } from '../src/engine/types';

const folk = (s: GameState, i: number, o: Partial<NbFolk>): NbFolk => {
  const p: NbFolk = { id: `t${i}${o.name}`, name: '某', sex: 'f', birth: s.year - 22, parents: [], ...o };
  s.neighbors![i].folk!.push(p);
  return p;
};
/** 每户只留一位老户主，方便安排人 */
const quiet = (seed: number): GameState => {
  const s = newGame(seed, 'm', '周', 1840);
  for (const n of ensureNeighbors(s)) { n.folk = n.folk!.filter((p) => p.id === n.host); n.folk[0].mate = undefined; n.folk[0].birth = s.year - 60; }
  s.street!.loves = [];
  return s;
};

describe('街坊有自己的日子', () => {
  it.each([1, 1840, 1950])('从 %i 年起过八十年：始终八户，情缘都在成年人之间，夫妻成对，有新鲜事', (y) => {
    const all = new Set<string>();
    for (let k = 0; k < 4; k++) {
      const s = newGame(k + 1, 'm', '周', y);
      for (let i = 0; i < 76; i++) {
        s.year++;
        settleStreet(s);
        expect(s.neighbors).toHaveLength(HOUSES);
        for (const n of s.neighbors!) {
          expect(folkAge(s, n.folk!.find((p) => p.id === n.host)!)).toBeGreaterThanOrEqual(18);
          for (const p of n.folk!) if (p.mate) expect([n.folk!.find((q) => q.id === p.mate)?.mate, folkAge(s, p) >= 18]).toEqual([p.id, true]);
        }
        for (const l of s.street!.loves) for (const id of [l.a, l.b]) expect(folkAge(s, folkById(s, id)!.p)).toBeGreaterThanOrEqual(18);
        for (const [, t] of s.street!.news) for (const w of ['好上了', '成了亲', '私情传开', '生了个', '过世', '搬来']) if (t.includes(w)) all.add(w);
      }
    }
    expect(all.size).toBe(6);
  });
  it('不搅动自家的命数', () => {
    const s = newGame(5, 'm', '周', 1840);
    const r = s.rng;
    s.year++;
    settleStreet(s);
    expect(s.rng).toBe(r);
  });
  it('旧存档只有四个名字：补上家人，凑足八户，好感不变', () => {
    const s = newGame(5, 'm', '周', 1840);
    s.street = undefined;
    s.neighbors = s.neighbors!.slice(0, 4).map((n) => ({ id: n.id, name: '韩大伯', familyName: n.familyName, role: '豆腐坊', sex: n.sex, age: 50, relation: 77, desc: '' }));
    const l = ensureNeighbors(s);
    expect(l).toHaveLength(HOUSES);
    expect(l.slice(0, 4).every((n) => n.relation === 77 && n.folk!.length > 0 && n.name !== '韩大伯')).toBe(true);
  });
  it('知道了私情：能瞒、能劝、能说出去；不知道就不能', () => {
    const at = (how: 'hush' | 'tell'): [GameState, number] => {
      const s = quiet(7);
      const a = folk(s, 0, { name: '韩梅' });
      const b = folk(s, 1, { name: '沈竹', sex: 'm' });
      s.street!.loves = [{ a: a.id, b: b.id, kind: 'affair', since: s.year }];
      const id = s.neighbors![0].id;
      expect(streetAct(s, id, how)).toBe('眼下没有这样的事');
      s.neighbors![0].relation = 80;
      for (let i = 0; i < 8 && !knownAffair(s, s.neighbors![0]); i++) visitNeighbor(s, id);
      expect(knownAffair(s, s.neighbors![0])).toBeTruthy();
      s.neighbors![0].relation = 60;
      const ap = s.ap;
      streetAct(s, id, how);
      expect(s.ap).toBe(ap - 1);
      return [s, s.neighbors![0].relation];
    };
    const [s1, r1] = at('hush');
    expect([r1, s1.street!.loves.length]).toEqual([70, 1]);
    const [s2, r2] = at('tell');
    expect([r2, s2.street!.loves.length]).toEqual([38, 0]);
  });
  it('做媒只牵成年、单身、不沾亲的两家', () => {
    const s = quiet(9);
    const a = folk(s, 0, { name: '韩梅' });
    const b = folk(s, 1, { name: '沈竹', sex: 'm', birth: s.year - 17 });
    expect(matchFor(s, s.neighbors![0])).toBeNull();
    b.birth = s.year - 24;
    expect(matchFor(s, s.neighbors![0])?.b.id).toBe(b.id);
    b.real = 'z'; a.parents = ['z'];
    expect(matchFor(s, s.neighbors![0])).toBeNull();
  });
  it('交情到了，街坊家的单身人会来说亲；成了亲就从那家离开', () => {
    const s = quiet(11);
    folk(s, 2, { name: '林小满', birth: s.year - 19 });
    s.neighbors![2].relation = 40;
    expect(genSuitors(s).some((x) => x.nb)).toBe(false);
    s.neighbors![2].relation = 60;
    const su = genSuitors(s).find((x) => x.nb)!;
    expect([su.name, su.age, su.revealed]).toEqual(['林小满', 19, true]);
    marry(s, su);
    expect([s.neighbors![2].folk!.length, s.neighbors![2].relation]).toEqual([1, 80]);
    expect(s.members.find((m) => m.id === head(s).spouseId)!.name).toBe('林小满');
  });
  it('外头的人也可能是街坊家的，只限成年未婚', () => {
    const s = quiet(13);
    const h = head(s);
    h.birth = s.year - 40;
    const w = makeMember(s, { sex: 'f', name: '吴氏', birth: s.year - 38, spouseId: h.id, inLaw: true });
    s.members.push(w); h.spouseId = w.id; s.assets.cash = 9999;
    const p = folk(s, 3, { name: '林小满', birth: s.year - 17 });
    meetAffair(s);
    expect(s.affairPicks!.list.some((x) => x.nb)).toBe(false);
    s.affairPicks = null;
    p.birth = s.year - 20;
    meetAffair(s);
    const q = s.affairPicks!.list.find((x) => x.nb)!;
    startAffair(s, q.id);
    expect([s.affairs![0].name, s.affairs![0].nb, folkById(s, p.id), ageOf(s, h)]).toEqual(['林小满', s.neighbors![3].id, undefined, 40]);
  });
});
