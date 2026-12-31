import { describe, expect, it } from 'vitest';
import { act, applyFx, buyMarketItem, heirloomValue, repeatLastYear, sellHeirloom, settleYear, visitNeighbor } from '../src/engine/game';
import { newGame } from './helper';
import { familyMottoOf, familyStandingOf } from '../src/engine/life';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { factor, formatMoney } from '../src/engine/state';
import { STYLES } from '../src/engine/world';

describe('照去年安排', () => {
  it('重复去年的日常行动，不重复说媒；存档往返后仍在', () => {
    const s = newGame(5, 'm');
    act(s, 'work'); act(s, 'match'); act(s, 'rest'); act(s, 'work');
    settleYear(s);
    expect(s.lastActs).toEqual(['work', 'rest', 'work']);
    const t = deserializeSave(serializeSave(s))!;
    repeatLastYear(t);
    expect(t.acted).toEqual(['work', 'rest', 'work']);
    expect(t.ap).toBe(9);
  });
  it('空过一年不冲掉安排；做不了的跳过', () => {
    const s = newGame(5, 'm');
    s.lastActs = ['teach', 'work'];
    settleYear(s);
    expect(s.lastActs).toEqual(['teach', 'work']);
    for (const m of s.members) if (m.id !== s.headId) m.away = true;
    repeatLastYear(s);
    expect(s.acted).toEqual(['work']);
  });
});

describe('数值修正', () => {
  it('换币制时存款与赎价一起折算', () => {
    const s = newGame(6, 'm');
    s.year = 1949;
    s.assets.cash = 1e6 * factor(s);
    s.assets.bank = 1000 * factor(s);
    s.pawned = [{ ...s.heirlooms[0], pawnYear: 1949, redeemPrice: 1000 * factor(s) }];
    settleYear(s);
    expect(s.year).toBe(1950);
    expect(s.assets.bank! / factor(s)).toBeCloseTo(1040, 0);
    expect(Math.abs(s.pawned[0].redeemPrice / factor(s) - 1000)).toBeLessThan(5);
  });
  it('年底亏空先从存款里支，不背债', () => {
    const s = newGame(7, 'm');
    s.assets.cash = 0; s.assets.debt = 50; s.assets.bank = 500;
    settleYear(s);
    expect(s.assets.debt).toBe(0);
    expect(s.assets.bank).toBeLessThan(500);
    expect(s.assets.bank).toBeGreaterThan(400);
  });
  it('传家宝标价就是卖价，满 40 年加五成', () => {
    const s = newGame(8, 'm');
    const h = s.heirlooms[0];
    const v0 = heirloomValue(s, h) / factor(s);
    s.year += 45;
    const v = heirloomValue(s, h);
    expect(v / factor(s)).toBeGreaterThan(v0);
    const c = s.assets.cash;
    sellHeirloom(s, h.id);
    expect(s.assets.cash - c).toBe(v);
  });
  it('百货每年限一份；正月串门有节令加成；迁走后不再算自有住宅', () => {
    const s = newGame(9, 'm');
    s.assets.cash = 100;
    buyMarketItem(s, 'gift');
    const c = s.assets.cash;
    expect(buyMarketItem(s, 'gift')).toContain('今年已经买过');
    expect(s.assets.cash).toBe(c);
    expect(visitNeighbor(s, s.neighbors![0].id)).toContain('应季');
    s.assets.houseOwned = true;
    applyFx(s, { migrate: true });
    expect(s.assets.houseOwned).toBe(false);
  });
  it('门楣按物价折算；每种家风都有自己的家训；大额写成万', () => {
    const s = newGame(10, 'm');
    const a = familyStandingOf(s).score;
    s.assets.cash = (s.assets.cash / factor(s));
    s.year = 2020;
    s.assets.cash *= factor(s);
    expect(familyStandingOf(s).score).toBe(a);
    const base = familyMottoOf(newGame(10, 'm'));
    for (const st of STYLES) expect(familyMottoOf({ ...s, houseStyles: [st.name] })).not.toBe(base);
    expect(formatMoney(1234567, 2020)).toBe('123.5万元');
  });
});
