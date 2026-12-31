import { useState } from 'react';
import type { GameState } from '../engine/types';
import {
  BANK_RATE,
  LAND_CAP,
  SHOP_CAP,
  SHOP_LEVEL_NAME,
  bankNameOf,
  buyHeirloom,
  buyHouse,
  buyLand,
  buyMarketItem,
  buyShop,
  buyableHeirlooms,
  depositBank,
  heirloomBuyPrice,
  heirloomValue,
  marketItemBought,
  houseCatalog,
  landPrice,
  pawnHeirloom,
  redeemHeirloom,
  rentIncome,
  sellLand,
  sellShop,
  shopPrice,
  shopUpgradePrice,
  upgradeShop,
  withdrawBank,
} from '../engine/game';
import { factor, fixedAssetsValue } from '../engine/state';
import { money, num } from './format';
import type { Run } from './types';
import './panel.css';

type MarketSub = 'estate' | 'shop' | 'pawn' | 'bank';

function effectText(eff: Record<string, unknown>): string {
  const parts: string[] = [];
  if (typeof eff.incomePct === 'number') parts.push(`收入 +${eff.incomePct}%`);
  if (typeof eff.rep === 'number') parts.push(`名声 +${eff.rep}`);
  if (typeof eff.fam === 'number') parts.push(`全家健康 +${eff.fam}`);
  return parts.length ? parts.join(' · ') : '纪念传世';
}

export function Market({ s, run }: { s: GameState; run: Run }) {
  const [sub, setSub] = useState<MarketSub>('estate');
  const f = factor(s);
  const lp = landPrice(s);
  const sp = shopPrice(s);
  const upPrice = shopUpgradePrice(s);
  const shopLv = s.assets.shopLevel ?? 1;
  const houses = houseCatalog(s);
  const stock = buyableHeirlooms(s);
  const pawned = s.pawned ?? [];
  const tonicCost = Math.max(1, Math.round(3 * f));
  const giftCost = Math.max(1, Math.round(2.5 * f));
  const fixedVal = fixedAssetsValue(s);
  const annualRent = rentIncome(s);
  const bankLabel = bankNameOf(s.year);
  const bankBal = s.assets.bank ?? 0;

  return (
    <div className="tab p-tab">
      <div className="p-stats">
        <div><small>手头现钱</small><b>{money(s.assets.cash, s.year)}</b></div>
        <div><small>{bankLabel}存款</small><b>{money(bankBal, s.year)}</b></div>
        <div><small>固定资产</small><b>{money(fixedVal, s.year)}</b></div>
        <div><small>年租/铺租</small><b>{money(annualRent, s.year)}</b></div>
      </div>

      <div className="p-subtabs four" role="tablist" aria-label="商街功能区">
        <button type="button" role="tab" aria-selected={sub === 'estate'} className={sub === 'estate' ? 'on' : ''} onClick={() => setSub('estate')}>置业</button>
        <button type="button" role="tab" aria-selected={sub === 'shop'} className={sub === 'shop' ? 'on' : ''} onClick={() => setSub('shop')}>商铺</button>
        <button type="button" role="tab" aria-selected={sub === 'pawn'} className={sub === 'pawn' ? 'on' : ''} onClick={() => setSub('pawn')}>当铺</button>
        <button type="button" role="tab" aria-selected={sub === 'bank'} className={sub === 'bank' ? 'on' : ''} onClick={() => setSub('bank')}>{bankLabel}</button>
      </div>

      {sub === 'estate' && (
        <>
          <h3 className="p-h3">固定资产 · 农田与门面</h3>
          <ul className="p-cards">
            <li className="p-item">
              <div className="p-item-h"><b>农田</b><span className="p-chip">现有 {num(s.assets.land)} 亩</span></div>
              <p className="p-item-d">稳产田租，头 12 亩每亩年收约 {money(1.0 * f, s.year)}，再多就照看不过来，越添收得越少。最多置办 {LAND_CAP} 亩。</p>
              <div className="p-row">
                <button type="button" className="p-btn" disabled={s.assets.cash < lp || s.assets.land >= LAND_CAP} onClick={() => run((g) => buyLand(g))}>
                  买一亩（{money(lp, s.year)}）
                </button>
                <button type="button" className="p-btn ghost" disabled={s.assets.land < 1} onClick={() => run((g) => sellLand(g))}>
                  卖出一亩
                </button>
              </div>
            </li>
            <li className="p-item">
              <div className="p-item-h">
                <b>商铺门面 · {SHOP_LEVEL_NAME[shopLv]}</b>
                <span className="p-chip">现有 {num(s.assets.shops ?? 0)} 间</span>
              </div>
              <p className="p-item-d">临街铺面，当前等级可享更高铺租收益（小门面 → 老字号 → 大商行）。头 4 间收足租，再多越添收得越少。最多 {SHOP_CAP} 间。</p>
              <div className="p-row">
                <button type="button" className="p-btn" disabled={s.assets.cash < sp || (s.assets.shops ?? 0) >= SHOP_CAP} onClick={() => run((g) => buyShop(g))}>
                  买一间（{money(sp, s.year)}）
                </button>
                {(s.assets.shops ?? 0) >= 1 && shopLv < 3 && (
                  <button type="button" className="p-btn" disabled={s.assets.cash < upPrice} onClick={() => run((g) => upgradeShop(g))}>
                    扩建至{SHOP_LEVEL_NAME[shopLv + 1]}（{money(upPrice, s.year)}）
                  </button>
                )}
                <button type="button" className="p-btn ghost" disabled={(s.assets.shops ?? 0) < 1} onClick={() => run((g) => sellShop(g))}>
                  转让一间
                </button>
              </div>
            </li>
          </ul>

          <h3 className="p-h3">购置住宅（当前：{s.assets.house}）</h3>
          <p className="p-empty">买下新宅后立刻搬入，「家里」剖面图也会同步换新，不会被跨年覆盖。</p>
          <ul className="p-cards">
            {houses.map((h) => {
              const owned = s.assets.house === h.name && !!s.assets.houseOwned;
              return (
                <li key={h.name} className="p-item">
                  <div className="p-item-h">
                    <b>{h.name}</b>
                    <span className="p-chip">{owned ? '正在居住' : money(h.price, s.year)}</span>
                  </div>
                  <p className="p-item-d">{h.desc}</p>
                  <div className="p-row">
                    <button
                      type="button"
                      className="p-btn"
                      disabled={owned || s.assets.cash < h.price}
                      onClick={() => run((g) => buyHouse(g, h.name))}
                    >
                      {owned ? '已入住' : `购置并搬入（${money(h.price, s.year)}）`}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {sub === 'shop' && (
        <>
          <h3 className="p-h3">日常百货（每年各限一份）</h3>
          <ul className="p-cards two">
            <li className="p-item">
              <div className="p-item-h"><b>滋补药材</b></div>
              <p className="p-item-d">全家健康立即 +8</p>
              <button type="button" className="p-btn" disabled={s.assets.cash < tonicCost || marketItemBought(s, 'tonic')} onClick={() => run((g) => buyMarketItem(g, 'tonic'))}>
                {marketItemBought(s, 'tonic') ? '今年已买' : `购买（${money(tonicCost, s.year)}）`}
              </button>
            </li>
            <li className="p-item">
              <div className="p-item-h"><b>体面礼盒</b></div>
              <p className="p-item-d">名声 +3 · 邻里好感 +5</p>
              <button type="button" className="p-btn" disabled={s.assets.cash < giftCost || marketItemBought(s, 'gift')} onClick={() => run((g) => buyMarketItem(g, 'gift'))}>
                {marketItemBought(s, 'gift') ? '今年已买' : `购买（${money(giftCost, s.year)}）`}
              </button>
            </li>
          </ul>

          <h3 className="p-h3">古玩行 · 购置传家宝</h3>
          {stock.length === 0 ? (
            <p className="p-empty">本年代可购置的传家宝都已收齐或暂存于当铺中。</p>
          ) : (
            <ul className="p-cards">
              {stock.map((item) => {
                const price = heirloomBuyPrice(s, item.base);
                return (
                  <li key={item.id} className="p-item">
                    <div className="p-item-h">
                      <b>{item.name}</b>
                      <span className="p-chip">{money(price, s.year)}</span>
                    </div>
                    <p className="p-item-d">{item.desc}</p>
                    <p className="p-item-m">功效：{effectText(item.effect as Record<string, unknown>)}</p>
                    <button type="button" className="p-btn" disabled={s.assets.cash < price} onClick={() => run((g) => buyHeirloom(g, item.id))}>
                      买下传家
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {sub === 'pawn' && (
        <>
          <h3 className="p-h3">典当传家宝（活当可赎）</h3>
          {s.heirlooms.length === 0 ? (
            <p className="p-empty">手里没有可典当的传家宝。</p>
          ) : (
            <ul className="p-cards">
              {s.heirlooms.map((h) => {
                const val = Math.max(1, heirloomValue(s, h));
                return (
                  <li key={h.id} className="p-item">
                    <div className="p-item-h">
                      <b>{h.name}</b>
                      <span className="p-chip">当价 {money(val, s.year)}</span>
                    </div>
                    <p className="p-item-d">{h.desc}</p>
                    <p className="p-item-m">赎回价约 {money(Math.round(val * 1.25), s.year)}</p>
                    <button type="button" className="p-btn" onClick={() => run((g) => pawnHeirloom(g, h.id))}>
                      活当换现钱
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <h3 className="p-h3">当票 · 待赎回物件</h3>
          {pawned.length === 0 ? (
            <p className="p-empty">目前没有暂存于当铺的物件。</p>
          ) : (
            <ul className="p-cards">
              {pawned.map((h) => (
                <li key={h.id} className="p-item sealed">
                  <div className="p-item-h">
                    <b>{h.name}</b>
                    <span className="p-chip">赎价 {money(h.redeemPrice, s.year)}</span>
                  </div>
                  <p className="p-item-m">{h.pawnYear} 年活当</p>
                  <button type="button" className="p-btn" disabled={s.assets.cash < h.redeemPrice} onClick={() => run((g) => redeemHeirloom(g, h.id))}>
                    加价赎回
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {sub === 'bank' && (
        <>
          <h3 className="p-h3">{bankLabel}存款（年息 {Math.round(BANK_RATE * 100)}%）</h3>
          <p className="p-empty">把闲钱存进{bankLabel}，每年结算自动生息；急用时随时取出，不耗行动点。年底钱不够或还欠着债，会先从存款里支。</p>
          <div className="p-item">
            <div className="p-item-h">
              <b>当前存款</b>
              <span className="p-chip">预计年息 {money(bankBal * BANK_RATE, s.year)}</span>
            </div>
            <p className="p-item-d" style={{ fontSize: 18, fontWeight: 700 }}>{money(bankBal, s.year)}</p>
            <div className="p-row">
              <button type="button" className="p-btn" disabled={s.assets.cash < 1} onClick={() => run((g) => depositBank(g, g.assets.cash * 0.5))}>
                存一半现钱
              </button>
              <button type="button" className="p-btn" disabled={s.assets.cash < 1} onClick={() => run((g) => depositBank(g, g.assets.cash))}>
                全部存入
              </button>
              <button type="button" className="p-btn ghost" disabled={bankBal < 1} onClick={() => run((g) => withdrawBank(g, (g.assets.bank ?? 0) * 0.5))}>
                取一半存款
              </button>
              <button type="button" className="p-btn ghost" disabled={bankBal < 1} onClick={() => run((g) => withdrawBank(g, g.assets.bank ?? 0))}>
                全部取出
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
