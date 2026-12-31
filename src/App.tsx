import { useEffect, useMemo, useRef, useState } from 'react';
import { curCard, retire, toggleKids, marriageStyle } from './engine/game';
import { ageOf, alive, factor, head, home, wealth } from './engine/state';
import { ERAS, END_YEAR, NEWS, PALETTES, START_YEAR, eraOf, paletteOf } from './engine/world';
import Street from './ui/Street';
import Tree from './ui/Tree';
import HouseView from './ui/HouseView';
import { SAVE_KEY, money } from './ui/format';
import { pushAutosave } from './ui/settings';
import { Start } from './ui/Start';
import { YearFlow, YearStrip } from './ui/YearFlow';
import { midOf, themeVars } from './ui/theme';
import { Icon, type IconName } from './ui/icons';
import { HomeTab } from './ui/HomeTab';
import { Match, Adopt, Career, Succession, Ending, CardModal, PicModal, HandoverModal, ConfirmRestart } from './ui/Modals';
import { Book } from './ui/Book';
import { Assets } from './ui/Assets';
import { TIPS, Tutorial, SettingsModal } from './ui/SettingsPanel';
import type { Modal, Tab } from './ui/types';
import { useGame } from './ui/useGame';


const SPAN = END_YEAR - START_YEAR;
const pct = (y: number): number => (Math.min(Math.max(y, START_YEAR), END_YEAR) - START_YEAR) / SPAN * 100;

/** 186 年卷轴：色带 = 各年代色板，十年一档刻度，已走过的亮、没走到的压暗 */
function Scroll({ year }: { year: number }) {
  const cur = Math.min(year, END_YEAR);
  return (
    <div className="scroll" data-tour="scroll" role="img" aria-label={`${START_YEAR} 到 ${END_YEAR} 年的卷轴，现在是 ${cur} 年`}>
      <span className="sc-cap l" />
      <div className="sc-track">
        {PALETTES.map((p) => {
          const m = midOf(p.c);
          return <i key={p.name} className="sc-band" title={`${p.from}–${p.to} ${p.name}`} style={{ left: `${pct(p.from)}%`, width: `${pct(p.to + 1) - pct(p.from)}%`, background: m, boxShadow: `inset 0 -4px 0 ${p.c[1]}` }} />;
        })}
        <i className="sc-future" style={{ left: `${pct(cur)}%` }} />
        {ERAS.map((e, i) => <i key={e.y} className={`sc-tick ${e.y % 50 === 0 ? 'big' : ''}`} style={{ left: `${pct(e.y)}%` }} title={`${e.y}年代 ${e.tag}`} data-i={i} />)}
        <i className="sc-ptr" style={{ left: `${pct(cur)}%` }} />
      </div>
      <span className="sc-cap r" />
      <div className="sc-labels" aria-hidden="true">
        {[1840, 1900, 1950, 2000, 2026].map((y) => <span key={y} style={{ left: `${pct(y)}%` }}>{y}</span>)}
      </div>
    </div>
  );
}

function Stat({ icon, label, value, bad }: { icon: IconName; label: string; value: React.ReactNode; bad?: boolean }) {
  return <span className={`stat ${bad ? 'bad' : ''}`}><Icon n={icon} /><small>{label}</small><b>{value}</b></span>;
}

/** 画面区：按设备像素的整数倍缩放 480×270，居中 */
function Stage({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(480);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = (): void => {
      const dpr = window.devicePixelRatio || 1;
      const avail = el.clientWidth;
      const k = Math.max(1, Math.floor((avail * dpr) / 480));
      const cssW = (480 * k) / dpr;
      // shortcut: 窄屏上整数倍会缩得太小，改为铺满可用宽度（像素不再严格整数），宽屏仍按设备像素整数倍
      setW(cssW > avail || cssW < avail * 0.85 ? Math.min(avail, 1440) : Math.min(cssW, 1440));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div className="stage-wrap" ref={ref}><div className="stage" data-tour="scene" style={{ width: w }}>{children}</div></div>;
}

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [modal, setModal] = useState<Modal>(null);
  const [share, setShare] = useState(0);
  const [showCfg, setShowCfg] = useState(false);
  const [askRestart, setAskRestart] = useState(false);
  const [tip, setTip] = useState(0);
  const [view, setView] = useState<'street' | 'house'>('street');
  const { s, setS, pausedWhy, run, toast, setToast, cfg, setCfg, saved, fastForward, advance, yearSummary, digest, closeSummary, closeDigest } = useGame(modal);
  const layerFree = !!s && !(s.pics?.length) && !(s.handover && s.handover.year === s.year && s.phase === 'plan') && s.phase !== 'succession';
  const festive = !!s && s.phase === 'plan' && s.acted.length === 0 && !yearSummary;
  const pal = useMemo(() => paletteOf(s?.year ?? START_YEAR), [s?.year]);
  const style = useMemo(() => themeVars(pal.c), [pal]);

  if (!s) return <div className="app" style={style}><Start saved={saved} onStart={(g) => { setS(g); if (g.year === START_YEAR && g.stats.yearsPlayed === 0) setTip(1); }} /></div>;

  const h = head(s);
  const era = eraOf(s.year);
  const card = curCard(s);
  const news = NEWS[s.year];
  const busy = s.phase !== 'plan' || !!yearSummary || !!digest;

  return (
    <div className={`app ${cfg.contrast ? 'hc' : ''}`} style={style}>
      <header className="top">
        <div className="brand"><h1>传家</h1><small>{s.familyName}家 · 第 {s.gen} 代</small></div>
        <div className="yr" aria-label={`年份 ${s.year}`}><b>{Math.min(s.year, END_YEAR)}</b><span>{era.tag}</span></div>
        <div className="yearbar">
          <Scroll year={s.year} />
          <div className="yb-info" title={`${news ?? era.news} · 婚俗：${marriageStyle(s)}`}>
            <b>{news ? '今年' : '世道'}</b>{news ?? era.news}<em>·</em><b>物件</b>{era.thing}<em>·</em><b>婚俗</b>{marriageStyle(s)}
          </div>
        </div>
        <div className="top-actions">
          <button className="btn ghost" onClick={() => setShowCfg(true)} aria-label="设置">设置</button>
          <button className="btn ghost danger" onClick={() => setAskRestart(true)}>重开</button>
        </div>
      </header>

      <main className="main">
        <section className="left">
          <div className="viewtabs" role="tablist" aria-label="画面">
            <button role="tab" aria-selected={view === 'street'} className={view === 'street' ? 'on' : ''} onClick={() => setView('street')}>主街</button>
            <button role="tab" aria-selected={view === 'house'} className={view === 'house' ? 'on' : ''} onClick={() => setView('house')}>家里 · {s.assets.house}</button>
          </div>
          <Stage>
            {view === 'street' ? <Street s={s} festive={festive} /> : <HouseView festive={festive} house={s.assets.house} year={s.year} pal={pal.c} people={home(s).slice(0, 8).map((m) => ({ sex: m.sex, age: ageOf(s, m), seed: Number(m.id.slice(1)) || 1 }))} />}
          </Stage>
          <div className="stats panel" data-tour="stats">
            <Stat icon="house" label="家产" value={money(wealth(s) * factor(s), s.year)} />
            <Stat icon="coin" label="现金" value={money(s.assets.cash, s.year)} />
            {s.assets.debt > 0 && <Stat icon="debt" label="债" value={<>▼ {money(s.assets.debt, s.year)}</>} bad />}
            <Stat icon="star" label="名声" value={Math.round(s.rep)} />
            <Stat icon="tree" label="代" value={`第 ${s.gen} 代`} />
            <Stat icon="people" label="在世" value={`${alive(s).length} 人`} />
          </div>
          <div className="yearops panel" data-tour="bar">
            <YearStrip s={s} summaryOpen={!!yearSummary} />
            {pausedWhy && <div className="auto-paused" role="alert"><b>⏸ 自动已暂停</b>{pausedWhy}</div>}
            <div className="bar">
              <button className="btn primary lg" data-tour="endyear" disabled={busy} onClick={advance}>过这一年 ▶</button>
              <button className="btn" disabled={busy} onClick={fastForward} title="快进到下一件大事，最多 5 年">快进 ⏩</button>
              <button className="btn" data-tour="retire" disabled={busy || ageOf(s, h) < 60} onClick={() => run((g) => retire(g))} title="六十岁后可主动交班">交班</button>
              <span className="bar-sep" />
              <label className="chk"><input type="checkbox" checked={s.wantKids} onChange={() => run((g) => toggleKids(g))} />要孩子</label>
              <label className="chk" data-tour="auto"><input type="checkbox" checked={cfg.auto} onChange={() => setCfg({ ...cfg, auto: !cfg.auto })} />自动过年</label>
              <button className={`btn sm ${cfg.speed === 2 ? 'on' : ''}`} aria-pressed={cfg.speed === 2} onClick={() => setCfg({ ...cfg, speed: cfg.speed === 2 ? 1 : 2 })}>{cfg.speed === 2 ? '2 倍速' : '1 倍速'}</button>
              <button className="btn ghost sm" onClick={() => { pushAutosave(s, true); setToast('已手动存档'); }}>存档</button>
            </div>
          </div>
        </section>

        <aside className="right panel" data-tour="tabs">
          <nav className="tabs" role="tablist">
            {([['home', '当家'], ['tree', '家谱'], ['book', '传家簿'], ['assets', '家产']] as [Tab, string][]).map(([k, n]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>
            ))}
          </nav>
          {tab === 'home' && <HomeTab s={s} run={run} open={setModal} />}
          {tab === 'tree' && <Tree s={s} />}
          {tab === 'book' && <Book s={s} />}
          {tab === 'assets' && <Assets s={s} run={run} />}
        </aside>
      </main>

      {toast && <div className="toast" role="status">{toast}</div>}

      {askRestart && <ConfirmRestart close={() => setAskRestart(false)} ok={() => { setAskRestart(false); localStorage.removeItem(SAVE_KEY); setS(null); }} />}

      {showCfg && <SettingsModal cfg={cfg} setCfg={setCfg} close={() => setShowCfg(false)} onLoad={(g) => { setS(g); setShowCfg(false); setToast(`读取了 ${g.year} 年的存档`); }} />}

      {tip > 0 && s.phase === 'plan' && <Tutorial step={tip} next={() => setTip(tip >= TIPS.length ? 0 : tip + 1)} close={() => setTip(0)} />}

      {modal === 'match' && <Match s={s} run={run} close={() => setModal(null)} />}
      {modal === 'adopt' && <Adopt s={s} run={run} close={() => setModal(null)} />}
      {modal === 'career' && <Career s={s} run={run} close={() => setModal(null)} />}

      {s.phase === 'cards' && card && <CardModal s={s} run={run} />}

      {s.phase === 'succession' && <Succession s={s} share={share} setShare={setShare} run={run} />}

      <PicModal s={s} run={run} />
      <HandoverModal s={s} run={run} />
      <YearFlow s={s} summary={layerFree ? yearSummary : null} digest={layerFree ? digest : null} onNext={closeSummary} onCloseDigest={closeDigest} />

      {s.phase === 'over' && s.ending && <Ending s={s} onRestart={() => { localStorage.removeItem(SAVE_KEY); setS(null); }} />}
    </div>
  );
}
