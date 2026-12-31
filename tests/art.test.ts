import { describe, expect, it } from 'vitest';
import { PALETTES } from '../src/engine/world';
import { drawIllust, ILLUST_KINDS } from '../src/ui/art/illust';
import { drawHouse, HOUSE_NAMES } from '../src/ui/art/house';
import { drawPerson, stageOfAge, type Action, type Stage } from '../src/ui/art/person';
import { drawStreet, shopsOf, vehiclesOf, seasonOf } from '../src/ui/art/street';
import type { Ctx, Pal } from '../src/ui/art/pixel';

type Call = [number, number, number, number, string];
function fake(): { g: Ctx; calls: Call[] } {
  const calls: Call[] = [];
  const g = {
    fillStyle: '' as string,
    fillRect(x: number, y: number, w: number, h: number) { calls.push([x, y, w, h, this.fillStyle]); },
  };
  return { g: g as unknown as Ctx, calls };
}
const allowed = (pal: Pal): Set<string> => new Set([...pal, '#C23B22', '#E8B894', '#FFFFFF']);
function check(calls: Call[], pal: Pal): void {
  const ok = allowed(pal);
  for (const [x, y, w, h, c] of calls) {
    expect(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(w) && Number.isInteger(h)).toBe(true);
    expect(w).toBeGreaterThan(0);
    expect(h).toBeGreaterThan(0);
    expect(ok.has(c)).toBe(true);
  }
}
const YEARS = [1860, 1925, 1965, 1995, 2020];
const pals = PALETTES.map((p) => p.c as unknown as Pal);
const palOf = (y: number): Pal => (PALETTES.find((p) => y >= p.from && y <= p.to) ?? PALETTES[0]).c as unknown as Pal;

describe('像素美术', () => {
  it('插画 20 种，各自可画、整数坐标、色板内、色块 ≥60、有动效', () => {
    expect(ILLUST_KINDS).toHaveLength(20);
    for (const kind of ILLUST_KINDS) {
      for (const year of [1860, 1925, 1965, 1995, 2020]) {
        const pal = palOf(year);
        const a = fake(); drawIllust(a.g, kind, { year, pal, frame: 0 });
        const b = fake(); drawIllust(b.g, kind, { year, pal, frame: 3 });
        check(a.calls, pal); check(b.calls, pal);
        expect(a.calls.length, `${kind}@${year}`).toBeGreaterThanOrEqual(60);
        expect(JSON.stringify(a.calls), `${kind}@${year} 无动效`).not.toEqual(JSON.stringify(b.calls));
      }
    }
  });

  it('14 套居所 + 异乡租屋 + 未知名字都能画', () => {
    expect(HOUSE_NAMES).toHaveLength(14);
    const people = Array.from({ length: 9 }, (_, i) => ({ sex: (i % 2 ? 'f' : 'm') as 'm' | 'f', age: [2, 9, 20, 40, 70][i % 5], seed: i * 7 }));
    for (const name of [...HOUSE_NAMES, '异乡租屋', '不存在的房子']) {
      for (const year of YEARS) {
        const pal = palOf(year);
        for (const frame of [0, 5]) {
          const a = fake(); drawHouse(a.g, name, { year, pal, frame, people });
          check(a.calls, pal);
          expect(a.calls.length).toBeGreaterThan(100);
        }
      }
    }
    const e = fake(); drawHouse(e.g, '祖宅三间', { year: 1900, pal: pals[2], frame: 0, people: [] });
    expect(e.calls.length).toBeGreaterThan(50);
  });

  it('人物：阶段 × 性别 × 年代 × 动作 × 帧', () => {
    const stages: [Stage, number][] = [['baby', 2], ['kid', 9], ['youth', 20], ['adult', 40], ['elder', 70]];
    const actions: Action[] = ['idle', 'walk', 'read', 'cook', 'phone', 'abacus', 'sweep', 'mourn'];
    expect(stageOfAge(4)).toBe('baby'); expect(stageOfAge(5)).toBe('kid'); expect(stageOfAge(15)).toBe('youth');
    expect(stageOfAge(25)).toBe('adult'); expect(stageOfAge(60)).toBe('elder');
    for (const [st, age] of stages) for (const sex of ['m', 'f'] as const) for (const year of YEARS) for (const action of actions) for (const frame of [0, 1, 2, 3]) {
      expect(stageOfAge(age)).toBe(st);
      const pal = palOf(year);
      const a = fake(); drawPerson(a.g, 10, 20, { sex, age, year, seed: 5 + frame, action, frame, pal });
      check(a.calls, pal);
      expect(a.calls.length).toBeGreaterThan(8);
    }
  });

  it('每套色板都可用于插画', () => {
    for (const pal of pals) { const a = fake(); drawIllust(a.g, 'ending', { year: 1900, pal, frame: 1 }); check(a.calls, pal); }
  });

  it('主街：各年代可画、色板内、有动效；灯笼只在 festive；店招与交通随年代变', () => {
    const people = [{ sex: 'm' as const, age: 40, seed: 1 }, { sex: 'f' as const, age: 70, seed: 2 }, { sex: 'm' as const, age: 9, seed: 3 }, { sex: 'f' as const, age: 2, seed: 4 }];
    for (const year of [1841, 1860, 1905, 1925, 1941, 1965, 1982, 1995, 2003, 2018, 2026]) {
      const pal = palOf(year);
      const a = fake(); drawStreet(a.g, { year, pal, frame: 0, people });
      const b = fake(); drawStreet(b.g, { year, pal, frame: 5, people });
      check(a.calls, pal); check(b.calls, pal);
      expect(a.calls.length).toBeGreaterThan(300);
      expect(JSON.stringify(a.calls)).not.toEqual(JSON.stringify(b.calls));
      const fe = fake(); drawStreet(fe.g, { year, pal, frame: 0, people, festive: true });
      expect(fe.calls.length).toBeGreaterThan(a.calls.length);
    }
    expect(shopsOf(1900).map((x) => x.name)).toContain('米行');
    expect(shopsOf(1935).map((x) => x.name)).toContain('电报局');
    expect(shopsOf(1970).map((x) => x.name)).toContain('供销社');
    expect(shopsOf(2005).map((x) => x.name)).toContain('网吧');
    expect(shopsOf(2020).map((x) => x.name)).toContain('奶茶店');
    expect(vehiclesOf(1880)).toContain('sedan');
    expect(vehiclesOf(1930)).toContain('rickshaw');
    expect(vehiclesOf(2020)).toContain('scooter');
    expect(new Set([1, 2, 3, 4].map(seasonOf)).size).toBe(4);
  });

  it('居所：festive 才挂灯笼', () => {
    const pal = palOf(1925);
    const a = fake(); drawHouse(a.g, '祖宅三间', { year: 1925, pal, frame: 0, people: [] });
    const b = fake(); drawHouse(b.g, '祖宅三间', { year: 1925, pal, frame: 0, people: [], festive: true });
    expect(b.calls.length).toBeGreaterThan(a.calls.length);
  });
});
