import { describe, expect, it } from 'vitest';
import { checkInvariants } from '../scripts/invariants';
import { recallKin, recallWhy, succeed } from '../src/engine/game';
import { factor, head, makeMember } from '../src/engine/state';
import type { Member } from '../src/engine/types';
import { newGame } from './helper';

describe('分家和搬回来', () => {
  const setup = () => {
    const s = newGame(4, 'm', '周');
    const h = head(s);
    h.birth = s.year - 62;
    const add = (name: string, age: number, more: Partial<Member> = {}): Member => {
      const m = makeMember(s, { sex: 'm', name, birth: s.year - age, parents: [h.id], ...more });
      s.members.push(m);
      return m;
    };
    s.assets.cash = 200 * factor(s);
    return { s, h, add };
  };
  it('孙辈接班时分家：新当家人和他的爹留在家里，叔伯分出去', () => {
    const { s, h, add } = setup();
    const dad = add('周大成', 36), uncle = add('周二成', 33);
    const kid = add('周小石', 10, { parents: [dad.id] });
    const cousin = add('周小河', 8, { parents: [uncle.id] });
    h.alive = false; h.death = s.year;
    s.phase = 'succession';
    succeed(s, kid.id, 0.4);
    expect(s.headId).toBe(kid.id);
    expect([kid.away, dad.away, uncle.away, cousin.away]).toEqual([false, false, true, true]);
    // 这里造的人只写了一位父母，不看这一项
    expect(checkInvariants(s).filter((x) => !x.includes('只有一位父母'))).toEqual([]);
  });
  it('没成年的孩子不能撇下爹娘单独劝回来；爹娘不在了可以', () => {
    const { s, add } = setup();
    const son = add('周大成', 36, { away: true });
    const kid = add('周小石', 6, { parents: [son.id], away: true });
    expect(recallWhy(s, kid)).toContain('跟着爹娘');
    expect(recallWhy(s, son)).toBeNull();
    for (let i = 0; i < 12 && son.away; i++) recallKin(s, son.id);
    expect([son.away, kid.away]).toEqual([false, false]);
    son.away = kid.away = true; son.alive = false; son.death = s.year;
    expect(recallWhy(s, kid)).toBeNull();
  });
});
