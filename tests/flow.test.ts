import { describe, expect, it } from 'vitest';
import { endPlan, curCard, choose } from '../src/engine/game';
import { newGame } from './helper';
import { buildSummary, fastForwardBig, FF_MAX_YEARS, openingOf, stepYear, AUTO_MS } from '../src/engine/flow';

describe('时间与流程', () => {
  it('一次推进只 +1 年（或停在必须决定的卡上，年份不动）', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = newGame(seed, seed % 2 ? 'm' : 'f');
      for (let i = 0; i < 40 && s.phase === 'plan'; i++) {
        const y = s.year;
        const stop = stepYear(s);
        if (stop) {
          expect(s.year).toBe(y);
          expect(s.phase).toBe('cards');
          choose(s, 0);
          while ((s.phase as string) === "cards") choose(s, 0);
        }
        expect(s.year - y).toBeLessThanOrEqual(1);
      }
    }
  });

  it('快进最多 5 年，遇到大事会停', () => {
    let stopped = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = newGame(seed, 'm');
      for (let i = 0; i < 60 && s.phase === 'plan'; i++) {
        const y = s.year;
        const d = fastForwardBig(s);
        expect(s.year - y).toBeLessThanOrEqual(FF_MAX_YEARS);
        expect(d.rows.length).toBeLessThanOrEqual(FF_MAX_YEARS + 1);
        if (d.rows.some((r) => r.stop)) stopped++;
        if ((s.phase as string) === "cards") {
          // 停在了大事卡上：卡必须是不能自动替玩家选的那几类
          const c = curCard(s)!;
          expect(c.big || c.kind === 'epoch' || c.kind === 'echo' || c.kind === 'adopt' || c.options.some((o) => o.fx.adopt)).toBe(true);
          while ((s.phase as string) === "cards") choose(s, 0);
        }
      }
    }
    expect(stopped).toBeGreaterThan(0);
  });

  it('快进遇到出生/死亡/成亲的年份就在该年停下', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = newGame(seed, 'm');
      const d = fastForwardBig(s);
      const stopRows = d.rows.filter((r) => r.stop);
      if (stopRows.length && d.rows.length < FF_MAX_YEARS) expect(d.rows[d.rows.length - 1].stop).not.toBeNull();
    }
  });

  it('年终小结：年份、家里人、收支都有', () => {
    const s = newGame(7, 'm');
    const prev = structuredClone(s);
    endPlan(s);
    while ((s.phase as string) === "cards") choose(s, 0);
    const sm = buildSummary(prev, s);
    expect(sm.year).toBe(prev.year);
    expect(s.year).toBe(prev.year + 1);
    expect(sm.people.length).toBeGreaterThan(0);
    expect(sm.opening.length).toBeGreaterThan(5);
    expect(sm.cost).toBeGreaterThan(0);
  });

  it('开年一句话每一年都能生成；自动过年的停留够长', () => {
    for (let y = 1840; y <= 2026; y++) expect(openingOf(y).length).toBeGreaterThan(4);
    expect(AUTO_MS[1].plan + AUTO_MS[1].card + AUTO_MS[1].summary).toBeGreaterThanOrEqual(15000);
    expect(AUTO_MS[2].plan + AUTO_MS[2].card + AUTO_MS[2].summary).toBeGreaterThanOrEqual(7000);
  });
});

import { askSuitor, autoPickable, trimPics } from '../src/engine/flow';
import { act } from '../src/engine/game';
import { pickOption } from '../src/engine/bot';

describe('界面流程辅助', () => {
  it('打听可以指定一位，且只揭开这一位、扣 1 点行动', () => {
    const s = newGame(3, 'm');
    act(s, 'match');
    const ap = s.ap;
    const t = s.suitors[2];
    askSuitor(s, t.id);
    expect(s.suitors.map((x) => x.revealed)).toEqual([false, false, true]);
    expect(s.ap).toBe(ap - 1);
    expect(askSuitor(s, t.id)).toMatch(/已经打听/);
    expect(s.ap).toBe(ap - 1);
  });

  it('自动选卡：从不替人领养，也不碰大事/回响/领养卡（不婚当家人）', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = newGame(seed, seed % 2 ? 'm' : 'f');
      for (let i = 0; i < 80 && s.phase !== 'over'; i++) {
        if (s.phase === 'succession') break;
        if (s.phase === 'plan') endPlan(s);
        while ((s.phase as string) === 'cards') {
          const c = curCard(s)!;
          if (!autoPickable(s)) { const j = c.options.findIndex((o) => !o.fx.adopt); choose(s, j < 0 ? 0 : j); continue; }
          const i = pickOption(s, c.options, true);
          expect(c.options[i].fx.adopt).toBeFalsy();
          choose(s, i);
        }
      }
      expect(s.members.filter((m) => m.origin !== 'birth' && m.alive && !m.inLaw).length).toBe(0);
    }
  });

  it('插画节制：同一年只留一张，普通出生不弹，头一个孩子才弹', () => {
    const s = newGame(5, 'm');
    s.pics = [
      { kind: 'funeral', caption: 'a', year: 1850 },
      { kind: 'handover', caption: 'b', year: 1850 },
      { kind: 'wedding', caption: 'c', year: 1851 },
    ];
    expect(trimPics(s).map((p) => p.kind)).toEqual(['handover', 'wedding']);
    s.pics = [{ kind: 'birth', caption: 'x', year: 1852 }];
    const h = s.members.find((m) => m.id === s.headId)!;
    expect(trimPics(s)).toHaveLength(1);
    for (let i = 0; i < 2; i++) s.members.push({ ...h, id: `kk${i}`, parents: [h.id], spouseId: null });
    expect(trimPics(s)).toHaveLength(0);
  });
});

import { MONTH_AP, borrowNeighbor, branchMembers, buyLand, currentMonth, ensureNeighbors, landPrice, nextMonth, repayDebt, tradeNeighbor, visitBranch, visitNeighbor } from '../src/engine/game';

describe('月度行动与邻里旁支', () => {
  it('一年按月份推进，初始 12 点行动点', () => {
    const s = newGame(11, 'm');
    expect(s.ap).toBe(MONTH_AP);
    expect(MONTH_AP).toBe(12);
    expect(currentMonth(s)).toBe(1);
    act(s, 'work');
    expect(s.ap).toBe(11);
    expect(currentMonth(s)).toBe(2);
    nextMonth(s);
    expect(s.ap).toBe(10);
    expect(currentMonth(s)).toBe(3);
    expect(s.monthLog?.length).toBe(2);
    expect(s.monthLog?.[0].month).toBe(1);
    expect(s.monthLog?.[1].month).toBe(2);
  });

  it('左邻右舍可串门、搭伙、周转，家族旁支可走动', () => {
    const s = newGame(12, 'f');
    const nbs = ensureNeighbors(s);
    expect(nbs.length).toBe(4);
    const nb = nbs[0];
    const r0 = nb.relation;
    visitNeighbor(s, nb.id);
    expect(nb.relation).toBeGreaterThan(r0);
    nb.relation = 70;
    const c0 = s.assets.cash;
    tradeNeighbor(s, nb.id);
    expect(s.assets.cash).toBeGreaterThan(c0);
    const c1 = s.assets.cash;
    borrowNeighbor(s, nb.id);
    expect(s.assets.cash).toBeGreaterThan(c1);
    expect(nb.helped).toBe(true);

    // 模拟一位旁支亲眷在外
    const sib = s.members.find((m) => m.id !== s.headId)!;
    sib.away = true;
    expect(branchMembers(s).map((m) => m.id)).toContain(sib.id);
    const ap = s.ap;
    visitBranch(s, sib.id);
    expect(s.ap).toBe(ap - 1);
  });

  it('家产支持置办地产与主动还债', () => {
    const s = newGame(13, 'm');
    const price = landPrice(s);
    s.assets.cash = price + 2;
    const land0 = s.assets.land;
    buyLand(s);
    expect(s.assets.land).toBe(land0 + 1);
    s.assets.debt = 5;
    s.assets.cash = 10;
    repayDebt(s);
    expect(s.assets.debt).toBe(0);
    expect(s.assets.cash).toBe(5);
  });
});

import { addWish, callFavor, repayFavor } from '../src/engine/game';
import { festivalOfMonth } from '../src/engine/life';

describe('节令加成、人情兑现与立心愿', () => {
  it('节令行动触发应季加成，人情可兑现/偿还，可主动立心愿', () => {
    const s = newGame(21, 'm');
    expect(festivalOfMonth(1)?.name).toBe('新春拜年');
    const rep0 = s.rep;
    const msg = act(s, 'social');
    expect(msg).toContain('应季');
    expect(s.rep).toBeGreaterThan(rep0);

    s.favors.push({ who: '王大伯', kind: '人欠我们', value: 1, year: s.year });
    const c0 = s.assets.cash;
    callFavor(s, 0);
    expect(s.assets.cash).toBeGreaterThan(c0);
    expect(s.favors.length).toBe(0);

    s.favors.push({ who: '李婶子', kind: '欠人情', value: 1, year: s.year });
    s.assets.cash = 10;
    const r1 = s.rep;
    repayFavor(s, 0);
    expect(s.rep).toBeGreaterThan(r1);
    expect(s.favors.length).toBe(0);

    addWish(s, '全家平安顺遂');
    expect(s.wishes.some((w) => w.text === '全家平安顺遂')).toBe(true);
  });
});

import {
  buyHeirloom,
  buyHouse,
  buyShop,
  buyableHeirlooms,
  cheatAddAp,
  cheatAddCash,
  houseCatalog,
  pawnHeirloom,
  redeemHeirloom,
  rentIncome,
  sellShop,
  settleYear,
  shopPrice,
} from '../src/engine/game';

describe('商街、当铺、置业固定资产与畅玩工具', () => {
  it('购置住宅后跨年结算不会被覆盖回祖宅三间', () => {
    const s = newGame(31, 'm');
    const houses = houseCatalog(s);
    s.assets.cash = houses[0].price + 100;
    buyHouse(s, houses[0].name);
    expect(s.assets.house).toBe(houses[0].name);
    expect(s.assets.houseOwned).toBe(true);
    settleYear(s);
    expect(s.assets.house).toBe(houses[0].name);
  });

  it('商铺门面可买卖并计入租金，传家宝可购买/活当/赎回', () => {
    const s = newGame(32, 'f');
    const r0 = rentIncome(s);
    s.assets.cash = shopPrice(s) + 500;
    buyShop(s);
    expect(s.assets.shops).toBe(1);
    expect(rentIncome(s)).toBeGreaterThan(r0);
    sellShop(s);
    expect(s.assets.shops).toBe(0);

    const stock = buyableHeirlooms(s);
    expect(stock.length).toBeGreaterThan(0);
    s.assets.cash = 1000;
    const hCount = s.heirlooms.length;
    buyHeirloom(s, stock[0].id);
    expect(s.heirlooms.length).toBe(hCount + 1);

    const target = s.heirlooms[s.heirlooms.length - 1];
    pawnHeirloom(s, target.id);
    expect(s.heirlooms.some((x) => x.id === target.id)).toBe(false);
    expect(s.pawned?.some((x) => x.id === target.id)).toBe(true);

    redeemHeirloom(s, target.id);
    expect(s.heirlooms.some((x) => x.id === target.id)).toBe(true);
    expect(s.pawned?.some((x) => x.id === target.id)).toBe(false);
  });

  it('设置畅玩工具可加钱与加行动点', () => {
    const s = newGame(33, 'm');
    const c0 = s.assets.cash;
    const ap0 = s.ap;
    cheatAddCash(s, 100);
    cheatAddAp(s, 3);
    expect(s.assets.cash).toBeGreaterThan(c0);
    expect(s.ap).toBe(ap0 + 3);
  });
});

import { depositBank, shopUpgradePrice, upgradeShop, withdrawBank } from '../src/engine/game';
import { familyAchievementsOf } from '../src/engine/feats';
import { familyStandingOf } from '../src/engine/life';

describe('钱庄存款、商铺扩建与门楣成就', () => {
  it('钱庄可存取并在跨年结算时产生利息', () => {
    const s = newGame(41, 'm');
    s.assets.cash = 200;
    depositBank(s, 100);
    expect(s.assets.bank).toBe(100);
    expect(s.assets.cash).toBe(100);
    settleYear(s);
    expect((s.assets.bank ?? 0)).toBeGreaterThan(100);
    const beforeW = s.assets.cash;
    withdrawBank(s, 50);
    expect(s.assets.cash).toBe(beforeW + 50);
  });

  it('商铺扩建提升铺租，门楣与成就实时反映进度', () => {
    const s = newGame(42, 'f');
    s.assets.cash = shopPrice(s) + 1000;
    buyShop(s);
    const r1 = rentIncome(s);
    s.assets.cash += shopUpgradePrice(s);
    upgradeShop(s);
    expect(s.assets.shopLevel).toBe(2);
    expect(rentIncome(s)).toBeGreaterThan(r1);
    const achs = familyAchievementsOf(s);
    expect(achs.find((a) => a.id === 'shop')?.done).toBe(true);
    expect(achs.find((a) => a.id === 'shop_lv')?.done).toBe(true);
    expect(familyStandingOf(s).title.length).toBeGreaterThan(0);
  });
});
