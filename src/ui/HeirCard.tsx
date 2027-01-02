import { useState } from 'react';
import { pawnHeirloom, sellHeirloom } from '../engine/game';
import { giveHeirloom, heirTalent, repairCost, repairHeirloom, repairWhy, wornText } from '../engine/heirloom';
import { ageOf, byId, home } from '../engine/state';
import type { GameState, Heirloom } from '../engine/types';
import { yearName } from '../engine/world';
import { money } from './format';
import type { Run } from './types';

const TALENT = { read: '读书', calc: '算账', craft: '手艺', social: '交际', body: '体质' };
/** 一件传家宝：品相、谁保管、来历，和修、当、卖 */
export function HeirCard({ s, h, run }: { s: GameState; h: Heirloom; run: Run }) {
  const [sure, setSure] = useState(false);
  const why = repairWhy(s, h);
  const keep = h.keeper ? byId(s, h.keeper) : undefined;
  const plan = s.phase === 'plan';
  const worn = (h.worn ?? 0) >= 25;
  const people = [...home(s)].sort((a, b) => Number(ageOf(s, a) >= 18) - Number(ageOf(s, b) >= 18) || a.birth - b.birth);
  return (
    <>
      <p className="p-item-m">{yearName(h.year)}入家，{h.from}传下{h.passed ? ` · 传过${h.passed}任当家人` : ''} · {wornText(h)} · 带着长{TALENT[heirTalent(h)]}</p>
      <label className="p-heir-keep">保管：
        <select value={keep?.id ?? ''} disabled={!plan} onChange={(e) => run((g) => giveHeirloom(g, h.id, e.target.value))}>
          <option value="">放在柜里</option>
          {people.map((m) => <option key={m.id} value={m.id}>{m.name}（{ageOf(s, m)}岁）</option>)}
        </select>
      </label>
      {!!h.log?.length && <details className="p-far"><summary>来历（{h.log.length}）</summary><ul className="nb-log">{[...h.log].reverse().map(([y, t], i) => <li key={i}>{yearName(y)}　{t}</li>)}</ul></details>}
      {sure ? (
        <div className="p-row">
          <span className="p-warn">卖掉“{h.name}”，名声 −3，再也换不回来。</span>
          <button type="button" className="p-btn danger" onClick={() => { run((g) => sellHeirloom(g, h.id)); setSure(false); }}>确认卖掉</button>
          <button type="button" className="p-btn" onClick={() => setSure(false)}>留着</button>
        </div>
      ) : (
        <div className="p-row">
          {worn && <button type="button" className="p-btn" disabled={!!why} onClick={() => run((g) => repairHeirloom(g, h.id))}>{why === '现钱不够' ? `现钱不够（修要 ${money(repairCost(s, h), s.year)}）` : `修好（${money(repairCost(s, h), s.year)}）`}</button>}
          <button type="button" className="p-btn ghost" disabled={!plan} onClick={() => run((g) => pawnHeirloom(g, h.id))}>当掉，日后可赎</button>
          <button type="button" className="p-btn ghost" onClick={() => setSure(true)}>卖掉…</button>
        </div>
      )}
    </>
  );
}
