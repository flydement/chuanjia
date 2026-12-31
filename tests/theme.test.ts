import { describe, expect, it } from 'vitest';
import { PALETTES } from '../src/engine/world';
import { contrast, themeVars } from '../src/ui/theme';

describe('年代色板派生前景/背景对', () => {
  for (const p of PALETTES) {
    it(`${p.name} 的文字对比度 ≥ 4.5`, () => {
      const v = themeVars(p.c) as Record<string, string>;
      const pairs: [string, string][] = [['--c4', '--c0'], ['--mute', '--c0'], ['--c4', '--c1'], ['--mute1', '--c1'], ['--c0', '--c4'], ['--ink2', '--c4'], ['--on1', '--c1'], ['--on3', '--c3']];
      for (const [a, b] of pairs) expect(contrast(v[a], v[b]), `${a} on ${b}`).toBeGreaterThanOrEqual(4.5);
    });
  }
});
