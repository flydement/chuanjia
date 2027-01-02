import { describe, expect, it } from 'vitest';
import { applyFx, choose, classOfHead, curCard, deathChance, careerOptions, doCareer, homeRoom, houseCatalog, newGame, resolveCard, settleYear } from '../src/engine/game';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { ALL_ERAS, END_YEAR, HEIRLOOMS, JOBS, costFactor, eraOf, jobsFor, paletteOf, yearName } from '../src/engine/world';
import { CLASS_LIST, jobClass } from '../src/engine/ancient';
import { CARDS } from '../src/engine/events';
import { actor, ageOf, alive, byId, factor, head, home, makeMember, moneyUnit, placeOf, startOf, totalGen } from '../src/engine/state';
import { migrateSave } from '../src/engine/save';
import { fastForwardBig } from '../src/engine/flow';
import { JOB_CARDS } from '../src/engine/cards_job';
import { eduName } from '../src/ui/format';
import { checkInvariants } from '../scripts/invariants';
import type { GameState } from '../src/engine/types';

/** 一直玩到某年（不换代卡住） */
const playTo = (s: GameState, year: number, st = STRATEGIES[1]): GameState => {
  for (let g = 0; s.year < year && s.phase !== 'over' && g < 5000; g++) playYear(s, st);
  return s;
};

describe('公元元年起', () => {
  it('从公元元年开局，每一年都有世道、物价、行当和色板', () => {
    const s = newGame(1, 'm', '周');
    expect(s.year).toBe(1);
    expect(yearName(1)).toBe('公元元年');
    expect(ageOf(s, head(s))).toBe(18);
    expect(jobClass(actor(s).job!)).toBe('农');
    let last = 0;
    for (const e of ALL_ERAS) { expect(e.y).toBeGreaterThan(last); last = e.y; }
    for (let y = 1; y <= END_YEAR; y++) {
      expect(eraOf(y).marriage.length).toBeGreaterThan(0);
      expect(costFactor(y)).toBeGreaterThan(0);
      expect(jobsFor(y, 'm', 0).length).toBeGreaterThan(3);
      expect(jobsFor(y, 'f', 0).length).toBeGreaterThan(3);
      const p = paletteOf(y);
      expect(y >= p.from && y <= p.to).toBe(true);
    }
    expect(moneyUnit(100)).toBe('贯');
    expect(moneyUnit(1500)).toBe('两');
  });

  it('古代的卡不说后世才有的东西', () => {
    const late: [RegExp, number][] = [[/银元|大洋|铜元|电报|照相|火车|洋货|学堂里/, 1840], [/一点几文|工友/, 1840], [/两银子|银锭/, 1000], [/花生|玉米|番薯|辣椒|烟袋|红薯/, 1560], [/茶楼|(?<!百)戏班/, 960], [/眼镜|瓜子/, 1560], [/茶馆/, 900], [/科举|举人|秀才|考官/, 607], [/算盘/, 1300], [/辫子|剃发/, 1644]];
    const s = newGame(3, 'm', '周');
    const bad: string[] = [];
    for (const y of [5, 90, 200, 300, 450, 600, 700, 800, 940, 1000, 1200, 1300, 1400, 1500, 1700]) {
      s.year = y;
      for (const c of CARDS) {
        if (!c.when(s)) continue;
        const r = resolveCard(s, c);
        const t = [r.title, r.text, ...r.options.flatMap((o) => [o.label, o.r ?? '', o.luck?.good.r ?? '', o.luck?.bad.r ?? ''])].join('｜');
        for (const [re, from] of late) if (y < from && re.test(t)) bad.push(`${y} ${c.id} ${t.match(re)![0]}`);
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  // 只数 815 年以前出生的：再晚的人到 900 年还有在世的，只数去世的会偏向早夭
  // 样本分六局攒，免得单条测试超时；最后一条看合计
  const ages: number[] = [];
  it.each([0, 1, 2, 3, 4, 5])('寿命取样（第 %i 局）', (i) => {
    const s = newGame(40 + i, i % 2 ? 'f' : 'm', '周');
    const seen = new Set<string>();
    for (let g = 0; s.year < 900 && s.phase !== 'over' && g < 3000; g++) {
      playYear(s, STRATEGIES[i % 2]);
      for (const m of s.members) if (!m.alive && !m.inLaw && m.origin === 'birth' && m.birth < 815 && !seen.has(m.id)) { seen.add(m.id); ages.push(m.death! - m.birth); }
    }
    expect(seen.size).toBeGreaterThan(10);
  });
  it('寿命接近史料：四成多孩子长不大，成年人平均活到五十上下，过七十的不多', () => {
    const adult = ages.filter((x) => x >= 20);
    const mean = (x: number[]): number => x.reduce((p, q) => p + q, 0) / x.length;
    expect(ages.length).toBeGreaterThan(300);
    expect(ages.filter((x) => x < 15).length / ages.length).toBeGreaterThan(0.36);
    expect(ages.filter((x) => x < 15).length / ages.length).toBeLessThan(0.55);
    expect(mean(ages)).toBeGreaterThan(23);
    expect(mean(ages)).toBeLessThan(35);
    expect(mean(adult)).toBeGreaterThan(47);
    expect(mean(adult)).toBeLessThan(56);
    expect(adult.filter((x) => x >= 70).length / adult.length).toBeLessThan(0.22);
  });

  it.each([0, 1, 2, 3])('两千年能走完，家谱自洽，存档不会越滚越大（第 %i 局）', (i) => {
    const s = newGame(900 + i, i % 2 ? 'f' : 'm', '周');
    let moved = 0;
    let max = 0;
    for (let g = 0; s.phase !== 'over' && g < 5000; g++) {
      playYear(s, STRATEGIES[i]);
      if (s.year % 20 === 0) { expect(checkInvariants(s)).toEqual([]); max = Math.max(max, JSON.stringify(s).length); }
      moved = Math.max(moved, s.oldBooks?.length ?? 0);
    }
    expect(moved).toBeGreaterThan(0);
    expect(max).toBeLessThan(400_000);
    if (s.ending!.id !== 'duandai') expect(s.year).toBeGreaterThan(END_YEAR);
  });
});

describe('体质', () => {
  it('体质越好越不容易去世', () => {
    const s = newGame(1, 'm', '周');
    const m = head(s);
    const at = (body: number): number => { m.talents.body = body; return deathChance(s, m); };
    for (const age of [3, 25, 50, 70]) {
      m.birth = s.year - age;
      for (let b = 1; b < 10; b++) expect(at(b + 1)).toBeLessThan(at(b));
      expect(at(9) / at(3)).toBeLessThan(0.55);
    }
  });
  it('大难临头，体质好的一家死得更少', () => {
    const dead = (body: number): number => {
      let n = 0;
      for (let i = 0; i < 150; i++) {
        const s = newGame(i, 'm', '周');
        for (const m of s.members) m.talents.body = body;
        const before = alive(s).length;
        applyFx(s, { toll: 0.4 });
        n += before - alive(s).length;
      }
      return n;
    };
    expect(dead(10)).toBeLessThan(dead(2) * 0.75);
  });
});

describe('战乱迁徙', () => {
  const before = (): GameState => {
    // 挑一局当家人是本家血脉、往上能数四代以上的
    const depth = (x: GameState): number => { let n = 0; for (let m: ReturnType<typeof head> | undefined = head(x); m && !m.inLaw; n++) { if (!m.parents.length) return n + 1; m = m.parents.map((p) => byId(x, p)!).find((p) => !p.inLaw); } return 0; };
    let s = playTo(newGame(21, 'm', '周'), 200);
    for (let i = 22; i < 60 && (s.phase !== 'plan' || depth(s) < 4); i++) s = playTo(newGame(i, 'm', '周'), 200);
    expect(s.phase).toBe('plan');
    s.oldBooks = [];
    s.assets = { ...s.assets, cash: 500, bank: 300, land: 20, shops: 4, debt: 50, house: '高门大宅', houseOwned: true };
    s.heirlooms = HEIRLOOMS.slice(0, 7).map((h) => ({ id: h.id, name: h.name, year: s.year, from: '祖上', gen: 1, desc: h.desc, effect: h.effect }));
    return s;
  };

  it('旧谱封存只留直系，到新地方从一世重新写起', () => {
    const s = before();
    const h = head(s);
    const place = placeOf(s);
    const gen = s.gen;
    const line: string[] = [];
    expect(h.inLaw).toBeFalsy();
    for (let m = h; m; ) { line.unshift(m.name); const ps = m.parents.map((x) => byId(s, x)!); m = ps.find((x) => !x.inLaw)!; }
    expect(line.length).toBeGreaterThan(3);
    applyFx(s, { flee: 0.3 });
    const b = s.oldBooks![0];
    expect(b.place).toBe(place);
    expect(b.line.map((x) => x.name)).toEqual(line);
    expect(b.heads).toBe(gen);
    expect(s.gen).toBe(1);
    expect(totalGen(s)).toBe(gen + 1);
    expect(placeOf(s)).not.toBe(place);
    expect(s.ledger[0].text).toContain('一世祖');
    expect(head(s).alive).toBe(true);
    expect(checkInvariants(s)).toEqual([]);
    // 新谱里没有早已过世的先人
    for (const m of s.members) if (!m.alive && !m.inLaw && !s.members.some((k) => k.alive && k.parents.includes(m.id))) expect(m.death).toBe(s.year);
  });

  it('寡母当家又再婚，封存的旧谱仍接得上夫家祖先', () => {
    const s = newGame(4, 'm', '周');
    const h = head(s);
    const mk = (name: string, sex: 'm' | 'f', more: object): ReturnType<typeof makeMember> => {
      const m = makeMember(s, { sex, name, birth: s.year - 40, ...more });
      s.members.push(m);
      return m;
    };
    const wife = mk('马氏女', 'f', { inLaw: true });
    const second = mk('孙再来', 'm', { inLaw: true });
    h.spouseId = wife.id; h.alive = false; h.death = s.year;
    wife.spouseId = second.id; second.spouseId = wife.id;
    s.headId = wife.id;
    applyFx(s, { flee: 0 });
    expect(s.oldBooks![0].line.at(-1)!.name).toBe(h.name);
  });

  it('田宅、铺子、存款都带不走，现钱只剩一部分，传家宝最多三件', () => {
    const s = before();
    applyFx(s, { flee: 0.1 });
    expect(s.assets.cash).toBeGreaterThanOrEqual(500 * 0.25);
    expect(s.assets.cash).toBeLessThanOrEqual(500 * 0.4);
    expect(s.assets).toMatchObject({ land: 0, shops: 0, bank: 0, debt: 0, houseOwned: false, house: '异乡租屋' });
    expect(s.heirlooms.length).toBe(3);
  });

  it('兵祸会死不少人，老人孩子更多', () => {
    let dead = 0;
    let all = 0;
    for (let i = 0; i < 40; i++) {
      const s = playTo(newGame(300 + i, 'm', '周'), 60, STRATEGIES[0]);
      if (s.phase !== 'plan') continue;
      const n = alive(s).length;
      applyFx(s, { toll: 0.3 });
      all += n;
      dead += n - alive(s).length;
    }
    expect(dead / all).toBeGreaterThan(0.2);
    expect(dead / all).toBeLessThan(0.45);
  });

  it('选了逃难，当场说清死了谁、去了哪里', () => {
    const s = playTo(newGame(8, 'm', '周'), 20);
    s.year = 23;
    s.phase = 'cards';
    s.cur = 'epoch_23';
    expect(curCard(s)?.id).toBe('epoch_23');
    choose(s, 1);
    const pick = (s.picks ?? []).at(-1)!;
    expect(JSON.stringify(pick)).toContain(placeOf(s));
    expect(JSON.stringify(pick)).toContain('旧谱封存');
  });

  it('快进到交班：一路不为添丁停下，碰上要拿主意的事才停', () => {
    const s = playTo(newGame(5, 'm', '周'), 30);
    let d = fastForwardBig(s, 40, true);
    // 开头就可能碰上要拿主意的事：替他拿了，再接着快进
    for (let i = 0; i < 10 && d.to === d.from; i++) { while (s.phase === 'cards') choose(s, 0); playYear(s, STRATEGIES[1]); d = fastForwardBig(s, 40, true); }
    expect(d.to).toBeGreaterThan(d.from);
    expect(d.rows.filter((r) => r.stop && /birth|marriage/.test(r.stop))).toEqual([]);
  });
});

describe('士农工商', () => {
  it('各朝都有士农工商可选，行当都归了类', () => {
    for (const y of [1, 300, 700, 1100, 1500, 1800]) {
      const cls = new Set(jobsFor(y, 'm').map((j) => jobClass(j.id)));
      for (const c of CLASS_LIST) expect(cls.has(c), `${y} ${c}`).toBe(true);
    }
    expect(JOBS.filter((j) => jobClass(j.id) === '杂').length).toBeLessThan(JOBS.length * 0.35);
  });
  it('做官要先读书；识字够了才能立这个业', () => {
    const s = playTo(newGame(2, 'm', '周'), 5);
    s.phase = 'plan';
    const a = actor(s);
    a.edu = 0;
    expect(careerOptions(s).fresh.find((j) => j.id === 'guan')?.need).toBe(10);
    expect(doCareer(s, 'guan')).toContain('识字不够');
    expect(a.job).not.toBe('guan');
    a.edu = 12;
    expect(doCareer(s, 'guan')).toBe('立业成了。');
    expect(classOfHead(s)).toBe('士');
    s.year = 1950;
    expect(classOfHead(s)).toBeNull();
  });
});

describe('旧存档', () => {
  it('1840 年开局的旧档照常能读、能接着玩', () => {
    const s = newGame(11, 'm', '周', 1840);
    playTo(s, 1870);
    const raw = JSON.parse(JSON.stringify(s));
    delete raw.startYear; delete raw.place; delete raw.oldBooks;
    const g = migrateSave(raw)!;
    expect(startOf(g)).toBe(1840);
    expect(placeOf(g)).toBe('清溪县');
    playTo(g, 1900);
    expect(g.year).toBeGreaterThanOrEqual(1900);
    expect(home(g).length).toBeGreaterThan(0);
  });
});

describe('学问的说法', () => {
  it('古人不会有中学、大学学历', () => {
    expect(eduName({ edu: 15, birth: 1090 })).toBe('饱读诗书');
    expect(eduName({ edu: 8, birth: 1090 })).toBe('通文墨');
    expect(eduName({ edu: 15, birth: 1980 })).toBe('大学');
  });
});

describe('旁支开枝散叶', () => {
  /** 当家人的弟弟在外另过，父母都不在谱上 */
  const orphan = (seed: number): { s: GameState; id: string } => {
    const s = newGame(seed, 'm', '周');
    const m = makeMember(s, { sex: 'm', name: '周旁支', birth: s.year - 19, away: true });
    m.talents.body = 10;
    s.members.push(m);
    return { s, id: m.id };
  };
  it('父母不在了，旁支的后人照样成家生子，不止一个后代', () => {
    let wed = 0;
    let kids = 0;
    let many = 0;
    for (let i = 0; i < 20; i++) {
      const { s, id } = orphan(600 + i);
      const born = new Set<string>();
      for (let g = 0; g < 21 && s.phase !== 'over'; g++) {
        playYear(s, STRATEGIES[1]);
        for (const m of s.members) if (m.parents.includes(id)) born.add(m.id);
        if (byId(s, id)?.spouseId) wed |= 1 << i;
      }
      kids += born.size;
      if (born.size > 1) many++;
    }
    expect(wed.toString(2).replaceAll('0', '').length).toBeGreaterThan(14);
    expect(kids / 20).toBeGreaterThan(1.8);
    expect(many).toBeGreaterThanOrEqual(10);
  });
  it.each([0, 1, 2, 3, 4, 5])('旁支不会没完没了地涨（第 %i 组，每组 5 局）', (k) => {
    const peaks = [0, 1, 2, 3, 4].map((i) => {
      const s = newGame(77 + k * 5 + i, 'm', '周', 1840);
      let max = 0;
      for (let g = 0; s.phase !== 'over' && g < 900; g++) { playYear(s, STRATEGIES[0]); max = Math.max(max, alive(s).filter((m) => m.away).length); }
      return max;
    });
    expect(peaks.filter((n) => n >= 115).length, peaks.join()).toBeLessThanOrEqual(1);
    expect(Math.max(...peaks)).toBeLessThan(160);
  });
});

describe('各行有各行的事', () => {
  it('六类行当各有四张卡，只在当家人做这一行时出现，民国以后不出', () => {
    const s = newGame(3, 'm', '周');
    s.year = 1000;
    const of: Record<string, string> = { 士: 'guan', 农: 'nongfu', 工: 'tiejiang', 商: 'liangshang', 兵: 'shuzu', 杂: 'duangong' };
    for (const cls of CLASS_LIST) {
      actor(s).job = of[cls];
      expect(jobClass(of[cls])).toBe(cls);
      const on = JOB_CARDS.filter((c) => c.when(s));
      expect(on.length, cls).toBe(4);
      expect(on.every((c) => c.tags.includes(cls))).toBe(true);
      s.year = 1950;
      expect(JOB_CARDS.some((c) => c.when(s))).toBe(false);
      s.year = 1000;
    }
  });
  it('古代同一件事至少隔 30 年，同一桩回响至少隔 40 年', () => {
    const s = newGame(9, 'm', '周');
    const last = new Map<string, number>();
    const bad: string[] = [];
    for (let g = 0; s.year < 700 && s.phase !== 'over' && g < 2000; g++) {
      playYear(s, STRATEGIES[0]);
      for (const [k, [y]] of Object.entries(s.cardLog ?? {})) {
        const p = last.get(k);
        if (p !== undefined && y !== p && y - p < 30) bad.push(`${k} ${p}→${y}`);
        last.set(k, y);
      }
    }
    expect(bad).toEqual([]);
  });
  it.each([0, 2, 4])('快进到交班不为旧事回响停下，但汇总里写明（第 %i 局起两局）', (from) => {
    let told = 0;
    for (let i = from; i < from + 2; i++) {
      const s = newGame(80 + i, 'm', '周');
      for (let g = 0; g < 400 && s.year < 500 && s.phase !== 'over'; g++) {
        if (s.phase === 'plan') {
          const d = fastForwardBig(s, 40, true);
          expect(d.reason).not.toContain('回响');
          told += d.rows.filter((r) => r.text.includes('旧事回响——')).length;
        }
        if (s.phase === 'cards') choose(s, 0);
        else playYear(s, STRATEGIES[0]);
      }
    }
    expect(told).toBeGreaterThanOrEqual(2); // 三组合起来仍是多于 5 次
  });
});

describe('士人家的宅院', () => {
  const live = (job: string, years = 5): GameState => {
    const s = newGame(5, 'm', '周');
    for (const m of s.members) m.birth += 1000 - s.year;
    s.year = 1000;
    Object.assign(actor(s), { birth: 970, job, jobYears: years, health: 100 });
    actor(s).talents.body = 10;
    s.assets.cash = 500 * factor(s);
    return s;
  };
  it('做士两年以上住书香宅院，做官住三进官宅，别的行当没有；住得下的人也更多', () => {
    for (const [job, house, room] of [['sishu', '书香宅院', 4], ['guan', '三进官宅', 8]] as const) {
      const s = live(job);
      expect(homeRoom(s)).toBe(0);
      settleYear(s);
      expect(s.assets.house).toBe(house);
      expect(homeRoom(s)).toBe(room);
      expect(s.ledger.some((l) => l.text.includes(house))).toBe(true);
    }
    for (const job of ['nongfu', 'tiejiang', 'liangshang', 'shuzu', 'duangong']) { const s = live(job); settleYear(s); expect(homeRoom(s), job).toBe(0); }
    const fresh = live('sishu', 0); settleYear(fresh);
    expect(homeRoom(fresh)).toBe(0);
    const away = live('guan'); away.assets.house = '异乡租屋'; away.assets.cash = 0; settleYear(away);
    expect(away.assets.house).toBe('异乡租屋');
  });
  it('后人改了行，没买下的宅院早晚守不住，买下的一直是自家的', () => {
    let kept = 0;
    for (let i = 0; i < 40; i++) {
      const s = live('nongfu'); s.rng = i * 7919 + 1; s.assets.house = '书香宅院';
      settleYear(s);
      if (s.assets.house === '书香宅院') kept++;
    }
    expect(kept).toBeGreaterThan(25); // 不会一改行就没了
    let lost = 0;
    for (let i = 0; i < 6; i++) {
      const s = live('nongfu'); s.rng = i * 104729 + 3; s.assets.house = '书香宅院';
      const own = live('nongfu'); own.rng = s.rng; own.assets.house = '书香宅院'; own.assets.houseOwned = true;
      for (let y = 0; y < 150 && s.assets.house === '书香宅院'; y++) { for (const g of [s, own]) { for (const m of g.members) m.birth += 1000 - g.year; g.year = 1000; g.phase = 'plan'; actor(g).job = 'nongfu'; actor(g).health = 100; actor(g).birth = 970; g.assets.debt = 0; settleYear(g); } }
      if (s.assets.house !== '书香宅院') lost++;
      expect(own.assets.house).toBe('书香宅院');
    }
    expect(lost).toBeGreaterThanOrEqual(5);
  });
  it('只有士人家买得到，做官的才买得到三进官宅', () => {
    const names = (job: string): string[] => houseCatalog(live(job)).map((h) => h.name);
    expect(names('nongfu')).not.toContain('书香宅院');
    expect(names('sishu')).toContain('书香宅院');
    expect(names('sishu')).not.toContain('三进官宅');
    expect(names('guan')).toContain('三进官宅');
  });
});
