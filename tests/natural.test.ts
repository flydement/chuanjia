import { describe, expect, it } from 'vitest';
import { checkInvariants } from '../scripts/invariants';
import { careNatural, cureNatural, enrolNatural, schoolNatural, seeNatural, settleYear, teachNatural } from '../src/engine/game';
import { deathChance } from '../src/engine/mortality';
import { natJob, natRisk, settleNaturals } from '../src/engine/natural';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { factor } from '../src/engine/state';
import type { GameState, Natural } from '../src/engine/types';
import { newGame } from './helper';

const withKid = (seed: number, age: number, more: Partial<Natural> = {}): [GameState, Natural] => {
  const s = newGame(seed, 'm', '周');
  s.assets.cash = 500 * factor(s);
  s.members[0].birth = s.year - 50;
  s.natural = [{ id: 'n1', mum: 'x_gone', dad: s.headId, sex: 'm', birth: s.year - age, edu: 0, name: '周小石', ...more }];
  return [s, s.natural[0]];
};

describe('没上家谱的孩子', () => {
  it('送去念书学得快，学费年年付；拿不出钱就停', () => {
    const run = (school: boolean): number => { let n = 0; for (let i = 0; i < 40; i++) { const [s, k] = withKid(i, 8); if (school) schoolNatural(s, 'n1'); settleNaturals(s); n += k.edu; } return n; };
    expect(run(true)).toBeGreaterThan(run(false) * 2);
    const [s, k] = withKid(1, 8);
    schoolNatural(s, 'n1');
    const cash = s.assets.cash;
    settleNaturals(s);
    expect(cash - s.assets.cash).toBeCloseTo(2 * factor(s));
    s.assets.cash = 0;
    expect(settleNaturals(s).join('')).toContain('停了');
    expect(k.school).toBeUndefined();
  });
  it('会病会没：供养的没那么险，病着更险；没了的记在名单里', () => {
    const [s, k] = withKid(2, 2);
    const bare = natRisk(s, k);
    careNatural(s, 'n1');
    expect(natRisk(s, k)).toBeCloseTo(bare / 1.4);
    // 有人照看的，和家里的孩子一样
    expect(natRisk(s, k)).toBeCloseTo(deathChance(s, { birth: k.birth, talents: k.talents ?? { read: 5, calc: 5, craft: 5, social: 5, body: 5 }, health: 80 }));
    k.ill = s.year;
    expect(natRisk(s, k)).toBeGreaterThan(bare);
    for (let i = 0; i < 40 && k.ill; i++) cureNatural(s, 'n1');
    expect(k.ill).toBeUndefined();
    let gone = 0;
    for (let i = 0; i < 300; i++) { const [t] = withKid(i, 1); settleNaturals(t); if (!t.natural!.length) { gone++; expect(t.natGone).toMatchObject([{ name: '周小石', death: t.year }]); } }
    expect(gone / 300).toBeGreaterThan(0.05);
    expect(gone / 300).toBeLessThan(0.45);
  });
  it('也会老：老来没了的几率高过壮年；不会一直活下去', () => {
    const [s, k] = withKid(3, 30);
    const mid = natRisk(s, k);
    k.birth = s.year - 58;
    expect(natRisk(s, k)).toBeGreaterThan(mid);
    for (let i = 0; i < 60; i++) { settleNaturals(s); s.year++; }
    expect(s.natural).toEqual([]);
  });
  it('看望长情分和学问；长大后按读书多少谋生；接回家名字、学问都带着', () => {
    const [s, k] = withKid(4, 9);
    const ap = s.ap;
    seeNatural(s, 'n1');
    expect([k.edu, k.bond, s.ap]).toEqual([0, 36, ap - 1]);
    k.talents!.craft = 4;
    expect(teachNatural(s, 'n1', 'craft')).toContain('周小石');
    expect([k.talents!.craft, k.edu, k.bond, s.ap]).toEqual([5, 1, 48, ap - 2]);
    k.birth = s.year - 20; k.edu = 11;
    expect(natJob(s, k)).toContain('教书');
    k.edu = 0;
    expect(natJob(s, k)).toContain('帮工');
    k.edu = 7;
    expect(deserializeSave(serializeSave(s))!.natural).toEqual(s.natural);
    enrolNatural(s, 'n1');
    expect(s.members.find((m) => m.name === '周小石')).toMatchObject({ edu: 7, parents: [s.headId], natural: 'x_gone', talents: k.talents });
  });
  it('生母过世就曝光，孩子全写进家谱：小的接回家，大的在外头过；不会悄悄不见', () => {
    for (let i = 0, hit = 0; hit < 3; i++) {
      expect(i).toBeLessThan(200);
      const [s] = withKid(i, 7, { mum: 'x9' });
      s.rep = 60;
      s.affairs = [{ id: 'x9', of: s.headId, name: '唐蘋', sex: 'f', birth: s.year - 82, since: s.year - 30, house: 1, servants: 0, bond: 60 }];
      s.natural!.push({ id: 'n2', mum: 'x9', dad: s.headId, sex: 'f', birth: s.year - 25, edu: 4, name: '周阿宁' });
      settleYear(s);
      if (s.affairs!.length) continue;
      const text = s.ledger.map((l) => l.text).join('');
      if (!text.includes('唐蘋过世了')) continue;
      hit++;
      expect(s.natural).toEqual([]);
      for (const [name, away] of [['周小石', false], ['周阿宁', true]] as const) {
        const m = s.members.find((x) => x.name === name);
        if (m) expect([m.parents, m.natural, m.away]).toEqual([[s.members[0].id], 'x9', away]);
        else expect(s.natGone!.map((g) => g.name)).toContain(name);
      }
      expect(checkInvariants(s)).toEqual([]);
    }
  });
  it('生母是家里人也一样：人不在了，孩子当年就认回来', () => {
    const [s] = withKid(7, 6, { mum: 'p999' });
    settleYear(s);
    expect(s.natural).toEqual([]);
    expect(s.members.some((m) => m.name === '周小石') || s.natGone?.length).toBeTruthy();
  });
  it('旧存档里没名字的孩子，一打开就有名字和本事，不搅动命数', () => {
    const [s] = withKid(5, 9, { name: undefined });
    const back = deserializeSave(serializeSave(s))!;
    expect(back.natural![0].name).toMatch(/^周/);
    expect(back.natural![0].talents!.read).toBeGreaterThan(0);
    expect(back.rng).toBe(s.rng);
  });
  it('也可能英年早逝，记在没留住的名单里', () => {
    let young = 0;
    for (let i = 0; i < 400 && !young; i++) {
      const [s] = withKid(i, 24);
      const text = settleNaturals(s).join('');
      if (text.includes('英年早逝')) { young++; expect(s.natGone![0].death - s.natGone![0].birth).toBe(24); }
    }
    expect(young).toBe(1);
  });
});
