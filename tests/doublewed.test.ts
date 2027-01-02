import { describe, expect, it } from 'vitest';
import { checkInvariants } from '../scripts/invariants';
import { act, canAct, marry } from '../src/engine/game';
import { relationLabel } from '../src/engine/relations';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { byId, head, makeMember, spouseOf } from '../src/engine/state';
import type { GameState } from '../src/engine/types';
import { newGame } from './helper';

const wed = (seed: number): GameState => {
  const s = newGame(seed, 'm', '周');
  head(s).birth = s.year - 26;
  act(s, 'match');
  marry(s, { ...s.suitors[0], hasKid: false });
  return s;
};
describe('成了亲就不能再从“打听”里娶一位', () => {
  it('成亲后名单清空，打听不能点，再娶会被拦下', () => {
    const s = newGame(5, 'm', '周');
    head(s).birth = s.year - 26;
    act(s, 'match');
    const [a, b] = s.suitors;
    marry(s, a);
    const wife = spouseOf(s, head(s))!;
    expect(s.suitors).toEqual([]);
    expect(canAct(s, 'ask')).toBe('你已经成家了');
    const n = s.members.length, cash = s.assets.cash;
    expect(marry(s, b)).toBe('你已经成家了');
    expect([s.members.length, s.assets.cash, spouseOf(s, head(s))!.id]).toEqual([n, cash, wife.id]);
  });
  for (const [year, mark] of [[1845, '妾'], [1985, '离开']] as const) it(`已经弄乱的旧存档：原配还回名分，后来的${mark}`, () => {
    const s = wed(6);
    s.year = year;
    for (const m of s.members) m.birth = year - 30;
    const h = head(s), first = spouseOf(s, h)!;
    const second = makeMember(s, { sex: 'f', name: '陈秋月', birth: year - 22, spouseId: h.id, inLaw: true });
    s.members.push(second); h.spouseId = second.id;
    expect(relationLabel(s, first)).toBe('前妻');
    const g = deserializeSave(serializeSave(s))!;
    expect(spouseOf(g, head(g))!.id).toBe(first.id);
    expect(relationLabel(g, byId(g, first.id)!)).toBe('妻子');
    const q = byId(g, second.id)!;
    expect(mark === '妾' ? q.concubine : q.away).toBe(true);
    expect(checkInvariants(g)).toEqual([]);
    expect(g.ledger.at(-1)!.text).toContain(first.name);
    // 再读一次不会重复改
    expect(deserializeSave(serializeSave(g))!.ledger.length).toBe(g.ledger.length);
  });
  it('正常的妻妾、和离过的存档不受影响', () => {
    const s = wed(7);
    const h = head(s), w = spouseOf(s, h)!;
    s.members.push(makeMember(s, { sex: 'f', name: '陈秋月', birth: s.year - 22, spouseId: h.id, inLaw: true, concubine: true }));
    s.members.push(Object.assign(makeMember(s, { sex: 'f', name: '何春兰', birth: s.year - 24, spouseId: h.id, inLaw: true }), { rewed: s.year - 1, away: true }));
    const g = deserializeSave(serializeSave(s))!;
    expect(g.members).toEqual(s.members);
    expect(head(g).spouseId).toBe(w.id);
  });
});
