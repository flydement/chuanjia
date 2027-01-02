import { describe, expect, it } from 'vitest';
import { settleYear, useFame } from '../src/engine/game';
import { fameFade, fameWhy } from '../src/engine/fame';
import { examChance, examYear } from '../src/engine/exam';
import { playYear, STRATEGIES } from '../src/engine/bot';
import { actor, factor } from '../src/engine/state';
import { newGame } from './helper';

describe('名声', () => {
  it('过了 60 会淡，越高越快，祠堂能慢些；60 以下不淡', () => {
    const s = newGame(5, 'm', '周');
    const at = (r: number): number => { s.rep = r; return fameFade(s); };
    expect([at(40), at(60)]).toEqual([0, 0]);
    expect(at(100)).toBeGreaterThan(at(80));
    const bare = at(100);
    s.assets.works = { hall: 5 };
    expect(at(100)).toBeCloseTo(bare / 2);
    s.assets.works = {};
    let sum = 0;
    for (let i = 0; i < 40; i++) { const t = newGame(40 + i, 'm', '周'); t.rep = 98; settleYear(t); sum += 98 - t.rep; }
    expect(sum / 40).toBeGreaterThan(1);
  });
  it('压下闲话、替子弟说话、请乡里凑钱：各有条件，一年一回', () => {
    const s = newGame(5, 'm', '周');
    s.rep = 90;
    expect(fameWhy(s, 'hush')).toContain('没有');
    s.affairs = [{ id: 'x9', of: s.headId, name: '唐蘋', sex: 'f', birth: s.year - 26, since: s.year, house: 1, servants: 0, known: s.year }];
    const ap = s.ap;
    expect(useFame(s, 'hush')).toContain('唐蘋');
    expect([s.affairs[0].known, s.rep, s.ap]).toEqual([undefined, 78, ap - 1]);
    s.assets.debt = 5 * factor(s);
    expect(fameWhy(s, 'aid')).toContain('今年已经');
    s.fameUsed = undefined;
    s.assets.cash = 0;
    useFame(s, 'aid');
    expect(s.assets.debt).toBe(0);
    expect(s.assets.cash).toBeCloseTo(15 * factor(s));
    s.fameUsed = undefined;
    while (!examYear(s.year)) s.year++;
    const p = examChance(s, actor(s));
    useFame(s, 'back');
    expect(examChance(s, actor(s))).toBeGreaterThan(p);
    s.fameUsed = undefined;
    s.rep = 49;
    expect(fameWhy(s, 'back')).toContain('50');
  });
  it('跑上两百年，名声不再一直贴着顶', () => {
    const all: number[] = [];
    for (let i = 0; i < 8; i++) { const s = newGame(60 + i, 'm', '周'); for (let g = 0; g < 180 && s.phase !== 'over'; g++) { playYear(s, STRATEGIES[i % 8]); if (g > 60) all.push(s.rep); } }
    all.sort((a, b) => a - b);
    expect(all[all.length >> 1]).toBeLessThan(92);
  });
});
