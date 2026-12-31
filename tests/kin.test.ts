import { describe, expect, it } from 'vitest';
import { callDoctor, kinMatch, kinWedWhy, marryKin, settleYear, type KinMode } from '../src/engine/game';
import { newGame } from './helper';
import { ageOf, byId, head, makeMember, spouseOf } from '../src/engine/state';
import { relationLabel } from '../src/engine/relations';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { checkInvariants } from '../scripts/invariants';
import type { GameState, Member } from '../src/engine/types';

/** 四十五岁的当家人，有配偶和一个成年孩子 */
function family(seed: number, sex: 'm' | 'f', age = 18): { s: GameState; kid: Member } {
  const s = newGame(seed, 'm', '周');
  const h = head(s);
  h.birth = s.year - 45;
  const w = makeMember(s, { sex: 'f', name: '宋玉兰', birth: s.year - 44, spouseId: h.id, inLaw: true });
  h.spouseId = w.id;
  const kid = makeMember(s, { sex, name: `周小${sex === 'f' ? '荷' : '川'}`, birth: s.year - age, parents: [h.id, w.id] });
  s.members.push(w, kid);
  s.members = s.members.filter((m) => m.id !== 'p2');
  s.assets.cash = 500;
  return { s, kid };
}
/** 一直说到成为止（对方可能不答应） */
function wed(s: GameState, id: string, mode: KinMode): void {
  for (let i = 0; i < 40 && !byId(s, id)!.spouseId; i++) {
    s.ap = 12;
    if (!s.kinMatch?.suitors.length) kinMatch(s, id);
    marryKin(s, s.kinMatch!.suitors[0].id, mode);
  }
}

describe('家人婚嫁与第三代', () => {
  it('满 18 才能说亲，花一个月；当家人不走这条路', () => {
    const a = family(1, 'm', 17);
    expect(kinWedWhy(a.s, a.kid)).toContain('18');
    const { s, kid } = family(1, 'm', 18);
    kinMatch(s, kid.id);
    expect(s.kinMatch?.suitors.length).toBe(3);
    for (const x of s.kinMatch!.suitors) expect(x.age).toBeGreaterThanOrEqual(18);
    expect(s.ap).toBe(11);
    expect(kinWedWhy(s, head(s))).not.toBeNull();
    expect(deserializeSave(serializeSave(s))!.kinMatch?.id).toBe(kid.id);
  });
  it('娶进门留在家；嫁出去成旁支，配偶也写进家谱', () => {
    const { s, kid } = family(2, 'm');
    wed(s, kid.id, 'in');
    expect(kid.away).toBe(false);
    expect(relationLabel(s, spouseOf(s, kid)!)).toBe('儿媳');
    const b = family(3, 'f');
    wed(b.s, b.kid.id, 'out');
    expect(b.kid.away).toBe(true);
    expect(spouseOf(b.s, b.kid)!.away).toBe(true);
    expect(checkInvariants(s)).toEqual([]);
    expect(checkInvariants(b.s)).toEqual([]);
  });
  it('亲事不保证成', () => {
    let no = 0, yes = 0;
    for (let i = 0; i < 60; i++) {
      const { s, kid } = family(100 + i, 'm');
      kinMatch(s, kid.id);
      marryKin(s, s.kinMatch!.suitors[0].id, 'in');
      if (kid.spouseId) yes++; else no++;
    }
    expect(yes).toBeGreaterThan(10);
    expect(no).toBeGreaterThan(3);
  });
  it('第三代：多数能抱上孙辈，但不保证；外孙随父姓', () => {
    const run = (mode: KinMode, sex: 'm' | 'f') => {
      let has = 0;
      for (let i = 0; i < 40; i++) {
        const { s, kid } = family(300 + i, sex);
        wed(s, kid.id, mode);
        const headId = s.headId;
        for (let y = 0; y < 10 && s.phase === 'plan'; y++) settleYear(s);
        const g = s.members.filter((m) => m.parents.includes(kid.id));
        if (g.length) has++;
        if (s.headId === headId && kid.alive && mode === 'in' && spouseOf(s, kid)) expect(kid.away).toBe(false);
        for (const k of g) expect(k.name[0]).toBe(mode === 'out' ? byId(s, kid.spouseId)!.name[0] : '周');
        expect(checkInvariants(s)).toEqual([]);
      }
      return has;
    };
    const home = run('in', 'm');
    expect(home).toBeGreaterThan(20);
    expect(home).toBeLessThan(40);
    expect(run('out', 'f')).toBeGreaterThan(10);
  });
  it('勾选“等我张罗”后，家人不会自行成亲', () => {
    for (let i = 0; i < 20; i++) {
      const { s, kid } = family(500 + i, 'f', 20);
      s.holdKin = true;
      for (let y = 0; y < 6 && s.phase === 'plan'; y++) settleYear(s);
      if (ageOf(s, kid) > 20) expect(kid.spouseId).toBeNull();
    }
  });
  it('会生病；请大夫花钱花时间，有治好的也有没治好的', () => {
    let cured = 0, not = 0, fell = 0;
    for (let i = 0; i < 60; i++) {
      const { s, kid } = family(700 + i, 'm');
      kid.ill = { name: '风寒', since: s.year };
      const c = s.assets.cash;
      callDoctor(s, kid.id);
      expect(s.assets.cash).toBeLessThan(c);
      expect(s.ap).toBe(11);
      if (kid.ill) not++; else cured++;
      for (let y = 0; y < 5 && s.phase === 'plan'; y++) { settleYear(s); if (s.members.some((m) => m.ill && m.id !== kid.id)) fell++; }
    }
    expect(cured).toBeGreaterThan(8);
    expect(not).toBeGreaterThan(8);
    expect(fell).toBeGreaterThan(5);
  });
});
