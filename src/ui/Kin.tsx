import type { JSX } from 'react';
import type { GameState, Member } from '../engine/types';
import { TALENT_NAME } from '../engine/types';
import { askKin, callDoctor, currentMonth, doctorCost, kinChance, kinMatch, kinWedWhy, marriageStyle, marryKin, outGift, type KinMode } from '../engine/game';
import { ageOf, byId, factor, kidsOf } from '../engine/state';
import { relationLabel } from '../engine/relations';
import { jobById } from '../engine/world';
import { PortraitFrame } from './PortraitFrame';
import { eduName, money } from './format';
import { Dialog, Meter } from './modalkit';
import { sfx } from './sound';
import type { Run } from './types';

const TK = Object.keys(TALENT_NAME) as (keyof typeof TALENT_NAME)[];
const oddsWord = (p: number): string => (p >= 0.8 ? '十拿九稳' : p >= 0.6 ? '多半能成' : p >= 0.45 ? '五五开' : '怕是难');
/** 钱的进出，带方向 */
const flow = (base: number, inWord: string, outWord: string, s: GameState): string => (base === 0 ? '两家都不要钱' : `${base > 0 ? inWord : outWord} ${money(Math.abs(base) * factor(s), s.year)}`);

/** 家人卡：近况、看病、说亲 */
export function KinModal({ s, id, run, close }: { s: GameState; id: string; run: Run; close: () => void }): JSX.Element | null {
  const m = byId(s, id);
  if (!m) return null;
  const age = ageOf(s, m);
  const sp = byId(s, m.spouseId);
  const kids = kidsOf(s, m);
  const wedWhy = kinWedWhy(s, m);
  const noMonth = s.phase !== 'plan' ? '现在不能行动' : s.ap < 1 ? '今年的月份用完了' : null;
  const suitors = s.kinMatch?.id === id ? s.kinMatch.suitors : [];
  const lowCash = s.assets.cash < doctorCost(s);
  const girl = m.sex === 'f';
  const wed = (sid: string, mode: KinMode): void => {
    run((g) => marryKin(g, sid, mode));
    sfx('click', s.year);
  };
  const kidText = (k: Member): string => `${k.name}（${k.alive ? `${ageOf(s, k)}岁` : '已故'}）`;
  return (
    <Dialog label={`${m.name}的近况`} title={m.name} year={s.year} onClose={close} size={suitors.length ? 'lg' : 'md'}
      footer={<div className="m-row"><span className="m-muted">{currentMonth(s)}月 · 余 {s.ap} 个月 · 现钱 {money(s.assets.cash, s.year)}</span><span className="m-head-fill" /><button type="button" className="m-btn primary" data-autofocus onClick={close}>好</button></div>}>
      <div className="m-p-top m-kin-top">
        <PortraitFrame sex={m.sex} age={age} year={s.year} name={m.name} size="md" dead={!m.alive} usePortrait={m.id === s.headId} seed={m.id} />
        <div>
          <div>{[relationLabel(s, m), m.alive ? `${age} 岁` : `享年 ${age} 岁`, girl ? '女' : '男', m.trait].filter(Boolean).join(' · ')}</div>
          <div className="m-muted">{jobById(m.job)?.name ?? '没有固定营生'} · {eduName(m.edu)}{m.away ? ' · 在外' : ''}</div>
          <div className="m-muted">{sp ? `配偶：${sp.name}${sp.alive ? '' : '（已故）'}` : '还没成家'}</div>
          <div className="m-muted">{kids.length ? `儿女：${kids.map(kidText).join('、')}` : '还没有儿女'}</div>
        </div>
      </div>
      <div className="m-kin-meters">
        <Meter label="健康" v={Math.round(m.health)} max={100} />
        {TK.map((k) => <Meter key={k} label={TALENT_NAME[k]} v={m.talents[k]} />)}
      </div>

      {m.alive && m.ill && (
        <div className="m-note m-kin-ill">
          <span><b>病着</b>　{m.ill.name}，{m.ill.since === s.year ? '今年' : `${m.ill.since}年`}得的。{m.ill.treated ? '今年看过大夫，还在养。' : '拖着会越来越重；请大夫也未必一次就好。'}</span>
          <button type="button" className="m-btn" disabled={!!noMonth || lowCash} title={noMonth ?? (lowCash ? '现钱不够' : '')} onClick={() => run((g) => callDoctor(g, id))}>请大夫 · 1月 · {money(doctorCost(s), s.year)}</button>
        </div>
      )}

      {m.alive && !m.away && !m.inLaw && !wedWhy && (
        <section>
          <h3>说亲</h3>
          <p className="m-muted">{s.year} 年的婚俗：{marriageStyle(s)}。{girl ? '可以嫁出去，也可以招婿进门' : '可以娶进门，也可以入赘到别家'}。进门的会添丁，孙辈在家里长大；离家的记作旁支，还能走动。亲事要两家都点头，生儿育女也看缘分。</p>
          {suitors.length === 0 && (
            <button type="button" className="m-btn primary" disabled={!!noMonth} title={noMonth ?? ''} onClick={() => run((g) => kinMatch(g, id))}>托媒人说亲 · 1月</button>
          )}
          <div className="m-cards">
            {suitors.map((x) => (
              <div key={x.id} className="m-person pick">
                <div className="m-p-top">
                  <PortraitFrame sex={x.sex} age={x.age} year={s.year} name={x.name} size="sm" usePortrait={false} seed={x.id} />
                  <div><div className="m-p-name">{x.name}</div><div className="m-muted">{x.age} 岁{x.widowed ? ' · 丧偶' : ''}</div></div>
                </div>
                <div className="m-muted m-small">家境 {x.family}　品性 {x.virtue}　才干 {x.skill}　相貌 {x.looks}</div>
                <div className={`m-flaw ${x.revealed ? '' : 'hide'}`}>{x.revealed ? (x.flaw ? `打听到：${x.flaw}` : '打听过：没听到什么毛病') : '还没打听，不知道有没有毛病'}</div>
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
      {m.alive && !m.away && !m.inLaw && !sp && age < 18 && <p className="m-muted">满 18 岁就可以说亲了。</p>}
    </Dialog>
  );
}
