import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** src 里出现过的全部字符，加上可打印 ASCII */
export function usedChars(root = 'src'): string {
  const set = new Set<string>();
  for (let c = 32; c < 127; c++) set.add(String.fromCharCode(c));
  for (const f of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!/\.(tsx?|css)$/.test(f)) continue;
    for (const ch of readFileSync(join(root, f), 'utf8')) if (ch.codePointAt(0)! > 126) set.add(ch);
  }
  return [...set].sort().join('');
}
if (!process.env.VITEST) process.stdout.write(usedChars());
