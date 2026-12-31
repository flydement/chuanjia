import { clouds, lantern, rect, RED, SKIN, WHITE, W, type Ctx, type Pal } from './pixel';
import { drawPerson, stageOfAge, type Action } from './person';

/** 主街：纯 fillRect、整数坐标、色板色。年代决定店招、路面、交通；年份决定季节天气；festive 才挂灯笼。 */

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const seasonOf = (year: number): Season => (['spring', 'summer', 'autumn', 'winter'] as const)[((year % 4) + 4) % 4];
export const SEASON_NAME: Record<Season, string> = { spring: '春雨', summer: '夏蝉', autumn: '秋叶', winter: '冬雪' };

type Icon = 'rice' | 'cloth' | 'tea' | 'coin' | 'box' | 'cross' | 'camera' | 'bolt' | 'star' | 'tv' | 'screen' | 'cup' | 'phone' | 'pole' | 'bottle' | 'bowl';
const ICONS: Record<Icon, string[]> = {
  rice: ['.......', '..#.#..', '.#####.', '#######', '#.###.#', '.#####.', '.......'],
  cloth: ['#######', '#.....#', '#.###.#', '#.#.#.#', '#.###.#', '#.....#', '#######'],
  tea: ['.#.#...', '..#.#..', '#####..', '#...###', '#...#.#', '.###.##', '.......'],
  coin: ['..###..', '.#...#.', '#..#..#', '#.###.#', '#..#..#', '.#...#.', '..###..'],
  box: ['.......', '#######', '#..#..#', '#######', '#.....#', '#.....#', '#######'],
  cross: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'],
  camera: ['..###..', '#######', '#.###.#', '#.#.#.#', '#.###.#', '#######', '.......'],
  bolt: ['...###.', '..###..', '.###...', '#######', '...###.', '..##...', '.#.....'],
  star: ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'],
  tv: ['#.....#', '.#...#.', '#######', '#.....#', '#.....#', '#.....#', '#######'],
  screen: ['#######', '#.....#', '#.#.#.#', '#..#..#', '#######', '..###..', '.#####.'],
  cup: ['..#....', '#######', '#.....#', '#.....#', '.#...#.', '.#####.', '.......'],
  phone: ['.#####.', '.#...#.', '.#...#.', '.#...#.', '.#...#.', '.#####.', '...#...'],
  pole: ['..###..', '.#####.', '..#.#..', '..#.#..', '..#.#..', '.#####.', '..###..'],
  bottle: ['...#...', '...#...', '..###..', '.#####.', '.#...#.', '.#####.', '.#####.'],
  bowl: ['.#.#.#.', '#######', '#.....#', '.#...#.', '..###..', '.......', '.......'],
};
interface Shop { name: string; icon: Icon }
const sh = (name: string, icon: Icon): Shop => ({ name, icon });

/** 六间铺面，随年代更换 */
export function shopsOf(year: number): Shop[] {
  if (year < 960) return [sh('粮肆', 'rice'), sh('布肆', 'cloth'), sh('酒肆', 'bottle'), sh('药肆', 'cross'), sh('铁匠铺', 'pole'), sh('陶器肆', 'cup')];
  if (year < 1368) return [sh('米铺', 'rice'), sh('绸缎铺', 'cloth'), sh('茶坊', 'tea'), sh('药铺', 'cross'), sh('酒楼', 'bottle'), sh('杂货铺', 'box')];
  if (year < 1911) return [sh('米行', 'rice'), sh('布庄', 'cloth'), sh('茶楼', 'tea'), sh('药铺', 'cross'), sh('当铺', 'coin'), sh('杂货铺', 'box')];
  if (year < 1950) return [sh('洋货铺', 'bottle'), sh('电报局', 'bolt'), sh('照相馆', 'camera'), sh('茶楼', 'tea'), sh('米行', 'rice'), sh('西药房', 'cross')];
  if (year < 1979) return [sh('供销社', 'star'), sh('粮店', 'rice'), sh('国营理发店', 'pole'), sh('百货商店', 'box'), sh('邮电所', 'bolt'), sh('国营饭店', 'bowl')];
  if (year < 2010) return [sh('录像厅', 'tv'), sh('小卖部', 'bottle'), year >= 1998 ? sh('网吧', 'screen') : sh('游戏厅', 'tv'), sh('冲印店', 'camera'), sh('电器行', 'tv'), sh('饭馆', 'bowl')];
  return [sh('奶茶店', 'cup'), sh('快递驿站', 'box'), sh('手机店', 'phone'), sh('便利店', 'bottle'), sh('网咖', 'screen'), sh('连锁药房', 'cross')];
}
export type Vehicle = 'sedan' | 'cart' | 'rickshaw' | 'bike' | 'bus' | 'moto' | 'scooter' | 'car';
export const VEHICLE_NAME: Record<Vehicle, string> = { sedan: '轿子', cart: '板车', rickshaw: '黄包车', bike: '自行车', bus: '公交', moto: '摩托', scooter: '电动车', car: '小汽车' };
/** 这一年路上跑的车 */
export function vehiclesOf(year: number): Vehicle[] {
  if (year < 960) return ['cart'];
  if (year < 1900) return ['sedan', 'cart'];
  if (year < 1911) return ['sedan', 'rickshaw', 'cart'];
  if (year < 1950) return ['rickshaw', 'bike', 'cart'];
  if (year < 1979) return year >= 1958 ? ['bike', 'bus', 'bike'] : ['bike', 'cart', 'bike'];
  if (year < 2000) return ['bike', 'bus', 'moto', 'bike'];
  if (year < 2010) return ['bike', 'bus', 'moto', 'car'];
  return ['scooter', 'bus', 'car', 'scooter'];
}
const roadOf = (y: number): 'dirt' | 'slab' | 'asphalt' => (y < 1900 ? 'dirt' : y < 1960 ? 'slab' : 'asphalt');

const hash = (n: number): number => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; return (x ^ (x >>> 13)) >>> 0; };

export interface StreetPerson { sex: 'm' | 'f'; age: number; seed: number }
export interface StreetOpts { year: number; pal: Pal; frame: number; people: StreetPerson[]; festive?: boolean }

const BASE = 176; // 铺面脚线
const SIDE = 214; // 路沿（人脚底）

function sign(g: Ctx, p: Pal, x: number, y: number, shop: Shop, seed: number, modern: boolean, f: number): void {
  const [c0, , c2, c3, c4] = p;
  rect(g, x, y, 56, 16, c0);
  rect(g, x + 1, y + 1, 54, 14, modern ? c2 : c3);
  const ic = ICONS[shop.icon];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (ic[r][c] === '#') rect(g, x + 3 + c * 2, y + 1 + r * 2, 2, 2, modern && f % 8 < 2 ? RED : c0);
  // 牌匾字：2 个伪字块
  for (let k = 0; k < 2; k++) {
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      if (hash(seed * 31 + k * 7 + r * 5 + c) % 3 !== 0 || r === 2) rect(g, x + 22 + k * 15 + c * 2, y + 3 + r * 2, 2, 2, c0);
    }
  }
  void c4;
}

function building(s: { g: Ctx; p: Pal; year: number; f: number; winter: boolean }, i: number, shop: Shop): void {
  const { g, p, year, f, winter } = s;
  const [c0, c1, c2, c3, c4] = p;
  const x = 4 + i * 79;
  const modern = year >= 1979;
  const mid = year >= 1950 && year < 1979;
  const old = year < 1950;
  const floors = old ? 1 + (hash(i + 3) % 2) : mid ? 2 : 2 + (hash(i * 7 + year) % 3);
  const h = 34 + 18 + (floors - 1) * 20 + (old ? 2 : 0);
  const top = BASE - h;
  const wall = old ? (i % 2 ? c3 : c4) : mid ? (i % 2 ? c3 : c2) : modern ? [c3, c2, c4, c3][i % 4] : c3;
  rect(g, x, top, 72, h, wall);
  rect(g, x, top, 2, h, c1);
  rect(g, x + 70, top, 2, h, c1);
  // 屋顶
  if (old) {
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const ww = 84 - r * 10;
      rect(g, x - 6 + r * 5, top - 3 * (r + 1), ww, 3, r % 2 ? c1 : c0);
    }
    if (winter) rect(g, x + 4, top - 3 * rows - 2, 64, 2, WHITE);
    rect(g, x - 8, top - 6, 4, 3, c0);
    rect(g, x + 76, top - 6, 4, 3, c0);
  } else {
    rect(g, x - 2, top - 4, 76, 4, c0);
    if (winter) rect(g, x - 2, top - 6, 76, 2, WHITE);
    const t = hash(i * 5 + year) % 3;
    if (t === 0) { rect(g, x + 8, top - 14, 12, 10, c1); rect(g, x + 10, top - 16, 8, 2, c0); } // 水箱
    else if (t === 1) { for (let k = 0; k < 4; k++) rect(g, x + 10 + k * 12, top - 12, 1, 8, c0); rect(g, x + 8, top - 12, 40, 1, c0); } // 天线
    else if (year >= 2010) rect(g, x + 30, top - 12, 18, 8, c2); // 光伏/空调外机
  }
  // 楼上窗
  for (let fl = 0; fl < floors - 1; fl++) {
    const wy = top + 6 + fl * 20;
    for (let k = 0; k < 3; k++) {
      const wx = x + 8 + k * 21;
      const lit = (hash(i * 13 + fl * 5 + k + (f >> 5)) % 5) === 0;
      rect(g, wx, wy, 14, 12, c0);
      rect(g, wx + 1, wy + 1, 12, 10, lit ? c3 : old ? c2 : c4);
      if (old) { rect(g, wx + 6, wy + 1, 2, 10, c0); rect(g, wx + 1, wy + 5, 12, 1, c0); }
      else if (modern && hash(i * 3 + fl + k) % 3 === 0) rect(g, wx + 1, wy + 8, 12, 3, c1); // 防盗窗/空调
    }
  }
  if (mid && floors > 1) { rect(g, x + 4, top + 20, 64, 5, RED); for (let k = 0; k < 6; k++) rect(g, x + 8 + k * 10, top + 21, 6, 3, WHITE); } // 标语
  // 铺面
  sign(g, p, x + 8, BASE - 52, shop, i * 3 + year % 17, modern && year >= 2000, f);
  rect(g, x + 8, BASE - 34, 56, 34, c0);
  rect(g, x + 10, BASE - 30, 52, 30, c1);
  rect(g, x + 10, BASE - 12, 52, 4, c2); // 柜台
  for (let k = 0; k < 6; k++) rect(g, x + 14 + k * 8, BASE - 20 - (k % 2) * 4, 5, 6, [c3, RED, c4, c2][(k + i) % 4]);
  for (let k = 0; k < 8; k++) rect(g, x + 8 + k * 7, BASE - 38, 7, 4, (k + i) % 2 ? (old ? c1 : RED) : c4); // 遮阳篷
}

function tree(g: Ctx, p: Pal, x: number, season: Season, f: number): void {
  const [c0, c1, c2] = p;
  rect(g, x, BASE - 6, 4, 22, c0);
  if (season === 'winter') {
    rect(g, x - 8, BASE - 14, 20, 2, c0); rect(g, x - 10, BASE - 22, 2, 10, c0); rect(g, x + 10, BASE - 24, 2, 12, c0);
    rect(g, x - 8, BASE - 16, 20, 2, WHITE);
    return;
  }
  const sw = [0, 1, 1, 0][(f >> 1) & 3];
  const crown = season === 'autumn' ? RED : season === 'spring' ? c2 : c1;
  rect(g, x - 10 + sw, BASE - 26, 24, 12, crown);
  rect(g, x - 6 + sw, BASE - 34, 16, 10, season === 'autumn' ? c2 : crown);
  if (season === 'summer' && f % 6 < 3) rect(g, x + 1, BASE - 4, 2, 2, c2); // 知了
}

function vehicle(g: Ctx, p: Pal, kind: Vehicle, x: number, y: number, dir: 1 | -1, o: { year: number; frame: number; seed: number }): void {
  const [c0, c1, c2, c3, c4] = p;
  const f = o.frame;
  const wheel = (wx: number, wy: number, r: number): void => {
    rect(g, wx, wy, r, r, c0);
    rect(g, wx + 1, wy + 1, r - 2, r - 2, c3);
    rect(g, wx + (r >> 1) - 1 + (f & 1), wy + (r >> 1) - 1, 2, 2, c0);
  };
  const man = (mx: number, my: number, sex: 'm' | 'f' = 'm', act: Action = 'idle'): void => {
    drawPerson(g, mx, my, { sex, age: 30, year: o.year, seed: o.seed, action: act, frame: f, pal: p });
  };
  switch (kind) {
    case 'sedan': {
      // 轿子：两个轿夫 + 轿厢
      man(x - 20, y - 30, 'm', 'walk'); man(x + 56, y - 30, 'm', 'walk');
      rect(g, x - 4, y - 14, 64, 2, c0);
      rect(g, x + 4, y - 40, 44, 26, c1); rect(g, x + 8, y - 36, 36, 18, c2);
      rect(g, x + 14, y - 33, 24, 12, c4); rect(g, x + 2, y - 44, 48, 4, c0);
      break;
    }
    case 'cart': {
      rect(g, x, y - 12, 40, 4, c1);
      rect(g, x + 4, y - 26, 28, 14, c2); rect(g, x + 8, y - 22, 8, 6, c3); rect(g, x + 20, y - 22, 8, 6, RED);
      wheel(x + 10, y - 12, 12);
      rect(g, dir > 0 ? x + 40 : x - 8, y - 10, 8, 2, c1);
      man(dir > 0 ? x + 44 : x - 32, y - 30, 'm', 'walk');
      break;
    }
    case 'rickshaw': {
      man(dir > 0 ? x + 40 : x - 28, y - 30, 'm', 'walk');
      rect(g, x, y - 14, 36, 3, c0);
      rect(g, x + 4, y - 28, 26, 14, c0); rect(g, x + 6, y - 26, 22, 10, c2);
      rect(g, x + 2, y - 36, 30, 8, c0); rect(g, x + 4, y - 35, 26, 5, c1);
      man(x + 6, y - 40, 'f', 'idle');
      wheel(x + 8, y - 14, 14);
      rect(g, dir > 0 ? x + 36 : x - 6, y - 14, 6, 2, c0);
      break;
    }
    case 'bike': {
      man(x + 2, y - 34, o.seed % 2 ? 'f' : 'm', 'idle');
      wheel(x, y - 12, 12); wheel(x + 20, y - 12, 12);
      rect(g, x + 6, y - 14, 18, 2, c0); rect(g, x + 10, y - 20, 2, 8, c0);
      rect(g, x + 22, y - 22, 2, 10, c0); rect(g, x + 20, y - 22, 6, 2, c0);
      break;
    }
    case 'bus': {
      rect(g, x, y - 36, 84, 32, o.year >= 1990 ? c3 : c2);
      rect(g, x, y - 36, 84, 4, c0); rect(g, x, y - 10, 84, 6, o.year >= 2010 ? RED : c1);
      for (let k = 0; k < 5; k++) rect(g, x + 6 + k * 15, y - 30, 11, 10, c0), rect(g, x + 7 + k * 15, y - 29, 9, 8, c4);
      rect(g, dir > 0 ? x + 74 : x + 2, y - 30, 8, 18, c4);
      rect(g, x + 28, y - 44, 28, 8, c0); rect(g, x + 30, y - 42, 24, 4, f % 8 < 4 ? RED : c3); // 线路牌
      wheel(x + 10, y - 12, 14); wheel(x + 60, y - 12, 14);
      break;
    }
    case 'moto': {
      man(x + 4, y - 40, 'm', 'idle');
      wheel(x, y - 12, 12); wheel(x + 22, y - 12, 12);
      rect(g, x + 4, y - 22, 26, 8, c1); rect(g, x + 24, y - 28, 2, 8, c0);
      break;
    }
    case 'scooter': {
      man(x + 4, y - 40, o.seed % 2 ? 'f' : 'm', 'idle');
      rect(g, o.seed % 3 === 0 ? x - 2 : x + 22, y - 36, 12, 12, RED); // 外卖箱
      wheel(x, y - 10, 10); wheel(x + 24, y - 10, 10);
      rect(g, x + 4, y - 18, 28, 8, c2); rect(g, x + 26, y - 26, 2, 8, c0);
      break;
    }
    case 'car': {
      rect(g, x, y - 18, 64, 12, o.seed % 2 ? c2 : c3);
      rect(g, x + 14, y - 30, 34, 12, o.seed % 2 ? c2 : c3);
      rect(g, x + 17, y - 28, 12, 8, c4); rect(g, x + 32, y - 28, 12, 8, c4);
      rect(g, dir > 0 ? x + 60 : x, y - 14, 4, 3, c4);
      rect(g, x, y - 8, 64, 2, c0);
      wheel(x + 8, y - 12, 12); wheel(x + 44, y - 12, 12);
      break;
    }
  }
}

function road(g: Ctx, p: Pal, year: number, f: number): void {
  const [c0, c1, c2, c3] = p;
  const kind = roadOf(year);
  // 路沿与人行道
  rect(g, 0, BASE, W, SIDE - BASE, c3);
  for (let x = 0; x < W; x += 24) rect(g, x, BASE + 6 + ((x / 24) % 2) * 10, 22, 1, c2);
  rect(g, 0, SIDE - 4, W, 4, c2);
  const y0 = SIDE;
  if (kind === 'dirt') {
    rect(g, 0, y0, W, 270 - y0, c2);
    for (let k = 0; k < 40; k++) rect(g, (hash(k) % W), y0 + 6 + (hash(k + 99) % 48), 6 + (k % 3) * 2, 2, k % 2 ? c1 : c3);
    rect(g, 0, y0 + 20, W, 3, c1); rect(g, 0, y0 + 40, W, 3, c1); // 车辙
  } else if (kind === 'slab') {
    rect(g, 0, y0, W, 270 - y0, c2);
    for (let y = y0; y < 270; y += 14) {
      rect(g, 0, y, W, 1, c1);
      for (let x = ((y - y0) / 14) % 2 ? 0 : 16; x < W; x += 32) rect(g, x, y, 1, 14, c1);
    }
  } else {
    rect(g, 0, y0, W, 270 - y0, c0);
    for (let x = -((f * 0) | 0); x < W; x += 40) rect(g, x, y0 + 28, 24, 3, c3); // 车道线
    rect(g, 0, y0 + 4, W, 1, c1);
  }
}

const hasWire = (y: number): boolean => y >= 1890;
const hasLamp = (y: number): boolean => y >= 1925;

export function drawStreet(g: Ctx, o: StreetOpts): void {
  const { year, pal: p } = o;
  const f = Math.floor(o.frame);
  const [c0, c1, c2, c3, c4] = p;
  const season = seasonOf(year);
  const shops = shopsOf(year);
  // 天空与远山
  rect(g, 0, 0, W, 270, c4);
  rect(g, 0, 40, W, 70, c3);
  clouds(g, p, f, 14, 3, season === 'spring' ? c2 : c3 === c4 ? c2 : c4);
  if (season === 'summer') { rect(g, 400, 18, 24, 24, RED === c4 ? c3 : WHITE); rect(g, 404, 22, 16, 16, c3); }
  for (let i = 0; i < 12; i++) rect(g, i * 44, 96 + ((i * 7) % 5) * 3 - (i % 3) * 4, 44, 40, c2);
  if (season === 'winter') for (let i = 0; i < 12; i++) rect(g, i * 44 + 8, 96 + ((i * 7) % 5) * 3 - (i % 3) * 4, 24, 2, WHITE);
  // 铺面
  rect(g, 0, BASE - 2, W, 2, c0);
  const bctx = { g, p, year, f, winter: season === 'winter' };
  for (let i = 0; i < 6; i++) building(bctx, i, shops[i]);
  road(g, p, year, f);
  // 横幅
  if (year >= 1950 && year < 1979) { rect(g, 0, 118, W, 12, RED); for (let k = 0; k < 12; k++) rect(g, 10 + k * 38, 121, 22, 6, WHITE); }
  // 电线杆与线
  if (hasWire(year)) {
    for (let i = 0; i < 4; i++) { const px = 36 + i * 130; rect(g, px, 84, 3, BASE - 84 + 18, c0); rect(g, px - 8, 90, 19, 2, c0); }
    rect(g, 0, 91, W, 1, c0); rect(g, 0, 96, W, 1, c0);
  }
  if (hasLamp(year)) for (let i = 0; i < 3; i++) { const lx = 100 + i * 150; rect(g, lx, BASE - 40, 2, 62, c0); rect(g, lx - 6, BASE - 42, 14, 3, c0); rect(g, lx - 5, BASE - 39, 12, 2, f % 40 < 30 ? c3 : c2); }
  // 树
  tree(g, p, 70, season, f);
  tree(g, p, 392, season, f + 2);
  // 灯笼（年节）
  if (o.festive) {
    for (let i = 0; i < 6; i++) lantern(g, p, 4 + i * 79 + 36, BASE - 64, f + i);
    rect(g, 0, BASE - 66, W, 1, c0);
  }
  // 路人（走动）：从年份取种子，去重自家人
  const npc = 3;
  for (let k = 0; k < npc; k++) {
    const seed = hash(year * 7 + k * 13);
    const dir = k % 2 ? -1 : 1;
    const span = W + 60;
    const step = Math.floor(f * (1 + (k % 2)) / 2);
    const px = dir > 0 ? ((seed % span) + step) % span - 30 : span - (((seed % span) + step) % span) - 30;
    drawPerson(g, px, SIDE - 36 + (k % 2) * 4, { sex: k % 2 ? 'f' : 'm', age: [28, 45, 12][k], year, seed: seed % 97, action: 'walk', frame: f + k, pal: p });
  }
  // 车辆
  const vs = vehiclesOf(year);
  vs.forEach((v, i) => {
    const dir: 1 | -1 = i % 2 ? -1 : 1;
    const speed = v === 'bus' ? 2 : v === 'car' || v === 'moto' || v === 'scooter' ? 3 : v === 'bike' ? 2 : 1;
    const period = W + 220;
    const off = hash(year + i * 31) % period;
    const t = (off + f * speed) % period;
    const x = dir > 0 ? t - 110 : period - t - 110;
    vehicle(g, p, v, x, 244 + (i % 2) * 14 + (v === 'bus' ? 6 : 0), dir, { year, frame: f, seed: (year + i) % 11 });
  });
  // 家人
  drawFamily(g, o, f);
  // 天气
  weather(g, p, season, f);
  void c1; void SKIN;
}

function drawFamily(g: Ctx, o: StreetOpts, f: number): void {
  const { year, pal: p } = o;
  const [c0, , c2] = p;
  const ppl = o.people.slice(0, 8);
  let slot = 0;
  let workerDone = false;
  const lane = SIDE - 36;
  ppl.forEach((m, i) => {
    const st = stageOfAge(m.age);
    const kidSlot = (slot++);
    if (st === 'elder') {
      // 老人坐在条凳上（凳面盖住腿）
      const bx = 148 + (i % 3) * 40;
      drawPerson(g, bx, lane - 6, { sex: m.sex, age: m.age, year, seed: m.seed, action: 'idle', frame: f, pal: p });
      rect(g, bx - 2, lane + 18, 28, 4, c2);
      rect(g, bx - 2, lane + 22, 3, 8, c0); rect(g, bx + 23, lane + 22, 3, 8, c0);
      return;
    }
    if (st === 'adult' && !workerDone) {
      workerDone = true;
      // 当家的守在自家铺子前
      drawPerson(g, 4 + 79 * 2 + 20, lane - 4, { sex: m.sex, age: m.age, year, seed: m.seed, action: year >= 1995 ? 'phone' : year >= 1930 ? 'abacus' : 'sweep', frame: f, pal: p });
      return;
    }
    if (st === 'baby') {
      // 婴儿不单独上街：靠在守铺子的大人脚边
      drawPerson(g, 4 + 79 * 2 + 46, lane + 6, { sex: m.sex, age: m.age, year, seed: m.seed, action: 'idle', frame: f, pal: p });
      return;
    }
    // 其余走动，孩子成群
    const x = (30 + kidSlot * 52 + Math.floor(f / 2)) % (W - 40);
    drawPerson(g, x, lane + (kidSlot % 2) * 4, { sex: m.sex, age: m.age, year, seed: m.seed, action: 'walk', frame: f + i, pal: p });
  });
}

function weather(g: Ctx, p: Pal, season: Season, f: number): void {
  const [, c1, c2, c3] = p;
  if (season === 'spring') {
    for (let i = 0; i < 46; i++) rect(g, (i * 37 + f * 2) % W, (i * 53 + f * 9) % 250, 1, 5, c3 === p[4] ? c2 : c3);
    for (let i = 0; i < 6; i++) rect(g, 30 + i * 80, 262, 20, 2, c1);
  } else if (season === 'autumn') {
    for (let i = 0; i < 16; i++) rect(g, (i * 71 + f * 1 + ((f >> 1) % 3) * 2) % W, (i * 41 + f * 2) % 258, 3, 2, i % 3 ? RED : c2);
  } else if (season === 'winter') {
    for (let i = 0; i < 40; i++) rect(g, (i * 61 + ((f >> 2) % 3) * 2) % W, (i * 47 + f * 2) % 262, 2, 2, WHITE);
    rect(g, 0, 266, W, 4, WHITE);
  }
}
