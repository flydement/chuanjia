import { useState } from 'react';
import { affairsOf } from '../engine/affair';
import { fetchKid, graveTown, migrate, moveCash, movers, moveWhy, sendTown, townWhy, visitTown } from '../engine/game';
import { ageOf, actor, placeOf, spouseOf } from '../engine/state';
import { elderOf, fetchable, graveCost, MOVE_AP, moveCost, movePicks, repAt, sendCost, townAge, townHouses, TRAIT_TEXT, traitOf, townsOf, travelCost } from '../engine/town';
import type { GameState, Town } from '../engine/types';
import { yearName } from '../engine/world';
import { money } from './format';
import { Bar } from './HomeTab';
import type { Run } from './types';

const bondWord = (v: number): string => (v >= 75 ? '一家人一样' : v >= 50 ? '常有来往' : v >= 25 ? '逢年想起' : '快断了音信');

/** 老家与迁居：看留在当地的族人，回去寻根，或者举家搬走 */
export function TownBox({ s, run }: { s: GameState; run: Run }) {
  const [to, setTo] = useState<string | null>(null);
  const here = placeOf(s);
  const why = moveWhy(s);
  const go = movers(s);
  const cost = moveCost(s, go.length);
  const stay = s.members.filter((m) => m.alive && !m.rewed && !go.includes(m)).length;
  const towns = [...townsOf(s)].reverse();
  const trait = (p: string): string => { const t = traitOf(p); return t ? `${TRAIT_TEXT[t][0]}：${TRAIT_TEXT[t][1]}` : '水土平常'; };
  const dest = (p: string, old: boolean) => (
    <button key={p} type="button" className={`p-act${to === p ? ' on' : ''}`} aria-pressed={to === p} disabled={!!why} onClick={() => setTo(to === p ? null : p)}>
      <b>{p}<i>{old ? '回老家' : '新地方'}</i></b>
      <small>{trait(p)}</small>
      <small>名声 {Math.round(s.rep)} → {repAt(s, p)}</small>
    </button>
  );
  return (
    <>
      <h3 className="p-h3">老家</h3>
      {!towns.length && <p className="p-empty">你家一直住在{here}，还没有离开过。哪天搬走了，没跟着走的族人会留在当地接着过日子，可以回去寻根。</p>}
      {towns.map((t) => <TownCard key={t.place} s={s} t={t} run={run} here={t.place === here} trait={trait(t.place)} />)}

      <h3 className="p-h3">举家迁居</h3>
      <p className="p-empty">现在住在{here}（{trait(here)}）。搬家要 {MOVE_AP} 个月，盘缠 {money(cost, s.year)}。{why ?? '点一处地方，看看搬过去会怎样。'}</p>
      <div className="p-acts">
        {movePicks(s).map((p) => dest(p, false))}
        {townsOf(s).filter((t) => t.place !== here).map((t) => dest(t.place, true))}
      </div>
      {to && !why && (
        <div className="p-group p-move">
          <h4 className="p-h4">搬到{to}</h4>
          <ul className="nb-log">
            <li><b>跟着走</b>家里和城外的 {go.length} 口人{affairsOf(s).length ? `，连同外头的 ${affairsOf(s).length} 处（到了先租屋住）` : ''}；传家宝全带上。</li>
            <li><b>留下来</b>{stay ? `在外的 ${stay} 位族人，在${here}接着过日子` : '没有别的族人'}。</li>
            <li><b>换成现钱</b>田宅铺子按九折出手，加上存款和粮，扣掉盘缠，到手约 {money(moveCash(s) - cost, s.year)}。</li>
            <li><b>带不走</b>族产、雇工、人情、街坊的交情{s.pawned?.length ? '，还有当铺里没赎的物件' : ''}{actor(s).job === 'guan' ? '；当家人的官也要辞掉' : ''}。</li>
            <li><b>到了那边</b>名声变成 {repAt(s, to)}，门第剩八成；旧谱封存，从一世重新立谱。传开过的闲话，那边没人知道。</li>
          </ul>
          <div className="p-row">
            <button type="button" className="p-btn primary" onClick={() => { run((g) => migrate(g, to)); setTo(null); }}>决定搬走 · {MOVE_AP}月</button>
            <button type="button" className="p-btn ghost" onClick={() => setTo(null)}>再想想</button>
          </div>
        </div>
      )}
    </>
  );
}

function TownCard({ s, t, run, here, trait }: { s: GameState; t: Town; run: Run; here: boolean; trait: string }) {
  const [all, setAll] = useState(false);
  const e = elderOf(s, t);
  const houses = townHouses(s, t);
  const a = actor(s);
  const sp = spouseOf(s, a);
  const kids = fetchable(s, t, Math.min(ageOf(s, a), sp ? ageOf(s, sp) : 999)).slice(0, 4);
  const road = travelCost(s, t);
  const pay = (n: number): string => (n ? `（${money(n, s.year)}）` : '');
  const btn = (act: 'visit' | 'send' | 'grave', label: string, f: (g: GameState) => string) => {
    const no = townWhy(s, t.place, act);
    return <button type="button" className="p-btn" disabled={!!no} title={no ?? ''} onClick={() => run(f)}>{label}</button>;
  };
  const notes = (['visit', 'send', 'grave'] as const).map((x) => townWhy(s, t.place, x));
  const news = [...t.news].reverse();
  return (
    <section className="p-item p-town">
      <div className="p-item-h"><b>{t.place}</b><span className="p-chip">{here ? '眼下就住在这里' : `${yearName(t.left)}离开`}</span></div>
      <p className="p-item-d">{trait}。{e ? `族里 ${houses.length} 户 ${t.folk.length} 人，${e.name}（${townAge(s, e)}岁）主事。` : t.folk.length ? `只剩 ${t.folk.length} 个没成年的孩子。` : '已经没有族人，只剩祖坟和空屋。'}{t.seen === a.id ? '' : '这一任当家人还没回去寻过根。'}两边{bondWord(t.bond)}。</p>
      <Bar label="情分" value={t.bond} max={100} text={`${Math.round(t.bond)}`} tone={t.bond >= 50 ? 'ok' : t.bond >= 25 ? 'warn' : 'bad'} />
      <div className="p-row">
        {btn('visit', `${t.seen === a.id ? '回去看看' : '回去寻根'} · 1月${pay(road)}`, (g) => visitTown(g, t.place))}
        {btn('send', `寄信捎钱${pay(sendCost(s))}`, (g) => sendTown(g, t.place))}
        {btn('grave', `修祖坟 · 1月${pay(graveCost(s) + road)}`, (g) => graveTown(g, t.place))}
      </div>
      {notes.some(Boolean) && <p className="p-empty">{[...new Set(notes.map((n, i) => (n ? `${['回去', '寄信', '修坟'][i]}：${n}` : '')).filter(Boolean))].join('；')}</p>}
      {t.folk.length > 0 && (
        <details>
          <summary>老家的人（{t.folk.length}）</summary>
          <ul className="nb-log">{houses.map(({ a: x, b, kids: ks }) => (
            <li key={x.id}><b>{x.name}</b>{townAge(s, x)}岁{x.was ? `，当年的${x.was}` : ''}{b ? `；配偶${b.name}，${townAge(s, b)}岁${b.was ? `，当年的${b.was}` : ''}` : ''}{ks.length ? `；孩子${ks.map((k) => `${k.name}${townAge(s, k)}岁`).join('、')}` : ''}</li>
          ))}</ul>
        </details>
      )}
      {kids.length > 0 && (
        <details>
          <summary>从老家过继一个孩子</summary>
          <p className="p-empty">{townWhy(s, t.place, 'fetch') ?? `花一个月${pay(road)}，接来就算你的嗣子、嗣女，能接班。老家的情分 −10。`}</p>
          <div className="p-row">{kids.map((k) => <button key={k.id} type="button" className="p-btn" disabled={!!townWhy(s, t.place, 'fetch')} onClick={() => run((g) => fetchKid(g, t.place, k.id))}>{k.name} · {k.sex === 'm' ? '男' : '女'} {townAge(s, k)}岁</button>)}</div>
        </details>
      )}
      {news.length > 0 && <ul className="nb-log">{(all ? news : news.slice(0, 3)).map(([y, x], i) => <li key={i}><b>{yearName(y)}</b>{x}</li>)}</ul>}
      {news.length > 3 && <button type="button" className="p-btn ghost" onClick={() => setAll(!all)}>{all ? '收起' : `还有 ${news.length - 3} 条`}</button>}
    </section>
  );
}
