import { describe, expect, it } from 'vitest';
import { HOUSE_NAMES } from '../src/ui/art/house';
import { villas } from '../src/ui/villa';
import { askOf, affairCost, affairOf, leakChance, tieKind } from '../src/engine/affair';
import { VILLA_COST, villaAct, villaWhy, visitAffair } from '../src/engine/game';
import { actor, factor, makeMember } from '../src/engine/state';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { newGame } from './helper';

describe('别院页签', () => {
  it('没有外头的人就没有；有了画上大人和孩子，换了当家人就不算', () => {
    const s = newGame(5, 'm', '周');
    expect(villas(s)).toEqual([]);
    s.affairs = [{ id: 'x9', of: s.headId, name: '唐蘋', sex: 'f', birth: s.year - 26, since: s.year, house: 2, servants: 1 }];
    s.natural = [{ id: 'n3', mum: 'x9', dad: s.headId, sex: 'm', birth: s.year - 4, edu: 0 }];
    expect(villas(s)[0].people.map((p) => [p.name, p.age, p.kin])).toEqual([['唐蘋', 26, false], ['儿子', 4, false]]);
    s.affairs[0].of = 'p99';
    expect(villas(s)).toEqual([]);
  });
  it('每个年代、每档住处都有对应的房子可画', () => {
    const s = newGame(5, 'm', '周');
    for (const y of [1, 1949, 1950, 2026]) for (const house of [0, 1, 2]) {
      s.year = y;
      s.affairs = [{ id: 'x9', of: s.headId, name: '唐蘋', sex: 'f', birth: y - 26, since: y, house, servants: 0 }];
      expect([...HOUSE_NAMES, '异乡租屋']).toContain(villas(s)[0].house);
    }
  });
  it('住进去以后：同游、送东西、教孩子、开小铺各管各的；遂了当年心愿情分多涨', () => {
    const s = newGame(5, 'm', '周');
    s.assets.cash = 900 * factor(s);
    s.affairs = [{ id: 'x9', of: s.headId, name: '唐蘋', sex: 'f', birth: s.year - 26, since: s.year, house: 1, servants: 1, bond: 20 }];
    const x = affairOf(s, 'x9')!;
    expect(villaWhy(s, 'x9', 'teach')).toContain('孩子');
    s.natural = [{ id: 'n3', mum: 'x9', dad: s.headId, sex: 'm', birth: s.year - 8, edu: 0 }];
    for (let i = 0; i < 40 && askOf(s, x) !== 'gift'; i++) s.year++;
    s.natural[0].birth = s.year - 8;
    expect(askOf(s, x)).toBe('gift');
    const ap = s.ap;
    villaAct(s, 'x9', 'gift');
    expect([x.bond, askOf(s, x), s.ap]).toEqual([34, null, ap]);
    expect(villaWhy(s, 'x9', 'gift')).toContain('送过');
    villaAct(s, 'x9', 'teach');
    expect([s.natural[0].edu, x.bond, s.ap]).toEqual([1, 39, ap - 1]);
    villaAct(s, 'x9', 'outing');
    expect([x.bond, s.ap]).toEqual([57, ap - 2]);
    const [cost, leak] = [affairCost(s, x), leakChance(s, x)];
    villaAct(s, 'x9', 'shop');
    expect([affairCost(s, x) < cost, leakChance(s, x) > leak, !!villaWhy(s, 'x9', 'shop')]).toEqual([true, true, true]);
    visitAffair(s, 'x9');
    expect(deserializeSave(serializeSave(s))!.affairs![0].log!.length).toBe(x.log!.length);
    s.assets.cash = VILLA_COST.outing * factor(s) - 0.1;
    expect(villaWhy(s, 'x9', 'outing')).toBe('现钱不够');
  });
  it('没出嫁的姊妹：成年、年纪相近的算；接手当家时还小、由当家人带大的不算；未成年一律不算', () => {
    const s = newGame(5, 'm', '周');
    const a = actor(s);
    a.parents = ['p900', 'p901'];
    s.headStartYear = a.birth + 20;
    s.year = a.birth + 32;
    const sis = (gap: number) => { const m = makeMember(s, { sex: 'f', name: '周某', birth: a.birth + gap, parents: [...a.parents] }); s.members.push(m); return tieKind(s, m); };
    expect([sis(-2), sis(4), sis(9), sis(16)]).toEqual(['blood', 'blood', null, null]);
  });
});
