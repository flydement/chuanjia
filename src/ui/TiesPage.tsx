import { useState } from 'react';
import { affairsOf, naturalsOf, TIE_COST, tieKind, tieLeak, tiesOf, tieTitle, tieUpkeep } from '../engine/affair';
import { courtChance, courtKin } from '../engine/game';
import { relationLabel } from '../engine/relations';
import { actor, ageOf, alive, byId } from '../engine/state';
import type { GameState, Member } from '../engine/types';
import { yearName } from '../engine/world';
import { AffairBox } from './AffairBox';
import { money } from './format';
import { PortraitFrame } from './PortraitFrame';
import { TieActs } from './TieBox';
import type { Modal, Run } from './types';

const FOLD = 6;
/** 当家 → 私情：正在来往的、能来往的、外头的家，都在这一页 */
export function TiesPage({ s, run, open, toKids }: { s: GameState; run: Run; open: (m: Modal) => void; toKids: () => void }) {
  const [all, setAll] = useState(false);
  const a = actor(s);
  const ties = tiesOf(s).flatMap((t) => { const x = byId(s, t.a), y = byId(s, t.b); return x?.alive && y?.alive ? [{ t, x, y }] : []; });
  const mine = (id: string): boolean => id === a.id;
  ties.sort((p, q) => Number(mine(q.t.a) || mine(q.t.b)) - Number(mine(p.t.a) || mine(p.t.b)));
  const can = alive(s).flatMap((m) => { const kind = tieKind(s, m); return kind ? [{ m, kind }] : []; }).sort((p, q) => Number(p.m.away) - Number(q.m.away) || q.m.birth - p.m.birth);
  const no = s.phase !== 'plan' ? '现在不能行动' : s.ap < 1 ? '今年的月份用完了' : null;
  const kids = naturalsOf(s).length;
  const face = (m: Member, size: 'sm' = 'sm') => <PortraitFrame sex={m.sex} age={ageOf(s, m)} year={s.year} name={m.name} size={size} usePortrait={false} seed={m.id} />;
  return (
    <div className="p-ties">
      <h3 className="p-h3">私情 · 来往 {ties.length} 桩，外头 {affairsOf(s).length} 处</h3>
      {no && <p className="p-empty">{no}。</p>}
      <p className="p-empty">试探、见面、了断各花一个月。牵扯的人越多，处处都越容易传开。</p>

      <section aria-label="正在来往">
        <h4 className="p-h4">正在来往<small>{ties.length}桩</small></h4>
        {!ties.length && <p className="p-empty">眼下没有。</p>}
        {ties.map(({ t, x, y }) => {
          const own = mine(x.id) || mine(y.id);
          const o = mine(x.id) ? y : x;
          return (
            <div key={`${t.a}-${t.b}`} className="p-item">
              <div className="p-tie-two">{[x, y].map((m) => (
                <button key={m.id} type="button" className="p-out p-out-btn" aria-label={`${m.name}，看近况`} disabled={mine(m.id)} onClick={() => open(`kin:${m.id}`)}>
                  {face(m)}<span><b>{m.name}</b><small>{mine(m.id) ? '当家人' : relationLabel(s, m)} · {ageOf(s, m)} 岁{mine(m.id) ? '' : ' ▸'}</small></span>
                </button>
              ))}</div>
              <div className="p-item-h"><span className="p-chip">{tieTitle(t.kind, x, y)}</span><span className="p-chip">{t.known ? `${yearName(t.known)}传开了` : `每年约 ${Math.round(tieLeak(t, s) * 100)}% 传开`}</span></div>
              <p className="p-item-d">{yearName(t.since)}起来往{own ? '' : '，是家里别人的事'}。{t.house ? `在城外另有住处，每年花 ${money(tieUpkeep(s), s.year)}。` : ''}</p>
              <TieActs s={s} m={o} run={run} page />
            </div>
          );
        })}
      </section>

      <section aria-label="可以私下来往">
        <h4 className="p-h4">可以私下来往<small>{can.length}人 · 约 {Math.round(courtChance(s) * 100)}% 愿意</small></h4>
        <p className="p-empty">{can.length ? '只列成年的。点人看近况，点右边去试探。被拒绝，名声 −2。' : '眼下没有合适的人。'}</p>
        <ul className="p-cards">{(all ? can : can.slice(0, FOLD)).map(({ m, kind }) => (
          <li key={m.id} className="p-item p-tie-can">
            <button type="button" className="p-out p-out-btn" aria-label={`${m.name}，看近况`} onClick={() => open(`kin:${m.id}`)}>
              {face(m)}<span><b>{m.name}</b><small>{relationLabel(s, m)} · {ageOf(s, m)} 岁{m.away ? ' · 在外' : ''}</small><small>{tieTitle(kind, a, m)}，传开{kind === 'blood' ? '就名誉扫地' : `名声 −${TIE_COST[kind][0]}`}</small></span>
            </button>
            <button type="button" className="p-btn" aria-label={`试探${m.name}`} disabled={!!no} title={no ?? ''} onClick={() => run((g) => courtKin(g, m.id))}>试探<br />1月</button>
          </li>
        ))}</ul>
        {can.length > FOLD && <button type="button" className="p-btn ghost" onClick={() => setAll(!all)}>{all ? '收起' : `还有 ${can.length - FOLD} 人`}</button>}
      </section>

      <AffairBox s={s} run={run} open={open} />
      {kids > 0 && <button type="button" className="p-btn" onClick={toKids}>没上家谱的孩子 {kids} 个 ▸</button>}
    </div>
  );
}
