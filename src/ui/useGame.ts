import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameState } from '../engine/types';
import { choose, curCard, endPlan, nextMonth } from '../engine/game';
import { AUTO_MS, FF_GEN_YEARS, autoPickable, buildSummary, fastForwardBig, trimPics } from '../engine/flow';
import type { Digest, YearSummary } from '../engine/flow';
import { pickOption } from '../engine/bot';
import { deserializeSave, serializeSave } from '../engine/save';
import { SAVE_KEY } from './format';
import { setMuted, sfx, startMusic, stopMusic } from './sound';
import { loadSettings, saveSettings, pushAutosave, recordEnding } from './settings';
import type { Settings } from './settings';
import type { Modal } from './types';

function load(): GameState | null {
  try {
    return deserializeSave(localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

/** 游戏状态与流程：存档、设置、音效、自动过年、快进 */
export function useGame(modal: Modal) {
  const [s, setS] = useState<GameState | null>(null);
  const [toast, setToast] = useState('');
  const [saved, setSaved] = useState<GameState | null>(() => load());
  const [cfg, setCfg] = useState<Settings>(() => loadSettings());
  const [yearSummary, setYearSummary] = useState<YearSummary | null>(null);
  const [digest, setDigest] = useState<Digest | null>(null);
  const yearRef = useRef(1840);
  yearRef.current = s?.year ?? 1840;
  const sRef = useRef<GameState | null>(null);
  sRef.current = s;
  /** 事件卡/过年的点击锁：选完一张卡后 300ms 内不再接受下一次点击，防止连点跳卡 */
  const lockUntil = useRef(0);
  /** 这一年开始时的状态，年终用来算“这一年”小结 */
  const snap = useRef<GameState | null>(null);
  const lastAuto = useRef(0);
  const lastYear = useRef(0);
  const lastPause = useRef('');

  const clearTransient = useCallback(() => {
    setYearSummary(null);
    setDigest(null);
    setToast('');
    snap.current = null;
    lockUntil.current = 0;
  }, []);

  const startGame = useCallback((g: GameState) => {
    clearTransient();
    lastAuto.current = 0;
    lastYear.current = 0;
    lastPause.current = '';
    setS(g);
    setSaved(g);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [clearTransient]);

  const resetGame = useCallback(() => {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore storage errors
    }
    clearTransient();
    lastAuto.current = 0;
    lastYear.current = 0;
    lastPause.current = '';
    setSaved(null);
    setS(null);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [clearTransient]);

  const run = useCallback((fn: (g: GameState) => string | void) => {
    const phase = sRef.current?.phase;
    if (phase === 'cards') {
      const now = performance.now();
      if (now < lockUntil.current) return;
      lockUntil.current = now + 300;
    }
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
        localStorage.setItem(SAVE_KEY, serializeSave(s));
      } catch {
        setToast('存档失败：浏览器存储不可用');
      }
    }
  }, [s]);

  useEffect(() => {
    if (s?.phase === 'over' && s.ending) recordEnding(s.ending.id);
  }, [s?.phase, s?.ending]);

  // 年终小结：这一年开始时记一份快照，年份 +1 时对比出“这一年”
  useEffect(() => {
    if (!s) {
      snap.current = null;
      return;
    }
    const prev = snap.current;
    if (prev && s.year === prev.year + 1 && s.seed === prev.seed && s.phase !== 'over' && s.phase !== 'cards') {
      setYearSummary(buildSummary(prev, s));
      snap.current = null;
    } else if (prev && (s.year !== prev.year || s.seed !== prev.seed)) {
      snap.current = null;
    }
    if (s.phase === 'plan' && !snap.current) snap.current = s;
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
  useEffect(() => {
    if (!s || s.phase !== 'plan') return;
    const big = s.handover?.year === s.year || s.ledger.some((l) => l.big && l.year === s.year - 1 && /时代|成了亲|出生|交给/.test(l.text));
    if (big && lastAuto.current !== s.year) {
      lastAuto.current = s.year;
      pushAutosave(s);
    }
  }, [s]);

  // 年终音效
  useEffect(() => {
    if (!s || !s.report || lastYear.current === s.report.year) return;
    lastYear.current = s.report.year;
    if (s.report.deaths.length) sfx('death', s.year);
    else if (s.report.births.length) sfx('birth', s.year);
    else sfx('year', s.year);
  }, [s]);

  // 插画节制：同一年最多一张，普通出生不弹
  useEffect(() => {
    if (!s?.pics?.length) return;
    const keep = trimPics(s);
    if (keep.length !== s.pics.length) setS((cur) => (cur ? { ...cur, pics: trimPics(cur) } : cur));
  }, [s]);

  // 自动过年停表的原因：停在要玩家拿主意的地方时给顶栏提示，并响一声
  const pausedWhy = ((): string => {
    if (!s || !cfg.auto) return '';
    if (s.phase === 'succession') return '该交班了，等你选谁当家';
    if (s.phase === 'cards' && curCard(s) && !autoPickable(s)) return '遇到大事，等你拿主意';
    if (s.handover && s.handover.year === s.year && s.phase === 'plan') return '交班后翻过传家簿再继续';
    return '';
  })();
  useEffect(() => {
    if (pausedWhy && lastPause.current !== `${pausedWhy}${s?.year}${s?.stats.cards}`) {
      lastPause.current = `${pausedWhy}${s?.year}${s?.stats.cards}`;
      sfx('bad', s?.year);
      setToast(`自动已暂停：${pausedWhy}`);
    }
    if (!pausedWhy) lastPause.current = '';
  }, [pausedWhy, s?.year, s?.stats.cards]);

  // 自动过年：1x 一年 ≥15 秒、2x ≥7 秒（安排、每张卡、小结卡各自停留）；大事卡、回响、托孤、交班停表
  useEffect(() => {
    if (!s || !cfg.auto || modal || digest) return;
    const busy = (s.handover && s.handover.year === s.year) || (s.pics?.length ?? 0) > 0 || s.phase === 'succession' || s.phase === 'over';
    if (busy) return;
    const ms = AUTO_MS[cfg.speed === 2 ? 2 : 1];
    if (yearSummary) {
      const t = setTimeout(() => setYearSummary(null), ms.summary);
      return () => clearTimeout(t);
    }
    if (s.phase === 'plan') {
      const t = setTimeout(() => run((g) => { if (g.phase === 'plan') endPlan(g); }), ms.plan);
      return () => clearTimeout(t);
    }
    if (autoPickable(s)) {
      const t = setTimeout(() => run((g) => {
        const c = curCard(g);
        if (!c || !autoPickable(g)) return;
        const i = pickOption(g, c.options, true);
        const label = c.options[i]?.label ?? '';
        choose(g, i);
        return `「${c.title}」自动选了：${label}`;
      }), ms.card);
      return () => clearTimeout(t);
    }
  }, [s, cfg.auto, cfg.speed, modal, yearSummary, digest, run]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3600);
    return () => clearTimeout(t);
  }, [toast]);


  /** 快进到下一件大事，最多 5 年；结束后给“这几年”汇总，停在大事卡上时不替玩家选 */
  const forward = (byGen: boolean): void => {
    const cur = sRef.current;
    if (!cur || cur.phase !== 'plan' || yearSummary || digest) return;
    const now = performance.now();
    if (now < lockUntil.current) return;
    lockUntil.current = now + 300;
    const g = structuredClone(cur);
    const d = byGen ? fastForwardBig(g, FF_GEN_YEARS, true) : fastForwardBig(g);
    snap.current = d.pending;
    setS(g);
    if (d.rows.some((r) => !r.stop || r.year !== g.year)) setDigest({ from: d.from, to: d.to, rows: d.rows, reason: d.reason });
    else setToast(d.from === g.year ? `先把眼前这件事办了：${d.reason}。` : `${d.reason}。`);
  };

  const fastForward = (): void => forward(false);
  const fastForwardGen = (): void => forward(true);

  /** 推进一个月（1–12月）；腊月后自动进入年度世事与结算 */
  const advanceMonth = (): void => {
    if (digest) return setDigest(null);
    if (yearSummary) return setYearSummary(null);
    if (sRef.current?.phase === 'plan') run((g) => nextMonth(g));
  };

  /** 一次点击只推进一年：有小结卡就关掉进入新的一年，否则开始过这一年 */
  const advance = (): void => {
    if (digest) return setDigest(null);
    if (yearSummary) return setYearSummary(null);
    if (sRef.current?.phase === 'plan') run((g) => { endPlan(g); });
  };

  const closeSummary = (): void => setYearSummary(null);
  const closeDigest = (): void => setDigest(null);

  return { s, setS, startGame, resetGame, pausedWhy, run, toast, setToast, cfg, setCfg, saved, fastForward, fastForwardGen, advanceMonth, advance, yearSummary, digest, closeSummary, closeDigest };
}
