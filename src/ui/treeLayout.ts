import type { GameState, Member } from '../engine/types';
import { byId } from '../engine/state';

export const BW = 78;
export const BH = 48;
const GX = 10;
const GY = 30;
const PAD = 8;
export interface Pos { x: number; y: number }
export interface TreeLayout { pos: Map<string, Pos>; width: number; height: number; rows: number }

/** 当家人往上的祖先链；配偶当家时也算上配偶那一支 */
export function chainOf(s: GameState): Set<string> {
  const chain = new Set<string>();
  const climb = (id: string): void => {
    if (chain.has(id)) return;
    chain.add(id);
    byId(s, id)?.parents.forEach(climb);
  };
  climb(s.headId);
  const h = byId(s, s.headId);
  if (h?.inLaw && h.spouseId) climb(h.spouseId);
  return chain;
}

/** 本房直系：祖先链、当家人的兄弟姐妹、儿女、孙辈，以及他们的配偶 */
export function nearKin(s: GameState): Set<string> {
  const near = chainOf(s);
  const h = byId(s, s.headId);
  const add = (pick: (m: Member) => boolean): void => {
    const ids = s.members.filter(pick).map((m) => m.id);
    ids.forEach((id) => near.add(id));
  };
  if (h) {
    // 配偶（多是嫁进来的）当家时，也算上本家那边的兄弟姐妹
    const elders = new Set([...h.parents, ...(h.inLaw ? byId(s, h.spouseId)?.parents ?? [] : [])]);
    add((m) => m.parents.some((p) => elders.has(p)));
    const kids = new Set(s.members.filter((m) => m.parents.includes(h.id) || (!!h.spouseId && m.parents.includes(h.spouseId))).map((m) => m.id));
    add((m) => kids.has(m.id) || m.parents.some((p) => kids.has(p)));
  }
  add((m) => !!m.spouseId && near.has(m.spouseId));
  return near;
}

/** 夫妻并排、儿女居中排在父母下面；每棵子树各占一段宽度，互不重叠 */
export function layoutTree(s: GameState, only?: Set<string>): TreeLayout {
  const members = only ? s.members.filter((m) => only.has(m.id)) : s.members;
  const inSet = new Set(members.map((m) => m.id));
  const partners = new Map<string, Member[]>();
  const kidsOf = new Map<string, Member[]>();
  const push = (map: Map<string, Member[]>, k: string, m: Member): void => { map.set(k, [...(map.get(k) ?? []), m]); };
  for (const m of members) {
    if (m.spouseId && inSet.has(m.spouseId)) push(partners, m.spouseId, m);
    for (const p of m.parents) push(kidsOf, p, m);
  }
  interface Unit { list: Member[]; kids: Unit[]; w: number }
  const used = new Set<string>();
  const unitW = (n: number): number => n * BW + (n - 1) * GX;
  const build = (m: Member): Unit => {
    used.add(m.id);
    const list = [m];
    for (const p of partners.get(m.id) ?? []) if (!used.has(p.id)) { used.add(p.id); list.push(p); }
    const kids: Unit[] = [];
    const own = [...new Set(list.flatMap((x) => kidsOf.get(x.id) ?? []))].sort((a, b) => a.birth - b.birth);
    for (const k of own) if (!used.has(k.id)) kids.push(build(k));
    const below = kids.reduce((n, k) => n + k.w, 0) + Math.max(0, kids.length - 1) * GX;
    return { list, kids, w: Math.max(unitW(list.length), below) };
  };
  const pos = new Map<string, Pos>();
  let rows = 0;
  const place = (u: Unit, x: number, depth: number): void => {
    rows = Math.max(rows, depth + 1);
    const left = x + (u.w - unitW(u.list.length)) / 2;
    u.list.forEach((m, i) => pos.set(m.id, { x: left + i * (BW + GX), y: PAD + depth * (BH + GY) }));
    let cx = x + (u.w - (u.kids.reduce((n, k) => n + k.w, 0) + Math.max(0, u.kids.length - 1) * GX)) / 2;
    for (const k of u.kids) { place(k, cx, depth + 1); cx += k.w + GX; }
  };
  const isRoot = (m: Member): boolean => !m.parents.some((p) => inSet.has(p));
  let x = PAD;
  // 先排本家的根，剩下没挂上的（如配偶已不在谱里的）排在后面
  for (const pass of [(m: Member) => isRoot(m) && !m.inLaw, isRoot, () => true]) {
    for (const m of members) {
      if (used.has(m.id) || !pass(m)) continue;
      const u = build(m);
      place(u, x, 0);
      x += u.w + GX * 2;
    }
  }
  return { pos, width: Math.max(300, x - GX * 2 + PAD), height: rows * (BH + GY) - GY + PAD * 2, rows };
}

/** 某人名下的后代，连同后代的配偶 */
export function descendantsOf(s: GameState): (id: string) => Set<string> {
  const kidsOf = new Map<string, Member[]>();
  const mates = new Map<string, Member[]>();
  const push = (map: Map<string, Member[]>, k: string, m: Member): void => { const l = map.get(k); if (l) l.push(m); else map.set(k, [m]); };
  for (const m of s.members) {
    for (const p of m.parents) push(kidsOf, p, m);
    const w = byId(s, m.spouseId);
    if (w) { push(mates, w.id, m); push(mates, m.id, w); }
  }
  return (id) => {
    const out = new Set<string>();
    const walk = (x: string): void => {
      for (const k of kidsOf.get(x) ?? []) {
        if (out.has(k.id)) continue;
        out.add(k.id);
        for (const w of mates.get(k.id) ?? []) out.add(w.id);
        walk(k.id);
      }
    };
    walk(id);
    return out;
  };
}

/** 一支不超过这么多人，点开就全列；再多就一代一代地开 */
export const SPREAD_MAX = 40;
export interface Fold { show: Set<string>; folded: Map<string, number>; opened: Set<string> }
/**
 * 旁支默认收起：当家人的兄弟姐妹、更远的族人，他们的后代（连同配偶）先不画，数目记在他头上；open 里的展开。
 * 当家人一脉和自己的儿孙总是画着。scope 为 near 时只画本房直系，加上点开的那几支。
 */
export function foldBranches(s: GameState, near: Set<string>, open: Set<string>, scope: 'all' | 'near' = 'all'): Fold {
  const below = descendantsOf(s);
  const chain = chainOf(s);
  const h = byId(s, s.headId);
  const own = new Set([...(h ? below(h.id) : []), ...(h?.spouseId ? below(h.spouseId) : [])]);
  const hide = new Set<string>();
  const reach = new Set(near);
  const folded = new Map<string, number>();
  const spread = new Map<string, Set<string>>();
  for (const m of s.members) {
    if (m.inLaw || chain.has(m.id) || (own.has(m.id) && near.has(m.id) && (scope === 'all' || s.members.some((k) => near.has(k.id) && k.parents.includes(m.id))))) continue;
    const list = [...below(m.id)].filter((id) => !near.has(id));
    if (!list.length) continue;
    if (open.has(m.id)) spread.set(m.id, new Set(list));
    else { folded.set(m.id, list.length); list.forEach((id) => hide.add(id)); }
  }
  // 同一个人可能挂在两支名下（表亲成婚）：点开了其中一支，他和配偶就得出来，不再被另一支藏着
  const free = (m: Member | undefined): boolean => !!m && (open.has(m.id) || m.parents.some((p) => open.has(p) && below(p).size > SPREAD_MAX));
  for (const id of [...hide]) { const m = byId(s, id)!; if (free(m) || (m.inLaw && free(byId(s, m.spouseId)))) hide.delete(id); }
  if (scope === 'near') for (const [id, l] of spread) if (near.has(id)) l.forEach((x) => reach.add(x));
  const show = new Set(s.members.filter((m) => !hide.has(m.id) && (scope === 'all' || reach.has(m.id))).map((m) => m.id));
  for (const id of folded.keys()) if (!show.has(id)) folded.delete(id);
  // 一支里只在最上头那个人身上给“收起”
  const opened = new Set([...spread.keys()].filter((id) => show.has(id) && ![...spread].some(([o, l]) => o !== id && l.has(id))));
  return { show, folded, opened };
}

/** 每人是第几世（谱上最早的一辈为一世，配偶随本家） */
export function worldOf(s: GameState): Map<string, number> {
  const out = new Map<string, number>();
  const calc = (m: Member, guard = 0): number => {
    const done = out.get(m.id);
    if (done) return done;
    const ps = m.parents.map((p) => byId(s, p)).filter((p): p is Member => !!p);
    const mate = byId(s, m.spouseId);
    const n = guard > 400 ? 1 : ps.length ? Math.max(...ps.map((p) => calc(p, guard + 1))) + 1 : m.inLaw && mate && !mate.inLaw ? calc(mate, guard + 1) : 1;
    out.set(m.id, n);
    return n;
  };
  s.members.forEach((m) => calc(m));
  return out;
}
