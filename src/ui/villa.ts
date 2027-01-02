import { affairHouse, affairKids, affairsOf, naturalsOf, tiesOf } from '../engine/affair';
import { actor, ageOf, byId } from '../engine/state';
import type { GameState, Sex } from '../engine/types';

export interface VillaPerson { id: string; name: string; sex: Sex; age: number; seed: number; kin: boolean }
export interface Villa { id: string; label: string; house: string; people: VillaPerson[]; servants: number; text: string }
const seed = (id: string): number => Number(id.slice(1)) || 1;
/** 画哪一种房子：租屋、小院、别院；1950 年起换成新样子 */
const look = (lv: number, year: number): string => (year >= 1950 ? ['异乡租屋', '筒子楼两间', '洋式小楼'] : ['祖宅三间', '带天井的老屋', '书香宅院'])[lv];
/** 一处一处的别院：外头的人和孩子各一处，另置宅院安置的家人各一处 */
export function villas(s: GameState): Villa[] {
  const own = affairsOf(s).filter((x) => x.of === actor(s).id).map((x) => ({
    id: x.id, label: x.name, house: look(x.house, s.year), servants: x.servants,
    text: `${x.name}住在${affairHouse(x.house, s.year)}，${x.known ? '家里已经知道了' : '家里还不知道'}。`,
    people: [
      { id: x.id, name: x.name, sex: x.sex, age: s.year - x.birth, seed: seed(x.id), kin: false },
      ...affairKids(s, x).map((n) => ({ id: n.id, name: n.name ?? (n.sex === 'm' ? '儿子' : '女儿'), sex: n.sex, age: s.year - n.birth, seed: seed(n.id), kin: false })),
    ],
  }));
  const kept = tiesOf(s).filter((t) => t.house).flatMap((t) => {
    const m = [t.a, t.b].map((id) => byId(s, id)).find((x) => !!x?.alive && x.away);
    return m ? [{ id: m.id, label: m.name, house: look(1, s.year), servants: 0, text: `${m.name}住在城外另置的宅院，${t.known ? '事情已经传开了' : '家里还不知道'}。`, people: [{ id: m.id, name: m.name, sex: m.sex, age: ageOf(s, m), seed: seed(m.id), kin: true }, ...naturalsOf(s).filter((n) => [n.mum, n.dad].every((p) => p === t.a || p === t.b)).map((n) => ({ id: n.id, name: n.sex === 'm' ? '儿子' : '女儿', sex: n.sex, age: s.year - n.birth, seed: seed(n.id), kin: false }))] }] : [];
  });
  return [...own, ...kept];
}
