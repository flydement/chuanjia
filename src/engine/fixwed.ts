import { byId, spouseOf } from './state';
import type { GameState, Member } from './types';

/** 以前成亲后还能从“打听”里再娶一位，原配就成了“前妻”。读旧存档时把原配的名分还回来 */
export function fixDoubleWed(s: GameState): void {
  const lost = s.members.filter((m) => {
    const sp = m.alive && m.inLaw && !m.away && !m.concubine && !m.rewed ? spouseOf(s, m) : undefined;
    return !!sp && sp.spouseId !== m.id;
  });
  for (const first of lost) {
    const sp = spouseOf(s, first)!;
    if (first.concubine || first.away || sp.spouseId === first.id) continue;
    const extra: Member[] = [byId(s, sp.spouseId), ...lost].filter((m): m is Member => !!m?.alive && m.id !== first.id && m.spouseId === sp.id && !m.away && !m.concubine);
    sp.spouseId = first.id;
    for (const m of extra) {
      // 1950 年以前后来的那位算妾，一家人都还在；之后没有这个名分，只能分开
      if (m.sex === 'f' && s.year < 1950) m.concubine = true;
      else { m.rewed = s.year; m.away = true; if (s.regentId === m.id) s.regentId = null; }
    }
    s.ledger.push({ year: s.year, text: `${first.name}仍是${sp.name}的${first.sex === 'f' ? '正室' : '丈夫'}${extra.length ? `，后来的${extra.map((m) => m.name).join('、')}${extra[0].concubine ? '算作妾' : '离开了家'}` : ''}。` });
  }
}
