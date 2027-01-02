import { describe, expect, it } from 'vitest';
import { newGame } from './helper';
import { newGame as start, askStay, branchMembers, leaveChance, stayWhy, act, canAct, concubineWhy, concubinesOf, genSuitors, marry, promoteConcubine, succeed, takeConcubine } from '../src/engine/game';
import { makeMember } from '../src/engine/state';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { actor, ageOf, byId, factor, head, spouseOf } from '../src/engine/state';
import { bereft, birthRank, heirOrder, kinTitle, lateMate, lateText, relationLabel } from '../src/engine/relations';
import { migrateSave } from '../src/engine/save';
import { checkInvariants } from '../scripts/invariants';
import type { GameState } from '../src/engine/types';

const at = (seed: number, sex: 'm' | 'f', age: number, year = 1860): GameState => {
  const s = newGame(seed, sex, '周');
  for (const m of s.members) m.birth += year - s.year;
  s.year = year;
  head(s).birth = year - age;
  return s;
};
/** 当家人 30 岁，有妻，钱够 */
const wedded = (seed: number, year = 1860): GameState => {
  const s = at(seed, 'm', 30, year);
  marry(s, { ...genSuitors(s)[0], hasKid: false, age: 28 });
  s.assets.cash = 500 * factor(s);
  return s;
};

describe('说媒的年龄', () => {
  it('六十岁的男当家：总有年轻得多的，也有年纪相当的；都满 18 岁', () => {
    let near = 0;
    for (let i = 0; i < 60; i++) {
      const l = genSuitors(at(i + 1, 'm', 60));
      expect(l.length).toBe(3);
      expect(l.every((x) => x.age >= 18 && x.sex === 'f')).toBe(true);
      expect(Math.min(...l.map((x) => x.age))).toBeLessThanOrEqual(28);
      if (l.some((x) => x.age >= 54)) near++;
    }
    expect(near).toBe(60);
  });
  it('女当家也会遇到年纪小的；年轻人说亲还是年纪相当', () => {
    for (let i = 0; i < 40; i++) {
      expect(genSuitors(at(i + 1, 'f', 50)).some((x) => x.age <= 45)).toBe(true);
      for (const x of genSuitors(at(i + 1, 'm', 24))) expect(Math.abs(x.age - 24)).toBeLessThanOrEqual(6);
    }
  });
});

describe('纳妾', () => {
  it('男当家、有妻在堂、1950 年以前才行，最多两房；妻子不变，称谓是妾', () => {
    const s = wedded(3);
    const wife = spouseOf(s, actor(s))!;
    for (let i = 0; i < 2; i++) {
      expect(act(s, 'concubine')).toContain('3 位');
      expect(s.suitors.every((x) => x.age >= 18 && x.age <= 30 && x.dowry < 0)).toBe(true);
      const cash = s.assets.cash;
      takeConcubine(s, s.suitors[0].id);
      expect(s.assets.cash).toBeLessThan(cash);
      expect(s.suitors).toEqual([]);
    }
    const cs = concubinesOf(s, actor(s));
    expect(cs.length).toBe(2);
    expect(spouseOf(s, actor(s))!.id).toBe(wife.id);
    expect(cs.map((c) => relationLabel(s, c))).toEqual(['妾', '妾']);
    expect(relationLabel(s, wife)).toBe('妻子');
    expect(canAct(s, 'concubine')).toContain('两房');
    expect(checkInvariants(s)).toEqual([]);
    expect(concubinesOf(migrateSave(JSON.parse(JSON.stringify(s)))!, actor(s)).length).toBe(2);
    expect(concubineWhy(wedded(4, 1950))).toContain('一夫一妻');
    expect(concubineWhy(at(5, 'm', 40))).toContain('没有妻子');
    expect(concubineWhy(at(5, 'f', 40))).toContain('男当家');
  });
  it('钱不够不行；妻子过世后可以扶正', () => {
    const s = wedded(6);
    act(s, 'concubine');
    s.assets.cash = 0;
    expect(takeConcubine(s, s.suitors[0].id)).toContain('聘金不够');
    s.assets.cash = 500 * factor(s);
    takeConcubine(s, s.suitors[0].id);
    const c = concubinesOf(s, actor(s))[0];
    expect(promoteConcubine(s, c.id)).toContain('还在堂');
    const wife = spouseOf(s, actor(s))!;
    wife.alive = false; wife.death = s.year;
    promoteConcubine(s, c.id);
    expect(spouseOf(s, actor(s))!.id).toBe(c.id);
    expect(relationLabel(s, c)).toBe('妻子');
    expect(checkInvariants(s)).toEqual([]);
  });
  let heirs = 0;
  it.each([0, 1, 2, 3])('一代代纳妾跑下去，家谱始终自洽，有妾生的孩子（第 %i 组）', (k) => {
    let kids = 0;
    for (let i = k * 4; i < k * 4 + 4; i++) {
      const s = start(300 + i, 'm', '周', i % 2 ? 1 : 1840);
      const mothers = new Set<string>();
      for (let g = 0; g < 260 && s.phase !== 'over'; g++) {
        if (s.phase === 'plan' && !canAct(s, 'concubine')) {
          s.assets.cash += 30 * factor(s);
          act(s, 'concubine');
          takeConcubine(s, s.suitors[0].id);
        }
        if (s.phase === 'succession') {
          const c = s.members.find((m) => m.alive && !m.away && m.id !== s.headId && ageOf(s, m) >= 18 && m.parents.includes(s.headId) && m.parents.some((p) => mothers.has(p)));
          if (c) { succeed(s, c.id, 0.2); heirs++; }
        }
        playYear(s, STRATEGIES[0]);
        for (const m of s.members) if (m.concubine) mothers.add(m.id);
        expect(checkInvariants(s)).toEqual([]);
      }
      kids += s.members.filter((m) => m.parents.some((p) => byId(s, p)?.concubine)).length;
    }
    expect(kids).toBeGreaterThan(3);
  });
  it('上面十六局里，妾生的孩子接过好几回班', () => {
    expect(heirs).toBeGreaterThan(3);
  });
});

describe('遗孀', () => {
  it('妻子过世、再娶前后：标记跟着变', () => {
    const s = wedded(8);
    const h = actor(s);
    const wife = spouseOf(s, h)!;
    expect(bereft(s, wife)).toBe('');
    wife.alive = false; wife.death = s.year;
    expect(bereft(s, h)).toBe('丧偶');
    expect(lateText(s, h)).toBe(`亡妻${wife.name}`);
    expect(bereft(s, wife)).toBe('');
    marry(s, { ...genSuitors(s)[0], hasKid: false });
    expect(bereft(s, h)).toBe('');
  });
  it('跑下去：在世遗孀个个标得出亡夫；远亲的写“某某遗孀”，亲近的称谓不变', () => {
    let near = 0;
    let far = 0;
    for (let i = 0; i < 6; i++) {
      const s = newGame(70 + i, i % 2 ? 'f' : 'm', '周');
      for (let g = 0; g < 400 && s.phase !== 'over' && s.year < 1960; g++) {
        playYear(s, STRATEGIES[i % 2]);
        for (const m of s.members) {
          const r = relationLabel(s, m);
          const d = byId(s, m.spouseId);
          expect(!!bereft(s, m)).toBe(m.alive && !!d && (!d.alive || !!m.rewed));
          if (m.rewed) continue;
          if (!m.inLaw || m.sex !== 'f' || !lateMate(s, m)) continue;
          expect(bereft(s, m)).toBe(s.year < 1950 ? '寡居' : '丧偶');
          expect(lateText(s, m)).toBe(`亡夫${d!.name}`);
          if (r === '族亲') { far++; expect(kinTitle(s, m)).toBe(`${relationLabel(s, d!)}遗孀`); } else { near++; expect(kinTitle(s, m)).toBe(r); }
        }
      }
    }
    expect(near).toBeGreaterThan(20);
    expect(far).toBeGreaterThan(20);
  });
});

describe('嫡出庶出', () => {
  /** 有妻有妾，妾先生一子，妻后生一子 */
  const both = (): { s: GameState; di: string; shu: string; wife: string; c: string } => {
    const s = wedded(6);
    const h = actor(s);
    act(s, 'concubine');
    takeConcubine(s, s.suitors[0].id);
    const wife = spouseOf(s, h)!.id;
    const c = concubinesOf(s, h)[0].id;
    const kid = (id: string, mum: string, birth: number): string => { s.members.push({ ...h, id, name: id, birth, parents: [h.id, mum], spouseId: null, inLaw: false, origin: 'birth' }); return id; };
    return { s, shu: kid('ks', c, s.year - 9), di: kid('kd', wife, s.year - 6), wife, c };
  };
  it('妾生为庶、妻生为嫡；交班先嫡后庶，民国以后只论长幼，1950 年后不分；扶正后改作嫡出', () => {
    const { s, di, shu, wife, c } = both();
    const m = (id: string) => byId(s, id)!;
    expect([birthRank(s, m(di)), birthRank(s, m(shu)), birthRank(s, m(wife)), birthRank(s, actor(s))]).toEqual(['嫡出', '庶出', '', '']);
    expect(heirOrder(s, [m(shu), m(di)]).map((x) => x.id)).toEqual([di, shu]);
    const y = s.year;
    s.year = 1920;
    expect(heirOrder(s, [m(di), m(shu)]).map((x) => x.id)).toEqual([shu, di]);
    s.year = 1950;
    expect([birthRank(s, m(di)), birthRank(s, m(shu))]).toEqual(['', '']);
    s.year = y;
    m(shu).origin = 'adopt_kin';
    expect(birthRank(s, m(shu))).toBe('');
    m(shu).origin = 'birth';
    m(shu).shu = true;
    m(wife).alive = false; m(wife).death = y;
    promoteConcubine(s, c);
    expect([birthRank(s, m(di)), birthRank(s, m(shu))]).toEqual(['', '']);
  });
  it('真跑下去：妾生的孩子个个标庶出，没有妾的人家一个不标', () => {
    let n = 0;
    for (let i = 0; i < 4; i++) {
      const s = newGame(300 + i, 'm', '周');
      for (let g = 0; g < 90 && s.phase !== 'over' && s.year < 1940; g++) {
        if (i && s.phase === 'plan' && !canAct(s, 'concubine')) { s.assets.cash += 30 * factor(s); act(s, 'concubine'); takeConcubine(s, s.suitors[0].id); }
        playYear(s, STRATEGIES[0]);
        for (const m of s.members) {
          const r = birthRank(s, m);
          if (!i) expect(r).toBe('');
          if (m.parents.some((p) => byId(s, p)?.concubine)) { expect(m.shu).toBe(true); expect(r).toBe('庶出'); n++; }
        }
      }
    }
    expect(n).toBeGreaterThan(50);
  });
});

describe('旁支有后', () => {
  it.each([0, 1, 2])('本家在外的人，成了家、到四十五岁还没有过孩子的不到一成半（第 %i 组）', (k) => {
    let n = 0;
    let none = 0;
    for (let i = 0; i < 16; i++) {
      const s = newGame(900 + k * 16 + i, i % 2 ? 'f' : 'm', '周');
      for (let g = 0; g < 400 && s.phase !== 'over'; g++) {
        playYear(s, STRATEGIES[i % 3]);
        for (const m of s.members) {
          if (!m.alive || !m.away || m.inLaw || !m.spouseId || ageOf(s, m) !== 45 || !m.name.startsWith('周')) continue;
          n++;
          if (!s.members.some((x) => x.parents.includes(m.id))) none++;
        }
      }
      expect(s.members.length).toBeLessThan(600);
    }
    expect(n).toBeGreaterThan(120);
    expect(none / n).toBeLessThan(0.15);
  });
});

describe('去留与传家簿', () => {
  /** 当家人的哥哥过世，留下嫂子和一个孩子 */
  const widow = (seed: number, age: number, kid: boolean) => {
    const s = wedded(seed);
    const h = actor(s);
    if (!h.parents.length) h.parents = ['pp'];
    const bro = makeMember(s, { sex: 'm', name: '周大', birth: s.year - age, parents: [...h.parents] });
    const w = makeMember(s, { sex: 'f', name: '李氏', birth: s.year - age, inLaw: true, spouseId: bro.id });
    bro.spouseId = w.id; bro.alive = false; bro.death = s.year;
    s.members.push(bro, w);
    if (kid) s.members.push(makeMember(s, { sex: 'm', name: '周小', birth: s.year - 5, parents: [bro.id, w.id] }));
    return { s, w };
  };
  it('问去留：有走有留，各问一次；走了孩子留下，不再算旁支；当家人的妻子、老人不问', () => {
    let go = 0;
    for (let i = 0; i < 30; i++) {
      const { s, w } = widow(700 + i, 26, true);
      expect(stayWhy(s, w)).toBeNull();
      const ap = s.ap;
      askStay(s, w.id);
      expect(s.ap).toBe(ap - 1);
      expect(stayWhy(s, w)).not.toBeNull();
      expect(s.members.find((m) => m.name === '周小')!.away).toBeFalsy();
      if (w.rewed) { go++; expect(w.away).toBe(true); expect(bereft(s, w)).toBe('已改嫁'); expect(branchMembers(s)).not.toContain(w); } else expect(bereft(s, w)).toBe('寡居');
    }
    expect(go).toBeGreaterThan(3);
    expect(go).toBeLessThan(27);
    const { s, w } = widow(5, 26, false);
    expect(leaveChance(s, w)).toBeGreaterThan(leaveChance(...(() => { const x = widow(5, 26, true); return [x.s, x.w] as const; })()));
    expect(stayWhy(s, spouseOf(s, actor(s))!)).toBe('不必问');
    expect(stayWhy(...(() => { const x = widow(6, 60, false); return [x.s, x.w] as const; })())).toContain('养老');
  });
  it('传家簿：远房的事有记号，家里的没有；交班记下第几代', () => {
    const s = newGame(70, 'm', '周');
    let far = 0;
    for (let g = 0; g < 400 && s.phase !== 'over'; g++) { playYear(s, STRATEGIES[0]); }
    far = s.ledger.filter((l) => l.far).length;
    expect(far).toBeGreaterThan(20);
    expect(s.ledger.some((l) => l.far && l.big)).toBe(false);
    const hand = s.ledger.filter((l) => /把家交给了/.test(l.text) && l.big);
    expect(hand.length).toBeGreaterThan(2);
    expect(hand[hand.length - 1].gen).toBe(s.gen);
  });
});
