import { describe, expect, it } from 'vitest';
import { backAim, enrolNatural, staffChange, incomeOf, settleYear, turnAim } from '../src/engine/game';
import { AIM_KEYS, aimOpen, growKid, tutorGain } from '../src/engine/growth';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { factor, makeMember } from '../src/engine/state';
import type { GameState, Member, Natural } from '../src/engine/types';
import { JOBS } from '../src/engine/world';
import { newGame } from './helper';

const withKid = (seed: number, age: number, more: Partial<Member> = {}): [GameState, Member] => {
  const s = newGame(seed, 'm', '周');
  s.assets.cash = 500 * factor(s);
  s.members[0].birth = s.year - 45;
  const k = makeMember(s, { sex: 'm', name: '周小满', birth: s.year - age, parents: [s.headId], ...more });
  s.members.push(k);
  return [s, k];
};
const natural = (s: GameState, age: number): Natural => {
  s.natural = [{ id: 'n9', mum: 'x1', dad: s.headId, sex: 'f', birth: s.year - age, edu: 0, name: '周小石', talents: { read: 5, calc: 5, craft: 5, social: 5, body: 5 }, health: 80 }];
  return s.natural[0];
};

describe('子弟成长', () => {
  it('周岁抓周、十二岁立志，按天赋偏着来，不动这一局的随机数', () => {
    const got: Record<string, number> = {};
    for (let i = 0; i < 300; i++) {
      const [s, k] = withKid(i, 1, { talents: { read: 9, calc: 3, craft: 3, social: 3, body: 3 } });
      const rng = s.rng;
      expect(growKid(s, k)).toContain('周小满抓周');
      k.birth = s.year - 12;
      expect(growKid(s, k)).toContain('往后想');
      expect(s.rng).toBe(rng);
      got[k.aim!] = (got[k.aim!] ?? 0) + 1;
      expect(growKid(s, k)).toBeNull();
    }
    expect(got.read / 300).toBeGreaterThan(0.5);
    expect(Object.keys(got).length).toBe(5);
  });
  it('成全志向：本事 +2、学问 +1，花一个月，只能定一回；存档留得住', () => {
    const [s, k] = withKid(3, 13, { aim: 'craft', talents: { read: 5, calc: 5, craft: 5, social: 5, body: 5 } });
    const ap = s.ap;
    expect(backAim(s, k.id)).toContain('学一门好手艺');
    expect([k.talents.craft, k.edu, k.aimed, s.ap]).toEqual([7, 1, true, ap - 1]);
    expect(backAim(s, k.id)).toContain('已经定了');
    expect(s.ap).toBe(ap - 1);
    expect(deserializeSave(serializeSave(s))!.members.find((m) => m.id === k.id)).toMatchObject({ aim: 'craft', aimed: true });
  });
  it('劝改志向有成有不成；不成还可以再劝', () => {
    let ok = 0;
    for (let i = 0; i < 200; i++) {
      const [s, k] = withKid(i, 13, { aim: 'craft' });
      turnAim(s, k.id, 'read');
      if (k.aim === 'read') { ok++; expect(k.aimed).toBe(true); } else expect(aimOpen(s, k)).toBe(true);
    }
    expect(ok).toBeGreaterThan(60);
    expect(ok).toBeLessThan(180);
  });
  it('成全过的孩子长大多半入这一行，进项多一成', () => {
    let hit = 0, n = 0;
    for (let i = 0; i < 120; i++) {
      const [s, k] = withKid(i, 15, { aim: 'craft', aimed: true, health: 100 });
      settleYear(s);
      if (!k.alive || !k.job) { k.birth = s.year - 16; if (k.alive) settleYear(s); }
      const j = JOBS.find((x) => x.id === k.job);
      if (!j || !k.alive) continue;
      n++;
      if (j.talent !== 'craft') continue;
      hit++;
      const pay = incomeOf(s, k, false);
      k.aim = 'read';
      expect(pay / incomeOf(s, k, false)).toBeCloseTo(1.1);
    }
    expect(n).toBeGreaterThan(60);
    expect(hit / n).toBeGreaterThan(0.6);
  });
  it('没上家谱的孩子一样立志、成全；接回家时志向跟着走', () => {
    const [s] = withKid(5, 3);
    const n = natural(s, 12);
    growKid(s, n);
    expect(AIM_KEYS).toContain(n.aim);
    const aim = n.aim!;
    expect(backAim(s, 'n9')).toContain('周小石');
    expect(n.talents![aim]).toBe(7);
    enrolNatural(s, 'n9');
    expect(s.members.find((m) => m.name === '周小石')).toMatchObject({ aim, aimed: true });
  });
  it('请了先生，六到十七岁的孩子学得快；1950–1979 年请不到', () => {
    const [s, k] = withKid(7, 8);
    expect(staffChange(s, 'tutor', 1)).toBeTruthy();
    for (let i = 0; i < 100; i++) tutorGain(s, k, () => i / 100);
    expect(k.edu).toBe(30);
    k.birth = s.year - 4;
    tutorGain(s, k, () => 0);
    expect(k.edu).toBe(30);
    k.birth = s.year - 8;
    s.year = 1960;
    k.birth = 1952;
    tutorGain(s, k, () => 0);
    expect(k.edu).toBe(30);
  });
});
