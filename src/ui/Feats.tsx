import { familyAchievementsOf } from '../engine/feats';
import type { GameState } from '../engine/types';
import { yearName } from '../engine/world';

/** 家里的头一回：按类收着，点开看条件和哪年做到 */
export function Feats({ s }: { s: GameState }) {
  const all = familyAchievementsOf(s);
  const groups = [...new Set(all.map((a) => a.group))];
  const last = all.filter((a) => a.year !== undefined).sort((a, b) => b.year! - a.year!).slice(0, 3);
  return (
    <section className="k-feats" aria-label="家里的头一回">
      <h3 className="p-h3">家里的头一回 {all.filter((a) => a.done).length}/{all.length}</h3>
      <p className="p-empty">{last.length ? `最近做到：${last.map((a) => `${a.title}（${yearName(a.year!)}）`).join('、')}。` : ''}做到过就一直记着，往后败了也不抹掉。</p>
      {groups.map((g) => {
        const list = all.filter((a) => a.group === g);
        return (
          <details key={g} className="p-far p-ends">
            <summary>{g}　{list.filter((a) => a.done).length}/{list.length}</summary>
            <ul>{list.map((a) => <li key={a.id} className={a.done ? 'on' : ''}><b>{a.done ? '✓ ' : ''}{a.title}</b><span>{a.desc}{a.year !== undefined ? ` · ${yearName(a.year)}` : ''}</span></li>)}</ul>
          </details>
        );
      })}
    </section>
  );
}
