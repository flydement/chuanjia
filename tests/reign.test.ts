import { describe, expect, it } from 'vitest';
import { BANK_FULL, applyFx, bankInterest, setOrder } from '../src/engine/game';
import { playYear, STRATEGIES } from '../src/engine/bot';
import { ensureReigns, judge } from '../src/engine/reign';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { actor, factor, head, makeMember } from '../src/engine/state';
import { newGame as start } from '../src/engine/game';
import { newGame } from './helper';
import type { GameState } from '../src/engine/types';

const run = (s: GameState, years: number): GameState => { for (let g = 0; g < years && s.phase !== 'over'; g++) playYear(s, STRATEGIES[0]); return s; };

describe('历代当家人', () => {
  it('每交一回班记一笔，首尾相接，都有评语；存档留得住', () => {
    const s = run(newGame(8, 'm', '周'), 140);
    expect(s.reigns!.length).toBe(s.stats.handovers + (s.phase === 'over' ? 1 : 0) + (s.oldBooks?.length ?? 0));
    expect(s.reigns!.length).toBeGreaterThan(2);
    s.reigns!.forEach((r, i) => {
      expect(r.word && r.why, r.name).toBeTruthy();
      expect(r.to).toBeGreaterThanOrEqual(r.from);
      if (i) expect(r.from).toBe(s.reigns![i - 1].to);
    });
    expect(deserializeSave(serializeSave(s))!.reigns).toEqual(s.reigns);
  });
  it('逃难另立新谱：前半生留在旧谱，往后算开基', () => {
    const s = run(newGame(8, 'm', '周'), 5);
    applyFx(s, { flee: 0 });
    expect(s.reigns!.at(-1)!.book).toBe(0);
    expect(s.mark).toMatchObject({ id: s.headId, moved: true });
    const n = s.reigns!.length;
    run(s, 80);
    expect(s.reigns![n].word).toBe('开基立业');
    expect(s.reigns![n].book).toBe(1);
  });
  it('旧存档从传家簿里补出名字和年份，查不到的家底空着', () => {
    const s = run(newGame(8, 'm', '周'), 140);
    const names = s.reigns!.map((r) => r.name);
    const old = deserializeSave(serializeSave(s))!;
    old.reigns = undefined; old.mark = undefined;
    ensureReigns(old);
    expect(old.reigns!.map((r) => r.name)).toEqual(names.slice(0, old.reigns!.length));
    expect(old.reigns!.length).toBeGreaterThan(1);
    expect(old.reigns![0].w1).toBeUndefined();
    expect(old.mark).toMatchObject({ id: old.headId, year: old.headStartYear });
  });
  it('评语各有各的缘由', () => {
    const m = makeMember(newGame(1, 'm'), { sex: 'm', name: '甲', birth: 1800 });
    const r = { from: 1820, to: 1840 };
    expect(judge({ ...r, w0: 100, w1: 20 }, m)[0]).toBe('家道中落');
    expect(judge({ ...r, w0: 100, w1: 20 }, { ...m, habit: 9 })[0]).toBe('浪荡败家');
    expect(judge({ ...r, w0: 100, w1: 300 }, m)[0]).toBe('兴家立业');
    expect(judge({ ...r, kids: 7 }, m)[0]).toBe('人丁兴旺');
    expect(judge({ ...r, to: 1822 }, m, 30)[0]).toBe('英年早逝');
    expect(judge(r, m)[0]).toBe('守成持家');
  });
});

describe('存款薄息', () => {
  it('头一截足息，再多的薄息', () => {
    const s = newGame(1, 'm'); const f = factor(s);
    expect(bankInterest(s, BANK_FULL * f)).toBeCloseTo(40 * f);
    expect(bankInterest(s, BANK_FULL * 2 * f)).toBeCloseTo(50 * f);
  });
  it('年年把余钱存起来，几百年也滚不成天文数字', () => {
    for (const seed of [3, 4]) {
      const s = start(seed, 'm', '周', 1);
      setOrder(s, 'save', true); setOrder(s, 'estate', true);
      for (let g = 0; g < 900 && s.phase !== 'over'; g++) {
        playYear(s, STRATEGIES[seed % 2]);
        expect((s.assets.cash + (s.assets.bank ?? 0)) / factor(s)).toBeLessThan(15000);
      }
      expect(actor(s) && head(s)).toBeTruthy();
    }
  });
});
