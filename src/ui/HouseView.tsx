import { yearName } from '../engine/world';
import { useEffect, useRef, useState, type JSX } from 'react';
import { drawHouse, type Spot } from './art/house';
import type { Pal } from './art/pixel';

interface Person { id: string; name: string; sex: 'm' | 'f'; age: number; seed: number }
const W = 480;
const H = 270;

export default function HouseView(p: { house: string; year: number; pal: Pal; people: Person[]; festive?: boolean; guards?: number; maids?: number; onPick?: (id: string) => void }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const palKey = p.pal.join(',');
  const pplKey = p.people.map((q) => `${q.id}${q.sex}${q.age}.${q.seed}`).join('|');
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext('2d');
    if (!cv || !g) return;
    let frame = 0;
    const draw = (): Spot[] => drawHouse(g, p.house, { year: p.year, pal: p.pal, people: p.people, frame: frame++, festive: p.festive, guards: p.guards, maids: p.maids });
    setSpots(draw());
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce')) return;
    const t = setInterval(draw, 125);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.house, p.year, palKey, pplKey, p.festive, p.guards, p.maids]);
  /** 小人在手机上只有二十来像素宽：点在附近也算，取最近的一位 */
  const tap = (e: React.MouseEvent<HTMLDivElement>): void => {
    if ((e.target as HTMLElement).tagName === 'BUTTON' && e.detail === 0) return; // 键盘触发的走按钮自己
    const r = e.currentTarget.getBoundingClientRect();
    const k = r.width / W;
    const near = spots
      .map((q, i) => ({ i, d: Math.hypot((q.x + 12) * k - (e.clientX - r.left), (q.y + 18) * k - (e.clientY - r.top)) }))
      .sort((a, b) => a.d - b.d)[0];
    if (near && near.d <= Math.max(30, 24 * k) && p.people[near.i]) p.onPick?.(p.people[near.i].id);
  };
  return (
    <div className="house-view" onClick={tap}>
      <canvas ref={ref} className="pix" width={W} height={H} role="img" aria-label={`${yearName(p.year)}的居所剖面图：${p.house}，画着${p.people.length}人`} />
      {p.onPick && spots.map((q, i) => p.people[i] && (
        <button key={p.people[i].id} type="button" className="house-who" title={`${p.people[i].name} · ${p.people[i].age}岁`} aria-label={`${p.people[i].name}，${p.people[i].age}岁，看近况`}
          style={{ left: `${(q.x / W) * 100}%`, top: `${(q.y / H) * 100}%`, width: `${(24 / W) * 100}%`, height: `${(34 / H) * 100}%` }}
          onClick={(e) => { if (e.detail === 0) p.onPick?.(p.people[i].id); }} />
      ))}
    </div>
  );
}
