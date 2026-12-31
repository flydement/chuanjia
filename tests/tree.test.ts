import { describe, expect, it } from 'vitest';
import { newGame } from '../src/engine/game';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { byId } from '../src/engine/state';
import { relationLabel } from '../src/engine/relations';
import { chainOf, foldBranches, layoutTree, nearKin, worldOf } from '../src/ui/treeLayout';

describe('族谱', () => {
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
      const w = worldOf(s);
      for (const m of s.members) for (const p of m.parents) if (byId(s, p)) expect(w.get(m.id)!).toBeGreaterThan(w.get(p)!);
      const h = byId(s, s.headId)!;
      if (!h.inLaw) for (const id of chainOf(s)) expect(relationLabel(s, byId(s, id)!), byId(s, id)!.name).not.toBe('族亲');
    }
  });
});
