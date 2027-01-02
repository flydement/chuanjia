import { useState } from 'react';
import { ageOf, byId } from '../engine/state';
import type { GameState, Member } from '../engine/types';

const CN = ['', '', '次', '三', '四', '五', '六', '七', '八', '九', '十'];
const nth = (i: number): string => (i === 1 ? '长' : i <= 10 ? CN[i] : `十${i === 20 ? '' : CN[i - 10] === '次' ? '二' : i === 11 ? '一' : CN[i - 10] ?? ''}`);
const FOLD = 9;

/** 排行：长子、次女……，夭折的也占着位次 */
export function seniority(list: Member[]): Map<string, string> {
  const out = new Map<string, string>();
  const n = { m: 0, f: 0 };
  for (const k of [...list].sort((a, b) => a.birth - b.birth)) out.set(k.id, `${nth(++n[k.sex])}${k.sex === 'f' ? '女' : '子'}`);
  return out;
}

/**
 * 一组亲人：按长幼排成小格，在世的在前，已故的收在后面。
 * mode：kids 标排行；grand 标是谁的儿女；plain 只标年纪
 */
export function KinGrid({ s, title, list, mode, onPick, shut = false }: { s: GameState; title: string; list: Member[]; mode: 'kids' | 'grand' | 'plain'; onPick: (id: string) => void; shut?: boolean }) {
  const [open, setOpen] = useState(!shut);
  const [all, setAll] = useState(false);
  const [dead, setDead] = useState(false);
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a.birth - b.birth);
  const live = sorted.filter((m) => m.alive);
  const gone = sorted.filter((m) => !m.alive);
  const out = live.filter((m) => m.away).length;
  const rank = mode === 'kids' ? seniority(list) : null;
  const tag = (m: Member): string => {
    if (rank) return rank.get(m.id)!;
    if (mode !== 'grand') return '';
    const p = m.parents.map((x) => byId(s, x)).find((x) => x && !x.inLaw) ?? byId(s, m.parents[0] ?? null);
    return p ? `${p.name}之${m.sex === 'f' ? '女' : '子'}` : '';
  };
  const cell = (m: Member) => (
    <button key={m.id} type="button" className={m.alive ? '' : 'dead'} onClick={() => onPick(m.id)}>
      <b>{m.name}</b>
      <small>{[tag(m), m.alive ? `${ageOf(s, m)}岁` : `享年${ageOf(s, m)}`, m.alive && m.away && out < live.length ? '在外' : ''].filter(Boolean).map((x) => <span key={x}>{x}</span>)}</small>
    </button>
  );
  const shown = all || live.length <= FOLD ? live : live.slice(0, FOLD);
  const sum = [live.length && (out && out < live.length ? `家里 ${live.length - out}、在外 ${out}` : out ? '都在外' : ''), gone.length && `已故 ${gone.length}`].filter(Boolean).join('，');
  return (
    <section className="k-sec">
      <h5 className="k-h">
        <span><b>{title}</b> {list.length} 人{sum && <small>（{sum}）</small>}</span>
        {shut && <button type="button" className="k-more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '收起' : '展开'}</button>}
      </h5>
      {open && (
        <>
          {live.length > 0 && <div className="k-grid">{shown.map(cell)}</div>}
          {dead && <div className="k-grid">{gone.map(cell)}</div>}
          <div className="k-foot">
            {shown.length < live.length && <button type="button" className="k-more" onClick={() => setAll(true)}>还有 {live.length - shown.length} 人</button>}
            {gone.length > 0 && <button type="button" className="k-more" aria-expanded={dead} onClick={() => setDead(!dead)}>{dead ? '收起已故的' : `已故的 ${gone.length} 人`}</button>}
          </div>
        </>
      )}
    </section>
  );
}
