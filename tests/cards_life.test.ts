import { describe, expect, it } from 'vitest';
import { CARD_GAP, cardKey, choose, curCard, freshness, luckChance, resolveCard } from '../src/engine/game';
import { newGame } from './helper';
import { cardById } from '../src/engine/events';
import { GEN_ALTS, LIFE_CARDS } from '../src/engine/cards_life';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { head, home, makeMember } from '../src/engine/state';
import { relationLabel } from '../src/engine/relations';
import { checkInvariants } from '../scripts/invariants';
import type { GameState, Member } from '../src/engine/types';

function family(seed = 1): { s: GameState; son: Member } {
  const s = newGame(seed, 'm', '周');
  const h = head(s);
  h.birth = s.year - 45;
  const w = makeMember(s, { sex: 'f', name: '宋玉兰', birth: s.year - 44, spouseId: h.id, inLaw: true });
  h.spouseId = w.id;
  s.marriage = '娶妻';
  s.everMarried = true;
  const son = makeMember(s, { sex: 'm', name: '周小川', birth: s.year - 22, parents: [h.id, w.id], job: 'xutu' });
  s.members = [h, w, son];
  s.assets.cash = 100;
  return { s, son };
}
const show = (s: GameState, id: string): void => { s.phase = 'cards'; s.cur = id; s.queue = ['g_sick']; };

describe('家事卡', () => {
  it('写法：2–3 个选项，每种结局都有话说；年代说法与选项对得上；带运气的不是稳赚', () => {
    for (const c of LIFE_CARDS) {
      expect(c.options.length, c.id).toBeGreaterThanOrEqual(2);
      expect(c.options.length, c.id).toBeLessThanOrEqual(3);
      for (const o of c.options) for (const r of o.luck ? [o.luck.good.r, o.luck.bad.r] : [o.r]) expect(r, `${c.id} ${o.label}`).toBeTruthy();
      expect(/\{who\}/.test(JSON.stringify(c)) && !c.cast, c.id).toBe(false);
      expect(c.options.some((o) => (o.fx.who || o.luck?.good.fx.who || o.luck?.bad.fx.who) && !c.cast), c.id).toBe(false);
    }
    const alts = [...LIFE_CARDS.map((c) => [c.id, c.alts ?? []] as const), ...Object.entries(GEN_ALTS)];
    for (const [id, list] of alts) {
      expect(cardById(id), id).toBeTruthy();
      expect(list.map((a) => a.from), id).toEqual([...list.map((a) => a.from)].sort((a, b) => a - b));
      for (const a of list) expect((a.opts ?? []).length, id).toBeLessThanOrEqual(cardById(id)!.options.length);
    }
  });
  it('点到具体家人，效果落在那个人身上；外派会离家，家谱不乱', () => {
    const { s, son } = family();
    show(s, 'l_posting');
    const c = curCard(s)!;
    expect(c.title).toBe('周小川要被派去外地');
    expect(c.whoId).toBe(son.id);
    const t = son.talents.social;
    choose(s, 0);
    expect(son.away).toBe(true);
    expect(son.talents.social).toBe(Math.min(10, t + 1));
    expect(s.picks!.at(-1)!.text).toContain('周小川');
    expect(checkInvariants(s)).toEqual([]);
  });
  it('要点名的人已不在家，这张卡就跳过', () => {
    const { s, son } = family();
    s.phase = 'cards'; s.cur = 'g_thief'; s.queue = ['l_posting', 'g_sick'];
    son.alive = false;
    choose(s, 0);
    expect(s.cur).toBe('g_sick');
  });
  it('成不成看本事：本事高把握大，结果有成有败', () => {
    const { s, son } = family();
    show(s, 'l_venture');
    const c = curCard(s)!;
    son.talents.calc = 1;
    const low = luckChance(s, c, c.options[0].luck!);
    son.talents.calc = 10;
    expect(luckChance(s, c, c.options[0].luck!)).toBeGreaterThan(low + 0.3);
    const seen = new Set<boolean>();
    for (let i = 1; i <= 30; i++) { const g = family(i * 97).s; show(g, 'l_venture'); choose(g, 0); seen.add(g.picks![0].ok!); }
    expect(seen.size).toBe(2);
  });
});

describe('收下亲戚的孩子', () => {
  it.each([['g_help', 0, 1840], ['g_help', 0, 1995], ['ec_1850s_wetnurse', 0, 1855], ['ec_1850s_wetnurse', 1, 1855], ['a_orphan_kin', 0, 1900]] as const)('%s 第 %i 项（%i 年）：孩子真的住进家里、写进家谱', (id, opt, year) => {
    const { s } = family();
    for (const m of s.members) m.birth += year - s.year;
    s.year = year;
    expect(cardById(id)!.when(s)).toBe(true);
    const before = home(s).length;
    show(s, id);
    choose(s, opt);
    expect(home(s).length).toBe(before + 1);
    const kid = s.members.at(-1)!;
    expect(kid.origin).toBe('adopt_kin');
    expect(kid.parents).toContain(s.headId);
    expect(['嗣子', '嗣女']).toContain(relationLabel(s, kid));
    expect(s.picks!.at(-1)!.text).toContain(kid.name);
    expect(checkInvariants(s)).toEqual([]);
  });
  it('只留他们住一阵：家里不添人', () => {
    const { s } = family();
    show(s, 'g_help');
    choose(s, 1);
    expect(s.members.length).toBe(3);
  });
});

describe('抽卡不重样', () => {
  it('同一类事至少隔 12 年；各年代的模板卡算同一类；旧存档没有记录也能玩', () => {
    const { s } = family();
    show(s, 'g_wedding');
    choose(s, 0);
    s.year += CARD_GAP - 1;
    expect(freshness(s, cardById('g_wedding')!)).toBe(0);
    s.year += 1;
    expect(freshness(s, cardById('g_wedding')!)).toBeGreaterThan(0);
    expect(cardKey('1850s_price')).toBe(cardKey('1990s_price'));
    const old = JSON.parse(serializeSave(s));
    delete old.cardLog; delete old.picks;
    expect(deserializeSave(JSON.stringify(old))!.cardLog).toEqual({});
  });
  it('整局下来，任何一类事都不会反复上门', () => {
    for (let i = 0; i < 6; i++) {
      const s = newGame(8100 + i, i % 2 ? 'f' : 'm');
      for (let g = 0; g < 400 && s.phase !== 'over'; g++) playYear(s, STRATEGIES[[0, 1, 5, 6, 7, 2][i]]);
      for (const [k, [, n]] of Object.entries(s.cardLog!)) expect(n, k).toBeLessThanOrEqual(10);
    }
  });
  it('认下婚约以后，不会再有人拿着同一纸旧约上门', () => {
    const { s } = family();
    s.flags.push({ id: 'promise_kid', year: s.year - 12 });
    expect(cardById('e_promise')!.when(s)).toBe(true);
    show(s, 'e_promise');
    choose(s, 0);
    s.year += 20;
    expect(cardById('e_promise')!.when(s)).toBe(false);
  });
  it('通用卡随年代换说法', () => {
    const { s } = family();
    const at = (y: number): string => { s.year = y; return JSON.stringify(resolveCard(s, cardById('g_quarrel')!).options); };
    expect(at(1850)).toContain('族长');
    expect(at(1960)).toContain('居委会');
    expect(at(2015)).toContain('物业');
  });
});
