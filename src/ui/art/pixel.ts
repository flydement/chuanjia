/** 像素绘制基础：只用 fillRect 整数色块，颜色来自色板 + 少量固定点缀色 */
export type Ctx = Pick<CanvasRenderingContext2D, 'fillRect'> & { fillStyle: string | CanvasGradient | CanvasPattern };
export type Pal = readonly [string, string, string, string, string];

export const RED = '#C23B22';
export const SKIN = '#E8B894';
export const WHITE = '#FFFFFF';
export const W = 480;
export const H = 270;

export function rect(g: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  const X = Math.round(x);
  const Y = Math.round(y);
  const Wd = Math.round(w);
  const Ht = Math.round(h);
  if (Wd <= 0 || Ht <= 0) return;
  g.fillStyle = c;
  g.fillRect(X, Y, Wd, Ht);
}

/** 飘动的云（随 frame 横移） */
export function clouds(g: Ctx, p: Pal, f: number, y: number, n = 3, c: string = p[4]): void {
  for (let k = 0; k < n; k++) {
    const x = ((k * 190 + f * 2 + k * 40) % 620) - 100;
    const yy = y + ((k * 17) % 3) * 12;
    rect(g, x, yy, 44, 8, c);
    rect(g, x + 8, yy - 6, 26, 6, c);
    rect(g, x + 28, yy + 8, 20, 4, c);
  }
}

/** 远山：阶梯状色块 */
export function hills(g: Ctx, y: number, c: string, step = 44, seed = 0): void {
  for (let i = 0; i * step < 480 + step; i++) {
    const h = 14 + (((i + seed) * 7) % 5) * 6;
    rect(g, i * step, y - h, step, h + 1, c);
  }
}

export function ground(g: Ctx, p: Pal, y: number): void {
  rect(g, 0, y, 480, 270 - y, p[1]);
  rect(g, 0, y, 480, 4, p[2]);
}

/** 瓦屋顶：自下而上收窄的横条 */
export function tileRoof(g: Ctx, p: Pal, x: number, yBottom: number, w: number, rows = 6, c: string = p[0]): void {
  for (let r = 0; r < rows; r++) {
    const ww = w + 12 - r * 8;
    if (ww < 8) break;
    rect(g, x - 6 + r * 4, yBottom - 3 * (r + 1), ww, 3, r % 2 ? p[1] : c);
  }
  rect(g, x - 8, yBottom - 6, 4, 3, c);
  rect(g, x + w + 4, yBottom - 6, 4, 3, c);
}

/** 红灯笼，随 frame 摆动 */
export function lantern(g: Ctx, p: Pal, cx: number, y: number, f: number): void {
  const sw = [-1, 0, 1, 0][f & 3];
  rect(g, cx, y, 1, 6, p[0]);
  rect(g, cx - 4 + sw, y + 6, 9, 2, p[0]);
  rect(g, cx - 5 + sw, y + 8, 11, 9, RED);
  rect(g, cx - 3 + sw, y + 10, 2, 3, WHITE);
  rect(g, cx - 4 + sw, y + 17, 9, 2, p[0]);
  rect(g, cx + sw, y + 19, 1, 4 + (f & 1), RED);
}

/** 树：树干 + 随风摆动的树冠 */
export function tree(g: Ctx, p: Pal, x: number, yBase: number, s: number, f: number): void {
  const sw = [0, 1, 2, 1][f & 3];
  rect(g, x, yBase - 10 * s, 2 * s, 10 * s, p[0]);
  rect(g, x - 5 * s + sw, yBase - 20 * s, 12 * s, 7 * s, p[1]);
  rect(g, x - 3 * s + sw, yBase - 26 * s, 8 * s, 7 * s, p[2]);
}

/** 简易站姿小人（非 drawPerson），用于婚纱、远景等 */
export function figure(g: Ctx, x: number, y: number, o: { body: string; hair: string; leg: string; dress?: boolean; veil?: boolean }): void {
  rect(g, x + 3, y, 8, 8, SKIN);
  rect(g, x + 2, y - 1, 10, 3, o.hair);
  rect(g, x + 5, y + 4, 1, 2, o.hair);
  rect(g, x + 8, y + 4, 1, 2, o.hair);
  if (o.veil) rect(g, x + 1, y + 2, 12, 2, WHITE);
  rect(g, x + 1, y + 8, 12, 10, o.body);
  rect(g, x - 1, y + 9, 2, 8, o.body);
  rect(g, x + 13, y + 9, 2, 8, o.body);
  if (o.dress) {
    for (let r = 0; r < 14; r++) rect(g, x + 1 - (r >> 1), y + 18 + r, 12 + (r >> 1) * 2, 1, o.body);
  } else {
    rect(g, x + 2, y + 18, 4, 12, o.leg);
    rect(g, x + 8, y + 18, 4, 12, o.leg);
  }
}
