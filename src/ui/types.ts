import type { GameState } from '../engine/types';
export type Run = (fn: (g: GameState) => string | void) => void;
export type Modal = null | 'match' | 'adopt' | 'career' | `kin:${string}` | `out:${string}` | `nb:${string}`;
export type Tab = 'home' | 'neighbors' | 'market' | 'tree' | 'book' | 'assets';
