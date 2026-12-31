import type { CSSProperties } from 'react';

type Rgb = [number, number, number];
const rgb = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const lin = (v: number): number => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
export const luminance = (h: string): number => { const [r, g, b] = rgb(h); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
export const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const sat = (h: string): number => { const [r, g, b] = rgb(h); return Math.max(r, g, b) - Math.min(r, g, b); };
const better = (bg: string, a: string, b: string): string => (contrast(bg, a) >= contrast(bg, b) ? a : b);
/** 在 cands 里取第一个与 bg 对比度 ≥ 4.5 的，没有就取最高的 */
const readable = (bg: string, cands: string[]): string => cands.find((c) => contrast(bg, c) >= 4.5) ?? cands.reduce((p, c) => (contrast(bg, c) > contrast(bg, p) ? c : p));

/**
 * 把年代色板（5 色，顺序不保证由暗到亮）整理成一套保证可读的变量：
 *  --c0..--c4 按亮度从暗到亮重排（其他线沿用的 c0 墨色 / c4 纸色因此始终成立）
 *  --acc      色板里最鲜艳的一色（点缀用，不拿来放字）
 *  --on1、--on3  放在 c1 / c3 底色上的字色（c0 或 c4）。c2 当底色时对比度不保证，别在上面放字
 *  --mute     深底上的次要字色；--ink2 纸面上的次要字色
 *  --bad / --good  深底上、纸面上的警示色会随 .paper 反转，见 styles.css
 */
export function themeVars(c: readonly string[]): CSSProperties {
  const sorted = [...c].sort((a, b) => luminance(a) - luminance(b));
  const [c0, c1, c2, c3, c4] = sorted;
  const acc = [...c].sort((a, b) => sat(b) - sat(a))[0];
  const v: Record<string, string> = {
    '--c0': c0, '--c1': c1, '--c2': c2, '--c3': c3, '--c4': c4, '--acc': acc,
    '--on1': better(c1, c0, c4), '--on3': better(c3, c0, c4),
    '--mute': readable(c0, [c3, c4]), '--ink2': readable(c4, [c1, c0]),
    '--mute1': readable(c1, [c3, c4]),
  };
  return v as CSSProperties;
}

/** 色板里亮度居中的一色（卷轴色带用） */
export const midOf = (c: readonly string[]): string => [...c].sort((a, b) => luminance(a) - luminance(b))[2];
