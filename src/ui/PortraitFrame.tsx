import { useEffect, useState } from 'react';
import type { Sex } from '../engine/types';
import { portraitUrlOf, resolvePortraitSlot } from './portraitManifest';
import './portrait.css';

interface PortraitFrameProps {
  sex: Sex;
  age: number;
  year: number;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  dead?: boolean;
  showBadge?: boolean;
}

const ERA_BOKEH: Record<string, { sky: string; wall: string; leaf: string; glow: string; attire: string; trim: string }> = {
  qing: { sky: '#efe4cf', wall: '#d8c5a3', leaf: '#7d8d6c', glow: '#fff6de', attire: '#3e332c', trim: '#b79667' },
  republic: { sky: '#f1e5d3', wall: '#cfb494', leaf: '#6d8267', glow: '#fff3d4', attire: '#34404a', trim: '#c7a477' },
  midcentury: { sky: '#e6eadf', wall: '#c7c1b3', leaf: '#688062', glow: '#f8f3dc', attire: '#425d70', trim: '#d9d2c2' },
  contemporary: { sky: '#edf0e9', wall: '#d7cfc1', leaf: '#6c8b63', glow: '#fffaf0', attire: '#2b2d30', trim: '#52575e' },
};

/**
 * 角色立绘框：
 * - 外框采用像素双线阶梯边（与游戏世界像素风统一）
 * - 内槽按 4:5 比例预留半写实清线插画立绘（匹配参考图 1000160234.webp）
 * - 未放置立绘文件前，自动渲染暖日庭院散景 + 清线人像轮廓占位，零 404 / 零破图
 */
export function PortraitFrame({ sex, age, year, name, size = 'md', dead = false, showBadge = false }: PortraitFrameProps) {
  const slot = resolvePortraitSlot(sex, age, year);
  const src = portraitUrlOf(slot);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);
  const theme = ERA_BOKEH[slot.era] ?? ERA_BOKEH.contemporary;
  const hair = slot.stage === 'twilight' ? '#7a7772' : '#261e1a';
  const showImg = !!src && !failed;

  return (
    <figure
      className={`pf-frame pf-${size} pf-stage-${slot.stage} ${dead ? 'pf-dead' : ''}`}
      title={`${name ? `${name} · ` : ''}${slot.eraLabel} · ${slot.stageLabel}`}
      data-portrait-slot={slot.id}
    >
      <div className="pf-inner">
        {showImg ? (
          <img
            className="pf-img"
            src={src}
            alt={name ? `${name}的立绘` : `${slot.eraLabel}${slot.stageLabel}立绘`}
            loading="lazy"
            onError={() => setFailed(true)}
          />
        ) : (
          <svg
            className="pf-fallback"
            viewBox="0 0 120 150"
            role="img"
            aria-label={name ? `${name}的立绘占位` : `${slot.eraLabel}${slot.stageLabel}立绘占位`}
          >
            {/* 暖日庭院/室内散景背景 */}
            <rect width="120" height="150" fill={theme.sky} />
            <rect x="0" y="22" width="120" height="128" fill={theme.wall} opacity="0.58" />
            <rect x="10" y="18" width="44" height="68" fill={theme.glow} opacity="0.46" />
            <rect x="68" y="12" width="40" height="84" fill={theme.wall} opacity="0.42" />
            <circle cx="24" cy="36" r="16" fill={theme.glow} opacity="0.55" />
            <circle cx="98" cy="28" r="20" fill={theme.leaf} opacity="0.28" />
            <circle cx="14" cy="96" r="14" fill={theme.leaf} opacity="0.24" />
            <circle cx="106" cy="84" r="18" fill={theme.glow} opacity="0.38" />
            <rect x="0" y="114" width="120" height="36" fill={theme.wall} opacity="0.35" />

            {/* 柔边清线半身轮廓（男女/年龄/发髻微调） */}
            <g stroke="#261b16" strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
              {/* 后发 / 发髻 / 马尾 */}
              {sex === 'f' && slot.stage !== 'twilight' && slot.era === 'contemporary' && (
                <path d="M74 44 C92 42, 98 64, 92 84 C84 82, 76 72, 74 58 Z" fill={hair} />
              )}
              {sex === 'f' && slot.era === 'qing' && (
                <ellipse cx="60" cy="32" rx="14" ry="10" fill={hair} />
              )}
              {sex === 'f' && (slot.era === 'republic' || slot.era === 'midcentury') && (
                <path d="M35 56 C33 78, 36 92, 43 98 L77 98 C84 92, 87 78, 85 56 Z" fill={hair} />
              )}
              {/* 肩颈与服饰 */}
              <path d="M51 87 L69 87 L71 105 L49 105 Z" fill="#efd0b4" />
              <path d="M16 150 C18 118, 34 103, 50 100 L70 100 C86 103, 102 118, 104 150 Z" fill={theme.attire} />
              <path d="M48 101 L60 116 L72 101" fill="none" stroke={theme.trim} strokeWidth="2.2" />
              {slot.era === 'contemporary' && sex === 'f' && (
                <path d="M45 103 L42 150 M75 103 L78 150" fill="none" stroke={theme.trim} strokeWidth="1.6" />
              )}
              {/* 脸型与耳朵 */}
              <ellipse cx="38" cy="64" rx="4" ry="7" fill="#efd0b4" />
              <ellipse cx="82" cy="64" rx="4" ry="7" fill="#efd0b4" />
              <path d="M40 54 C40 36, 80 36, 80 54 C80 74, 71 90, 60 91 C49 90, 40 74, 40 54 Z" fill="#f6dcc3" />
              {/* 柔光高光面颊 */}
              <ellipse cx="48" cy="70" rx="5" ry="2.5" fill="#e8a48c" opacity="0.32" stroke="none" />
              <ellipse cx="72" cy="70" rx="5" ry="2.5" fill="#e8a48c" opacity="0.32" stroke="none" />
              {/* 发际与刘海 */}
              {sex === 'f' ? (
                <path d="M37 58 C36 37, 48 29, 60 29 C73 29, 84 38, 83 58 C78 47, 70 42, 60 44 C50 42, 42 47, 37 58 Z" fill={hair} />
              ) : (
                <path d="M38 56 C37 36, 48 28, 60 28 C73 28, 83 36, 82 56 C77 45, 68 40, 58 41 C49 42, 43 47, 38 56 Z" fill={hair} />
              )}
              {/* 眉眼鼻口（清晰温和） */}
              <path d="M47 58 Q51 56 55 58" fill="none" strokeWidth="1.6" />
              <path d="M65 58 Q69 56 73 58" fill="none" strokeWidth="1.6" />
              <ellipse cx="51" cy="64" rx="2.3" ry="2.6" fill="#261b16" stroke="none" />
              <ellipse cx="69" cy="64" rx="2.3" ry="2.6" fill="#261b16" stroke="none" />
              <circle cx="51.8" cy="63.1" r="0.8" fill="#ffffff" stroke="none" />
              <circle cx="69.8" cy="63.1" r="0.8" fill="#ffffff" stroke="none" />
              <path d="M60 66 L59 73 L61 73" fill="none" stroke="#b6876d" strokeWidth="1.3" />
              <path d="M55 79 Q60 82 65 79" fill="none" stroke="#a66457" strokeWidth="1.5" />
            </g>
          </svg>
        )}
      </div>
      {showBadge && (
        <figcaption className="pf-badge">
          <span>{slot.stageLabel}</span>
          <small>{slot.eraLabel}</small>
        </figcaption>
      )}
    </figure>
  );
}
