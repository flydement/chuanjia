import { describe, expect, it } from 'vitest';
import { fillGrain, fillLots, grainOf, runOrders, setOrder, settleYear } from '../src/engine/game';
import { playYear, STRATEGIES } from '../src/engine/bot';
import { grainPrice, harvestOf } from '../src/engine/harvest';
import { keepOf, ORDER_IDS } from '../src/engine/orders';
import { landFull, staffOf } from '../src/engine/staff';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { actor, factor, home } from '../src/engine/state';
import { checkInvariants } from '../scripts/invariants';
import { newGame } from './helper';
import type { GameState } from '../src/engine/types';

const at = (year: number, cash = 1000): GameState => { const s = newGame(3, 'm', '周'); const d = year - s.year; s.year = year; for (const m of s.members) m.birth += d; s.assets.cash = cash * factor(s); return s; };
const yearOf = (ok: (h: number) => boolean): GameState => { for (let y = 1400; ; y++) if (ok(harvestOf({ seed: 3, year: y }))) return at(y); };

describe('交代下去的事', () => {
  it('粮仓自动补满：平年也买；粮贵的年份不买；钱不多只补一部分，手头留够', () => {
    const go = (s: GameState): number => { setOrder(s, 'fill', true); runOrders(s); return grainOf(s); };
    const s = yearOf((h) => h === 2);
    expect(go(s)).toBe(300);
    expect(go(yearOf((h) => h >= 3))).toBe(0);
    const t = yearOf((h) => h === 2);
    t.assets.cash = keepOf(t) + 60 * grainPrice(t);
    expect(go(t)).toBe(50);
    expect(t.assets.cash).toBeGreaterThanOrEqual(keepOf(t));
    const u = yearOf((h) => h === 2);
    fillGrain(u);
    expect([grainOf(u), fillLots(u)]).toEqual([300, 0]);
  });
  it('没交代就什么也不动；存档里留得住', () => {
    const s = at(1500);
    const was = JSON.stringify([s.assets, s.rng]);
    runOrders(s);
    expect(JSON.stringify([s.assets, s.rng])).toBe(was);
    setOrder(s, 'heal', true);
    expect(deserializeSave(serializeSave(s))!.orders).toEqual({ heal: true });
  });
  it('病了请大夫，一位一回，花一个月；没月份就不请', () => {
    const s = at(1500); setOrder(s, 'heal', true);
    const m = actor(s); m.ill = { name: '风寒', since: s.year };
    const ap = s.ap;
    runOrders(s);
    expect(s.ap).toBe(ap - 1);
    expect(s.orderLog!.join('')).toContain(m.name);
    const t = at(1500); setOrder(t, 'heal', true); actor(t).ill = { name: '风寒', since: t.year }; t.ap = 0;
    const cash = t.assets.cash;
    runOrders(t);
    expect(t.assets.cash).toBe(cash);
  });
  it('丰年囤、荒年留够自家吃的再粜', () => {
    const s = yearOf((h) => h <= 1); setOrder(s, 'grain', true);
    runOrders(s);
    expect(grainOf(s)).toBeGreaterThan(0);
    expect(s.assets.cash).toBeGreaterThanOrEqual(keepOf(s));
    const t = yearOf((h) => h >= 3); setOrder(t, 'grain', true); t.assets.grain = 200;
    runOrders(t);
    expect(grainOf(t)).toBeLessThan(200);
    expect(grainOf(t)).toBeGreaterThanOrEqual(home(t).length * 5);
  });
  it('添田雇长工都留着底钱，田不超过照看得过来的数；欠债时不动', () => {
    const s = at(1500, 3000); setOrder(s, 'estate', true); setOrder(s, 'save', true);
    runOrders(s);
    expect(s.assets.land).toBeGreaterThan(12);
    expect(s.assets.land).toBeLessThanOrEqual(landFull(s));
    expect(staffOf(s, 'hand')).toBeGreaterThan(0);
    expect(s.assets.cash).toBeGreaterThanOrEqual(keepOf(s) * 0.99);
    const t = at(1500, 3000); setOrder(t, 'estate', true); setOrder(t, 'save', true); t.assets.debt = 50;
    const land = t.assets.land;
    runOrders(t);
    expect([t.assets.land, t.assets.bank ?? 0]).toEqual([land, 0]);
  });
  it('全都交代下去，几百年跑下来账目、家谱都对', () => {
    const s = at(1500);
    for (const id of ORDER_IDS) setOrder(s, id, true);
    for (let g = 0; g < 300 && s.phase !== 'over'; g++) {
      playYear(s, STRATEGIES[0]);
      expect(checkInvariants(s)).toEqual([]);
      expect(s.assets.cash).toBeGreaterThanOrEqual(0);
      expect(s.assets.bank ?? 0).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('一年的账', () => {
  it('来的减去去的，等于手头和存款的变化', () => {
    for (const year of [1500, 1501, 1502, 1503, 1504, 1505, 1960, 2010]) {
      const s = at(year); s.assets.land = 15; s.assets.shops = 3; s.assets.bank = 800 * factor(s); s.assets.staff = { guard: 2, hand: 1, maid: 1 }; s.assets.works = { road: 1 };
      actor(s).job = 'shang'; if (year % 2) s.assets.debt = 20 * factor(s);
      const was = s.assets.cash + s.assets.bank;
      settleYear(s);
      const r = s.report!;
      const sum = (l: [string, number][]): number => l.reduce((a, [, n]) => a + n, 0);
      const diff = s.assets.cash + (s.assets.bank ?? 0) - was;
      expect(Math.abs(sum(r.gains!) - sum(r.spends!) - diff), `${year} ${r.lines}`).toBeLessThan(3 * factor(s));
    }
  });
});
