import { FAME_COST, FAME_KEEP, FAME_NEED, FAME_TEXT, FAME_USES, fameFade, fameWhy } from '../engine/fame';
import { useFame as spendFame } from '../engine/game';
import type { GameState } from '../engine/types';
import type { Run } from './types';

/** 借名声办事：名声攒着会淡，不如拿来用 */
export function FameBox({ s, run }: { s: GameState; run: Run }) {
  if (s.rep < FAME_NEED) return null;
  const fade = fameFade(s);
  const busy = s.phase !== 'plan' ? '现在不能行动' : s.ap < 1 ? '今年的月份用完了' : null;
  return (
    <section className="p-group">
      <h4 className="p-h4">借名声办事</h4>
      <p className="p-empty">名声 {Math.round(s.rep)}。{fade > 0 ? `过了 ${FAME_KEEP} 会慢慢被人淡忘，眼下每年约淡 ${fade.toFixed(1)}，修祠堂能淡得慢些。` : ''}一年可以托一回人情。</p>
      <div className="p-acts">
        {FAME_USES.map((u) => {
          const why = busy ?? fameWhy(s, u);
          return (
            <button key={u} type="button" className="p-act" disabled={!!why} onClick={() => run((g) => spendFame(g, u))}>
              <b>{FAME_TEXT[u][0]}<i>1月 · 名声 −{FAME_COST[u]}</i></b>
              <small>{FAME_TEXT[u][1]}</small>
              {why && <em>{why}</em>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
