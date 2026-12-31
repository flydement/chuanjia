import { useState } from 'react';
import type { GameState } from '../engine/types';
import { TALENT_NAME } from '../engine/types';
import {
  SHARES, act, canAct, careerOptions, candidates, choose, curCard, doCareer, marry, succeed, takeOrphan, depthOf, marriageStyle } from '../engine/game';
import { actor, ageOf, alive, factor, head } from '../engine/state';
import { ENDING_DEFS, END_YEAR, START_YEAR, jobById, paletteOf } from '../engine/world';
import Illustration from './Illustration';
import type { IllustKind } from './art/illust';
import { eduName, originBadge, talentLine } from './format';
import { sfx } from './sound';
import type { Run } from './types';

export function Match({ s, run, close }: { s: GameState; run: Run; close: () => void }) {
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

export function Adopt({ s, run, close }: { s: GameState; run: Run; close: () => void }) {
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

export function Career({ s, run, close }: { s: GameState; run: Run; close: () => void }) {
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

export function Succession({ s, share, setShare, run }: { s: GameState; share: number; setShare: (n: number) => void; run: Run }) {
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

export function Ending({ s, onRestart }: { s: GameState; onRestart: () => void }) {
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

export function CardModal({ s, run }: { s: GameState; run: Run }) {
  const card = curCard(s);
  if (!card) return null;
  return (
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
  );
}

export function PicModal({ s, run }: { s: GameState; run: Run }) {
  if (s.phase === 'cards' || s.phase === 'over' || !(s.pics?.length)) return null;
  const p = s.pics[0];
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="插画">
      <div className="card wide picwrap">
        <Illustration kind={p.kind as IllustKind} year={p.year} pal={paletteOf(p.year).c} caption={p.caption} />
        <div className="opts"><button className="primary" autoFocus onClick={() => run((g) => { g.pics?.shift(); })}>继续</button></div>
      </div>
    </div>
  );
}

export function HandoverModal({ s, run }: { s: GameState; run: Run }) {
  if (s.pics?.length || !s.handover || s.phase !== 'plan' || s.handover.year !== s.year) return null;
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="传家簿一页">
      <div className="card book-page">
        <div className="card-tag">传家簿 · {s.handover.year}年</div>
        <h2>{s.handover.from} → {s.handover.to}</h2>
        <ul>{s.handover.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
        <div className="opts"><button className="primary" onClick={() => run((g) => { g.handover = null; })}>翻过这一页</button></div>
      </div>
    </div>
  );
}
