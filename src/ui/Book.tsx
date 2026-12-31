import { useMemo, useState } from 'react';
import type { GameState, LedgerEntry } from '../engine/types';
import { eraBucketOf, familyAchievementsOf, familyMottoOf, familyStandingOf } from '../engine/life';
import { endingIdOf } from '../engine/game';
import { ENDING_DEFS, yearName } from '../engine/world';
import './panel.css';

interface Section { gen: number; name: string; from: number; entries: LedgerEntry[] }

const HAND = /^(.+?)把家交给了(.+?)。$/;

/** 以“某某把家交给了某某”为界，一位当家人一节 */
function sections(s: GameState): Section[] {
  const first = s.ledger.map((l) => HAND.exec(l.text)).find(Boolean);
  const secs: Section[] = [{ gen: 1, name: first ? first[1] : s.members.find((m) => m.id === s.headId)?.name ?? '', from: s.ledger[0]?.year ?? s.year, entries: [] }];
  for (const l of s.ledger) {
    const m = l.big ? HAND.exec(l.text) : null;
    if (m) secs.push({ gen: secs.length + 1, name: m[2], from: l.year, entries: [l] });
    else secs[secs.length - 1].entries.push(l);
  }
  return secs;
}

export function Book({ s }: { s: GameState }) {
  const [onlyBig, setOnlyBig] = useState(false);
  const [query, setQuery] = useState('');
  const secs = useMemo(() => sections(s), [s.ledger.length, s.ledger[s.ledger.length - 1]?.text, s.headId]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = [...secs].reverse();
  const q = query.trim();
  const standing = familyStandingOf(s);
  const achs = familyAchievementsOf(s);
  const heading = ENDING_DEFS.find((e) => e.id === endingIdOf(s))!;
  const doneCount = achs.filter((a) => a.done).length;
  return (
    <div className="tab p-tab p-book">
      <div className="p-book-bar">
        <h3 className="p-h3">传家簿</h3>
        <label className="p-check"><input type="checkbox" checked={onlyBig} onChange={(e) => setOnlyBig(e.target.checked)} />只看大事</label>
      </div>
      <div className="p-search">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="检索传家簿（如：成亲、出生、地产、人名）" aria-label="检索传家簿" />
      </div>
      <div className="p-book-meta">
        <span><b>门楣</b> {standing.title}</span>
        <span><b>传承</b> 第 {s.gen} 代</span>
        <span><b>传家宝</b> {s.heirlooms.length} 件</span>
        <span><b>成就</b> {doneCount}/{achs.length}</span>
        <span><b>跨度</b> {s.ledger[0]?.year ?? s.year}–{s.year}</span>
        <span className="p-book-motto"><b>家训</b> {familyMottoOf(s)}</span>
      </div>
      {!q && (
        <ul className="p-ach-grid" aria-label="家族成就">
          {achs.map((a) => (
            <li key={a.id} className={a.done ? 'done' : ''} title={a.desc}>
              <i>{a.done ? '✓' : '○'}</i><b>{a.title}</b>
            </li>
          ))}
        </ul>
      )}
      {!q && (
        <details className="p-far p-ends">
          <summary>照现在走下去：<b>{heading.title}</b>（看十二种结局的条件）</summary>
          <ul>{ENDING_DEFS.map((e) => <li key={e.id} className={e.id === heading.id ? 'on' : ''}><b>{e.title}</b><span>{e.hint}</span></li>)}</ul>
          <p className="p-empty">同时够上几种时，以排在前面的为准。</p>
        </details>
      )}
      {s.ledger.length === 0 && <p className="p-empty">簿子还是空的。</p>}
      {shown.map((sec, si) => {
        const cur = si === 0;
        const dup = cur && sec.gen > 1 && s.handover ? new Set(s.handover.lines) : null;
        const list = sec.entries.filter((e) => (onlyBig ? e.big : true) && !(dup && !e.big && dup.has(e.text)) && (!q || e.text.includes(q) || String(e.year).includes(q)));
        const byYear: { year: number; items: LedgerEntry[] }[] = [];
        for (const e of [...list].reverse()) {
          const last = byYear[byYear.length - 1];
          if (last && last.year === e.year) last.items.push(e);
          else byYear.push({ year: e.year, items: [e] });
        }
        if (q && byYear.length === 0) return null;
        return (
          <section key={sec.gen} className="p-page">
            <header className="p-page-h">
              <span className="p-seal">第{sec.gen}代</span>
              <b>{sec.name}</b>
              <small>{eraBucketOf(sec.from).label} · {sec.from}年起{cur ? ' · 在任' : ''}</small>
            </header>
            {cur && s.handover && sec.gen > 1 && (
              <div className="p-handover">
                <b>交班页 · {yearName(s.handover.year)}</b>
                {s.handover.lines.map((l, i) => <p key={i}>{l}</p>)}
              </div>
            )}
            {byYear.length === 0 && <p className="p-empty">{onlyBig ? '这一任没有大事。' : '暂无记录。'}</p>}
            {byYear.map((y) => (
              <div key={y.year} className="p-year">
                <b className="p-year-n">{y.year}</b>
                <ul>{y.items.map((e, i) => <li key={i} className={e.big ? 'big' : ''}>{e.text}</li>)}</ul>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
