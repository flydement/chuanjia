import { describe, expect, it } from 'vitest';
import { newGame, endPlan, curCard, choose } from '../src/engine/game';
import { buildSummary, fastForwardBig, FF_MAX_YEARS, openingOf, stepYear, AUTO_MS } from '../src/engine/flow';

describe('时间与流程', () => {
  it('一次推进只 +1 年（或停在必须决定的卡上，年份不动）', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = newGame(seed, seed % 2 ? 'm' : 'f');
      for (let i = 0; i < 40 && s.phase === 'plan'; i++) {
        const y = s.year;
        const stop = stepYear(s);
        if (stop) {
          expect(s.year).toBe(y);
          expect(s.phase).toBe('cards');
          choose(s, 0);
          while ((s.phase as string) === "cards") choose(s, 0);
        }
        expect(s.year - y).toBeLessThanOrEqual(1);
      }
    }
  });

  it('快进最多 5 年，遇到大事会停', () => {
    let stopped = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = newGame(seed, 'm');
      for (let i = 0; i < 60 && s.phase === 'plan'; i++) {
        const y = s.year;
        const d = fastForwardBig(s);
        expect(s.year - y).toBeLessThanOrEqual(FF_MAX_YEARS);
        expect(d.rows.length).toBeLessThanOrEqual(FF_MAX_YEARS + 1);
        if (d.rows.some((r) => r.stop)) stopped++;
        if ((s.phase as string) === "cards") {
          // 停在了大事卡上：卡必须是不能自动替玩家选的那几类
          const c = curCard(s)!;
          expect(c.big || c.kind === 'epoch' || c.kind === 'echo' || c.kind === 'adopt' || c.options.some((o) => o.fx.adopt)).toBe(true);
          while ((s.phase as string) === "cards") choose(s, 0);
        }
      }
    }
    expect(stopped).toBeGreaterThan(0);
  });

  it('快进遇到出生/死亡/成亲的年份就在该年停下', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = newGame(seed, 'm');
      const d = fastForwardBig(s);
      const stopRows = d.rows.filter((r) => r.stop);
      if (stopRows.length && d.rows.length < FF_MAX_YEARS) expect(d.rows[d.rows.length - 1].stop).not.toBeNull();
    }
  });

  it('年终小结：年份、家里人、收支都有', () => {
    const s = newGame(7, 'm');
    const prev = structuredClone(s);
    endPlan(s);
    while ((s.phase as string) === "cards") choose(s, 0);
    const sm = buildSummary(prev, s);
    expect(sm.year).toBe(prev.year);
    expect(s.year).toBe(prev.year + 1);
    expect(sm.people.length).toBeGreaterThan(0);
    expect(sm.opening.length).toBeGreaterThan(5);
    expect(sm.cost).toBeGreaterThan(0);
  });

  it('开年一句话每一年都能生成；自动过年的停留够长', () => {
    for (let y = 1840; y <= 2026; y++) expect(openingOf(y).length).toBeGreaterThan(4);
    expect(AUTO_MS[1].plan + AUTO_MS[1].card + AUTO_MS[1].summary).toBeGreaterThanOrEqual(15000);
    expect(AUTO_MS[2].plan + AUTO_MS[2].card + AUTO_MS[2].summary).toBeGreaterThanOrEqual(7000);
  });
});
