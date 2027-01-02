import { TieBox } from './TieBox';
import { partFrom, partWhy } from '../engine/game';
import { bondWord, FLAW_NOTE, mendChance, SICKLY } from '../engine/flaws';
import { companyWhy, keepCompany, mendCost, mendFlaw, mendWhy } from '../engine/game';
import { KinGrid } from './KinGrid';
import { heldBy } from '../engine/heirloom';
import { AimBox } from './AimBox';
import { jobTitle, examChance, examFee, examFit, examTier, examYear, recommendEra, tierName } from '../engine/exam';
import { HOOKED } from '../engine/fun';
import type { JSX } from 'react';
import type { GameState } from '../engine/types';
import { TALENT_NAME } from '../engine/types';
import { useState } from 'react';
import { actor } from '../engine/state';
import { GIFT_END, giftBack, releaseCost, sendConcubine, sendWhy, examWhy, sitExam, quitChance, quitHabit, askStay, leaveChance, stayWhy, bodyNote, concubinesOf, promoteConcubine, promoteWhy, askKin, callDoctor, currentMonth, doctorCost, kinChance, kinJobChance, kinJobs, kinMatch, kinWedWhy, marriageStyle, marryKin, outGift, recallChance, recallKin, recallWhy, setKinJob, settleCost, splitKin, splitWhy, teachKin, type KinMode } from '../engine/game';
import { ageOf, byId, factor, kidsOf, spouseOf } from '../engine/state';
import { bereft, birthRank, kinTitle, lateMate, lateText } from '../engine/relations';
import { yearName } from '../engine/world';
import { PortraitFrame } from './PortraitFrame';
import { eduName, money } from './format';
import { Dialog, Meter, oddsWord } from './modalkit';
import { sfx } from './sound';
import type { Run } from './types';

const TK = Object.keys(TALENT_NAME) as (keyof typeof TALENT_NAME)[];
/** 钱的进出，带方向 */
const flow = (base: number, inWord: string, outWord: string, s: GameState): string => (base === 0 ? '两家都不要钱' : `${base > 0 ? inWord : outWord} ${money(Math.abs(base) * factor(s), s.year)}`);

/** 家人卡：近况、看病、说亲 */
export function KinModal({ s, id, run, close, onPick }: { s: GameState; id: string; run: Run; close: () => void; onPick: (id: string) => void }): JSX.Element | null {
  const [askSplit, setAskSplit] = useState(false);
  const m = byId(s, id);
  if (!m) return null;
  const age = ageOf(s, m);
  const sp = byId(s, m.spouseId);
  const kids = kidsOf(s, m);
  const wedWhy = kinWedWhy(s, m);
  const noMonth = s.phase !== 'plan' ? '现在不能行动' : s.ap < 1 ? '今年的月份用完了' : null;
  const suitors = s.kinMatch?.id === id ? s.kinMatch.suitors : [];
  const lowCash = s.assets.cash < doctorCost(s);
  const boss = ageOf(s, actor(s)) < 18 ? '代管期内只能休养' : noMonth;
  const here = m.alive && !m.away;
  const isActor = m.id === actor(s).id;
  const noSplit = splitWhy(s, m);
  const noRecall = recallWhy(s, m);
  const girl = m.sex === 'f';
  const wed = (sid: string, mode: KinMode): void => {
    run((g) => marryKin(g, sid, mode));
    sfx('click', s.year);
  };
  const mum = m.parents.map((p) => byId(s, p)).find((x) => x?.sex === 'f');
  return (
    <Dialog label={`${m.name}的近况`} title={m.name} year={s.year} onClose={close} size={suitors.length ? 'lg' : 'md'}
      footer={<div className="m-row"><span className="m-muted">{currentMonth(s)}月 · 余 {s.ap} 个月 · 现钱 {money(s.assets.cash, s.year)}</span><span className="m-head-fill" /><button type="button" className="m-btn primary" data-autofocus onClick={close}>好</button></div>}>
      <div className="m-p-top m-kin-top">
        <PortraitFrame sex={m.sex} age={age} year={s.year} name={m.name} size="md" dead={!m.alive} usePortrait={m.id === s.headId} seed={m.id} />
        <div>
          <div>{[kinTitle(s, m), birthRank(s, m), bereft(s, m), m.alive ? `${age} 岁` : `享年 ${age} 岁`, girl ? '女' : '男', m.trait].filter(Boolean).join(' · ')}</div>
          <div className="m-muted">{jobTitle(m) ?? '没有固定营生'} · {eduName(m)}{m.away ? ' · 在外' : ''}</div>
          {m.sex === 'm' && concubinesOf(s, m).length > 0 && <div className="m-muted">妾：{concubinesOf(s, m).map((x) => x.name).join('、')}</div>}
          <div className="m-muted">{lateMate(s, m) ? `${lateText(s, m)}，${lateMate(s, m)!.death}年故` : sp ? `${m.concubine ? (m.rewed ? '原先的丈夫' : '丈夫') : '配偶'}：${sp.name}${sp.alive ? '' : '（已故）'}` : '还没成家'}</div>
          {birthRank(s, m) && mum && <div className="m-muted">生母：{mum.name}</div>}
          {!kids.length && <div className="m-muted">还没有儿女</div>}
        </div>
      </div>
      <div className="m-kin-meters">
        <Meter label="健康" v={Math.round(m.health)} max={100} />
        {TK.map((k) => <Meter key={k} label={TALENT_NAME[k]} v={m.talents[k]} />)}
      </div>
      {m.alive && <p className="m-muted">{bodyNote(m)}。</p>}
      {here && m.inLaw && m.bond !== undefined && spouseOf(s, m) && (
        <section>
          <h3>夫妻情分 · {bondWord(m.bond)}</h3>
          <Meter label="情分" v={Math.round(m.bond)} max={100} />
          <p className="m-muted">情分好，更容易有孩子。毛病、纳妾、逛青楼都伤情分。</p>
          {companyWhy(s, m) !== '只陪自己的家室' && <button type="button" className="m-btn" disabled={!!companyWhy(s, m)} title={companyWhy(s, m) ?? ''} onClick={() => run((g) => keepCompany(g, id))}>{companyWhy(s, m) ?? `陪${m.name}一个月 · 1月`}</button>}
          {(partWhy(s, m) === null || (m.bond < 35 && partWhy(s, m) !== '只管自己的婚事')) && <button type="button" className="m-btn" disabled={!!partWhy(s, m)} title={partWhy(s, m) ?? ''} onClick={() => run((g) => partFrom(g, id))}>{s.year < 1950 ? '和离' : '离婚'} · 1月</button>}
        </section>
      )}
      {here && m.flaw && (
        <section>
          <h3>毛病 · {m.flaw}</h3>
          <p className="m-muted">{FLAW_NOTE[m.flaw]}。</p>
          <button type="button" className="m-btn" disabled={!!mendWhy(s, m)} title={mendWhy(s, m) ?? ''} onClick={() => run((g) => mendFlaw(g, id))}>{mendWhy(s, m) ?? `${m.flaw === SICKLY ? `请名医调养 · 1月 · ${money(mendCost(s, m), s.year)}` : '好好劝一劝 · 1月'}（约 ${Math.round(mendChance(s, m) * 100)}%）`}</button>
        </section>
      )}
      <KinGrid key={id} s={s} title="儿女" list={kids} mode="kids" onPick={onPick} shut={kids.length > 6} />

      <TieBox s={s} m={m} run={run} />
      {m.alive && m.ill && (
        <div className="m-note m-kin-ill">
          <span><b>病着</b>　{m.ill.name}，{m.ill.since === s.year ? '今年' : `${m.ill.since}年`}得的。{m.ill.treated ? '今年看过大夫，还在养。' : '拖着会越来越重；请大夫也未必一次就好。'}</span>
          <button type="button" className="m-btn" disabled={!!noMonth || lowCash} title={noMonth ?? (lowCash ? '现钱不够' : '')} onClick={() => run((g) => callDoctor(g, id))}>请大夫 · 1月 · {money(doctorCost(s), s.year)}</button>
        </div>
      )}

      {here && !examFit(s, m) && examYear(s.year) && (
        <section>
          <h3>{recommendEra(s.year) ? '举荐' : '赴考'}</h3>
          <p className="m-muted">{recommendEra(s.year) ? '求州郡举荐作' : '考'}{tierName(s.year, examTier(s, m))}，把握约 {Math.round(examChance(s, m) * 100)}%。不中也长一年学问。</p>
          <button type="button" className="m-btn primary" disabled={!!examWhy(s, m)} onClick={() => run((g) => sitExam(g, id))}>{examWhy(s, m) ?? `${recommendEra(s.year) ? '托人举荐' : '送去赶考'} · 1月（${money(examFee(s, m), s.year)}）`}</button>
        </section>
      )}
      {here && !isActor && (m.habit ?? 0) >= HOOKED && (
        <section>
          <h3>管教</h3>
          <p className="m-muted">{m.name}整天往{s.year < 1950 ? '赌坊、酒楼' : '牌桌、酒桌'}跑，每年都要败掉一笔钱，还伤名声。</p>
          <button type="button" className="m-btn primary" disabled={!!noMonth} title={noMonth ?? ''} onClick={() => run((g) => quitHabit(g, id))}>关起门来管教 · 1月（{oddsWord(quitChance(s, m))}）</button>
        </section>
      )}
      {here && m.concubine && !m.rewed && m.spouseId === actor(s).id && (
        <section>
          <h3>去处</h3>
          <p className="m-muted">放归：给盘缠，名声 +1。{s.year < GIFT_END && `转赠：得 ${money(giftBack(s), s.year)} 回礼，街坊好感 +2，名声 −1；三成的几率她会自己逃走，名声 −3。`}{kids.some((k) => k.alive && !k.away) && '她的孩子都留在家里。'}</p>
          <div className="m-row">
            <button type="button" className="m-btn" disabled={!!sendWhy(s, m, 'free')} title={sendWhy(s, m, 'free') ?? ''} onClick={() => run((g) => sendConcubine(g, id, 'free'))}>{sendWhy(s, m, 'free') ?? `放她归家 · 1月（${money(releaseCost(s), s.year)}）`}</button>
            {s.year < GIFT_END && <button type="button" className="m-btn" disabled={!!sendWhy(s, m, 'gift')} title={sendWhy(s, m, 'gift') ?? ''} onClick={() => run((g) => sendConcubine(g, id, 'gift'))}>转赠朋友 · 1月</button>}
          </div>
        </section>
      )}
      {here && m.concubine && m.spouseId === actor(s).id && !spouseOf(s, actor(s)) && (
        <section>
          <h3>扶正</h3>
          <button type="button" className="m-btn primary" disabled={!!promoteWhy(s, m)} title={promoteWhy(s, m) ?? ''} onClick={() => run((g) => promoteConcubine(g, id))}>扶为正室 · 1月</button>
        </section>
      )}
      {here && m.inLaw && bereft(s, m) && stayWhy(s, m) !== '不必问' && (
        <section>
          <h3>去留</h3>
          {m.rewed === undefined && stayWhy(s, m) === null && <p className="m-muted">{lateText(s, m)}不在了。问问{m.sex === 'f' ? '她' : '他'}的打算，走不走由{m.sex === 'f' ? '她' : '他'}自己定{kids.some((k) => k.alive && !k.away && ageOf(s, k) < 18) ? '；要走的话，孩子留在本家' : ''}。{leaveChance(s, m) >= 0.5 ? '看样子多半想走。' : '看样子多半愿意留下。'}</p>}
          <button type="button" className="m-btn" disabled={!!stayWhy(s, m)} onClick={() => run((g) => askStay(g, id))}>{stayWhy(s, m) ?? '问问打算 · 1月'}</button>
        </section>
      )}
      {m.alive && !m.away && !m.inLaw && !wedWhy && (
        <section>
          <h3>说亲</h3>
          <p className="m-muted">{yearName(s.year)}的婚俗：{marriageStyle(s)}。{girl ? '可以嫁出去，也可以招婿进门' : '可以娶进门，也可以入赘到别家'}。进门的会添丁，孙辈在家里长大；离家的记作旁支，还能走动。亲事要两家都点头，生儿育女也看缘分。</p>
          {suitors.length === 0 && (
            <button type="button" className="m-btn primary" disabled={!!noMonth} title={noMonth ?? ''} onClick={() => run((g) => kinMatch(g, id))}>托媒人说亲 · 1月</button>
          )}
          <div className="m-cards">
            {suitors.map((x) => (
              <div key={x.id} className="m-person pick">
                <div className="m-p-top">
                  <PortraitFrame sex={x.sex} age={x.age} year={s.year} name={x.name} size="sm" usePortrait={false} seed={x.id} />
                  <div><div className="m-p-name">{x.name}</div><div className="m-muted">{x.age} 岁{x.nb ? ' · 街坊家的，知根知底' : ''}{x.widowed ? ' · 丧偶' : ''}</div></div>
                </div>
                <div className="m-muted m-small">家境 {x.family}　品性 {x.virtue}　才干 {x.skill}　相貌 {x.looks}</div>
                <div className={`m-flaw ${x.revealed ? '' : 'hide'}`}>{x.revealed ? (x.flaw ? `打听到：${x.flaw}。${FLAW_NOTE[x.flaw] ?? ''}` : '打听过：没听到什么毛病') : '还没打听，不知道有没有毛病'}</div>
                {!x.revealed && <button type="button" className="m-btn" disabled={!!noMonth} title={noMonth ?? ''} onClick={() => run((g) => askKin(g, x.id))}>打听 · 1月</button>}
                {(['in', 'out'] as KinMode[]).map((mode) => (
                  <button key={mode} type="button" className={`m-btn m-kin-wed ${(mode === 'out') === girl ? 'primary' : ''}`} disabled={s.phase !== 'plan'} onClick={() => wed(x.id, mode)}>
                    {mode === 'in' ? (girl ? '招婿进门' : '娶进门') : girl ? '嫁出去' : '入赘出去'}
                    <small>{oddsWord(kinChance(s, x, mode))} · {mode === 'in' ? flow(x.dowry, girl ? '带来家当' : '带来嫁妆', '备聘礼', s) : flow(outGift(x), '收聘礼', '陪嫁妆', s)}</small>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}
      {heldBy(s, m) && <p className="m-muted">带着家里的“{heldBy(s, m)!.name}”。</p>}
      {m.alive && !m.inLaw && (here || m.aim) && <AimBox s={s} k={m} run={run} why={boss ?? null} />}
      {here && age < 18 && !isActor && (
        <section>
          <h3>亲自教一样</h3>
          <div className="m-seg">
            {TK.map((k) => <button key={k} type="button" disabled={!!boss || m.talents[k] >= 10} title={boss ?? ''} onClick={() => run((g) => teachKin(g, id, k))}>{TALENT_NAME[k]} +1</button>)}
          </div>
          <p className="m-muted">每教一回花一个月，学问也跟着长。</p>
        </section>
      )}
      {here && age >= 18 && !isActor && (
        <section>
          <h3>换个行当</h3>
          <div className="m-seg">
            {kinJobs(s, m).map((j) => <button key={j.id} type="button" disabled={!!boss} title={boss ?? ''} onClick={() => run((g) => setKinJob(g, id, j.id))}>{j.name}<small className="m-kin-odds">{oddsWord(kinJobChance(m, j.talent))}</small></button>)}
          </div>
          <p className="m-muted">花一个月去劝，未必肯听；改了行要从头学起。</p>
        </section>
      )}
      {here && !isActor && age >= 18 && (!noSplit || noSplit.startsWith('安家费')) && (
        <section>
          <h3>分家</h3>
          {askSplit ? (
            <div className="m-row"><span>给 {money(settleCost(s), s.year)} 安家费，让{m.name}{sp?.alive || kids.length ? '一家' : ''}搬出去？</span>
              <button type="button" className="m-btn primary" disabled={!!boss || !!noSplit} onClick={() => { run((g) => splitKin(g, id)); setAskSplit(false); }}>分出去</button>
              <button type="button" className="m-btn text" onClick={() => setAskSplit(false)}>算了</button></div>
          ) : <button type="button" className="m-btn" disabled={!!boss || !!noSplit} title={boss ?? noSplit ?? ''} onClick={() => setAskSplit(true)}>分出去另过 · 1月</button>}
          {noSplit && <p className="m-muted">{noSplit}</p>}
        </section>
      )}
      {m.alive && m.away && !m.inLaw && (
        <section>
          <h3>接回来住</h3>
          {noRecall ? <p className="m-muted">{noRecall}。</p> : <button type="button" className="m-btn" disabled={!!boss} title={boss ?? ''} onClick={() => run((g) => recallKin(g, id))}>劝他们搬回来 · 1月 · {oddsWord(recallChance(s))}</button>}
        </section>
      )}
      {m.alive && !m.away && !m.inLaw && !sp && age < 18 && <p className="m-muted">满 18 岁就可以说亲了。</p>}
    </Dialog>
  );
}
