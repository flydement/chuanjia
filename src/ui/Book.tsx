import type { GameState } from '../engine/types';

export function Book({ s }: { s: GameState }) {
  const list = [...s.ledger].reverse();
  return (
    <div className="tab book">
      <ol reversed>{list.map((l, i) => <li key={i} className={l.big ? 'big' : ''}><b>{l.year}</b> {l.text}</li>)}</ol>
    </div>
  );
}
