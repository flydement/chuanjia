import { useEffect, useRef, useState } from 'react';
import type { GameState, Sex } from '../engine/types';
import {
  newGame } from '../engine/game';
import { SURNAMES, START_YEAR, END_YEAR } from '../engine/world';
import { cardStats } from '../engine/events';
import { drawPerson } from './art/person';
import { readAutosaves } from './settings';

type Pal5 = readonly [string, string, string, string, string];
const SW = 320;
const SH = 180;

/** 开始页背景：当年（1840）街景色板的小镇远景，纯 fillRect */
function drawScene(g: CanvasRenderingContext2D, p: Pal5): void {
  const [c0, c1, c2, c3, c4] = p;
  const R = (x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
  R(0, 0, SW, SH, c3);
  for (let i = 0; i < 6; i++) R(0, i * 14, SW, 7, i % 2 ? c3 : c4); // 天色分层
  R(0, 0, SW, 22, c1);
  R(0, 22, SW, 6, c2);
  R(236, 40, 22, 22, c4); R(238, 42, 18, 18, c3); // 日头
  for (let i = 0; i < 9; i++) R(i * 40 - 10, 92 + ((i * 7) % 4) * 6, 60, 60, c2); // 远山
  for (let i = 0; i < 12; i++) R(i * 30, 112 + ((i * 5) % 3) * 4, 34, 40, c1);
  // 一排瓦房
  const xs = [-6, 54, 120, 190, 250];
  xs.forEach((x, i) => {
    const w = 56 + (i % 2) * 12;
    const top = 118 + (i % 3) * 4;
    R(x, top + 14, w, 150, c4);
    R(x, top + 14, w, 4, c2);
    for (let r = 0; r < 4; r++) R(x - 4 + r * 2, top + r * 4, w + 8 - r * 4, 4, r % 2 ? c0 : c1);
    R(x + 10, top + 34, 10, 14, c0);
    R(x + w - 22, top + 34, 10, 14, c1);
    R(x + 12, top + 36, 6, 4, c3);
  });
  R(0, 160, SW, 20, c2);
  R(0, 160, SW, 3, c4);
  for (let x = 0; x < SW; x += 18) R(x, 166 + ((x / 18) % 2) * 4, 10, 2, c1);
  // 前景灯笼杆
  R(24, 96, 3, 64, c0); R(16, 96, 19, 3, c0); R(14, 99, 6, 9, '#C23B22'); R(31, 99, 6, 9, '#C23B22');
}

function Portrait({ sex, pal }: { sex: Sex; pal: Pal5 }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, 32, 40);
    g.fillStyle = pal[3]; g.fillRect(0, 0, 32, 40);
    g.fillStyle = pal[2]; g.fillRect(0, 34, 32, 6);
    drawPerson(g, 4, 6, { sex, age: 18, year: START_YEAR, seed: sex === 'm' ? 3 : 8, action: 'idle', frame: 0, pal });
  }, [sex, pal]);
  return <canvas ref={ref} className="st-face" width={32} height={40} aria-hidden="true" />;
}

export function Start({ onStart, saved }: { onStart: (g: GameState) => void; saved: GameState | null }) {
  const [sex, setSex] = useState<Sex>('m');
  const [fam, setFam] = useState(SURNAMES[0]);
  const st = cardStats();
  const [autos] = useState(() => readAutosaves());
  const [showAutos, setShowAutos] = useState(false);
  const bg = useRef<HTMLCanvasElement>(null);
  const pal: Pal5 = ['#241A14', '#5E3B22', '#A06A3C', '#D2B180', '#EFE2C4'];
  useEffect(() => {
    const g = bg.current?.getContext('2d');
    if (g) drawScene(g, pal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="start-page">
      <canvas ref={bg} className="st-bg" width={SW} height={SH} aria-hidden="true" />
      <div className="start panel paper">
        <header className="st-head">
          <h1>传家</h1>
          <p className="sub">你这一代怎么活，就是下一代的起点。</p>
        </header>
        <p className="st-intro">
          {START_YEAR} 年，清溪县，你十八岁，刚接过一个小家。往后 {END_YEAR - START_YEAR} 年，你一代一代替家里人拿主意：
          跟谁成家，几时成家，生几个，守着祖业还是出去闯。攒下的、欠下的、教出来的，都会交到下一代手里。
        </p>

        <div className="field">
          <label id="lb-sex">当家人</label>
          <div className="st-sex" role="radiogroup" aria-labelledby="lb-sex">
            {([['m', '男当家', '撑门立户，常在外头走动'], ['f', '女当家', '里外一把手，处处要多费口舌']] as [Sex, string, string][]).map(([k, n, d]) => (
              <button key={k} role="radio" aria-checked={sex === k} className={`st-pick ${sex === k ? 'on' : ''}`} onClick={() => setSex(k)}>
                <Portrait sex={k} pal={pal} />
                <span><b>{n}</b><small>{d}</small></span>
              </button>
            ))}
          </div>
          <small className="muted">性别只改变经历（事件和行当），不改变数值难度。</small>
        </div>

        <div className="field">
          <label id="lb-fam">家姓</label>
          <div className="st-fam" role="radiogroup" aria-labelledby="lb-fam">
            {SURNAMES.map((x) => <button key={x} role="radio" aria-checked={fam === x} className={`st-sn ${fam === x ? 'on' : ''}`} onClick={() => setFam(x)}>{x}</button>)}
          </div>
        </div>

        <div className="st-go">
          <button className="btn primary lg" onClick={() => onStart(newGame((Date.now() & 0x7fffffff) | 0, sex, fam))}>开始：{fam}家 ▶</button>
          {saved && <button className="btn lg" onClick={() => onStart(saved)}>继续：{saved.familyName}家 · {saved.year} 年 · 第 {saved.gen} 代</button>}
          {autos.length > 0 && <button className="btn lg" aria-expanded={showAutos} onClick={() => setShowAutos(!showAutos)}>读档（{autos.length}）</button>}
        </div>
        {showAutos && (
          <ul className="st-autos" aria-label="自动存档与手动存档">
            {autos.map((a, i) => <li key={i}><span>{a.label}</span><button className="btn sm" onClick={() => onStart(a.state)}>读取</button></li>)}
          </ul>
        )}
        <small className="foot muted">内容：{st.total} 张事件卡（时代大事 {st.epoch}、回响 {st.echo}、女性专属 {st.female}、男性专属 {st.male}、领养 {st.adopt}）。存档在本机浏览器。</small>
      </div>
    </div>
  );
}
