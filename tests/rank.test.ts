import { describe, expect, it } from 'vitest';
import { applyFx, canAct, careerOptions, clanWhy, doCareer, genSuitors, holdClan, kinChance, kinJobs, settleYear } from '../src/engine/game';
import { gateOf, guanNeed, openJobs, rankOf, rankOn, settleRank } from '../src/engine/rank';
import { actor, makeMember } from '../src/engine/state';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { newGame } from './helper';
import type { GameState } from '../src/engine/types';

const at = (year: number, seed = 3): GameState => { const s = newGame(seed, 'm', '周'); const d = year - s.year; s.year = year; for (const m of s.members) m.birth += d; return s; };

describe('门第', () => {
  it('几代做官升到世家；没出过两代官，分再高也到不了', () => {
    const s = at(392);
    s.gate = 100; s.officials = 1;
    expect(rankOf(s)).toBe(2);
    s.gate = 0; s.officials = 0; s.rep = 80; actor(s).job = 'guan';
    for (let g = 1; g <= 4; g++) { s.gen = g; for (let y = 0; y < 15; y++) settleRank(s); }
    expect(s.officials).toBe(4);
    expect(rankOf(s)).toBe(3);
    actor(s).job = 'nongfu'; s.rep = 30;
    for (let y = 0; y < 90; y++) settleRank(s);
    expect(rankOf(s)).toBe(0);
  });
  it('做官门槛随门第和年代变，从不比常人更难；给家里人换行当同样要识字', () => {
    for (const y of [100, 392, 700, 1500]) for (const g of [0, 30, 60, 90]) {
      const s = at(y); s.gate = g; s.officials = 3;
      expect(guanNeed(s)).toBeLessThanOrEqual(10);
      const a = actor(s); a.edu = guanNeed(s) - 1;
      expect(openJobs(s, a).some((j) => j.id === 'guan')).toBe(false);
      expect(kinJobs(s, a).some((j) => j.id === 'guan')).toBe(false);
      a.edu++;
      expect(openJobs(s, a).some((j) => j.id === 'guan')).toBe(a.sex === 'm');
    }
    const s = at(392); s.gate = 90; s.officials = 3; actor(s).edu = 5; actor(s).job = 'nongfu';
    expect(canAct(s, 'career')).toBeNull();
    expect(careerOptions(s).fresh.find((x) => x.id === 'guan')?.need).toBeUndefined();
    doCareer(s, 'guan');
    expect(actor(s).job).toBe('guan');
  });
  it('门第高，说亲的对象家境更好、更容易成，且都满 18 岁；1950 年起不作数', () => {
    const avg = (g: number, y = 392): number => { let n = 0; for (let i = 0; i < 60; i++) { const s = at(y, i + 1); s.gate = g; s.officials = 3; for (const x of genSuitors(s)) { n += x.family; expect(x.family).toBeLessThanOrEqual(10); expect(x.age).toBeGreaterThanOrEqual(18); } } return n / 180; };
    expect(avg(90)).toBeGreaterThan(avg(0) + 1);
    expect(avg(90, 1960)).toBeCloseTo(avg(0, 1960));
    const s = at(392); const su = genSuitors(s)[0]; s.gate = 0; s.officials = 3; const low = kinChance(s, su, 'out'); s.gate = 90;
    expect(kinChance(s, su, 'out')).toBeGreaterThanOrEqual(low);
    expect(rankOn(at(1950))).toBe(false);
  });
  it('旧存档没有门第分也能估出来，结一年就定下；逃难只剩六成', () => {
    const s = at(392); delete s.gate; delete s.officials; s.rep = 100; s.jobChain = ['guan', 'guan']; actor(s).job = 'guan';
    const t = deserializeSave(serializeSave(s))!;
    expect(rankOf(t)).toBe(2);
    settleRank(t);
    expect(t.officials).toBe(3);
    expect(deserializeSave(serializeSave(t))!.gate).toBe(t.gate);
    const g = gateOf(t);
    applyFx(t, { flee: 0 });
    expect(gateOf(t)).toBeCloseTo(g * 0.6);
  });
});

describe('开祠堂', () => {
  it('要先有祠堂；花钱花一个月；五年一回', () => {
    const s = at(1500); s.assets.cash = 5000;
    expect(clanWhy(s, 'rite')).toContain('先办起');
    s.assets.works = { hall: 1 };
    const [ap, cash, gate] = [s.ap, s.assets.cash, gateOf(s)];
    holdClan(s, 'book');
    expect(s.ap).toBe(ap - 1);
    expect(s.assets.cash).toBeLessThan(cash);
    expect(gateOf(s)).toBeCloseTo(gate + 3);
    expect(clanWhy(s, 'rite')).toContain('再过 5 年');
    s.year += 5;
    expect(clanWhy(s, 'rite')).toBeNull();
  });
  it('挑全族最会读书的孩子，在外的也算；接济只惠及在外的族人', () => {
    const s = at(1500); s.assets.cash = 5000; s.assets.works = { hall: 1 };
    expect(clanWhy(s, 'relief')).toBe('外头没有族人');
    const k = makeMember(s, { sex: 'f', name: '周小满', birth: s.year - 10, parents: [s.headId], bornTo: s.headId, away: true });
    k.talents.read = 9; k.health = 40;
    s.members.push(k);
    holdClan(s, 'pupil');
    expect([k.edu, k.talents.read]).toEqual([3, 10]);
    s.year += 5; k.birth += 5;
    holdClan(s, 'relief');
    expect(k.health).toBe(50);
    settleYear(s);
  });
});
