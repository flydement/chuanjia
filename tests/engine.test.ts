import { describe, expect, it } from 'vitest';
import { act, birthChance, candidates, choose, curCard, deathChance, endPlan, marry, newGame, genSuitors, takeOrphan, genOrphan, succeed, retire, depthOf } from '../src/engine/game';
import { CARDS, cardStats } from '../src/engine/events';
import { ERAS, JOBS, HEIRLOOMS, STYLES, PALETTES, ENDING_DEFS, costFactor, eraOf, jobsFor, paletteOf } from '../src/engine/world';
import { actor, ageOf, head, byId } from '../src/engine/state';
import { STRATEGIES, playYear, simulate } from '../src/engine/bot';

describe('世界时钟', () => {
  it('19 个十年档、7 套色板、任意年份都能算出世道/物价/职业/婚俗', () => {
    expect(ERAS.length).toBe(19);
    expect(PALETTES.length).toBe(7);
    for (let y = 1840; y <= 2026; y++) {
      expect(eraOf(y).marriage.length).toBeGreaterThan(0);
      expect(costFactor(y)).toBeGreaterThan(0);
      expect(jobsFor(y, 'm').length).toBeGreaterThan(0);
      expect(jobsFor(y, 'f').length).toBeGreaterThan(0);
      expect(paletteOf(y)).toBeTruthy();
    }
  });
  it('内容规模', () => {
    expect(JOBS.length).toBeGreaterThanOrEqual(35);
    expect(HEIRLOOMS.length).toBe(21);
    expect(STYLES.length).toBe(10);
    expect(ENDING_DEFS.length).toBe(12);
    const st = cardStats();
    expect(st.total).toBeGreaterThanOrEqual(150);
    expect(st.epoch).toBe(20);
  });
  it('事件卡：id 唯一、选项 2-3 个、必填字段齐', () => {
    const ids = new Set<string>();
    for (const c of CARDS) {
      expect(ids.has(c.id)).toBe(false);
      ids.add(c.id);
      expect(c.options.length).toBeGreaterThanOrEqual(2);
      expect(c.options.length).toBeLessThanOrEqual(3);
      expect(c.title && c.text && c.decade).toBeTruthy();
      expect(c.weight).toBeGreaterThan(0);
    }
  });
});

describe('人物与规则', () => {
  it('死亡率随年龄上升，生育 50 岁后极低', () => {
    const s = newGame(1, 'm');
    const m = head(s);
    s.year = 1850;
    m.birth = 1850 - 20;
    const young = deathChance(s, m);
    m.birth = 1850 - 80;
    expect(deathChance(s, m)).toBeGreaterThan(young * 10);
    const w = { ...m, sex: 'f' as const, birth: 1850 - 52 };
    expect(birthChance(s, w)).toBeLessThan(0.002);
    expect(birthChance(s, { ...w, birth: 1850 - 22 })).toBeGreaterThan(0.3);
  });
  it('女当家早年有专属事件，男当家有抽丁', () => {
    const f = newGame(2, 'f');
    const m = newGame(2, 'm');
    expect(CARDS.find((c) => c.id === 'f_table')!.when(f)).toBe(true);
    expect(CARDS.find((c) => c.id === 'f_table')!.when(m)).toBe(false);
    m.year = 1853;
    expect(CARDS.find((c) => c.id === 'm_conscript')!.when(m)).toBe(true);
  });
  it('任何年龄都能说媒、成亲', () => {
    for (const age of [18, 36, 50]) {
      const s = newGame(3, 'f');
      s.year = 1840 + (age - 18);
      head(s).birth = s.year - age;
      expect(act(s, 'match')).toContain('3 位');
      expect(s.suitors.length).toBe(3);
      marry(s, s.suitors[0], '招婿');
      expect(actor(s).spouseId).toBeTruthy();
    }
  });
  it('领养子女进家谱，可被选为继承人并同权', () => {
    const s = newGame(4, 'm');
    s.ledger = [];
    const k = takeOrphan(s, genOrphan(s, 'foster', 5, 5));
    expect(k.origin).toBe('adopt_foster');
    const h = head(s);
    h.birth = s.year - 62;
    expect(retire(s)).toContain('交班');
    expect(candidates(s).map((m) => m.id)).toContain(k.id);
    succeed(s, k.id, 0);
    expect(s.headId).toBe(k.id);
    expect(s.gen).toBe(2);
  });
  it('一年流程：行动 → 事件卡 → 结算 → 下一年', () => {
    const s = newGame(5, 'm');
    act(s, 'work');
    endPlan(s);
    let g = 0;
    while (s.phase === 'cards' && g++ < 10) {
      curCard(s);
      choose(s, 0);
    }
    expect(s.year).toBe(1841);
    expect(s.report?.year).toBe(1840);
    expect(ageOf(s, head(s))).toBe(19);
  });
  it('存档可 JSON 往返', () => {
    const s = newGame(6, 'f');
    for (let i = 0; i < 20; i++) playYear(s, STRATEGIES[0]);
    const t = JSON.parse(JSON.stringify(s));
    expect(t.year).toBe(s.year);
    expect(byId(t, t.headId)).toBeTruthy();
    expect(genSuitors(s).length).toBe(3);
  });
});

describe('自动模拟', () => {
  const N = 12;
  for (const st of STRATEGIES) {
    it(`${st.name}：能跑完，不卡死，结局合法`, () => {
      let reached = 0;
      for (let i = 0; i < N; i++) {
        const r = simulate(500 + i, st, i % 2 ? 'f' : 'm', newGame);
        expect(ENDING_DEFS.some((e) => e.id === r.ending)).toBe(true);
        if (r.reached) reached++;
      }
      if (st.name.startsWith('绝嗣')) expect(reached).toBeLessThan(N);
      else expect(reached).toBeGreaterThanOrEqual(Math.floor(N * 0.7));
    });
  }
  it('跨代回响一局内至少 15 次', () => {
    let tot = 0;
    for (let i = 0; i < 6; i++) tot += simulate(900 + i, STRATEGIES[0], 'm', newGame).echoes;
    expect(tot / 6).toBeGreaterThanOrEqual(15);
  });
  it('家谱代数', () => {
    const s = newGame(7, 'm');
    let g = 0;
    while (s.phase !== 'over' && g++ < 500) playYear(s, STRATEGIES[0]);
    expect(depthOf(s)).toBeGreaterThanOrEqual(4);
  });
});
