import { NbModal } from './ui/NbModal';
import { OutModal } from './ui/OutModal';
import { villas } from './ui/villa';
import { VillaPanel } from './ui/VillaPanel';
import { staffOf } from './engine/staff';
import { useEffect, useMemo, useRef, useState } from 'react';
import { curCard, currentMonth, repeatLastYear, retire, toggleKids, marriageStyle } from './engine/game';
import type { Member } from './engine/types';
import { WORK_IDS, workCost, workWhy } from './engine/works';
import { ageOf, alive, fixedAssetsValue, head, home, placeOf } from './engine/state';
import { END_YEAR, NEWS, START_YEAR, eraOf, paletteOf, yearName } from './engine/world';
import { monthNameOf } from './engine/life';
import Street from './ui/Street';
import Tree from './ui/Tree';
import HouseView from './ui/HouseView';
import { money } from './ui/format';
import { pushAutosave } from './ui/settings';
import { Start } from './ui/Start';
import { YearFlow, YearStrip } from './ui/YearFlow';
import { themeVars } from './ui/theme';
import { Icon, type IconName } from './ui/icons';
import { HomeTab, type HomeSub } from './ui/HomeTab';
import { Neighbors } from './ui/Neighbors';
import { KinModal } from './ui/Kin';
import { Market, type MarketSub } from './ui/Market';
import { Match, Adopt, Career, Succession, Ending, CardModal, PicModal, HandoverModal, ConfirmRestart } from './ui/Modals';
import { Book } from './ui/Book';
import { Assets } from './ui/Assets';
import { TIPS, Tutorial, SettingsModal } from './ui/SettingsPanel';
import type { Modal, Tab } from './ui/types';
import { useGame } from './ui/useGame';

function Stat({ icon, label, value, bad }: { icon: IconName; label: string; value: React.ReactNode; bad?: boolean }) {
  return <span className={`stat ${bad ? 'bad' : ''}`}><Icon n={icon} /><small>{label}</small><b>{value}</b></span>;
}

/** 画面区：自适应容器宽度，避免重开/二次进入时宽度为 0 导致地图不显示 */
function Stage({ tabs, children }: { tabs: React.ReactNode; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(() => (typeof window !== 'undefined' ? Math.min(Math.max(320, window.innerWidth - 40), 960) : 480));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = (): void => {
      const dpr = window.devicePixelRatio || 1;
      const full = el.clientWidth || Math.max(320, window.innerWidth - 32);
      // 宽屏按视口高度封顶，给下面的数字栏和“下一月”留出位置，不用滚动就能操作
      const avail = window.innerWidth > 900 ? Math.min(full, Math.max(480, ((window.innerHeight - 385) * 16) / 9)) : full;
      const k = Math.max(1, Math.floor((avail * dpr) / 480));
      const cssW = (480 * k) / dpr;
      setW(Math.max(300, cssW > avail || cssW < avail * 0.85 ? Math.min(avail, 1440) : Math.min(cssW, 1440)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener('resize', fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); };
  }, []);
  return <div className="stage-wrap" ref={ref}><div className="stage-col" style={{ width: w }}>{tabs}<div className="stage" data-tour="scene">{children}</div></div></div>;
}

const TABS: [Tab, string][] = [['home', '当家'], ['neighbors', '街坊'], ['market', '商街'], ['tree', '家谱'], ['book', '传家簿'], ['assets', '家产']];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [homeSub, setHomeSub] = useState<HomeSub>('plan');
  const [marketSub, setMarketSub] = useState<MarketSub>('estate');
  const [modal, setModal] = useState<Modal>(null);
  const [share, setShare] = useState(0);
  const [showCfg, setShowCfg] = useState(false);
  const [askRestart, setAskRestart] = useState(false);
  const [tip, setTip] = useState(0);
  const [viewPick, setView] = useState<'street' | 'house' | 'villa'>('street');
  const [villaPick, setVillaPick] = useState('');
  const { fastForwardGen, s, startGame, resetGame, pausedWhy, run, toast, setToast, cfg, setCfg, saved, fastForward, advanceMonth, advance, yearSummary, digest, closeSummary, closeDigest } = useGame(modal);
  const layerFree = !!s && !(s.pics?.length) && !(s.handover && s.handover.year === s.year && s.phase === 'plan') && s.phase !== 'succession';
  const festive = !!s && s.phase === 'plan' && s.acted.length === 0 && !yearSummary;
  const pal = useMemo(() => paletteOf(s?.year ?? START_YEAR), [s?.year]);
  const style = useMemo(() => themeVars(pal.c), [pal]);

  const aside = useRef<HTMLElement>(null);
  const goTab = (k: Tab): void => {
    setTab(k);
    // 窄屏上内容在画面下方：切页时直接带到新页开头
    const el = aside.current;
    if (el && (window.innerWidth <= 900 || el.getBoundingClientRect().top < 0)) el.scrollIntoView({ block: 'start' });
  };

  // 快捷键：有弹窗、引导或正在输入时不响应
  const keys = useRef<(k: string) => void>(() => {});
  keys.current = (k) => {
    if (!s) return;
    if (/^[1-6]$/.test(k)) return goTab(TABS[Number(k) - 1][0]);
    if (s.phase !== 'plan') return;
    if (k === 'n') advanceMonth();
    else if (k === 'y') advance();
    else if (k === 'f') fastForward();
    else if (k === 'g') fastForwardGen();
    else if (k === 'r') run((g) => repeatLastYear(g));
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).closest?.('input:not([type=checkbox]),textarea,select')) return;
      if (document.querySelector('.m-overlay,.yf-back,.m-tour-tip')) return;
      keys.current(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleStart = (g: NonNullable<typeof s>): void => {
    setTab('home');
    setHomeSub('plan');
    setModal(null);
    setShare(0);
    setShowCfg(false);
    setAskRestart(false);
    setView('street');
    startGame(g);
    if (g.year === START_YEAR && g.stats.yearsPlayed === 0) setTip(1);
    else setTip(0);
  };

  const handleRestart = (): void => {
    setAskRestart(false);
    setShowCfg(false);
    setModal(null);
    setTip(0);
    setTab('home');
    setHomeSub('plan');
    setView('street');
    setShare(0);
    resetGame();
  };

  if (!s) return <div className="app" style={style}><Start saved={saved} onStart={handleStart} /></div>;

  const h = head(s);
  // 画面里最多站八个人：当家人和配偶、儿女在前
  const hd = head(s);
  const rank = (m: Member): number => (m.id === hd.id ? 0 : m.spouseId === hd.id || hd.spouseId === m.id ? 1 : m.parents.includes(hd.id) ? 2 : 3);
  const inView = [...home(s)].sort((a, b) => rank(a) - rank(b)).slice(0, 8);
  const villaList = villas(s);
  const villa = villaList.find((v) => v.id === villaPick) ?? villaList[0];
  // 别院空了就回到主街
  const view = viewPick === 'villa' && !villa ? 'street' : viewPick;
  const goVilla = (): void => {
    setHomeSub('tie');
    goTab('home');
    setTimeout(() => document.querySelector('[aria-label="外头的家"]')?.scrollIntoView({ block: 'center' }), 80);
  };
  const outside = alive(s).length - home(s).length;
  const idle = s.assets.debt <= 0 && WORK_IDS.some((id) => !workWhy(s, id) && s.assets.cash + (s.assets.bank ?? 0) > workCost(s, id) * 2);
  const era = eraOf(s.year);
  const card = curCard(s);
  const news = NEWS[s.year];
  const busy = s.phase !== 'plan' || !!yearSummary || !!digest;
  const month = currentMonth(s);
  const nextLabel = s.ap > 1 ? `下一月（${Math.min(12, month + 1)}月）▶` : '结岁进入今年大事 ▶';

  return (
    <div className={`app ${cfg.contrast ? 'hc' : ''}`} style={style}>
      <header className="top top-clean">
        <div className="brand"><h1>传家</h1><small>{s.familyName}家 · 第 {s.gen} 代</small></div>
        <div className="yr" aria-label={`时间 ${yearName(s.year)} ${monthNameOf(month)}`}>
          <b>{yearName(Math.min(s.year, END_YEAR))} · {monthNameOf(month)}</b>
          <span>{era.tag} · {placeOf(s)}</span>
        </div>
        <div className="yearbar">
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
          <Stage key={`stage-${s.seed}`} tabs={(
          <div className="viewtabs" role="tablist" aria-label="画面">
            <button role="tab" aria-selected={view === 'street'} className={view === 'street' ? 'on' : ''} onClick={() => setView('street')}>主街</button>
            <button role="tab" aria-selected={view === 'house'} className={view === 'house' ? 'on' : ''} onClick={() => setView('house')}>家里 · {s.assets.house}</button>
            {villa && <button role="tab" aria-selected={view === 'villa'} className={view === 'villa' ? 'on' : ''} onClick={() => setView('villa')}>别院{villaList.length > 1 ? ` ${villaList.length}` : ''}</button>}
          </div>
          )}>
            {view === 'street'
              ? <Street key={`street-${s.seed}`} s={s} festive={festive} />
              : view === 'villa'
                ? <HouseView key={`villa-${s.seed}-${villa.id}`} festive={festive} maids={villa.servants} house={villa.house} year={s.year} pal={pal.c} people={villa.people.slice(0, 8)} onPick={(id) => (villa.people.find((m) => m.id === id)?.kin ? setModal(`kin:${id}`) : setModal(`out:${id}`))} />
                : <HouseView key={`house-${s.seed}`} festive={festive} guards={staffOf(s, 'guard')} maids={staffOf(s, 'maid')} house={s.assets.house} year={s.year} pal={pal.c} onPick={(id) => setModal(`kin:${id}`)} people={inView.map((m) => ({ id: m.id, name: m.name, sex: m.sex, age: ageOf(s, m), seed: Number(m.id.slice(1)) || 1 }))} />}
          </Stage>
          {view === 'villa' && villaList.length > 1 && (
            <div className="villa-pick" role="group" aria-label="换一处别院">{villaList.map((v) => <button key={v.id} type="button" className={`btn sm ${v.id === villa.id ? 'on' : ''}`} aria-pressed={v.id === villa.id} onClick={() => setVillaPick(v.id)}>{v.label}</button>)}</div>
          )}
          {view === 'villa' && <p className="scene-tip">{villa.text}点画面里的人，看近况。</p>}
          {view === 'villa' && <VillaPanel s={s} id={villa.id} run={run} open={setModal} />}
          {view === 'house' && <p className="scene-tip">点画面里的人看近况{home(s).length > inView.length ? `；屋里站不下，还有 ${home(s).length - inView.length} 人在“当家”页` : ''}</p>}
          <div className="stats panel" data-tour="stats">
            <Stat icon="coin" label="现钱" value={money(s.assets.cash, s.year)} />
            {(s.assets.bank ?? 0) >= 1 && <Stat icon="bank" label="存款" value={money(s.assets.bank ?? 0, s.year)} />}
            <Stat icon="house" label="固定资产" value={money(fixedAssetsValue(s), s.year)} />
            <Stat icon="field" label="农田" value={`${s.assets.land}亩`} />
            <Stat icon="shop" label="门面" value={`${s.assets.shops ?? 0}间`} />
            {s.assets.debt > 0 && <Stat icon="debt" label="债" value={<>▼ {money(s.assets.debt, s.year)}</>} bad />}
            <Stat icon="star" label="名声" value={s.rep >= 100 ? '100（满）' : Math.round(s.rep)} />
            <Stat icon="people" label="家里" value={`${home(s).length}人`} />
            {outside > 0 && <Stat icon="people" label="在外" value={`${outside}人`} />}
            {idle && <button type="button" className="btn sm stat-go" onClick={() => { setMarketSub('works'); goTab('market'); }}>钱有富余，替族里办点事 ▸</button>}
          </div>
          <div className="yearops panel" data-tour="bar">
            <YearStrip s={s} summaryOpen={!!yearSummary} />
            {pausedWhy && <div className="auto-paused" role="alert"><b>⏸ 自动已暂停</b>{pausedWhy}</div>}
            <div className="bar">
              <button className="btn primary lg in-bar" data-tour="endyear" title="快捷键 N" disabled={busy} onClick={advanceMonth}>
                {nextLabel}
              </button>
              <button className="btn in-bar" disabled={busy} onClick={advance} title="直接跳过剩余月份，进入本年事件与结算（快捷键 Y）">过这一年</button>
              <button className="btn" disabled={busy} onClick={fastForward} title="快进到下一件大事，最多 5 年（快捷键 F）">快进 ⏩</button>
              <button className="btn" disabled={busy} onClick={fastForwardGen} title="一直走到交班；碰上时代大事、有人托孤会停下，旧事回响先替你应下，写在汇总里（快捷键 G）">快进到交班</button>
              <button className="btn" data-tour="retire" disabled={busy || ageOf(s, h) < 60} onClick={() => run((g) => retire(g))} title="六十岁后可主动交班">交班</button>
              <span className="bar-sep" />
              <label className="chk"><input type="checkbox" checked={s.wantKids} onChange={() => run((g) => toggleKids(g))} />要孩子</label>
              <label className="chk" data-tour="auto"><input type="checkbox" checked={cfg.auto} onChange={() => setCfg({ ...cfg, auto: !cfg.auto })} />自动过年</label>
              <button className={`btn sm ${cfg.speed === 2 ? 'on' : ''}`} aria-pressed={cfg.speed === 2} onClick={() => setCfg({ ...cfg, speed: cfg.speed === 2 ? 1 : 2 })}>{cfg.speed === 2 ? '2 倍速' : '1 倍速'}</button>
              <button className="btn ghost sm" onClick={() => { pushAutosave(s, true); setToast('已手动存档'); }}>存档</button>
            </div>
          </div>
        </section>

        <aside className="right panel" ref={aside} data-tour="tabs">
          <nav className="tabs" role="tablist">
            {TABS.map(([k, n]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => goTab(k)}>{n}</button>
            ))}
          </nav>
          {tab === 'home' && <HomeTab s={s} run={run} open={setModal} sub={homeSub} setSub={setHomeSub} />}
          {tab === 'neighbors' && <Neighbors s={s} run={run} open={setModal} />}
          {tab === 'market' && <Market start={marketSub} onSub={setMarketSub} s={s} run={run} />}
          {tab === 'tree' && <Tree s={s} open={setModal} />}
          {tab === 'book' && <Book s={s} />}
          {tab === 'assets' && <Assets s={s} run={run} />}
        </aside>
      </main>

      {/* 窄屏：过日子的按钮固定在底部，翻到哪一页都够得着 */}
      <div className="dock">
        <span className="dock-info"><b>{monthNameOf(month)}</b><small>{money(s.assets.cash, s.year)}</small></span>
        <button className="btn primary" data-tour="endyear" disabled={busy} onClick={advanceMonth}>{nextLabel}</button>
        <button className="btn" disabled={busy} onClick={advance}>过这一年</button>
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}

      {askRestart && <ConfirmRestart close={() => setAskRestart(false)} ok={handleRestart} />}

      {showCfg && <SettingsModal cfg={cfg} setCfg={setCfg} close={() => setShowCfg(false)} s={s} run={run} onLoad={(g) => { handleStart(g); setToast(`读取了${yearName(g.year)}的存档`); }} />}

      {tip > 0 && s.phase === 'plan' && <Tutorial step={tip} next={() => setTip(tip >= TIPS.length ? 0 : tip + 1)} close={() => setTip(0)} />}

      {modal === 'match' && <Match s={s} run={run} close={() => setModal(null)} />}
      {modal === 'adopt' && <Adopt s={s} run={run} close={() => setModal(null)} />}
      {modal?.startsWith('kin:') && s.phase === 'plan' && !s.pics?.length && <KinModal s={s} id={modal.slice(4)} run={run} close={() => setModal(null)} onPick={(k) => setModal(`kin:${k}`)} />}
      {modal?.startsWith('nb:') && s.phase === 'plan' && !s.pics?.length && <NbModal s={s} id={modal.slice(3)} run={run} close={() => setModal(null)} />}
      {modal?.startsWith('out:') && s.phase === 'plan' && !s.pics?.length && <OutModal s={s} id={modal.slice(4)} run={run} close={() => setModal(null)} onPick={(k) => setModal(`out:${k}`)} manage={() => { setModal(null); goVilla(); }} />}
      {modal === 'career' && <Career s={s} run={run} close={() => setModal(null)} />}

      {s.phase === 'cards' && card && <CardModal s={s} run={run} />}

      {s.phase === 'succession' && <Succession s={s} share={share} setShare={setShare} run={run} />}

      <PicModal s={s} run={run} />
      <HandoverModal s={s} run={run} />
      <YearFlow s={s} summary={layerFree ? yearSummary : null} digest={layerFree ? digest : null} onNext={closeSummary} onCloseDigest={closeDigest} />

      {s.phase === 'over' && s.ending && <Ending s={s} onRestart={handleRestart} />}
    </div>
  );
}
