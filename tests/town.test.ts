import { describe, expect, it } from 'vitest';
import { checkInvariants } from '../scripts/invariants';
import { applyFx, fetchKid, graveTown, migrate, movers, moveWhy, rentIncome, sendTown, townWhy, visitTown } from '../src/engine/game';
import { affairsOf } from '../src/engine/affair';
import { playYear, STRATEGIES } from '../src/engine/bot';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { actor, ageOf, factor, head, placeOf } from '../src/engine/state';
import { fetchable, movePicks, repAt, townsOf, traitOf } from '../src/engine/town';
import type { GameState } from '../src/engine/types';
import { newGame as fresh } from '../src/engine/game';
import { newGame } from './helper';

/** 一个有旁支、当家人成年、没有债的家 */
function settled(seed = 3): GameState {
  for (let i = seed; ; i++) {
    const s = newGame(i, 'm', '周');
    for (let g = 0; g < 75 && s.phase !== 'over'; g++) playYear(s, STRATEGIES[i % 8]);
    if (s.phase !== 'plan' || ageOf(s, actor(s)) < 30 || s.members.filter((m) => m.alive && m.away && !m.rewed).length < 6) continue;
    s.assets = { ...s.assets, cash: 900 * factor(s), debt: 0, land: 10, shops: 2, bank: 100 * factor(s) };
    s.rep = 80; s.ap = 12; s.oldBooks = []; s.towns = [];
    return s;
  }
}

describe('主动迁居', () => {
  it('本家和外头的家跟着走，旁支留在当地；街坊、名声都换了，旧谱封存', () => {
    const s = settled();
    const h = head(s);
    s.affairs = [{ id: 'x9', of: actor(s).id, name: '唐蘋', sex: 'f', birth: s.year - 26, since: s.year, house: 2, servants: 1, known: s.year }];
    s.natural = [{ id: 'n9', mum: 'x9', dad: actor(s).id, sex: 'f', birth: s.year - 2, edu: 0 }];
    const from = placeOf(s);
    const go = movers(s).map((m) => m.id).sort();
    const stay = s.members.filter((m) => m.alive && m.away && !m.rewed && !go.includes(m.id)).map((m) => m.id);
    const nbs = s.neighbors!.map((n) => n.id);
    const to = movePicks(s)[0];
    const want = repAt(s, to);
    const gems = s.heirlooms.length;
    expect(migrate(s, to)).toContain('搬到了');
    expect([placeOf(s), s.rep, s.ap, s.gen]).toEqual([to, want, 9, 1]);
    expect(s.members.filter((m) => m.alive).map((m) => m.id).sort()).toEqual(expect.arrayContaining(go));
    expect(head(s).id).toBe(h.id);
    expect(affairsOf(s)).toMatchObject([{ id: 'x9', house: 0, known: undefined }]);
    expect(s.natural!.map((n) => n.id)).toEqual(['n9']);
    const t = townsOf(s)[0];
    expect([t.place, t.rep]).toEqual([from, 80]);
    expect(t.folk.length).toBeGreaterThan(3);
    for (const p of t.folk) { expect(stay).toContain(p.id); expect(s.members.some((m) => m.id === p.id)).toBe(false); }
    expect(s.neighbors!.some((n) => nbs.includes(n.id))).toBe(false);
    expect([s.assets.land, s.assets.shops, s.assets.bank, s.heirlooms.length]).toEqual([0, 0, 0, gems]);
    expect(s.assets.cash).toBeGreaterThan(950 * factor(s));
    expect(s.oldBooks![0].calm).toBe(true);
    expect(checkInvariants(s)).toEqual([]);
    expect(moveWhy(s)).toContain('刚搬来');
  });
  it('欠着债、户口严的年份、年幼都搬不了', () => {
    const s = settled();
    s.assets.debt = 1;
    expect(moveWhy(s)).toContain('债');
    s.assets.debt = 0;
    const y = s.year;
    s.year = 1965; head(s).birth += 1965 - y;
    expect(moveWhy(s)).toContain('户口');
  });
  it('各地水土不同：码头铺租多，米乡田租多', () => {
    const s = settled();
    s.place = '清溪县';
    const base = rentIncome(s);
    for (const p of ['临浦县', '桐川县']) { s.place = p; expect(traitOf(p)).toBeTruthy(); expect(rentIncome(s)).toBeGreaterThan(base); }
  });
});

describe('寻根', () => {
  it('回去寻根、寄信、修祖坟、过继孩子；换了当家人算新一回', () => {
    const s = settled();
    const from = placeOf(s);
    migrate(s, movePicks(s)[0]);
    s.assets.cash = 900 * factor(s);
    const t = townsOf(s)[0];
    const [rep, bond] = [s.rep, t.bond];
    expect(visitTown(s, from)).toContain('接上了');
    expect([s.rep, t.bond]).toEqual([rep + 3, bond + 18]);
    expect(visitTown(s, from)).not.toContain('接上了');
    expect(sendTown(s, from)).toContain('家信');
    expect(townWhy(s, from, 'send')).toContain('已经寄过');
    graveTown(s, from);
    expect(townWhy(s, from, 'grave')).toContain('刚修过');
    t.folk.push({ id: 'w_x', name: '周归根', sex: 'm', birth: s.year - 8, parents: [] });
    expect(fetchable(s, t, 50).map((p) => p.id)).toContain('w_x');
    expect(fetchKid(s, from, 'w_x')).toContain('周归根');
    expect(s.members.find((m) => m.name === '周归根')).toMatchObject({ origin: 'adopt_kin', away: false });
    expect(t.folk.some((p) => p.id === 'w_x')).toBe(false);
    expect(checkInvariants(s)).toEqual([]);
    const back = deserializeSave(serializeSave(s))!;
    expect(back.towns).toEqual(s.towns);
  });
  it('逃难时没跟上的族人也留在老家；有情分的老家会来收留', () => {
    const s = settled(20);
    const from = placeOf(s);
    applyFx(s, { flee: 0.1 });
    const t = townsOf(s)[0];
    expect([t.place, t.folk.length > 0]).toEqual([from, true]);
    t.bond = 90;
    applyFx(s, { flee: 0 });
    expect(placeOf(s)).toBe(from);
    expect(checkInvariants(s)).toEqual([]);
  });
  it.each([0, 1, 2, 3])('搬来搬去几百年，家谱自洽，老家有生有死、不会无限膨胀（第 %i 组）', (k) => {
    let moves = 0;
    let births = 0;
    for (let i = k * 4; i < k * 4 + 4; i++) {
      const s = fresh(700 + i, i % 2 ? 'f' : 'm', undefined, 1600);
      for (let g = 0; g < 420 && s.phase !== 'over'; g++) {
        if (s.phase === 'plan' && g % 12 === 0) {
          s.assets.debt = 0; s.assets.cash += 300 * factor(s);
          const opts = [...movePicks(s), ...townsOf(s).map((t) => t.place).filter((p) => p !== placeOf(s))];
          if (!moveWhy(s)) { migrate(s, opts[g % opts.length]); moves++; expect(checkInvariants(s)).toEqual([]); }
        } else if (s.phase === 'plan') for (const t of townsOf(s)) {
          visitTown(s, t.place);
          const p = fetchable(s, t, ageOf(s, actor(s)))[0];
          if (p && g % 9 === 0) fetchKid(s, t.place, p.id);
        }
        playYear(s, STRATEGIES[i % 8]);
        expect(checkInvariants(s)).toEqual([]);
        for (const t of townsOf(s)) {
          expect(t.folk.length).toBeLessThan(90);
          births += t.folk.filter((p) => p.birth === s.year - 1).length;
          for (const p of t.folk) expect(!p.mate || t.folk.some((x) => x.id === p.mate)).toBe(true);
        }
        expect(townsOf(s).length).toBeLessThanOrEqual(4);
      }
    }
    expect(moves).toBeGreaterThan(8);
    expect(births).toBeGreaterThan(10);
  });
});
