import { useEffect, useLayoutEffect, useState, type JSX } from 'react';
import type { GameState } from '../engine/types';
import { setMuted, sfx } from './sound';
import { readAutosaves } from './settings';
import type { Settings } from './settings';
import { Dialog, useTheme } from './modalkit';
import { exportSave, ImportSave } from './SaveFile';
import { cheatAddAp, cheatAddCash, cheatHealAll } from '../engine/game';
import type { Run } from './types';

/** 引导每一步指向哪里：按顺序试选择器（可带按钮文字），都找不到就居中显示。
 *  App 里给元素加 data-tour="endyear|scene|actions|retire|auto" 最稳。 */
interface Target { sel: string; text?: string }
export const TIPS: { title: string; text: string; where: string; targets: Target[] }[] = [
  { title: '按月推进', text: '一年分为 12 个月，每月可安排一件事。点“下一月”慢慢过日子，也可以直接点“过这一年”进入年终大事。', where: '就是这个按钮', targets: [{ sel: '[data-tour="endyear"]' }, { sel: '.bar button.primary' }, { sel: 'button', text: '下一月' }] },
  { title: '事件卡', text: '年底会翻出一两张事件卡，选项下面的小字是大致影响。选的事会记进《传家簿》，有的会在一两代之后回来找你。', where: '卡片会出现在这块画面上', targets: [{ sel: '[data-tour="scene"]' }, { sel: '.left .pix' }, { sel: '.left' }] },
  { title: '家里人', text: '“当家”页里点开一位家人，满 18 岁就能说亲：娶进门、招婿，或者嫁出去。赴考、请大夫、管教也在这里。生老病死，谁也说不准。', where: '点“当家”', targets: [{ sel: '.tabs button', text: '当家' }] },
  { title: '钱往哪里去', text: '“商街”页可以买田置铺、囤粮、雇人、办族产，也有消遣的去处。田和铺子多了，要雇长工和账房才照看得过来。', where: '点“商街”', targets: [{ sel: '.tabs button', text: '商街' }] },
  { title: '街坊与旁支', text: '“街坊”页可以和左邻右舍串门、搭伙、免息周转，也可以给分出去的旁支寄家书。', where: '点“街坊”', targets: [{ sel: '.tabs button', text: '街坊' }] },
  { title: '交班', text: '六十岁后可以主动交班，也可以当到老。家产、人情账、家风、传家宝都会传下去，后人还会给上一任留一句评语。', where: '六十岁后这个按钮才亮', targets: [{ sel: '[data-tour="retire"]' }, { sel: 'button', text: '交班' }] },
  { title: '省时间', text: '两千年很长，不必一月一月地过。“快进到交班”会一直走到下一代接手，遇上大事才停。想让家里年年照办的，在“当家”页“交代下去的事”里勾上。', where: '就是这个按钮', targets: [{ sel: 'button', text: '快进到交班' }, { sel: '.bar' }] },
];

function findTarget(ts: Target[]): HTMLElement | null {
  for (const t of ts) {
    const els = Array.from(document.querySelectorAll<HTMLElement>(t.sel)).filter((e) => !e.closest('.m-tour-tip') && e.getBoundingClientRect().width > 0);
    const hit = t.text ? els.find((e) => (e.textContent ?? '').includes(t.text!)) : els[0];
    if (hit) return hit;
  }
  return null;
}

export function Tutorial({ step, next, close }: { step: number; next: () => void; close: () => void }): JSX.Element {
  const t = TIPS[step - 1];
  const theme = useTheme();
  const [r, setR] = useState<DOMRect | null>(null);
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  useLayoutEffect(() => {
    const upd = (): void => {
      const el = findTarget(t.targets);
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      setR(el ? el.getBoundingClientRect() : null);
      setVp({ w: window.innerWidth, h: window.innerHeight });
    };
    upd();
    window.addEventListener('resize', upd);
    window.addEventListener('scroll', upd, true);
    const iv = setInterval(upd, 600);
    return () => { window.removeEventListener('resize', upd); window.removeEventListener('scroll', upd, true); clearInterval(iv); };
  }, [step, t.targets]);
  useEffect(() => {
    const k = (e: KeyboardEvent): void => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [close]);

  // 提示卡放在高亮框下方，放不下就放上方；没有目标就居中
  const W = Math.min(340, vp.w - 24);
  const tip: React.CSSProperties = { ...theme };
  let arrow = '';
  if (r) {
    const below = r.bottom + 12 + 190 < vp.h;
    tip.left = Math.max(12, Math.min(vp.w - W - 12, r.left));
    if (below) { tip.top = r.bottom + 12; arrow = '↑ '; } else { tip.bottom = vp.h - r.top + 12; arrow = '↓ '; }
  } else {
    tip.left = Math.max(12, (vp.w - W) / 2);
    tip.top = vp.h / 3;
  }
  return (
    <>
      {r && <div className="m-tour-box" style={{ left: r.left - 4, top: r.top - 4, width: r.width + 8, height: r.height + 8 }} aria-hidden="true" />}
      <div className="m-tour-tip" style={tip} role="dialog" aria-label="新手引导">
        <div className="m-tour-dots" aria-hidden="true">{TIPS.map((_, i) => <i key={i} className={i < step ? 'on' : ''} />)}</div>
        {r && <span className="m-tour-where">{arrow}{t.where}</span>}
        <h3>{step}/{TIPS.length} · {t.title}</h3>
        <p>{t.text}</p>
        <div className="m-row">
          <button type="button" className="m-btn primary" autoFocus onClick={next}>{step >= TIPS.length ? '开始吧' : '下一条'}</button>
          <button type="button" className="m-btn text" onClick={close}>跳过</button>
        </div>
      </div>
    </>
  );
}

function Toggle({ on, label, onClick, disabled }: { on: boolean; label: string; onClick: () => void; disabled?: boolean }): JSX.Element {
  return <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick}>{label}：{on ? '开' : '关'}</button>;
}

export function SettingsModal({ cfg, setCfg, close, onLoad, run, s }: { s: GameState; cfg: Settings; setCfg: (c: Settings) => void; close: () => void; onLoad: (g: GameState) => void; run?: Run }): JSX.Element {
  const autos = readAutosaves();
  const set = (p: Partial<Settings>): void => setCfg({ ...cfg, ...p });
  return (
    <Dialog label="设置" stamp="设置" onClose={close} size="md" title="设置"
      footer={<div className="m-row end"><button type="button" className="m-btn primary" data-autofocus onClick={close}>关闭</button></div>}>
      <div className="m-field"><span className="m-lab">声音</span>
        <div className="m-seg">
          <Toggle on={cfg.sound} label="音效" onClick={() => { set({ sound: !cfg.sound }); if (!cfg.sound) { setMuted(false); sfx('good'); } }} />
          <Toggle on={cfg.music} label="年代小调" disabled={!cfg.sound} onClick={() => set({ music: !cfg.music })} />
        </div>
        {!cfg.sound && <span className="m-muted">先打开音效，才能开年代小调。</span>}
      </div>
      <div className="m-field"><span className="m-lab">字号</span>
        <div className="m-seg" role="group" aria-label="字号">{[13, 14, 16, 18].map((n) => <button type="button" key={n} aria-pressed={cfg.font === n} onClick={() => set({ font: n })}>{n}px</button>)}</div>
      </div>
      <div className="m-field"><span className="m-lab">动效</span>
        <div className="m-seg"><Toggle on={cfg.reduce} label="减弱动效" onClick={() => set({ reduce: !cfg.reduce })} /></div>
        <span className="m-muted">关掉翻页、行人走动等动画。</span>
      </div>
      <div className="m-field"><span className="m-lab">色弱辅助</span>
        <div className="m-seg"><Toggle on={cfg.contrast} label="高对比" onClick={() => set({ contrast: !cfg.contrast })} /></div>
        <span className="m-muted">重要数字另加符号（▲▼），不只靠颜色区分。</span>
      </div>
      {run && (
        <div className="m-field"><span className="m-lab">畅玩工具（调试辅助）</span>
          <div className="m-seg">
            <button type="button" onClick={() => run((g) => cheatAddCash(g, 100))}>加钱 +100</button>
            <button type="button" onClick={() => run((g) => cheatAddCash(g, 1000))}>加钱 +1000</button>
            <button type="button" onClick={() => run((g) => cheatAddAp(g, 3))}>行动点 +3</button>
            <button type="button" onClick={() => run((g) => cheatAddAp(g, 12))}>行动点 +12</button>
            <button type="button" onClick={() => run((g) => cheatHealAll(g))}>全家回满健康</button>
          </div>
          <span className="m-muted">加钱会按当前年代物价自动换算。</span>
        </div>
      )}
      <div className="m-field"><span className="m-lab">快捷键</span>
        <span className="m-muted"><kbd className="m-key">N</kbd>下一月　<kbd className="m-key">Y</kbd>过这一年　<kbd className="m-key">R</kbd>照去年安排　<kbd className="m-key">F</kbd>快进　<kbd className="m-key">1</kbd>–<kbd className="m-key">6</kbd>切换右侧页签；事件卡上按数字直接选</span>
      </div>
      <div className="m-field"><span className="m-lab">存档文件</span>
        <div className="m-seg">
          <button type="button" onClick={() => exportSave(s)}>导出这一局</button>
          <ImportSave className="" onLoad={onLoad} />
        </div>
        <span className="m-muted">浏览器清缓存会丢存档；导出成文件，换设备也能接着玩。</span>
      </div>
      <h3>存档（交班年、大事年自动存）</h3>
      {autos.length === 0 ? <p className="m-muted">还没有存档。</p> : (
        <ul className="m-list">{autos.map((a, i) => (
          <li key={i} className="m-save"><span>{a.label}</span><button type="button" className="m-btn" onClick={() => onLoad(a.state)}>读取</button></li>
        ))}</ul>
      )}
    </Dialog>
  );
}
