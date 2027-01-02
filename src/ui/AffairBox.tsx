import { AFFAIR_MAX, AFFAIR_SERVANTS, affairCost, affairsOf, LEAK_MORE, leakAny, affairHouse, affairOpen, affairWord, housePriceOf, leakChance, looksWord, naturalsOf, pickPrice, TEMPERS } from '../engine/affair';
import { affairMove, affairServant, affairWhy, bringHome, bringWhy, enrolNatural, enrolWhy, meetAffair, quitAffair, startAffair } from '../engine/game';
import { actor, byId, factor } from '../engine/state';
import type { GameState } from '../engine/types';
import { yearName } from '../engine/world';
import { money } from './format';
import { PortraitFrame } from './PortraitFrame';
import type { Modal, Run } from './types';

/** 外头的家：安置、宅院、家仆、私生子女 */
export function AffairBox({ s, run, open }: { s: GameState; run: Run; open: (m: Modal) => void }) {
  const picks = s.affairPicks?.year === s.year && s.affairPicks.by === actor(s).id ? s.affairPicks.list : [];
  const list = affairsOf(s);
  const kids = naturalsOf(s);
  const why = affairWhy(s);
  const busy = s.phase !== 'plan' || s.ap < 1;
  return (
    <section aria-label="外头的家">
      <h3 className="p-h3">外头的家</h3>
      {list.length > 1 && <p className="p-empty">外头共 {list.length} 处，每年花 {money(list.reduce((n, x) => n + affairCost(s, x), 0), s.year)}{list.some((x) => !x.known) ? `；今年至少走漏一处的几率约 ${Math.round(leakAny(s) * 100)}%` : ''}。</p>}
      {list.map((x) => (
        <div className="p-item" key={x.id}>
          <button type="button" className="p-out p-out-btn" aria-label={`${x.name}，看近况`} onClick={() => open(`out:${x.id}`)}>
            <PortraitFrame sex={x.sex} age={s.year - x.birth} year={s.year} name={x.name} size="sm" usePortrait={false} seed={x.id} />
            <span><b>{x.name}</b><small>{s.year - x.birth} 岁{x.temper && ` · ${x.temper}`} · 情分 {Math.round(x.bond ?? 55)} ▸</small></span>
          </button>
          <div className="p-item-h"><span className="p-chip">{x.known ? `${yearName(x.known)}起家里都知道` : '家里还不知道'}</span></div>
          <p className="p-item-d">住在{affairHouse(x.house, s.year)}，{x.servants ? `有 ${x.servants} 位家仆` : '没有家仆'}。每年花 {money(affairCost(s, x), s.year)}{x.known ? '' : `；今年走漏风声的几率约 ${Math.round(leakChance(s, x) * 100)}%`}。</p>
          <div className="p-row">
            {[1, 2].filter((lv) => lv > x.house).map((lv) => {
              const cost = housePriceOf(s, lv) - housePriceOf(s, x.house) * 0.6;
              return <button key={lv} type="button" className="p-btn" disabled={s.phase !== 'plan' || !affairOpen(s.year) || s.assets.cash < cost} onClick={() => run((g) => affairMove(g, lv, x.id))}>置{affairHouse(lv, s.year)}（{money(cost, s.year)}）</button>;
            })}
            <button type="button" className="p-btn" disabled={s.phase !== 'plan' || !affairOpen(s.year) || x.servants >= AFFAIR_SERVANTS} onClick={() => run((g) => affairServant(g, 1, x.id))}>添一位家仆</button>
            <button type="button" className="p-btn ghost" disabled={s.phase !== 'plan' || !x.servants} onClick={() => run((g) => affairServant(g, -1, x.id))}>辞一位家仆</button>
          </div>
          <p className="p-empty">自家宅院比租屋隐蔽；有家仆照看，孩子少夭折、多读书，可人多嘴也杂。</p>
          <div className="p-row">
            <button type="button" className="p-btn" disabled={busy || !!bringWhy(s, x.id)} onClick={() => run((g) => bringHome(g, x.id))}>{bringWhy(s, x.id) ?? '接进门 · 1月'}</button>
            <button type="button" className="p-btn ghost" disabled={busy} onClick={() => run((g) => quitAffair(g, x.id))}>断了往来 · 1月（{money(8 * factor(s), s.year)}）</button>
          </div>
        </div>
      ))}
      {list.length < AFFAIR_MAX && (
        <>
          <p className="p-empty">在外头养一位{affairWord(s.year)}。年年要花钱，伤夫妻情分；被家里知道了，名声和门第都要掉。{list.length > 0 ? `最多安置 ${AFFAIR_MAX} 处。每多一处，处处走漏的几率都加 ${Math.round(LEAK_MORE * 100)}%；几处的人碰了面会闹，传开一处还会牵出别处，名声掉得更多。` : ''}</p>
          {!picks.length && <button type="button" className="p-btn" disabled={!!why} onClick={() => run(meetAffair)}>{why ?? (list.length ? '再托人引见三位（不花月份）' : '托人引见三位（不花月份）')}</button>}
          {picks.length > 0 && (
            <ul className="p-cards">{picks.map((p) => (
              <li key={p.id} className="p-item p-out">
                <PortraitFrame sex={p.sex} age={s.year - p.birth} year={s.year} name={p.name} size="sm" usePortrait={false} seed={p.id} />
                <div>
                  <div className="p-item-h"><b>{p.name}</b><span className="p-chip">{s.year - p.birth} 岁 · {p.temper}</span></div>
                  <p className="p-item-d">{looksWord(p.looks)}。{TEMPERS[p.temper]}。</p>
                  <button type="button" className="p-btn" disabled={!!why || s.assets.cash < pickPrice(s, p.looks)} onClick={() => run((g) => startAffair(g, p.id))}>{why ?? `安置${p.name} · 1月（${money(pickPrice(s, p.looks), s.year)}）`}</button>
                </div>
              </li>
            ))}</ul>
          )}
        </>
      )}
      {kids.length > 0 && (
        <>
          <h4 className="p-h4">没上家谱的孩子</h4>
          <ul className="p-cards">{kids.map((n) => {
            const no = enrolWhy(s, n);
            return (
              <li key={n.id} className="p-item">
                <div className="p-item-h"><b>{byId(s, n.dad)?.name}的{n.sex === 'm' ? '儿子' : '女儿'}</b><span className="p-chip">{s.year - n.birth} 岁</span></div>
                <div className="p-row"><button type="button" className="p-btn" onClick={() => open(`out:${n.id}`)}>看看孩子</button><button type="button" className="p-btn" disabled={!!no} onClick={() => run((g) => enrolNatural(g, n.id))}>{no ?? '接回家，写进家谱 · 1月'}</button></div>
              </li>
            );
          })}</ul>
          <p className="p-empty">认回来会掉些名声，也伤夫妻情分。不认，长大了也许会自己找上门。</p>
        </>
      )}
    </section>
  );
}
