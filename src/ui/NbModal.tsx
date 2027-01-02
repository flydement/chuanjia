import { borrowNeighbor, courtFolk, folkOpen, folkPrice, folkWhy, folkYes, ensureNeighbors, streetAct, tradeNeighbor, visitNeighbor } from '../engine/game';
import { ageOf, actor, factor } from '../engine/state';
import { folkAge, folkById, folkRole, knownAffair, loveOf, mateOf, matchFor, newsText } from '../engine/street';
import type { GameState, NbFolk } from '../engine/types';
import { money } from './format';
import { Dialog, Meter } from './modalkit';
import { PortraitFrame } from './PortraitFrame';
import type { Run } from './types';

/** 一户街坊：家里几口人、谁和谁相好、这些年的旧事，和能做的事 */
export function NbModal({ s, id, run, close }: { s: GameState; id: string; run: Run; close: () => void }) {
  const n = ensureNeighbors(s).find((x) => x.id === id);
  if (!n) return null;
  const f = factor(s);
  const no = s.phase !== 'plan' || s.ap < 1 || ageOf(s, actor(s)) < 18;
  const affair = knownAffair(s, n);
  const pair = matchFor(s, n);
  const people = [...n.folk!].sort((a, b) => Number(b.id === n.host) - Number(a.id === n.host) || a.birth - b.birth);
  const note = (p: NbFolk): string => {
    const l = loveOf(s, p.id);
    const o = l?.seen ? folkById(s, l.a === p.id ? l.b : l.a) : undefined;
    const m = mateOf(n, p);
    return [m && p.id !== n.host && m.id !== n.host ? `配偶${m.name}` : '', !p.mate && folkAge(s, p) >= 18 ? '未婚配' : '', o ? `${l!.kind === 'court' ? '和' : '私下和'}${o.n.role}的${o.p.name}${l!.kind === 'court' ? '相好' : '来往'}` : '', p.known ? '街坊说不像这家的孩子' : ''].filter(Boolean).join(' · ');
  };
  return (
    <Dialog label={`${n.name}家`} title={`${n.familyName}家 · ${n.role}`} year={s.year} onClose={close} size="md"
      footer={<div className="m-row"><span className="m-muted">余 {s.ap} 个月 · 现钱 {money(s.assets.cash, s.year)}</span><span className="m-head-fill" /><button type="button" className="m-btn primary" data-autofocus onClick={close}>好</button></div>}>
      <p className="m-muted">{n.desc}</p>
      <div className="m-kin-meters"><Meter label="好感" v={n.relation} max={100} /></div>
      <ul className="nb-folk">{people.map((p) => (
        <li key={p.id}>
          <PortraitFrame sex={p.sex} age={folkAge(s, p)} year={s.year} name={p.name} size="sm" usePortrait={false} seed={p.id} />
          <span><b>{p.name}</b><small>{folkRole(n, p)} · {folkAge(s, p)} 岁</small>{note(p) && <small>{note(p)}</small>}{folkOpen(s, p) && p.id !== n.host && <button type="button" className="m-btn" disabled={!!folkWhy(s, n, p)} onClick={() => run((g) => courtFolk(g, p.id))}>{folkWhy(s, n, p) ?? `安置在外头 · 1月（${money(folkPrice(s, p), s.year)}${p.mate ? `，约 ${Math.round(folkYes(s, n, p) * 100)}% 答应` : ''}）`}</button>}</span>
        </li>
      ))}</ul>
      {people.some((p) => p.mate && p.id !== n.host && folkOpen(s, p)) && <p className="m-muted">已成家的要替对方了结夫妻名分，开销是平常的四倍，好感要到 50。没答应不收钱，好感 −15、名声 −3；日后传开，这家会和你翻脸，名声也掉得更多。</p>}
      <div className="m-row">
        <button type="button" className="m-btn" disabled={no} onClick={() => run((g) => visitNeighbor(g, n.id))}>串门 · 1月</button>
        <button type="button" className="m-btn" disabled={no || n.relation < 50} onClick={() => run((g) => tradeNeighbor(g, n.id))}>{n.relation < 50 ? '搭伙要好感 50' : '搭伙 · 1月'}</button>
        <button type="button" className="m-btn" disabled={no || n.relation < 60 || !!n.helped} onClick={() => run((g) => borrowNeighbor(g, n.id))}>{n.helped ? '今年已借过' : n.relation < 60 ? '周转要好感 60' : `周转 ${money(4 * f, s.year)} · 1月`}</button>
        {pair && <button type="button" className="m-btn" disabled={no} onClick={() => run((g) => streetAct(g, n.id, 'match'))}>给{pair.a.name}和{pair.to.role}的{pair.b.name}做媒 · 1月</button>}
      </div>
      {affair && (
        <section>
          <h3>你晓得的那件事</h3>
          <div className="m-row">
            <button type="button" className="m-btn" disabled={no} onClick={() => run((g) => streetAct(g, n.id, 'hush'))}>替他们瞒着 · 1月</button>
            <button type="button" className="m-btn" disabled={no} onClick={() => run((g) => streetAct(g, n.id, 'part'))}>劝他们断了 · 1月</button>
            <button type="button" className="m-btn" disabled={no} onClick={() => run((g) => streetAct(g, n.id, 'tell'))}>说出去 · 1月</button>
          </div>
          <p className="m-muted">瞒着，两家都念你的情；说出去，两家都记恨，名声 −2。</p>
        </section>
      )}
      {!!n.log?.length && <section><h3>这些年</h3><ul className="nb-log">{[...n.log].reverse().map((x, i) => <li key={i}>{newsText(x)}</li>)}</ul></section>}
    </Dialog>
  );
}
