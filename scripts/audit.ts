// 复现“未婚却一堆孩子”：统计家里未成年孩子的来源
import { newGame } from '../src/engine/game';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { ageOf, home, head } from '../src/engine/state';

const N = Number(process.argv[2] ?? 30);
const tot: Record<string, number> = {};
let maxMinors = 0, unmarriedYears = 0, unmarriedMinorSum = 0;
for (const st of STRATEGIES) {
  for (let i = 0; i < N; i++) {
    const s = newGame(2000 + i, i % 2 ? 'f' : 'm');
    let g = 0;
    while (s.phase !== 'over' && g++ < 1000) {
      playYear(s, st);
      const h = head(s);
      const ms = home(s).filter((m) => ageOf(s, m) < 18);
      const married = !!h && !!h.spouseId && s.members.find((x) => x.id === h.spouseId)?.alive;
      if (!married && !s.everMarried) {
        unmarriedYears++;
        unmarriedMinorSum += ms.length;
        for (const m of ms) {
          const k = m.origin !== 'birth' ? '领养' : m.parents.includes(h.id) ? '当家人亲生!' : m.parents.length === 1 ? '继子' : '兄弟姐妹家的孩子';
          tot[k] = (tot[k] ?? 0) + 1;
        }
      }
      maxMinors = Math.max(maxMinors, ms.length);
    }
  }
}
console.log('从未结过婚的当家人：年数', unmarriedYears, '家里未成年孩子平均', (unmarriedMinorSum / Math.max(1, unmarriedYears)).toFixed(2), '来源', tot, '全局最多未成年', maxMinors);
