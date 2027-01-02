import type { YearReport } from '../engine/types';
import { money } from './format';

/** 一年的进出明细：左边来的，右边去的 */
export function Account({ r }: { r: Pick<YearReport, 'year' | 'gains' | 'spends'> }) {
  if (!r.gains || !r.spends) return null;
  const sum = (l: [string, number][]): number => l.reduce((a, [, n]) => a + n, 0);
  const col = (name: string, l: [string, number][]) => (
    <div className="k-acc-col">
      <h5><span>{name}</span><b>{money(sum(l), r.year)}</b></h5>
      <ul>{l.map(([k, n]) => <li key={k}><span>{k}</span><b>{money(n, r.year)}</b></li>)}</ul>
      {!l.length && <p>没有</p>}
    </div>
  );
  return <div className="k-acc">{col('来的钱', r.gains)}{col('去的钱', r.spends)}</div>;
}
