import { newGame as start } from '../src/engine/game';
import type { GameState, Sex } from '../src/engine/types';

/** 近代部分的测试从 1840 年开局；从公元元年起的整局另在 ancient.test.ts 里测 */
export const newGame = (seed: number, sex: Sex, familyName?: string): GameState => start(seed, sex, familyName, 1840);
