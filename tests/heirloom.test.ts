import { describe, expect, it } from 'vitest';
import { pawnHeirloom, redeemHeirloom, settleYear } from '../src/engine/game';
import { giveHeirloom, heirSound, heirTalent, heirloomValue, passHeirlooms, repairCost, repairHeirloom, settleHeirlooms } from '../src/engine/heirloom';
import { HEIRLOOMS } from '../src/engine/world';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { factor, head, makeMember } from '../src/engine/state';
import type { Heirloom } from '../src/engine/types';
import { newGame } from './helper';

const setup = (seed = 3) => {
  const s = newGame(seed, 'm', '周');
  const d = HEIRLOOMS.find((x) => x.id === 'suanpan')!;
  const h: Heirloom = { id: 'h_suanpan_9', name: d.name, desc: d.desc, effect: d.effect, year: s.year, from: '祖上', gen: 1 };
  s.heirlooms.push(h);
  const kid = makeMember(s, { sex: 'm', name: '周小石', birth: s.year - 8, parents: [s.headId] });
  kid.talents.calc = 4;
  s.members.push(kid);
  return { s, h, kid };
};
describe('传家宝有来历', () => {
  it('年年会旧，残破不顶用；修好花钱；家里宽裕自己会修', () => {
    const { s, h } = setup();
    s.assets.cash = 0;
    for (let i = 0; i < 130; i++) settleHeirlooms(s);
    expect([h.worn, heirSound(h)]).toEqual([100, false]);
    expect(repairHeirloom(s, h.id)).toBe('现钱不够');
    const v = heirloomValue(s, h), c = repairCost(s, h);
    s.assets.cash = c;
    repairHeirloom(s, h.id);
    expect([s.assets.cash, h.worn]).toEqual([0, 0]);
    expect(heirloomValue(s, h)).toBeGreaterThan(v);
    s.assets.cash = 1000 * factor(s);
    for (let i = 0; i < 300; i++) { settleHeirlooms(s); expect(h.worn).toBeLessThan(71); }
  });
  it('孩子带着会长本事；大人不长；人不在了东西送回来', () => {
    const { s, h, kid } = setup();
    expect(heirTalent(h)).toBe('calc');
    giveHeirloom(s, h.id, kid.id);
    const y = s.year;
    for (; s.year < y + 9; s.year++) settleHeirlooms(s);
    const grown = kid.talents.calc;
    let any = grown > 4;
    for (let i = 20; i < 30 && !any; i++) { const q = setup(i); giveHeirloom(q.s, q.h.id, q.kid.id); const y0 = q.s.year; for (; q.s.year < y0 + 9; q.s.year++) settleHeirlooms(q.s); any = q.kid.talents.calc > 4; }
    expect(any).toBe(true);
    s.year = y + 12;
    for (; s.year < y + 40; s.year++) settleHeirlooms(s);
    expect(kid.talents.calc).toBe(grown);
    kid.alive = false;
    settleHeirlooms(s);
    expect(h.keeper).toBeUndefined();
    expect(h.log!.at(-1)![1]).toContain('周小石过世');
  });
  it('一人只管一件；交给不在家的人不行', () => {
    const { s, h, kid } = setup();
    giveHeirloom(s, s.heirlooms[0].id, kid.id);
    giveHeirloom(s, h.id, kid.id);
    expect(s.heirlooms.filter((x) => x.keeper === kid.id)).toEqual([h]);
    kid.away = true; h.keeper = undefined;
    expect(giveHeirloom(s, h.id, kid.id)).toBe('这个人不在家里');
  });
  it('交班、典当、搬家都写进来历；百年旧物涨名声；存档读得回来', () => {
    const { s, h } = setup();
    passHeirlooms(s, head(s));
    expect(h.passed).toBe(1);
    h.year = s.year - 120; s.rep = 20;
    expect(passHeirlooms(s, head(s))).toContain('上百年');
    expect(s.rep).toBe(21);
    s.assets.cash = 9999 * factor(s);
    pawnHeirloom(s, h.id); redeemHeirloom(s, h.id);
    const back = s.heirlooms.find((x) => x.id === h.id)!;
    expect(back.log!.map((x) => x[1]).slice(-2)).toEqual(['进了当铺。', '从当铺赎了回来。']);
    settleYear(s);
    expect(deserializeSave(serializeSave(s))!.heirlooms.find((x) => x.id === h.id)!.log!.length).toBeGreaterThan(3);
  });
});
