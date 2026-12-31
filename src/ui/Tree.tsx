import type { GameState, Member } from '../engine/types';
import { ageOf, byId } from '../engine/state';
import { originBadge } from './format';

function levels(s: GameState): Map<string, number> {
  const lv = new Map<string, number>();
  const get = (m: Member): number => {
    if (lv.has(m.id)) return lv.get(m.id)!;
    lv.set(m.id, 0);
    const ps = m.parents.map((p) => byId(s, p)).filter(Boolean) as Member[];
    let v: number;
    if (ps.length) v = 1 + Math.max(...ps.map(get));
    else if (m.inLaw && m.spouseId) {
      const sp = byId(s, m.spouseId)!;
      v = sp.parents.length || sp.inLaw ? get(sp) : 0;
      lv.set(m.id, v);
      v = lv.get(sp.id) ?? 0;
    } else v = 0;
    lv.set(m.id, v);
    return v;
  };
  for (const m of s.members) get(m);
  return lv;
}

export default function Tree({ s }: { s: GameState }) {
  const lv = levels(s);
  const rows: Member[][] = [];
  for (const m of s.members) (rows[lv.get(m.id) ?? 0] ??= []).push(m);
  // 配偶相邻
  const pos = new Map<string, { x: number; y: number }>();
  const BW = 74;
  const BH = 44;
  let maxX = 0;
  rows.forEach((r, y) => {
    const seen = new Set<string>();
    const ordered: Member[] = [];
    const parentX = (m: Member): number => {
      const p = byId(s, m.parents[0]);
      return p ? pos.get(p.id)?.x ?? 0 : 0;
    };
    const sorted = [...r].sort((a, b) => parentX(a) - parentX(b) || a.birth - b.birth);
    for (const m of sorted) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      ordered.push(m);
      const sp = byId(s, m.spouseId);
      if (sp && r.includes(sp) && !seen.has(sp.id)) {
        seen.add(sp.id);
        ordered.push(sp);
      }
    }
    ordered.forEach((m, i) => {
      pos.set(m.id, { x: i * (BW + 6), y: y * (BH + 26) });
      maxX = Math.max(maxX, i * (BW + 6) + BW);
    });
  });
  const width = Math.max(maxX + 10, 300);
  const height = rows.length * (BH + 26) + 10;
  return (
    <div className="tree-wrap" tabIndex={0} aria-label="家谱树">
      <svg width={width} height={height} className="tree">
        {s.members.map((m) =>
          m.parents.map((pid) => {
            const a = pos.get(pid);
            const b = pos.get(m.id);
            if (!a || !b) return null;
            return <line key={m.id + pid} x1={a.x + BW / 2} y1={a.y + BH} x2={b.x + BW / 2} y2={b.y} strokeDasharray={m.origin !== 'birth' ? '4 3' : undefined} className="tl" />;
          }),
        )}
        {s.members.map((m) => {
          const sp = byId(s, m.spouseId);
          const a = pos.get(m.id);
          const b = sp ? pos.get(sp.id) : undefined;
          return sp && a && b && m.id < sp.id ? <line key={'sp' + m.id} x1={a.x + BW} y1={a.y + BH / 2} x2={b.x} y2={b.y + BH / 2} className="tl sp" /> : null;
        })}
        {s.members.map((m) => {
          const p = pos.get(m.id);
          if (!p) return null;
          const isHead = m.id === s.headId;
          return (
            <g key={m.id} transform={`translate(${p.x},${p.y})`} opacity={m.alive ? 1 : 0.5}>
              <rect width={BW} height={BH} className={`tb ${isHead ? 'head' : ''} ${m.sex}`} />
              <text x={4} y={14} className="tn">{m.name}</text>
              <text x={4} y={28} className="ts">{m.birth}{m.death ? `–${m.death}` : ''}</text>
              <text x={4} y={40} className="ts">{m.alive ? `${ageOf(s, m)}岁${m.away ? '·外' : ''}` : '已故'}{isHead ? '·当家' : ''}</text>
              {originBadge(m) && <text x={BW - 14} y={14} className="badge">{originBadge(m)}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
