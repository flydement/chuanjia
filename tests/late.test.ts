import { describe, expect, it } from 'vitest';
import { branchHouses, branchMembers, callAllFavors, repayAllFavors } from '../src/engine/game';
import { newGame } from './helper';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { factor } from '../src/engine/state';
import { BH, BW, layoutTree, nearKin } from '../src/ui/treeLayout';

describe('家族变大之后', () => {
  it('家谱：人人在谱、互不重叠、孩子在父母下一层；旁支按户归拢不漏不重', () => {
    for (let i = 0; i < 12; i++) {
      const s = newGame(900 + i, i % 2 ? 'f' : 'm');
      for (let g = 0; g < 400 && s.phase !== 'over' && s.year < 2000; g++) playYear(s, STRATEGIES[i % STRATEGIES.length]);
      for (const only of [undefined, nearKin(s)]) {
        const { pos, width, height } = layoutTree(s, only);
        expect(pos.size).toBe(only ? only.size : s.members.length);
        const ps = [...pos.values()];
        ps.forEach((a, x) => {
          expect(a.x >= 0 && a.x + BW <= width && a.y + BH <= height).toBe(true);
          for (const b of ps.slice(x + 1)) expect(a.y === b.y && Math.abs(a.x - b.x) < BW).toBe(false);
        });
        for (const m of s.members) for (const p of m.parents) {
          const a = pos.get(m.id), b = pos.get(p);
          if (a && b) expect(a.y).toBeGreaterThan(b.y);
        }
      }
      const ids = branchHouses(s).flatMap((b) => [b.rep, ...(b.spouse ? [b.spouse] : []), ...b.kids]).map((m) => m.id);
      expect(ids.sort()).toEqual(branchMembers(s).map((m) => m.id).sort());
    }
  });
  it('人情一并兑现、一并还清；钱不够就能还几笔还几笔', () => {
    const s = newGame(1, 'm');
    s.favors = [1, 2, 3].flatMap(() => [{ who: '甲', kind: '人欠我们' as const, value: 1, year: 1840 }, { who: '乙', kind: '欠人情' as const, value: 1, year: 1840 }]);
    const c = s.assets.cash;
    callAllFavors(s);
    expect(s.assets.cash).toBeCloseTo(c + 7.5 * factor(s));
    s.assets.cash = 5 * factor(s);
    repayAllFavors(s);
    expect(s.favors.length).toBe(1);
    expect(s.assets.cash).toBeCloseTo(1 * factor(s));
  });
});
