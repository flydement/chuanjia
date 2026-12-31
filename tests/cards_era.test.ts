import { describe, expect, it } from 'vitest';
import { ERA_CARDS } from '../src/engine/cards_era';
import { newGame } from '../src/engine/game';

const STYLES = ['study', 'thrift', 'social', 'charity', 'risk', 'craft', 'work', 'honest', 'family'];
const era = ERA_CARDS.filter((c) => c.kind === 'era');
const echo = ERA_CARDS.filter((c) => c.kind === 'echo');
const decades = Array.from({ length: 19 }, (_, i) => `${1840 + i * 10}s`);

describe('年代卡', () => {
  it('id 唯一且以 ec_ 开头', () => {
    const ids = ERA_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith('ec_')).toBe(true);
  });
  it('数量：年代卡 ≥95，回响卡 ≥10，每档 ≥5', () => {
    expect(era.length).toBeGreaterThanOrEqual(95);
    expect(echo.length).toBeGreaterThanOrEqual(10);
    for (const d of decades) expect(era.filter((c) => c.decade === d).length).toBeGreaterThanOrEqual(5);
  });
  it('每张 2–3 个选项，都有 r（≤20 字），style 在白名单内', () => {
    for (const c of ERA_CARDS) {
      expect(c.options.length, c.id).toBeGreaterThanOrEqual(2);
      expect(c.options.length, c.id).toBeLessThanOrEqual(3);
      for (const o of c.options) {
        expect(o.r, c.id).toBeTruthy();
        expect(o.r!.length, `${c.id}:${o.r}`).toBeLessThanOrEqual(20);
        if (o.fx.style) expect(STYLES, c.id).toContain(o.fx.style);
        if (o.fx.danger) expect(o.fx.danger, c.id).toBeLessThanOrEqual(0.08);
      }
      expect(c.text, c.id).not.toMatch(/分幕|章节/);
    }
  });
  it('每档至少 3 张无额外条件的卡可抽到，至少 1 张设 flag', () => {
    for (const d of decades) {
      const y0 = parseInt(d, 10);
      const s = newGame(1, 'm');
      s.year = y0 + 3;
      expect(era.filter((c) => c.decade === d && c.when(s)).length, d).toBeGreaterThanOrEqual(3);
      expect(era.filter((c) => c.decade === d && c.options.some((o) => o.fx.flag)).length, d).toBeGreaterThanOrEqual(1);
    }
  });
  it('回响卡 flag 被年代卡设置，选项都 unflag 自己', () => {
    const set = new Set(era.flatMap((c) => c.options.map((o) => o.fx.flag).filter(Boolean)));
    for (const c of echo) {
      expect(c.tags).toContain('跨代回响');
      expect(c.weight).toBe(40);
      const s = newGame(1, 'm');
      const flags = new Set<string>();
      for (const f of Array.from(set) as string[]) {
        s.flags = [{ id: f, year: 1900 }];
        for (let y = 1900; y <= 2026; y++) { s.year = y; if (c.when(s)) flags.add(f); }
      }
      expect(flags.size, c.id).toBe(1);
      const f = Array.from(flags)[0];
      for (const o of c.options) expect(o.fx.unflag, c.id).toBe(f);
    }
  });
});
