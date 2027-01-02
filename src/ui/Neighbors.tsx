import { jobTitle } from '../engine/exam';
import { useState, type JSX } from 'react';
import { closeness, folkAge, knownAffair, mateOf, newsText } from '../engine/street';
import type { GameState } from '../engine/types';
import {
  branchHouses,
  branchMembers,
  type BranchHouse,
  currentMonth,
  ensureNeighbors,
  visitBranch,
} from '../engine/game';
import { ageOf, placeOf } from '../engine/state';
import { bereft, kinTitle, lateText, relationLabel } from '../engine/relations';

import { PortraitFrame } from './PortraitFrame';
import { Bar } from './HomeTab';
import { eduName } from './format';
import type { Modal, Run } from './types';
import { TownBox } from './TownBox';
import './panel.css';

const SUBS = [['street', '街坊'], ['kin', '旁支'], ['town', '老家与迁居']] as const;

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
  const placeName = `${placeOf(s)}与老家`;
  const noAp = s.phase !== 'plan' || s.ap < 1;
  const month = currentMonth(s);
  const avgRel = Math.round(closeness(s));
  const [all, setAll] = useState(false);
  const [sub, setSub] = useState<(typeof SUBS)[number][0]>('street');
  const news = [...(s.street?.news ?? [])].reverse();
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
        <span className="p-mcard-sub">{ageOf(s, m)}岁 · {jobTitle(m) ?? '自过日子'} · {eduName(m)}</span>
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
        <h3 className="p-h3">{sub === 'street' ? '左邻右舍' : sub === 'kin' ? '家族旁支' : placeName}</h3>
        <span className="p-chip">{month}月 · 余 {s.ap} 月</span>
      </div>
      <div className="p-subtabs" role="tablist" aria-label="街坊页分栏">
        {SUBS.map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={sub === k} className={sub === k ? 'on' : ''} onClick={() => setSub(k)}>{n}</button>)}
      </div>
      {sub === 'town' && <TownBox s={s} run={run} />}
      {sub === 'street' && <>
      <div className="p-stats">
        <div><small>最熟四家好感</small><b>{avgRel}</b></div>
        <div><small>热络知交</small><b>{closeCount} / {nbs.length}</b></div>
        <div><small>旁支亲眷</small><b>{houses.length} 户 {branches.length} 人</b></div>
      </div>
      <p className="p-empty">远亲不如近邻。串门送礼涨好感，熟了能搭伙生财，急难时还能周转一笔不计息的现钱。点一户，看他家的人和事；交情到 50，说亲时他家的单身人也会来。</p>

      <h4 className="p-h4">街上新闻</h4>
      {news.length ? <ul className="nb-log">{(all ? news : news.slice(0, 4)).map((x, i) => <li key={i}>{newsText(x)}</li>)}</ul> : <p className="p-empty">眼下太平，没什么新鲜事。</p>}
      {news.length > 4 && <button type="button" className="p-btn ghost" onClick={() => setAll(!all)}>{all ? '收起' : `还有 ${news.length - 4} 条`}</button>}

      <ul className="p-cards">
        {nbs.map((n) => {
          const h = n.folk!.find((p) => p.id === n.host)!;
          const mate = mateOf(n, h);
          const free = n.folk!.filter((p) => p.id !== h.id && !p.mate && folkAge(s, p) >= 18).length;
          const kids = n.folk!.filter((p) => folkAge(s, p) < 18).length;
          return (
            <li key={n.id}>
              <button type="button" className="p-item p-nbcard p-nb-btn" aria-label={`${n.name}家，${n.role}，看看他家`} onClick={() => open(`nb:${n.id}`)}>
                <PortraitFrame sex={n.sex} age={n.age} year={s.year} name={n.name} size="sm" usePortrait={false} seed={h.id} monogram={n.familyName} />
                <span className="p-mcard-body">
                  <span className="p-mcard-name"><b>{n.name}</b><i className="p-rel">{n.role}</i><i className="p-seal">{relWord(n.relation)}</i></span>
                  <span className="p-mcard-sub">{n.age}岁 · 一家 {n.folk!.length} 口{[mate ? `配偶${mate.name}` : '', kids ? `孩子 ${kids} 个` : '', free ? `${free} 人待婚配` : ''].filter(Boolean).map((x) => ` · ${x}`).join('')}</span>
                  {knownAffair(s, n) && <span className="p-mcard-sub">有件不好明说的事</span>}
                  <Bar label="好感" value={n.relation} max={100} text={`${n.relation}`} tone={relTone(n.relation)} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      </>}
      {sub === 'kin' && <>
      <p className="p-empty">{houses.length} 户，{branches.length} 人在外。</p>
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
      </>}
    </div>
  );
}
