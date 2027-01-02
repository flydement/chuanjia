import { NaturalList } from './NaturalList';
import { FameBox } from './FameBox';
import { TiesPage } from './TiesPage';
import { AIM_TEXT, aimOpen } from '../engine/growth';
import { useState } from 'react';
import { affairsOf, tieMate, tiesOf } from '../engine/affair';
import { VowBox } from './VowBox';
import { ORDER_IDS, ORDER_TEXT, keepOf, orderOpen } from '../engine/orders';
import { money } from './format';
import { examWhy } from '../engine/game';
import { Office } from './Office';
import { jobTitle, examChance, examTier, examYear, tierName } from '../engine/exam';
import { rankGain, rankName, rankOf, rankOn } from '../engine/rank';
import { HOOKED } from '../engine/fun';
import type { JSX } from 'react';
import { CLASS_NOTE } from '../engine/ancient';
import { classOfHead, concubineWhy, kinFar } from '../engine/game';
import type { GameState, Member } from '../engine/types';
import { TALENT_NAME } from '../engine/types';
import type { TalentKey } from '../engine/types';
import { ACTIONS, act, canAct, kinWedWhy, repeatLastYear, setOrder, routineOf } from '../engine/game';
import type { ActionId } from '../engine/game';
import { actor, ageOf, byId, head, home, spouseOf } from '../engine/state';
import { bereft, kinTitle, lateText } from '../engine/relations';
import { jobById, jobLevel, LEVEL_NAME } from '../engine/world';
import { familyMottoOf, festivalOfMonth, lifeStageOf, lifeStageProgress, monthNameOf } from '../engine/life';
import { PortraitFrame } from './PortraitFrame';
import { BADGE_NOTE, eduName, originBadge, pct } from './format';
import type { Run, Modal } from './types';
import './panel.css';

export function Bar({ label, value, max, text, tone }: { label: string; value: number; max: number; text?: string; tone?: 'ok' | 'warn' | 'bad' }) {
  return (
    <div className="p-bar" title={`${label}${text ?? value}`}>
      <span className="p-bar-l">{label}</span>
      <span className={`p-bar-t ${tone ?? ''}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}><em style={{ width: `${pct(value, max)}%` }} /></span>
      <span className="p-bar-v">{text ?? value}</span>
    </div>
  );
}
const healthTone = (h: number): 'ok' | 'warn' | 'bad' => (h >= 60 ? 'ok' : h >= 30 ? 'warn' : 'bad');
const roleName = (s: GameState, m: Member): string => {
  const a = ageOf(s, m);
  const j = jobById(m.job);
  return j ? `${jobTitle(m)}·${LEVEL_NAME[jobLevel(m.jobYears)]}` : a < 6 ? '年幼' : a < 18 ? '在学' : a >= 60 ? '养老' : '待业';
};
export const relOf = (s: GameState, m: Member): string => kinTitle(s, m) || (m.inLaw ? '配偶' : '');

/** 家里人小卡：与当家保持同一立绘风格 */
export function MemberCard({ s, m, onPick }: { s: GameState; m: Member; onPick?: (m: Member) => void }) {
  const age = ageOf(s, m);
  const b = originBadge(s, m);
  const rel = relOf(s, m);
  const canWed = !m.away && !kinWedWhy(s, m);
  const body = (
    <>
        <PortraitFrame sex={m.sex} age={age} year={s.year} name={m.name} size="sm" dead={!m.alive} usePortrait={m.id === s.headId} seed={m.id} />
        <span className="p-mcard-body">
          <span className="p-mcard-name"><b>{m.name}</b>{rel && <i className="p-rel">{rel}</i>}{b && <i className="p-seal" title={BADGE_NOTE[b]}>{b}</i>}{bereft(s, m) && <i className="p-seal">{bereft(s, m)}</i>}{m.ill && <i className="p-seal p-ill">病·{m.ill.name}</i>}{canWed && <i className="p-seal">可说亲</i>}</span>
          <span className="p-mcard-sub">{age}岁 · {m.sex === 'm' ? '男' : '女'} · {roleName(s, m)} · {eduName(m)}{lateText(s, m) && ` · ${lateText(s, m)}`}</span>
          <span className="p-bar p-bar-mini"><span className={`p-bar-t ${healthTone(m.health)}`} role="progressbar" aria-label="健康" aria-valuenow={m.health} aria-valuemin={0} aria-valuemax={100}><em style={{ width: `${pct(m.health, 100)}%` }} /></span><span className="p-bar-v">健康 {Math.round(m.health)}</span></span>
          {m.flaw && <span className="p-flaw">毛病：{m.flaw}</span>}
        </span>
    </>
  );
  // 没有点击动作时不用 disabled 按钮，否则整张卡会被压灰看不清
  return (
    <li className={`p-mcard ${m.id === s.headId ? 'is-head' : ''}`}>
      {onPick ? <button type="button" className="p-mcard-btn" onClick={() => onPick(m)}>{body}</button> : <div className="p-mcard-btn">{body}</div>}
    </li>
  );
}

export function MemberGroups({ s, onPick }: { s: GameState; onPick?: (m: Member) => void }) {
  const h = head(s);
  const hs = spouseOf(s, h);
  const here = home(s);
  /** 入门的人随配偶那一房，丈夫不在了也一样；当家人自己的配偶和妾在本房 */
  const line = (m: Member): Member => (m.inLaw && byId(s, m.spouseId)) || m;
  const mine = (m: Member): boolean => m.id === h.id || m.id === hs?.id || line(m).id === h.id || (line(m).parents.includes(h.id) && ageOf(s, m) >= 18);
  const grand = (m: Member): boolean => !mine(m) && line(m).parents.some((p) => byId(s, p)?.parents.includes(h.id));
  const groups: { name: string; list: Member[] }[] = [
    { name: '本房', list: here.filter(mine) },
    { name: '孙辈', list: here.filter(grand) },
    { name: '老人', list: here.filter((m) => !mine(m) && !grand(m) && ageOf(s, m) >= 60) },
    { name: '未成年', list: here.filter((m) => !mine(m) && !grand(m) && ageOf(s, m) < 60 && ageOf(s, m) < 18) },
    { name: '同住亲眷', list: here.filter((m) => !mine(m) && !grand(m) && ageOf(s, m) < 60 && ageOf(s, m) >= 18) },
  ];
  const away = s.members.filter((m) => m.alive && m.away && !m.rewed);
  const aways = (l: Member[]): JSX.Element => (
    <ul className="p-aways">{l.map((m) => <li key={m.id}><button type="button" onClick={() => onPick?.(m)}><b>{m.name}</b><span>{relOf(s, m)} · {ageOf(s, m)}岁{bereft(s, m) && ` · ${bereft(s, m)}`}</span></button></li>)}</ul>
  );
  const nearAway = away.filter((m) => !kinFar(s, m));
  const farAway = away.filter((m) => kinFar(s, m));
  return (
    <>
      {groups.filter((g) => g.list.length).map((g) => (
        <section key={g.name} className="p-group">
          <h4 className="p-h4">{g.name}<small>{g.list.length}人</small></h4>
          <ul className="p-mlist">{g.list.map((m) => <MemberCard key={m.id} s={s} m={m} onPick={onPick} />)}</ul>
        </section>
      ))}
      {away.length > 0 && (
        <section className="p-group">
          <h4 className="p-h4">外出<small>{away.length}人</small></h4>
          {aways(nearAway)}
          {farAway.length > 0 && <details className="p-far"><summary>{nearAway.length ? '还有' : ''}远房 {farAway.length} 人</summary>{aways(farAway)}</details>}
        </section>
      )}
    </>
  );
}

const GROUPS: { name: string; ids: ActionId[] }[] = [
  { name: '营生', ids: ['work', 'learn', 'market', 'write'] },
  { name: '家人与往来', ids: ['teach', 'rest', 'social', 'letter', 'temple'] },
  { name: '婚育', ids: ['match', 'concubine', 'ask', 'adopt'] },
  { name: '立业', ids: ['career'] },
];

export type HomeSub = 'plan' | 'kin' | 'tie' | 'self';

export function HomeTab({ s, run, open, sub, setSub }: { s: GameState; run: Run; open: (m: Modal) => void; sub: HomeSub; setSub: (k: HomeSub) => void }) {
  const [allTodo, setAllTodo] = useState(false);
  const a = actor(s);
  const h = head(s);
  const sp = spouseOf(s, a);
  const lv = jobLevel(a.jobYears);
  const curM = Math.max(1, Math.min(12, s.month ?? 1));
  const fest = festivalOfMonth(curM);
  const routine = routineOf(s);
  const routineText = [...new Set(routine)].map((id) => {
    const n = routine.filter((x) => x === id).length;
    return `${ACTIONS.find((x) => x.id === id)?.name}${n > 1 ? `×${n}` : ''}`;
  }).join('、');
  const orders = ORDER_IDS.filter((id) => s.orders?.[id] && orderOpen(id, s.year));
  const here = home(s);
  const todo = [
    ...here.filter((m) => m.ill).map((m) => ({ m, text: `${m.id === h.id ? '当家人' : m.name}病了：${m.ill!.name}` })),
    ...here.filter((m) => examYear(s.year) && !examWhy(s, m) && examChance(s, m) >= 0.2).map((m) => ({ m, text: `${m.name}今年可以去考${tierName(s.year, examTier(s, m))}` })),
    ...here.filter((m) => tiesOf(s).some((t) => t.a === m.id || (t.b === m.id && !here.some((x) => x.id === t.a)))).map((m) => ({ m, text: `${m.name}和${tieMate(s, m.id)?.name ?? ''}私下来往` })),
    ...here.filter((m) => m.id !== actor(s).id && (m.habit ?? 0) >= HOOKED).map((m) => ({ m, text: `${m.name}在外头挥霍，该管教了` })),
    ...here.filter((m) => m.id !== actor(s).id && aimOpen(s, m)).map((m) => ({ m, text: `${m.name}想${AIM_TEXT[m.aim!]}` })),
    ...here.filter((m) => !kinWedWhy(s, m) && ageOf(s, m) <= 40).map((m) => ({ m, text: `${m.name} ${ageOf(s, m)}岁，可以说亲` })),
  ];
  const doAct = (id: ActionId): void => {
    if (id === 'match' || id === 'concubine') {
      // 对象还在就直接打开，不再扣行动点；关掉弹窗不花行动
      if (!s.suitors.length || (s.suitorsFor === 'concubine') !== (id === 'concubine')) run((g) => act(g, id));
      open('match');
    } else if (id === 'ask') open('match'); // 打听要挑人：打开相亲弹窗，在对象卡片上点
    else if (id === 'adopt') {
      if (!s.orphans.length) run((g) => act(g, 'adopt'));
      open('adopt');
    } else if (id === 'career') open('career');
    else run((g) => act(g, id));
  };
  const cls = a.job ? classOfHead(s) : null;
  const vowDue = !s.vow && (s.vowOffer ?? []).length > 0 && ageOf(s, h) >= 18;
  const tieN = tiesOf(s).length + affairsOf(s).length;
  const SUBS: [HomeSub, string][] = [['plan', '本月安排'], ['kin', `家里人 ${here.length}`], ['tie', tieN ? `私情 ${tieN}` : '私情'], ['self', vowDue ? '当家人（待定愿）' : '当家人']];
  return (
    <div className="tab p-tab">
      <section className="p-person">
        <PortraitFrame sex={h.sex} age={ageOf(s, h)} year={s.year} name={h.name} size="md" showBadge />
        <div className="p-person-main">
          <h2 className="p-name">{h.name}<small>{h.sex === 'm' ? '男当家' : '女当家'} · 第{s.gen}代</small></h2>
          {s.regentId && <p className="p-note">年幼，由{byId(s, s.regentId)?.name}代管</p>}
          {cls && <p className="p-class"><b>{cls}</b>{CLASS_NOTE[cls]}</p>}
          {rankOn(s) && <p className="p-class"><b>{rankName(rankOf(s), s.year)}</b>{rankGain(s)}</p>}
          <p className="p-sub">{roleName(s, a)} · {eduName(a)} · {a.trait}{sp ? ` · 配偶${sp.name}${s.marriage !== 'none' ? `（${s.marriage}）` : ''}` : ' · 未婚'}</p>
          <div className="p-stage">
            <span className="p-stage-l">{lifeStageOf(ageOf(s, h)).name} · {lifeStageOf(ageOf(s, h)).range}</span>
            <span className="p-stage-t" aria-hidden="true"><em style={{ width: `${lifeStageProgress(ageOf(s, h))}%` }} /></span>
            <small className="p-stage-m">{lifeStageOf(ageOf(s, h)).motto}</small>
          </div>
          <p className="p-motto"><b>家训</b>{familyMottoOf(s)}</p>
        </div>
      </section>
      {(todo.length > 0 || vowDue || s.natural?.some((n) => n.ill) || affairsOf(s).some((x) => x.ill)) && (
        <section className="p-todo" aria-label="家里要操心的事">
          <b>家里要操心的事</b>
          <div className="p-row">
            {vowDue && <button type="button" className="p-btn" onClick={() => setSub('self')}>平生所愿还没定</button>}
            {(s.natural ?? []).filter((n) => n.ill).slice(0, 2).map((n) => <button key={n.id} type="button" className="p-btn" onClick={() => open(`out:${n.id}`)}>没上家谱的{n.name}病了</button>)}
            {affairsOf(s).filter((x) => x.ill).slice(0, 2).map((x) => <button key={x.id} type="button" className="p-btn" onClick={() => open(`out:${x.id}`)}>外头的{x.name}病了</button>)}
            {(allTodo ? todo : todo.slice(0, 4)).map(({ m, text }) => <button key={m.id + text} type="button" className="p-btn" onClick={() => open(`kin:${m.id}`)}>{text}</button>)}
            {todo.length > 4 && <button type="button" className="p-btn ghost" onClick={() => setAllTodo(!allTodo)}>{allTodo ? '收起' : `还有 ${todo.length - 4} 件`}</button>}
          </div>
        </section>
      )}
      <div className="p-subtabs four" role="tablist" aria-label="当家页分栏">
        {SUBS.map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={sub === k} className={sub === k ? 'on' : ''} onClick={() => setSub(k)}>{n}</button>)}
      </div>
      {sub === 'self' && <>
      <div className="p-bars">
        <Bar label="年龄" value={ageOf(s, h)} max={90} text={`${ageOf(s, h)}岁`} />
        <Bar label="健康" value={h.health} max={100} text={`${Math.round(h.health)}`} tone={healthTone(h.health)} />
        <Bar label="行当" value={lv} max={3} text={LEVEL_NAME[lv]} />
        {(Object.keys(TALENT_NAME) as TalentKey[]).map((k) => <Bar key={k} label={TALENT_NAME[k]} value={a.talents[k]} max={10} text={`${a.talents[k]}`} />)}
      </div>
      <VowBox s={s} run={run} />
      <Office s={s} run={run} />
      </>}
      {sub === 'plan' && <>
      {s.goal && (
        <div className={`p-goal ${s.goal.done ? 'done' : ''}`} role="status">
          <b>{s.goal.done ? '✓ 小目标达成' : '◇ 今年的小目标'}</b>
          <span>{s.goal.text}</span>
        </div>
      )}
      <div className="p-ap p-months" aria-label={`当前第 ${curM} 月，剩余 ${s.ap} 个月`}>
        <div className="p-ap-head">
          <b>{curM}月{fest ? ` · ${fest.name}` : ''}</b>
          <small>本月可执行 1 件事 · 余 {s.ap} 月</small>
        </div>
        <div className="p-month-grid" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => {
            const m = i + 1;
            const done = m < curM || s.ap === 0;
            const cur = s.ap > 0 && m === curM;
            return <i key={m} className={cur ? 'cur' : done ? 'done' : ''}>{m}</i>;
          })}
        </div>
        {fest && <div className="p-fest-tip">节令加成：{fest.hint}</div>}
        {routine.length > 0 && (
          <button type="button" className="p-btn p-routine" disabled={s.phase !== 'plan' || s.ap < 1} onClick={() => run((g) => repeatLastYear(g))}>
            <b>照去年安排</b><small>{routineText}</small>
          </button>
        )}
      </div>
      <details className="p-orders">
        <summary><b>交代下去的事</b><small>{orders.length ? orders.map((id) => ORDER_TEXT[id][0]).join('；') : '勾上就年年照办，快进时也一样'}</small></summary>
        {ORDER_IDS.filter((id) => orderOpen(id, s.year)).map((id) => (
          <label key={id}><input type="checkbox" checked={!!s.orders?.[id]} onChange={(e) => { const on = e.target.checked; run((g) => setOrder(g, id, on)); }} /><b>{ORDER_TEXT[id][0]}</b><small>{ORDER_TEXT[id][1]}</small></label>
        ))}
        <p className="p-empty">每年结岁前照办。除了请大夫，别的办完，手头至少还留 {money(keepOf(s), s.year)}；有债时先还债，不添田、不存钱。</p>
      </details>
      {s.monthLog && s.monthLog.length > 0 && (
        <section className="p-mlog" aria-label="今年手记">
          <div className="p-mlog-h"><b>今年手记</b><small>已记 {s.monthLog.length} 条</small></div>
          <ul>
            {[...s.monthLog].reverse().slice(0, 6).map((item, idx) => (
              <li key={idx}><i>{monthNameOf(item.month)}</i><span>{item.text}</span></li>
            ))}
          </ul>
        </section>
      )}
      {GROUPS.map((g) => (
        <section key={g.name} className="p-group">
          <h4 className="p-h4">{g.name}</h4>
          <div className="p-acts" data-tour={g.name === '营生' ? 'actions' : undefined}>
            {g.ids.filter((id) => id !== 'concubine' || (s.year < 1950 && a.sex === 'm')).map((id) => {
              const x = ACTIONS.find((y) => y.id === id)!;
              const reopen = s.suitors.length > 0 && s.phase === 'plan' && (id === 'match' ? !s.suitorsFor && !spouseOf(s, a) : id === 'concubine' && !!s.suitorsFor && !concubineWhy(s));
              const why = reopen ? null : canAct(s, id);
              const isSeason = !!fest && fest.bonusActs.includes(id) && !why && !reopen;
              return (
                <button key={id} type="button" className={`p-act ${isSeason ? 'season' : ''}`} disabled={!!why} title={why ?? x.desc} onClick={() => doAct(id)}>
                  <b>{reopen ? '再看看对象' : x.name}<i>{reopen ? '不耗月' : isSeason ? '应季·1月' : '1月'}</i></b>
                  <small>{reopen ? '今年媒人带来的三位还在' : x.desc}</small>
                  {why && <em>{why}</em>}
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <FameBox s={s} run={run} />
      </>}
      {sub === 'tie' && <TiesPage s={s} run={run} open={open} toKids={() => setSub('kin')} />}
      {sub === 'kin' && <>
      <h3 className="p-h3">家里人</h3>
      <p className="p-empty">点人看近况：满 18 岁可以说亲，娶进门或嫁出去；病了可以请大夫。</p>
      <label className="p-check"><input type="checkbox" checked={!!s.holdKin} onChange={() => run((g) => { g.holdKin = !g.holdKin; })} />家人的婚事等我张罗（不勾选，他们也会自己成家）</label>
      <MemberGroups s={s} onPick={(m) => open(`kin:${m.id}`)} />
      <NaturalList s={s} run={run} open={open} />
      </>}
    </div>
  );
}
