import type { Fx, GameState, Member, Opt } from './types';
import { actor, ageOf, byId, home, minors, spouseOf, alive } from './state';
import { ACTIONS, depthOf, act, adoptKindFor, canAct, candidates, choose, curCard, endPlan, marry, retire, succeed, takeOrphan, genOrphan, careerOptions, doCareer } from './game';
import { factor } from './state';
import { chance, rnd } from './rng';

export type Heir = 'any' | 'f' | 'm' | 'adopt';
export interface Strategy {
  name: string;
  /** 开始相亲的年龄，null 表示不婚 */
  marryAge: number | null;
  heir: Heir;
  adopt: boolean;
  /** 一直领养到至少这么多个孩子（家里未成年+成年在家） */
  adoptUntil?: number;
  kids?: boolean;
  /** 到达这个年纪就交班 */
  retireAge?: number;
}

export const STRATEGIES: Strategy[] = [
  { name: '早婚', marryAge: 18, heir: 'any', adopt: false, retireAge: 60 },
  { name: '晚婚', marryAge: 36, heir: 'any', adopt: false },
  { name: '不婚+过继', marryAge: null, heir: 'any', adopt: true, adoptUntil: 2 },
  { name: '老夫少妻/老来得子', marryAge: 48, heir: 'any', adopt: false },
  { name: '绝嗣(不婚不收养)', marryAge: null, heir: 'any', adopt: false },
  { name: '全女系', marryAge: 20, heir: 'f', adopt: true },
  { name: '全男系', marryAge: 20, heir: 'm', adopt: true },
  { name: '全领养线', marryAge: 22, heir: 'adopt', adopt: true, adoptUntil: 2 },
];

function optScore(o: Opt): number {
  if (o.luck) return o.luck.p * fxScore(o.luck.good.fx) + (1 - o.luck.p) * fxScore(o.luck.bad.fx);
  return fxScore(o.fx);
}
function fxScore(f: Fx): number {
  return -(f.rob ?? 0) * 20 - (f.lose ?? 0) * 20 - (f.toll ?? 0) * 60 - (f.flee === undefined ? 0 : 12 + f.flee * 60) + (f.who?.health ?? 0) * 0.3 + (f.who?.edu ?? 0) * 0.5 + (f.who?.talent ? 0.8 : 0) - (f.who?.away ? 1 : 0) + (f.who?.back ? 1 : 0) + (f.cash ?? 0) * 0.35 + (f.health ?? 0) * 0.5 + (f.rep ?? 0) * 0.7 + (f.fam ?? 0) * 1.0 + (f.kid ?? 0) * 0.8 + (f.land ?? 0) * 2 + (f.adopt ? 2 : 0) + (f.talent ? 1 : 0) + (f.job ? 0.5 : 0) + (f.favor ? 1 : 0) - (f.danger ?? 0) * 40;
}
/** 养外室、认亲、成亲、分开：只能玩家自己定，快进不替人选 */
export const ownCall = (f: Opt['fx']): boolean => !!f.affair || !!f.natural || !!f.who?.wed || !!f.who?.tie || !!f.who?.leave || !!f.who?.give || !!f.gift;
/** 默认不替人选领养选项和上面这些（noAdopt=true）；只有策略明确允许时才传 false */
export function pickOption(s: GameState, opts: Opt[], noAdopt = true): number {
  let best = 0;
  let bs = -1e9;
  opts.forEach((o, i) => {
    if (o.need && s.assets.cash < o.need * factor(s)) return;
    if (noAdopt && (o.fx.adopt || ownCall(o.fx))) return;
    const sc = optScore(o) + rnd(s) * 1.5;
    if (sc > bs) {
      bs = sc;
      best = i;
    }
  });
  return best;
}

export function chooseHeir(s: GameState, strat: Strategy): Member {
  const c = candidates(s);
  const adults = c.filter((m) => ageOf(s, m) >= 18);
  const pool = adults.length ? adults : c;
  const filt = (f: (m: Member) => boolean): Member[] => pool.filter(f);
  let want: Member[] = [];
  if (strat.heir === 'f') want = filt((m) => m.sex === 'f');
  else if (strat.heir === 'm') want = filt((m) => m.sex === 'm');
  else if (strat.heir === 'adopt') want = filt((m) => m.origin !== 'birth');
  if (!want.length) want = pool;
  const direct = want.filter((m) => !m.inLaw);
  const old = byId(s, s.headId);
  const kids = direct.filter((m) => old && m.parents.includes(old.id));
  const list = kids.length ? kids : direct.length ? direct : want;
  return list.sort((a, b) => b.talents.calc + b.talents.social + b.health / 20 - (a.talents.calc + a.talents.social + a.health / 20))[0];
}

/** 一年的玩法：用于模拟与「快进」 */
export function playYear(s: GameState, strat: Strategy, opts: { stopOnBig?: boolean } = {}): { stop: boolean } {
  if (s.phase === 'succession') {
    succeed(s, chooseHeir(s, strat).id, 0.2);
    return { stop: true };
  }
  if (s.phase !== 'plan') return { stop: false };
  const a = actor(s);
  const age = ageOf(s, a);
  if (age >= 18) {
    // 婚姻
    if (!spouseOf(s, a) && strat.marryAge !== null && age >= strat.marryAge && !s.suitors.length) {
      act(s, 'match');
      if (s.suitors.length) {
        const pickS = [...s.suitors].sort((x, y) => y.virtue + y.skill + y.family - (x.virtue + x.skill + x.family))[0];
        const type = a.sex === 'f' ? (chance(s, 0.5) ? '招婿' : '两头婚') : '娶妻';
        marry(s, pickS, type);
      }
    }
    // 领养
    const kids = home(s).filter((m) => m.id !== a.id && !m.inLaw);
    const blood = home(s).filter((m) => m.id !== a.id && !m.inLaw && ageOf(s, m) < ageOf(s, a) - 12);
    const fallback = strat.name !== '绝嗣(不婚不收养)' && age >= 38 && blood.length === 0 && s.ap > 0;
    if (fallback) {
      takeOrphan(s, genOrphan(s, adoptKindFor(s.year), 2, 10));
      s.ap -= 1;
    }
    const need = strat.adopt && (kids.length < (strat.adoptUntil ?? 1) || (strat.heir === 'adopt' && !kids.some((k) => k.origin !== 'birth'))) && s.ap > 0;
    if (need && (strat.marryAge === null || spouseOf(s, a) === undefined || s.members.filter((m) => m.alive && m.parents.includes(a.id)).length === 0) && age >= 24) {
      const can = canAct(s, 'adopt');
      if (!can && chance(s, 0.6)) {
        const o = genOrphan(s, adoptKindFor(s.year), 0, 6);
        takeOrphan(s, o);
        s.ap -= 1;
      }
    }
    // 立业
    if (!canAct(s, 'career') && s.ap > 0) {
      const co = careerOptions(s);
      if (co.inherit) doCareer(s, 'inherit');
    }
    // 其他行动
    if (s.ap > 0) act(s, s.assets.debt > 0 || s.assets.cash < 8 * factor(s) ? 'work' : minors(s).length && !canAct(s, 'teach') ? 'teach' : 'work');
    if (s.ap > 0 && home(s).some((m) => m.health < 45)) act(s, 'rest');
    if (s.ap > 0) act(s, 'work');
    s.wantKids = strat.kids !== false;
    // 交班
    if (strat.retireAge && age >= strat.retireAge) retire(s);
    if ((s.phase as string) === 'succession') {
      succeed(s, chooseHeir(s, strat).id, 0.2);
    }
  } else {
    act(s, 'rest');
  }
  if ((s.phase as string) !== 'plan') return { stop: false };
  endPlan(s);
  let stop = false;
  while ((s.phase as string) === 'cards') {
    const c = curCard(s);
    if (!c) break;
    if (c.big && opts.stopOnBig) stop = true;
    choose(s, pickOption(s, c.options, !strat.adopt));
  }
  if ((s.phase as string) === 'succession') stop = true;
  return { stop };
}

export interface SimResult { reached: boolean; gens: number; ending: string; years: number; alive: number; echoes: number; adoptedHead: boolean; headSexes: string }
export function simulate(seed: number, strat: Strategy, sex: 'm' | 'f' = 'm', newGame: (seed: number, sex: 'm' | 'f') => GameState): SimResult {
  const s = newGame(seed, sex);
  let guard = 0;
  while (s.phase !== 'over' && guard++ < 5000) playYear(s, strat);
  const heads = s.ledger.length;
  void heads;
  const adoptedHead = s.members.some((m) => m.origin !== 'birth' && alive(s).includes(m));
  return {
    reached: s.year > 2026 && s.ending?.id !== 'duandai', gens: depthOf(s), ending: s.ending?.id ?? 'none', years: s.year, alive: alive(s).length, echoes: s.stats.echoes, adoptedHead,
    headSexes: byId(s, s.headId)?.sex ?? '',
  };
}
export { ACTIONS };
