import { Account } from './Account';
import { landCap, shopCap } from '../engine/staff';
import { harvestOn, taxOf } from '../engine/harvest';
import { gateDelta, gateOf, officialsOf, rankGain, rankName, rankNext, rankOf, rankOn } from '../engine/rank';
import { useState } from 'react';
import type { GameState } from '../engine/types';
import { buyLand, buyShop, callAllFavors, callFavor, heirloomValue, homeRoom, landPrice, rentIncome, repayAllFavors, repayDebt, repayFavor, sellHeirloom, sellLand, shopPrice } from '../engine/game';
import { byId, factor, fixedAssetsValue } from '../engine/state';
import { STYLES, yearName } from '../engine/world';
import { money, num } from './format';
import type { Run } from './types';
import './panel.css';


export function Assets({ s, run }: { s: GameState; run: Run }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const [sub, setSub] = useState<'money' | 'heir' | 'debts'>('money');
  const owe = s.favors.map((f, idx) => ({ f, idx })).filter((x) => x.f.kind === '欠人情').slice(-8);
  const owed = s.favors.map((f, idx) => ({ f, idx })).filter((x) => x.f.kind === '人欠我们').slice(-8);
  const oweN = s.favors.filter((f) => f.kind === '欠人情').length;
  const owedN = s.favors.length - oweN;
  const lp = landPrice(s);
  const sp = shopPrice(s);
  const fixedVal = fixedAssetsValue(s);
  const annualRent = rentIncome(s);
  const tax = taxOf(s);
  return (
    <div className="tab p-tab">
      <div className="p-subtabs" role="tablist" aria-label="家产页分栏">
        {([['money', '账目田宅'], ['heir', `传家宝 ${s.heirlooms.length}`], ['debts', `人情旧账 ${s.favors.length || ''}`]] as const).map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={sub === k} className={sub === k ? 'on' : ''} onClick={() => setSub(k)}>{n}</button>)}
      </div>
      {sub === 'money' && <>
      <h3 className="p-h3">流动资金与名声</h3>
      <div className="p-stats">
        <div><small>手头现钱</small><b>{money(s.assets.cash, s.year)}</b></div>
        <div className={s.assets.debt > 0 ? 'bad' : ''}><small>欠债</small><b>{money(s.assets.debt, s.year)}</b></div>
        <div><small>名声</small><b>{num(s.rep)}</b></div>
      </div>

      {s.report?.gains && <><h3 className="p-h3">去年的账</h3><Account r={s.report} /></>}

      {rankOn(s) && (
        <>
          <h3 className="p-h3">门第</h3>
          <div className="p-stats">
            <div><small>眼下</small><b>{rankName(rankOf(s), s.year)}</b></div>
            <div><small>门第分</small><b>{Math.round(gateOf(s))} / 100</b></div>
            <div><small>照现在这样，每年</small><b>{gateDelta(s) >= 0 ? '+' : '−'}{Math.abs(gateDelta(s)).toFixed(1)}</b></div>
            <div><small>做过官的当家人</small><b>{officialsOf(s)} 代</b></div>
          </div>
          <p className="p-item-d">{rankGain(s)}。{rankNext(s)}。</p>
          <p className="p-empty">当家人做官涨得最快，做士、名声好、办族产也涨；门第越高，每年自己掉得也越多。逃难后只剩六成，1950 年起不再讲门第。</p>
        </>
      )}

      <h3 className="p-h3">固定资产（住宅 · 农田 · 门面）</h3>
      <div className="p-stats">
        <div><small>当前住宅{s.assets.houseOwned ? '（自购）' : ''}</small><b>{s.assets.house}</b></div>
        <div><small>住得下</small><b>约 {12 + homeRoom(s)} 口人</b></div>
        <div><small>农田</small><b>{num(s.assets.land)} 亩</b></div>
        <div><small>商铺门面</small><b>{num(s.assets.shops ?? 0)} 间</b></div>
        <div><small>固定资产估值</small><b>{money(fixedVal, s.year)}</b></div>
        <div><small>年租/铺租（平年）</small><b>{money(annualRent, s.year)}</b></div>
        {harvestOn(s) && <div><small>田赋</small><b>{tax.land ? money(tax.land, s.year) : tax.free ? '免' : '0'}</b></div>}
        {harvestOn(s) && <div><small>富户摊派</small><b>{money(tax.levy, s.year)}</b></div>}
      </div>
      {harvestOn(s) && <p className="p-empty">现钱和存款合起来超过 {money(500 * factor(s), s.year)}，超出的每年要被摊派 3%。家里有举人以上功名或有人做官，田赋全免、摊派减半。</p>}
      <div className="p-row">
        <button
          type="button"
          className="p-btn"
          disabled={s.assets.cash < lp || s.assets.land >= landCap(s)}
          title={`需备 ${money(lp, s.year)}`}
          onClick={() => run((g) => buyLand(g))}
        >
          买农田（{money(lp, s.year)}）
        </button>
        <button
          type="button"
          className="p-btn"
          disabled={s.assets.cash < sp || (s.assets.shops ?? 0) >= shopCap(s)}
          title={`需备 ${money(sp, s.year)}`}
          onClick={() => run((g) => buyShop(g))}
        >
          买门面（{money(sp, s.year)}）
        </button>
        {s.assets.debt > 0 && (
          <button
            type="button"
            className="p-btn"
            disabled={s.assets.cash <= 0}
            onClick={() => run((g) => repayDebt(g))}
          >
            先还债
          </button>
        )}
        {confirm === 'land' ? (
          <>
            <span className="p-warn">真要卖掉一亩农田吗？</span>
            <button type="button" className="p-btn danger" onClick={() => { run((g) => sellLand(g)); setConfirm(null); }}>卖掉</button>
            <button type="button" className="p-btn" onClick={() => setConfirm(null)}>算了</button>
          </>
        ) : (
          <button type="button" className="p-btn ghost" disabled={s.assets.land < 1} onClick={() => setConfirm('land')}>卖掉一亩农田</button>
        )}
      </div>

      </>}

      {sub === 'heir' && <>
      <h3 className="p-h3">传家宝</h3>
      {s.heirlooms.length === 0 ? <p className="p-empty">还没有。家里传下的东西，会在这里留下来历。</p> : (
        <ul className="p-cards">{s.heirlooms.map((h) => (
          <li key={h.id} className="p-item">
            <div className="p-item-h"><b>{h.name}</b><span className="p-chip">约值 {money(heirloomValue(s, h), s.year)}</span></div>
            <p className="p-item-d">{h.desc}</p>
            <p className="p-item-m">{yearName(h.year)}入家，{h.from}传下{h.gen >= 1 ? `，第${h.gen}代手里` : ''}</p>
            {confirm === h.id ? (
              <div className="p-row">
                <span className="p-warn">当掉“{h.name}”，名声会下降，换不回来。</span>
                <button type="button" className="p-btn danger" onClick={() => { run((g) => sellHeirloom(g, h.id)); setConfirm(null); }}>确认当掉</button>
                <button type="button" className="p-btn" onClick={() => setConfirm(null)}>留着</button>
              </div>
            ) : <button type="button" className="p-btn ghost" onClick={() => setConfirm(h.id)}>当掉…</button>}
          </li>))}
        </ul>
      )}

      <h3 className="p-h3">家风</h3>
      {s.houseStyles.length === 0 ? <p className="p-empty">还没形成。重复做一类事，交班时会凝成家风。</p> : (
        <ul className="p-cards two">{s.houseStyles.map((n) => (
          <li key={n} className="p-item p-style"><b>{n}</b><p className="p-item-d">{STYLES.find((x) => x.name === n)?.desc}</p></li>))}
        </ul>
      )}

      </>}

      {sub === 'debts' && <>
      <h3 className="p-h3">人情账</h3>
      {s.favors.length === 0 ? <p className="p-empty">暂无。往来邻里或旁支后可在这里还人情或兑现人情。</p> : (
        <div className="p-ledger2">
          <div>
            <h4 className="p-h4">我们欠人<small>{oweN}笔</small></h4>
            {oweN > 1 && <button type="button" className="p-btn" onClick={() => run((g) => repayAllFavors(g))}>一并还情</button>}
            {owe.length ? (
              <ul>{owe.map(({ f, idx }) => (
                <li key={`${idx}-${f.who}`}>
                  <span><b>{f.who}</b><small> {yearName(f.year)}</small></span>
                  <button type="button" className="p-btn ghost p-sm" onClick={() => run((g) => repayFavor(g, idx))}>还情</button>
                </li>
              ))}</ul>
            ) : <p className="p-empty">没有</p>}
          </div>
          <div>
            <h4 className="p-h4">人欠我们<small>{owedN}笔</small></h4>
            {owedN > 1 && <button type="button" className="p-btn" onClick={() => run((g) => callAllFavors(g))}>一并兑现</button>}
            {owed.length ? (
              <ul>{owed.map(({ f, idx }) => (
                <li key={`${idx}-${f.who}`}>
                  <span><b>{f.who}</b><small> {yearName(f.year)}</small></span>
                  <button type="button" className="p-btn p-sm" onClick={() => run((g) => callFavor(g, idx))}>兑现</button>
                </li>
              ))}</ul>
            ) : <p className="p-empty">没有</p>}
          </div>
        </div>
      )}

      <h3 className="p-h3">旧账与心愿</h3>
      {s.wishes.length === 0 ? <p className="p-empty">暂无。当家人的平生所愿在“当家”页。</p> : (
        <ul className="p-wishes">{s.wishes.map((w, i) => (
          <li key={i} className={w.done ? 'done' : ''}><i>{w.done ? '✓' : '○'}</i><span>{w.text}{byId(s, w.owner) ? <small>　{byId(s, w.owner)!.name}的心愿</small> : null}</span></li>))}
        </ul>
      )}

      <h3 className="p-h3">家族秘密</h3>
      {s.secrets.length === 0 ? <p className="p-empty">眼下没有。</p> : (
        <ul className="p-cards">{s.secrets.map((x) => {
          const left = x.revealYear - s.year;
          return (
            <li key={x.id} className={`p-item ${x.revealed ? '' : 'sealed'}`}>
              {x.revealed ? <p className="p-item-d">{x.text}</p> : <p className="p-item-d">封着的一页。{left > 0 ? `还有 ${left} 年才到揭开的时候。` : '就快揭开了。'}</p>}
            </li>);
        })}</ul>
      )}
      </>}
    </div>
  );
}
