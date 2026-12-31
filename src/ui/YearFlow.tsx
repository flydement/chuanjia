import { useEffect, useRef } from 'react';
import type { GameState } from '../engine/types';
import type { Digest, YearSummary } from '../engine/flow';
import { openingOf } from '../engine/flow';
import { SEASON_BEATS, seasonWhisperOf } from '../engine/life';
import { money } from './format';
import './yearflow.css';

const STEPS = SEASON_BEATS.map((b) => b.label);

/** 四步指示 + 开年一句话。挂在“过这一年”按钮上方；summaryOpen 为 true 时亮在“结算” */
export function YearStrip({ s, summaryOpen }: { s: GameState; summaryOpen: boolean }) {
  const at = summaryOpen ? 3 : s.phase === 'cards' ? 2 : 1;
  return (
    <div className="yf-strip" aria-label="这一年的进度">
      <ol className="yf-steps">
        {STEPS.map((n, i) => (
          <li key={n} className={i === at ? 'on' : i < at ? 'done' : ''} aria-current={i === at ? 'step' : undefined}>{n}</li>
        ))}
      </ol>
      <p className="yf-open"><b>{s.year}年</b>　{openingOf(s.year)}</p>
      <p className="yf-whisper">{seasonWhisperOf(s.year, summaryOpen ? 'summary' : s.phase === 'cards' ? 'cards' : 'plan')}</p>
    </div>
  );
}

const sign = (n: number): string => (n > 0 ? '▲' : n < 0 ? '▼' : '＝');
const cls = (n: number): string => (n > 0 ? 'yf-up' : n < 0 ? 'yf-down' : '');

function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button.yf-next')?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      prev?.focus?.();
    };
  }, [onClose]);
  return ref;
}

function SummaryCard({ sm, now, onNext }: { sm: YearSummary; now: number; onNext: () => void }) {
  const ref = useDialog(onNext);
  const lines = sm.lines.filter((l) => !l.startsWith("进项"));
  const events = sm.people.filter((p) => p.tag);
  const folks = sm.people.filter((p) => !p.tag || p.tag === '添丁' || p.tag === '入门');
  return (
    <div className="yf-back">
      <div className="yf-card" role="dialog" aria-modal="true" aria-labelledby="yf-t" ref={ref}>
        <div className="yf-tag">这一年</div>
        <h2 id="yf-t" className="yf-year">{sm.year}<small>年</small></h2>
        <p className="yf-open">{sm.opening}</p>
        <div className="yf-money">
          <div><span>进项</span><b>{money(sm.income, sm.year)}</b></div>
          <div><span>开销</span><b>{money(sm.cost, sm.year)}</b></div>
          <div className={cls(sm.dCash)}><span>手头现金</span><b>{sign(sm.dCash)} {money(Math.abs(sm.dCash), sm.year)}</b></div>
          <div className={cls(sm.dWealth)}><span>家产</span><b>{sign(sm.dWealth)} {money(Math.abs(sm.dWealth), sm.year)}</b></div>
          <div className={cls(sm.dRep)}><span>名声</span><b>{sign(sm.dRep)} {Math.abs(sm.dRep)}</b></div>
          {(sm.debt > 0 || sm.dDebt !== 0) && <div className={cls(-sm.dDebt)}><span>欠债</span><b>{sm.debt > 0 ? money(sm.debt, sm.year) : '还清了'}</b></div>}
        </div>
        {lines.length > 0 && <p className="yf-lines">{lines.join(" ")}</p>}
        {events.length > 0 && (
          <ul className="yf-events">
            {events.map((p) => <li key={p.id} className={`t-${p.tag}`}><i>{p.tag}</i>{p.name}{p.tag === '故去' ? `，享年${p.age}岁` : `，${p.age}岁`}</li>)}
          </ul>
        )}
        <p className="yf-ages"><i>都长了一岁</i>{folks.map((p) => `${p.name}${p.age}`).join('　')}</p>
        {sm.goal && <p className={`yf-goal ${sm.goal.done ? 'ok' : 'no'}`}>{sm.goal.done ? '✔ 小目标做到了' : '✘ 小目标没做成'}：{sm.goal.text}</p>}
        <div className="yf-foot">
          {sm.nextGoal && <span className="yf-next-goal">来年小目标：{sm.nextGoal}</span>}
          <button className="primary yf-next" onClick={onNext}>下一年 ▶ <small>{now}</small></button>
        </div>
      </div>
    </div>
  );
}

function DigestCard({ d, onClose }: { d: Digest; onClose: () => void }) {
  const ref = useDialog(onClose);
  return (
    <div className="yf-back">
      <div className="yf-card wide" role="dialog" aria-modal="true" aria-labelledby="yf-d" ref={ref}>
        <div className="yf-tag">这几年</div>
        <h2 id="yf-d" className="yf-year">{d.from}<small>→</small>{d.to}</h2>
        <p className="yf-open">{d.reason}。</p>
        <ol className="yf-rows">
          {d.rows.map((r) => <li key={`${r.year}${r.text}`} className={r.stop ? 'stop' : ''}><b>{r.year}</b><span>{r.text}</span></li>)}
        </ol>
        <div className="yf-foot"><button className="primary yf-next" onClick={onClose}>知道了</button></div>
      </div>
    </div>
  );
}

/** 小结卡、快进汇总、事件卡翻页过渡。挂在 App 的弹窗区 */
export function YearFlow({ s, summary, digest, onNext, onCloseDigest }: {
  s: GameState; summary: YearSummary | null; digest: Digest | null; onNext: () => void; onCloseDigest: () => void;
}) {
  // 下一张事件卡出现时，给卡片加翻页动画（减弱动效时不加）
  const last = useRef<string | null>(null);
  useEffect(() => {
    const id = s.phase === 'cards' ? s.cur : null;
    if (id && id !== last.current && !document.documentElement.classList.contains('reduce')) {
      const el = document.querySelector<HTMLElement>('.modal .card');
      if (el) {
        el.classList.remove('yf-flip');
        void el.offsetWidth;
        el.classList.add('yf-flip');
        const t = setTimeout(() => el.classList.remove('yf-flip'), 450);
        last.current = id;
        return () => clearTimeout(t);
      }
    }
    last.current = id;
  }, [s.cur, s.phase]);

  if (digest) return <DigestCard d={digest} onClose={onCloseDigest} />;
  if (summary) return <SummaryCard sm={summary} now={summary.year + 1} onNext={onNext} />;
  return null;
}
