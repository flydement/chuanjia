import type { GameState, Member } from '../engine/types';
import {
  ACTIONS, act, canAct } from '../engine/game';
import type { ActionId } from '../engine/game';
import { actor, ageOf, byId, head, home, spouseOf } from '../engine/state';
import { jobById, jobLevel, LEVEL_NAME } from '../engine/world';
import { eduName, originBadge, talentLine } from './format';
import type { Run, Modal } from './types';

export function MemberRow({ s, m }: { s: GameState; m: Member }) {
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

export function HomeTab({ s, run, open }: { s: GameState; run: Run; open: (m: Modal) => void }) {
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
