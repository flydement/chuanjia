import { NaturalList } from './NaturalList';
import { AFFAIR_SERVANTS, affairCost, affairHouse, affairOf, affairOpen, ASK_TEXT, askOf, housePriceOf, leakChance, SHOP_EARN, tieMate, tieOf, tieUpkeep } from '../engine/affair';
import { affairHealth } from '../engine/affairlife';
import { affairMove, affairServant, bringHome, bringWhy, cureAffair, doctorCost, endTie, MEET_LEAK, meetTie, OUTING_LEAK, quitAffair, tieWhy, VILLA_COST, villaAct, villaWhy, visitAffair, type VillaAct } from '../engine/game';
import { actor, byId, factor } from '../engine/state';
import type { GameState } from '../engine/types';
import { yearName } from '../engine/world';
import { money } from './format';
import { Bar } from './HomeTab';
import type { Modal, Run } from './types';

/** 别院页签下面的一栏：住进去以后能做的事，都放在画面底下 */
export function VillaPanel({ s, id, run, open }: { s: GameState; id: string; run: Run; open: (m: Modal) => void }) {
  const x = affairOf(s, id);
  const busy = s.phase !== 'plan' || s.ap < 1;
  if (!x || x.id !== id) {
    const t = tieOf(s, id);
    const m = byId(s, id);
    if (!t || !m) return null;
    const own = [t.a, t.b].includes(actor(s).id);
    const why = tieWhy(s, id);
    return (
      <section className="panel p-villa" aria-label="别院里能做的事">
        <p className="p-item-d">{tieMate(s, id)?.name}把{m.name}安置在这里，每年花 {money(tieUpkeep(s), s.year)}。</p>
        <div className="p-row">
          {own && <button type="button" className="p-btn" disabled={!!why} onClick={() => run((g) => meetTie(g, id))}>见一面 · 1月{t.known ? '' : `（${Math.round(MEET_LEAK * 100)}% 当场传开）`}</button>}
          <button type="button" className="p-btn" onClick={() => open(`kin:${id}`)}>看近况</button>
          <button type="button" className="p-btn ghost" disabled={!!why} onClick={() => run((g) => endTie(g, id))}>断了 · 1月</button>
        </div>
      </section>
    );
  }
  const ask = askOf(s, x);
  const act = (k: VillaAct, label: string, note: string) => {
    const no = villaWhy(s, id, k);
    return <button type="button" className={`p-btn p-villa-act ${ask === k ? 'want' : ''}`} disabled={!!no} onClick={() => run((g) => villaAct(g, id, k))}><b>{label}{VILLA_COST[k] > 0 && `（${money(VILLA_COST[k] * factor(s), s.year)}）`}</b><small>{no ?? note}</small></button>;
  };
  const bring = bringWhy(s, id);
  const lv = x.house + 1;
  const cost = lv <= 2 ? housePriceOf(s, lv) - housePriceOf(s, x.house) * 0.6 : 0;
  return (
    <section className="panel p-villa" aria-label="别院里能做的事">
      <Bar label="情分" value={x.bond ?? 55} max={100} text={`${Math.round(x.bond ?? 55)}`} tone={(x.bond ?? 55) >= 40 ? 'ok' : 'warn'} />
      <Bar label="健康" value={affairHealth(x)} max={100} text={`${Math.round(affairHealth(x))}`} tone={affairHealth(x) >= 40 ? 'ok' : 'warn'} />
      {x.ill && <button type="button" className="p-btn" disabled={s.phase !== 'plan' || s.assets.cash < doctorCost(s)} onClick={() => run((g) => cureAffair(g, id))}>{x.name}病着，请大夫（{money(doctorCost(s), s.year)}）</button>}
      <p className="p-item-d">每年花 {money(affairCost(s, x), s.year)}{x.known ? '' : `；今年走漏的几率约 ${Math.round(leakChance(s, x) * 100)}%`}。{ask ? <b>{x.name}{ASK_TEXT[ask]}。</b> : '今年的心愿已经遂了。'}</p>
      <div className="p-villa-acts">
        <button type="button" className={`p-btn p-villa-act ${ask === 'visit' ? 'want' : ''}`} disabled={busy} onClick={() => run((g) => visitAffair(g, id))}><b>去住一阵 · 1月</b><small>情分 +14</small></button>
        {act('outing', '出城同游 · 1月', `情分 +18${x.known ? '' : `，${Math.round(OUTING_LEAK * 100)}% 当场撞见熟人`}`)}
        {act('gift', '送东西', '情分 +6，不花月份，一年一回')}
        {act('teach', '教孩子念书 · 1月', '学问 +1 年，情分 +5')}
        {act('shop', '盘间小铺', `一年抵 ${money(SHOP_EARN * factor(s), s.year)} 开销，走漏几率 +3%`)}
        {lv <= 2 && <button type="button" className={`p-btn p-villa-act ${ask === 'house' ? 'want' : ''}`} disabled={s.phase !== 'plan' || !affairOpen(s.year) || s.assets.cash < cost} onClick={() => run((g) => affairMove(g, lv, id))}><b>换{affairHouse(lv, s.year)}（{money(cost, s.year)}）</b><small>{!affairOpen(s.year) ? '这些年不许私下买房' : s.assets.cash < cost ? '现钱不够' : '更隐蔽，也住得宽敞'}</small></button>}
      </div>
      <div className="p-row">
        <button type="button" className="p-btn" disabled={s.phase !== 'plan' || !affairOpen(s.year) || x.servants >= AFFAIR_SERVANTS} onClick={() => run((g) => affairServant(g, 1, id))}>添家仆</button>
        <button type="button" className="p-btn" disabled={s.phase !== 'plan' || !x.servants} onClick={() => run((g) => affairServant(g, -1, id))}>辞家仆（{x.servants}）</button>
        <button type="button" className="p-btn" disabled={busy || !!bring} onClick={() => run((g) => bringHome(g, id))}>{bring ?? '接进门 · 1月'}</button>
        <button type="button" className="p-btn ghost" disabled={busy} onClick={() => run((g) => quitAffair(g, id))}>断了往来 · 1月（{money(8 * factor(s), s.year)}）</button>
      </div>
      <NaturalList s={s} run={run} mum={id} />
      {(x.log?.length ?? 0) > 0 && <ul className="p-villa-log" aria-label="那边这些年">{[...x.log!].reverse().slice(0, 4).map(([y, t], i) => <li key={i}><i>{yearName(y)}</i>{t}</li>)}</ul>}
    </section>
  );
}
