import { describe, expect, it } from 'vitest';
import { affairRisk, ageAffairs } from '../src/engine/affairlife';
import { leakChance, naturalsOf, pickPrice, WIFE_TIMES } from '../src/engine/affair';
import { courtFolk, cureAffair, ensureNeighbors, folkPrice, folkWhy, folkYes, settleYear } from '../src/engine/game';
import { deathChance } from '../src/engine/mortality';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { folkById } from '../src/engine/street';
import { factor, head, makeMember } from '../src/engine/state';
import type { Affair, GameState, NbFolk } from '../src/engine/types';
import { newGame } from './helper';

const wed = (seed: number): GameState => {
  const s = newGame(seed, 'm', '周');
  const h = head(s);
  h.birth = s.year - 40;
  const w = makeMember(s, { sex: 'f', name: '吴秀英', birth: s.year - 38, spouseId: h.id, inLaw: true });
  s.members.push(w); h.spouseId = w.id; s.assets.cash = 2000 * factor(s);
  return s;
};
const keep = (s: GameState, more: Partial<Affair> = {}): Affair => {
  const x: Affair = { id: 'x9', of: s.headId, name: '林巧儿', sex: 'f', birth: s.year - 24, since: s.year - 2, house: 1, servants: 0, bond: 70, body: 5, health: 80, ...more };
  s.affairs = [x];
  return x;
};
/** 街坊第一户：户主、儿子、儿媳 */
const wife = (s: GameState, age = 24, rel = 90): NbFolk => {
  const n = ensureNeighbors(s)[0];
  s.street!.loves = [];
  const h = n.folk!.find((p) => p.id === n.host)!;
  h.mate = undefined; h.birth = s.year - 60;
  const man: NbFolk = { id: 't91', name: '林大成', sex: 'm', birth: s.year - 30, parents: [h.id], mate: 't92' };
  const p: NbFolk = { id: 't92', name: '陈小满', sex: 'f', birth: s.year - age, parents: [], mate: 't91' };
  n.folk = [h, man, p];
  n.relation = rel;
  return p;
};

describe('外头的人也会病、会过世', () => {
  it('和家里人同一套算法，年纪大、体质弱、病着的更险', () => {
    const s = wed(1);
    const x = keep(s);
    expect(affairRisk(s, x)).toBeCloseTo(deathChance(s, { birth: x.birth, talents: { read: 5, calc: 5, craft: 5, social: 5, body: 5 }, health: 80 }));
    const base = affairRisk(s, x);
    for (const more of [{ birth: s.year - 70 }, { body: 2 }, { ill: s.year }]) expect(affairRisk(s, { ...x, ...more })).toBeGreaterThan(base);
  });
  it('过世要有交代：名单里留名，孩子归宗，别院空出来', () => {
    let seen = 0;
    for (let i = 0; i < 60 && !seen; i++) {
      const s = wed(i);
      keep(s, { birth: s.year - 62, body: 1, health: 10, ill: s.year - 1, bond: 90 });
      s.natural = [{ id: 'n5', mum: 'x9', dad: s.headId, sex: 'f', birth: s.year - 20, edu: 0, name: '周小石', health: 95, talents: { read: 5, calc: 5, craft: 5, social: 5, body: 10 } }];
      settleYear(s);
      if (!s.affairGone?.length) continue;
      if (!s.members.some((m) => m.name === '周小石')) continue;
      seen++;
      expect(s.affairs).toEqual([]);
      expect(naturalsOf(s)).toEqual([]);
      expect(s.affairGone[0]).toMatchObject({ name: '林巧儿', ill: true });
      expect(s.ledger.some((l) => l.text.includes('林巧儿病了一场'))).toBe(true);
      expect(deserializeSave(serializeSave(s))!.affairGone).toHaveLength(1);
    }
    expect(seen).toBe(1);
  });
  it('会病，请大夫花钱不花月份；旧存档没有健康也照算', () => {
    const s = wed(3);
    const x = keep(s, { ill: s.year, health: undefined, body: undefined });
    const { ap } = s, cash = s.assets.cash;
    cureAffair(s, 'x9');
    expect(s.ap).toBe(ap);
    expect(s.assets.cash).toBeLessThan(cash);
    for (let i = 0; i < 40 && x.ill; i++) cureAffair(s, 'x9');
    expect(x.ill).toBeUndefined();
    ageAffairs(s);
    expect(x.health).toBeGreaterThan(0);
    expect(x.body).toBeGreaterThanOrEqual(4);
  });
});

describe('街坊已成家的人', () => {
  it('花四倍的钱，离了夫家搬出来；原来的丈夫还在，更容易走漏', () => {
    let ok = 0, no = 0;
    for (let i = 0; i < 60; i++) {
      const s = wed(i);
      const p = wife(s);
      const cash = s.assets.cash, ap = s.ap, rel = s.neighbors![0].relation;
      expect(folkPrice(s, p)).toBe(pickPrice(s, 8) * WIFE_TIMES);
      courtFolk(s, p.id);
      expect(s.ap).toBe(ap - 1);
      if (!s.affairs?.length) { no++; expect([s.assets.cash, s.neighbors![0].relation]).toEqual([cash, rel - 15]); continue; }
      ok++;
      const x = s.affairs[0];
      expect([x.name, x.left, x.nb]).toEqual(['陈小满', true, s.neighbors![0].id]);
      expect(s.assets.cash).toBe(cash - folkPrice(s, { ...p, mate: 't91' }));
      expect(folkById(s, 't92')).toBeUndefined();
      expect(folkById(s, 't91')!.p.mate).toBeUndefined();
      expect(leakChance(s, x)).toBeGreaterThan(leakChance(s, { ...x, left: undefined }));
    }
    expect(ok).toBeGreaterThan(10);
    expect(no).toBeGreaterThan(5);
  });
  it('没成年、不熟、钱不够、是户主的都不行', () => {
    const s = wed(2);
    const n = ensureNeighbors(s)[0];
    expect(folkWhy(s, n, wife(s, 17))).toBe('不能有这样的牵扯');
    expect(folkWhy(s, n, wife(s, 24, 45))).toContain('50');
    const p = wife(s);
    expect(folkWhy(s, n, p)).toBeNull();
    expect(folkYes(s, n, p)).toBeLessThan(0.8);
    s.assets.cash = folkPrice(s, p) - 1;
    expect(folkWhy(s, n, p)).toContain('现钱不够');
  });
});
