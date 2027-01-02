import { expect, it } from 'vitest';
import { seniority } from '../src/ui/KinGrid';
import type { Member } from '../src/engine/types';

it('排行按出生先后，男女分开数，夭折的也占位次', () => {
  const k = (id: string, sex: 'm' | 'f', birth: number, alive = true): Member => ({ id, sex, birth, alive } as Member);
  const r = seniority([k('c', 'm', 30), k('a', 'm', 10), k('b', 'm', 20, false), k('x', 'f', 15)]);
  expect(['a', 'b', 'c', 'x'].map((i) => r.get(i))).toEqual(['长子', '次子', '三子', '长女']);
  const many = [...seniority(Array.from({ length: 13 }, (_, i) => k(`m${i}`, 'm', i))).values()];
  expect(many.slice(9)).toEqual(['十子', '十一子', '十二子', '十三子']);
});
