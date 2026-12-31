import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameState } from '../engine/types';
import { choose, curCard, endPlan } from '../engine/game';
import { END_YEAR } from '../engine/world';
import { pickOption } from '../engine/bot';
import { SAVE_KEY } from './format';
import { setMuted, sfx, startMusic, stopMusic } from './sound';
import { loadSettings, saveSettings, pushAutosave } from './settings';
import type { Settings } from './settings';
import type { Modal } from './types';

function load(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    return s && s.v === 1 ? s : null;
  } catch {
    return null;
  }
}

/** 游戏状态与流程：存档、设置、音效、自动过年、快进 */
export function useGame(modal: Modal) {
  const [s, setS] = useState<GameState | null>(null);
  const [toast, setToast] = useState('');
  const [saved] = useState(() => load());
  const [cfg, setCfg] = useState<Settings>(() => loadSettings());
  const yearRef = useRef(1840);
  yearRef.current = s?.year ?? 1840;

  const run = useCallback((fn: (g: GameState) => string | void) => {
    setS((cur) => {
      if (!cur) return cur;
      const g = structuredClone(cur);
      const msg = fn(g);
      if (msg) setToast(msg);
      return g;
    });
  }, []);

  useEffect(() => {
    if (!s) return;
    if (s.phase === 'plan' || s.phase === 'over' || s.phase === 'succession') {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(s));
      } catch {
        setToast('存档失败：浏览器存储不可用');
      }
    }
  }, [s]);

  // 设置：音效、音乐、字号、减弱动效
  useEffect(() => {
    saveSettings(cfg);
    setMuted(!cfg.sound);
    document.documentElement.style.fontSize = `${cfg.font}px`;
    document.documentElement.classList.toggle('reduce', cfg.reduce);
    if (cfg.music && cfg.sound) startMusic(() => yearRef.current);
    else stopMusic();
    return () => stopMusic();
  }, [cfg]);

  // 大事年、交班年自动存档
  const lastAuto = useRef(0);
  useEffect(() => {
    if (!s || s.phase !== 'plan') return;
    const big = s.handover?.year === s.year || s.ledger.some((l) => l.big && l.year === s.year - 1 && /时代|成了亲|出生|交给/.test(l.text));
    if (big && lastAuto.current !== s.year) {
      lastAuto.current = s.year;
      pushAutosave(s);
    }
  }, [s]);

  // 年终音效
  const lastYear = useRef(0);
  useEffect(() => {
    if (!s || !s.report || lastYear.current === s.report.year) return;
    lastYear.current = s.report.year;
    if (s.report.deaths.length) sfx('death', s.year);
    else if (s.report.births.length) sfx('birth', s.year);
    else sfx('year', s.year);
  }, [s]);

  // 自动过年：普通年 1x 约 6 秒、2x 约 3 秒；普通事件卡自动替你选，大事停表
  useEffect(() => {
    if (!s || !cfg.auto || modal) return;
    const busy = (s.handover && s.handover.year === s.year) || (s.pics?.length ?? 0) > 0;
    if (busy) return;
    const cur = curCard(s);
    const wait = (cfg.speed === 2 ? 1 : 2) * (s.phase === 'cards' ? 1600 : 1400);
    if (s.phase === 'plan') {
      const t = setTimeout(() => run((g) => { if (g.phase === 'plan') endPlan(g); }), wait);
      return () => clearTimeout(t);
    }
    if (s.phase === 'cards' && cur && !cur.big && cur.kind !== 'echo') {
      const t = setTimeout(() => run((g) => { const c = curCard(g); if (c && !c.big) choose(g, pickOption(g, c.options)); }), wait);
      return () => clearTimeout(t);
    }
  }, [s, cfg.auto, cfg.speed, modal, run]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3600);
    return () => clearTimeout(t);
  }, [toast]);


  const fastForward = (): void =>
    run((g) => {
      let n = 0;
      let msg = '';
      while (g.phase === 'plan' && n < 30 && g.year <= END_YEAR) {
        const y0 = g.year;
        endPlan(g);
        while ((g.phase as string) === 'cards') {
          const c = curCard(g);
          if (!c) break;
          if (c.big) break;
          choose(g, pickOption(g, c.options));
        }
        n += 1;
        if (g.phase !== 'plan') break;
        if (g.report && (g.report.births.length || g.report.deaths.length)) break;
        void y0;
      }
      if ((g.phase as string) === 'cards') msg = `快进到${g.year}年的大事。`;
      else if (n > 0) msg = `快进了 ${n} 年。`;
      return msg;
    });


  return { s, setS, run, toast, setToast, cfg, setCfg, saved, fastForward };
}
