import { yearName } from '../engine/world';
import type { GameState } from '../engine/types';
import { migrateSave } from '../engine/save';

export interface Settings { sound: boolean; music: boolean; font: number; reduce: boolean; contrast: boolean; auto: boolean; speed: 1 | 2 }
const KEY = 'chuanjia-settings-v1';
export const AUTO_KEY = 'chuanjia-autosaves-v1';
const DEF: Settings = { sound: false, music: false, font: 14, reduce: false, contrast: false, auto: false, speed: 1 };

export function loadSettings(): Settings {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return { ...DEF, reduce: !!reduce, ...v };
  } catch {
    return { ...DEF };
  }
}
export function saveSettings(s: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 存储不可用 */ }
}

/** 历局见过的结局 id，跨局保留 */
const END_KEY = 'chuanjia-endings-v1';
export function readEndings(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(END_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
export function recordEnding(id: string): void {
  const got = readEndings();
  if (got.includes(id)) return;
  try { localStorage.setItem(END_KEY, JSON.stringify([...got, id])); } catch { /* 存储不可用 */ }
}

export interface AutoSave { label: string; at: number; state: GameState }
export function readAutosaves(): AutoSave[] {
  try {
    const v = JSON.parse(localStorage.getItem(AUTO_KEY) ?? '[]') as AutoSave[];
    return Array.isArray(v)
      ? v.map((x) => {
          const st = migrateSave(x?.state);
          return st ? { ...x, state: st } : null;
        }).filter((x): x is AutoSave => x !== null)
      : [];
  } catch {
    return [];
  }
}
export function pushAutosave(s: GameState, manual = false): void {
  const head = s.members.find((m) => m.id === s.headId);
  const item: AutoSave = { label: `${manual ? '手动' : '自动'} · ${s.familyName}家 ${yearName(s.year)} · 第${s.gen}代 ${head?.name ?? ''}`, at: Date.now(), state: s };
  const list = [item, ...readAutosaves()].slice(0, 6);
  for (let n = list.length; n > 0; n--) {
    try {
      localStorage.setItem(AUTO_KEY, JSON.stringify(list.slice(0, n)));
      return;
    } catch { /* 空间不够就少存几个 */ }
  }
}
