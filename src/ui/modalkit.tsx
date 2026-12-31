import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { paletteOf } from '../engine/world';
import { drawPerson, type Action } from './art/person';
import type { Pal } from './art/pixel';
import './modals.css';

/** 弹窗工具：统一外壳（焦点、Esc、aria）、头像、条形图。类名前缀 m-。 */

export type Stamp = '时代大事' | '回响' | '女性' | '男性' | '领养' | '家事' | '日常' | '年代' | '相亲' | '立业' | '交班' | '传家簿' | '设置' | '尾声' | '插画';

const stack: symbol[] = [];

// —— 主题：从年代色板里挑出“纸、墨、强调色”，保证可读 ——
const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hex = (c: number[]): string => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const lum = (h: string): number => {
  const [r, g, b] = rgb(h).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string): number => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (a: string, b: string, t: number): string => { const p = rgb(a); const q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
export interface MTheme { paper: string; ink: string; acc: string; accFg: string; soft: string; muted: string; line: string }
export function themeOf(pal: readonly string[]): MTheme {
  const sorted = [...pal].sort((a, b) => lum(a) - lum(b));
  const ink = sorted[0];
  const paper = sorted[sorted.length - 1];
  const mids = sorted.slice(1, -1);
  // 强调色：与纸张反差至少 3 的里面最亮的，找不到就用墨色
  const acc = [...mids].reverse().find((c) => contrast(c, paper) >= 3) ?? ink;
  const accFg = contrast(ink, acc) >= contrast(paper, acc) ? ink : paper;
  let muted = mix(ink, paper, 0.3);
  for (let t = 0.3; contrast(muted, paper) < 4.5 && t > 0; t -= 0.05) muted = mix(ink, paper, t);
  return { paper, ink, acc, accFg, soft: mix(paper, ink, 0.07), muted, line: mix(paper, ink, 0.45) };
}
export function useTheme(year?: number): React.CSSProperties {
  const el = typeof document !== 'undefined' ? document.querySelector('.app') : null;
  let pal: string[] | null = null;
  if (el) {
    const cs = getComputedStyle(el);
    const v = [0, 1, 2, 3, 4].map((i) => cs.getPropertyValue(`--c${i}`).trim());
    if (v.every((x) => /^#[0-9a-fA-F]{6}$/.test(x))) pal = v;
  }
  const t = themeOf(pal ?? [...paletteOf(year ?? 1840).c]);
  return { '--m-paper': t.paper, '--m-ink': t.ink, '--m-acc': t.acc, '--m-acc-fg': t.accFg, '--m-soft': t.soft, '--m-muted': t.muted, '--m-line': t.line } as React.CSSProperties;
}

interface DialogProps {
  label: string;
  year?: number;
  stamp?: Stamp;
  /** 给了就允许 Esc 关闭，并显示右上角“关闭” */
  onClose?: () => void;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  children: ReactNode;
  /** 选项区（放在滚动区之外，始终可见） */
  footer?: ReactNode;
  title?: string;
}

export function Dialog({ label, year, stamp, onClose, size = 'md', className = '', children, footer, title }: DialogProps): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const tid = useId();
  const theme = useTheme(year);

  useEffect(() => {
    const me = Symbol('dialog');
    stack.push(me);
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    if (el && !el.contains(document.activeElement)) {
      const auto = el.querySelector<HTMLElement>('[autofocus],[data-autofocus]');
      (auto ?? el).focus({ preventScroll: true });
    }
    const onKey = (e: KeyboardEvent): void => {
      if (stack[stack.length - 1] !== me || !el) return;
      if (e.key === 'Escape' && closeRef.current) {
        e.preventDefault();
        closeRef.current();
      } else if (e.key === 'Tab') {
        const f = Array.from(el.querySelectorAll<HTMLElement>('button:not(:disabled),[href],input:not(:disabled),[tabindex]:not([tabindex="-1"])'));
        if (!f.length) { e.preventDefault(); el.focus(); return; }
        const first = f[0];
        const last = f[f.length - 1];
        const cur = document.activeElement;
        if (e.shiftKey && (cur === first || cur === el)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const i = stack.indexOf(me);
      if (i >= 0) stack.splice(i, 1);
      if (prev && prev.isConnected) prev.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div className="m-overlay" style={theme}>
      <div ref={ref} className={`m-dialog m-${size} ${className}`} role="dialog" aria-modal="true" aria-labelledby={tid} aria-label={undefined} tabIndex={-1} data-label={label}>
        <div className="m-frame">
          <header className="m-head">
            {year !== undefined && <span className="m-year">{year === 1 ? '元年' : year}</span>}
            {stamp && <span className="m-stamp" data-stamp={stamp}>{stamp}</span>}
            <span className="m-head-fill" />
            {onClose && <button type="button" className="m-x" onClick={onClose} aria-label="关闭（Esc）">关闭 ✕</button>}
          </header>
          {title && <h2 id={tid} className="m-title">{title}</h2>}
          {!title && <span id={tid} className="m-sr">{label}</span>}
          <div className="m-body">{children}</div>
          {footer && <footer className="m-foot">{footer}</footer>}
        </div>
      </div>
    </div>
  );
}

/** 小头像：24×32 的 drawPerson 放大 scale 倍。 */
export function Portrait({ sex, age, year, seed, pal, action = 'idle', scale = 3, dead }: { sex: 'm' | 'f'; age: number; year: number; seed: number; pal: Pal; action?: Action; scale?: number; dead?: boolean }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const palKey = pal.join(',');
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 24 * scale, 32 * scale);
    g.save();
    g.scale(scale, scale);
    drawPerson(g, 0, 0, { sex, age, year, seed, action, frame: 0, pal });
    g.restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sex, age, year, seed, palKey, action, scale]);
  return <canvas ref={ref} className={`m-portrait ${dead ? 'dead' : ''}`} width={24 * scale} height={32 * scale} aria-hidden="true" />;
}

/** 五格条（0–10），带文字数值，不只靠颜色。 */
export function Meter({ label, v, max = 10 }: { label: string; v: number; max?: number }): JSX.Element {
  const n = Math.max(0, Math.min(5, Math.round((v / max) * 5)));
  return (
    <div className="m-meter" title={`${label} ${v}`}>
      <span className="m-meter-l">{label}</span>
      <span className="m-meter-b" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>
      <span className="m-meter-n">{v}</span>
    </div>
  );
}

/** 把握大小的说法 */
export const oddsWord = (p: number): string => (p >= 0.8 ? '十拿九稳' : p >= 0.6 ? '多半能成' : p >= 0.45 ? '五五开' : '怕是难');
