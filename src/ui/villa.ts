import { affairKids, tiesOf } from '../engine/affair';
import { actor, ageOf, byId } from '../engine/state';
import type { GameState, Sex } from '../engine/types';

export interface VillaPerson { id: string; name: string; sex: Sex; age: number; seed: number; kin: boolean }
/** 别院里住着谁：外头的人和孩子，还有另置宅院安置的家人。空着就没有“别院”页签 */
export function villaPeople(s: GameState): VillaPerson[] {
  const seed = (id: string): number => Number(id.slice(1)) || 1;
  const x = s.affair?.of === actor(s).id ? s.affair : null;
  const own: VillaPerson[] = x ? [
    { id: x.id, name: x.name, sex: x.sex, age: s.year - x.birth, seed: seed(x.id), kin: false },
    ...affairKids(s).map((n) => ({ id: n.id, name: n.sex === 'm' ? '儿子' : '女儿', sex: n.sex, age: s.year - n.birth, seed: seed(n.id), kin: false })),
  ] : [];
  const kept = tiesOf(s).filter((t) => t.house).flatMap((t) => [t.a, t.b].map((id) => byId(s, id)).filter((m) => !!m?.alive && m.away).slice(0, 1))
    .map((m) => ({ id: m!.id, name: m!.name, sex: m!.sex, age: ageOf(s, m!), seed: seed(m!.id), kin: true }));
  return [...own, ...kept].slice(0, 8);
}
/** 画哪一种房子：租屋、小院、别院；1950 年起换成新样子 */
export const villaHouse = (s: GameState): string => {
  const lv = Math.max(s.affair?.house ?? 0, tiesOf(s).some((t) => t.house) ? 1 : 0);
  return (s.year >= 1950 ? ['异乡租屋', '筒子楼两间', '洋式小楼'] : ['祖宅三间', '带天井的老屋', '书香宅院'])[lv];
};
