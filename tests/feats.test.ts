import { describe, expect, it } from 'vitest';
import { playYear, STRATEGIES } from '../src/engine/bot';
import { familyAchievementsOf, FEATS, roofGens, stampFeats } from '../src/engine/feats';
import { applyFx } from '../src/engine/game';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { head, makeMember } from '../src/engine/state';
import { newGame } from './helper';

describe('家里的头一回', () => {
  it('编号不重；做到过就记着，败了、逃难了也不抹掉，不会说两遍', () => {
    expect(new Set(FEATS.map((x) => x.id)).size).toBe(FEATS.length);
    const s = newGame(5, 'm', '周');
    stampFeats(s);
    s.assets.land = 60;
    expect(stampFeats(s).map((x) => x.id)).toContain('land50');
    expect(stampFeats(s)).toEqual([]);
    applyFx(s, { flee: 0 });
    expect(s.assets.land).toBe(0);
    expect(familyAchievementsOf(s).find((x) => x.id === 'land50')).toMatchObject({ done: true, year: 1840 });
    expect(deserializeSave(serializeSave(s))!.feats).toEqual(s.feats);
  });
  it('旧存档第一次只补记，不当新鲜事说', () => {
    const s = newGame(5, 'm', '周');
    for (let i = 0; i < 30; i++) playYear(s, STRATEGIES[1]);
    s.feats = undefined;
    s.assets.land = 60;
    expect(stampFeats(s)).toEqual([]);
    expect(s.feats!.land50).toBe(s.year);
  });
  it('同堂几辈只数住在家里的', () => {
    const s = newGame(5, 'm', '周');
    const h = head(s);
    const kid = makeMember(s, { sex: 'm', name: '周甲', birth: s.year - 1, parents: [h.id] });
    const n = roofGens(s);
    s.members.push(kid);
    expect(roofGens(s)).toBe(Math.max(n, roofGens(s)));
    s.members.push(makeMember(s, { sex: 'm', name: '周乙', birth: s.year, parents: [kid.id] }));
    const three = roofGens(s);
    expect(three).toBeGreaterThanOrEqual(3);
    kid.away = true;
    expect(roofGens(s)).toBeLessThan(three);
  });
});
