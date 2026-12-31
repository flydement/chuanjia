import type { GameState } from '../engine/types';
import {
  sellHeirloom, sellLand, heirloomValue } from '../engine/game';
import { STYLES } from '../engine/world';
import { money } from './format';
import type { Run } from './types';

export function Assets({ s, run }: { s: GameState; run: Run }) {
  return (
    <div className="tab">
      <h3>家业</h3>
      <p>住所：{s.assets.house}　地产/房产：{s.assets.land} 处　现金 {money(s.assets.cash, s.year)}　债 {money(s.assets.debt, s.year)}</p>
      <div className="opts"><button disabled={s.assets.land < 1} onClick={() => run((g) => sellLand(g))}>卖掉一处地产</button></div>
      <h3>传家宝</h3>
      {s.heirlooms.length === 0 ? <p>还没有。</p> : <ul className="plain">{s.heirlooms.map((h) => (
        <li key={h.id}><b>{h.name}</b>（{h.from}传下，第{h.gen}代）· 当前约值 {money(heirloomValue(s, h), s.year)}<br /><small>{h.desc}</small>
          <button className="mini" onClick={() => { if (confirm(`当掉“${h.name}”？名声会下降。`)) run((g) => sellHeirloom(g, h.id)); }}>当掉</button></li>))}</ul>}
      <h3>家风</h3>
      {s.houseStyles.length === 0 ? <p>还没形成。重复做一类事，交班时会凝成家风。</p> : <ul className="plain">{s.houseStyles.map((n) => <li key={n}><b>{n}</b>：{STYLES.find((x) => x.name === n)?.desc}</li>)}</ul>}
      <h3>人情账</h3>
      {s.favors.length === 0 ? <p>暂无。</p> : <ul className="plain">{s.favors.slice(-12).map((f, i) => <li key={i}>{f.year}年 · {f.who}：{f.kind}</li>)}</ul>}
      <h3>旧账与心愿</h3>
      {s.wishes.length === 0 ? <p>暂无。</p> : <ul className="plain">{s.wishes.map((w, i) => <li key={i}>{w.done ? '✓' : '○'} {w.text}</li>)}</ul>}
      <h3>家族秘密</h3>
      <ul className="plain">{s.secrets.map((x) => <li key={x.id}>{x.revealed ? x.text : '（还没到揭开的年份）'}</li>)}</ul>
    </div>
  );
}
