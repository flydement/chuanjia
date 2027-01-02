import { clouds, ground, hills, lantern, rect, tileRoof, tree, RED, WHITE, W, H, type Ctx, type Pal } from './pixel';
import { drawPerson, stageOfAge, type Action } from './person';

export const HOUSE_NAMES: readonly string[] = [
  '祖宅三间', '临街铺面楼', '带天井的老屋', '二进院落', '砖瓦平房', '洋式小楼', '石库门里弄',
  '单位宿舍', '筒子楼两间', '自建二层楼', '单元楼房', '电梯房', '新城公寓', '旧改回迁房', '书香宅院', '三进官宅',
];

type Kind = 'hall' | 'bed' | 'kitchen' | 'shop' | 'court' | 'stair' | 'lift' | 'study' | 'garden' | 'gap';
interface RoomDef { w: number; k: Kind }
type RoofKind = 'tile' | 'perRoom' | 'slope' | 'flat';
interface Lay { x: number; fh: number; floors: RoomDef[][]; roof: RoofKind; sky: 'town' | 'city' | 'field' }
const r = (w: number, k: Kind): RoomDef => ({ w, k });

const LAYOUTS: Record<string, Lay> = {
  '祖宅三间': { x: 42, fh: 100, floors: [[r(170, 'hall'), r(110, 'bed'), r(110, 'bed')]], roof: 'tile', sky: 'field' },
  '临街铺面楼': { x: 40, fh: 84, floors: [[r(190, 'shop'), r(140, 'hall')], [r(190, 'bed'), r(140, 'bed')]], roof: 'tile', sky: 'town' },
  '带天井的老屋': { x: 20, fh: 100, floors: [[r(110, 'bed'), r(100, 'court'), r(130, 'hall'), r(90, 'kitchen')]], roof: 'perRoom', sky: 'town' },
  '二进院落': { x: 14, fh: 100, floors: [[r(120, 'hall'), r(110, 'court'), r(120, 'bed'), r(90, 'bed')]], roof: 'perRoom', sky: 'town' },
  '砖瓦平房': { x: 50, fh: 100, floors: [[r(140, 'hall'), r(120, 'bed'), r(100, 'kitchen')]], roof: 'tile', sky: 'field' },
  '洋式小楼': { x: 60, fh: 86, floors: [[r(180, 'hall'), r(120, 'kitchen')], [r(180, 'bed'), r(120, 'bed')]], roof: 'slope', sky: 'town' },
  '石库门里弄': { x: 70, fh: 84, floors: [[r(190, 'hall'), r(90, 'kitchen')], [r(190, 'bed'), r(90, 'bed')]], roof: 'tile', sky: 'city' },
  '单位宿舍': { x: 50, fh: 68, floors: [[r(130, 'hall'), r(130, 'bed'), r(90, 'kitchen')], [r(130, 'bed'), r(130, 'bed'), r(90, 'bed')], [r(130, 'bed'), r(130, 'bed'), r(90, 'bed')]], roof: 'flat', sky: 'city' },
  '筒子楼两间': { x: 60, fh: 84, floors: [[r(150, 'bed'), r(150, 'kitchen')], [r(150, 'bed'), r(150, 'bed')]], roof: 'flat', sky: 'city' },
  '自建二层楼': { x: 50, fh: 88, floors: [[r(150, 'hall'), r(90, 'kitchen'), r(100, 'bed')], [r(130, 'bed'), r(110, 'bed')]], roof: 'flat', sky: 'field' },
  '单元楼房': { x: 70, fh: 62, floors: [[r(140, 'hall'), r(110, 'bed'), r(44, 'stair')], [r(140, 'hall'), r(110, 'bed'), r(44, 'stair')], [r(140, 'bed'), r(110, 'bed'), r(44, 'stair')]], roof: 'flat', sky: 'city' },
  '电梯房': { x: 80, fh: 54, floors: [[r(140, 'hall'), r(100, 'bed'), r(36, 'lift')], [r(140, 'hall'), r(100, 'bed'), r(36, 'lift')], [r(140, 'bed'), r(100, 'bed'), r(36, 'lift')], [r(140, 'bed'), r(100, 'bed'), r(36, 'lift')]], roof: 'flat', sky: 'city' },
  '新城公寓': { x: 60, fh: 54, floors: [[r(200, 'hall'), r(100, 'bed'), r(36, 'lift')], [r(200, 'hall'), r(100, 'bed'), r(36, 'lift')], [r(200, 'bed'), r(100, 'bed'), r(36, 'lift')], [r(200, 'bed'), r(100, 'bed'), r(36, 'lift')]], roof: 'flat', sky: 'city' },
  '旧改回迁房': { x: 110, fh: 62, floors: [[r(140, 'hall'), r(110, 'bed'), r(44, 'stair')], [r(140, 'bed'), r(110, 'bed'), r(44, 'stair')], [r(140, 'bed'), r(110, 'bed'), r(44, 'stair')]], roof: 'flat', sky: 'city' },
  '书香宅院': { x: 16, fh: 84, floors: [[r(104, 'hall'), r(76, 'court'), r(100, 'study'), r(72, 'bed'), r(80, 'kitchen')], [r(104, 'study'), r(76, 'gap'), r(100, 'bed')]], roof: 'perRoom', sky: 'town' },
  '三进官宅': { x: 18, fh: 80, floors: [[r(100, 'hall'), r(66, 'court'), r(100, 'hall'), r(82, 'garden'), r(84, 'study')], [r(100, 'bed'), r(66, 'gap'), r(100, 'study'), r(82, 'gap'), r(84, 'bed')]], roof: 'perRoom', sky: 'town' },
  '异乡租屋': { x: 150, fh: 84, floors: [[r(120, 'bed'), r(40, 'stair')], [r(120, 'bed'), r(40, 'stair')]], roof: 'flat', sky: 'city' },
};

const GY = 252;
/** 一朵云，只画落在 [rx, rx+rw) 里的部分 */
function cloudIn(g: Ctx, rx: number, rw: number, dx: number, y: number): void {
  for (const [ox, oy, w, h] of [[0, 0, 44, 8], [8, -6, 26, 6], [28, 8, 20, 4]]) {
    const l = Math.max(0, dx + ox);
    const r = Math.min(rw, dx + ox + w);
    if (r > l) rect(g, rx + l, y + oy, r - l, h, WHITE);
  }
}
/** 匾额：两根挂绳吊在梁下，匾心留两笔字 */
function plaque(g: Ctx, x: number, top: number, w: number, rope: string, edge: string, face: string): void {
  rect(g, x + 5, top, 2, 6, rope); rect(g, x + w - 7, top, 2, 6, rope);
  rect(g, x, top + 5, w, 12, edge); rect(g, x + 2, top + 7, w - 4, 8, face);
  rect(g, x + 10, top + 8, 7, 1, rope); rect(g, x + 13, top + 8, 1, 6, rope); rect(g, x + 10, top + 12, 7, 1, rope);
  rect(g, x + w - 17, top + 8, 7, 1, rope); rect(g, x + w - 17, top + 10, 7, 1, rope); rect(g, x + w - 14, top + 8, 1, 6, rope);
}
interface S { g: Ctx; p: Pal; year: number; f: number; festive: boolean }

function lighting(s: S, rx: number, fy: number, rw: number, yF: number, x: number): void {
  const { g, p, year: y, f } = s;
  const cx = rx + x;
  if (y < 1900) {
    rect(g, cx - 5, yF - 10, 10, 2, p[1]);
    rect(g, cx - 4, yF - 8, 2, 8, p[0]);
    rect(g, cx + 2, yF - 8, 2, 8, p[0]);
    rect(g, cx - 3, yF - 14, 6, 4, p[0]);
    rect(g, cx - 1, yF - 19 + (f & 1), 2, 5, f & 2 ? WHITE : p[3]);
  } else if (y < 1930) {
    rect(g, cx - 5, yF - 10, 10, 2, p[1]);
    rect(g, cx - 4, yF - 8, 2, 8, p[0]);
    rect(g, cx + 2, yF - 8, 2, 8, p[0]);
    rect(g, cx - 3, yF - 20, 6, 10, p[4]);
    rect(g, cx - 1, yF - 17 + (f & 1), 2, 5, p[2]);
  } else {
    rect(g, cx, fy, 1, 14, p[0]);
    rect(g, cx - 2, fy + 14, 5, 5, WHITE);
    if (f & 2) rect(g, cx - 4, fy + 19, 9, 1, p[3]);
    else rect(g, cx - 3, fy + 19, 7, 1, p[3]);
  }
  void rw;
}

function fan(s: S, cx: number, fy: number): void {
  const { g, p, f } = s;
  rect(g, cx, fy, 1, 4, p[0]);
  rect(g, cx - 1, fy + 4, 3, 2, p[1]);
  const m = f % 3;
  if (m === 0) rect(g, cx - 12, fy + 6, 25, 1, p[0]);
  else if (m === 1) { rect(g, cx - 10, fy + 7, 7, 1, p[0]); rect(g, cx + 4, fy + 5, 7, 1, p[0]); rect(g, cx - 3, fy + 6, 7, 1, p[1]); }
  else { rect(g, cx - 8, fy + 5, 7, 1, p[0]); rect(g, cx + 2, fy + 7, 7, 1, p[0]); rect(g, cx - 4, fy + 6, 8, 1, p[1]); }
}

function tv(s: S, x: number, y: number): void {
  const { g, p, year, f } = s;
  if (year >= 2010) {
    rect(g, x, y + 2, 18, 11, p[0]);
    rect(g, x + 1, y + 3, 16, 9, [p[3], p[2], p[4], RED][(f >> 1) % 4]);
    rect(g, x + 7, y + 13, 4, 2, p[0]);
    return;
  }
  rect(g, x, y, 16, 13, p[0]);
  const col = year < 1985 ? (f & 1 ? p[3] : p[2]) : [p[3], RED, p[2], p[4]][(f >> 1) % 4];
  rect(g, x + 2, y + 2, 10, 9, col);
  rect(g, x + 13, y + 3, 2, 2, p[2]);
  if (year < 1995) { rect(g, x + 4, y - 5, 1, 5, p[0]); rect(g, x + 10, y - 5, 1, 5, p[0]); rect(g, x + 4 + (f & 1), y - 5, 1, 1, p[2]); }
}

function calendar(s: S, x: number, y: number): void {
  const { g, p, f } = s;
  rect(g, x, y, 10, 14, WHITE);
  rect(g, x, y, 10, 3, RED);
  const pg = (f >> 4) % 3;
  rect(g, x + 2, y + 5 + pg * 3, 6, 1, p[0]);
  rect(g, x + 2, y + 7, 3, 1, p[0]);
  if (f % 16 < 2) rect(g, x + 5, y + 10, 5, 4, p[4]);
}

function furnish(s: S, k: Kind, rx: number, fy: number, rw: number, fh: number, flIdx: number, rIdx: number): void {
  const { g, p, year, f } = s;
  const yF = fy + fh - 3;
  const [c0, c1, c2, c3, c4] = p;
  if (k !== 'court' && k !== 'garden' && k !== 'study' && k !== 'stair' && k !== 'lift') {
    const wx = k === 'hall' ? rx + 22 : rx + (rw >> 1) - 8;
    const wide = year >= 1980;
    const ww = wide ? 22 : 16;
    if (rw >= 80) {
      rect(g, wx, fy + 8, ww + 2, 18, c0);
      rect(g, wx + 1, fy + 9, ww, 16, c3);
      rect(g, wx + (ww >> 1), fy + 9, 2, 16, c0);
      rect(g, wx + 1, fy + 16, ww, 1, c0);
      if (wide) { rect(g, wx + 1, fy + 9, 4, 14, flIdx % 2 ? c2 : RED); rect(g, wx + ww - 3, fy + 9, 4, 14, flIdx % 2 ? c2 : RED); }
      if (f % 8 < 4) rect(g, wx + 3, fy + 10, 3, 1, c4);
    }
  }
  switch (k) {
    case 'hall': {
      if (s.festive) { lantern(g, p, rx + 8, fy, f); lantern(g, p, rx + rw - 8, fy, f); }
      const tx = rx + (rw >> 1) - 12;
      rect(g, tx, yF - 11, 26, 3, c1);
      rect(g, tx + 2, yF - 8, 2, 8, c0);
      rect(g, tx + 21, yF - 8, 2, 8, c0);
      rect(g, tx - 10, yF - 6, 8, 2, c1); rect(g, tx - 9, yF - 4, 2, 4, c0);
      rect(g, tx + 28, yF - 6, 8, 2, c1); rect(g, tx + 29, yF - 4, 2, 4, c0);
      if (year >= 2012) { rect(g, tx + 16, yF - 13, 6, 2, c0); rect(g, tx + 17, yF - 12, 4, 1, f & 2 ? c3 : WHITE); }
      else rect(g, tx + 6, yF - 14, 4, 3, c3); // 茶碗
      if (year >= 1880 && rw >= 100) {
        rect(g, tx + 8, fy + 6, 8, 12, c1);
        rect(g, tx + 9, fy + 7, 6, 5, c4);
        rect(g, tx + 12, fy + 8, 1, 3, c0);
        rect(g, tx + 11 + [-1, 0, 1, 0][f & 3], fy + 13, 2, 3, c2);
      }
      if (year < 1980 && rw >= 120) { rect(g, tx + 40, fy + 24, 12, 14, c0); rect(g, tx + 44, fy + 26, 4, 10, RED); }
      if (rw >= 120 && year >= 1950) calendar(s, rx + rw - 32, fy + 8);
      if (rw >= 130 && year >= 1950) {
        const cx = rx + rw - 40;
        rect(g, cx, yF - 14, 30, 14, c1);
        rect(g, cx + 1, yF - 13, 13, 12, c0); rect(g, cx + 16, yF - 13, 13, 12, c0);
        if (year >= 1975) tv(s, cx + 6, yF - 29);
        else if (year >= 1950) {
          rect(g, cx + 6, yF - 22, 12, 8, c1);
          rect(g, cx + 7, yF - 21, 6, 5, c3);
          rect(g, cx + 14, yF - 20, 2, 2, c4);
          rect(g, cx + 19, yF - 20 + (f & 1), 1, 2, c2);
        }
      }
      lighting(s, rx, fy, rw, yF, (rw >> 1) - 40);
      if (year >= 1970) fan(s, rx + (rw >> 1) + 20, fy);
      break;
    }
    case 'bed': {
      const bx = rx + 6;
      rect(g, bx, yF - 8, 32, 3, c1);
      rect(g, bx, yF - 5, 2, 5, c0);
      rect(g, bx + 30, yF - 5, 2, 5, c0);
      rect(g, bx, yF - 18, 2, 12, c0);
      rect(g, bx + 2, yF - 12, 28, 4, (flIdx + rIdx) % 2 ? RED : c2);
      rect(g, bx + 3, yF - 14, 9, 3, WHITE);
      if (rw >= 80) {
        const wx = rx + rw - 20;
        rect(g, wx, yF - 28, 16, 28, c0);
        rect(g, wx + 1, yF - 27, 7, 26, c1);
        rect(g, wx + 8, yF - 27, 7, 26, c1);
        rect(g, wx + 6, yF - 14, 1, 3, c4); rect(g, wx + 9, yF - 14, 1, 3, c4);
      }
      if (rw >= 100) {
        const mx = rx + 46;
        if (year >= 1930 && year <= 1990) {
          rect(g, mx, yF - 9, 16, 2, c0);
          rect(g, mx + 1, yF - 7, 2, 7, c0); rect(g, mx + 13, yF - 7, 2, 7, c0);
          rect(g, mx + 3, yF - 14, 9, 5, c0);
          rect(g, mx + 12, yF - 14 + (f & 1), 3, 3, c2);
          rect(g, mx + 4, yF - 2, 8, 1, c1);
        } else if (year >= 1998) {
          rect(g, mx, yF - 10, 24, 2, c1);
          rect(g, mx + 1, yF - 8, 2, 8, c0); rect(g, mx + 21, yF - 8, 2, 8, c0);
          if (year < 2008) { rect(g, mx + 4, yF - 21, 13, 11, c0); rect(g, mx + 5, yF - 20, 9, 8, f & 2 ? c3 : c2); rect(g, mx + 6, yF - 12, 8, 2, c1); }
          else { rect(g, mx + 4, yF - 21, 14, 9, c0); rect(g, mx + 5, yF - 20, 12, 7, f & 2 ? c3 : c4); rect(g, mx + 9, yF - 12, 4, 2, c0); }
          rect(g, mx + 5, yF - 11, 10, 1, c4);
        }
      }
      lighting(s, rx, fy, rw, yF, (rw >> 1) + 8);
      break;
    }
    case 'kitchen': {
      const x0 = rx + 8;
      if (year < 1985) {
        rect(g, x0, yF - 12, 24, 12, c0);
        rect(g, x0 + 3, yF - 8, 7, 5, f & 1 ? RED : c2);
        rect(g, x0 + 12, yF - 16, 10, 4, c1);
        rect(g, x0 + 18, yF - 36, 4, 20, c0);
        rect(g, x0 + 19 + (f & 1), yF - 40 - (f % 4) * 2, 3, 2, WHITE);
      } else {
        rect(g, x0, yF - 12, 24, 12, c3);
        rect(g, x0 + 1, yF - 14, 22, 2, c0);
        rect(g, x0 + 5, yF - 16, 4, 2, f & 1 ? RED : c2);
        rect(g, x0 + 15, yF - 16, 4, 2, f & 2 ? RED : c2);
      }
      rect(g, rx + 44, fy, 1, 6, c0);
      rect(g, rx + 42, fy + 6, 5, 6, RED);
      if (year >= 1985 && rw >= 70) {
        const fx = rx + rw - 20;
        rect(g, fx, yF - 32, 16, 32, c0);
        rect(g, fx + 1, yF - 31, 14, 13, c3);
        rect(g, fx + 1, yF - 17, 14, 14, c3);
        rect(g, fx + 12, yF - 27, 1, 5, c0);
      } else if (rw >= 70) {
        rect(g, rx + rw - 24, yF - 18, 18, 18, c1);
        rect(g, rx + rw - 22, yF - 16, 14, 4, c3);
      }
      break;
    }
    case 'shop': {
      rect(g, rx + 8, fy + 10, 90, 2, c0);
      rect(g, rx + 8, fy + 30, 90, 2, c0);
      rect(g, rx + 8, fy + 50, 90, 2, c0);
      for (let i = 0; i < 9; i++) {
        rect(g, rx + 10 + i * 10, fy + 2, 7, 8, [c2, c3, RED, c1][i % 4]);
        rect(g, rx + 10 + i * 10, fy + 22, 7, 8, [c3, c2, c1, RED][i % 4]);
        rect(g, rx + 10 + i * 10, fy + 42, 7, 8, [c1, RED, c3, c2][i % 4]);
      }
      rect(g, rx + 108, yF - 16, 70, 16, c1);
      rect(g, rx + 106, yF - 18, 74, 3, c0);
      rect(g, rx + 120, yF - 24, 14, 6, c1);
      for (let i = 0; i < 4; i++) rect(g, rx + 122 + i * 3, yF - 23, 2, 2, c4);
      rect(g, rx + 150, yF - 26, 1, 8, c0);
      rect(g, rx + 142, yF - 26, 16, 1, c0);
      rect(g, rx + 142, yF - 25 + (f & 1), 3, 3, c3); rect(g, rx + 156, yF - 25 - (f & 1), 3, 3, c3);
      if (s.festive) lantern(g, p, rx + rw - 10, fy, f);
      rect(g, rx + rw - 40, fy + 4, 24, 3, RED);
      break;
    }
    case 'court': {
      rect(g, rx, fy, rw, fh - 3, c3);
      rect(g, rx, fy, rw, 14, c4);
      // 云只在院子的天上飘，不画到两边墙上
      cloudIn(g, rx, rw, ((f * 2) % (rw + 60)) - 50, fy + 8);
      rect(g, rx, yF - 4, rw, 4, c2);
      // 水缸 / 井
      rect(g, rx + 10, yF - 12, 16, 12, c1);
      rect(g, rx + 8, yF - 14, 20, 3, c0);
      // 树
      tree(g, p, rx + rw - 24, yF, 1, f);
      // 晾衣
      rect(g, rx + 30, yF - 40, 1, 36, c0);
      rect(g, rx + 30, yF - 40, 40, 1, c0);
      const sw = [0, 1, 0, -1][f & 3];
      rect(g, rx + 38 + sw, yF - 38, 8, 12, WHITE);
      rect(g, rx + 52 - sw, yF - 38, 8, 10, c2);
      rect(g, rx + (f * 3) % rw, fy + 20 + ((f >> 2) & 1) * 2, 3, 1, c0);
      break;
    }
    case 'study': {
      // 顶天立地的书架
      rect(g, rx + 5, fy + 8, 34, yF - fy - 8, c0);
      for (let q = 0; q < 4; q++) {
        const sy = fy + 10 + q * 16;
        if (sy + 13 > yF) break;
        rect(g, rx + 7, sy, 30, 13, c3);
        for (let i = 0; i < 9; i++) if ((i * 5 + q * 3) % 7) rect(g, rx + 8 + i * 3, sy + 3 + ((i + q) % 3), 2, 10 - ((i + q) % 3), [c1, RED, c2, c0][(i + q) % 4]);
      }
      // 字画与书案
      const dx = rx + rw - 46;
      rect(g, dx + 8, fy + 8, 14, 26, WHITE); rect(g, dx + 7, fy + 7, 16, 2, c0); rect(g, dx + 7, fy + 34, 16, 2, c0);
      rect(g, dx + 11, fy + 13, 2, 14, c1); rect(g, dx + 15, fy + 12, 3, 10, c2);
      rect(g, dx, yF - 14, 40, 3, c0); rect(g, dx + 2, yF - 11, 3, 11, c0); rect(g, dx + 35, yF - 11, 3, 11, c0);
      rect(g, dx + 6, yF - 16, 13, 2, WHITE); rect(g, dx + 25, yF - 19, 5, 5, c2); rect(g, dx + 26, yF - 24 + (f & 1), 1, 5, c0); rect(g, dx + 28, yF - 23, 1, 4, c0);
      if (s.festive) lantern(g, p, rx + rw - 8, fy, f);
      break;
    }
    case 'garden': {
      rect(g, rx, fy, rw, fh - 3, c3);
      rect(g, rx, yF - 4, rw, 4, c2);
      tree(g, p, rx + rw - 16, yF - 4, 1, f);
      // 假山
      rect(g, rx + 6, yF - 18, 14, 14, c1); rect(g, rx + 10, yF - 27, 8, 10, c1); rect(g, rx + 12, yF - 15, 4, 5, c3); rect(g, rx + 18, yF - 11, 8, 7, c0);
      // 池塘与游鱼
      rect(g, rx + 28, yF - 4, 34, 5, c4); rect(g, rx + 26, yF - 5, 2, 5, c0); rect(g, rx + 62, yF - 5, 2, 5, c0);
      rect(g, rx + 31 + ((f >> 1) * 3) % 26, yF - 2, 4, 2, RED);
      break;
    }
    case 'stair': {
      rect(g, rx, fy, rw, fh - 3, c2);
      const n = 8;
      const sw = Math.floor((rw - 8) / n);
      for (let i = 0; i < n; i++) {
        rect(g, rx + 4 + i * sw, yF - (i + 1) * 5, sw, (i + 1) * 5, c1);
        rect(g, rx + 4 + i * sw, yF - (i + 1) * 5, sw, 1, c0);
        rect(g, rx + 4 + i * sw, yF - (i + 1) * 5 - 8, 1, 8, c0);
      }
      rect(g, rx + 4, yF - 48, rw - 8, 1, c0);
      rect(g, rx + 3, fy + 4, 8, 6, (f >> 2) & 1 ? WHITE : c4); // 声控灯
      break;
    }
    case 'lift': {
      rect(g, rx, fy, rw, fh - 3, c2);
      rect(g, rx + 3, yF - 34, rw - 6, 34, c1);
      rect(g, rx + (rw >> 1) - 1, yF - 34, 2, 34, c0);
      rect(g, rx + (rw >> 1) - 3, fy + 3, 6, 3, (f >> 1) & 1 ? RED : c0);
      rect(g, rx + rw - 5, yF - 20, 2, 4, c4);
      break;
    }
  }
  void c0; void c1; void c2; void c3; void c4;
}

function roofOf(s: S, lay: Lay, topY: number, fw: number, rooms: { x: number; y: number; w: number; k: Kind }[]): void {
  const { g, p } = s;
  const x = lay.x;
  if (lay.roof === 'tile') {
    tileRoof(g, p, x - 4, topY - 3, fw + 8, 6);
    rect(g, x + (fw >> 1) - 6, topY - 24, 12, 3, p[0]);
  } else if (lay.roof === 'perRoom') {
    for (const rm of rooms) if (rm.k !== 'court' && rm.k !== 'garden') tileRoof(g, p, rm.x - 3, rm.y - 3, rm.w + 6, 5);
  } else if (lay.roof === 'slope') {
    for (let i = 0; i < 6; i++) rect(g, x - 8 + i * 10, topY - 4 * (i + 1) - 3, fw + 16 - i * 20, 4, i % 2 ? p[0] : RED);
    rect(g, x + fw - 40, topY - 46, 8, 22, p[0]);
    rect(g, x + fw - 42, topY - 48, 12, 3, p[1]);
    rect(g, x + fw - 38 + (s.f & 1), topY - 54 - (s.f % 4) * 2, 4, 3, WHITE);
  } else {
    rect(g, x - 6, topY - 8, fw + 12, 8, p[0]);
    rect(g, x - 4, topY - 6, fw + 8, 3, p[2]);
  }
}

function backdrop(s: S, lay: Lay): void {
  const { g, p, year, f } = s;
  rect(g, 0, 0, W, H, p[3]);
  rect(g, 0, 0, W, 40, p[4]);
  clouds(g, p, f, 14, 3, WHITE);
  if (lay.sky === 'field') {
    hills(g, 200, p[2], 48);
    tree(g, p, 440, GY, 2, f);
  } else if (lay.sky === 'town') {
    hills(g, 190, p[2], 44, 2);
    for (let i = 0; i < 8; i++) { rect(g, 6 + i * 60, 170 + (i % 3) * 8, 40, 40, p[2]); rect(g, 2 + i * 60, 166 + (i % 3) * 8, 48, 6, p[1]); }
  } else {
    const modern = year >= 1990;
    for (let i = 0; i < 12; i++) {
      const h = 60 + ((i * 37) % 7) * 14 + (modern ? 40 : 0);
      rect(g, i * 42, GY - h, 36, h, i % 2 ? p[2] : p[1]);
      for (let w = 0; w < 4; w++) for (let q = 0; q < h / 18 - 1; q++) rect(g, i * 42 + 5 + (w % 2) * 14, GY - h + 8 + q * 16, 8, 8, (i + w + q + (f >> 3)) % 4 === 0 ? p[4] : p[3]);
    }
  }
  ground(g, p, GY);
}

function outside(s: S, name: string, lay: Lay, fw: number, topY: number, totalH: number): void {
  const { g, p, f, year } = s;
  const x = lay.x;
  const wallR = x + fw + 6;
  switch (name) {
    case '祖宅三间': // 春联 + 石阶
      rect(g, x + 10, GY - 6, 150, 6, p[2]); rect(g, x + 6, GY - 3, 160, 3, p[1]);
      rect(g, x + 170, 190, 4, 40, RED); rect(g, x + 178, 190, 4, 40, RED);
      break;
    case '临街铺面楼': // 招牌 + 幌子
      rect(g, x - 3, topY + 84 - 22, 8, 22, RED);
      rect(g, x + 4, topY + 84 + 6 + (f & 1), 14, 30, RED);
      rect(g, x + 8, topY + 84 + 10 + (f & 1), 6, 4, WHITE);
      break;
    case '二进院落': // 门楼
      rect(g, 2, 160, 12, 92, p[0]); rect(g, 4, 190, 8, 62, RED); rect(g, 0, 156, 16, 6, p[1]);
      break;
    case '书香宅院': // 门楼 + 匾
      rect(g, 0, 172, 13, 80, p[0]); rect(g, 3, 196, 7, 56, RED); rect(g, 0, 168, 14, 5, p[1]);
      plaque(g, x + 47, GY - 84, 40, p[0], p[0], p[4]);
      break;
    case '三进官宅': // 大门、匾额与石狮
      rect(g, 0, 158, 14, 94, p[0]); rect(g, 3, 186, 8, 66, RED); rect(g, 0, 152, 15, 7, p[1]);
      plaque(g, x + 46, GY - 80, 40, p[0], RED, p[4]);
      for (const lx of [2, wallR + 1]) { rect(g, lx, 260, 11, 6, p[0]); rect(g, lx + 1, 250, 9, 10, p[2]); rect(g, lx + 2, 246, 7, 6, p[1]); rect(g, lx + 3, 248, 1, 1, WHITE); rect(g, lx + 6, 248, 1, 1, WHITE); }
      break;
    case '砖瓦平房':
      for (let i = 0; i < 6; i++) rect(g, x + 4 + i * 40, 240 - (i % 2) * 8, 18, 3, RED);
      break;
    case '洋式小楼': // 阳台栏杆 + 围栏
      for (let i = 0; i < 16; i++) rect(g, x + 8 + i * 9, topY + 56, 2, 14, p[0]);
      rect(g, x + 8, topY + 56, 144, 2, p[0]);
      for (let i = 0; i < 20; i++) rect(g, x - 10 + i * 20, 240, 3, 12, p[0]);
      rect(g, x - 10, 244, 400, 2, p[0]);
      break;
    case '石库门里弄': // 石门框 + 邻墙
      rect(g, x + fw + 10, 130, 60, 122, p[2]); rect(g, x + fw + 10, 130, 60, 6, p[0]);
      rect(g, 0, 140, x - 8, 112, p[2]); rect(g, 0, 140, x - 8, 6, p[0]);
      rect(g, x + fw + 28, 190, 24, 62, p[0]); rect(g, x + fw + 24, 186, 32, 4, p[1]);
      rect(g, x + fw + 36 + (f & 1), 206, 3, 3, p[3]);
      break;
    case '单位宿舍': // 标语
      rect(g, x, topY - 22, fw, 12, RED);
      for (let i = 0; i < 12; i++) rect(g, x + 6 + i * 18, topY - 19, 10, 6, WHITE);
      break;
    case '筒子楼两间': // 走廊 + 晾衣
      rect(g, wallR, GY - 168, 6, 168, p[1]);
      for (let i = 0; i < 2; i++) { rect(g, wallR, GY - 84 * (i + 1) + 40, 40, 3, p[0]); rect(g, wallR + 6 + ((f >> 1) & 1), GY - 84 * (i + 1) + 6, 10, 20, i ? p[4] : p[2]); }
      rect(g, wallR + 24, GY - 14, 12, 14, p[2]); rect(g, wallR + 26, GY - 18, 8, 4, p[3]);
      break;
    case '自建二层楼': // 钢筋
      for (let i = 0; i < 9; i++) rect(g, x + 10 + i * 24, topY - 16 - (i % 3) * 4, 2, 10 + (i % 3) * 4, p[0]);
      rect(g, x - 20, GY - 14, 14, 14, p[2]);
      break;
    case '单元楼房': case '旧改回迁房':
      rect(g, x - 4, topY - 20, 24, 12, p[2]); rect(g, x, topY - 24, 16, 4, p[0]);
      if (name === '旧改回迁房') {
        rect(g, 20, 160, 70, 92, p[2]);
        for (let i = 0; i < 5; i++) rect(g, 20, 168 + i * 18, 70, 2, p[1]);
        rect(g, 36, 188, 36, 36, WHITE); rect(g, 38, 190, 32, 32, RED);
        rect(g, 44, 196, 20, 3, WHITE); rect(g, 52, 196, 4, 20, WHITE); rect(g, 44, 208, 20, 3, WHITE);
        rect(g, 20 + ((f >> 2) & 1) * 2, 150, 12, 10, p[2]);
      }
      break;
    case '电梯房': case '新城公寓':
      rect(g, x + 100, topY - 20, 30, 12, p[2]); rect(g, x + 108, topY - 36, 2, 16, p[0]);
      rect(g, x + 108, topY - 38, 2 + ((f >> 2) & 1) * 4, 2, RED);
      for (let i = 0; i < 6; i++) rect(g, x + 10 + i * 24, GY - 8, 14, 8, p[1]);
      break;
    case '异乡租屋':
      rect(g, x + 10, GY - 168 - 14, 60, 14, RED); rect(g, x + 14, GY - 168 - 11, 8, 8, WHITE); rect(g, x + 26, GY - 168 - 11, 8, 8, WHITE);
      rect(g, wallR + 8, GY - 20, 22, 20, p[2]); rect(g, wallR + 8, GY - 22, 22, 2, p[0]); rect(g, wallR + 16, GY - 26, 6, 4, p[0]);
      break;
    default:
      break;
  }
  void totalH; void year;
}

const actOf = (k: Kind, age: number, seed: number, year: number, i: number): Action => {
  const st = stageOfAge(age);
  if (k === 'kitchen') return st === 'baby' || st === 'kid' ? 'idle' : 'cook';
  if (k === 'shop') return st === 'baby' || st === 'kid' ? 'idle' : 'abacus';
  if (k === 'study') return st === 'baby' ? 'idle' : 'read';
  if (k === 'court' || k === 'garden') return st === 'baby' ? 'idle' : st === 'kid' ? 'walk' : 'sweep';
  if (st === 'baby') return 'idle';
  if (k === 'hall') {
    const opts: Action[] = st === 'kid' ? ['read', 'idle', 'walk'] : st === 'elder' ? ['idle', 'phone', 'idle'] : ['read', 'idle', year >= 1995 ? 'phone' : 'walk'];
    return opts[(seed + i) % 3];
  }
  if (st === 'kid') return 'read';
  if (st === 'elder') return (seed + i) % 2 ? 'idle' : 'read';
  return year >= 1995 && (seed + i) % 2 === 0 ? 'phone' : 'read';
};

/** 人物画在哪儿（左上角），次序同传入的人 */
export interface Spot { x: number; y: number }
export function drawHouse(
  g: Ctx,
  house: string,
  o: { year: number; pal: Pal; frame: number; people: { sex: 'm' | 'f'; age: number; seed: number }[]; festive?: boolean; guards?: number; maids?: number },
): Spot[] {
  const name = LAYOUTS[house] ? house : '异乡租屋';
  const lay = LAYOUTS[name];
  const s: S = { g, p: o.pal, year: o.year, f: Math.floor(o.frame), festive: o.festive ?? false };
  const [c0, c1, c2, c3, c4] = o.pal;
  const nF = lay.floors.length;
  const totalH = nF * lay.fh;
  const topY = GY - totalH;
  backdrop(s, lay);

  const widthOf = (fl: RoomDef[]): number => fl.reduce((a, b) => a + b.w, 0) + 3 * (fl.length - 1);
  const fw = Math.max(...lay.floors.map(widthOf));
  const placed: { x: number; y: number; w: number; fh: number; k: Kind; fl: number }[] = [];
  const old = o.year < 1980;
  for (let fl = 0; fl < nF; fl++) {
    const fy = GY - (fl + 1) * lay.fh;
    const w = widthOf(lay.floors[fl]);
    const gaps = lay.floors[fl].some((q) => q.k === 'gap');
    if (!gaps) {
      rect(g, lay.x - 4, fy - 3, w + 8, lay.fh + 3, c0);
      rect(g, lay.x - 3, fy - 2, w + 6, lay.fh + 2, c1);
    }
    let cx = lay.x;
    for (const rd of lay.floors[fl]) {
      if (rd.k === 'gap') { cx += rd.w + 3; continue; } // 院子上头是天
      if (gaps) rect(g, cx - 3, fy - 3, rd.w + 6, lay.fh + 3, c0);
      if (rd.k !== 'court' && rd.k !== 'garden') {
        rect(g, cx, fy, rd.w, lay.fh - 3, old ? c3 : c4);
        rect(g, cx, fy + lay.fh - 15, rd.w, 12, old ? c2 : c3);
      }
      rect(g, cx, fy + lay.fh - 3, rd.w, 3, c0);
      placed.push({ x: cx, y: fy, w: rd.w, fh: lay.fh, k: rd.k, fl });
      cx += rd.w + 3;
    }
  }
  let ri = 0;
  for (const pr of placed) furnish(s, pr.k, pr.x, pr.y, pr.w, pr.fh, pr.fl, ri++);
  // 电梯轿厢
  for (const pr of placed) {
    if (pr.k === 'lift' && pr.fl === 0) {
      const ty = topY + 4 + ((s.f * 2) % Math.max(1, totalH - 44));
      rect(g, pr.x + 4, ty, pr.w - 8, 36, c4);
      rect(g, pr.x + 4, ty, pr.w - 8, 3, c0);
      rect(g, pr.x + 4, ty + 33, pr.w - 8, 3, c0);
      rect(g, pr.x + (pr.w >> 1) - 3, ty + 8, 6, 20, c3);
    }
  }
  roofOf(s, lay, topY, fw, placed.filter((q) => !placed.some((t) => t.fl === q.fl + 1 && t.x === q.x)));
  outside(s, name, lay, fw, topY, totalH);

  // 雇来的人：家丁守在门前，女工在屋里走动；不占家人的位置，也点不着
  for (let i = 0; i < Math.min(2, o.guards ?? 0); i++) {
    const gx = Math.max(2, Math.min(454, i ? lay.x + fw + 4 : lay.x - 26));
    drawPerson(g, gx, GY - 32 + 12, { sex: 'm', age: 30 + i * 6, year: o.year, seed: 71 + i, frame: s.f, action: 'idle', pal: o.pal });
    rect(g, gx + (i ? 2 : 22), GY - 32 + 8, 2, 36, c0);
  }
  const ground = placed.filter((q) => q.fl === 0 && q.k !== 'lift' && q.k !== 'stair');
  for (let i = 0; i < Math.min(2, o.maids ?? 0); i++) {
    const rm = ground[ground.length - 1 - i];
    if (rm) drawPerson(g, rm.x + 6 + Math.round(5 * (1 + Math.sin(s.f / 9 + i * 2))), rm.y + rm.fh - 35, { sex: 'f', age: 24 + i * 9, year: o.year, seed: 31 + i, frame: s.f, action: 'walk', pal: o.pal });
  }

  // 人物：按房间轮流分配
  const rooms = placed.filter((q) => q.k !== 'lift' && q.k !== 'stair');
  const ppl = o.people.slice(0, 8);
  const slots = new Map<number, number>();
  return ppl.map((pp, i) => {
    const ridx = i % rooms.length;
    const rm = rooms[ridx];
    const slot = slots.get(ridx) ?? 0;
    slots.set(ridx, slot + 1);
    const px = Math.min(rm.x + rm.w - 26, rm.x + 38 + slot * 30 + (rm.k === 'bed' ? 30 : 0));
    const py = rm.y + rm.fh - 3 - 32;
    const at = Math.max(rm.x + 2, px);
    drawPerson(g, at, py, {
      sex: pp.sex, age: pp.age, year: o.year, seed: pp.seed, frame: s.f,
      action: actOf(rm.k, pp.age, pp.seed, o.year, i), pal: o.pal,
    });
    return { x: at, y: py };
  });
}
