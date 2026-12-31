import { describe, expect, it } from 'vitest';
import { CARDS } from '../src/engine/events';
import { canTakeIn, descendants, siblings, spouseNow } from '../src/engine/cards_era';
import { resolveCard } from '../src/engine/game';
import { newGame } from './helper';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { actor, ageOf, minors } from '../src/engine/state';
import type { Card, GameState } from '../src/engine/types';

/** 文案里提到的人，必须在家里真有：称谓关键词 → 当前家庭是否满足 */
const RULES: { name: string; re: RegExp; ok: (s: GameState) => boolean; skip?: (c: Card) => boolean }[] = [
  { name: '配偶', re: /丈夫|妻子|老伴|婆婆|夫妻|两口子|另一半/, ok: (s) => !!spouseNow(s) },
  { name: '兄弟姐妹', re: /兄弟|姐妹|嫂子|哥哥|姐姐|弟弟|妹妹/, ok: (s) => siblings(s).length > 0 },
  { name: '儿子', re: /儿子|嗣子/, ok: (s) => descendants(s).some((m) => m.sex === 'm'), skip: (c) => c.kind === 'echo' || c.id.endsWith('_neighbor') },
  { name: '女儿', re: /女儿|嗣女/, ok: (s) => descendants(s).some((m) => m.sex === 'f'), skip: (c) => c.kind === 'echo' || c.id.endsWith('_neighbor') },
  // 孩子：家里至少有一个未成年人，或有自己的子女（领养卡、回响卡、邻居卡里的“孩子”是别人家的/被领养的，不查）
  { name: '孩子', re: /孩子/, ok: (s) => minors(s).length > 0 || descendants(s).length > 0, skip: (c) => c.kind === 'adopt' || c.kind === 'echo' || c.id.endsWith('_neighbor') || c.id === 'ec_1850s_wetnurse' || c.id === 'ec_1860s_orphan_bowl' || c.id === 'a_reunion' || c.id === 'g_help' || c.id === 'g_fire' },
  // “送/教/带/供孩子”“你家孩子”“孩子大了”这类说的是自己的孩子，必须是自己的子女、孙辈
  { name: '自己的孩子', re: /(送|教|带|供|护着|给|让|劝)孩子|你家(的)?孩子|你们(家)?的孩子|孩子(大|还小|要)/, ok: (s) => descendants(s).length > 0, skip: (c) => c.kind === 'adopt' || c.kind === 'echo' || c.id === 'ec_1850s_wetnurse' || c.id === 'ec_1860s_orphan_bowl' || c.id.endsWith('_neighbor') || c.id === 'g_help' || c.id === 'g_fire' },
];

/** 别人家的孩子（街上的孩子们、邻居家孩子）不算家里人 */
const textOf = (c: Card): string => [c.title, c.text, ...c.options.flatMap((o) => [o.label, o.r ?? '', o.luck?.good.r ?? '', o.luck?.bad.r ?? ''])].join('｜').replace(/(街上|村里|邻居家?|街坊家?|别人家?|同乡)的?孩子/g, '');

function violations(s: GameState, pool: Card[]): string[] {
  const out: string[] = [];
  for (const c of pool) {
    const t = textOf(c);
    for (const r of RULES) if (r.re.test(t) && !r.skip?.(c) && !r.ok(s)) out.push(`${s.year} ${c.id}「${r.name}」${t.match(r.re)![0]} @${ageOf(s, actor(s))}岁${actor(s).sex}`);
  }
  return out;
}

describe('卡片的出场条件与文案一致', () => {
  // 共 30 局，分六组跑，免得机器忙时单条测试超时
  it.each([0, 5, 10, 15, 20, 25])('随机 30 局（第 %i 局起的 5 局），每年所有可抽到的卡：文案提到的人家里都有', (from) => {
    const bad = new Map<string, string>();
    let scanned = 0;
    for (let i = from; i < from + 5; i++) {
      const st = STRATEGIES[i % STRATEGIES.length];
      const s = newGame(7000 + i, i % 2 ? 'f' : 'm');
      for (let g = 0; s.phase !== 'over' && g < 1000; g++) {
        if (s.phase === 'plan') {
          const pool = CARDS.filter((c) => c.when(s)).map((c) => resolveCard(s, c));
          scanned += pool.length;
          for (const v of violations(s, pool)) bad.set(v.replace(/^\d+ /, '').replace(/ @.*/, ''), v);
          for (const c of pool) if (/[{}]/.test(textOf(c))) bad.set(`${c.id} 没填上的名字`, `${s.year} ${c.id} 没填上的名字`);
          // 领养类卡出现的前提
          for (const c of pool) if (c.kind === 'adopt' && c.options.some((o) => o.fx.adopt)) expect(canTakeIn(s), `${s.year} ${c.id}`).toBe(true);
        }
        playYear(s, st);
      }
    }
    expect(scanned).toBeGreaterThan(10000 / 6);
    expect(Array.from(bad.values())).toEqual([]);
  });

  it('不带家人的开局（未婚、只有一个弟妹）：不出带配偶、子女、兄弟的卡', () => {
    for (const sex of ['m', 'f'] as const) {
      const s = newGame(1, sex);
      for (let y = 1840; y <= 1860; y += 4) {
        s.year = y;
        for (const c of CARDS.filter((x) => x.when(s))) {
          expect(c.id.startsWith('f_doubt') || c.id === 'f_widow' || c.id === 'ec_2010s_second_child', c.id).toBe(false);
        }
      }
    }
  });

  it('婚事/兄弟/配偶类卡按条件出场', () => {
    const s = newGame(3, 'f');
    s.year = 1850;
    s.members.forEach((m) => { if (m.id !== s.headId) m.birth = 1845; });
    s.members.find((m) => m.id === s.headId)!.birth = 1825;
    const ids = (): string[] => CARDS.filter((c) => c.when(s)).map((c) => c.id);
    expect(ids()).toContain('f_zhaoxu');
    expect(ids()).not.toContain('f_widow');
    expect(ids()).not.toContain('m_brothers');
    const sib = s.members.find((m) => m.id !== s.headId)!;
    sib.sex = 'm';
    sib.birth = s.year - 20;
    expect(ids()).toContain('m_brothers');
    sib.away = true;
    expect(ids()).not.toContain('m_brothers');
  });
});
