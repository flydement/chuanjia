import { describe, expect, it } from 'vitest';
import { HOUSE_NAMES } from '../src/ui/art/house';
import { villaHouse, villaPeople } from '../src/ui/villa';
import { newGame } from './helper';

describe('别院页签', () => {
  it('没有外头的人就没有；有了画上大人和孩子，换了当家人就不算', () => {
    const s = newGame(5, 'm', '周');
    expect(villaPeople(s)).toEqual([]);
    s.affair = { id: 'x9', of: s.headId, name: '唐蘋', sex: 'f', birth: s.year - 26, since: s.year, house: 2, servants: 1 };
    s.natural = [{ id: 'n3', mum: 'x9', dad: s.headId, sex: 'm', birth: s.year - 4, edu: 0 }];
    expect(villaPeople(s).map((p) => [p.name, p.age, p.kin])).toEqual([['唐蘋', 26, false], ['儿子', 4, false]]);
    s.affair.of = 'p99';
    expect(villaPeople(s)).toEqual([]);
  });
  it('每个年代、每档住处都有对应的房子可画', () => {
    const s = newGame(5, 'm', '周');
    for (const y of [1, 1949, 1950, 2026]) for (const house of [0, 1, 2]) {
      s.year = y;
      s.affair = { id: 'x9', of: s.headId, name: '唐蘋', sex: 'f', birth: y - 26, since: y, house, servants: 0 };
      expect([...HOUSE_NAMES, '异乡租屋']).toContain(villaHouse(s));
    }
  });
});
