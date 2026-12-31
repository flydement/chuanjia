import type { GameState } from '../engine/types';
import { setMuted, sfx } from './sound';
import { readAutosaves } from './settings';
import type { Settings } from './settings';

export const TIPS: { title: string; text: string }[] = [
  { title: '一年一回合', text: '时间自己走：每年先安排当家人做 1–2 件事（右边的按钮），再点“过这一年”。' },
  { title: '事件卡', text: '每年会翻 2–3 张事件卡。选的事会记进《传家簿》，有的会在一两代之后回来找你。' },
  { title: '成家与孩子', text: '18 岁起任何一年都能托人说媒，也能一辈子不结；领养的孩子与亲生同权，也能接班。' },
  { title: '交班', text: '六十岁后可以主动交班，也可以当到老。交班时，家产、人情账、家风、传家宝都会传下去。' },
  { title: '省时间', text: '打开“自动过年”，平常年份会替你翻过去，大事年才停下来。可以切 2 倍速。' },
];

export function Tutorial({ step, next, close }: { step: number; next: () => void; close: () => void }) {
  const t = TIPS[step - 1];
  return (
    <div className="tip" role="dialog" aria-label="新手引导">
      <b>{step}/{TIPS.length} · {t.title}</b>
      <p>{t.text}</p>
      <div className="opts"><button className="primary" onClick={next}>{step >= TIPS.length ? '开始吧' : '下一条'}</button><button onClick={close}>跳过</button></div>
    </div>
  );
}

export function SettingsModal({ cfg, setCfg, close, onLoad }: { cfg: Settings; setCfg: (c: Settings) => void; close: () => void; onLoad: (g: GameState) => void }) {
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
