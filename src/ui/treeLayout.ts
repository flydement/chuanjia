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
    add((m) => m.parents.some((p) => h.parents.includes(p)));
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
