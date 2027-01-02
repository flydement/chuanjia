import { describe, expect, it } from 'vitest';
import { applyFx, goalMet, grainOf, grainWhy, rollGoal, settleYear, tradeGrain } from '../src/engine/game';
import { FAMINE, GRAIN_CAP, grainPrice, harvestOf, taxOf } from '../src/engine/harvest';
import { actor } from '../src/engine/state';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { newGame } from './helper';
import type { GameState } from '../src/engine/types';

const at = (year: number, seed = 3): GameState => { const s = newGame(seed, 'm', '周'); const d = year - s.year; s.year = year; for (const m of s.members) m.birth += d; s.assets.cash = 1000; return s; };
/** 找一个指定年景的年份 */
const yearOf = (want: number, seed = 3): GameState => { for (let y = 1400; y < 1600; y++) if (harvestOf({ seed, year: y }) === want) return at(y, seed); throw new Error('没有'); };

describe('年景', () => {
  it('各种年景的比例大致如设定；同一局同一年不变；大灾年必荒；1950 年起不算', () => {
    const n = [0, 0, 0, 0, 0];
    for (let seed = 1; seed <= 10; seed++) for (let year = 3; year < 1600; year++) n[harvestOf({ seed, year })]++;
    const sum = n.reduce((a, b) => a + b);
    [0.1, 0.2, 0.46, 0.17, 0.07].forEach((p, i) => expect(n[i] / sum).toBeCloseTo(p, 1));
    expect(harvestOf({ seed: 9, year: 1877 })).toBe(FAMINE);
    expect(harvestOf({ seed: 9, year: 1955 })).toBe(2);
  });
  it('有田的人家，丰年进项多过荒年', () => {
    const inc = (w: number): number => { const s = yearOf(w); s.assets.land = 30; actor(s).job = 'nongfu'; actor(s).jobYears = 9; settleYear(s); return s.report!.income; };
    expect(inc(0)).toBeGreaterThan(inc(2));
    expect(inc(2)).toBeGreaterThan(inc(FAMINE));
  });
});

describe('粮仓', () => {
  it('丰年买荒年用；买卖不会凭空生钱，满仓、空仓都拦得住', () => {
    const s = yearOf(0);
    const c = s.assets.cash;
    tradeGrain(s, 'buy'); tradeGrain(s, 'sell');
    expect(s.assets.cash).toBeCloseTo(c);
    expect(grainWhy(s, 'sell')).toContain('不足');
    s.assets.cash = 1e6;
    for (let i = 0; i < 20; i++) tradeGrain(s, 'buy');
    expect(grainOf(s)).toBe(GRAIN_CAP);
    expect(grainWhy(s, 'give')).toBe('歉年荒年才用得上');
    const t = yearOf(FAMINE);
    expect(grainPrice(t)).toBeGreaterThan(grainPrice(s) * 3);
  });
  it('荒年：高价卖掉名声，施粥得名声且一年只算一回；家里先吃存粮', () => {
    const s = yearOf(FAMINE); s.assets.grain = 250; s.rep = 50;
    tradeGrain(s, 'sell'); expect(s.rep).toBe(46);
    tradeGrain(s, 'give'); expect(s.rep).toBe(52);
    tradeGrain(s, 'give'); expect(s.rep).toBe(52);
    const cost = (g: number): number => { const t = yearOf(FAMINE); t.assets.grain = g; settleYear(t); return t.report!.cost; };
    expect(cost(200)).toBeLessThan(cost(0));
  });
  it('逃难带不走粮；存档不丢；1950 年统购折成钱', () => {
    const s = at(1500); s.assets.grain = 100;
    expect(grainOf(deserializeSave(serializeSave(s))!)).toBe(100);
    applyFx(s, { flee: 0 });
    expect(grainOf(s)).toBe(0);
    const t = at(1950); t.assets.grain = 100; settleYear(t);
    expect(grainOf(t)).toBe(0);
    expect(t.report!.lines.some((l) => l.includes('统购'))).toBe(true);
  });
});

describe('赋税与小目标', () => {
  it('富户才摊派；有举人或做官的免田赋、摊派减半；1950 年起没有', () => {
    const s = at(1500); s.assets.land = 10; s.assets.cash = 100;
    while (harvestOf(s) === FAMINE) s.year++;
    expect(taxOf(s).levy).toBe(0);
    expect(taxOf(s).land).toBeGreaterThan(0);
    s.assets.cash = 9000; actor(s).job = 'nongfu';
    const full = taxOf(s).levy;
    actor(s).deg = { lv: 2, name: '举人' };
    expect(taxOf(s)).toMatchObject({ land: 0, levy: full / 2, free: true });
    expect(taxOf(at(1960)).levy).toBe(0);
  });
  it('小目标不连着重样，种类够多；富足的人家不再催着攒钱', () => {
    const kinds = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const s = at(1500 + i, i + 1); s.assets.cash = i % 2 ? 20000 : 30;
      for (let k = 0; k < 12; k++) {
        const old = s.goal?.kind; s.goal = rollGoal(s);
        if (!s.goal) break;
        expect(s.goal.kind).not.toBe(old);
        expect(goalMet(s, s.goal)).toBe(false);
        if (i % 2) expect(s.goal.kind).not.toBe('cash');
        kinds.add(s.goal.kind.replace(/:(m|\d).*/, ''));
      }
    }
    expect(kinds.size).toBeGreaterThan(6);
  });
});
