import { useState } from 'react';
import type { GameState, Sex } from '../engine/types';
import {
  newGame } from '../engine/game';
import { SURNAMES } from '../engine/world';
import { cardStats } from '../engine/events';

export function Start({ onStart, saved }: { onStart: (g: GameState) => void; saved: GameState | null }) {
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
