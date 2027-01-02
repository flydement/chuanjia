import { affairHouse, affairKids, affairOf, looksWord, naturalsOf, TEMPERS } from '../engine/affair';
import { bringHome, bringWhy, cureAffair, doctorCost, quitAffair, seeWhy, visitAffair } from '../engine/game';
import { bondWord } from '../engine/flaws';
import { factor } from '../engine/state';
import type { GameState } from '../engine/types';
import { yearName } from '../engine/world';
import { eduName, money } from './format';
import { Dialog, Meter } from './modalkit';
import { NaturalActs, natLabel, natLine } from './NaturalList';
import { affairHealth } from '../engine/affairlife';
import { AimBox } from './AimBox';
import { PortraitFrame } from './PortraitFrame';
import type { Run } from './types';

/** 外头的人、没上家谱的孩子：各有一张人物卡 */
export function OutModal({ s, id, run, close, onPick, manage }: { s: GameState; id: string; run: Run; close: () => void; onPick: (id: string) => void; manage: () => void }) {
  const x = affairOf(s, id);
  const n = naturalsOf(s).find((k) => k.id === id);
  if (!x && !n) return null;
  const busy = s.phase !== 'plan' || s.ap < 1;
  const foot = <div className="m-row"><span className="m-muted">余 {s.ap} 个月 · 现钱 {money(s.assets.cash, s.year)}</span><span className="m-head-fill" /><button type="button" className="m-btn primary" data-autofocus onClick={close}>好</button></div>;
  if (n) {
    const age = s.year - n.birth;
    const name = natLabel(s, n);
    return (
      <Dialog label={name} title={name} year={s.year} onClose={close} size="md" footer={foot}>
        <div className="m-p-top m-kin-top">
          <PortraitFrame sex={n.sex} age={age} year={s.year} name={name} size="md" usePortrait={false} seed={n.id} />
          <div>
            <div>{age} 岁 · {n.sex === 'm' ? '男' : '女'} · 还没上家谱</div>
            <div className="m-muted">{eduName({ edu: n.edu, birth: n.birth })}</div>
            <div className="m-muted">{natLine(s, n)}</div>
            {n.ill && <div className="m-muted">{yearName(n.ill)}起病着，拖着容易没了</div>}
          </div>
        </div>
        <div className="m-kin-meters"><Meter label="健康" v={Math.round(n.health ?? 80)} max={100} /><Meter label="情分" v={Math.round(n.bond ?? 20)} max={100} /></div>
        <p className="m-muted">接回家会掉些名声，也伤夫妻情分。不认，长大了也许会自己找上门。</p>
        <AimBox s={s} k={n} run={run} why={seeWhy(s, n.id)} />
        <NaturalActs s={s} n={n} run={run} card />
      </Dialog>
    );
  }
  const a = x!;
  const kids = affairKids(s, a);
  const no = bringWhy(s, a.id);
  return (
    <Dialog label={a.name} title={a.name} year={s.year} onClose={close} size="md" footer={foot}>
      <div className="m-p-top m-kin-top">
        <PortraitFrame sex={a.sex} age={s.year - a.birth} year={s.year} name={a.name} size="md" usePortrait={false} seed={a.id} />
        <div>
          <div>{s.year - a.birth} 岁 · {a.sex === 'm' ? '男' : '女'}{a.temper && ` · ${a.temper}`}</div>
          <div className="m-muted">{looksWord(a.looks ?? 8)}</div>
          <div className="m-muted">住在{affairHouse(a.house, s.year)} · {a.servants ? `${a.servants} 位家仆` : '没有家仆'}</div>
          <div className="m-muted">{yearName(a.since)}起来往 · {a.known ? '家里都知道' : '家里还不知道'}</div>
        </div>
      </div>
      <div className="m-kin-meters"><Meter label="健康" v={Math.round(affairHealth(a))} max={100} /><Meter label="情分" v={Math.round(a.bond ?? 55)} max={100} /></div>
      {a.ill && <div className="m-note m-kin-ill"><span><b>病着</b>　{yearName(a.ill)}得的，拖着容易没了。</span><button type="button" className="m-btn" disabled={s.phase !== 'plan' || s.assets.cash < doctorCost(s)} onClick={() => run((g) => cureAffair(g, a.id))}>请大夫（{money(doctorCost(s), s.year)}）</button></div>}
      <p className="m-muted">{bondWord(a.bond ?? 55)}。久不去会淡，淡透了会自己走。{a.temper && TEMPERS[a.temper] && `${a.temper}：${TEMPERS[a.temper]}。`}</p>
      {kids.length > 0 && (
        <section>
          <h3>孩子</h3>
          <div className="m-row">{kids.map((k) => <button key={k.id} type="button" className="m-btn" onClick={() => onPick(k.id)}>{natLabel(s, k)} · {s.year - k.birth} 岁</button>)}</div>
        </section>
      )}
      <div className="m-row">
        <button type="button" className="m-btn" disabled={busy} onClick={() => run((g) => visitAffair(g, a.id))}>去住一阵 · 1月</button>
        <button type="button" className="m-btn" disabled={busy || !!no} onClick={() => run((g) => bringHome(g, a.id))}>{no ?? '接进门 · 1月'}</button>
        <button type="button" className="m-btn" onClick={manage}>宅院和家仆…</button>
        <button type="button" className="m-btn" disabled={busy} onClick={() => run((g) => quitAffair(g, a.id))}>断了往来 · 1月（{money(8 * factor(s), s.year)}）</button>
      </div>
    </Dialog>
  );
}
