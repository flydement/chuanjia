import { newGame } from '../src/engine/game';
import { STRATEGIES, playYear } from '../src/engine/bot';
import { checkInvariants } from './invariants';
const N = Number(process.argv[2] ?? 50);
const seen = new Map<string, number>();
let games = 0;
for (let i = 0; i < N; i++) {
  const st = STRATEGIES[i % STRATEGIES.length];
  const s = newGame(5000 + i, i % 2 ? 'f' : 'm');
  let g = 0;
  games++;
  while (s.phase !== 'over' && g++ < 1000) {
    playYear(s, st);
    for (const b of checkInvariants(s)) { const k = b.replace(/^\d+年 /, '').replace(/\(p\d+\)/g, ''); if (!seen.has(k)) seen.set(k, 0); seen.set(k, seen.get(k)! + 1); if (seen.get(k) === 1) console.log(st.name, b); }
  }
}
console.log('局数', games, '违例种类', seen.size);
