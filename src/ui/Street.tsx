import { useEffect, useRef } from 'react';
import type { GameState } from '../engine/types';
import { paletteOf, yearName } from '../engine/world';
import { ageOf, home, placeOf } from '../engine/state';
import { drawStreet, seasonOf, SEASON_NAME, shopsOf, vehiclesOf, VEHICLE_NAME } from './art/street';
import type { Pal } from './art/pixel';

export default function Street({ s, festive = false }: { s: GameState; festive?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const year = s.year;
  const people = home(s).slice(0, 8).map((m) => ({ sex: m.sex, age: ageOf(s, m), seed: Number(m.id.slice(1)) || 1 }));
  const key = people.map((p) => `${p.sex}${p.age}${p.seed}`).join();
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext('2d');
    if (!cv || !g) return;
    const pal = paletteOf(year).c as unknown as Pal;
    let frame = 0;
    const draw = (): void => drawStreet(g, { year, pal, frame: frame++, people, festive });
    draw();
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce')) return;
    const t = window.setInterval(draw, 125);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, key, festive]);
  const label = `${yearName(year)}${placeOf(s)}主街，${SEASON_NAME[seasonOf(year)]}。店铺：${shopsOf(year).map((x) => x.name).join('、')}。路上：${vehiclesOf(year).map((v) => VEHICLE_NAME[v]).join('、')}。`;
  return <canvas ref={ref} width={480} height={270} className="street pix" aria-label={label} role="img" />;
}
