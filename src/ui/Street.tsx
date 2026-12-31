import { useEffect, useRef } from 'react';
import type { GameState } from '../engine/types';
import { paletteOf } from '../engine/world';
import { ageOf, home } from '../engine/state';

const W = 480;
const H = 270;

export default function Street({ s }: { s: GameState }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const year = s.year;
  const people = home(s).slice(0, 10).map((m) => ({ sex: m.sex, h: ageOf(s, m) < 5 ? 10 : ageOf(s, m) < 15 ? 16 : 24, old: ageOf(s, m) >= 60 }));
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    const [c0, c1, c2, c3, c4] = paletteOf(year).c;
    let frame = 0;
    const R = (x: number, y: number, w: number, h: number, c: string): void => {
      g.fillStyle = c;
      g.fillRect(x | 0, y | 0, w, h);
    };
    const draw = (): void => {
      R(0, 0, W, H, c4);
      R(0, 0, W, 90, c3);
      // 远山
      for (let i = 0; i < 12; i++) R(i * 44, 70 + ((i * 7) % 5) * 4, 44, 30, c2);
      // 房屋
      const modern = year >= 1980;
      for (let i = 0; i < 6; i++) {
        const x = 8 + i * 80;
        const tall = modern ? 60 + ((i * 13) % 40) : 36 + ((i * 11) % 14);
        R(x, 190 - tall, 64, tall, i % 2 ? c2 : c1);
        R(x - 4, 190 - tall - 8, 72, 8, c0);
        for (let w = 0; w < 3; w++) for (let r = 0; r < (modern ? tall / 18 - 1 : 1); r++) R(x + 8 + w * 18, 190 - tall + 8 + r * 16, 10, 10, (frame >> 3) % 2 && w === 1 ? c3 : c4);
        if (i === 2) R(x + 8, 160, 48, 8, year >= 2010 ? '#FF6B57' : c0); // 招牌
      }
      // 电线杆
      if (year >= 1872) for (let i = 0; i < 4; i++) { R(40 + i * 120, 120, 3, 70, c0); R(32 + i * 120, 124, 19, 2, c0); }
      // 路
      R(0, 190, W, 80, c1);
      R(0, 226, W, 2, c3);
      // 车与招牌
      if (year >= 1910) R((frame * 2) % (W + 60) - 40, 236, 36, 14, year >= 2010 ? '#5AD1C8' : c0);
      if (year >= 1900) R(W - ((frame * 3) % (W + 20)), 205, 12, 6, c2);
      // 人
      people.forEach((p, i) => {
        const x = 40 + i * 38 + Math.sin((frame + i * 3) / 4) * 3;
        const y = 262 - p.h;
        R(x, y + 8, 8, p.h - 8, p.sex === 'f' ? c2 : c0);
        R(x + 1, y, 6, 8, c4);
        if (p.sex === 'f') R(x, y - 1, 8, 3, c0);
        if (p.old) R(x + 6, y + 10, 2, p.h - 12, c3);
      });
      // 雨/雪
      if (year % 7 === 0) for (let i = 0; i < 40; i++) R((i * 37 + frame * 2) % W, (i * 53 + frame * 6) % 190, 1, 4, c3);
      // 灯笼
      if (year % 10 === 0) for (let i = 0; i < 4; i++) R(60 + i * 110, 112, 8, 10, '#C23B22');
      frame++;
    };
    draw();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = reduce ? 0 : window.setInterval(draw, 125);
    return () => clearInterval(t);
  }, [year, people.length, s.headId]);
  return <canvas ref={ref} width={W} height={H} className="street" aria-label={`${year}年的清溪县街景`} role="img" />;
}
