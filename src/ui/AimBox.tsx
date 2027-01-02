import { backAim, turnAim } from '../engine/game';
import { AIM_KEYS, AIM_TEXT, ZHUA, aimOpen, turnChance, type Kid } from '../engine/growth';
import { TALENT_NAME, type GameState } from '../engine/types';
import { oddsWord } from './modalkit';
import type { Run } from './types';

/** 抓周和志向：家里的孩子、没上家谱的孩子都用 */
export function AimBox({ s, k, run, why }: { s: GameState; k: Kid & { job?: string | null }; run: Run; why: string | null }) {
  const young = s.year - k.birth < 18;
  if (!k.zhua && !k.aim && !young) return null;
  const open = aimOpen(s, k);
  return (
    <section>
      <h3>志向</h3>
      <p className="m-muted">
        {k.zhua && `抓周抓到${ZHUA[k.zhua](k.birth + 1)}。`}
        {k.aim ? `想${AIM_TEXT[k.aim]}（看${TALENT_NAME[k.aim]}）${k.aimed ? '，家里已经替这孩子铺了路。' : '。'}` : young ? '十二岁上下会说出自己的志向。' : ''}
      </p>
      {open && (
        <>
          <button type="button" className="m-btn primary" disabled={!!why} title={why ?? ''} onClick={() => run((g) => backAim(g, k.id))}>成全 · 1月（{TALENT_NAME[k.aim!]} +2）</button>
          <details className="m-aim"><summary>劝这孩子改走别的路</summary>
            <div className="m-seg">{AIM_KEYS.filter((x) => x !== k.aim).map((x) => <button key={x} type="button" disabled={!!why} title={why ?? ''} onClick={() => run((g) => turnAim(g, k.id, x))}>{AIM_TEXT[x]}（{oddsWord(turnChance(k, x))}）</button>)}</div>
            <p className="m-muted">花一个月。说动了，{'那样本事 +1'}；说不动，健康掉 3。</p>
          </details>
        </>
      )}
      {k.aim && <p className="m-muted">长大后入了合志向的行当，进项多一成。</p>}
    </section>
  );
}
