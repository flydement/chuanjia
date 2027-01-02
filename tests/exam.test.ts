import { bribeBad } from '../src/engine/exam';
import { describe, expect, it } from 'vitest';
import { newGame as start, bribe, bribeWhy, examWhy, incomeOf, officeWhy, settleYear, sitExam, takeOffice } from '../src/engine/game';
import { EXAM_END, examChance, examFit, examYear, jobTitle, nextExam, tierName } from '../src/engine/exam';
import { canDo } from '../src/engine/rank';
import { actor, home } from '../src/engine/state';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { newGame } from './helper';
import type { GameState, Member } from '../src/engine/types';

const at = (year: number, seed = 3): GameState => { const s = newGame(seed, 'm', '周'); const d = year - s.year; s.year = year; for (const m of s.members) m.birth += d; s.assets.cash = 9000; return s; };
const scholar = (s: GameState, edu = 9, read = 10): Member => { const a = actor(s); a.edu = edu; a.talents.read = read; a.job = 'nongfu'; return a; };

describe('科举', () => {
  it('三年一科，1905 年起没有；元初停科', () => {
    expect(examYear(1500)).toBe(true);
    expect(examYear(1501)).toBe(false);
    expect(nextExam(1501)).toBe(1503);
    expect(examYear(1290)).toBe(false);
    for (let y = EXAM_END + 1; y < 2027; y++) expect(examYear(y)).toBe(false);
    const s = at(1501); expect(examWhy(s, scholar(s))).toContain('1503');
  });
  it('一级一级考；同一年只考一回；不中也长学问，花盘缠花一个月', () => {
    let pass = 0;
    for (let i = 0; i < 80; i++) {
      const s = at(1500, i + 1); const a = scholar(s);
      const [cash, ap, edu, p] = [s.assets.cash, s.ap, a.edu, examChance(s, a)];
      expect(p).toBeGreaterThan(0.3);
      sitExam(s, a.id);
      expect(s.assets.cash).toBeLessThan(cash);
      expect(s.ap).toBe(ap - 1);
      expect(examWhy(s, a)).toBe('今年去过了');
      if (a.deg) { pass++; expect(a.deg).toEqual({ lv: 1, name: '秀才' }); expect(a.edu).toBe(edu); } else expect(a.edu).toBe(edu + 1);
    }
    expect(pass).toBeGreaterThan(25);
    expect(pass).toBeLessThan(75);
  });
  it('学问不够、女子、年纪不合适的不能去；名目随年代', () => {
    const s = at(1500); const a = scholar(s, 1);
    expect(examFit(s, a)).toBe('学问还差 2 年');
    a.edu = 9; a.sex = 'f'; expect(examFit(s, a)).toContain('男子');
    a.sex = 'm'; a.birth = s.year - 14; expect(examFit(s, a)).toContain('岁');
    expect([tierName(100, 2), tierName(392, 2), tierName(700, 1), tierName(1500, 1)]).toEqual(['孝廉', '中正上品', '乡贡', '秀才']);
  });
  it('汉晋靠举荐：名声和门第高，把握大得多', () => {
    const s = at(390); const a = scholar(s, 4, 6);
    s.rep = 20; s.gate = 0; s.officials = 3;
    const low = examChance(s, a);
    s.rep = 100; s.gate = 90;
    expect(examChance(s, a)).toBeGreaterThan(low + 0.4);
  });
  it('举人可以候缺，进士当场授官；存档读档不丢', () => {
    const s = at(1500); const a = scholar(s, 7);
    expect(officeWhy(s, a)).toBe('没有做官的功名');
    a.deg = { lv: 2, name: '举人' }; a.birth = s.year - 30;
    expect(canDo(s, a, 'guan')).toBe(true);
    takeOffice(s, a.id);
    expect(jobTitle(a)).toBe('县丞');
    let t = at(1500); let k = scholar(t, 15);
    for (let i = 0; i < 200 && (k.deg?.lv ?? 0) < 3; i++) { t = at(1500, i + 1); k = scholar(t, 15); k.deg = { lv: 2, name: '举人' }; k.birth = t.year - 30; sitExam(t, k.id); }
    expect(k.deg).toEqual({ lv: 3, name: '进士' });
    expect(jobTitle(k)).toBe('知县');
    const u = deserializeSave(serializeSave(t))!;
    expect(actor(u).deg?.name).toBe('进士');
  });
});

describe('官场', () => {
  it('官阶越高进项越多；打点可能升、可能丢官，月月可去、越勤越险', () => {
    const s = at(1500); const a = scholar(s); a.job = 'guan'; a.post = 0;
    const base = incomeOf(s, a, true); a.post = 2;
    expect(incomeOf(s, a, true)).toBeCloseTo(base * 2);
    const out = { up: 0, lost: 0 };
    for (let i = 0; i < 200; i++) { const t = at(1500, i + 1); const b = scholar(t); b.job = 'guan'; b.post = 1; bribe(t, b.id); if (b.job !== 'guan') out.lost++; else if (b.post === 2) { out.up++; expect(bribeWhy(t, b)).toBeNull(); expect(bribeBad(t)).toBeCloseTo(0.25); } }
    expect(out.up).toBeGreaterThan(70); expect(out.up).toBeLessThan(130);
    expect(out.lost).toBeGreaterThan(12); expect(out.lost).toBeLessThan(55);
  });
  it('年年结算，有升有贬，官阶不越界；家产不会变负', () => {
    const seen = new Set<number>(); let fell = 0;
    for (let i = 0; i < 40; i++) {
      const s = at(1400, i + 1); const a = scholar(s); a.job = 'guan'; a.post = 0; a.deg = { lv: 3, name: '进士' };
      for (let y = 0; y < 30 && a.alive && a.job === 'guan'; y++) { const before = a.post ?? 0; settleYear(s); s.year++; const p = a.post ?? 0; seen.add(p); if (p < before) fell++; expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(3); expect(s.assets.cash).toBeGreaterThanOrEqual(0); }
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
    expect(fell).toBeGreaterThan(0);
  });
  it('不去管，读书的子弟自己也会去考；功名都归男子', () => {
    let n = 0;
    for (let i = 0; i < 3; i++) {
      const s = start(40 + i, 'm', '周', 1400);
      for (let g = 0; g < 200 && s.year < 1600 && s.phase !== 'over'; g++) { playYear(s, STRATEGIES[0]); for (const m of home(s)) if (m.deg) { n++; expect(m.sex).toBe('m'); } }
    }
    expect(n).toBeGreaterThan(0);
  });
});
