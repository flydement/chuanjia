import { LAND_CAP, SHOP_CAP } from '../src/engine/staff';
import { describe, expect, it } from 'vitest';
import { buyLand, buyShop, choose, endingIdOf, kinJobs, recallKin, rentIncome, setKinJob, settleYear, splitKin, teachKin } from '../src/engine/game';
import { newGame } from './helper';
import { cardById } from '../src/engine/events';
import { factor, head, makeMember } from '../src/engine/state';
import { ENDING_DEFS } from '../src/engine/world';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { checkInvariants } from '../scripts/invariants';
import type { GameState, Member } from '../src/engine/types';

function family(seed = 1): { s: GameState; son: Member; wife: Member; baby: Member } {
  const s = newGame(seed, 'm', '周');
  const h = head(s);
  h.birth = s.year - 50;
  const w = makeMember(s, { sex: 'f', name: '宋玉兰', birth: s.year - 48, spouseId: h.id, inLaw: true });
  h.spouseId = w.id;
  const son = makeMember(s, { sex: 'm', name: '周小川', birth: s.year - 25, parents: [h.id, w.id], wed: s.year });
  const wife = makeMember(s, { sex: 'f', name: '何小满', birth: s.year - 23, spouseId: son.id, inLaw: true, wed: s.year });
  son.spouseId = wife.id;
  const baby = makeMember(s, { sex: 'f', name: '周小荷', birth: s.year - 4, parents: [son.id, wife.id] });
  s.members = [h, w, son, wife, baby];
  s.assets.cash = 100;
  return { s, son, wife, baby };
}

describe('安排儿孙', () => {
  it('指定教哪个孩子哪一样', () => {
    const { s, baby, son } = family();
    baby.talents.read = 4;
    teachKin(s, baby.id, 'read');
    expect(baby.talents.read).toBe(5);
    expect(s.acted).toEqual(['teach']);
    expect(s.ap).toBe(11);
    expect(teachKin(s, son.id, 'read')).toContain('没成年');
  });
  it('劝人换行当，未必肯听；成了就从头学起', () => {
    let yes = 0, no = 0;
    for (let i = 1; i <= 40; i++) {
      const { s, son } = family(i);
      son.jobYears = 9;
      const j = kinJobs(s, son)[0];
      setKinJob(s, son.id, j.id);
      if (son.job === j.id) { yes++; expect(son.jobYears).toBe(0); } else no++;
      expect(s.ap).toBe(11);
    }
    expect(yes).toBeGreaterThan(10);
    expect(no).toBeGreaterThan(0);
  });
  it('一家子一起分出去，也能一起劝回来；嫁出去的不行', () => {
    const { s, son, wife, baby } = family();
    splitKin(s, son.id);
    expect([son, wife, baby].every((m) => m.away)).toBe(true);
    expect(s.assets.cash).toBeCloseTo(100 - 5 * factor(s));
    for (let i = 0; i < 40 && son.away; i++) { s.ap = 12; recallKin(s, son.id); }
    expect([son, wife, baby].every((m) => !m.away)).toBe(true);
    expect(checkInvariants(s)).toEqual([]);
    son.away = wife.away = baby.away = true;
    son.out = true;
    expect(recallKin(s, son.id)).toContain('别家');
  });
});

describe('经济与结局', () => {
  it('重债会变卖产业、破产清算，不会利滚利到天文数字', () => {
    const { s } = family();
    s.assets = { ...s.assets, cash: 0, debt: 5000 * factor(s), land: 6, shops: 2, houseOwned: true };
    settleYear(s);
    expect(s.assets.debt).toBeLessThanOrEqual(80 * factor(s));
    expect(s.assets.shops).toBe(0);
    expect(s.assets.houseOwned).toBe(false);
  });
  // 共 16 局，分四组跑，机器慢时单条不超时
  it.each([0, 4, 8, 12])('一局局跑下去，债不会利滚利到天文数字（第 %i 局起的 4 局）', (from) => {
    for (let i = from; i < from + 4; i++) {
      const g = newGame(3000 + i, i % 2 ? 'f' : 'm');
      for (let n = 0; n < 400 && g.phase !== 'over'; n++) {
        playYear(g, STRATEGIES[i % STRATEGIES.length]);
        expect(g.assets.debt / factor(g)).toBeLessThan(150);
      }
    }
  });
  it('只差一点过线时，只卖够数的产业', () => {
    const { s } = family();
    s.assets = { ...s.assets, cash: 0, debt: 70 * factor(s), land: 6, shops: 3 };
    settleYear(s);
    expect(s.assets.shops).toBeGreaterThan(0);
  });
  it('铺租递减，田和铺子有上限', () => {
    const { s } = family();
    s.assets.land = 0;
    const rent = (n: number): number => { s.assets.shops = n; return rentIncome(s); };
    expect(rent(4)).toBeCloseTo(4 * rent(1));
    expect(rent(8)).toBeLessThan(2 * rent(4));
    expect(rent(8)).toBeGreaterThan(rent(7));
    s.assets.cash = 1e9;
    s.assets.shops = SHOP_CAP;
    s.assets.land = LAND_CAP;
    buyShop(s); buyLand(s);
    expect([s.assets.shops, s.assets.land]).toEqual([SHOP_CAP, LAND_CAP]);
  });
  it('守住祖宅能走到“老宅春秋”，卖了就不行', () => {
    for (const [idx, want] of [[0, 'laozhai'], [1, 'pingfan']] as const) {
      const { s } = family();
      s.flags.push({ id: 'house_kept', year: s.year });
      expect(endingIdOf(s)).toBe('laozhai');
      expect(cardById('e_house')).toBeTruthy();
      s.phase = 'cards'; s.cur = 'e_house'; s.queue = ['e_none'];
      choose(s, idx);
      s.assets.cash = 10;
      expect(endingIdOf(s)).toBe(want);
    }
    expect(new Set(ENDING_DEFS.map((e) => e.id)).size).toBe(12);
  });
});
