import type { GameState } from '../src/engine/types';
import { ageOf } from '../src/engine/state';

/** 家谱数据自洽性检查：返回违反项（空数组即通过） */
export function checkInvariants(s: GameState): string[] {
  const bad: string[] = [];
  const by = new Map(s.members.map((m) => [m.id, m]));
  if (by.size !== s.members.length) bad.push('成员 id 重复');
  const head = by.get(s.headId);
  if (!head) bad.push('当家人不在成员表里');
  const tag = (m: { name: string; id: string }): string => `${s.year}年 ${m.name}(${m.id})`;
  for (const m of s.members) {
    if (m.birth > s.year) bad.push(`${tag(m)} 出生年在未来`);
    if (ageOf(s, m) < 0) bad.push(`${tag(m)} 年龄为负`);
    if (m.alive && m.death !== undefined) bad.push(`${tag(m)} 活着却有死亡年`);
    if (!m.alive && m.death === undefined) bad.push(`${tag(m)} 死了却没有死亡年`);
    if (m.death !== undefined && m.death < m.birth) bad.push(`${tag(m)} 死在出生前`);
    // 配偶双向（双方都在世时必须互指）
    if (m.spouseId) {
      const sp = by.get(m.spouseId);
      if (!sp) bad.push(`${tag(m)} 配偶不存在`);
      else if (sp.sex === m.sex) bad.push(`${tag(m)} 与配偶同性`);
      else if (m.alive && sp.alive && sp.spouseId !== m.id) bad.push(`${tag(m)} 与 ${sp.name} 的配偶不是双向`);
      else if (m.alive && sp.alive && sp.away !== m.away) bad.push(`${tag(m)} 与配偶一个在家一个在外`);
    }
    const ps = m.parents.map((id) => by.get(id));
    if (ps.some((p) => !p)) bad.push(`${tag(m)} 的父母不存在`);
    const real = ps.filter(Boolean) as NonNullable<(typeof ps)[number]>[];
    if (m.parents.length > 2) bad.push(`${tag(m)} 有 ${m.parents.length} 个父母`);
    for (const p of real) {
      const gap = m.birth - p.birth;
      if (m.origin === 'birth' && gap < 15) bad.push(`${tag(m)} 出生时 ${p.name} 才 ${gap} 岁`);
      if (m.origin !== 'birth' && gap < 15) bad.push(`${tag(m)}（领养）与养父母 ${p.name} 只差 ${gap} 岁`);
      if (p.death !== undefined && m.birth > p.death + (p.sex === 'm' ? 1 : 0) && m.origin === 'birth') bad.push(`${tag(m)} 生在 ${p.name} 去世之后`);
    }
    if (m.origin === 'birth' && m.parents.length === 2) {
      const [a, b] = real;
      if (a && b) {
        if (a.sex === b.sex) bad.push(`${tag(m)} 的父母同性`);
        else if (a.spouseId !== b.id && b.spouseId !== a.id) bad.push(`${tag(m)} 的父母 ${a.name}、${b.name} 并非夫妻`);
      }
    }
    // 亲生孩子必须有一位在家谱里的母亲；只有一位父母的只能是带来的孩子（父母是入门的人）
    if (m.origin === 'birth' && m.parents.length === 1 && real[0] && !real[0].inLaw) bad.push(`${tag(m)} 只有一位父母却不是带来的孩子`);
    if (m.origin === 'birth' && m.parents.length === 0 && !m.inLaw && m.id !== 'p1' && m.id !== 'p2') bad.push(`${tag(m)} 凭空出现的孩子`);
  }
  // 未婚当家人没有亲生孩子
  if (head) {
    for (const k of s.members) {
      if (k.origin === 'birth' && k.parents.includes(head.id) && k.parents.length < 2 && !head.inLaw) bad.push(`${tag(k)} 是当家人单独生的`);
    }
  }
  return bad;
}
