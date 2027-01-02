import { describe, expect, it } from 'vitest';
import { buildWork, deathChance, funWhy, haveFun, quitHabit, recallChance, rentIncome, settleYear } from '../src/engine/game';
import { FUN_IDS, HOOKED, funOpen, poxChance } from '../src/engine/fun';
import { WORK_IDS, WORK_MAX, workCost, workLv, workName, workUpkeep, workWhy } from '../src/engine/works';
import { actor, alive, head, home, makeMember } from '../src/engine/state';
import { applyFx } from '../src/engine/game';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { newGame } from './helper';
import type { GameState } from '../src/engine/types';

const rich = (seed = 3, cash = 9000): GameState => { const s = newGame(seed, 'm'); s.assets.cash = cash; return s; };
const shift = (s: GameState, y: number): void => { const d = y - s.year; s.year = y; for (const m of s.members) m.birth += d; };

describe('族产', () => {
  it('一级一级往上办，钱不够从存款里支，办满为止', () => {
    const s = rich(3, 10);
    expect(workWhy(s, 'hall')).toBe('钱还不够');
    s.assets.bank = 9000;
    const before = s.assets.cash + s.assets.bank;
    const price = workCost(s, 'hall');
    buildWork(s, 'hall');
    expect(s.assets.cash + s.assets.bank).toBeCloseTo(before - price);
    for (let i = 0; i < 9; i++) buildWork(s, 'hall');
    expect(workLv(s, 'hall')).toBe(WORK_MAX);
    expect(s.assets.cash).toBeGreaterThanOrEqual(0);
  });
  it('各项好处都落到数上', () => {
    const s = rich();
    s.assets.land = 5;
    const kid = makeMember(s, { sex: 'm', name: '周小满', birth: s.year - 3, parents: [s.headId], bornTo: s.headId });
    if (!s.members.includes(kid)) s.members.push(kid);
    s.rep = 10;
    const [r, c, d] = [rentIncome(s), recallChance(s), deathChance(s, kid)];
    s.assets.works = { hall: 3, road: 3, grain: 3 };
    expect(rentIncome(s)).toBeCloseTo(r * 1.12);
    expect(recallChance(s)).toBeCloseTo(c + 0.12);
    expect(deathChance(s, kid)).toBeCloseTo(d * 0.88);
  });
  it('拿不出维持的钱就荒一级，不为它背债；1950 年归公，路还在', () => {
    const s = rich(4, 0);
    s.assets.works = { hall: 5, road: 1 };
    settleYear(s);
    expect([workLv(s, 'hall'), workLv(s, 'road')]).toEqual([4, 1]);
    const t = rich(5);
    shift(t, 1950);
    t.assets.cash = 9000;
    t.assets.works = { hall: 2, school: 2, grain: 2, road: 2 };
    settleYear(t);
    expect(WORK_IDS.map((id) => workLv(t, id))).toEqual([0, 0, 0, 2]);
    expect(workUpkeep(t)).toBeGreaterThan(0);
  });
  it('逃难带不走；存档读档不丢，旧档没有也不坏', () => {
    const s = rich();
    s.assets.works = { hall: 2 };
    expect(workLv(deserializeSave(serializeSave(s))!, 'hall')).toBe(2);
    delete s.assets.works;
    expect(workLv(deserializeSave(serializeSave(s))!, 'hall')).toBe(0);
    s.assets.works = { hall: 2 };
    applyFx(s, { flee: 0 });
    expect(workLv(s, 'hall')).toBe(0);
  });
  it('名目不早于年代', () => {
    expect(workName('grain', 1000)).toBe('族仓');
    expect(workName('grain', 1100)).toBe('义田');
  });
});

describe('消遣', () => {
  it('一个月一次；同一处一年里只有头一回有好处；未成年不许去，1950 年起青楼赌坊关门', () => {
    const s = rich();
    s.rep = 20;
    FUN_IDS.filter((x) => funOpen(x, s.year)).forEach((id, i) => {
      s.month = i + 1;
      const c = s.assets.cash;
      haveFun(s, id);
      expect(s.assets.cash).not.toBe(c);
      for (const x of FUN_IDS.filter((q) => funOpen(q, s.year))) expect(funWhy(s, x)).toBe('这个月去过了');
    });
    s.month = 10; s.rep = 20;
    const [c, h] = [s.assets.cash, actor(s).health = 80];
    haveFun(s, 'feast', 1);
    expect(s.rep).toBe(20);
    expect(s.assets.cash).toBeLessThan(c);
    expect(actor(s).health).toBe(h - 6);
    s.acted = [];
    head(s).birth = s.year - 15;
    if (actor(s).id === s.headId) expect(funWhy(s, 'opera')).toBe('年纪还小');
    expect(funOpen('brothel', 1950) || funOpen('gamble', 1950)).toBe(false);
  });
  it('赌钱长远是亏的，且不会把现钱押成负数', () => {
    let sum = 0;
    for (let i = 0; i < 400; i++) { const s = rich(i + 1, 1000); haveFun(s, 'gamble', 2); expect(s.assets.cash).toBeGreaterThanOrEqual(0); sum += s.assets.cash - 1000; }
    expect(sum).toBeLessThan(0);
  });
  it('上了瘾年年往外扔钱，管教得住；家底厚才出败家子，且都满 18 岁', () => {
    const s = rich(7, 5000);
    actor(s).habit = HOOKED + 2;
    settleYear(s);
    expect(s.report!.lines.some((l) => l.includes('败掉了'))).toBe(true);
    for (let i = 0; i < 30 && (actor(s).habit ?? 0) > 0; i++) { s.ap = 12; s.phase = 'plan'; quitHabit(s, actor(s).id); }
    expect(actor(s).habit).toBe(0);
    let seen = 0;
    for (let i = 0; i < 300; i++) {
      const t = rich(i + 1, i % 2 ? 5000 : 20);
      const son = makeMember(t, { sex: 'm', name: '周小满', birth: t.year - (i % 4 < 2 ? 20 : 15), parents: [t.headId], bornTo: t.headId });
      if (!t.members.includes(son)) t.members.push(son);
      settleYear(t);
      for (const m of home(t)) if ((m.habit ?? 0) >= HOOKED) { seen++; expect(i % 2).toBe(1); expect(t.year - m.birth).toBeGreaterThanOrEqual(18); }
    }
    expect(seen).toBeGreaterThan(0);
    expect(alive(s).length).toBeGreaterThan(0);
  });
  it('怡红院去得越多越容易死、越容易染病；不去会养回来', () => {
    const s = rich(3, 1e6);
    const a = actor(s);
    a.worn = 0; a.ill = undefined; a.health = 60;
    const base = deathChance(s, a);
    a.worn = 10;
    expect(deathChance(s, a)).toBeCloseTo(base * 2.5);
    expect(poxChance(10)).toBeGreaterThan(poxChance(1) * 3);
    a.worn = 3; s.acted = [];
    settleYear(s);
    expect(a.worn).toBe(2);
    // 年年都去，和从不去的比：同样的种子，二十年里死得多
    const dead = (go: boolean): number => { let n = 0; for (let i = 0; i < 150; i++) { const t = rich(i + 1, 1e6); const h = actor(t); const gone = (): boolean => !h.alive; for (let y = 0; y < 20 && !gone(); y++) { t.phase = 'plan'; t.acted = []; t.assets.cash = 1e6; if (go) haveFun(t, 'brothel', 1); settleYear(t); t.year++; } if (gone()) n++; } return n; };
    expect(dead(true)).toBeGreaterThan(dead(false) * 1.5);
  });
  it('明清的官去了可能丢官，汉唐不会；赌到没钱会欠债挨打', () => {
    const fired = (y: number): number => { let n = 0; for (let i = 0; i < 100; i++) { const s = rich(i + 1, 1e6); shift(s, y); actor(s).job = 'guan'; haveFun(s, 'brothel', 1); if (actor(s).job !== 'guan') n++; } return n; };
    expect(fired(700)).toBe(0);
    expect(fired(1500)).toBeGreaterThan(10);
    let debt = 0;
    for (let i = 0; i < 60; i++) { const s = rich(i + 1, 0); actor(s).habit = HOOKED + 4; settleYear(s); if (s.report!.lines.some((l) => l.includes('让债主打了一顿'))) debt++; }
    expect(debt).toBeGreaterThan(5);
  });
});
