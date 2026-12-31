import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { usedChars } from '../scripts/font-charset';

it('像素字体包含游戏里用到的每个字（缺了就跑 scripts/subset-font.sh）', () => {
  const have = new Set(readFileSync('scripts/font-charset.txt', 'utf8'));
  expect([...usedChars()].filter((c) => !have.has(c))).toEqual([]);
});
