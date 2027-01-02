import { useState } from 'react';
import { currentReign } from '../engine/reign';
import { factor, head, wealth } from '../engine/state';
import type { GameState, Reign } from '../engine/types';
import { yearName } from '../engine/world';
import { money, num } from './format';

const PAGE = 10;
/** 历代当家人：家底起落的小图，和后人的一句评语 */
export function Heads({ s }: { s: GameState }) {
  const [all, setAll] = useState(false);
  const book = s.oldBooks?.length ?? 0;
  const past = (s.reigns ?? []).filter((r) => r.book === book);
  const older = (s.reigns ?? []).length - past.length;
  const now = currentReign(s);
  const mine: Reign = { name: head(s).name, gen: s.gen, book, from: now.from, to: s.year, w0: now.w0, w1: wealth(s) };
  const bars = [...past, ...(s.phase === 'over' ? [] : [mine])].filter((r) => r.w1 !== undefined);
  const top = Math.max(1, ...bars.map((r) => r.w1!));
  const list = [...past].reverse();
  const shown = all ? list : list.slice(0, PAGE);
  const f = factor(s);
  return (
    <section className="k-heads" aria-label="历代当家人">
      <h3 className="p-h3">历代当家人</h3>
      {bars.length > 1 && (
        <figure className="k-bars">
          <div role="img" aria-label={`每位当家人交班时的家底，最高折合今年 ${money(top * f, s.year)}`}>
            {bars.map((r, i) => <i key={i} className={r === mine ? 'now' : ''} title={`${r.name}：${money(r.w1! * f, s.year)}`} style={{ height: `${Math.max(3, (Math.max(0, r.w1!) / top) * 100)}%` }} />)}
          </div>
          <figcaption>每位当家人交班时的家底，折成今年的钱。最高 {money(top * f, s.year)}；最右边是现在。</figcaption>
        </figure>
      )}
      {!past.length && <p className="p-empty">还没有交过班。等{mine.name}把家交出去，后人会在这里留一句评语。</p>}
      <ol className="k-reigns">
        {shown.map((r) => (
          <li key={`${r.from}${r.name}${r.to}`}>
            <span className="p-seal">第{r.gen}代</span>
            <div>
              <p><b>{r.name}</b>{r.word && <em>{r.word}</em>}</p>
              <small>{yearName(r.from)}—{yearName(r.to)}，当家 {r.to - r.from} 年{r.job ? ` · ${r.job}` : ''}{r.kids !== undefined ? ` · 儿女 ${num(r.kids)} 人` : ''}</small>
              {r.vow && r.word !== '得偿所愿' && <small>平生所愿：{r.vow}（{r.vowDone ? '做到了' : '没做成'}）</small>}
              {r.why && <small>{r.why}。{r.w0 !== undefined && r.w1 !== undefined && `家底从 ${money(r.w0 * f, s.year)}到 ${money(r.w1 * f, s.year)}。`}</small>}
            </div>
          </li>
        ))}
      </ol>
      {list.length > shown.length && <button type="button" className="p-btn" onClick={() => setAll(true)}>还有更早的 {list.length - shown.length} 位</button>}
      {older > 0 && <p className="p-empty">搬来这里以前还有 {older} 任，记在封存的旧谱里。</p>}
    </section>
  );
}
