import { describe, expect, it } from 'vitest';
import { applyFx, buyLand, hireWhy, luckChance, rentIncome, settleYear, staffChange } from '../src/engine/game';
import { PERIL_CARDS, banditOdds } from '../src/engine/cards_peril';
import { STAFF_IDS, STAFF_MAX, staffOf, wageBill } from '../src/engine/staff';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { factor } from '../src/engine/state';
import { newGame } from './helper';
import type { GameState } from '../src/engine/types';

const at = (year: number, seed = 3): GameState => { const s = newGame(seed, 'm', '周'); const d = year - s.year; s.year = year; for (const m of s.members) m.birth += d; s.assets.cash = 1000 * factor(s); return s; };

describe('雇工', () => {
  it('雇到上限为止；年底扣工钱；发不出就都走了', () => {
    const s = at(1500);
    for (let i = 0; i < 12; i++) staffChange(s, 'guard', 1);
    expect(staffOf(s, 'guard')).toBe(STAFF_MAX.guard);
    expect(hireWhy(s, 'guard')).toBe('人手够了');
    const back = deserializeSave(serializeSave(s))!;
    expect(staffOf(back, 'guard')).toBe(STAFF_MAX.guard);
    expect(wageBill(s)).toBeGreaterThan(0);
    settleYear(s);
    expect(s.report!.lines.some((l) => l.startsWith('雇工的工钱'))).toBe(true);
    const t = at(1500); t.assets.staff = { guard: 8, maid: 4, clerk: 1 }; t.assets.cash = 0; t.members[0].job = null;
    settleYear(t);
    expect(STAFF_IDS.every((id) => !staffOf(t, id))).toBe(true);
  });
  it('长工、账房能多照看田铺，也能多置办；逃难后没有雇工；1950 年遣散，1980 年起只能请保姆', () => {
    const s = at(1500); s.assets.land = 50; s.assets.shops = 6; s.assets.cash = 1e6;
    const base = rentIncome(s);
    expect(buyLand(s)).toContain('50 亩');
    staffChange(s, 'hand', 1);
    const more = rentIncome(s);
    expect(more).toBeGreaterThan(base + 6 * factor(s));
    staffChange(s, 'clerk', 1);
    expect(rentIncome(s)).toBeGreaterThan(more);
    expect(buyLand(s, 10)).toContain('58 亩');
    buyLand(s, 8);
    expect(s.assets.land).toBe(58);
    // 辞了人，田还在，只是照看不过来
    const full = rentIncome(s);
    staffChange(s, 'hand', -1);
    expect(s.assets.land).toBe(58);
    expect(rentIncome(s)).toBeLessThan(full);
    applyFx(s, { flee: 0 });
    expect(wageBill(s)).toBe(0);
    const t = at(1950); t.assets.staff = { guard: 2 };
    settleYear(t);
    expect(t.assets.staff.guard).toBe(0);
    expect(hireWhy(at(1960), 'maid')).toBeTruthy();
    expect(hireWhy(at(1990), 'maid')).toBeNull();
    expect(hireWhy(at(1990), 'guard')).toBeTruthy();
  });
});

describe('土匪与天灾', () => {
  const raid = PERIL_CARDS.find((c) => c.id === 'p_raid')!;
  it('家丁越多，守得越稳，土匪也来得越少；穷人家不招抢', () => {
    const s = at(1640);
    const p = luckChance(s, raid, raid.options[0].luck!);
    const w = banditOdds(s);
    s.assets.staff = { guard: 6 };
    expect(luckChance(s, raid, raid.options[0].luck!)).toBeCloseTo(Math.min(0.95, p + 0.3));
    expect(banditOdds(s)).toBeLessThan(w);
    s.assets.cash = 5 * factor(s);
    expect(raid.when(s)).toBe(false);
    expect(raid.when(at(1960))).toBe(false);
  });
  it('被抢只丢现钱和存粮，田和存款不动', () => {
    const s = at(1640); s.assets.cash = 1000; s.assets.bank = 500; s.assets.land = 9; s.assets.grain = 100;
    applyFx(s, { rob: 0.3 });
    expect(s.assets).toMatchObject({ cash: 700, bank: 500, land: 9, grain: 70 });
  });
  it('1950 年以后的卡上，不再出现家丁、婢女、佃户', () => {
    for (const year of [1955, 1990, 2020]) {
      const s = at(year); s.assets.land = 5; s.assets.staff = { maid: 1, guard: 1, hand: 1 };
      for (const c of PERIL_CARDS.filter((x) => x.when(s))) {
        const alt = c.alts?.filter((a) => year >= a.from).at(-1);
        const text = `${alt?.title ?? c.title}${alt?.text ?? c.text}${c.options.map((o, i) => `${alt?.opts?.[i]?.[0] ?? o.label}${o.r ?? ''}`).join('')}`;
        expect(text, c.id).not.toMatch(/家丁|婢女|佃户|土匪|官府/);
      }
    }
  });
});
