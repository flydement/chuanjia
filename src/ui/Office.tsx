import { bribe, bribeWhy, examWhy, officeWhy, sitExam, takeOffice } from '../engine/game';
import { bribeBad, BRIBE_OK, EXAM_AGE, EXAM_END, POST_MAX, bribeCost, degLv, examChance, examFee, examFit, examNeed, examShut, examTier, examYear, fallChance, nextExam, postName, postOf, recommendEra, riseChance, tierName } from '../engine/exam';
import { ageOf, home } from '../engine/state';
import type { GameState, Member } from '../engine/types';
import { money } from './format';
import type { Run } from './types';

const p100 = (p: number): string => `${Math.round(p * 100)}%`;

/** 功名与官场：谁能去考、把握多大、谁在做官、升降几率 */
export function Office({ s, run }: { s: GameState; run: Run }) {
  const here = home(s).filter((m) => m.sex === 'm' && ageOf(s, m) >= EXAM_AGE[0]);
  const officers = here.filter((m) => m.job === 'guan');
  if (s.year > EXAM_END && !officers.length) return null;
  const rec = recommendEra(s.year);
  const shut = examShut(s.year);
  const next = nextExam(s.year);
  const fit = here.filter((m) => !examFit(s, m));
  // 学问还不够、但年纪不大的，列出差多少
  const near = shut ? [] : here.filter((m) => examFit(s, m)?.startsWith('学问还差') && ageOf(s, m) <= 35).slice(0, 2);
  const waiting = here.filter((m) => degLv(m) >= 2 && m.job !== 'guan' && officeWhy(s, m) !== '年纪不合适');
  const line = (m: Member): string => `${ageOf(s, m)} 岁 · 读书 ${m.talents.read} · 学问 ${m.edu} 年${m.deg ? ` · ${m.deg.name}` : ''}`;
  return (
    <section>
      <h3 className="p-h3">功名与官场</h3>
      <p className="p-empty">{shut ?? (examYear(s.year) ? `今年正是${rec ? '州郡举荐人才的年份' : '开科的年份'}。` : `下一${rec ? '回举荐' : '科'}在 ${next} 年。`)}
        {!shut && (rec ? '举荐看名声和门第，也看读书；中了就能做官。' : `三年一科，先考${tierName(s.year, 1)}，再考举人、进士。举人可以候缺做官，进士当场授官。`)}{!shut && '教孩子读书、办义学，把握会更大。'}</p>
      {!shut && !fit.length && !near.length && !officers.length && !waiting.length && <p className="p-empty">家里眼下没有能去的人：要 {EXAM_AGE[0]}–{EXAM_AGE[1]} 岁的男子，学问满 {rec ? 4 : 3} 年。</p>}
      <ul className="p-cards">
        {officers.map((m) => {
          const why = bribeWhy(s, m);
          const post = postOf(m);
          return (
            <li key={m.id} className="p-item">
              <div className="p-item-h"><b>{m.name}</b><span className="p-chip">{postName(s.year, post)}</span></div>
              <p className="p-item-d">每年 {post < POST_MAX ? `${p100(riseChance(s, m))} 升${postName(s.year, post + 1)}，` : ''}{(fallChance(m) * 100).toFixed(1)}% 出事：{post >= 2 ? '多半贬官，重的丢官抄家' : post ? '贬官' : '丢差事'}。官越大俸禄越多，也越险。</p>
              {post < POST_MAX && (
                <div className="p-row">
                  <button type="button" className="p-btn" disabled={!!why} title={why ?? ''} onClick={() => run((g) => bribe(g, m.id))}>打点上头 · 1月（{money(bribeCost(s, m), s.year)}）</button>
                  <span className="p-empty">{why ?? `${p100(BRIBE_OK)} 升官，${p100(bribeBad(s))} 被参丢官。月月可去，同一年里去得越勤越惹眼`}</span>
                </div>
              )}
            </li>
          );
        })}
        {waiting.map((m) => (
          <li key={`w${m.id}`} className="p-item">
            <div className="p-item-h"><b>{m.name}</b><span className="p-chip">{m.deg!.name}</span></div>
            <div className="p-row"><button type="button" className="p-btn" disabled={!!officeWhy(s, m)} title={officeWhy(s, m) ?? ''} onClick={() => run((g) => takeOffice(g, m.id))}>候缺做{postName(s.year, 0)} · 1月</button></div>
          </li>
        ))}
        {fit.map((m) => {
          const why = examWhy(s, m);
          return (
            <li key={`e${m.id}`} className="p-item">
              <div className="p-item-h"><b>{m.name}</b><span className="p-chip">{rec ? '举荐' : '考'}{tierName(s.year, examTier(s, m))}</span></div>
              <p className="p-item-d">{line(m)}。把握约 {p100(examChance(s, m))}，不中也长一年学问。</p>
              <div className="p-row">
                <button type="button" className="p-btn" disabled={!!why} title={why ?? ''} onClick={() => run((g) => sitExam(g, m.id))}>{why ?? `${rec ? '托人举荐' : '送去赶考'} · 1月（${money(examFee(s, m), s.year)}）`}</button>
              </div>
            </li>
          );
        })}
        {near.map((m) => (
          <li key={`n${m.id}`} className="p-item">
            <div className="p-item-h"><b>{m.name}</b><span className="p-chip">还差 {examNeed(s, m) - m.edu} 年学问</span></div>
            <p className="p-item-d">{line(m)}。满 {examNeed(s, m)} 年可以去{rec ? '求举荐' : `考${tierName(s.year, examTier(s, m))}`}。</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
