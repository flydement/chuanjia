import { yearName } from '../engine/world';
import { useEffect, useRef, type JSX } from 'react';
import { drawHouse } from './art/house';
import type { Pal } from './art/pixel';

export default function HouseView(p: { house: string; year: number; pal: Pal; people: { sex: 'm' | 'f'; age: number; seed: number }[]; festive?: boolean }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const palKey = p.pal.join(',');
  const pplKey = p.people.map((q) => `${q.sex}${q.age}.${q.seed}`).join('|');
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext('2d');
    if (!cv || !g) return;
    let frame = 0;
    const draw = (): void => drawHouse(g, p.house, { year: p.year, pal: p.pal, people: p.people, frame: frame++, festive: p.festive });
    draw();
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce')) return;
    const t = setInterval(draw, 125);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.house, p.year, palKey, pplKey, p.festive]);
  return <canvas ref={ref} className="pix" width={480} height={270} role="img" aria-label={`${yearName(p.year)}的居所剖面图：${p.house}，住着${p.people.length}人`} />;
}
