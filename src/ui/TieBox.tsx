import { TIE_COST, tieTitle, tieKind, naturalsOf, tieBreak, tieHouseCost, tieLeak, tieMate, tieOf, tieUpkeep } from '../engine/affair';
import { courtChance, courtKin, MEET_LEAK, meetTie, endTie, houseTie, tieHouseWhy, tieWedWhy, tieWhy, wedTie } from '../engine/game';
import { actor } from '../engine/state';
import type { GameState, Member } from '../engine/types';
import { yearName } from '../engine/world';
import { money } from './format';
import type { Run } from './types';

/** 一桩私情能做的事：近况卡和“私情”页共用 */
export function TieActs({ s, m, run, page }: { s: GameState; m: Member; run: Run; page?: boolean }) {
  const t = tieOf(s, m.id);
  if (!t) return null;
  const btn = page ? 'p-btn' : 'm-btn';
  const own = [t.a, t.b].includes(actor(s).id);
  const why = tieWhy(s, m.id);
  const nh = tieHouseWhy(s, m.id);
  const no = tieWedWhy(s, m.id);
  return (
      <div className={page ? 'p-row' : 'm-row'}>
        {own && m.id !== actor(s).id && <button type="button" className={btn} disabled={!!why} title={why ?? ''} onClick={() => run((g) => meetTie(g, m.id))}>见一面 · 1月{t.known ? '' : `（${Math.round(MEET_LEAK * 100)}% 当场传开）`}</button>}
        <button type="button" className={btn} disabled={!!why} title={why ?? ''} onClick={() => run((g) => endTie(g, m.id))}>{own ? '下决心断了' : `劝他们断了（约 ${Math.round(tieBreak(s) * 100)}%）`} · 1月</button>
        {!t.house && <button type="button" className={btn} disabled={!!nh} title={nh ?? ''} onClick={() => run((g) => houseTie(g, m.id))}>{nh && nh !== why ? nh : `在城外另置宅院 · 1月（${money(tieHouseCost(s), s.year)}）`}</button>}
        <button type="button" className={btn} disabled={!!no} title={no ?? ''} onClick={() => run((g) => wedTie(g, m.id))}>{no && no !== why ? no : own ? '结为夫妻 · 1月' : '成全他们成亲 · 1月'}</button>
      </div>
  );
}

/** 近况卡里的“私下来往”：没有成亲的两个人 */
export function TieBox({ s, m, run }: { s: GameState; m: Member; run: Run }) {
  const t = tieOf(s, m.id);
  const o = tieMate(s, m.id);
  const kind = tieKind(s, m);
  if (kind) {
    const no = s.phase !== 'plan' ? '现在不能行动' : s.ap < 1 ? '今年的月份用完了' : null;
    return (
      <div className="m-note">
        <button type="button" className="m-btn" disabled={!!no} title={no ?? ''} onClick={() => run((g) => courtKin(g, m.id))}>私下来往 · 1月（约 {Math.round(courtChance(s) * 100)}% 愿意）</button>
        <p>算作{tieTitle(kind, actor(s), m)}。{kind === 'blood' ? '传开就名誉扫地' : `传开名声 −${TIE_COST[kind][0]}`}；被拒名声 −2。牵扯越多，越容易传开。</p>
      </div>
    );
  }
  if (!t || !o || !m.alive) return null;
  const kids = naturalsOf(s).filter((n) => [n.mum, n.dad].every((p) => p === t.a || p === t.b));
  return (
    <div className="m-note">
      <h3>{tieTitle(t.kind, m, o)}</h3>
      <p>{m.name}和{o.name}私下来往，没有成亲。{t.known ? `${yearName(t.known)}传开了，名声年年可能再掉。` : `外人还不知道，每年约 ${Math.round(tieLeak(t, s) * 100)}% 的几率传开，到时${t.kind === 'blood' ? '名誉扫地' : '名声大跌'}。`}{t.house && `在城外另有住处，每年花 ${money(tieUpkeep(s), s.year)}。`}</p>
      {kids.length > 0 && <p>两人有 {kids.length} 个孩子（{kids.map((n) => `${n.name ?? (n.sex === 'm' ? '儿子' : '女儿')} ${s.year - n.birth} 岁`).join('、')}），算私生子女，还没有上家谱。在“当家 → 家里人”最下面可以供他们念书，也可以接回来。</p>}
      <TieActs s={s} m={m} run={run} />
    </div>
  );
}
