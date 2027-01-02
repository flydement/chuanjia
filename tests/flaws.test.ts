import { describe, expect, it } from 'vitest';
import { checkInvariants } from '../scripts/invariants';
import { playYear, STRATEGIES } from '../src/engine/bot';
import { FLAW_CARDS } from '../src/engine/cards_flaw';
import { bondBirth, FLAW_NOTE, FLAWS, firstBond, mendChance, SICKLY } from '../src/engine/flaws';
import { choose, companyWhy, curCard, keepCompany, livingCost, marry, mendFlaw, mendWhy } from '../src/engine/game';
import { bereft, kinTitle } from '../src/engine/relations';
import { ageOf, byId, head, makeMember, spouseOf } from '../src/engine/state';
import type { GameState, Member, Suitor } from '../src/engine/types';
import { newGame } from './helper';

const su = (o: Partial<Suitor> = {}): Suitor => ({ id: 'x', name: '林小满', sex: 'f', age: 20, family: 5, virtue: 6, skill: 5, looks: 6, dowry: 0, widowed: false, hasKid: false, flaw: null, revealed: false, talents: { read: 5, calc: 5, craft: 5, social: 5, body: 5 }, ...o }) as Suitor;
const wed = (o: Partial<Suitor> = {}, seed = 3): { s: GameState; w: Member } => {
  const s = newGame(seed, 'm', '周');
  s.assets.cash = 200;
  marry(s, su(o));
  return { s, w: spouseOf(s, head(s))! };
};

describe('毛病和夫妻情分', () => {
  it('每样毛病都有说明、都有事件；没打听的过门才晓得，打听过的不再说', () => {
    for (const f of FLAWS) {
      expect(FLAW_NOTE[f]).toBeTruthy();
      const { s } = wed({ flaw: f });
      expect(FLAW_CARDS.some((c) => c.when(s)), f).toBe(true);
    }
    expect(FLAW_CARDS.some((c) => c.when(wed().s))).toBe(false);
    const say = (revealed: boolean): boolean => wed({ flaw: '嗜赌', revealed }).s.ledger.some((l) => l.text.includes('过了门才晓得'));
    expect(say(false)).toBe(true);
    expect(say(true)).toBe(false);
  });
  it('品性、相貌定情分，情分和隐疾管生育，才干管家用', () => {
    expect(firstBond(su({ virtue: 9, looks: 9 }))).toBeGreaterThan(firstBond(su({ virtue: 3, looks: 3 })));
    const { s, w } = wed();
    const at = (bond: number, flaw?: string): number => bondBirth({ ...w, bond, flaw });
    expect(at(90)).toBeGreaterThan(at(20));
    expect(at(50, SICKLY)).toBeLessThan(at(50));
    expect(at(50)).toBeCloseTo(1);
    w.keep = 9; const good = livingCost(s);
    w.keep = 3; expect(good).toBeLessThan(livingCost(s));
  });
  it('规劝一年一回，品性好、情分深的更劝得动；陪一个月涨情分，也要花月份', () => {
    const { s, w } = wed({ flaw: '脾气差' });
    expect(mendChance(s, { ...w, virtue: 9, bond: 90 })).toBeGreaterThan(mendChance(s, { ...w, virtue: 3, bond: 20 }));
    const ap = s.ap;
    mendFlaw(s, w.id);
    expect(s.ap).toBe(ap - 1);
    w.flaw = '脾气差';
    expect(mendWhy(s, w)).toBe('今年已经试过了');
    const b = w.bond!;
    keepCompany(s, w.id);
    expect(w.bond).toBe(Math.min(100, b + 8));
    expect(companyWhy(s, head(s))).toBeTruthy();
  });
  it('旧相好找上门，放人走：孩子留下，可以再娶，家谱不乱', () => {
    const { s, w } = wed({ flaw: '有旧相好' });
    const h = head(s);
    s.year += 3;
    const kid = makeMember(s, { sex: 'm', name: '周小川', birth: s.year - 1, parents: [h.id, w.id] });
    s.members.push(kid);
    s.phase = 'cards'; s.cur = 'fl_caller'; s.queue = ['g_sick'];
    expect(curCard(s)!.title).toBe(`有人要见${w.name}`);
    choose(s, 2);
    expect(w.away).toBe(true);
    expect(kid.away).toBe(false);
    expect(h.spouseId).toBeNull();
    expect(bereft(s, w)).toBe('已和离');
    expect(kinTitle(s, w)).toBe('前妻');
    expect(checkInvariants(s)).toEqual([]);
    h.alive = false; h.death = s.year + 1;
    expect([bereft(s, w), kinTitle(s, w)]).toEqual(['已和离', '前妻']);
    h.alive = true; h.death = undefined;
    marry(s, su({ id: 'y', name: '陈秋月' }));
    s.phase = 'plan';
    const over = (): boolean => (s.phase as string) === 'over';
    for (let i = 0; i < 60 && !over(); i++) { playYear(s, STRATEGIES[0]); expect(checkInvariants(s)).toEqual([]); }
    expect(byId(s, w.id)?.spouseId ?? h.id).toBe(h.id);
  });
  it('一局局跑下去，情分不出界，家谱始终自洽', () => {
    for (let i = 0; i < 6; i++) {
      const s = newGame(60 + i, 'm', '周');
      for (let g = 0; g < 190 && s.phase !== 'over'; g++) { playYear(s, STRATEGIES[i]); if (g % 10 === 0) expect(checkInvariants(s)).toEqual([]); }
      for (const m of s.members) { if (m.bond !== undefined) { expect(m.bond).toBeGreaterThanOrEqual(0); expect(m.bond).toBeLessThanOrEqual(100); expect(ageOf(s, m)).toBeGreaterThanOrEqual(18); } }
    }
  });
});
