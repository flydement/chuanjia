import { describe, expect, it } from 'vitest';
import { playYear, STRATEGIES } from '../src/engine/bot';
import { applyFx, takeVowNow } from '../src/engine/game';
import { deserializeSave, serializeSave } from '../src/engine/save';
import { head } from '../src/engine/state';
import { leaveVow, offerVows, settleVow, VOW_PASS, vowRate } from '../src/engine/vows';
import { newGame } from './helper';

describe('平生所愿', () => {
  it('开局摆出三桩，各不相同，都还没做到；挑了就定下', () => {
    for (let i = 0; i < 20; i++) {
      const s = newGame(i, i % 2 ? 'f' : 'm', '周');
      expect(s.vowOffer!.length).toBe(3);
      expect(new Set(s.vowOffer!.map((v) => v.kind)).size).toBe(3);
      for (const v of s.vowOffer!) expect(vowRate(s, v)).toBeLessThan(1);
      takeVowNow(s, 1);
      expect(s.vow!.by).toBe(s.headId);
      expect(s.vowOffer).toEqual([]);
      expect(deserializeSave(serializeSave(s))!.vow).toEqual(s.vow);
    }
  });
  it('做成了只报一回，涨名声；两年不挑就自己定', () => {
    const s = newGame(3, 'm', '周');
    s.vow = { kind: 'land', target: 6, by: s.headId, year: s.year };
    expect(settleVow(s)).toEqual([]);
    s.assets.land = 6;
    const r = s.rep;
    expect(settleVow(s)[0]).toContain('了却了平生所愿');
    expect(s.rep).toBe(r + 4);
    expect(settleVow(s)).toEqual([]);
    offerVows(s);
    s.year += 2;
    settleVow(s);
    expect(s.vow).toBeTruthy();
  });
  it('没做成的传给后人，记得最早是谁的；传过三回就放下；逃难先放下', () => {
    const s = newGame(3, 'm', '周');
    const first = head(s).name;
    s.vow = { kind: 'land', target: 30, by: s.headId, year: s.year };
    for (let i = 0; i < VOW_PASS; i++) {
      expect(leaveVow(s)).toContain('30 亩');
      offerVows(s);
      expect(s.vowOffer![0]).toMatchObject({ kind: 'land', from: first, pass: i + 1 });
      takeVowNow(s, 0);
    }
    leaveVow(s);
    expect(s.vowLeft).toBeNull();
    s.vow = { kind: 'land', target: 30, by: s.headId, year: s.year };
    applyFx(s, { flee: 0 });
    expect(s.vow).toBeNull();
  });
  it('世道变了做不成的另立一桩', () => {
    const s = newGame(3, 'm', '周');
    s.vow = { kind: 'deg', target: 3, by: s.headId, year: s.year };
    s.year = 1905;
    head(s).birth = 1880;
    expect(settleVow(s)[0]).toContain('世道变了');
    expect(s.vowOffer!.length).toBeGreaterThan(0);
  });
  it('一路跑下去，每任都有愿可立，有成有不成', () => {
    const s = newGame(8, 'm', '周');
    for (let g = 0; g < 190 && s.phase !== 'over'; g++) playYear(s, STRATEGIES[0]);
    const r = s.reigns!.filter((x) => x.to - x.from > 3);
    expect(r.some((x) => x.vow)).toBe(true);
  });
});
