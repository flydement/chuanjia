import { AffairBox } from './AffairBox';
import { STAFF_IDS, STAFF_MAX, STAFF_NOTE, staffName, staffOf, staffOpen, landCap, landFull, shopCap, shopFull, wageBill, wageOf } from '../engine/staff';
import type { GameState } from '../engine/types';
import {
  BANK_FULL,
  BANK_RATE,
  BANK_THIN,
  bankInterest,
  SHOP_LEVEL_NAME,
  bankNameOf,
  buildWork,
  grainWhy,
  fillGrain,
  fillLots,
  setOrder,
  hireWhy,
  staffChange,
  tradeGrain,
  CLAN,
  CLAN_GAP,
  clanCost,
  clanPupil,
  clanWhy,
  holdClan,
  type ClanId,
  funWhy,
  haveFun,
  quitChance,
  quitHabit,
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
import { BETS, FUN_IDS, FUN_NOTE, banned, betOf, funCost, funName, funOpen, habitOf, habitWord, poxChance, wornNote } from '../engine/fun';
import { actor, ageOf, factor, fixedAssetsValue } from '../engine/state';
import { WORK_IDS, WORK_MAX, WORK_NOTE, workCost, workGain, workLv, workName, workOpen, workUpkeep, workWhy } from '../engine/works';
import { GRAIN_CAP, GRAIN_LOT, GRAIN_ROT, grainPar, grainPrice, harvestOf, harvestOn, harvestText } from '../engine/harvest';
import { money, num, unit } from './format';
import { oddsWord } from './modalkit';
import type { Modal, Run } from './types';
import './panel.css';

export type MarketSub = 'estate' | 'staff' | 'works' | 'fun' | 'shop' | 'pawn' | 'bank';

function effectText(eff: Record<string, unknown>): string {
  const parts: string[] = [];
  if (typeof eff.incomePct === 'number') parts.push(`收入 +${eff.incomePct}%`);
  if (typeof eff.rep === 'number') parts.push(`名声 +${eff.rep}`);
  if (typeof eff.fam === 'number') parts.push(`全家健康 +${eff.fam}`);
  return parts.length ? parts.join(' · ') : '纪念传世';
}

export function Market({ s, run, open, start: sub, onSub: setSub }: { s: GameState; run: Run; open: (m: Modal) => void; start: MarketSub; onSub: (k: MarketSub) => void }) {
  const f = factor(s);
  const price2 = (n: number): string => `${n.toFixed(2)}${unit(s.year)}`;
  const habit = habitOf(s);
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

      <div className="p-subtabs seven" role="tablist" aria-label="商街功能区">
        <button type="button" role="tab" aria-selected={sub === 'estate'} className={sub === 'estate' ? 'on' : ''} onClick={() => setSub('estate')}>置业</button>
        <button type="button" role="tab" aria-selected={sub === 'works'} className={sub === 'works' ? 'on' : ''} onClick={() => setSub('works')}>族产</button>
        <button type="button" role="tab" aria-selected={sub === 'staff'} className={sub === 'staff' ? 'on' : ''} onClick={() => setSub('staff')}>雇人</button>
        <button type="button" role="tab" aria-selected={sub === 'fun'} className={sub === 'fun' ? 'on' : ''} onClick={() => setSub('fun')}>消遣</button>
        <button type="button" role="tab" aria-selected={sub === 'shop'} className={sub === 'shop' ? 'on' : ''} onClick={() => setSub('shop')}>商铺</button>
        <button type="button" role="tab" aria-selected={sub === 'pawn'} className={sub === 'pawn' ? 'on' : ''} onClick={() => setSub('pawn')}>当铺</button>
        <button type="button" role="tab" aria-selected={sub === 'bank'} className={sub === 'bank' ? 'on' : ''} onClick={() => setSub('bank')}>{bankLabel}</button>
      </div>

      {sub === 'staff' && (
        <>
          <h3 className="p-h3">雇人 · 看家、照料、种地、管账</h3>
          <p className="p-empty">雇人、辞人都不花月份，工钱年底一起付{wageBill(s) > 0 ? `（现在每年 ${money(wageBill(s), s.year)}）` : ''}，现钱不够会从存款里支。发不出工钱，人就都走了。逃难带不走{s.year < 1950 ? '' : '，1950 到 1979 年不兴雇人'}。</p>
          <ul className="p-cards">{STAFF_IDS.filter((id) => staffOpen(id, s.year)).map((id) => {
            const why = hireWhy(s, id);
            const n = staffOf(s, id);
            return (
              <li key={id} className="p-item">
                <div className="p-item-h"><b>{staffName(id, s.year)}</b><span className="p-chip">{n} / {STAFF_MAX[id]} 人</span></div>
                <p className="p-item-d">{STAFF_NOTE[id].replaceAll('家丁', staffName('guard', s.year))}</p>
                <div className="p-row">
                  <button type="button" className="p-btn" disabled={!!why} title={why ?? ''} onClick={() => run((g) => staffChange(g, id, 1))}>雇一位（每年 {money(wageOf(s, id), s.year)}）</button>
                  <button type="button" className="p-btn ghost" disabled={!n || s.phase !== 'plan'} onClick={() => run((g) => staffChange(g, id, -1))}>辞一位</button>
                  {why && s.phase === 'plan' && <span className="p-empty">{why}</span>}
                </div>
              </li>
            );
          })}</ul>
          {STAFF_IDS.every((id) => !staffOpen(id, s.year)) && <p className="p-empty">这年头不兴雇人，家里的事自己动手。</p>}
        </>
      )}

      {sub === 'works' && (
        <>
          <h3 className="p-h3">族产 · 办给全族的事</h3>
          <p className="p-empty">钱多了可以替全族办事，好处年年都在。现钱不够会从存款里支。每年要出维持的钱{workUpkeep(s) > 0 ? `（现在每年 ${money(workUpkeep(s), s.year)}）` : ''}，拿不出就荒掉一级。逃难带不走{s.year < 1950 ? '' : '，祠堂、学堂、义田在 1950 年归了公'}。</p>
          <ul className="p-cards">{WORK_IDS.map((id) => {
            const lv = workLv(s, id);
            const why = workWhy(s, id);
            return (
              <li key={id} className="p-item">
                <div className="p-item-h"><b>{workName(id, s.year)}</b><span className="p-chip">{lv ? `${lv} / ${WORK_MAX} 级` : '还没办'}</span></div>
                <p className="p-item-d">{WORK_NOTE[id]}</p>
                {lv > 0 && <p className="p-item-d">现在：{workGain(id, lv)}</p>}
                {lv < WORK_MAX && <p className="p-item-d">{lv ? '再添一级' : '办起来'}：{workGain(id, lv + 1)}</p>}
                <div className="p-row">
                  <button type="button" className="p-btn" disabled={!!why || s.phase !== 'plan'} onClick={() => run((g) => buildWork(g, id))}>{lv >= WORK_MAX || !workOpen(id, s.year) ? why : `${lv ? '添一级' : '办起来'}（${money(workCost(s, id), s.year)}）`}</button>
                  {why === '钱还不够' && <span className="p-empty">{why}</span>}
                </div>
              </li>
            );
          })}</ul>
          <h3 className="p-h3">开{s.year < 1368 ? '家庙' : '祠堂'} · 召集族人议事</h3>
          <p className="p-empty">要先有{workName('hall', s.year)}。每 {CLAN_GAP} 年一回，花一个月，只能办一件。</p>
          <ul className="p-cards">{(Object.keys(CLAN) as ClanId[]).map((id) => {
            const why = clanWhy(s, id);
            const kid = id === 'pupil' ? clanPupil(s) : undefined;
            return (
              <li key={id} className="p-item">
                <div className="p-item-h"><b>{CLAN[id].name}</b>{why && <span className="p-chip">{why}</span>}</div>
                <p className="p-item-d">{CLAN[id].note}{kid && `眼下是${kid.name}，${ageOf(s, kid)} 岁，读书 ${kid.talents.read}。`}</p>
                <div className="p-row"><button type="button" className="p-btn" disabled={!!why} onClick={() => run((g) => holdClan(g, id))}>办 · 1月（{money(clanCost(s, id), s.year)}）</button></div>
              </li>
            );
          })}</ul>
        </>
      )}

      {sub === 'fun' && (
        <>
          <h3 className="p-h3">消遣 · 花钱买痛快</h3>
          <p className="p-empty">一个月只能去一次，只花现钱，不占当月的行动。同一处一年里只有头一回有好处，坏处回回都算。{s.year < 1950 ? '青楼、赌坊去多了会上瘾，年年往外扔钱，还伤身短命。' : '青楼和赌坊 1950 年起都关了门。'}</p>
          {habit >= 1 && (
            <p className="p-item-d"><b>{actor(s).name}</b>{habitWord(habit)}。{' '}
              <button type="button" className="p-btn" disabled={s.phase !== 'plan' || s.ap <= 0} onClick={() => run((g) => quitHabit(g, actor(g).id))}>下决心戒掉 · 1月（{oddsWord(quitChance(s, actor(s)))}）</button>
            </p>
          )}
          {(actor(s).worn ?? 0) > 0 && <p className="p-warn">{actor(s).name}{wornNote(actor(s))}。一年不去，养回一分。{s.year < 1950 && `再去一趟，染病的几率约 ${Math.round(poxChance((actor(s).worn ?? 0) + 1) * 100)}%。`}</p>}
          {actor(s).job === 'guan' && banned(s.year) && <p className="p-warn">律例不许官吏宿娼，被告发要丢官。</p>}
          <ul className="p-cards">{FUN_IDS.filter((id) => funOpen(id, s.year)).map((id) => {
            const why = funWhy(s, id);
            return (
              <li key={id} className="p-item">
                <div className="p-item-h"><b>{funName(id, s.year)}</b>{why && <span className="p-chip">{why}</span>}</div>
                <p className="p-item-d">{FUN_NOTE[id]}</p>
                <div className="p-row">
                  {id === 'gamble'
                    ? BETS.map(([n, share], i) => <button key={n} type="button" className="p-btn" disabled={!!why || betOf(s, share) < 1} onClick={() => run((g) => haveFun(g, id, i))}>{n}（{money(betOf(s, share), s.year)}）</button>)
                    : [0, 1].map((lv) => <button key={lv} type="button" className={`p-btn ${lv ? 'ghost' : ''}`} disabled={!!why || s.assets.cash < funCost(s, id, !!lv)} onClick={() => run((g) => haveFun(g, id, lv))}>{lv ? '摆阔' : '去一回'}（{money(funCost(s, id, !!lv), s.year)}）</button>)}
                </div>
              </li>
            );
          })}</ul>
          <AffairBox s={s} run={run} open={open} />
        </>
      )}

      {sub === 'estate' && (
        <>
          <h3 className="p-h3">固定资产 · 农田与门面</h3>
          <ul className="p-cards">
            <li className="p-item">
              <div className="p-item-h"><b>农田</b><span className="p-chip">现有 {num(s.assets.land)} 亩</span></div>
              <p className="p-item-d">稳产田租，头 {landFull(s)} 亩每亩年收约 {money(1.0 * f, s.year)}，再多就照看不过来，越添收得越少。最多置办 {landCap(s)} 亩。{staffOpen('hand', s.year) && `每雇一位长工，这两个数都多 8 亩（现有 ${staffOf(s, 'hand')} 位）。`}</p>
              <div className="p-row">
                <button type="button" className="p-btn" disabled={s.assets.cash < lp || s.assets.land >= landCap(s)} onClick={() => run((g) => buyLand(g))}>
                  买一亩（{money(lp, s.year)}）
                </button>
                <button type="button" className="p-btn" disabled={s.assets.cash < lp * 10 || s.assets.land + 10 > landCap(s)} onClick={() => run((g) => buyLand(g, 10))}>买十亩（{money(lp * 10, s.year)}）</button>
                <button type="button" className="p-btn ghost" disabled={s.assets.land < 1} onClick={() => run((g) => sellLand(g))}>
                  卖出一亩
                </button>
              </div>
            </li>
            {harvestOn(s) && (
              <li className="p-item">
                <div className="p-item-h"><b>粮仓</b><span className="p-chip">{num(s.assets.grain ?? 0)} / {GRAIN_CAP} 石</span></div>
                <p className="p-item-d">今年{harvestText(s)}。市价一石 {price2(grainPrice(s))}，平年 {price2(grainPar(s))}。</p>
                <label className="p-check"><input type="checkbox" checked={!!s.orders?.fill} onChange={(e) => { const on = e.target.checked; run((g) => setOrder(g, 'fill', on)); }} /> 年年自动买米补满（歉年荒年粮贵，不买）</label>
                <p className="p-item-d">歉年荒年会先吃自家的仓，省口粮钱。存粮每年霉掉 {GRAIN_ROT * 100}%。{harvestOf(s) >= 3 ? '眼下高价卖粮，名声 −4、邻里好感 −4；平价粜粮名声 +3；施粥名声 +6、门第 +2（一年只算头一回）。' : ''}</p>
                <div className="p-row">
                  <button type="button" className="p-btn" disabled={!!grainWhy(s, 'buy')} title={grainWhy(s, 'buy') ?? ''} onClick={() => run((g) => tradeGrain(g, 'buy'))}>买 {GRAIN_LOT} 石（{money(GRAIN_LOT * grainPrice(s), s.year)}）</button>
                  <button type="button" className="p-btn" disabled={!!grainWhy(s, 'buy') || fillLots(s) < 1} onClick={() => run((g) => fillGrain(g) || grainWhy(g, 'buy') || '仓满了')}>一次补满{fillLots(s) > 0 ? `（${money(fillLots(s) * GRAIN_LOT * grainPrice(s), s.year)}）` : ''}</button>
                  <button type="button" className="p-btn ghost" disabled={!!grainWhy(s, 'sell')} title={grainWhy(s, 'sell') ?? ''} onClick={() => run((g) => tradeGrain(g, 'sell'))}>卖 {GRAIN_LOT} 石（{money(GRAIN_LOT * grainPrice(s), s.year)}）</button>
                  {harvestOf(s) >= 3 && <button type="button" className="p-btn" disabled={!!grainWhy(s, 'cheap')} title={grainWhy(s, 'cheap') ?? ''} onClick={() => run((g) => tradeGrain(g, 'cheap'))}>平价粜粮（{money(GRAIN_LOT * grainPar(s), s.year)}）</button>}
                  {harvestOf(s) >= 3 && <button type="button" className="p-btn" disabled={!!grainWhy(s, 'give')} title={grainWhy(s, 'give') ?? ''} onClick={() => run((g) => tradeGrain(g, 'give'))}>施粥 {GRAIN_LOT} 石</button>}
                </div>
              </li>
            )}
            <li className="p-item">
              <div className="p-item-h">
                <b>商铺门面 · {SHOP_LEVEL_NAME[shopLv]}</b>
                <span className="p-chip">现有 {num(s.assets.shops ?? 0)} 间</span>
              </div>
              <p className="p-item-d">临街铺面，当前等级可享更高铺租收益（小门面 → 老字号 → 大商行）。头 {shopFull(s)} 间收足租，再多越添收得越少。最多 {shopCap(s)} 间。{staffOpen('clerk', s.year) && `每雇一位账房先生，这两个数都多 3 间（现有 ${staffOf(s, 'clerk')} 位）。`}</p>
              <div className="p-row">
                <button type="button" className="p-btn" disabled={s.assets.cash < sp || (s.assets.shops ?? 0) >= shopCap(s)} onClick={() => run((g) => buyShop(g))}>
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
          <h3 className="p-h3">{bankLabel}存款</h3>
          <p className="p-empty">把闲钱存进{bankLabel}，每年结算自动生息：头 {money(BANK_FULL * f, s.year)} 年息 {Math.round(BANK_RATE * 100)}%，再多的部分只有 {Math.round(BANK_THIN * 100)}%；急用时随时取出，不耗行动点。年底钱不够或还欠着债，会先从存款里支。</p>
          <div className="p-item">
            <div className="p-item-h">
              <b>当前存款</b>
              <span className="p-chip">预计年息 {money(bankInterest(s), s.year)}</span>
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
