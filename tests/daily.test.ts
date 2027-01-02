import { describe, expect, it } from 'vitest';
import { playYear, STRATEGIES } from '../src/engine/bot';
import { troubled } from '../src/engine/cards_peril';
import { CARDS } from '../src/engine/events';
import { cardGang, cardKey, freshness } from '../src/engine/game';
import { newGame } from './helper';

describe('盗贼、天灾合起来算间隔', () => {
  it('来过一种盗贼，别种也要歇些年；别的事不受影响', () => {
    const s = newGame(3, 'm', '周');
    s.year = 1800;
    const thieves = CARDS.filter((c) => cardGang(c) === 'thief');
    expect(thieves).toHaveLength(6);
    s.cardLog = { [cardKey('p_raid')]: [1790, 1] };
    for (const c of thieves) expect(freshness(s, c)).toBe(0);
    expect(freshness(s, CARDS.find((c) => c.id === 'd_well')!)).toBe(1);
    s.year = 1809;
    expect(freshness(s, CARDS.find((c) => c.id === 'p_road')!)).toBe(1);
  });
  it.each([0, 1, 2])('跑下去：太平年头两回盗贼至少隔 18 年，秘密不重样（第 %i 局）', (i) => {
    const s = newGame(60 + i, 'm', '周');
    const ids = CARDS.filter((c) => cardGang(c) === 'thief').map((c) => cardKey(c.id));
    let last = -99;
    while (s.phase !== 'over') {
      const y = s.year;
      playYear(s, STRATEGIES[i]);
      if (!ids.some((k) => s.cardLog?.[k]?.[0] === y)) continue;
      expect(y - last).toBeGreaterThanOrEqual(troubled(y) ? 8 : 18);
      last = y;
    }
    const t = s.secrets.map((x) => x.text);
    expect(new Set(t).size).toBe(t.length);
  });
});
