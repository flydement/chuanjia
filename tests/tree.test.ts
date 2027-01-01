import { describe, expect, it } from 'vitest';
import { newGame } from './helper';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { byId } from '../src/engine/state';
import { relationLabel } from '../src/engine/relations';
import { chainOf, descendantsOf, foldBranches, layoutTree, nearKin, worldOf } from '../src/ui/treeLayout';

describe('族谱', () => {
  let sibSeen = 0;
  it.each([0, 1, 2, 3])('第 %i 组：收起旁支不丢直系，数目对得上；全展开后人人在图上；世系逐代加一；直系祖先都有称谓', (k) => {
    for (let i = k * 3; i < k * 3 + 3; i++) {
      const s = newGame(600 + i, i % 2 ? 'f' : 'm');
      for (let g = 0; g < 400 && s.phase !== 'over' && s.year < 1960 + i * 4; g++) playYear(s, STRATEGIES[[0, 1, 2, 5, 6, 7][i % 6]]);
      const near = nearKin(s);
      const { show, folded } = foldBranches(s, near, new Set());
      for (const id of near) expect(show.has(id)).toBe(true);
      for (const [id, n] of folded) { expect(show.has(id)).toBe(true); expect(n).toBeGreaterThan(0); }
      expect([...folded.values()].reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(s.members.length - show.size);
      expect(layoutTree(s, show).pos.size).toBe(show.size);
      const all = foldBranches(s, near, new Set(s.members.map((m) => m.id)));
      expect(all.show.size).toBe(s.members.length);
      expect(all.folded.size).toBe(0);
      // 当家人的兄弟姐妹：两种图里都默认收起，标着人数；点开那一支全列出来，别的支不动；收起后复原
      const below = descendantsOf(s);
      const h0 = byId(s, s.headId)!;
      const own = new Set([...below(h0.id), ...(h0.spouseId ? below(h0.spouseId) : [])]);
      const sibs = s.members.filter((m) => near.has(m.id) && !m.inLaw && !chainOf(s).has(m.id) && !own.has(m.id) && [...below(m.id)].some((id) => !near.has(id)));
      sibSeen += sibs.length;
      for (const scope of ['near', 'all'] as const) {
        const shut = foldBranches(s, near, new Set(), scope);
        if (scope === 'near') expect([...shut.show].sort()).toEqual([...near].sort());
        for (const b of sibs) {
          const under = [...below(b.id)].filter((id) => !near.has(id));
          expect(shut.folded.get(b.id)).toBe(under.length);
          for (const id of under) expect(shut.show.has(id)).toBe(false);
          const on = foldBranches(s, near, new Set([b.id, ...under]), scope);
          for (const id of under) expect(on.show.has(id)).toBe(true);
          // 除了他名下的后代，只可能多出他自己的配偶
          for (const id of on.show) if (!shut.show.has(id) && !under.includes(id)) expect(byId(s, id)!.spouseId).toBe(b.id);
          for (const id of shut.show) expect(on.show.has(id)).toBe(true);
          expect(on.folded.has(b.id)).toBe(false);
          expect(on.opened.has(b.id)).toBe(true);
          expect(layoutTree(s, on.show).pos.size).toBe(on.show.size);
        }
      }
      const w = worldOf(s);
      for (const m of s.members) for (const p of m.parents) if (byId(s, p)) expect(w.get(m.id)!).toBeGreaterThan(w.get(p)!);
      const h = byId(s, s.headId)!;
      if (!h.inLaw) for (const id of chainOf(s)) expect(relationLabel(s, byId(s, id)!), byId(s, id)!.name).not.toBe('族亲');
    }
  });
  it('上面确实查到了有后代的兄弟姐妹', () => { expect(sibSeen).toBeGreaterThan(5); });
});
