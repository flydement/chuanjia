import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameState, Member, Sex } from './engine/types';
import { TALENT_NAME } from './engine/types';
import {
  ACTIONS, SHARES, act, canAct, careerOptions, candidates, choose, curCard, doCareer, endPlan, marry, newGame, retire, sellHeirloom, sellLand, succeed, takeOrphan, toggleKids, depthOf, heirloomValue, marriageStyle,
} from './engine/game';
import type { ActionId } from './engine/game';
import { actor, ageOf, alive, byId, factor, head, home, spouseOf, wealth } from './engine/state';
import { ENDING_DEFS, ERAS, END_YEAR, START_YEAR, STYLES, eraOf, jobById, jobLevel, LEVEL_NAME, paletteOf, SURNAMES } from './engine/world';
import { cardStats } from './engine/events';
import { pickOption } from './engine/bot';
import Street from './ui/Street';
import Tree from './ui/Tree';
import Illustration from './ui/Illustration';
import HouseView from './ui/HouseView';
import type { IllustKind } from './ui/art/illust';
import { SAVE_KEY, eduName, money, originBadge, talentLine } from './ui/format';
import { setMuted, sfx, startMusic, stopMusic } from './ui/sound';
import { loadSettings, saveSettings, pushAutosave, readAutosaves } from './ui/settings';
import type { Settings } from './ui/settings';

type Tab = 'home' | 'tree' | 'book' | 'assets';
type Modal = null | 'match' | 'adopt' | 'career';

function load(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    return s && s.v === 1 ? s : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [s, setS] = useState<GameState | null>(null);
  const [tab, setTab] = useState<Tab>('home');
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState('');
  const [share, setShare] = useState(1);
  const [saved] = useState(() => load());
  const [cfg, setCfg] = useState<Settings>(() => loadSettings());
  const [showCfg, setShowCfg] = useState(false);
  const [tip, setTip] = useState(0);
  const [view, setView] = useState<'street' | 'house'>('street');
  const yearRef = useRef(1840);
  yearRef.current = s?.year ?? 1840;

  const run = useCallback((fn: (g: GameState) => string | void) => {
    setS((cur) => {
      if (!cur) return cur;
      const g = structuredClone(cur);
      const msg = fn(g);
      if (msg) setToast(msg);
      return g;
    });
  }, []);

  useEffect(() => {
    if (!s) return;
    if (s.phase === 'plan' || s.phase === 'over' || s.phase === 'succession') {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(s));
      } catch {
        setToast('存档失败：浏览器存储不可用');
      }
    }
  }, [s]);

  // 设置：音效、音乐、字号、减弱动效
  useEffect(() => {
    saveSettings(cfg);
    setMuted(!cfg.sound);
    document.documentElement.style.fontSize = `${cfg.font}px`;
    document.documentElement.classList.toggle('reduce', cfg.reduce);
    if (cfg.music && cfg.sound) startMusic(() => yearRef.current);
    else stopMusic();
    return () => stopMusic();
  }, [cfg]);

  // 大事年、交班年自动存档
  const lastAuto = useRef(0);
  useEffect(() => {
    if (!s || s.phase !== 'plan') return;
    const big = s.handover?.year === s.year || s.ledger.some((l) => l.big && l.year === s.year - 1 && /时代|成了亲|出生|交给/.test(l.text));
    if (big && lastAuto.current !== s.year) {
      lastAuto.current = s.year;
      pushAutosave(s);
    }
  }, [s]);

  // 年终音效
  const lastYear = useRef(0);
  useEffect(() => {
    if (!s || !s.report || lastYear.current === s.report.year) return;
    lastYear.current = s.report.year;
    if (s.report.deaths.length) sfx('death', s.year);
    else if (s.report.births.length) sfx('birth', s.year);
    else sfx('year', s.year);
  }, [s]);

  // 自动过年：普通年 1x 约 6 秒、2x 约 3 秒；普通事件卡自动替你选，大事停表
  useEffect(() => {
    if (!s || !cfg.auto || modal) return;
    const busy = (s.handover && s.handover.year === s.year) || (s.pics?.length ?? 0) > 0;
    if (busy) return;
    const cur = curCard(s);
    const wait = (cfg.speed === 2 ? 1 : 2) * (s.phase === 'cards' ? 1600 : 1400);
    if (s.phase === 'plan') {
      const t = setTimeout(() => run((g) => { if (g.phase === 'plan') endPlan(g); }), wait);
      return () => clearTimeout(t);
    }
    if (s.phase === 'cards' && cur && !cur.big && cur.kind !== 'echo') {
      const t = setTimeout(() => run((g) => { const c = curCard(g); if (c && !c.big) choose(g, pickOption(g, c.options)); }), wait);
      return () => clearTimeout(t);
    }
  }, [s, cfg.auto, cfg.speed, modal, run]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const pal = useMemo(() => paletteOf(s?.year ?? 1840), [s?.year]);
  const style = { '--c0': pal.c[0], '--c1': pal.c[1], '--c2': pal.c[2], '--c3': pal.c[3], '--c4': pal.c[4] } as React.CSSProperties;

  if (!s) return <div className="app" style={style}><Start saved={saved} onStart={(g) => { setS(g); if (g.year === START_YEAR && g.stats.yearsPlayed === 0) setTip(1); }} /></div>;

  const h = head(s);
  const era = eraOf(s.year);
  const card = curCard(s);

  const fastForward = (): void =>
    run((g) => {
      let n = 0;
      let msg = '';
      while (g.phase === 'plan' && n < 30 && g.year <= END_YEAR) {
        const y0 = g.year;
        endPlan(g);
        while ((g.phase as string) === 'cards') {
          const c = curCard(g);
          if (!c) break;
          if (c.big) break;
          choose(g, pickOption(g, c.options));
        }
        n += 1;
        if (g.phase !== 'plan') break;
        if (g.report && (g.report.births.length || g.report.deaths.length)) break;
        void y0;
      }
      if ((g.phase as string) === 'cards') msg = `快进到${g.year}年的大事。`;
      else if (n > 0) msg = `快进了 ${n} 年。`;
      return msg;
    });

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

      {s.phase === 'cards' && card && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={card.title}>
          <div className={`card ${card.big ? 'big' : ''}`}>
            <div className="card-tag">{card.big ? `${s.year}年 · 时代大事` : card.kind === 'echo' ? '跨代回响' : card.kind === 'epoch' ? '大事' : `${s.year}年`}</div>
            <h2>{card.title}</h2>
            <p>{card.text}</p>
            <div className="opts">
              {card.options.map((o, i) => {
                const lack = !!o.need && s.assets.cash < o.need * factor(s);
                return <button key={i} disabled={lack} onClick={() => { sfx('click', s.year); run((g) => { choose(g, i); }); }}>{o.label}</button>;
              })}
            </div>
          </div>
        </div>
      )}

      {s.phase === 'succession' && <Succession s={s} share={share} setShare={setShare} run={run} />}

      {s.phase !== 'cards' && s.phase !== 'over' && (s.pics?.length ?? 0) > 0 && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="插画">
          <div className="card wide picwrap">
            <Illustration kind={s.pics![0].kind as IllustKind} year={s.pics![0].year} pal={paletteOf(s.pics![0].year).c} caption={s.pics![0].caption} />
            <div className="opts"><button className="primary" autoFocus onClick={() => run((g) => { g.pics?.shift(); })}>继续</button></div>
          </div>
        </div>
      )}

      {!(s.pics?.length) && s.handover && s.phase === 'plan' && s.handover.year === s.year && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="传家簿一页">
          <div className="card book-page">
            <div className="card-tag">传家簿 · {s.handover.year}年</div>
            <h2>{s.handover.from} → {s.handover.to}</h2>
            <ul>{s.handover.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            <div className="opts"><button className="primary" onClick={() => run((g) => { g.handover = null; })}>翻过这一页</button></div>
          </div>
        </div>
      )}

      {s.phase === 'over' && s.ending && <Ending s={s} onRestart={() => { localStorage.removeItem(SAVE_KEY); setS(null); }} />}
    </div>
  );
}

function Start({ onStart, saved }: { onStart: (g: GameState) => void; saved: GameState | null }) {
  const [sex, setSex] = useState<Sex>('m');
  const [fam, setFam] = useState(SURNAMES[0]);
  const st = cardStats();
  return (
    <div className="start">
      <h1>传家</h1>
      <p className="sub">你这一代怎么活，就是下一代的起点。</p>
      <p>1840 年，清溪县。你是一个十八岁的当家人。往后一百八十六年，你替每一代人做选择：和谁成家，什么时候，生几个，承家业还是闯新行。攒下的、欠下的、教出来的，都会传给下一代。</p>
      <div className="field"><label>当家人</label>
        <div className="seg">
          <button className={sex === 'm' ? 'on' : ''} onClick={() => setSex('m')}>男</button>
          <button className={sex === 'f' ? 'on' : ''} onClick={() => setSex('f')}>女</button>
        </div>
        <small>性别只改变经历（事件和行当），不改变数值难度。</small>
      </div>
      <div className="field"><label>家姓</label>
        <div className="seg wrap">{SURNAMES.map((x) => <button key={x} className={fam === x ? 'on' : ''} onClick={() => setFam(x)}>{x}</button>)}</div>
      </div>
      <div className="opts">
        <button className="primary" onClick={() => onStart(newGame((Date.now() & 0x7fffffff) | 0, sex, fam))}>开始：{fam}家</button>
        {saved && <button onClick={() => onStart(saved)}>继续：{saved.familyName}家 · {saved.year}年</button>}
      </div>
      <small className="foot">内容：{st.total} 张事件卡（时代大事 {st.epoch}、回响 {st.echo}、女性专属 {st.female}、男性专属 {st.male}、领养 {st.adopt}）。存档在本机浏览器。</small>
    </div>
  );
}

function MemberRow({ s, m }: { s: GameState; m: Member }) {
  const j = jobById(m.job);
  return (
    <li className={`mrow ${m.id === s.headId ? 'is-head' : ''}`}>
      <b>{m.name}</b>{originBadge(m) && <i className="badge">{originBadge(m)}</i>}
      <span>{ageOf(s, m)}岁 · {m.sex === 'm' ? '男' : '女'}{m.inLaw ? ' · 配偶' : ''}</span>
      <span>{j ? `${j.name}(${LEVEL_NAME[jobLevel(m.jobYears)]})` : ageOf(s, m) < 6 ? '幼' : '在学'} · {eduName(m.edu)}</span>
      <span className="hp"><em style={{ width: `${m.health}%` }} /></span>
      {m.flaw && <small>毛病：{m.flaw}</small>}
    </li>
  );
}

function HomeTab({ s, run, open }: { s: GameState; run: (f: (g: GameState) => string | void) => void; open: (m: Modal) => void }) {
  const a = actor(s);
  const h = head(s);
  const j = jobById(a.job);
  const sp = spouseOf(s, a);
  const doAct = (id: ActionId): void => {
    if (id === 'match') {
      run((g) => act(g, 'match'));
      open('match');
    } else if (id === 'adopt') {
      run((g) => act(g, 'adopt'));
      open('adopt');
    } else if (id === 'career') open('career');
    else run((g) => act(g, id));
  };
  return (
    <div className="tab">
      <div className="headcard">
        <h2>{h.name}{s.regentId ? <small>（年幼，{byId(s, s.regentId)?.name}代管）</small> : null}</h2>
        <p>{ageOf(s, h)}岁 · {h.sex === 'm' ? '男当家' : '女当家'} · {j ? `${j.name}·${LEVEL_NAME[jobLevel(a.jobYears)]}` : '暂无行当'} · {eduName(a.edu)}</p>
        <p className="tal">{talentLine(a)} · {a.trait}</p>
        {s.goal && <p className={`goal ${s.goal.done ? 'done' : ''}`}>{s.goal.done ? '✓' : '◇'} 今年的小目标：{s.goal.text}</p>}
        <p>配偶：{sp ? sp.name : '无'}{s.marriage !== 'none' && sp ? `（${s.marriage}）` : ''}　行动点：{'●'.repeat(s.ap)}{'○'.repeat(Math.max(0, 2 - s.ap))}</p>
      </div>
      <div className="acts">
        {ACTIONS.map((x) => {
          const why = canAct(s, x.id);
          return <button key={x.id} disabled={!!why} title={why ?? x.desc} onClick={() => doAct(x.id)}><b>{x.name}</b><small>{why ?? x.desc}</small></button>;
        })}
      </div>
      <h3>家里人</h3>
      <ul className="members">{home(s).map((m) => <MemberRow key={m.id} s={s} m={m} />)}</ul>
    </div>
  );
}

function Match({ s, run, close }: { s: GameState; run: (f: (g: GameState) => string | void) => void; close: () => void }) {
  const a = actor(s);
  const [type, setType] = useState<GameState['marriage']>(a.sex === 'f' ? '招婿' : '娶妻');
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="相亲">
      <div className="card wide">
        <div className="card-tag">{s.year}年 · {marriageStyle(s)}</div>
        <h2>媒人带来了三位对象</h2>
        {a.sex === 'f' && <div className="seg"><button className={type === '招婿' ? 'on' : ''} onClick={() => setType('招婿')}>招婿入赘（孩子随母姓）</button><button className={type === '两头婚' ? 'on' : ''} onClick={() => setType('两头婚')}>两头婚（随父随母协商）</button></div>}
        <div className="suitors">
          {s.suitors.map((x) => (
            <div key={x.id} className="suitor">
              <b>{x.name}</b>
              <span>{x.age}岁{x.widowed ? ' · 丧偶' : ''}{x.hasKid ? ' · 带娃' : ''}</span>
              <span>家境 {x.family}　品性 {x.virtue}　才干 {x.skill}　相貌 {x.looks}</span>
              <span>{x.dowry >= 0 ? '带来' : '需备'} {Math.abs(Math.round(x.dowry * factor(s)))}{s.year < 1912 ? '两' : '元'}</span>
              <span className="flaw">{x.revealed ? (x.flaw ? `打听到：${x.flaw}` : '打听过：没有毛病') : '（没打听）'}</span>
              <button className="primary" onClick={() => { run((g) => { const t = g.suitors.find((y) => y.id === x.id); if (t) return marry(g, t, type); }); sfx('wedding', s.year); close(); }}>就是这位</button>
            </div>
          ))}
        </div>
        <div className="opts">
          <button disabled={!!canAct(s, 'ask')} onClick={() => run((g) => act(g, 'ask'))}>花 1 点行动打听一位</button>
          <button onClick={close}>再等等</button>
        </div>
      </div>
    </div>
  );
}

function Adopt({ s, run, close }: { s: GameState; run: (f: (g: GameState) => string | void) => void; close: () => void }) {
  const kind = s.year >= 1992 ? '领养' : s.year >= 1900 ? '抱养' : '过继';
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="领养">
      <div className="card wide">
        <div className="card-tag">{s.year}年 · {kind}</div>
        <h2>三个孩子等着一个家</h2>
        <p>领养的孩子写进家谱，与亲生子女同权，也能接班。</p>
        <div className="suitors">
          {s.orphans.map((o) => (
            <div key={o.id} className="suitor">
              <b>{o.name}</b>
              <span>{o.age}岁 · {o.sex === 'm' ? '男' : '女'}</span>
              <span>{o.note}</span>
              <span>{(Object.keys(TALENT_NAME) as (keyof typeof TALENT_NAME)[]).map((k) => `${TALENT_NAME[k]}${o.talents[k]}`).join(' ')}</span>
              <button className="primary" onClick={() => { run((g) => { const t = g.orphans.find((y) => y.id === o.id); if (t) { takeOrphan(g, t); g.orphans = []; return `${t.name}成了家里人。`; } }); close(); }}>{kind}这个孩子</button>
            </div>
          ))}
        </div>
        <div className="opts"><button onClick={close}>先不了</button></div>
      </div>
    </div>
  );
}

function Career({ s, run, close }: { s: GameState; run: (f: (g: GameState) => string | void) => void; close: () => void }) {
  const co = careerOptions(s);
  const inh = jobById(co.inherit);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="立业">
      <div className="card wide">
        <h2>立业：承家业，还是闯新行？</h2>
        <p>承家业带“祖传手艺”，起步高，但行业会被时代淘汰。闯新行从学徒做起，家里可能反对，但能给整个家转一次型。</p>
        <div className="opts">
          {inh ? <button className="primary" onClick={() => { run((g) => doCareer(g, 'inherit')); close(); }}>承家业：{inh.name}</button> : <button disabled>祖业已不在了</button>}
        </div>
        <h3>新行当</h3>
        <div className="opts">{co.fresh.map((j) => <button key={j.id} onClick={() => { run((g) => doCareer(g, j.id)); close(); }}>{j.name}</button>)}</div>
        <div className="opts"><button onClick={close}>再想想</button></div>
      </div>
    </div>
  );
}

function Succession({ s, share, setShare, run }: { s: GameState; share: number; setShare: (n: number) => void; run: (f: (g: GameState) => string | void) => void }) {
  const old = head(s);
  const c = candidates(s);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="交班">
      <div className="card wide">
        <div className="card-tag">{s.year}年 · 交班</div>
        <h2>{old.alive ? `${old.name}决定交班` : `${old.name}走了`}，谁来当家？</h2>
        <p>候选不分男女，亲生、过继、抱养、领养都算。未成年的由长辈代管。</p>
        <div className="suitors">
          {c.map((m) => (
            <div key={m.id} className="suitor">
              <b>{m.name}{originBadge(m) && <i className="badge">{originBadge(m)}</i>}</b>
              <span>{ageOf(s, m)}岁 · {m.sex === 'm' ? '男' : '女'}{m.inLaw ? ' · 配偶' : ''}{m.away ? ' · 在外地' : ''}</span>
              <span>{talentLine(m)}</span>
              <span>{eduName(m.edu)} · 健康 {m.health}</span>
              <button className="primary" onClick={() => { sfx('handover', s.year); run((g) => succeed(g, m.id, SHARES[share])); }}>请{m.name}当家</button>
            </div>
          ))}
        </div>
        <div className="field"><label>遗嘱：分给其他成年子女的家产</label>
          <div className="seg">{SHARES.map((x, i) => <button key={x} className={share === i ? 'on' : ''} onClick={() => setShare(i)}>{x === 0 ? '不分，都留家里' : `${x * 100}%，让他们出去立门户`}</button>)}</div>
        </div>
      </div>
    </div>
  );
}

function Book({ s }: { s: GameState }) {
  const list = [...s.ledger].reverse();
  return (
    <div className="tab book">
      <ol reversed>{list.map((l, i) => <li key={i} className={l.big ? 'big' : ''}><b>{l.year}</b> {l.text}</li>)}</ol>
    </div>
  );
}

function Assets({ s, run }: { s: GameState; run: (f: (g: GameState) => string | void) => void }) {
  return (
    <div className="tab">
      <h3>家业</h3>
      <p>住所：{s.assets.house}　地产/房产：{s.assets.land} 处　现金 {money(s.assets.cash, s.year)}　债 {money(s.assets.debt, s.year)}</p>
      <div className="opts"><button disabled={s.assets.land < 1} onClick={() => run((g) => sellLand(g))}>卖掉一处地产</button></div>
      <h3>传家宝</h3>
      {s.heirlooms.length === 0 ? <p>还没有。</p> : <ul className="plain">{s.heirlooms.map((h) => (
        <li key={h.id}><b>{h.name}</b>（{h.from}传下，第{h.gen}代）· 当前约值 {money(heirloomValue(s, h), s.year)}<br /><small>{h.desc}</small>
          <button className="mini" onClick={() => { if (confirm(`当掉“${h.name}”？名声会下降。`)) run((g) => sellHeirloom(g, h.id)); }}>当掉</button></li>))}</ul>}
      <h3>家风</h3>
      {s.houseStyles.length === 0 ? <p>还没形成。重复做一类事，交班时会凝成家风。</p> : <ul className="plain">{s.houseStyles.map((n) => <li key={n}><b>{n}</b>：{STYLES.find((x) => x.name === n)?.desc}</li>)}</ul>}
      <h3>人情账</h3>
      {s.favors.length === 0 ? <p>暂无。</p> : <ul className="plain">{s.favors.slice(-12).map((f, i) => <li key={i}>{f.year}年 · {f.who}：{f.kind}</li>)}</ul>}
      <h3>旧账与心愿</h3>
      {s.wishes.length === 0 ? <p>暂无。</p> : <ul className="plain">{s.wishes.map((w, i) => <li key={i}>{w.done ? '✓' : '○'} {w.text}</li>)}</ul>}
      <h3>家族秘密</h3>
      <ul className="plain">{s.secrets.map((x) => <li key={x.id}>{x.revealed ? x.text : '（还没到揭开的年份）'}</li>)}</ul>
    </div>
  );
}

function Ending({ s, onRestart }: { s: GameState; onRestart: () => void }) {
  const e = s.ending!;
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="结局">
      <div className="card wide end">
        <Illustration kind={e.id === 'duandai' ? 'funeral' : 'ending'} year={Math.min(s.year, END_YEAR)} pal={paletteOf(Math.min(s.year, END_YEAR)).c} />
        <div className="card-tag">{START_YEAR}–{Math.min(s.year, END_YEAR)}</div>
        <h2>{e.title}</h2>
        <p>{e.text}</p>
        <p>共经历 {s.gen} 位当家人，家谱 {depthOf(s)} 代，传家簿记了 {s.ledger.length} 条。活到最后，家里有 {alive(s).length} 个人。</p>
        <p className="tal">{ENDING_DEFS.map((d) => (d.id === e.id ? `【${d.title}】` : d.title)).join(' · ')}</p>
        <div className="opts"><button className="primary" onClick={onRestart}>再开一局，换一种活法</button></div>
      </div>
    </div>
  );
}

const TIPS: { title: string; text: string }[] = [
  { title: '一年一回合', text: '时间自己走：每年先安排当家人做 1–2 件事（右边的按钮），再点“过这一年”。' },
  { title: '事件卡', text: '每年会翻 2–3 张事件卡。选的事会记进《传家簿》，有的会在一两代之后回来找你。' },
  { title: '成家与孩子', text: '18 岁起任何一年都能托人说媒，也能一辈子不结；领养的孩子与亲生同权，也能接班。' },
  { title: '交班', text: '六十岁后可以主动交班，也可以当到老。交班时，家产、人情账、家风、传家宝都会传下去。' },
  { title: '省时间', text: '打开“自动过年”，平常年份会替你翻过去，大事年才停下来。可以切 2 倍速。' },
];
function Tutorial({ step, next, close }: { step: number; next: () => void; close: () => void }) {
  const t = TIPS[step - 1];
  return (
    <div className="tip" role="dialog" aria-label="新手引导">
      <b>{step}/{TIPS.length} · {t.title}</b>
      <p>{t.text}</p>
      <div className="opts"><button className="primary" onClick={next}>{step >= TIPS.length ? '开始吧' : '下一条'}</button><button onClick={close}>跳过</button></div>
    </div>
  );
}

function SettingsModal({ cfg, setCfg, close, onLoad }: { cfg: Settings; setCfg: (c: Settings) => void; close: () => void; onLoad: (g: GameState) => void }) {
  const autos = readAutosaves();
  const set = (p: Partial<Settings>): void => setCfg({ ...cfg, ...p });
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="设置">
      <div className="card wide">
        <h2>设置</h2>
        <div className="field"><label>声音</label>
          <div className="seg">
            <button className={cfg.sound ? 'on' : ''} aria-pressed={cfg.sound} onClick={() => { set({ sound: !cfg.sound }); if (!cfg.sound) { setMuted(false); sfx('good'); } }}>音效 {cfg.sound ? '开' : '关'}</button>
            <button className={cfg.music ? 'on' : ''} aria-pressed={cfg.music} disabled={!cfg.sound} onClick={() => set({ music: !cfg.music })}>年代小调 {cfg.music ? '开' : '关'}</button>
          </div>
        </div>
        <div className="field"><label>字号</label>
          <div className="seg">{[13, 14, 16, 18].map((n) => <button key={n} className={cfg.font === n ? 'on' : ''} onClick={() => set({ font: n })}>{n}px</button>)}</div>
        </div>
        <div className="field"><label>动效</label>
          <div className="seg"><button className={cfg.reduce ? 'on' : ''} aria-pressed={cfg.reduce} onClick={() => set({ reduce: !cfg.reduce })}>减弱动效 {cfg.reduce ? '开' : '关'}</button></div>
        </div>
        <div className="field"><label>色弱辅助</label>
          <div className="seg"><button className={cfg.contrast ? 'on' : ''} aria-pressed={cfg.contrast} onClick={() => set({ contrast: !cfg.contrast })}>高对比 {cfg.contrast ? '开' : '关'}</button></div>
          <small>重要数字另加符号（▲▼），不只靠颜色区分。</small>
        </div>
        <h3>存档（交班年、大事年自动存）</h3>
        {autos.length === 0 ? <p>还没有。</p> : <ul className="plain">{autos.map((a, i) => <li key={i}>{a.label} <button className="mini" onClick={() => onLoad(a.state)}>读取</button></li>)}</ul>}
        <div className="opts"><button className="primary" onClick={close}>关闭</button></div>
      </div>
    </div>
  );
}
