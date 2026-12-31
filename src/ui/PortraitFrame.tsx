import { useEffect, useState } from 'react';
import type { Sex } from '../engine/types';
import { portraitUrlOf, resolvePortraitSlot } from './portraitManifest';
import { eraBucketOf } from '../engine/life';
import './portrait.css';

interface PortraitFrameProps {
  sex: Sex;
  age: number;
  year: number;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  dead?: boolean;
  showBadge?: boolean;
  /** 仅主角（当家人）使用正式立绘；其余角色使用统一风格 SVG 占位 */
  usePortrait?: boolean;
  /** 用于稳定分配服饰色系的种子 */
  seed?: string | number;
  /** 占位图角落姓氏小印（默认取 name 首字） */
  monogram?: string;
}

export type SvgAgeStage = 'child' | 'youth' | 'adult' | 'middle' | 'elder';

const SVG_STAGE_LABEL: Record<SvgAgeStage, string> = {
  child: '儿童',
  youth: '青年',
  adult: '成年',
  middle: '中年',
  elder: '老年',
};

function svgAgeStageOf(age: number): SvgAgeStage {
  if (age < 12) return 'child';
  if (age < 25) return 'youth';
  if (age < 40) return 'adult';
  if (age < 60) return 'middle';
  return 'elder';
}

const GARMENT_PALETTES = [
  { cloth: '#6f5242', trim: '#d9c1a0', bg: '#efe4d2', wall: '#d9c6a8', bokeh: '#fff8e8' }, // 暖褐
  { cloth: '#4c6654', trim: '#cfd9c6', bg: '#e6eee3', wall: '#c7d3c2', bokeh: '#f4f9f1' }, // 竹青
  { cloth: '#455a6b', trim: '#cfd8df', bg: '#e4eaf0', wall: '#c5d0db', bokeh: '#f3f7fa' }, // 靛蓝
  { cloth: '#7d5f41', trim: '#e6d3b3', bg: '#f1e7d6', wall: '#d8c5a8', bokeh: '#fbf5ea' }, // 赭黄
  { cloth: '#694e5a', trim: '#dfd0d6', bg: '#eee5e9', wall: '#d3c2ca', bokeh: '#faf4f6' }, // 藕褐
  { cloth: '#3f5f5c', trim: '#c7d9d7', bg: '#e3eceb', wall: '#c2d3d1', bokeh: '#f2f7f6' }, // 黛青
];

function hashSeed(input: string | number): number {
  const s = String(input);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * 统一风格的 SVG 半身立绘占位：
 * - 同一构图、同一线条粗细、同一暖日庭院散景背景
 * - 清晰区分 男女 × 五个年龄段（儿童 / 青年 / 成年 / 中年 / 老年）
 * - 服饰色系按 seed 微调，角落配姓氏小印方便辨识
 */
function UnifiedSvgPortrait({
  sex,
  stage,
  era,
  pal,
  ch,
}: {
  sex: Sex;
  stage: SvgAgeStage;
  era: string;
  pal: (typeof GARMENT_PALETTES)[number];
  ch: string;
}) {
  const ink = '#2d231d';
  const skin = stage === 'elder' ? '#e7d0bc' : '#efd5be';
  const skinShadow = '#dfbda1';
  const hair = stage === 'elder' ? '#8c8780' : stage === 'middle' ? '#3a3430' : '#261f1b';
  const hairHi = stage === 'elder' ? '#b8b3ac' : '#4a413b';

  // 年龄段比例（头径、肩宽、头部位置、颈宽）
  const metrics: Record<SvgAgeStage, { headY: number; rx: number; ry: number; shL: number; shR: number; shY: number; neckW: number }> = {
    child:  { headY: 70, rx: 19, ry: 20, shL: 28, shR: 92, shY: 112, neckW: 6 },
    youth:  { headY: 62, rx: 18, ry: 22, shL: 21, shR: 99, shY: 106, neckW: 7.5 },
    adult:  { headY: 60, rx: 19, ry: 23, shL: 16, shR: 104, shY: 104, neckW: 8.5 },
    middle: { headY: 60, rx: 20, ry: 23, shL: 13, shR: 107, shY: 103, neckW: 9.5 },
    elder:  { headY: 63, rx: 19.5, ry: 22, shL: 17, shR: 103, shY: 108, neckW: 8.5 },
  };
  const m = metrics[stage];
  const neckTop = m.headY + m.ry - 4;
  const neckBot = m.shY + 8;

  return (
    <g>
      {/* 统一暖日庭院散景背景 */}
      <rect width="120" height="150" fill={pal.bg} />
      <rect x="0" y="34" width="120" height="116" fill={pal.wall} opacity="0.45" />
      <circle cx="24" cy="30" r="18" fill={pal.bokeh} opacity="0.72" />
      <circle cx="96" cy="40" r="22" fill={pal.bokeh} opacity="0.48" />
      <circle cx="16" cy="96" r="14" fill={pal.wall} opacity="0.35" />
      <line x1="0" y1="34" x2="120" y2="34" stroke={pal.wall} strokeWidth="2" opacity="0.6" />

      {/* 后发（女） */}
      {sex === 'f' && stage === 'child' && (
        <g fill={hair} stroke={ink} strokeWidth="2" strokeLinejoin="round">
          <circle cx={60 - m.rx - 3} cy={m.headY - 12} r="8" />
          <circle cx={60 + m.rx + 3} cy={m.headY - 12} r="8" />
          <circle cx={60 - m.rx - 3} cy={m.headY - 12} r="2.2" fill={pal.trim} stroke="none" />
          <circle cx={60 + m.rx + 3} cy={m.headY - 12} r="2.2" fill={pal.trim} stroke="none" />
        </g>
      )}
      {sex === 'f' && stage === 'youth' && (
        <path
          d={`M${60 - m.rx - 2} ${m.headY - 2} C${60 - m.rx - 6} ${m.headY + 26}, ${60 - m.rx - 2} ${m.headY + 38}, ${60 - m.rx + 6} ${m.headY + 42} L${60 + m.rx - 6} ${m.headY + 42} C${60 + m.rx + 2} ${m.headY + 38}, ${60 + m.rx + 6} ${m.headY + 26}, ${60 + m.rx + 2} ${m.headY - 2} Z`}
          fill={hair}
          stroke={ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {sex === 'f' && (stage === 'adult' || stage === 'middle' || stage === 'elder') && (
        <g fill={hair} stroke={ink} strokeWidth="2">
          <ellipse cx="60" cy={m.headY - m.ry + 1} rx={stage === 'elder' ? 11 : 12.5} ry={stage === 'elder' ? 7.5 : 8.5} />
          {stage !== 'middle' && (
            <line x1="49" y1={m.headY - m.ry + 2} x2="73" y2={m.headY - m.ry - 3} stroke={pal.trim} strokeWidth="2.4" strokeLinecap="round" />
          )}
        </g>
      )}

      {/* 清代男子长辫（后侧） */}
      {sex === 'm' && era === 'qing' && stage !== 'elder' && (
        <path
          d={`M${60 + m.rx - 1} ${m.headY + 6} C${60 + m.rx + 6} ${m.headY + 20}, ${60 + m.rx + 5} ${m.headY + 34}, ${60 + m.rx + 1} ${m.headY + 44}`}
          fill="none"
          stroke={hair}
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}

      {/* 古代男子束发：头顶的发髻 */}
      {sex === 'm' && era === 'ancient' && stage !== 'child' && (
        <g fill={hair} stroke={ink} strokeWidth="2">
          <ellipse cx="60" cy={m.headY - m.ry - 4} rx="7.5" ry="7" />
          <rect x="54" y={m.headY - m.ry - 1} width="12" height="3.4" rx="1.6" fill={pal.trim} strokeWidth="1.2" />
        </g>
      )}

      {/* 颈部 */}
      <path
        d={`M${60 - m.neckW} ${neckTop} L${60 + m.neckW} ${neckTop} L${60 + m.neckW + 2} ${neckBot} L${60 - m.neckW - 2} ${neckBot} Z`}
        fill={skin}
        stroke={ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <ellipse cx="60" cy={neckTop + 3} rx={m.neckW} ry="3.2" fill={skinShadow} opacity="0.65" />

      {/* 肩部与服饰 */}
      <path
        d={`M${m.shL - 8} 150 C${m.shL - 4} ${m.shY + 14}, ${m.shL + 10} ${m.shY}, ${60 - m.neckW - 2} ${m.shY - 2} L${60 + m.neckW + 2} ${m.shY - 2} C${m.shR - 10} ${m.shY}, ${m.shR + 4} ${m.shY + 14}, ${m.shR + 8} 150 Z`}
        fill={pal.cloth}
        stroke={ink}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* 衣领细节（按年代微调，保持统一线条） */}
      {era === 'qing' && (
        <g stroke={pal.trim} strokeWidth="2.2" fill="none" strokeLinecap="round">
          <path d={`M${60 - m.neckW - 1} ${m.shY} L60 ${m.shY + 10} L${60 + m.neckW + 1} ${m.shY}`} />
          <path d={`M60 ${m.shY + 10} L76 ${m.shY + 28} L82 150`} />
        </g>
      )}
      {era === 'ancient' && (
        <g fill="none" strokeLinecap="round">
          <path d={`M${60 + m.neckW + 2} ${m.shY - 2} L${60 - 14} ${m.shY + 34}`} stroke={pal.trim} strokeWidth="6" />
          <path d={`M${60 - m.neckW - 2} ${m.shY - 2} L${60 + 16} ${m.shY + 36}`} stroke={pal.trim} strokeWidth="6" />
          <path d={`M${60 - m.neckW - 5} ${m.shY} L${60 + 13} ${m.shY + 38}`} stroke={ink} strokeWidth="1.2" />
        </g>
      )}
      {era === 'republic' && (
        <g stroke={pal.trim} strokeWidth="2" fill="none" strokeLinecap="round">
          <path d={`M${60 - m.neckW - 2} ${m.shY} L60 ${m.shY + 13} L${60 + m.neckW + 2} ${m.shY}`} />
          <line x1="60" y1={m.shY + 13} x2="60" y2="150" />
        </g>
      )}
      {(era === 'midcentury' || era === 'contemporary') && (
        <g stroke={pal.trim} strokeWidth="2" fill="none" strokeLinejoin="round">
          <path d={`M${60 - m.neckW - 2} ${m.shY - 1} L${60 - 11} ${m.shY + 14} L60 ${m.shY + 9} L${60 + 11} ${m.shY + 14} L${60 + m.neckW + 2} ${m.shY - 1}`} />
          <line x1="60" y1={m.shY + 9} x2="60" y2="150" opacity="0.65" />
        </g>
      )}

      {/* 头部轮廓（无违和五官简笔画，保持统一清爽） */}
      <ellipse cx={60 - m.rx} cy={m.headY + 2} rx="3.8" ry="6" fill={skin} stroke={ink} strokeWidth="1.8" />
      <ellipse cx={60 + m.rx} cy={m.headY + 2} rx="3.8" ry="6" fill={skin} stroke={ink} strokeWidth="1.8" />
      <ellipse cx="60" cy={m.headY} rx={m.rx} ry={m.ry} fill={skin} stroke={ink} strokeWidth="2.2" />

      {/* 柔和腮红/面颊光影 */}
      <ellipse cx={60 - m.rx * 0.45} cy={m.headY + 6} rx="4" ry="2" fill="#e59a84" opacity={stage === 'child' ? 0.36 : 0.22} />
      <ellipse cx={60 + m.rx * 0.45} cy={m.headY + 6} rx="4" ry="2" fill="#e59a84" opacity={stage === 'child' ? 0.36 : 0.22} />

      {/* 前发（男 / 女 × 5 年龄段） */}
      {sex === 'm' && era === 'qing' ? (
        <path
          d={`M${60 - m.rx} ${m.headY - 4} C${60 - m.rx} ${m.headY - m.ry - 2}, ${60 + m.rx} ${m.headY - m.ry - 2}, ${60 + m.rx} ${m.headY - 4} C${60 + m.rx - 4} ${m.headY - 16}, ${60 - m.rx + 4} ${m.headY - 16}, ${60 - m.rx} ${m.headY - 4} Z`}
          fill={hair}
          opacity="0.32"
        />
      ) : sex === 'm' ? (
        <path
          d={
            stage === 'child'
              ? `M${60 - m.rx - 1} ${m.headY - 2} C${60 - m.rx - 2} ${m.headY - m.ry - 6}, ${60 + m.rx + 2} ${m.headY - m.ry - 6}, ${60 + m.rx + 1} ${m.headY - 2} C${60 + 10} ${m.headY - 11}, ${60 - 6} ${m.headY - 9}, ${60 - m.rx - 1} ${m.headY - 2} Z`
              : stage === 'elder'
                ? `M${60 - m.rx} ${m.headY - 3} C${60 - m.rx - 1} ${m.headY - m.ry - 3}, ${60 + m.rx + 1} ${m.headY - m.ry - 3}, ${60 + m.rx} ${m.headY - 3} C${60 + 12} ${m.headY - 14}, ${60 - 12} ${m.headY - 14}, ${60 - m.rx} ${m.headY - 3} Z`
                : `M${60 - m.rx - 1} ${m.headY - 3} C${60 - m.rx - 2} ${m.headY - m.ry - 5}, ${60 + m.rx + 2} ${m.headY - m.ry - 5}, ${60 + m.rx + 1} ${m.headY - 3} C${60 + 8} ${m.headY - 14}, ${60 - 10} ${m.headY - 10}, ${60 - m.rx - 1} ${m.headY - 3} Z`
          }
          fill={hair}
          stroke={ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d={
            stage === 'child'
              ? `M${60 - m.rx - 1} ${m.headY - 1} C${60 - m.rx - 2} ${m.headY - m.ry - 4}, ${60 + m.rx + 2} ${m.headY - m.ry - 4}, ${60 + m.rx + 1} ${m.headY - 1} C${60 + 10} ${m.headY - 10}, 60 ${m.headY - 13}, ${60 - 10} ${m.headY - 10} Z`
              : `M${60 - m.rx - 1} ${m.headY - 1} C${60 - m.rx - 2} ${m.headY - m.ry - 5}, ${60 + m.rx + 2} ${m.headY - m.ry - 5}, ${60 + m.rx + 1} ${m.headY - 1} C${60 + 11} ${m.headY - 12}, 60 ${m.headY - 15}, ${60 - 11} ${m.headY - 12} Z`
          }
          fill={hair}
          stroke={ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}

      {/* 头发高光弧线 */}
      <path
        d={`M${60 - 9} ${m.headY - m.ry + 6} Q60 ${m.headY - m.ry + 3} ${60 + 9} ${m.headY - m.ry + 6}`}
        fill="none"
        stroke={hairHi}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* 中年鬓角微霜 */}
      {stage === 'middle' && (
        <>
          <line x1={60 - m.rx + 1} y1={m.headY - 4} x2={60 - m.rx + 1} y2={m.headY + 3} stroke="#b8b3ac" strokeWidth="2.5" strokeLinecap="round" />
          <line x1={60 + m.rx - 1} y1={m.headY - 4} x2={60 + m.rx - 1} y2={m.headY + 3} stroke="#b8b3ac" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}

      {/* 老年男子温和胡须剪影 */}
      {sex === 'm' && stage === 'elder' && (
        <path
          d={`M${60 - 10} ${m.headY + 11} Q60 ${m.headY + 16} ${60 + 10} ${m.headY + 11} C${60 + 8} ${m.headY + 18}, ${60 - 8} ${m.headY + 18}, ${60 - 10} ${m.headY + 11} Z`}
          fill={hair}
          opacity="0.82"
        />
      )}

      {/* 角落姓氏小印（统一位置与尺寸，方便辨认角色） */}
      <rect x="88" y="10" width="22" height="22" rx="5" fill={pal.cloth} stroke={pal.trim} strokeWidth="1.5" />
      <text x="99" y="26" textAnchor="middle" fill={pal.bokeh} fontSize="13" fontWeight="700">{ch}</text>
    </g>
  );
}

/**
 * 角色立绘框：
 * - usePortrait=true（主角/当家人）：使用正式高清立绘
 * - usePortrait=false（其余角色）：统一风格的暖日半身 SVG 占位（男女 × 儿童/青年/成年/中年/老年）
 */
export function PortraitFrame({
  sex,
  age,
  year,
  name,
  size = 'md',
  dead = false,
  showBadge = false,
  usePortrait = true,
  seed,
  monogram,
}: PortraitFrameProps) {
  const slot = resolvePortraitSlot(sex, age, year);
  const svgStage = svgAgeStageOf(age);
  // 1645 年剃发令以前：束发、交领，不用清代立绘
  const old = year < 1645;
  const eraLabel = eraBucketOf(year).label;
  const src = usePortrait && !old ? portraitUrlOf(slot) : null;
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);

  const h = hashSeed(seed ?? name ?? `${sex}-${age}-${year}`);
  const pal = GARMENT_PALETTES[h % GARMENT_PALETTES.length];
  const ch = (monogram ?? name?.slice(0, 1) ?? (sex === 'm' ? '男' : '女')).slice(0, 1);
  const showImg = !!src && !failed;
  const stageText = SVG_STAGE_LABEL[svgStage];
  const sexText = sex === 'f' ? '女' : '男';

  return (
    <figure
      className={`pf-frame pf-${size} ${showImg ? `pf-stage-${slot.stage}` : 'pf-placeholder'} ${dead ? 'pf-dead' : ''}`}
      title={`${name ? `${name} · ` : ''}${eraLabel} · ${stageText}${usePortrait || old ? '' : '（成为当家后解锁立绘）'}`}
      data-portrait-slot={slot.id}
      data-portrait-mode={showImg ? 'image' : `svg-${sex}-${svgStage}`}
    >
      <div className="pf-inner">
        {showImg ? (
          <img
            className="pf-img"
            src={src}
            alt={name ? `${name}的立绘` : `${eraLabel}${stageText}立绘`}
            loading="lazy"
            onError={() => setFailed(true)}
          />
        ) : (
          <svg
            className="pf-fallback"
            viewBox="0 0 120 150"
            role="img"
            aria-label={name ? `${name}（${sexText}·${stageText}）` : `${eraLabel}${sexText}${stageText}`}
          >
            <UnifiedSvgPortrait sex={sex} stage={svgStage} era={old ? 'ancient' : slot.era} pal={pal} ch={ch} />
          </svg>
        )}
      </div>
      {showBadge && (
        <figcaption className="pf-badge">
          <span>{stageText}</span>
          <small>{usePortrait ? eraLabel : sexText}</small>
        </figcaption>
      )}
    </figure>
  );
}
