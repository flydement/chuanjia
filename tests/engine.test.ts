import { describe, expect, it } from 'vitest';
import { ADOPT_CAP, availableCards, act, birthChance, candidates, choose, curCard, deathChance, endPlan, marry, newGame, genSuitors, takeOrphan, genOrphan, succeed, retire, depthOf } from '../src/engine/game';
import { CARDS, cardStats } from '../src/engine/events';
import { ERAS, JOBS, HEIRLOOMS, STYLES, PALETTES, ENDING_DEFS, costFactor, eraOf, jobsFor, paletteOf } from '../src/engine/world';
import { actor, ageOf, head, byId, minors, makeMember } from '../src/engine/state';
import { relationLabel } from '../src/engine/relations';
import { checkInvariants } from '../scripts/invariants';
import type { GameState, Member } from '../src/engine/types';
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

describe('家庭与生育', () => {
  it('未婚当家人不会有亲生孩子；每年检查家谱自洽（50 局）', () => {
    for (let i = 0; i < 50; i++) {
      const st = STRATEGIES[i % STRATEGIES.length];
      const s = newGame(7000 + i, i % 2 ? 'f' : 'm');
      let g = 0;
      while (s.phase !== 'over' && g++ < 1000) {
        playYear(s, st);
        const bad = checkInvariants(s);
        expect(bad, `${st.name} #${i}`).toEqual([]);
        if (!s.everMarried && !head(s).spouseId) {
          expect(s.members.filter((m) => m.origin === 'birth' && m.parents.includes(s.headId) && !m.inLaw).length).toBe(0);
        }
      }
    }
  });
  it('领养类卡：一张卡一局一次，家里未成年孩子满额就不出', () => {
    const s = newGame(11, 'm');
    s.year = 1870;
    const adoptCards = availableCards(s).filter((c) => c.options.some((o) => o.fx.adopt));
    expect(adoptCards.length).toBeGreaterThan(0);
    s.queue = [];
    s.cur = adoptCards[0].id;
    s.phase = 'cards';
    const idx = adoptCards[0].options.findIndex((o) => o.fx.adopt);
    choose(s, idx);
    expect(availableCards(s).some((c) => c.id === adoptCards[0].id)).toBe(false);
    s.seen = [];
    s.flags = [];
    for (let i = 0; i < ADOPT_CAP; i++) s.members.push(makeMember(s, { sex: 'm', name: '小' + i, birth: s.year - 3, parents: [s.headId], origin: 'adopt_foster' }));
    expect(minors(s).length).toBeGreaterThanOrEqual(ADOPT_CAP);
    expect(availableCards(s).some((c) => c.options.some((o) => o.fx.adopt))).toBe(false);
    expect(act(s, 'adopt')).toContain('够多');
  });
  it('兄弟姐妹成家两三年后分出去，家里不再堆孩子', () => {
    const s = newGame(12, 'm');
    s.year = 1860;
    const sib = s.members.find((m) => m.id !== s.headId)!;
    sib.birth = s.year - 25;
    const p = makeMember(s, { sex: sib.sex === 'm' ? 'f' : 'm', name: '路氏', birth: s.year - 22, spouseId: sib.id, inLaw: true });
    sib.spouseId = p.id;
    sib.wed = p.wed = s.year;
    s.members.push(p);
    for (let i = 0; i < 4; i++) {
      s.phase = 'plan';
      endPlan(s);
      let g = 0;
      while ((s.phase as string) === 'cards' && g++ < 10) choose(s, 0);
    }
    expect(sib.away).toBe(true);
    expect(p.away).toBe(true);
    expect(s.ledger.some((l) => l.text.includes('另过'))).toBe(true);
  });
});

describe('称谓 relationLabel', () => {
  const mk = (s: GameState, o: Partial<Member> & { sex: 'm' | 'f'; birth: number }): Member => {
    const m = makeMember(s, { name: o.name ?? 'x', ...o });
    s.members.push(m);
    return m;
  };
  const link = (a: Member, b: Member): void => { a.spouseId = b.id; b.spouseId = a.id; };
  it('男当家', () => {
    const s = newGame(21, 'm');
    s.year = 1900;
    const H = head(s);
    H.birth = 1870;
    const lab = (m: Member): string => relationLabel(s, m);
    const father = mk(s, { sex: 'm', birth: 1840 });
    const mother = mk(s, { sex: 'f', birth: 1845, inLaw: true });
    link(father, mother);
    H.parents = [father.id, mother.id];
    const wife = mk(s, { sex: 'f', birth: 1872, inLaw: true });
    link(H, wife);
    const son = mk(s, { sex: 'm', birth: 1895, parents: [H.id, wife.id] });
    const dau = mk(s, { sex: 'f', birth: 1897, parents: [H.id, wife.id] });
    const heirKin = mk(s, { sex: 'm', birth: 1896, parents: [H.id], origin: 'adopt_kin' });
    const yang = mk(s, { sex: 'f', birth: 1898, parents: [H.id], origin: 'adopt_foster' });
    const daughterInLaw = mk(s, { sex: 'f', birth: 1896, inLaw: true });
    link(son, daughterInLaw);
    const sonInLaw = mk(s, { sex: 'm', birth: 1895, inLaw: true });
    link(dau, sonInLaw);
    const grandson = mk(s, { sex: 'm', birth: 1920, parents: [son.id, daughterInLaw.id] });
    const waiSun = mk(s, { sex: 'f', birth: 1921, parents: [dau.id, sonInLaw.id] });
    const bro = mk(s, { sex: 'm', birth: 1875, parents: [father.id, mother.id] });
    const sis = mk(s, { sex: 'f', birth: 1866, parents: [father.id, mother.id] });
    const dixi = mk(s, { sex: 'f', birth: 1877, inLaw: true });
    link(bro, dixi);
    const nephew = mk(s, { sex: 'm', birth: 1900, parents: [bro.id, dixi.id] });
    const jiuSheng = mk(s, { sex: 'f', birth: 1892, parents: [sis.id] });
    const uncle = mk(s, { sex: 'm', birth: 1850, parents: ['gp'] });
    father.parents = ['gp'];
    const gp = mk(s, { sex: 'm', birth: 1810 });
    gp.id = 'gp';
    s.members.find((x) => x === uncle)!.parents = ['gp'];
    expect([H, father, mother, wife, son, dau, heirKin, yang, daughterInLaw, sonInLaw, grandson, waiSun, bro, sis, dixi, nephew, jiuSheng, uncle, gp].map(lab)).toEqual([
      '当家', '父亲', '母亲', '妻子', '儿子', '女儿', '嗣子', '养女', '儿媳', '女婿', '孙子', '外孙女', '弟弟', '姐姐', '弟媳', '侄子', '外甥女', '叔叔', '祖父',
    ]);
    wife.alive = false;
    expect(lab(wife)).toBe('亡妻');
  });
  it('女当家：丈夫、女婿、伯母', () => {
    const s = newGame(22, 'f');
    s.year = 1950;
    const H = head(s);
    H.birth = 1920;
    const hus = mk(s, { sex: 'm', birth: 1918, inLaw: true });
    link(H, hus);
    const sis = mk(s, { sex: 'f', birth: 1915 });
    const jf = mk(s, { sex: 'm', birth: 1913, inLaw: true });
    link(sis, jf);
    const mama = mk(s, { sex: 'f', birth: 1890 });
    H.parents = [mama.id];
    sis.parents = [mama.id];
    const stepKid = mk(s, { sex: 'f', birth: 1945, parents: [hus.id] });
    expect(relationLabel(s, hus)).toBe('丈夫');
    expect(relationLabel(s, jf)).toBe('姐夫');
    expect(relationLabel(s, sis)).toBe('姐姐');
    expect(relationLabel(s, stepKid)).toBe('继女');
    expect(relationLabel(s, mama)).toBe('母亲');
  });
});
