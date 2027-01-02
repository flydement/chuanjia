import { ANCIENT_HEIRLOOMS } from '../src/engine/ancient';
import { ANCIENT_EPOCHS } from '../src/engine/cards_ancient';
import { describe, expect, it } from 'vitest';
import { ADOPT_CAP, dowryShortfall, finish, settleYear as settleYearForTest, availableCards, act, birthChance, candidates, choose, curCard, deathChance, endPlan, marry, genSuitors, takeOrphan, genOrphan, succeed, retire, depthOf } from '../src/engine/game';
import { newGame } from './helper';
import { CARDS, cardStats } from '../src/engine/events';
import { ERAS, JOBS, HEIRLOOMS, STYLES, PALETTES, ENDING_DEFS, costFactor, eraOf, jobsFor, paletteOf } from '../src/engine/world';
import { actor, ageOf, head, byId, minors, makeMember, genName } from '../src/engine/state';
import { relationLabel } from '../src/engine/relations';
import { checkInvariants } from '../scripts/invariants';
import type { GameState, Member } from '../src/engine/types';
import { STRATEGIES, playYear, simulate, pickOption } from '../src/engine/bot';

describe('世界时钟', () => {
  it('19 个十年档、12 套色板、任意年份都能算出世道/物价/职业/婚俗', () => {
    expect(ERAS.length).toBe(19);
    expect(PALETTES.length).toBe(12);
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
    expect(HEIRLOOMS.length).toBe(21 + ANCIENT_HEIRLOOMS.length);
    expect(STYLES.length).toBe(10);
    expect(ENDING_DEFS.length).toBe(12);
    const st = cardStats();
    expect(st.total).toBeGreaterThanOrEqual(150);
    expect(st.epoch).toBe(20 + ANCIENT_EPOCHS.length);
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
    k.birth = s.year - 8;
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
  for (const st of STRATEGIES) {
    // 晚婚得子的本来就容易断代（约八成走到底），样本要大些，免得碰巧不及格；分组跑，慢机器上单条也不超时
    const late = st.name.startsWith('老夫少妻');
    const groups = late ? [0, 1, 2, 3] : [0, 1];
    const size = late ? 20 : 6;
    const N = groups.length * size;
    let reached = 0;
    it.each(groups)(`${st.name}：能跑完，不卡死，结局合法（第 %i 组）`, (g) => {
      for (let i = g * size; i < (g + 1) * size; i++) {
        const r = simulate(500 + i, st, i % 2 ? 'f' : 'm', newGame);
        expect(ENDING_DEFS.some((e) => e.id === r.ending)).toBe(true);
        if (r.reached) reached++;
      }
    });
    it(`${st.name}：走到底的比例合理`, () => {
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
  // 共 50 局，分五组跑，免得机器忙时单条测试超时
  it.each([0, 10, 20, 30, 40])('未婚当家人不会有亲生孩子；每年检查家谱自洽（50 局，第 %i 局起的 10 局）', (from) => {
    for (let i = from; i < from + 10; i++) {
      const st = STRATEGIES[i % STRATEGIES.length];
      const s = newGame(7000 + i, i % 2 ? 'f' : 'm');
      let g = 0;
      while (s.phase !== 'over' && g++ < 1000) {
        playYear(s, st);
        const bad = checkInvariants(s);
        expect(bad, `${st.name} #${i}`).toEqual([]);
        if (!s.everMarried && !head(s).spouseId) {
          expect(s.members.filter((m) => m.origin === 'birth' && m.parents.includes(s.headId) && !m.inLaw && !m.natural).length).toBe(0);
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
    // 年轻人也可能碰巧病故，所以多看几局：两口子都在世的，一户不落都分了出去
    let couples = 0;
    for (let seed = 12; seed < 32; seed++) {
      const s = newGame(seed, 'm');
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
      if (!sib.alive || !p.alive) continue;
      couples++;
      expect(sib.away, `种子 ${seed}`).toBe(true);
      expect(p.away, `种子 ${seed}`).toBe(true);
      expect(s.ledger.some((l) => /另过|派去外地/.test(l.text)), `种子 ${seed}`).toBe(true);
    }
    expect(couples).toBeGreaterThanOrEqual(15);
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

describe('第四轮：引擎细节', () => {
  const fresh = (seed = 41, sex: 'm' | 'f' = 'm'): GameState => newGame(seed, sex);
  it('代管人去世后 actor 不再是死人', () => {
    const s = fresh();
    const reg = makeMember(s, { sex: 'f', name: '周代管', birth: s.year - 40 });
    s.members.push(reg);
    head(s).birth = s.year - 10;
    s.regentId = reg.id;
    expect(actor(s).id).toBe(reg.id);
    reg.alive = false;
    reg.death = s.year;
    expect(actor(s).id).toBe(head(s).id);
  });
  it('领养事件卡：弃婴 0–1 岁；pickOption 默认不选领养', () => {
    const s = fresh();
    const card = CARDS.find((c) => c.id === 'a_foundling')!;
    s.members[0].birth = s.year - 40;
    s.cur = card.id;
    s.phase = 'cards';
    const y = s.year;
    choose(s, 0);
    const k = s.members.find((m) => m.origin !== 'birth')!;
    expect(y - k.birth).toBeLessThanOrEqual(1);
    expect(card.options[pickOption(s, card.options)].fx.adopt).toBeUndefined();
    expect(pickOption(s, card.options, false)).toBeGreaterThanOrEqual(0);
  });
  it('外迁夫妻生的孩子也在外面；重名规避；配偶名不砍字', () => {
    const s = fresh(42);
    for (let i = 0; i < 30; i++) s.members.push(makeMember(s, { sex: 'm', name: genName(s, 'm', '周', s.year), birth: s.year - 20 }));
    const names = s.members.filter((m) => m.alive).map((m) => m.name);
    expect(new Set(names).size).toBe(names.length);
    const a = makeMember(s, { sex: 'm', name: '周甲', birth: s.year - 30, away: true });
    const b = makeMember(s, { sex: 'f', name: '梁乙', birth: s.year - 28, away: true, inLaw: true });
    a.spouseId = b.id; b.spouseId = a.id;
    s.members.push(a, b);
    for (let i = 0; i < 400 && !s.members.some((m) => m.parents.includes(a.id)); i++) {
      s.year = 1860;
      b.birth = s.year - 25;
      s.phase = 'cards';
      s.queue = [];
      s.cur = null;
      settleYearForTest(s);
    }
    const kid = s.members.find((m) => m.parents.includes(a.id));
    if (kid) expect(kid.away).toBe(true);
  });
  it('成亲钱不够：聘礼差额记债，不拦着', () => {
    const s = fresh(43);
    s.assets.cash = 1;
    s.assets.debt = 0;
    const su = { ...genSuitors(s)[0], dowry: -8, hasKid: false, age: 20 };
    expect(dowryShortfall(s, su)).toBeGreaterThan(0);
    const msg = marry(s, su, '娶妻');
    expect(msg).toContain('记了债');
    expect(s.assets.cash).toBe(0);
    expect(s.assets.debt).toBeGreaterThan(0);
    expect(su.name).not.toContain('氏·');
  });
  it('丧偶对象带孩子，年龄与父母自洽', () => {
    for (let seed = 1; seed < 80; seed++) {
      const s = fresh(seed);
      s.year = 1900;
      head(s).birth = s.year - 50;
      for (const su of genSuitors(s)) {
        if (su.hasKid) expect(su.age).toBeGreaterThanOrEqual(20);
      }
    }
  });
  it('夫妻接班不算新一代、不发传家宝，也不能再倒手；分家 0 现金不赶人', () => {
    const s = fresh(44);
    const old = head(s);
    old.birth = s.year - 65;
    const sp = makeMember(s, { sex: 'f', name: '宋氏', birth: s.year - 60, spouseId: old.id, inLaw: true });
    old.spouseId = sp.id;
    const sib = makeMember(s, { sex: 'm', name: '周弟', birth: s.year - 30, parents: [...old.parents] });
    s.members.push(sp, sib);
    s.assets.cash = 0;
    s.phase = 'succession';
    const gen = s.gen, hl = s.heirlooms.length;
    succeed(s, sp.id, 0.4);
    expect(s.gen).toBe(gen);
    expect(s.heirlooms.length).toBe(hl);
    expect(sib.away).toBe(false);
    expect(candidates(s).map((m) => m.id)).not.toContain(old.id);
    s.year += 1;
    retire(s);
    expect(s.phase).not.toBe('succession'); // 5 年冷却前不该成功交班

  });
  it('60 局每年自洽检查（重名、外迁、代管、名字）', () => {
    for (let i = 0; i < 60; i++) {
      const st = STRATEGIES[i % STRATEGIES.length];
      const s = newGame(7000 + i, i % 2 ? 'f' : 'm');
      let g = 0;
      while (s.phase !== 'over' && g++ < 1000) {
        playYear(s, st);
        expect(checkInvariants(s)).toEqual([]);
      }
    }
  }, 60000);
  it('结局文案年数与起止年联动', () => {
    const s = fresh();
    s.members.forEach((m) => (m.alive = true));
    finish(s);
    expect(s.ending?.text ?? '').not.toContain('NaN');
  });
});
