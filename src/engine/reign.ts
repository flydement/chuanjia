import { vowText } from './vows';
import { jobTitle } from './exam';
import { HOOKED } from './fun';
import { ageOf, head, placeOf, wealth } from './state';
import type { GameState, Member, Reign, ReignMark } from './types';
import { jobById } from './world';

/** 历代当家人：接手、交班各记一笔，后人给一句评语 */
const works = (s: GameState): number => Object.values(s.assets.works ?? {}).reduce((a, b) => a + (b ?? 0), 0);
export const markOf = (s: GameState): ReignMark => ({ id: s.headId, year: s.year, w: wealth(s), rep: s.rep, works: works(s) });

const HAND = /^(.+?)把家交给了(.+?)。$/;
/** 旧存档没有这份记录：从传家簿里把名字和年份补出来，当时的家底查不到就空着 */
export function ensureReigns(s: GameState): void {
  if (!s.reigns) {
    const book = s.oldBooks?.length ?? 0;
    s.reigns = [];
    let from = s.startYear && !book ? s.startYear : s.ledger[0]?.year ?? s.year;
    let gen = 1;
    for (const l of s.ledger) {
      const m = l.big ? HAND.exec(l.text) : null;
      if (!m) continue;
      s.reigns.push({ name: m[1], gen, from, to: l.year, book });
      from = l.year;
      gen = l.gen ?? gen;
    }
  }
  if (s.mark?.id !== s.headId) s.mark = { id: s.headId, year: s.headStartYear };
}

/** 一句评语和缘由，由重到轻只取一条 */
export function judge(r: Pick<Reign, 'from' | 'to' | 'w0' | 'w1' | 'rep0' | 'rep1' | 'works' | 'kids' | 'moved' | 'calm' | 'vow' | 'vowDone'>, m: Member, diedAt?: number): [string, string] {
  const years = r.to - r.from;
  const [w0, w1] = [r.w0, r.w1];
  if (r.moved) return ['开基立业', `${r.calm ? '举家迁到' : '逃难到'}${r.moved}，重新立起了这个家`];
  if (w0 !== undefined && w1 !== undefined && w0 > 40 && w1 < w0 * 0.4) return (m.habit ?? 0) >= HOOKED ? ['浪荡败家', '家底大半败在了外头'] : ['家道中落', '接手时的家底，只剩下不到四成'];
  if ((m.deg?.lv ?? 0) >= 3) return ['金榜题名', '考中了进士，全族脸上有光'];
  if (m.job === 'guan' && (m.post ?? 0) >= 2) return ['光耀门楣', `官做到了${jobTitle(m)}`];
  if ((r.works ?? 0) >= 2) return ['积德行善', `替族里办了 ${r.works} 回大事`];
  if (r.rep0 !== undefined && r.rep1 !== undefined && r.rep1 <= r.rep0 - 25) return ['声名受损', '家里的名声掉了一大截'];
  if (w0 !== undefined && w1 !== undefined && w1 >= Math.max(w0, 20) * 2) return ['兴家立业', '家底翻了一番还多'];
  if (r.vowDone) return ['得偿所愿', `了却了平生所愿：${r.vow}`];
  if ((r.kids ?? 0) >= 6) return ['人丁兴旺', `养育了 ${r.kids} 个儿女`];
  if (years < 6) return diedAt !== undefined && diedAt < 45 ? ['英年早逝', '当家没几年就走了'] : ['当家日浅', '没当几年家，就交给了后人'];
  if (years >= 30) return ['长年掌家', `一肩挑了 ${years} 年`];
  if ((m.deg?.lv ?? 0) >= 1) return ['读书有成', '考取了功名'];
  return ['守成持家', '不声不响，把家守了下来'];
}

/** 交班、终局时，给这位当家人记上一笔 */
export function closeReign(s: GameState): Reign {
  ensureReigns(s);
  const m = head(s);
  const k = s.mark!;
  const book = s.oldBooks?.length ?? 0;
  const r: Reign = {
    name: m.name, sex: m.sex, gen: s.gen, book, from: k.year, to: s.year, job: m.job ? (m.job === 'guan' ? jobTitle(m) : jobById(m.job)?.name) : undefined,
    w0: k.w, w1: wealth(s), rep0: k.rep, rep1: s.rep, kids: s.members.filter((x) => x.parents.includes(m.id)).length,
    works: k.works === undefined ? undefined : Math.max(0, works(s) - k.works), moved: k.moved ? placeOf(s) : undefined, calm: k.calm,
    vow: s.vow ? vowText(s, s.vow) : undefined, vowDone: !!s.vow?.done,
  };
  [r.word, r.why] = judge(r, m, m.alive ? undefined : ageOf(s, m));
  s.reigns!.push(r);
  return r;
}
export const currentReign = (s: GameState): { from: number; w0?: number } => (s.mark?.id === s.headId ? { from: s.mark.year, w0: s.mark.w } : { from: s.headStartYear });
