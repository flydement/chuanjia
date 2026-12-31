import { useEffect, useRef, useState } from 'react';
import type { GameState, Member } from '../engine/types';
import { TALENT_NAME } from '../engine/types';
import type { TalentKey } from '../engine/types';
import { ageOf, byId } from '../engine/state';
import { relationLabel } from '../engine/relations';
import { jobById } from '../engine/world';
import { eduName, originBadge } from './format';
import { Bar } from './HomeTab';
import { PortraitFrame } from './PortraitFrame';
import './panel.css';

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
  const pos = new Map<string, { x: number; y: number }>();
  const BW = 78;
  const BH = 48;
  let maxX = 0;
  rows.forEach((r, y) => {
    const seen = new Set<string>();
    const ordered: Member[] = [];
    const parentX = (m: Member): number => {
      const p = byId(s, m.parents[0]);
      return p ? pos.get(p.id)?.x ?? 0 : 0;
    };
    const sorted = [...(r ?? [])].sort((a, b) => parentX(a) - parentX(b) || a.birth - b.birth);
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
      pos.set(m.id, { x: i * (BW + 8) + 6, y: y * (BH + 28) + 6 });
      maxX = Math.max(maxX, i * (BW + 8) + 6 + BW);
    });
  });
  const width = Math.max(maxX + 12, 300);
  const height = rows.length * (BH + 28) + 12;
  // 当家人链：从现任往上数的祖先
  const chain = new Set<string>();
  const climb = (id: string): void => {
    if (chain.has(id)) return;
    chain.add(id);
    byId(s, id)?.parents.forEach(climb);
  };
  climb(s.headId);

  const [pick, setPick] = useState<Member | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; sl: number; st: number; moved: boolean } | null>(null);
  const hp = pos.get(s.headId);
  useEffect(() => {
    const w = wrap.current;
    if (w && hp) w.scrollLeft = Math.max(0, hp.x - w.clientWidth / 2 + BW / 2);
  }, [s.headId]); // eslint-disable-line react-hooks/exhaustive-deps
  const down = (e: React.PointerEvent): void => {
    const w = wrap.current!;
    drag.current = { x: e.clientX, y: e.clientY, sl: w.scrollLeft, st: w.scrollTop, moved: false };
  };
  const move = (e: React.PointerEvent): void => {
    const d = drag.current;
    if (!d || e.buttons !== 1) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    if (d.moved) {
      wrap.current!.scrollLeft = d.sl - dx;
      wrap.current!.scrollTop = d.st - dy;
    }
  };
  const click = (m: Member): void => {
    if (!drag.current?.moved) setPick(m);
  };
  const pj = pick ? jobById(pick.job) : null;
  const aliveCount = s.members.filter((m) => m.alive).length;
  const branchCount = s.members.filter((m) => m.alive && m.away).length;
  const focusHead = (): void => {
    const w = wrap.current;
    if (w && hp) w.scrollTo({ left: Math.max(0, hp.x - w.clientWidth / 2 + BW / 2), top: Math.max(0, hp.y - w.clientHeight / 2 + BH / 2), behavior: 'smooth' });
  };
  return (
    <div className="p-treebox">
      <div className="p-tree-bar">
        <span className="p-tree-stat">共 {s.members.length} 人 · 在世 {aliveCount} · 旁支 {branchCount} · 第 {rows.length} 代</span>
        <button type="button" className="p-btn ghost" style={{ minHeight: 28, padding: '2px 8px', fontSize: 12 }} onClick={focusHead}>定位当家</button>
      </div>
      <div className="p-hint">按住拖动 · 点人看详情　<i className="k head" />当家人链　<i className="k adopt" />领养　<i className="k dead" />已故</div>
      <div className="p-tree-wrap" ref={wrap} tabIndex={0} aria-label="家谱卷轴，可左右拖动" onPointerDown={down} onPointerMove={move} onPointerUp={() => setTimeout(() => { drag.current = null; }, 0)}>
        <svg width={width} height={height} className="p-tree" role="img" aria-label="家谱树">
          {s.members.map((m) =>
            m.parents.map((pid) => {
              const a = pos.get(pid);
              const b = pos.get(m.id);
              if (!a || !b) return null;
              const mid = (a.y + BH + b.y) / 2;
              const on = chain.has(m.id) && chain.has(pid);
              return <path key={m.id + pid} d={`M${a.x + BW / 2} ${a.y + BH}V${mid}H${b.x + BW / 2}V${b.y}`} className={`p-tl ${on ? 'on' : ''} ${m.origin !== 'birth' ? 'adopt' : ''}`} />;
            }),
          )}
          {s.members.map((m) => {
            const sp = byId(s, m.spouseId);
            const a = pos.get(m.id);
            const b = sp ? pos.get(sp.id) : undefined;
            return sp && a && b && m.id < sp.id ? <line key={'sp' + m.id} x1={a.x + BW} y1={a.y + BH / 2} x2={b.x} y2={b.y + BH / 2} className="p-tl sp" /> : null;
          })}
          {s.members.map((m) => {
            const p = pos.get(m.id);
            if (!p) return null;
            const isHead = m.id === s.headId;
            const b = originBadge(m);
            return (
              <g key={m.id} transform={`translate(${p.x},${p.y})`} className={`p-tn ${m.sex} ${m.alive ? '' : 'dead'} ${chain.has(m.id) ? 'chain' : ''} ${isHead ? 'head' : ''} ${m.origin !== 'birth' ? 'adopt' : ''}`} onClick={() => click(m)} tabIndex={0} role="button" aria-label={`${m.name}，${m.alive ? `${ageOf(s, m)}岁` : '已故'}`} onKeyDown={(e) => { if (e.key === 'Enter') setPick(m); }}>
                <rect width={BW} height={BH} rx={6} ry={6} />
                <text x={5} y={16} className="n">{m.name}</text>
                <text x={5} y={30} className="s">{m.birth}{m.death ? `–${m.death}` : ''}</text>
                <text x={5} y={43} className="s">{m.alive ? `${ageOf(s, m)}岁${m.away ? '·旁支' : ''}` : '已故'}{isHead ? '·当家' : ''}</text>
                {b && <text x={BW - 14} y={16} className="b">{b}</text>}
              </g>
            );
          })}
        </svg>
      </div>
      {pick && (
        <div className="p-pop" role="dialog" aria-label={`${pick.name}的人物卡`}>
          <button type="button" className="p-x" onClick={() => setPick(null)} aria-label="关闭">×</button>
          <div className="p-pop-h">
            <PortraitFrame sex={pick.sex} age={ageOf(s, pick)} year={s.year} name={pick.name} size="md" dead={!pick.alive} showBadge usePortrait={pick.id === s.headId} seed={pick.id} />
            <div>
              <h4 className="p-name">{pick.name}<small>{relationLabel(s, pick) || (pick.inLaw ? '配偶' : '')}{originBadge(pick) ? ` · ${originBadge(pick) === '嗣' ? '嗣子' : '养子女'}` : ''}</small></h4>
              <p className="p-sub">{pick.birth}年生{pick.death ? `，${pick.death}年故` : pick.away ? '，在外' : ''} · {pick.alive ? `${ageOf(s, pick)}岁` : `享年${ageOf(s, pick)}`}</p>
              <p className="p-sub">{pj ? pj.name : '无行当'} · {eduName(pick.edu)} · {pick.trait}{byId(s, pick.spouseId) ? ` · 配偶${byId(s, pick.spouseId)!.name}` : ''}</p>
            </div>
          </div>
          {pick.alive && <Bar label="健康" value={pick.health} max={100} text={`${Math.round(pick.health)}`} tone={pick.health >= 60 ? 'ok' : pick.health >= 30 ? 'warn' : 'bad'} />}
          <div className="p-bars">{(Object.keys(TALENT_NAME) as TalentKey[]).map((k) => <Bar key={k} label={TALENT_NAME[k]} value={pick.talents[k]} max={10} />)}</div>
          {pick.alive && pick.ill && <p className="p-flaw">病着：{pick.ill.name}</p>}
          {pick.flaw && <p className="p-flaw">毛病：{pick.flaw}</p>}
        </div>
      )}
    </div>
  );
}
