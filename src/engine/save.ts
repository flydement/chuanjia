import { fixDoubleWed } from './fixwed';
import { readyNaturals } from './natural';
import { ORDER_IDS } from './orders';
import { STAFF_IDS, STAFF_MAX } from './staff';
import { WORK_IDS, WORK_MAX } from './works';
import type { Affair, GameState } from './types';

export const SAVE_VERSION = 1;

/**
 * 校验并迁移旧版存档到当前 GameState 结构（向后兼容原版 v: 1 存档）。
 * 缺失的可选/新增字段会被安全补齐默认值，不会破坏既有字段或进度。
 */
export function migrateSave(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<GameState> & Record<string, unknown>;
  if (obj.v !== SAVE_VERSION) return null;
  if (typeof obj.year !== 'number' || !Number.isFinite(obj.year)) return null;
  if (typeof obj.familyName !== 'string' || !obj.familyName.trim()) return null;
  if (!Array.isArray(obj.members) || obj.members.length === 0) return null;
  if (typeof obj.headId !== 'string' || !obj.members.some((m) => m && m.id === obj.headId)) return null;
  if (!obj.assets || typeof obj.assets !== 'object') return null;

  const baseStats = (obj.stats && typeof obj.stats === 'object') ? obj.stats : { yearsPlayed: 0, handovers: 0, echoes: 0, cards: 0 };

  const old = obj.affair as Affair | undefined; // 旧存档外头只有一位
  return {
    ...(obj as GameState),
    v: SAVE_VERSION,
    gen: typeof obj.gen === 'number' && obj.gen >= 1 ? obj.gen : 1,
    rep: typeof obj.rep === 'number' && Number.isFinite(obj.rep) ? obj.rep : 50,
    heirlooms: Array.isArray(obj.heirlooms) ? obj.heirlooms : [],
    houseStyles: Array.isArray(obj.houseStyles) ? obj.houseStyles : [],
    styleCount: obj.styleCount && typeof obj.styleCount === 'object' ? obj.styleCount : {},
    favors: Array.isArray(obj.favors) ? obj.favors : [],
    secrets: Array.isArray(obj.secrets) ? obj.secrets : [],
    wishes: Array.isArray(obj.wishes) ? obj.wishes : [],
    ledger: Array.isArray(obj.ledger) ? obj.ledger : [],
    flags: Array.isArray(obj.flags) ? obj.flags : [],
    acted: Array.isArray(obj.acted) ? obj.acted : [],
    lastActs: Array.isArray(obj.lastActs) ? obj.lastActs : [],
    queue: Array.isArray(obj.queue) ? obj.queue : [],
    seen: Array.isArray(obj.seen) ? obj.seen : [],
    cardLog: obj.cardLog && typeof obj.cardLog === 'object' && !Array.isArray(obj.cardLog) ? obj.cardLog : {},
    picks: Array.isArray(obj.picks) ? obj.picks : [],
    suitors: Array.isArray(obj.suitors) ? obj.suitors : [],
    kinMatch: obj.kinMatch && Array.isArray(obj.kinMatch.suitors) ? obj.kinMatch : null,
    holdKin: obj.holdKin === true,
    affairs: Array.isArray(obj.affairs) ? obj.affairs : old && typeof old.id === 'string' ? [old] : [],
    affairPicks: obj.affairPicks && Array.isArray(obj.affairPicks.list) ? obj.affairPicks : null,
    street: obj.street && Array.isArray(obj.street.loves) && Array.isArray(obj.street.news) ? obj.street : undefined,
    ties: Array.isArray(obj.ties) ? obj.ties : [],
    natural: Array.isArray(obj.natural) ? obj.natural : [],
    vow: obj.vow && typeof obj.vow.kind === 'string' ? obj.vow : null,
    vowOffer: Array.isArray(obj.vowOffer) ? obj.vowOffer : [],
    vowAsked: typeof obj.vowAsked === 'number' ? obj.vowAsked : undefined,
    vowLeft: obj.vowLeft && typeof obj.vowLeft.kind === 'string' ? obj.vowLeft : null,
    vowsDone: typeof obj.vowsDone === 'number' ? obj.vowsDone : 0,
    feats: obj.feats && typeof obj.feats === 'object' && !Array.isArray(obj.feats) ? obj.feats : undefined,
    reigns: Array.isArray(obj.reigns) ? obj.reigns : undefined,
    mark: obj.mark && typeof obj.mark.id === 'string' && typeof obj.mark.year === 'number' ? obj.mark : undefined,
    orders: Object.fromEntries(ORDER_IDS.filter((id) => obj.orders?.[id] === true).map((id) => [id, true])),
    orderLog: Array.isArray(obj.orderLog) ? obj.orderLog : [],
    orphans: Array.isArray(obj.orphans) ? obj.orphans : [],
    jobChain: Array.isArray(obj.jobChain) ? obj.jobChain : [],
    pics: Array.isArray(obj.pics) ? obj.pics : [],
    goalsDone: typeof obj.goalsDone === 'number' ? obj.goalsDone : 0,
    goal: obj.goal ?? null,
    handover: obj.handover ?? null,
    report: obj.report ?? null,
    ending: obj.ending ?? null,
    prevHeadId: typeof obj.prevHeadId === 'string' ? obj.prevHeadId : undefined,
    adoptedCount: typeof obj.adoptedCount === 'number' ? obj.adoptedCount : 0,
    month: typeof obj.month === 'number' && obj.month >= 1 && obj.month <= 12 ? obj.month : 1,
    monthLog: Array.isArray(obj.monthLog) ? obj.monthLog : [],
    neighbors: Array.isArray(obj.neighbors) ? obj.neighbors : [],
    pawned: Array.isArray(obj.pawned) ? obj.pawned : [],
    towns: Array.isArray(obj.towns) ? obj.towns.filter((t) => t && typeof t.place === 'string' && Array.isArray(t.folk) && Array.isArray(t.news)) : [],
    oldBooks: Array.isArray(obj.oldBooks) ? obj.oldBooks : [],
    // 旧存档都是从 1840 年的清溪县开始的
    startYear: typeof obj.startYear === 'number' ? obj.startYear : 1840,
    place: typeof obj.place === 'string' && obj.place ? obj.place : '清溪县',
    assets: {
      cash: typeof obj.assets.cash === 'number' && Number.isFinite(obj.assets.cash) ? obj.assets.cash : 0,
      land: typeof obj.assets.land === 'number' && Number.isFinite(obj.assets.land) ? obj.assets.land : 0,
      house: typeof obj.assets.house === 'string' && obj.assets.house ? obj.assets.house : '祖宅三间',
      debt: typeof obj.assets.debt === 'number' && Number.isFinite(obj.assets.debt) ? obj.assets.debt : 0,
      shops: typeof obj.assets.shops === 'number' && Number.isFinite(obj.assets.shops) ? obj.assets.shops : 0,
      shopLevel: typeof obj.assets.shopLevel === 'number' && obj.assets.shopLevel >= 1 ? Math.min(3, Math.floor(obj.assets.shopLevel)) : 1,
      houseOwned: typeof obj.assets.houseOwned === 'boolean' ? obj.assets.houseOwned : false,
      bank: typeof obj.assets.bank === 'number' && Number.isFinite(obj.assets.bank) ? obj.assets.bank : 0,
      grain: typeof obj.assets.grain === 'number' && obj.assets.grain > 0 ? obj.assets.grain : 0,
      staff: Object.fromEntries(STAFF_IDS.map((id) => [id, Math.floor(Number(obj.assets?.staff?.[id]))] as const).filter(([, n]) => n >= 1).map(([id, n]) => [id, Math.min(STAFF_MAX[id], n)])),
      works: Object.fromEntries(WORK_IDS.map((id) => [id, Math.floor(Number(obj.assets?.works?.[id]))] as const).filter(([, n]) => n >= 1).map(([id, n]) => [id, Math.min(WORK_MAX, n)])),
    },
    stats: {
      yearsPlayed: typeof baseStats.yearsPlayed === 'number' ? baseStats.yearsPlayed : 0,
      handovers: typeof baseStats.handovers === 'number' ? baseStats.handovers : 0,
      echoes: typeof baseStats.echoes === 'number' ? baseStats.echoes : 0,
      cards: typeof baseStats.cards === 'number' ? baseStats.cards : 0,
    },
  };
}

export function serializeSave(s: GameState): string {
  return JSON.stringify({ ...s, v: SAVE_VERSION });
}

/** 读档都走这里：补齐字段，再修旧版本留下的毛病 */
export function reviveSave(raw: unknown): GameState | null {
  const s = migrateSave(raw);
  if (s) { readyNaturals(s); fixDoubleWed(s); }
  return s;
}

export function deserializeSave(raw: string | null | undefined): GameState | null {
  if (!raw) return null;
  try {
    return reviveSave(JSON.parse(raw));
  } catch {
    return null;
  }
}
