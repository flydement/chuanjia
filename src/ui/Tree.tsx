import { FLAW_NOTE } from '../engine/flaws';
import { KinGrid } from './KinGrid';
import { jobTitle } from '../engine/exam';
import { bodyNote } from '../engine/game';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';
import type { GameState, Member, OldBook } from '../engine/types';
import { TALENT_NAME } from '../engine/types';
import type { TalentKey } from '../engine/types';
import { ageOf, byId, totalGen } from '../engine/state';
import { bereft, birthRank, kinTitle, lateMate } from '../engine/relations';
import { jobById, yearName } from '../engine/world';
import { eduName, originBadge } from './format';
import { Bar } from './HomeTab';
import { PortraitFrame } from './PortraitFrame';
import type { Modal } from './types';
import { BH, BW, SPREAD_MAX, chainOf, descendantsOf, foldBranches, layoutTree, nearKin, worldOf } from './treeLayout';
import './panel.css';

type View = 'near' | 'all' | 'roll' | 'old';
const ZOOMS = [0.35, 0.5, 0.7, 0.85, 1, 1.25, 1.5];
/** 左边留给世系标签的宽度；选中的人离画面顶多远（下半截是人物卡） */
const GUTTER = 26;
const PICK_TOP = 46;
const CN = '一二三四五六七八九十';
const cn = (n: number): string => (n <= 10 ? CN[n - 1] : n < 20 ? `十${CN[n - 11]}` : String(n));

export default function Tree({ s, open }: { s: GameState; open: (m: Modal) => void }) {
  // 人多了默认只看本房直系，随时可以切到全族或名册
  const [view, setView] = useState<View>(() => (s.members.length <= 30 ? 'all' : 'near'));
  const [zoom, setZoom] = useState(1);
  const [unfolded, setUnfolded] = useState<Set<string>>(() => new Set());
  const [pickId, setPickId] = useState<string | null>(null);
  const near = useMemo(() => nearKin(s), [s]);
  const chain = useMemo(() => chainOf(s), [s]);
  const world = useMemo(() => worldOf(s), [s]);
  const rel = useMemo(() => new Map(s.members.map((m) => [m.id, kinTitle(s, m)])), [s]);
  const below = useMemo(() => descendantsOf(s), [s]);
  const fold = useMemo(() => foldBranches(s, near, unfolded, view === 'near' ? 'near' : 'all'), [s, near, unfolded, view]);
  const { pos, width, height } = useMemo(() => layoutTree(s, fold.show), [s, fold]);
  const pick = byId(s, pickId);

  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; sl: number; st: number; moved: boolean } | null>(null);
  /** 画面更新后要对准的人；at 不到 1 是画面高度的几分之几，否则是离顶多少像素 */
  const aim = useRef<{ id: string; at: number } | null>({ id: s.headId, at: 0.5 });
  /** 把某人移到画面里 */
  const centre = (id: string, at: number, smooth = false): void => {
    const w = wrap.current;
    const p = pos.get(id);
    if (!w || !p) return;
    const x0 = GUTTER + Math.max(0, (w.clientWidth - 2 * GUTTER - width * zoom) / 2);
    w.scrollTo({ left: x0 + (p.x + BW / 2) * zoom - w.clientWidth / 2, top: (p.y + BH / 2) * zoom - (at < 1 ? w.clientHeight * at : at), behavior: smooth && !document.documentElement.classList.contains('reduce') ? 'smooth' : 'auto' });
  };
  useEffect(() => {
    if (!aim.current) return;
    centre(aim.current.id, aim.current.at);
    aim.current = null;
  });
  // 窄屏的人物卡贴在屏幕底部：选中的人要是被它或页签挡住，把页面挪一挪
  useEffect(() => {
    if (!pickId || !window.matchMedia('(max-width:900px)').matches) return;
    const t = requestAnimationFrame(() => {
      const node = wrap.current?.querySelector(`[data-id="${pickId}"]`)?.getBoundingClientRect();
      const card = document.querySelector('.p-pop')?.getBoundingClientRect();
      if (node && card && (node.bottom > card.top - 8 || node.top < 60)) window.scrollBy(0, node.top - 80);
    });
    return () => cancelAnimationFrame(t);
  }, [pickId, view]);
  // 换了当家人就重新对准
  const lastHead = useRef(s.headId);
  useEffect(() => {
    if (lastHead.current === s.headId) return;
    lastHead.current = s.headId;
    centre(s.headId, 0.5);
  });

  const show = (v: View): void => {
    const to = { id: pickId ?? s.headId, at: pickId ? PICK_TOP : 0.5 };
    if (v === view) centre(to.id, to.at);
    else aim.current = to;
    setView(v);
  };
  /** 缩放时画面中心不动 */
  const zoomTo = (z: number): void => {
    const w = wrap.current;
    if (!w || z === zoom) return;
    const cx = (w.scrollLeft + w.clientWidth / 2 - GUTTER - Math.max(0, (w.clientWidth - 2 * GUTTER - width * zoom) / 2)) / zoom;
    const cy = (w.scrollTop + w.clientHeight / 2) / zoom;
    setZoom(z);
    requestAnimationFrame(() => {
      w.scrollLeft = GUTTER + Math.max(0, (w.clientWidth - 2 * GUTTER - width * z) / 2) + cx * z - w.clientWidth / 2;
      w.scrollTop = cy * z - w.clientHeight / 2;
    });
  };
  const step = (d: 1 | -1): void => {
    const next = d > 0 ? ZOOMS.find((z) => z > zoom + 0.01) : [...ZOOMS].reverse().find((z) => z < zoom - 0.01);
    if (next) zoomTo(next);
  };
  const fit = (): void => {
    const w = wrap.current;
    if (w) zoomTo(Math.max(0.2, Math.min(1, (w.clientWidth - 2 * GUTTER) / width, w.clientHeight / height)));
  };
  /** 列出某人名下的后代；人实在多时一代一代地开 */
  const spread = (id: string): Set<string> => {
    const l = below(id);
    return new Set([...unfolded, id, ...(l.size <= SPREAD_MAX ? l : [])]);
  };
  /** 选中一个人，他名下收着的后代一并列出来；不在当前图里就把他那一支展开，还不在就换到全族 */
  const choose = (id: string): void => {
    setPickId(id);
    if (view === 'roll' || view === 'old') return;
    if (pos.has(id)) {
      if (fold.folded.has(id)) { setUnfolded(spread(id)); aim.current = { id, at: PICK_TOP }; return; }
      if (id === pickId) centre(id, PICK_TOP, true);
      else aim.current = { id, at: PICK_TOP };
      return;
    }
    const up = new Set(unfolded);
    const climb = (x: string): void => { for (const p of byId(s, x)?.parents ?? []) if (!up.has(p)) { up.add(p); climb(p); } };
    climb(id);
    const mate = byId(s, id)?.spouseId;
    if (mate) climb(mate);
    setUnfolded(up);
    if (view !== 'near' || !foldBranches(s, near, up, 'near').show.has(id)) setView('all');
    aim.current = { id, at: PICK_TOP };
  };
  const toggle = (id: string): void => {
    if (unfolded.has(id)) { const l = below(id); setUnfolded(new Set([...unfolded].filter((x) => x !== id && !l.has(x)))); }
    else setUnfolded(spread(id));
    aim.current = { id, at: 0.4 };
  };
  const everyone = [...fold.folded.keys()];
  const down = (e: React.PointerEvent): void => {
    const w = wrap.current!;
    drag.current = { x: e.clientX, y: e.clientY, sl: w.scrollLeft, st: w.scrollTop, moved: false };
  };
  const move = (e: React.PointerEvent): void => {
    const d = drag.current;
    if (!d || e.buttons !== 1 || e.pointerType === 'touch') return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    if (d.moved) {
      wrap.current!.scrollLeft = d.sl - dx;
      wrap.current!.scrollTop = d.st - dy;
    }
  };
  const click = (f: () => void): void => { if (!drag.current?.moved) f(); };

  const books = s.oldBooks ?? [];
  const aliveCount = s.members.filter((m) => m.alive).length;
  const rowsY = new Map<number, number>();
  for (const [id, p] of pos) if (chain.has(id) || !rowsY.has(world.get(id)!)) rowsY.set(world.get(id)!, p.y);

  return (
    <div className="p-treebox">
      <div className="p-tree-bar">
        <span className="p-tree-stat">共 {s.members.length} 人 · 在世 {aliveCount} · 传 {Math.max(...world.values())} 世 · 第 {s.gen} 代当家{books.length ? `（连旧谱第 ${totalGen(s)} 代）` : ''}</span>
      </div>
      <div className="p-subtabs p-tree-mode" role="group" aria-label="家谱范围">
        <button type="button" aria-pressed={view === 'near'} className={view === 'near' ? 'on' : ''} onClick={() => show('near')}>本房直系（{near.size}）</button>
        <button type="button" aria-pressed={view === 'all'} className={view === 'all' ? 'on' : ''} onClick={() => show('all')}>全族（{s.members.length}）</button>
        <button type="button" aria-pressed={view === 'roll'} className={view === 'roll' ? 'on' : ''} onClick={() => setView('roll')}>名册</button>
        {books.length > 0 && <button type="button" aria-pressed={view === 'old'} className={view === 'old' ? 'on' : ''} onClick={() => { setPickId(null); setView('old'); }}>旧谱（{books.length}）</button>}
      </div>
      {view === 'old' ? <OldBooks books={books} /> : view === 'roll' ? <Roll s={s} world={world} rel={rel} onPick={choose} /> : (
        <>
          <div className="p-tree-tools" role="group" aria-label="看图工具">
            <button type="button" onClick={() => centre(s.headId, 0.5, true)}>定位当家</button>
            <button type="button" onClick={() => step(-1)} disabled={zoom <= 0.35} aria-label="缩小">－</button>
            <button type="button" onClick={() => step(1)} disabled={zoom >= 1.5} aria-label="放大">＋</button>
            <button type="button" onClick={fit}>看全貌</button>
            {(everyone.length > 0 || fold.opened.size > 0) && (
              <button type="button" onClick={() => { setUnfolded(everyone.length ? new Set(s.members.map((m) => m.id)) : new Set()); aim.current = { id: s.headId, at: 0.5 }; }}>{everyone.length ? '展开旁支' : '收起旁支'}</button>
            )}
          </div>
          <div className="p-tree-view">
            <div className="p-tree-wrap" ref={wrap} tabIndex={0} aria-label="家谱卷轴，可拖动" onPointerDown={down} onPointerMove={move} onPointerUp={() => setTimeout(() => { drag.current = null; }, 0)}>
              <div className="p-tree-in" style={pick ? { paddingBottom: '65vh' } : undefined}>
                <div className="p-world" aria-hidden="true">{zoom >= 0.5 && [...rowsY].map(([n, y]) => <i key={n} style={{ top: y * zoom }}>{cn(n)}世</i>)}</div>
                <svg width={width * zoom} height={height * zoom} viewBox={`0 0 ${width} ${height}`} className="p-tree" role="group" aria-label="家谱树">
                  {s.members.map((m) => <Lines key={m.id} s={s} m={m} pos={pos} chain={chain} />)}
                  {s.members.map((m) => {
                    const p = pos.get(m.id);
                    if (!p) return null;
                    const isHead = m.id === s.headId;
                    const b = originBadge(s, m);
                    const more = fold.folded.get(m.id);
                    const shut = fold.opened.has(m.id);
                    const r = rel.get(m.id) || '族亲';
                    return (
                      <g key={m.id} transform={`translate(${p.x},${p.y})`} data-id={m.id} className={`p-tn ${m.sex} ${m.alive ? '' : 'dead'} ${chain.has(m.id) ? 'chain' : ''} ${isHead ? 'head' : ''} ${m.origin !== 'birth' ? 'adopt' : ''} ${m.id === pickId ? 'pick' : ''}`} onClick={() => click(() => choose(m.id))} tabIndex={0} role="button" aria-label={`${m.name}，${r}，${m.alive ? `${ageOf(s, m)}岁` : '已故'}`} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) choose(m.id); }}>
                        <rect width={BW} height={BH} rx={6} ry={6} />
                        <text x={5} y={16} className="n">{m.name}</text>
                        <text x={5} y={30} className="s">{m.alive ? `${ageOf(s, m)}岁${m.away && bereft(s, m) ? ` 在外${bereft(s, m)}` : m.away ? ' · 在外' : bereft(s, m) ? ` · ${bereft(s, m)}` : ''}` : `${m.birth}–${m.death}`}</text>
                        <text x={5} y={43} className="s">{r}</text>
                        {b && <text x={BW - 14} y={16} className="b">{b}</text>}
                        {(more || shut) && (
                          <g className="f" transform={`translate(${BW - 34},${BH - 10})`} role="button" tabIndex={0} aria-label={more ? `展开${m.name}名下 ${more} 人` : `收起${m.name}名下的后代`} onClick={(e) => { e.stopPropagation(); click(() => toggle(m.id)); }} onKeyDown={(e) => { if (e.key === 'Enter') toggle(m.id); }}>
                            <rect width={36} height={20} rx={8} ry={8} />
                            <text x={18} y={14} textAnchor="middle">{more ? `+${more}` : '－'}</text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>
          <div className="p-hint"><i className="k head" />当家人一脉　<i className="k adopt" />领养　{s.members.some((m) => birthRank(s, m)) && '嫡：妻生　庶：妾生　'}<i className="k dead" />已故　{fold.folded.size > 0 ? '＋数字：点人或数字，列出他的后代' : fold.opened.size > 0 ? '－：收起这一支' : ''}</div>
        </>
      )}
      {pick && <Person s={s} m={pick} world={world.get(pick.id) ?? 1} rel={rel} onPick={choose} onClose={() => setPickId(null)} open={open} onTree={view === 'roll' ? () => { setView('near'); setZoom((z) => Math.max(z, 0.85)); aim.current = { id: pick.id, at: PICK_TOP }; if (!near.has(pick.id)) { setUnfolded(new Set(s.members.map((x) => x.id))); setView('all'); } } : undefined} />}
    </div>
  );
}

/** 一个人的连线：夫妻之间一道横线；从父母中间引下一道线到他头上 */
function Lines({ s, m, pos, chain }: { s: GameState; m: Member; pos: Map<string, { x: number; y: number }>; chain: Set<string> }): JSX.Element | null {
  const me = pos.get(m.id);
  if (!me) return null;
  const mate = byId(s, m.spouseId);
  const mp = mate && pos.get(mate.id);
  const ps = m.parents.filter((p) => pos.has(p));
  let line: JSX.Element | null = null;
  if (ps.length) {
    const at = ps.map((p) => pos.get(p)!);
    const [l, r] = [Math.min(...at.map((p) => p.x)), Math.max(...at.map((p) => p.x))];
    // 父母挨着就从两人中间的横线往下引；隔着别人就从血亲（或头一位）脚下引
    const side = at.length === 2 && r - l < BW * 1.6 && at[0].y === at[1].y;
    const from = pos.get(ps.find((p) => !byId(s, p)?.inLaw) ?? ps[0])!;
    const x = side ? (l + r + BW) / 2 : from.x + BW / 2;
    const y = side ? at[0].y + BH / 2 : from.y + BH;
    const mid = me.y - 15;
    const on = chain.has(m.id) && ps.some((p) => chain.has(p));
    line = <path d={`M${x} ${y}V${mid}H${me.x + BW / 2}V${me.y}`} className={`p-tl ${on ? 'on' : ''} ${m.origin !== 'birth' ? 'adopt' : ''}`} />;
  }
  return (
    <>
      {mp && (mate!.spouseId !== m.id || m.id < mate!.id) && <line x1={Math.min(me.x, mp.x) + BW} y1={me.y + BH / 2} x2={Math.max(me.x, mp.x)} y2={mp.y + BH / 2} className="p-tl sp" />}
      {line}
    </>
  );
}

/** 名册：按世排，可搜名字、只看在世 */
function Roll({ s, world, rel, onPick }: { s: GameState; world: Map<string, number>; rel: Map<string, string>; onPick: (id: string) => void }): JSX.Element {
  const [q, setQ] = useState('');
  const [living, setLiving] = useState(false);
  const key = q.trim();
  const list = s.members.filter((m) => (!living || m.alive) && (!key || m.name.includes(key) || `${rel.get(m.id) ?? ''} ${bereft(s, m)} ${birthRank(s, m)}`.includes(key)));
  const gens = [...new Set(list.map((m) => world.get(m.id)!))].sort((a, b) => b - a);
  return (
    <>
      <div className="p-roll-tools">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜名字或称谓，如“孙女”" aria-label="搜名字或称谓" />
        <label><input type="checkbox" checked={living} onChange={(e) => setLiving(e.target.checked)} /> 只看在世</label>
      </div>
      <div className="p-roll">
        {!list.length && <p className="p-empty">没有找到。</p>}
        {gens.map((g) => {
          const row = list.filter((m) => world.get(m.id) === g).sort((a, b) => a.birth - b.birth);
          return (
            <section key={g}>
              <h4>{cn(g)}世 · {row.length} 人</h4>
              <ul>{row.map((m) => (
                <li key={m.id}><button type="button" className={`${m.id === s.headId ? 'head' : ''} ${m.alive ? '' : 'dead'}`} onClick={() => onPick(m.id)}>
                  <b>{m.name}{originBadge(s, m) && `（${originBadge(s, m)}）`}</b><span>{rel.get(m.id) || '族亲'} · {m.alive ? `${ageOf(s, m)}岁${m.away ? '，在外' : ''}${bereft(s, m) ? `，${bereft(s, m)}` : ''}` : `${m.birth}–${m.death}`}</span>
                </button></li>
              ))}</ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

/** 封存的旧谱：迁走时就合上了，只留自己这一支直系，看得到，改不了 */
function OldBooks({ books }: { books: OldBook[] }): JSX.Element {
  return (
    <div className="p-old">
      <p className="p-note">离开一地，那里的谱就封存了，只看得到自己这一支直系。留在当地的族人，到“街坊 → 老家与迁居”里找。</p>
      {[...books].reverse().map((b, i) => (
        <details key={`${b.place}${b.to}`} open={i === 0}>
          <summary><b>{b.place}</b><span>{yearName(b.from)}到{yearName(b.to)} · {b.heads} 代当家 · 谱上 {b.people} 人</span></summary>
          <p className="p-old-why">{yearName(b.to)}，{b.why}，{b.calm ? '举家搬走' : '举家逃离'}。</p>
          <ol>{b.line.map((p, k) => (
            <li key={k}><i>{cn(k + 1)}世</i><div><b>{p.name}</b>{p.mate && <span> 配 {p.mate}</span>}<small>{p.birth}–{p.death ?? '迁走'}{p.death ? `，享年${p.death - p.birth}` : ''}{p.job ? ` · ${jobById(p.job)?.name ?? ''}` : ''}</small></div></li>
          ))}</ol>
          {b.notes.length > 0 && <details className="p-old-notes"><summary>那些年的大事（{b.notes.length}）</summary><ul>{b.notes.map((n, k) => <li key={k}><b>{n.year}</b>{n.text}</li>)}</ul></details>}
        </details>
      ))}
    </div>
  );
}

/** 人物卡：身世、至亲（点了就跳过去）、传家簿里提到他的事 */
function Person({ s, m, world, rel, onPick, onClose, open, onTree }: { s: GameState; m: Member; world: number; rel: Map<string, string>; onPick: (id: string) => void; onClose: () => void; open: (m: Modal) => void; onTree?: () => void }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [m.id]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('.m-overlay')) onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const age = ageOf(s, m);
  const nextGen = (l: Member[]): Member[] => { const ids = new Set(l.map((x) => x.id)); return s.members.filter((x) => x.parents.some((p) => ids.has(p))); };
  const kids = nextGen([m]);
  const grand = nextGen(kids);
  const deep: Member[] = [];
  for (let l = nextGen(grand); l.length && deep.length < 60; l = nextGen(l)) deep.push(...l);
  const kin: [string, Member[]][] = [
    ['父母', m.parents.map((p) => byId(s, p)).filter((x): x is Member => !!x)],
    [lateMate(s, m) ? (lateMate(s, m)!.sex === 'm' ? '亡夫' : '亡妻') : m.concubine ? '丈夫' : '配偶', s.members.filter((x) => x.id === m.spouseId || (x.spouseId === m.id && !x.concubine))],
    ['妾', s.members.filter((x) => x.concubine && x.spouseId === m.id)],
  ];
  const sibs = s.members.filter((x) => x.id !== m.id && x.parents.some((p) => m.parents.includes(p)));
  // 只取他在世那些年的记载，免得同名的后人混进来
  const life = s.ledger.filter((l) => l.text.includes(m.name) && l.year >= m.birth && l.year <= (m.death ?? s.year));
  const shown = [...life.filter((l) => l.big), ...life.filter((l) => !l.big)].slice(0, 6).sort((a, b) => a.year - b.year);
  return (
    <div className="p-pop" role="dialog" aria-label={`${m.name}的人物卡`}>
      <button type="button" className="p-x" onClick={onClose} aria-label="关闭">×</button>
      <div className="p-pop-in" ref={box}>
      <div className="p-pop-h">
        <PortraitFrame sex={m.sex} age={age} year={s.year} name={m.name} size="md" dead={!m.alive} showBadge usePortrait={m.id === s.headId} seed={m.id} />
        <div>
          <h4 className="p-name">{m.name}<small>{cn(world)}世 · {rel.get(m.id) || '族亲'}{birthRank(s, m) && ` · ${birthRank(s, m)}`}</small></h4>
          <p className="p-sub">{yearName(m.birth)}生{m.death ? `，${yearName(m.death)}故，享年${age}` : ` · ${age}岁${m.away ? ' · 在外' : ''}${bereft(s, m) ? ` · ${bereft(s, m)}` : ''}`}</p>
          <p className="p-sub">{jobTitle(m) ?? '无行当'} · {eduName(m)} · {m.trait}{m.bornTo ? ` · 生家${m.bornTo}` : ''}</p>
        </div>
      </div>
      <div className="p-row">
        {m.alive && m.id !== s.headId && <button type="button" className="p-btn" onClick={() => open(`kin:${m.id}`)}>近况与安排</button>}
        {onTree && <button type="button" className="p-btn ghost" onClick={onTree}>在图上看</button>}
      </div>
      <div className="p-kin">
        {kin.filter(([, l]) => l.length).map(([t, l]) => [
          <span key={t}>{t}</span>,
          <div key={`${t}l`}>{l.map((x) => <button key={x.id} type="button" className={x.alive ? '' : 'dead'} onClick={() => onPick(x.id)}>{x.name}</button>)}</div>,
        ])}
      </div>
      {!kids.length && age >= 18 && <p className="p-sub">{m.alive ? '还没有儿女' : '没有留下儿女'}</p>}
      <KinGrid key={`k${m.id}`} s={s} title="儿女" list={kids} mode="kids" onPick={onPick} />
      <KinGrid key={`g${m.id}`} s={s} title="孙辈" list={grand} mode="grand" onPick={onPick} shut={grand.length > 6} />
      <KinGrid key={`d${m.id}`} s={s} title="再往下" list={deep} mode="grand" onPick={onPick} shut />
      <KinGrid key={`s${m.id}`} s={s} title="手足" list={sibs} mode="plain" onPick={onPick} shut={sibs.length > 6} />
      {m.alive && <Bar label="健康" value={m.health} max={100} text={`${Math.round(m.health)}`} tone={m.health >= 60 ? 'ok' : m.health >= 30 ? 'warn' : 'bad'} />}
      <div className="p-bars">{(Object.keys(TALENT_NAME) as TalentKey[]).map((k) => <Bar key={k} label={TALENT_NAME[k]} value={m.talents[k]} max={10} />)}</div>
      {m.alive && <p className="p-sub">{bodyNote(m)}</p>}
      {m.alive && m.ill && <p className="p-flaw">病着：{m.ill.name}</p>}
      {m.flaw && <p className="p-flaw">毛病：{m.flaw}{FLAW_NOTE[m.flaw] ? `。${FLAW_NOTE[m.flaw]}。` : ''}</p>}
      {shown.length > 0 && <ul className="p-life" aria-label="传家簿里的记载">{shown.map((l, i) => <li key={i}><b>{l.year}</b>{l.text}</li>)}</ul>}
      </div>
    </div>
  );
}
