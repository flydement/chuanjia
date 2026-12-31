import { useMemo, useState } from 'react';
import {
  curCard, endPlan, retire, toggleKids, marriageStyle } from './engine/game';
import { ageOf, alive, factor, head, home, wealth } from './engine/state';
import { ERAS, END_YEAR, START_YEAR, eraOf, paletteOf } from './engine/world';
import Street from './ui/Street';
import Tree from './ui/Tree';
import HouseView from './ui/HouseView';
import { SAVE_KEY, money } from './ui/format';
import { pushAutosave } from './ui/settings';
import { Start } from './ui/Start';
import { HomeTab } from './ui/HomeTab';
import { Match, Adopt, Career, Succession, Ending, CardModal, PicModal, HandoverModal } from './ui/Modals';
import { Book } from './ui/Book';
import { Assets } from './ui/Assets';
import { TIPS, Tutorial, SettingsModal } from './ui/SettingsPanel';
import type { Modal, Tab } from './ui/types';
import { useGame } from './ui/useGame';


export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [modal, setModal] = useState<Modal>(null);
  const [share, setShare] = useState(1);
  const [showCfg, setShowCfg] = useState(false);
  const [tip, setTip] = useState(0);
  const [view, setView] = useState<'street' | 'house'>('street');
  const { s, setS, run, toast, setToast, cfg, setCfg, saved, fastForward } = useGame(modal);
  const pal = useMemo(() => paletteOf(s?.year ?? 1840), [s?.year]);
  const style = { '--c0': pal.c[0], '--c1': pal.c[1], '--c2': pal.c[2], '--c3': pal.c[3], '--c4': pal.c[4] } as React.CSSProperties;

  if (!s) return <div className="app" style={style}><Start saved={saved} onStart={(g) => { setS(g); if (g.year === START_YEAR && g.stats.yearsPlayed === 0) setTip(1); }} /></div>;

  const h = head(s);
  const era = eraOf(s.year);
  const card = curCard(s);

  return (
    <div className={`app ${cfg.contrast ? 'hc' : ''}`} style={style}>
      <header className="top">
        <h1>传家</h1>
        <div className="yearbar" aria-label={`年份 ${s.year}`}>
          <div className="yb-track">
            {ERAS.map((e) => <span key={e.y} className="yb-tick" style={{ left: `${((e.y - START_YEAR) / (END_YEAR - START_YEAR)) * 100}%` }} title={`${e.y}s ${e.tag}`} />)}
            <div className="yb-pointer" style={{ left: `${(Math.min(s.year, END_YEAR) - START_YEAR) / (END_YEAR - START_YEAR) * 100}%` }}><b>{Math.min(s.year, END_YEAR)}</b></div>
          </div>
          <div className="yb-info"><b>{era.tag}</b>　{era.news}　· 婚俗：{marriageStyle(s)}　· 色板：{pal.name}</div>
        </div>
        <div className="top-actions">
          <button onClick={() => setShowCfg(true)} aria-label="设置">设置</button>
          <button onClick={() => { if (confirm('放弃这一局，回到开始？')) { localStorage.removeItem(SAVE_KEY); setS(null); } }}>重开</button>
        </div>
      </header>

      <main className="main">
        <section className="left">
          <div className="viewtabs" role="tablist" aria-label="画面">
            <button role="tab" aria-selected={view === 'street'} className={view === 'street' ? 'on' : ''} onClick={() => setView('street')}>主街</button>
            <button role="tab" aria-selected={view === 'house'} className={view === 'house' ? 'on' : ''} onClick={() => setView('house')}>家里 · {s.assets.house}</button>
          </div>
          {view === 'street' ? <Street s={s} /> : <HouseView house={s.assets.house} year={s.year} pal={pal.c} people={home(s).slice(0, 8).map((m) => ({ sex: m.sex, age: ageOf(s, m), seed: Number(m.id.slice(1)) || 1 }))} />}
          <div className="stats">
            <span>家产 <b>{money(wealth(s) * factor(s), s.year)}</b></span>
            <span>现金 <b>{money(s.assets.cash, s.year)}</b></span>
            {s.assets.debt > 0 && <span className="bad">▼ 债 <b>{money(s.assets.debt, s.year)}</b></span>}
            <span>名声 <b>{Math.round(s.rep)}</b></span>
            <span>第 {s.gen} 代</span>
            <span>在世 {alive(s).length} 人</span>
          </div>
          {s.report && s.phase === 'plan' && (
            <div className="report" role="status">
              <b>{s.report.year}年末：</b>{s.report.lines.join(' ')}
              {s.report.births.length > 0 && <> 添丁：{s.report.births.join('、')}。</>}
              {s.report.deaths.length > 0 && <> 故去：{s.report.deaths.join('、')}。</>}
            </div>
          )}
          <div className="bar">
            <button className="primary" disabled={s.phase !== 'plan'} onClick={() => run((g) => { endPlan(g); })}>过这一年 ▶</button>
            <button disabled={s.phase !== 'plan'} onClick={fastForward}>快进 ⏩</button>
            <button disabled={s.phase !== 'plan' || ageOf(s, h) < 60} onClick={() => run((g) => retire(g))} title="六十岁后可主动交班">交班</button>
            <label className="chk"><input type="checkbox" checked={s.wantKids} onChange={() => run((g) => toggleKids(g))} />要孩子</label>
            <label className="chk"><input type="checkbox" checked={cfg.auto} onChange={() => setCfg({ ...cfg, auto: !cfg.auto })} />自动过年</label>
            <button className={cfg.speed === 2 ? 'on' : ''} aria-pressed={cfg.speed === 2} onClick={() => setCfg({ ...cfg, speed: cfg.speed === 2 ? 1 : 2 })}>{cfg.speed === 2 ? '2 倍速' : '1 倍速'}</button>
            <button onClick={() => { pushAutosave(s, true); setToast('已手动存档'); }}>存档</button>
          </div>
        </section>

        <aside className="right">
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

      {showCfg && <SettingsModal cfg={cfg} setCfg={setCfg} close={() => setShowCfg(false)} onLoad={(g) => { setS(g); setShowCfg(false); setToast(`读取了 ${g.year} 年的存档`); }} />}

      {tip > 0 && s.phase === 'plan' && <Tutorial step={tip} next={() => setTip(tip >= TIPS.length ? 0 : tip + 1)} close={() => setTip(0)} />}

      {modal === 'match' && <Match s={s} run={run} close={() => setModal(null)} />}
      {modal === 'adopt' && <Adopt s={s} run={run} close={() => setModal(null)} />}
      {modal === 'career' && <Career s={s} run={run} close={() => setModal(null)} />}

      {s.phase === 'cards' && card && <CardModal s={s} run={run} />}

      {s.phase === 'succession' && <Succession s={s} share={share} setShare={setShare} run={run} />}

      <PicModal s={s} run={run} />
      <HandoverModal s={s} run={run} />

      {s.phase === 'over' && s.ending && <Ending s={s} onRestart={() => { localStorage.removeItem(SAVE_KEY); setS(null); }} />}
    </div>
  );
}

