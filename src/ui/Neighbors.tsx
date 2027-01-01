import type { JSX } from 'react';
import type { GameState } from '../engine/types';
import {
  borrowNeighbor,
  branchHouses,
  branchMembers,
  type BranchHouse,
  currentMonth,
  ensureNeighbors,
  tradeNeighbor,
  visitBranch,
  visitNeighbor,
} from '../engine/game';
import { ageOf, factor } from '../engine/state';
import { bereft, kinTitle, lateText, relationLabel } from '../engine/relations';
import { jobById } from '../engine/world';
import { PortraitFrame } from './PortraitFrame';
import { Bar } from './HomeTab';
import { eduName, money } from './format';
import type { Modal, Run } from './types';
import './panel.css';

function relTone(v: number): 'ok' | 'warn' | 'bad' {
  if (v >= 65) return 'ok';
  if (v >= 40) return 'warn';
  return 'bad';
}

function relWord(v: number): string {
  if (v >= 80) return '莫逆之交';
  if (v >= 60) return '往来热络';
  if (v >= 40) return '点头之交';
  return '有些生分';
}

export function Neighbors({ s, run, open }: { s: GameState; run: Run; open: (m: Modal) => void }) {
  const nbs = ensureNeighbors(s);
  const branches = branchMembers(s);
  const noAp = s.phase !== 'plan' || s.ap < 1;
  const f = factor(s);
  const month = currentMonth(s);
  const avgRel = nbs.length ? Math.round(nbs.reduce((sum, x) => sum + x.relation, 0) / nbs.length) : 0;
  const closeCount = nbs.filter((x) => x.relation >= 60).length;

  const houses = branchHouses(s);
  const isFar = (b: BranchHouse): boolean => ['族亲', ''].includes(relationLabel(s, b.rep));
  const near = houses.filter((b) => !isFar(b));
  const far = houses.filter(isFar);
  const house = ({ rep: m, spouse, kids }: BranchHouse): JSX.Element => (
    <li key={m.id} className="p-item p-house">
      <PortraitFrame sex={m.sex} age={ageOf(s, m)} year={s.year} name={m.name} size="sm" usePortrait={false} seed={m.id} />
      <div className="p-mcard-body">
        <div className="p-mcard-name"><b>{m.name}</b><i className="p-rel">{kinTitle(s, m) || '族亲'}</i>{bereft(s, m) && <i className="p-seal">{bereft(s, m)}</i>}</div>
        <span className="p-mcard-sub">{ageOf(s, m)}岁 · {jobById(m.job)?.name ?? '自过日子'} · {eduName(m)}</span>
        {(spouse || lateText(s, m) || kids.length > 0) && <span className="p-mcard-sub">{[spouse ? `配偶${spouse.name}` : lateText(s, m), kids.length > 0 && `孩子${kids.map((k) => `${k.name}${ageOf(s, k)}岁`).join('、')}`].filter(Boolean).join('；')}</span>}
      </div>
      <div className="p-house-ops">
        <button type="button" className="p-btn" disabled={noAp} title="寄家书或登门走动，消耗 1 月" onClick={() => run((g) => visitBranch(g, m.id))}>走动 · 1月</button>
        <button type="button" className="p-btn ghost" onClick={() => open(`kin:${m.id}`)}>近况</button>
      </div>
    </li>
  );

  return (
    <div className="tab p-tab">
      <div className="p-book-bar">
        <h3 className="p-h3">左邻右舍</h3>
        <span className="p-chip">{month}月 · 余 {s.ap} 月</span>
      </div>
      <div className="p-stats">
        <div><small>邻里平均好感</small><b>{avgRel}</b></div>
        <div><small>热络知交</small><b>{closeCount} / {nbs.length}</b></div>
        <div><small>旁支亲眷</small><b>{houses.length} 户 {branches.length} 人</b></div>
      </div>
      <p className="p-empty">远亲不如近邻。串门送礼涨好感，熟了能搭伙生财，急难时还能周转一笔不计息的现钱。</p>

      <ul className="p-cards">
        {nbs.map((n) => (
          <li key={n.id} className="p-item p-nbcard">
            <div className="p-mcard-btn" style={{ border: 0, padding: 0, background: 'transparent' }}>
              <PortraitFrame sex={n.sex} age={n.age} year={s.year} name={n.name} size="sm" usePortrait={false} seed={n.id} monogram={n.familyName} />
              <div className="p-mcard-body">
                <div className="p-mcard-name">
                  <b>{n.name}</b>
                  <i className="p-rel">{n.role}</i>
                  <i className="p-seal">{relWord(n.relation)}</i>
                </div>
                <span className="p-mcard-sub">{n.age}岁 · {n.desc}</span>
                <Bar label="好感" value={n.relation} max={100} text={`${n.relation}`} tone={relTone(n.relation)} />
              </div>
            </div>
            <div className="p-row">
              <button
                type="button"
                className="p-btn"
                disabled={noAp}
                title={`花 ${money(0.6 * f, s.year)} 带点心坐坐，消耗 1 月`}
                onClick={() => run((g) => visitNeighbor(g, n.id))}
              >
                串门 · 1月
              </button>
              <button
                type="button"
                className="p-btn"
                disabled={noAp || n.relation < 50}
                title={n.relation < 50 ? '好感需到 50' : '搭伙做点小活计赚现钱，消耗 1 月'}
                onClick={() => run((g) => tradeNeighbor(g, n.id))}
              >
                搭伙 · 1月
              </button>
              <button
                type="button"
                className="p-btn ghost"
                disabled={noAp || n.relation < 60 || !!n.helped}
                title={n.helped ? '今年已周转过' : n.relation < 60 ? '好感需到 60' : `借 ${money(4 * f, s.year)} 记人情不计息`}
                onClick={() => run((g) => borrowNeighbor(g, n.id))}
              >
                {n.helped ? '今年已借' : '周转 · 1月'}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <h3 className="p-h3">家族旁支<small style={{ marginLeft: 8, fontSize: 12, opacity: 0.8 }}>{houses.length} 户，{branches.length} 人在外</small></h3>
      {branches.length === 0 ? (
        <p className="p-empty">眼下家人都在本宅住着。等兄弟姐妹或子女成家外迁、出嫁另过后，会在这里记作旁支，逢年过节可寄信走动。</p>
      ) : (
        <>
          <ul className="p-cards">{near.map(house)}</ul>
          {far.length > 0 && (
            <details className="p-far">
              <summary>远房族亲（{far.length} 户）</summary>
              <ul className="p-cards">{far.map(house)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
