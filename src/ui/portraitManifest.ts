import type { Sex } from '../engine/types';
import { eraBucketOf, type EraBucket as AnyEra } from '../engine/life';

/** 有立绘的四个时期；清代以前没有画立绘，用束发交领的占位图 */
export type EraBucket = Exclude<AnyEra, 'han' | 'jin' | 'tang' | 'song' | 'ming'>;

export type PortraitStage = 'youth' | 'prime' | 'steward' | 'twilight';

export interface PortraitSlot {
  id: string;
  role: 'head_or_family';
  sex: Sex;
  era: EraBucket;
  eraLabel: string;
  eraYears: string;
  stage: PortraitStage;
  stageLabel: string;
  ageRange: string;
  filename: string;
  width: number;
  height: number;
  promptHint: string;
}

/** 角色立绘统一美术规范（对照用户参考图 1000160234.webp） */
export const PORTRAIT_STYLE_SPEC =
  'clean semi-realistic digital illustration, crisp dark lineart, natural facial proportions, expressive eyes, delicate hair detail, soft warm daylight lighting, bust-and-shoulders framing, subtle era-appropriate courtyard or interior bokeh background, cohesive warm wood/paper color harmony, no text, no watermark';

/**
 * 已就绪的立绘文件名集合（相对于 public/assets/portraits/）。
 * 已启用全部 4 个历史时期 × 男女共 8 张青年（prime, 18–39岁）立绘；
 * 其余 24 个槽位自动回退至内联暖日庭院散景 SVG 占位，避免产生 404 请求。
 */
export const AVAILABLE_PORTRAITS: ReadonlySet<string> = new Set<string>([
  'qing_f_prime.webp',
  'qing_m_prime.webp',
  'republic_f_prime.webp',
  'republic_m_prime.webp',
  'midcentury_f_prime.webp',
  'midcentury_m_prime.webp',
  'contemporary_f_prime.webp',
  'contemporary_m_prime.webp',
]);

const ERA_META: Record<EraBucket, { label: string; years: string; bg: string; attireM: string; attireF: string }> = {
  qing: {
    label: '清末旧岁',
    years: '1840–1911',
    bg: 'traditional grey-tile Chinese courtyard with wooden lattice doors and bamboo bokeh',
    attireM: 'late Qing dark cotton changshan scholar robe with simple cloth buttons',
    attireF: 'late Qing modest embroidered aoqun jacket with neat hair bun and jade pin',
  },
  republic: {
    label: '民国风云',
    years: '1912–1949',
    bg: 'early Republic brick courtyard house with warm sunlight through wooden windows bokeh',
    attireM: 'Republic-era dark wool Zhongshan tunic or clean collared shirt and vest',
    attireF: 'Republic-era tasteful cotton qipao with light knit shawl and soft bob or pinned hair',
  },
  midcentury: {
    label: '建设岁月',
    years: '1950–1978',
    bg: 'mid-century town brick courtyard with bicycles and tree canopy sunlight bokeh',
    attireM: 'classic slate-blue cotton work jacket over crisp white collar shirt',
    attireF: 'neat light blue or cream button-up cotton shirt with braided or short tied hair',
  },
  contemporary: {
    label: '时代新潮',
    years: '1979–2026',
    bg: 'modern sunny residential courtyard with potted greenery and warm timber accents bokeh',
    attireM: 'clean casual dark utility jacket over simple crew-neck tee',
    attireF: 'clean dark casual jacket over fitted black tank top, high ponytail hair detail',
  },
};

const STAGE_META: Record<PortraitStage, { label: string; ageRange: string; ageDesc: string }> = {
  youth: { label: '少年', ageRange: '0–17', ageDesc: 'youthful teenage face, bright curious eyes' },
  prime: { label: '青年', ageRange: '18–39', ageDesc: 'young adult, composed warm slight smile, clear energetic eyes' },
  steward: { label: '壮年', ageRange: '40–59', ageDesc: 'mature middle-aged steward, steady gaze, faint smile lines' },
  twilight: { label: '暮年', ageRange: '60+', ageDesc: 'graceful elder with silver-streaked hair, gentle wise eyes' },
};

const ERAS: readonly EraBucket[] = ['qing', 'republic', 'midcentury', 'contemporary'];
const SEXES: readonly Sex[] = ['f', 'm'];
const STAGES: readonly PortraitStage[] = ['youth', 'prime', 'steward', 'twilight'];

/** 完整 32 槽位角色立绘清单（4 个历史时期 × 2 性别 × 4 年龄段，512×640 4:5 竖构图） */
export const PORTRAIT_MANIFEST: readonly PortraitSlot[] = ERAS.flatMap((era) =>
  SEXES.flatMap((sex) =>
    STAGES.map((stage) => {
      const em = ERA_META[era];
      const sm = STAGE_META[stage];
      const genderWord = sex === 'f' ? 'East Asian woman' : 'East Asian man';
      const attire = sex === 'f' ? em.attireF : em.attireM;
      const filename = `${era}_${sex}_${stage}.webp`;
      return {
        id: `${era}_${sex}_${stage}`,
        role: 'head_or_family' as const,
        sex,
        era,
        eraLabel: em.label,
        eraYears: em.years,
        stage,
        stageLabel: sm.label,
        ageRange: sm.ageRange,
        filename,
        width: 512,
        height: 640,
        promptHint: `${genderWord}, ${sm.ageDesc}, wearing ${attire}, ${em.bg}, ${PORTRAIT_STYLE_SPEC}`,
      };
    }),
  ),
);

const SLOT_BY_ID = new Map(PORTRAIT_MANIFEST.map((s) => [s.id, s]));

export function portraitStageOfAge(age: number): PortraitStage {
  if (age <= 17) return 'youth';
  if (age <= 39) return 'prime';
  if (age <= 59) return 'steward';
  return 'twilight';
}

export function resolvePortraitSlot(sex: Sex, age: number, year: number): PortraitSlot {
  const b = eraBucketOf(year);
  const stage = portraitStageOfAge(age);
  const era = (year < 1645 ? 'qing' : b.id) as EraBucket;
  return SLOT_BY_ID.get(`${era}_${sex}_${stage}`) ?? PORTRAIT_MANIFEST[0];
}

export function portraitUrlOf(slot: PortraitSlot): string | null {
  if (AVAILABLE_PORTRAITS.has(slot.filename)) {
    return `./assets/portraits/${slot.filename}`;
  }
  const fallback = `${slot.era}_${slot.sex}_prime.webp`;
  if (AVAILABLE_PORTRAITS.has(fallback)) {
    return `./assets/portraits/${fallback}`;
  }
  return null;
}
