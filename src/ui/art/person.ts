import { rect, RED, SKIN, WHITE, type Ctx, type Pal } from './pixel';

export type Stage = 'baby' | 'kid' | 'youth' | 'adult' | 'elder';
export const stageOfAge = (age: number): Stage => (age < 5 ? 'baby' : age < 15 ? 'kid' : age < 25 ? 'youth' : age < 60 ? 'adult' : 'elder');

export type Action = 'idle' | 'walk' | 'read' | 'cook' | 'phone' | 'abacus' | 'sweep' | 'mourn';

const eraOf = (y: number): 0 | 1 | 2 | 3 | 4 => (y < 1911 ? 0 : y < 1950 ? 1 : y < 1979 ? 2 : y < 2010 ? 3 : 4);

interface Dim { h: number; hw: number; hh: number; bw: number; leg: number }
const DIM: Record<Stage, Dim> = {
  baby: { h: 12, hw: 8, hh: 7, bw: 8, leg: 2 },
  kid: { h: 22, hw: 10, hh: 9, bw: 10, leg: 6 },
  youth: { h: 30, hw: 10, hh: 10, bw: 12, leg: 10 },
  adult: { h: 32, hw: 10, hh: 10, bw: 14, leg: 11 },
  elder: { h: 29, hw: 10, hh: 10, bw: 13, leg: 10 },
};

/** 24×32 人物，(x,y) 为左上角；脚底在 y+32 */
export function drawPerson(
  g: Ctx,
  x: number,
  y: number,
  o: { sex: 'm' | 'f'; age: number; year: number; seed: number; action?: Action; frame: number; pal: Pal },
): void {
  const [c0, c1, c2, c3, c4] = o.pal;
  const st = stageOfAge(o.age);
  const d = DIM[st];
  const era = eraOf(o.year);
  const fem = o.sex === 'f';
  const a: Action = o.action ?? 'idle';
  const fr = Math.floor(o.frame);
  const s = Math.abs(Math.floor(o.seed));
  const R = (dx: number, dy: number, w: number, h: number, c: string): void => rect(g, x + dx, y + dy, w, h, c);

  const bob = a === 'walk' && fr % 2 === 1 ? 1 : 0;
  const stoop = st === 'elder' ? 2 : 0;
  const bow = a === 'read' || a === 'mourn' || a === 'cook' ? 1 : 0;
  const top = 32 - d.h - bob;
  const bodyH = d.h - d.hh - d.leg;
  const bodyTop = top + d.hh;
  const legTop = 32 - d.leg;
  const bx = Math.floor((24 - d.bw) / 2);
  const hx = Math.floor((24 - d.hw) / 2) + stoop;
  const headTop = top + stoop + bow;
  const adultish = st === 'adult' || st === 'elder';
  const baby = st === 'baby';

  // 衣色：seed 决定小差异
  const clothChoices = era === 2 ? [c1, c1, c2, c1] : era === 4 ? [c3, RED, c2, c4, c1] : [c1, c2, RED, c1, c2, c0];
  let cloth = clothChoices[(s + (fem ? 1 : 0)) % clothChoices.length];
  if (era === 1 && st === 'youth') cloth = fem ? WHITE : c1; // 学生装
  if (baby) cloth = [RED, c3, c4][s % 3];
  const lower = era === 1 && st === 'youth' && fem ? c0 : [c0, c1, c0][s % 3];
  const hair = st === 'elder' ? WHITE : c0;
  const longGown = !baby && ((era === 0 && !fem) || (era === 1 && !fem && adultish && s % 2 === 0) || (era === 1 && fem && adultish));
  const skirt = !baby && fem && !longGown && (era === 0 || era === 1 || (era === 3 && s % 2 === 0) || (era === 4 && s % 3 === 0 && st !== 'elder'));

  // 背后物件：发髻（剃发令以前）/ 辫子 / 马尾 / 扫帚杆
  if (o.year < 1645 && !fem && !baby && st !== 'kid') { R(hx + (d.hw >> 1) - 2, headTop - 3, 4, 3, hair); R(hx + (d.hw >> 1) - 3, headTop - 1, 6, 1, RED); }
  if (era === 0 && o.year >= 1645 && !fem && !baby) R(hx + d.hw - 1, headTop + 2, 2, d.hh + bodyH, hair);
  if (fem && !baby && ((era >= 2 && s % 3 === 1) || (era === 4 && s % 3 === 2))) {
    const sw = a === 'walk' ? fr % 2 : 0;
    R(hx + d.hw, headTop + 2, 2 + sw, 8, hair);
  }

  // 腿
  const lw = Math.max(2, Math.floor(d.bw / 2) - 1);
  const liftL = a === 'walk' && fr % 4 === 1 ? 2 : 0;
  const liftR = a === 'walk' && fr % 4 === 3 ? 2 : 0;
  const flare = era === 3 && !skirt && !longGown && adultish ? 1 : 0;
  R(bx + 1, legTop, lw, d.leg - liftL, lower);
  R(bx + d.bw - 1 - lw, legTop, lw, d.leg - liftR, lower);
  if (!baby) {
    R(bx, 30 - liftL, lw + 1 + flare, 2, c0);
    R(bx + d.bw - 2 - lw, 30 - liftR, lw + 1 + flare, 2, c0);
  } else {
    R(bx, 30, d.bw, 2, c0);
  }

  // 躯干
  R(bx, bodyTop, d.bw, bodyH, cloth);
  if (longGown) R(bx, bodyTop + bodyH, d.bw, d.leg - 3, cloth);
  if (skirt) {
    const sc = era === 1 ? cloth : [c0, c1, RED, c2][s % 4];
    R(bx - 1, bodyTop + bodyH - 1, d.bw + 2, d.leg - 3, sc);
  }
  // 袖与手
  const short = era === 4 && s % 2 === 0 && st !== 'elder';
  const sleeveH = short ? 3 : bodyH - 2;
  R(bx - 2, bodyTop + 1, 2, sleeveH, cloth);
  R(bx + d.bw, bodyTop + 1, 2, sleeveH, cloth);
  const handY = bodyTop + 1 + sleeveH + (a === 'walk' ? (fr % 2 ? 1 : 0) : 0);
  R(bx - 2, handY, 2, 2, SKIN);
  R(bx + d.bw, handY, 2, 2, SKIN);

  // 服饰细节
  if (!baby) {
    if (era === 0) {
      if (fem) for (let i = 0; i < bodyH - 2; i++) R(bx + 3 + ((i * 3) >> 2), bodyTop + i, 1, 1, c4); // 大襟
      else R(bx + d.bw - 4, bodyTop, 1, bodyH + (longGown ? 4 : 0), c4);
      R(bx, bodyTop + bodyH - 2, d.bw, 1, c0);
    } else if (era === 1) {
      if (fem && !longGown) R(bx + 2, bodyTop, d.bw - 4, 1, WHITE);
      if (fem && longGown) { R(hx + 2, bodyTop, d.hw - 4, 2, c4); for (let i = 1; i < bodyH; i += 3) R(bx + 3 + (i >> 1), bodyTop + i, 1, 1, c4); }
      if (!fem && !longGown) { R(bx + 2, bodyTop + 3, 2, 2, c0); R(bx + d.bw - 4, bodyTop + 3, 2, 2, c0); R(hx + 2, bodyTop, d.hw - 4, 1, c0); R(bx + (d.bw >> 1), bodyTop + 1, 1, bodyH - 1, c4); }
      if (st === 'youth') R(hx + 2, bodyTop, d.hw - 4, 2, WHITE);
    } else if (era === 2) {
      if (fem) { R(bx + 2, bodyTop, 2, bodyH - 1, c4); R(bx + d.bw - 4, bodyTop, 2, bodyH - 1, c4); R(bx, bodyTop + bodyH - 3, d.bw, 1, c0); }
      else { R(bx + 2, bodyTop + 3, 3, 3, c0); R(bx + d.bw - 5, bodyTop + 3, 3, 3, c0); }
      if (st === 'youth') R(bx - 2, bodyTop + 2, 2, 3, RED); // 红袖章
    } else if (era === 3) {
      R(bx, bodyTop, d.bw, 1, c3);
      R(bx + (d.bw >> 1), bodyTop + 1, 1, bodyH - 1, c4);
      if (skirt) R(bx, bodyTop + bodyH - 1, d.bw, 1, c0);
    } else {
      if (s % 3 === 0) for (let i = 2; i < bodyH; i += 3) R(bx, bodyTop + i, d.bw, 1, c2); // 羽绒分段
      else if (s % 3 === 1) { R(bx - 1, bodyTop - 1, d.bw + 2, 3, cloth); R(bx + 3, bodyTop + 2, 1, 3, WHITE); R(bx + d.bw - 4, bodyTop + 2, 1, 3, WHITE); } // 卫衣帽
      else R(bx + 3, bodyTop + 3, d.bw - 6, 1, WHITE); // T 恤印花
    }
  }

  // 头
  R(hx, headTop, d.hw, d.hh, SKIN);
  const ey = headTop + Math.floor(d.hh / 2);
  const blink = fr % 12 === 0 || a === 'mourn';
  R(hx + 2, ey + (blink ? 1 : 0), 1, blink ? 1 : 2, c0);
  R(hx + d.hw - 3, ey + (blink ? 1 : 0), 1, blink ? 1 : 2, c0);
  if (baby) R(hx + 1, ey + 2, 1, 1, RED);
  // 头发
  if (baby) {
    R(hx + 3, headTop - 1, 2, 2, hair);
  } else if (era === 0 && !fem) {
    R(hx, headTop - 1, d.hw, 3, adultish ? c0 : hair);
    if (adultish) R(hx + 4, headTop - 3, 2, 2, RED);
  } else if (fem) {
    R(hx, headTop - 1, d.hw, 3, hair);
    const style = (era >= 3 ? s : s + 1) % 3;
    if (st === 'elder' || (era <= 1 && style !== 2)) R(hx + 3, headTop - 4, 5, 3, hair); // 发髻
    else if (style === 0) { R(hx - 1, headTop + 2, 2, 8, hair); R(hx + d.hw - 1, headTop + 2, 2, 8, hair); } // 披肩
    else if (era >= 2) { R(hx - 1, headTop + 2, 2, 5, hair); R(hx + d.hw - 1, headTop + 2, 2, 5, hair); R(hx - 2, headTop + 6, 2, 2, RED); }
    else R(hx, headTop + 2, 1, 4, hair);
  } else {
    R(hx, headTop - 1, d.hw, 3, hair);
    R(hx, headTop + 2, 1, 2, hair);
    R(hx + d.hw - 1, headTop + 2, 1, 2, hair);
    if (era === 2 && adultish) { R(hx - 1, headTop - 2, d.hw + 2, 3, c1); R(hx + 2, headTop - 3, 6, 1, c1); } // 帽
    if (s % 3 === 1 && era !== 2) R(hx + 1, headTop + 2, 4, 1, hair); // 偏分
    if (st === 'elder' && s % 2 === 0) R(hx + 3, ey + 4, 4, 1, WHITE); // 白胡
  }

  // 动作与道具
  const mx = 12;
  const cy = bodyTop + 3;
  switch (a) {
    case 'read': {
      R(mx - 5, cy, 10, 6, c3);
      R(mx, cy, 1, 6, c0);
      R(mx - 4, cy + 2 + (fr % 4 >= 2 ? 1 : 0), 3, 1, c1);
      R(mx + 2, cy + 2, 3, 1, c1);
      R(mx - 6, cy + 4, 2, 2, SKIN);
      R(mx + 4, cy + 4, 2, 2, SKIN);
      break;
    }
    case 'cook': {
      const wy = bodyTop + bodyH - 3;
      R(mx - 7, wy, 14, 3, c0);
      R(mx - 5, wy + 3, 10, 2, c0);
      R(mx - 4, wy + 6, 8, 2, fr % 2 ? RED : c2);
      R(mx + 5 + (fr % 2), wy - 5, 1, 7, c3);
      R(mx - 3 + (fr % 2) * 3, wy - 3 - (fr % 4), 2, 2, WHITE);
      break;
    }
    case 'phone': {
      if (o.year >= 2005) {
        R(mx - 2, cy, 5, 7, c0);
        R(mx - 1, cy + 1, 3, 5, fr % 4 < 2 ? c3 : WHITE);
        R(mx - 4, cy + 4, 2, 2, SKIN);
        R(mx + 3, cy + 4, 2, 2, SKIN);
      } else if (o.year >= 1995) {
        R(hx + d.hw - 1, ey - 1, 2, 6, c0);
        R(hx + d.hw - 1, ey - 3, 1, 2, c0);
        R(hx + d.hw, ey + 5, 2, 2, SKIN);
      } else {
        R(mx - 3, cy, 8, 5, WHITE);
        R(mx - 2, cy + 1 + (fr % 2), 5, 1, c2);
        R(mx - 4, cy + 3, 2, 2, SKIN);
        R(mx + 5, cy + 3, 2, 2, SKIN);
      }
      break;
    }
    case 'abacus': {
      R(mx - 7, cy + 1, 14, 8, c1);
      R(mx - 6, cy + 2, 12, 6, c3);
      R(mx - 6, cy + 4, 12, 1, c0);
      for (let i = 0; i < 5; i++) { R(mx - 6 + i * 3, cy + 2, 2, 2, c0); R(mx - 6 + i * 3, cy + 5, 2, 2, c0); }
      R(mx - 6 + (fr % 4) * 3, cy + 3, 2, 2, c2);
      R(mx - 5 + (fr % 4) * 3, cy - 1, 2, 2, SKIN);
      break;
    }
    case 'sweep': {
      const sw = [0, 2, 4, 2][fr & 3];
      for (let i = 0; i < 16; i++) R(mx + 3 + (i >> 2) + (sw >> 1), cy + i, 1, 1, c1);
      R(mx + 1 + sw, 29, 8, 3, c2);
      R(mx + 7, cy + 2, 2, 2, SKIN);
      if (fr % 4 === 2) R(mx + 9 + sw, 27, 2, 1, c4);
      break;
    }
    case 'mourn': {
      R(hx, headTop, d.hw, 2, WHITE);
      R(bx - 2, bodyTop + 1, 2, 4, WHITE);
      R(hx - 1 + (fr % 2), ey + 2, 2, 3, SKIN);
      R(hx + 2, ey + 3 + (fr % 4), 1, 1, WHITE);
      break;
    }
    default:
      break;
  }
  if (st === 'elder' && (a === 'idle' || a === 'walk' || a === 'mourn' || a === 'phone')) {
    const cx = bx + d.bw + 1 + (a === 'walk' ? fr % 2 : 0);
    R(cx, bodyTop + 4, 1, 32 - (bodyTop + 4), c1);
    R(cx - 1, bodyTop + 3, 3, 1, c1);
  }
}
