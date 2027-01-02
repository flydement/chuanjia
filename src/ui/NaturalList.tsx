import { naturalsOf } from '../engine/affair';
import { careNatural, cureNatural, doctorCost, enrolNatural, enrolWhy, schoolNatural, seeNatural, seeWhy, teachNatural } from '../engine/game';
import { careFee, caredFor, inSchool, keptBy, mumName, natAge, natJob, schoolFee } from '../engine/natural';
import { byId } from '../engine/state';
import { TALENT_NAME, type GameState, type Natural, type TalentKey } from '../engine/types';
import { eduName, money, talentLine } from './format';
import { PortraitFrame } from './PortraitFrame';
import type { Modal, Run } from './types';

export const natLabel = (s: GameState, n: Natural): string => n.name ?? `${byId(s, n.dad)?.name ?? ''}的${n.sex === 'm' ? '儿子' : '女儿'}`;
/** 谁的孩子、怎么过的 */
export const natLine = (s: GameState, n: Natural): string => [
  `${byId(s, n.dad)?.name ?? '不知是谁'}的${n.sex === 'm' ? '儿子' : '女儿'}`, mumName(s, n) && `生母${mumName(s, n)}`,
  natJob(s, n) ?? (inSchool(s, n) ? '在学堂念书' : keptBy(s, n) ? '跟着生母' : '寄养在外'), caredFor(s, n) ? '有人照看' : '没人照看', n.paid && `${n.paid}年上门认过亲，没有认下`,
].filter(Boolean).join(' · ');

/** 看望、念书、供养、请大夫、接回家 */
export function NaturalActs({ s, n, run, card }: { s: GameState; n: Natural; run: Run; card?: boolean }) {
  const btn = card ? 'm-btn' : 'p-btn';
  const plan = s.phase === 'plan';
  const age = natAge(s, n);
  const see = seeWhy(s, n.id);
  const no = enrolWhy(s, n);
  const row = card ? 'm-row' : 'p-row';
  return (
    <>
    {age < 18 && <div className={`${row} p-natteach`} role="group" aria-label="亲自教一样"><span>亲自教 · 1月</span>{(Object.keys(TALENT_NAME) as TalentKey[]).map((k) => <button key={k} type="button" className={btn} disabled={!!see || (n.talents?.[k] ?? 5) >= 10} title={see ?? ''} onClick={() => run((g) => teachNatural(g, n.id, k))}>{TALENT_NAME[k]} {n.talents?.[k] ?? ''}</button>)}</div>}
    <div className={row}>
      <button type="button" className={btn} disabled={!!see} title={see ?? ''} onClick={() => run((g) => seeNatural(g, n.id))}>看望 · 1月</button>
      {age >= 5 && age <= 17 && <button type="button" className={btn} disabled={!plan || (!n.school && s.assets.cash < schoolFee(s))} onClick={() => run((g) => schoolNatural(g, n.id))}>{n.school ? '不再供念书' : `送去念书（每年${money(schoolFee(s), s.year)}）`}</button>}
      {!keptBy(s, n) && <button type="button" className={btn} disabled={!plan || (!n.care && s.assets.cash < careFee(s))} onClick={() => run((g) => careNatural(g, n.id))}>{n.care ? '停了供养' : `按年供养（每年${money(careFee(s), s.year)}）`}</button>}
      {n.ill && <button type="button" className={btn} disabled={!plan || s.assets.cash < doctorCost(s)} onClick={() => run((g) => cureNatural(g, n.id))}>请大夫（{money(doctorCost(s), s.year)}）</button>}
      <button type="button" className={btn} disabled={!!no} onClick={() => run((g) => enrolNatural(g, n.id))}>{no ?? '接回家，写进家谱 · 1月'}</button>
    </div>
    </>
  );
}

/** 没上家谱的孩子名单；mum 只列某一处的 */
export function NaturalList({ s, run, open, mum }: { s: GameState; run: Run; open?: (m: Modal) => void; mum?: string }) {
  const list = naturalsOf(s).filter((n) => !mum || n.mum === mum).sort((a, b) => a.birth - b.birth);
  const gone = mum ? [] : s.natGone ?? [];
  if (!list.length && !gone.length) return null;
  return (
    <section className="p-nat" aria-label="没上家谱的孩子">
      <h4 className="p-h4">没上家谱的孩子（{list.length}）</h4>
      {list.length > 0 && <p className="p-empty">和家里的孩子一样能教、会生病，也可能夭折、英年早逝；没人照看的更险。成年前可以亲自教一样本事，六岁到十七岁能念书。接回家会掉些名声，也伤夫妻情分。</p>}
      <ul className="p-cards">{list.map((n) => (
        <li key={n.id} className="p-item p-natkid">
          <PortraitFrame sex={n.sex} age={natAge(s, n)} year={s.year} name={natLabel(s, n)} size="sm" usePortrait={false} seed={n.id} />
          <div className="p-mcard-body">
            <div className="p-mcard-name">{open ? <button type="button" className="p-link" onClick={() => open(`out:${n.id}`)}>{natLabel(s, n)}</button> : <b>{natLabel(s, n)}</b>}<i className="p-rel">{natAge(s, n)}岁</i>{n.ill && <i className="p-seal">病着</i>}</div>
            <span className="p-mcard-sub">{natLine(s, n)}</span>
            <span className="p-mcard-sub">{eduName(n)} · 健康 {Math.round(n.health ?? 80)} · 情分 {Math.round(n.bond ?? 20)}{natAge(s, n) >= 18 && n.talents ? ` · ${talentLine(n)}` : ''}</span>
          </div>
          <NaturalActs s={s} n={n} run={run} />
        </li>
      ))}</ul>
      {gone.length > 0 && <details><summary>没留住的（{gone.length}）</summary><ul className="nb-log">{[...gone].reverse().map((g, i) => <li key={i}>{g.name}，{g.dad}的{g.sex === 'm' ? '儿子' : '女儿'}，{g.birth}–{g.death}，{g.death - g.birth}岁</li>)}</ul></details>}
    </section>
  );
}
