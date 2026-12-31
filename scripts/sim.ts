import { newGame } from '../src/engine/game';
import { STRATEGIES, simulate } from '../src/engine/bot';

const N = Number(process.argv[2] ?? 100);
console.log(`策略\t局数\t走到2026\t家谱代数\t平均在世\t回响/局\t断代`);
for (const st of STRATEGIES) {
  let ok = 0, gens = 0, alive = 0, echoes = 0, ext = 0;
  const ends: Record<string, number> = {};
  for (let i = 0; i < N; i++) {
    const r = simulate(1000 + i, st, i % 2 ? 'f' : 'm', newGame);
    if (r.reached) ok++;
    if (r.ending === 'duandai') ext++;
    gens += r.gens; alive += r.alive; echoes += r.echoes;
    ends[r.ending] = (ends[r.ending] ?? 0) + 1;
  }
  console.log(`${st.name}\t${N}\t${ok}\t${(gens / N).toFixed(1)}\t${(alive / N).toFixed(1)}\t${(echoes / N).toFixed(1)}\t${ext}\t${JSON.stringify(ends)}`);
}
