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
  /** 仅主角（当家人）使用正式立绘；其余角色使用多样式 SVG 占位 */
  usePortrait?: boolean;
  /** 用于稳定生成不同配色/样式的种子 */
  seed?: string | number;
  /** 占位图显示的姓氏/字印（默认取 name 首字） */
  monogram?: string;
}

const CARD_PALETTES = [
  { bg: '#e8dcc8', band: '#c9b08c', ink: '#4a3728', accent: '#9e5a3c', soft: '#f6efe2' }, // 暖赭
  { bg: '#dbe3d6', band: '#a5b89e', ink: '#2d3f2e', accent: '#5a7d58', soft: '#eef4ea' }, // 竹青
  { bg: '#d9dfe6', band: '#9eadbc', ink: '#2a3846', accent: '#4b6c88', soft: '#edf2f6' }, // 靛灰
  { bg: '#ebe0cf', band: '#d2b483', ink: '#4d3a1f', accent: '#b37a32', soft: '#f8f2e7' }, // 秋杏
  { bg: '#e3d9dd', band: '#b9a1aa', ink: '#422c35', accent: '#8c5368', soft: '#f4edf0' }, // 藕荷
  { bg: '#d9e3e2', band: '#9cb7b4', ink: '#263d3b', accent: '#41736e', soft: '#ecf3f2' }, // 黛绿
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
 * 角色立绘框：
 * - usePortrait=true（主角/当家人）：使用正式高清立绘
 * - usePortrait=false（其余角色）：按种子渲染多种风格的清爽 SVG 占位（无违和五官简笔画）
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
  const src = usePortrait ? portraitUrlOf(slot) : null;
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);

  const h = hashSeed(seed ?? name ?? `${sex}-${age}-${year}`);
  const pal = CARD_PALETTES[h % CARD_PALETTES.length];
  const styleKind = h % 4; // 4 种不同构图的 SVG 占位样式
  const ch = (monogram ?? name?.slice(0, 1) ?? (sex === 'm' ? '男' : '女')).slice(0, 1);
  const showImg = !!src && !failed;
  const roleTag = age < 12 ? '幼' : age < 18 ? '少' : age >= 60 ? '长' : sex === 'f' ? '女' : '男';

  return (
    <figure
      className={`pf-frame pf-${size} ${showImg ? `pf-stage-${slot.stage}` : 'pf-placeholder'} ${dead ? 'pf-dead' : ''}`}
      title={`${name ? `${name} · ` : ''}${slot.eraLabel} · ${slot.stageLabel}${usePortrait ? '' : '（成为当家后解锁立绘）'}`}
      data-portrait-slot={slot.id}
      data-portrait-mode={showImg ? 'image' : `svg-${styleKind}`}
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
            aria-label={name ? `${name}的头像占位` : `${slot.eraLabel}${slot.stageLabel}头像占位`}
          >
            {/* 底色 */}
            <rect width="120" height="150" fill={pal.bg} />

            {/* 样式 0：月窗剪影 + 姓氏小印 */}
            {styleKind === 0 && (
              <>
                <circle cx="60" cy="64" r="42" fill={pal.soft} stroke={pal.band} strokeWidth="3" />
                <path d="M26 150 C28 118, 42 104, 60 104 C78 104, 92 118, 94 150 Z" fill={pal.ink} opacity="0.88" />
                <circle cx="60" cy="62" r="19" fill={pal.ink} opacity="0.88" />
                {sex === 'f' && <circle cx="60" cy="40" r="8" fill={pal.ink} opacity="0.88" />}
                {age >= 60 && <path d="M46 54 Q60 44 74 54" fill="none" stroke={pal.soft} strokeWidth="3" opacity="0.7" />}
                <rect x="86" y="14" width="22" height="22" rx="4" fill={pal.accent} />
                <text x="97" y="30" textAnchor="middle" fill="#fffaf0" fontSize="13" fontWeight="700">{ch}</text>
              </>
            )}

            {/* 样式 1：典雅字印卡（姓氏大字 + 窗格角标） */}
            {styleKind === 1 && (
              <>
                <rect x="10" y="10" width="100" height="130" rx="8" fill={pal.soft} stroke={pal.band} strokeWidth="3" />
                <rect x="16" y="16" width="88" height="118" rx="5" fill="none" stroke={pal.accent} strokeWidth="1.5" strokeDasharray="4 3" opacity="0.7" />
                <circle cx="60" cy="66" r="30" fill={pal.accent} opacity="0.14" />
                <text x="60" y="84" textAnchor="middle" fill={pal.ink} fontSize="50" fontWeight="700">{ch}</text>
                <rect x="34" y="106" width="52" height="18" rx="9" fill={pal.band} />
                <text x="60" y="119" textAnchor="middle" fill={pal.ink} fontSize="11" fontWeight="700">{slot.stageLabel} · {roleTag}</text>
              </>
            )}

            {/* 样式 2：庭院拱门极简剪影 */}
            {styleKind === 2 && (
              <>
                <path d="M16 150 L16 62 A44 44 0 0 1 104 62 L104 150 Z" fill={pal.soft} stroke={pal.band} strokeWidth="3" />
                <path d="M22 150 C25 114, 40 99, 60 99 C80 99, 95 114, 98 150 Z" fill={pal.accent} opacity="0.9" />
                <path d="M48 99 L60 112 L72 99" fill="none" stroke={pal.soft} strokeWidth="3" strokeLinecap="round" />
                <circle cx="60" cy="66" r="18" fill={pal.ink} opacity="0.86" />
                {sex === 'f' && <path d="M42 64 C42 46, 78 46, 78 64 L82 88 L72 82 L60 80 L48 82 L38 88 Z" fill={pal.ink} opacity="0.8" />}
                <rect x="14" y="12" width="22" height="22" rx="11" fill={pal.ink} />
                <text x="25" y="27" textAnchor="middle" fill={pal.soft} fontSize="12" fontWeight="700">{ch}</text>
              </>
            )}

            {/* 样式 3：山水祥云纹章 + 姓名首字 */}
            {styleKind === 3 && (
              <>
                <rect width="120" height="150" fill={pal.soft} />
                <circle cx="88" cy="34" r="16" fill={pal.accent} opacity="0.26" />
                <path d="M0 112 Q32 82 64 108 T120 100 L120 150 L0 150 Z" fill={pal.band} opacity="0.85" />
                <path d="M0 128 Q40 104 82 126 T120 122 L120 150 L0 150 Z" fill={pal.ink} opacity="0.72" />
                <circle cx="60" cy="62" r="28" fill={pal.accent} stroke={pal.soft} strokeWidth="4" />
                <text x="60" y="73" textAnchor="middle" fill="#fffaf0" fontSize="30" fontWeight="700">{ch}</text>
                <text x="60" y="140" textAnchor="middle" fill={pal.soft} fontSize="11" fontWeight="700">{slot.stageLabel}</text>
              </>
            )}
          </svg>
        )}
      </div>
      {showBadge && (
        <figcaption className="pf-badge">
          <span>{slot.stageLabel}</span>
          <small>{usePortrait ? slot.eraLabel : roleTag}</small>
        </figcaption>
      )}
    </figure>
  );
}
