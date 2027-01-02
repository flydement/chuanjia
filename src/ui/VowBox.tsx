import { ageOf, head } from '../engine/state';
import type { GameState } from '../engine/types';
import { takeVowNow } from '../engine/game';
import { vowHow, vowRate, vowText } from '../engine/vows';
import { yearName } from '../engine/world';
import type { Run } from './types';

/** 当家人的平生所愿：没立时三选一，立了就看做到几成 */
export function VowBox({ s, run }: { s: GameState; run: Run }) {
  const v = s.vow;
  const offer = s.vowOffer ?? [];
  if (ageOf(s, head(s)) < 18 || (!v && !offer.length)) return null;
  if (!v) {
    return (
      <section className="k-vow" aria-label="平生所愿">
        <h3 className="p-h3">{head(s).name}的平生所愿</h3>
        <p className="p-empty">挑一桩，这一任里做成了，涨名声和门第，一家人也有精神；做不成，后人可以接着做。两年不挑，就由{head(s).name}自己定头一桩。</p>
        {offer.map((x, i) => (
          <button key={x.kind} type="button" className="p-btn" onClick={() => run((g) => takeVowNow(g, i))}>
            <b>{x.from ? `替${x.from}${vowText(s, x)}` : vowText(s, x)}</b><small>{x.from ? '前人没做完的事，做成了名声涨得更多。' : ''}{vowHow(x)}</small>
          </button>
        ))}
      </section>
    );
  }
  const p = Math.floor(vowRate(s, v) * 100);
  return (
    <section className={`k-vow ${v.done ? 'done' : ''}`} aria-label="平生所愿">
      <p><small>{v.done ? '✓ 平生所愿 · 已了' : '平生所愿'}</small><b>{v.from ? `替${v.from}` : ''}{vowText(s, v)}</b></p>
      {v.done ? <small>{yearName(v.done)}做成的。</small> : <><div className="k-vow-bar" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${p}%` }} /></div><small>做到 {p}% · {vowHow(v)}</small></>}
    </section>
  );
}
