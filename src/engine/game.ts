import { bodyRisk, deathChance } from './mortality';
import { heirSound, heirloomValue, noteHeir, passHeirlooms, settleHeirlooms } from './heirloom';
import { ageAffairs, affairHealth } from './affairlife';
import { AIM_TEXT, aimOpen, growKid, homeKids, turnChance, tutorGain, type Kid } from './growth';
export { bodyRisk, deathChance };
import { careFee, lostMums, natAge, natBond, readyNatural, schoolFee, settleNaturals } from './natural';
import { kinTitle } from './relations';
import { elderOf, fetchable, graveCost, GRAVE_GAP, kidsHere, leaveTown, MOVE_AP, MOVE_GAP, moveCost, PLACES, repAt, sendCost, settleTowns, townAt, townsOf, traitHere, travelCost } from './town';
import { fillStreet, folkById, loveOf, folkAge, folkFor, knownAffair, leaveFolk, makeMatch, matchFor, meddle, overhear, rolesFor, settleStreet } from './street';
import { troubled } from './cards_peril';
import { AFFAIR_AGE, AFFAIR_SERVANTS, AFFAIR_START, AFFAIR_MAX, affairCost, affairHouse, affairKids, hiddenKin, tieTitle, WIFE_TIMES, askOf, noteAffair, taughtKid, type AskKind, affairOf, affairsOf, affairOpen, claimant, fosterFor, housePriceOf, leakChance, naturalsOf, newAffair, PICK_AGE, pickPrice, TEMPERS, pruneTies, TIE_COST, TIE_NAME, tieKind, tieBar, bloodFor, sonFor, tieBreak, tieChild, tieHouseCost, tieLeak, tieMover, tieOf, tiesOf, tieUpkeep, widowFor } from './affair';
import { addBond, bondBirth, FLAWS, keepRate, mendChance, SICKLY, suitTraits } from './flaws';
import { leaveVow, offerVows, settleVow, takeVow } from './vows';
import { stampFeats } from './feats';
import { closeReign, ensureReigns, markOf } from './reign';
import { keepOf, orderOpen } from './orders';
import { aidSum, FAME_COST, fameFade, fameWhy, hushOne, type FameUse } from './fame';
import { GUARD_EDGE, STAFF_IDS, STAFF_MAX, landCap, landFull, shopCap, shopFull, staffName, staffOf, staffOpen, wageBill, wageOf, type StaffId } from './staff';
import { FAMINE, GRAIN_CAP, GRAIN_LOT, GRAIN_ROT, HARVEST, foodCost, grainPar, grainPrice, harvestOf, harvestOn, landYield, taxOf } from './harvest';
import { bribeBad, BRIBE_OK, POST_MAX, bribeCost, degLv, examChance, examFee, examFit, examShut, examTier, examYear, fallChance, nextExam, postName, postOf, postPay, recommendEra, riseChance, tierName } from './exam';
import { canDo, gateOf, jobNeed, openJobs, rankOf, rankOn, rankWeight, settleRank } from './rank';
import { BETS, HOOKED, POX, banned, betOf, funCost, funName, funOpen, poxChance, wornNote, type FunId } from './fun';
import { WORK_IDS, workCost, workLv, workName, workOpen, workUpkeep, workWhy, type WorkId } from './works';
import { CLASS_LIST, JOB_HEIR, jobClass, oldWords, type JobClass } from './ancient';
import type { Card, Flag, Fx, GameState, Luck, Member, Neighbor, OldBook, Opt, Orphan, Origin, Sex, Suitor, TalentKey, Talents, Natural, Affair, AffairPick, NbFolk, Tie } from './types';
import { TALENT_NAME } from './types';
import { chance, clamp, pick, ri, rnd, weighted } from './rng';
import { descendants, withKinCache } from './cards_era';
import { CARDS, cardById } from './events';
import {
  SCHOLAR_HOUSES, ENDING_DEFS, END_YEAR, FALLBACK_JOB, HEIRLOOMS, JOBS, MODERN_YEAR, START_YEAR, yearName, STYLES, eraOf, houseFor, jobById, jobLevel, jobOpen, jobsFor, styleDef, TRAITS,
} from './world';
import {
  actor, ageOf, alive, byId, clampHealth, factor, genName, hasFlag, head, home, kidsOf, landMult, makeMember, minors, moneyText, placeOf, randomSurname, spouseOf, spouseSurname, startOf, talentsFrom, wealth,
} from './state';
import { festivalOfMonth } from './life';

const T_KEYS: TalentKey[] = ['read', 'calc', 'craft', 'social', 'body'];
const LVL_MULT = [0, 0.7, 1, 1.4];
/** 家里未成年孩子到这个数，就不再出领养的事 */
export const ADOPT_CAP = 4;
/** 按月份行动：一年 12 个月，每月 1 点行动 */
export const MONTH_AP = 12;
const hasAdoptOpt = (c: Card): boolean => c.options.some((o) => !!o.fx.adopt);

export function genNeighbors(s: GameState): Neighbor[] {
  const templates = rolesFor(s.year).map(([role, desc]) => ({ role, desc }));
  const used = new Set<string>([s.familyName]);
  const out: Neighbor[] = [];
  for (let i = 0; i < 4; i++) {
    let sur = randomSurname(s);
    let tries = 0;
    while (used.has(sur) && tries++ < 12) sur = randomSurname(s);
    used.add(sur);
    const sex: Sex = i % 2 === 0 ? 'm' : 'f';
    const tpl = templates[i % templates.length];
    const call = sex === 'm' ? (i === 0 ? '大伯' : '师傅') : (i === 1 ? '婶子' : '大姐');
    out.push({
      id: `nb_${s.nextId++}`,
      name: `${sur}${call}`,
      familyName: sur,
      role: tpl.role,
      sex,
      age: ri(s, 28, 62),
      relation: ri(s, 42, 62),
      desc: tpl.desc,
      helped: false,
    });
  }
  return out;
}

export function ensureNeighbors(s: GameState): Neighbor[] {
  if (!s.neighbors || s.neighbors.length === 0) s.neighbors = genNeighbors(s);
  return fillStreet(s);
}

export function newGame(seed: number, sex: Sex, familyName?: string, start = START_YEAR): GameState {
  const s = {
    v: 1, seed, rng: seed | 0, familyName: familyName ?? '', year: start, startYear: start, place: '清溪县', month: 1, phase: 'plan', headId: '', regentId: null, gen: 1, members: [], neighbors: [],
    assets: { cash: 12, land: 2, house: '祖宅三间', debt: 0, shops: 0, shopLevel: 1, houseOwned: false, bank: 0 }, rep: 10, heirlooms: [], pawned: [], houseStyles: [], styleCount: {}, favors: [], secrets: [], wishes: [], ledger: [], flags: [],
    ap: MONTH_AP, wantKids: true, queue: [], cur: null, boost: 0, acted: [], handover: null, seen: [], suitors: [], orphans: [], report: null, jobChain: [], nextId: 1,
    marriage: 'none', everMarried: false, debtCrisis: false, adoptedCount: 0, headStartYear: start, heirNote: '', ending: null,
    stats: { yearsPlayed: 0, handovers: 0, echoes: 0, cards: 0 },
  } as GameState;
  if (!s.familyName) s.familyName = randomSurname(s);
  const h = makeMember(s, { sex, name: genName(s, sex, s.familyName), birth: start - 18, talents: talentsFrom(s), job: start < MODERN_YEAR ? (sex === 'f' ? 'zhifu' : 'nongfu') : sex === 'f' ? 'xiuniang' : 'xutu', jobYears: 2 });
  h.talents[pick(s, T_KEYS)] += 1;
  h.talents = clampTalents(h.talents);
  s.members.push(h);
  s.headId = h.id;
  const sibSex: Sex = rnd(s) < 0.5 ? 'm' : 'f';
  const sib = makeMember(s, { sex: sibSex, name: genName(s, sibSex, s.familyName, start - 12), birth: start - ri(s, 9, 13) });
  s.members.push(sib);
  s.neighbors = genNeighbors(s);
  s.secrets.push({ id: 'sec0', text: '祖宅地契少了一角，老人说另外一半在邻居家手里。', revealYear: start + ri(s, 22, 40), revealed: false, gain: { cash: 12, rep: 2 } });
  s.heirlooms.push({ id: 'h_zupu', name: '族谱抄本', from: '祖上', gen: 0, year: start, desc: '一页一页，记着谁是谁的谁。', effect: { rep: 3 } });
  s.goal = rollGoal(s);
  offerVows(s);
  log(s, `${h.name}十八岁，当家了。${s.familyName}家世居${placeOf(s)}，祖宅三间，薄田两亩；家里还有个${ageOf(s, sib)}岁的${sibSex === 'm' ? '弟弟' : '妹妹'}${sib.name}。`, true);
  return s;
}

const clampTalents = (t: Talents): Talents => {
  for (const k of T_KEYS) t[k] = clamp(t[k], 1, 10);
  return t;
};

const PIC_RANK: Record<string, number> = { handover: 5, funeral: 4, wedding: 3, adopt: 2, birth: 1 };
const picRank = (kind: string): number => PIC_RANK[kind] ?? 3;
/** 同一年最多留一张整屏插画，重要的（交班、葬礼）压过琐碎的（出生、领养） */
export const pic = (s: GameState, kind: string, caption: string): void => {
  const list = (s.pics ??= []);
  const same = list.findIndex((p) => p.year === s.year);
  if (same >= 0) {
    if (picRank(list[same].kind) >= picRank(kind)) return;
    list.splice(same, 1);
  }
  list.push({ kind, caption, year: s.year });
  if (list.length > 3) list.splice(0, list.length - 3);
};
const EPOCH_PIC: Record<number, string> = {
  2: 'famine', 23: 'war', 184: 'war', 217: 'famine', 280: 'reunion', 311: 'war', 548: 'war', 607: 'school', 617: 'war', 713: 'newyear', 755: 'war', 880: 'war', 960: 'newyear',
  1127: 'war', 1275: 'war', 1307: 'famine', 1351: 'war', 1370: 'newyear', 1555: 'war', 1641: 'famine', 1644: 'war', 1816: 'famine',
  1840: 'newyear', 1853: 'war', 1872: 'telegraph', 1895: 'railway', 1905: 'school', 1911: 'newyear', 1923: 'photo', 1931: 'famine', 1938: 'war', 1945: 'reunion',
  1952: 'newyear', 1960: 'famine', 1978: 'gaokao', 1984: 'photo', 1992: 'xiahai', 1999: 'demolish', 2001: 'netshop', 2008: 'demolish', 2010: 'netshop', 2020: 'livestream',
};
export const epochPic = (year: number): string | undefined => EPOCH_PIC[year];
export const log = (s: GameState, text: string, big = false, about?: Member): void => {
  s.ledger.push({ year: s.year, text, big, ...(!big && about && kinFar(s, about) ? { far: true } : {}) });
};
/** 在外的远房：不是当家人的父母、手足、侄甥、儿孙，也不是他们的配偶 */
export function kinFar(s: GameState, m: Member): boolean {
  if (!m.away) return false;
  const h = byId(s, s.headId);
  const x = (m.inLaw && byId(s, m.spouseId)) || m;
  if (!h || x.id === h.id || h.parents.includes(x.id) || x.parents.includes(h.id) || x.parents.some((p) => h.parents.includes(p))) return false;
  return !x.parents.some((p) => byId(s, p)?.parents.some((g) => g === h.id || h.parents.includes(g)));
}

// ——— 收入与开支 ———
export function incomeOf(s: GameState, m: Member, isActor: boolean): number {
  const f = factor(s);
  const j = jobById(m.job);
  const bonusPct = incomePct(s);
  if (!j) return isActor ? 3 * f : 0;
  const lvl = jobLevel(m.jobYears);
  const eduBonus = 1 + m.edu * 0.012;
  const base = j.base * LVL_MULT[lvl] * (0.7 + 0.06 * m.talents[j.talent]) * f * eduBonus * postPay(m) * (m.aim === j.talent ? 1.1 : 1);
  return base * (1 + bonusPct + (isActor ? s.boost : 0)) * (isActor ? 1 : 0.4);
}
function incomePct(s: GameState): number {
  let p = 0;
  for (const h of s.heirlooms) if (heirSound(h)) p += (h.effect.incomePct ?? 0) / 100;
  for (const n of s.houseStyles) p += styleDef(n)?.income ?? 0;
  return p;
}
export function livingCost(s: GameState): number {
  const f = factor(s);
  let c = 0;
  for (const m of home(s)) c += ageOf(s, m) >= 16 ? 2.6 : ageOf(s, m) >= 5 ? 1.5 : 0.9;
  const k = s.houseStyles.reduce((a, n) => a + (styleDef(n)?.living ?? 0), 0);
  return (c + 2) * f * (1 + k) * keepRate(spouseOf(s, actor(s)));
}
export const SHOP_LEVEL_NAME = ['', '小门面', '老字号', '大商行'] as const;
export const SHOP_LEVEL_MULT = [0, 1, 1.45, 2.0] as const;

/** 产业多了照看不过来：头 full 份收足租，再往后每添一份多收的越来越少 */
export const effectiveUnits = (n: number, full: number): number => (n <= full ? n : full + Math.sqrt(n - full + 0.25) - 0.5);
/** 田租在全部租入里的那一份，平年的数 */
export function landRent(s: GameState): number {
  return effectiveUnits(s.assets.land, landFull(s)) * (classOfHead(s) === '农' ? 1.3 : 1) * factor(s) * (1 + 0.04 * workLv(s, 'road')) * (traitHere(s, 'land') ? 1.15 : 1);
}
export function rentIncome(s: GameState): number {
  const f = factor(s);
  const lv = Math.max(1, Math.min(3, s.assets.shopLevel ?? 1));
  return landRent(s) + effectiveUnits(s.assets.shops ?? 0, shopFull(s)) * 3.2 * SHOP_LEVEL_MULT[lv] * f * (1 + 0.04 * workLv(s, 'road')) * (traitHere(s, 'shop') ? 1.15 : 1);
}

// ——— 效果 ———
function styleKey(raw: string): string {
  return raw;
}
function bumpStyle(s: GameState, k: string, n = 1): void {
  s.styleCount[styleKey(k)] = (s.styleCount[k] ?? 0) + n;
}
const removeFlagPre = (s: GameState, pre: string): void => {
  s.flags = s.flags.filter((f) => !f.id.startsWith(pre));
};
export function setFlag(s: GameState, id: string): void {
  if (!s.flags.some((f) => f.id === id)) s.flags.push({ id, year: s.year } as Flag);
}
function pickNewJob(s: GameState, m: Member): string {
  const pool = openJobs(s, m);
  const fresh = pool.filter((j) => j.from >= s.year - 25 && s.year >= MODERN_YEAR);
  const list = fresh.length ? fresh : pool;
  // 近代以前多半子承父业，没有营生可承的，十有六七种田
  const folks = s.year < MODERN_YEAR ? m.parents.map((id) => byId(s, id)?.job) : [];
  const old = (id: string): number => (s.year >= MODERN_YEAR ? 1 : folks.includes(id) ? 12 : jobClass(id) === '农' ? 3 : 1);
  return (weighted(s, list, (j) => old(j.id) * (s.year >= MODERN_YEAR && j.from >= s.year - 12 ? 3 : 1) * (0.5 + m.talents[j.talent] / 8)) ?? list[0] ?? FALLBACK_JOB).id;
}
export function applyFx(s: GameState, fx: Fx, who?: Member): void {
  const a = who ?? actor(s);
  const f = factor(s);
  if (fx.unflag) removeFlagPre(s, fx.unflag);
  if (fx.cash) {
    s.assets.cash += fx.cash * f;
    if (s.assets.cash < 0) {
      s.assets.debt += -s.assets.cash;
      s.assets.cash = 0;
    }
  }
  if (fx.health) a.health = clampHealth(a.health + fx.health);
  if (fx.rep) s.rep = clamp(s.rep + fx.rep, 0, 100);
  if (fx.fam) for (const m of home(s)) m.health = clampHealth(m.health + fx.fam);
  if (fx.kid) {
    const ks = minors(s);
    if (ks.length) {
      const k = pick(s, ks);
      const key = pick(s, T_KEYS);
      k.talents[key] = clamp(k.talents[key] + Math.sign(fx.kid), 1, 10);
      if (fx.kid >= 2) k.edu += 1;
    }
  }
  if (fx.talent) a.talents[fx.talent] = clamp(a.talents[fx.talent] + 1, 1, 10);
  if (fx.land) s.assets.land = Math.max(0, s.assets.land + fx.land);
  if (fx.flag) setFlag(s, fx.flag);
  if (fx.favor) s.favors.push({ ...fx.favor, year: s.year });
  if (fx.job) {
    const nj = fx.job === '__new' ? pickNewJob(s, a) : fx.job;
    if (nj !== a.job) {
      a.job = nj;
      a.jobYears = Math.floor(a.jobYears / 4);
    }
  }
  if (fx.adopt) adoptDirect(s, fx.adopt);
  if (fx.affair === 'start') beginAffair(s);
  if (fx.affair === 'end') endAffair(s, affairOf(s));
  if (fx.affair === 'leak') leakAffair(s, affairOf(s));
  if (fx.affair === 'home') { const why = bringWhy(s); aftermath.push(why ? `只是${why}，还得先在外头安置。` : bringIn(s)); }
  if (fx.gift && !concubineWhy(s)) aftermath.push(giftIn(s));
  if (fx.natural) { const n = claimant(s); if (n && fx.natural === 'take') { const m = enrol(s, n); aftermath.push(`取名${m.name}，${ageOf(s, m)}岁，从此是家里的人。`); } else if (n) n.paid = s.year; }
  if (fx.wish) s.wishes.push({ owner: a.id, text: fx.wish, done: false, check: 'write' });
  if (fx.style) bumpStyle(s, fx.style);
  if (fx.lose) {
    s.assets.cash *= 1 - fx.lose;
    s.assets.bank = (s.assets.bank ?? 0) * (1 - fx.lose);
    s.assets.land -= Math.round(s.assets.land * fx.lose * 0.5);
  }
  if (fx.rob) {
    s.assets.cash *= 1 - fx.rob;
    s.assets.grain = Math.floor(grainOf(s) * (1 - fx.rob));
  }
  if (fx.staff) for (const id of STAFF_IDS) if (fx.staff[id]) s.assets.staff = { ...s.assets.staff, [id]: clamp(staffOf(s, id) + fx.staff[id]!, 0, STAFF_MAX[id]) };
  if (fx.toll) reportToll(toll(s, fx.toll));
  if (fx.flee !== undefined) flee(s, fx.flee);
  if (fx.migrate) {
    s.assets.house = '异乡租屋';
    s.assets.houseOwned = false;
    a.job = pickNewJob(s, a);
    a.jobYears = 0;
  }
  if (fx.danger && chance(s, Math.min(0.9, fx.danger * Math.sqrt(bodyRisk(a))))) killMember(s, a, '遭难');
}
/** 这张卡带来的死伤、迁徙，接在选项的结果后面一并告诉玩家 */
let aftermath: string[] = [];
const reportToll = (dead: Member[]): void => {
  if (!dead.length) { aftermath.push('万幸，家里人都活了下来。'); return; }
  const near = dead.filter((m) => !m.away);
  const far = dead.length - near.length;
  aftermath.push(`这一劫，${near.length ? `${near.slice(0, 6).map((m) => m.name).join('、')}${near.length > 6 ? `等 ${near.length} 人` : ''}没能熬过来` : '家里的人都还在'}${far ? `，外头的族人也没了 ${far} 个` : ''}。`);
};
/** 一场大难：老人和孩子最先撑不住，体质好的更扛得住；当家人做兵勇一行的，家里伤亡少些 */
function toll(s: GameState, p: number, why = '死于乱中', spare?: string): Member[] {
  const guard = (classOfHead(s) === '兵' ? 0.7 : 1) * (1 - 0.08 * workLv(s, 'grain')) * (traitHere(s, 'hill') ? 0.7 : 1);
  const dead: Member[] = [];
  for (const m of alive(s)) {
    if (m.id === spare) continue;
    const age = ageOf(s, m);
    const k = age < 5 ? 1.8 : age < 15 ? 1.1 : age >= 60 ? 1.8 : 0.8;
    if (!chance(s, Math.min(0.85, p * k * guard * Math.sqrt(bodyRisk(m)) * (m.id === s.headId ? 0.5 : 1)))) continue;
    killMember(s, m, why);
    dead.push(m);
  }
  if (dead.some((m) => m.id === s.headId)) pic(s, 'funeral', `${yearName(s.year)}，当家人${head(s).name}没能躲过这一劫，享年${ageOf(s, head(s))}岁。`);
  return dead;
}
/** 进门的人（媳妇、女婿）对应的本家人：现在的配偶，或者已故的前一位 */
const bloodOf = (s: GameState, m: Member): Member => {
  if (!m.inLaw) return m;
  const mate = byId(s, m.spouseId);
  return mate && !mate.inLaw ? mate : s.members.find((x) => !x.inLaw && x.spouseId === m.id) ?? m;
};
/**
 * 举族逃难：旧谱封存（只留直系一支），到了新地方从头立谱，迁来的最长一辈是一世祖。
 * 田地、宅子、铺子、存款、当品都带不走，现钱带走三四成，传家宝最多三件。
 */
function flee(s: GameState, p: number, to?: string): void {
  const calm = to !== undefined; // 自己搬走的：不死人，家当变现带走，本家和外头的家都跟着
  const from = placeOf(s);
  closeReign(s); // 前半生记在旧谱里
  // 当家人是嫁进来的，就以配偶这一脉立谱
  const h0 = head(s);
  const base = bloodOf(s, h0);
  const kin = new Set<string>([h0.id, base.id]);
  if (h0.spouseId) kin.add(h0.spouseId);
  const up = new Set<string>();
  const climb = (m: Member): void => m.parents.forEach((id) => { const x = byId(s, id); if (x && !up.has(id)) { up.add(id); climb(x); } });
  climb(base);
  const sib = (m: Member): boolean => !m.inLaw && (base.parents.length ? m.parents.some((x) => base.parents.includes(x)) : m.parents.length === 0 && m.origin === 'birth');
  // 同行的：当家人两口子、兄弟姐妹、他们的儿孙，和还在世的父祖
  for (const m of home(s)) if (sib(m) || up.has(m.id)) kin.add(m.id);
  for (let grew = true; grew; ) {
    grew = false;
    for (const m of home(s)) if (!kin.has(m.id) && ((!up.has(m.id) && m.parents.some((x) => kin.has(x) && !up.has(x))) || (!!m.spouseId && kin.has(m.spouseId)))) { kin.add(m.id); grew = true; }
  }
  if (calm) {
    for (const m of home(s)) kin.add(m.id);
    for (const t of tiesOf(s)) if (t.house) { kin.add(t.a); kin.add(t.b); }
    for (const m of alive(s)) if (m.away && ageOf(s, m) < 18 && tiesOf(s).some((t) => t.house && [t.a, t.b].some((x) => m.parents.includes(x)))) kin.add(m.id);
  }
  const was = new Map(alive(s).filter((m) => !kin.has(m.id) && !m.rewed).map((m) => [m.id, kinTitle(s, m)]));
  const lost = alive(s).filter((m) => !kin.has(m.id)).length;
  const before = s.members.length;
  const total = alive(s).length;
  const dead = calm ? [] : toll(s, p, '死在逃难路上', h0.id).filter((m) => kin.has(m.id));
  // —— 封谱
  const line: OldBook['line'] = [];
  for (let m: Member | undefined = base; m; ) {
    const sp = byId(s, m.spouseId);
    line.unshift({ name: m.name, mate: sp?.name, birth: m.birth, death: m.death, sex: m.sex, job: m.job ?? undefined });
    const ps: Member[] = m.parents.map((id) => byId(s, id)).filter((x): x is Member => !!x);
    m = ps.map((x) => bloodOf(s, x)).find((x) => !x.inLaw) ?? ps[0];
  }
  const old = s.oldBooks ?? [];
  const begin = old.length ? old[old.length - 1].to : startOf(s);
  s.oldBooks = [...old, {
    place: from, from: begin, to: s.year, heads: s.gen, people: before, why: calm ? '想换个地方过日子' : curCard(s)?.title ?? '战乱', line, calm: calm || undefined,
    notes: s.ledger.filter((l) => l.big && !/出生了|享年/.test(l.text)).slice(-30),
  }];
  // —— 谁写进新谱：活着的同行人，和这一路上没了的晚辈；先人都留在旧谱里
  const keep = new Set([...kin].filter((id) => { const m = byId(s, id); return !!m && (m.alive || (dead.includes(m) && !up.has(id))); }));
  for (let grew = true; grew; ) {
    grew = false;
    for (const id of [...keep]) {
      const m = byId(s, id)!;
      const need = [...(m.spouseId ? [m.spouseId] : [])];
      const ps = m.parents;
      // 父母有一位还在，或者自己是新谱上头几辈的后代：把父母补全；否则自己就是谱上的头一辈
      if (ps.length && (ps.some((x) => keep.has(x)) || (id !== base.id && !up.has(id) && !sib(m) && !ps.some((x) => up.has(x))))) need.push(...ps);
      for (const x of need) if (!keep.has(x) && byId(s, x)) { keep.add(x); grew = true; }
    }
  }
  // 没跟着走的，留在当地接着过日子
  const stay = s.members.filter((m) => m.alive && was.has(m.id) && !keep.has(m.id)).map((m) => ({ m, was: was.get(m.id)! }));
  const old0 = townAt(s, to ?? '');
  const gone = new Set(s.members.filter((m) => !keep.has(m.id)).map((m) => m.id));
  const rep0 = s.rep;
  const town = leaveTown(s, from, stay, rep0, calm ? 50 : 30);
  s.members = s.members.filter((m) => keep.has(m.id));
  for (const m of s.members) {
    if (m.parents.length && !m.parents.every((x) => keep.has(x))) { m.parents = []; m.root = true; }
    else if (!m.parents.length && !m.inLaw) m.root = true;
    m.wed = m.wed && Math.max(m.wed, s.year);
  }
  // —— 家当
  const share = 0.25 + rnd(s) * 0.15;
  const carried = calm ? moveCash(s) - moveCost(s, movers(s).length) : s.assets.cash * share;
  s.assets = { cash: carried, land: 0, house: '异乡租屋', debt: 0, shops: 0, shopLevel: 1, houseOwned: false, bank: 0 };
  const book = s.heirlooms.filter((x) => x.id === 'h_zupu').slice(0, 1);
  const best = s.heirlooms.filter((x) => x.id !== 'h_zupu').sort((a, b) => heirloomWorth(b) - heirloomWorth(a)).slice(0, 3 - book.length);
  const left = calm ? 0 : s.heirlooms.length - book.length - best.length;
  if (!calm) s.heirlooms = [...book, ...best];
  for (const h of s.heirlooms) noteHeir(s, h, calm ? '跟着一家人迁了新居。' : '逃难路上，一路背了出来。');
  s.pawned = [];
  s.favors = [];
  s.secrets = s.secrets.filter((x) => x.revealed).slice(-3);
  s.flags = s.flags.filter((x) => x.id.startsWith('adoptcard_') || x.id === 'migrated');
  setFlag(s, `moved_${s.year}`);
  s.wishes = s.wishes.filter((w) => w.done).slice(-3);
  s.suitors = [];
  s.suitorsFor = undefined;
  s.orphans = [];
  s.kinMatch = null;
  // 乱世里老家还有情分的，就去投奔
  const shelter = calm ? undefined : townsOf(s).find((t) => t !== town && t.bond >= 50 && t.folk.length);
  s.rep = calm ? repAt(s, to) : shelter ? Math.max(repAt(s, shelter.place), Math.round(s.rep * 0.4)) : Math.round(s.rep * 0.4);
  if (rankOn(s)) s.gate = gateOf(s) * (calm ? 0.8 : 0.6); // 换了地方，旧日门第只剩几分
  s.clanYear = undefined;
  // 背井离乡，旧日的心愿先放下，安顿下来再立
  if (!calm) s.vow = null;
  s.vowOffer = [];
  s.affairPicks = null;
  if (calm) {
    // 外头的家一起走，到了先租屋住；新地方没有人晓得旧事
    s.affairs = affairsOf(s).map((x) => ({ ...x, house: 0, shop: undefined, known: undefined }));
    s.ties = tiesOf(s).filter((t) => keep.has(t.a) && keep.has(t.b)).map((t) => ({ ...t, known: undefined }));
    s.natural = naturalsOf(s).filter((n) => keep.has(n.dad) && !gone.has(n.mum));
  } else {
    const out = [...affairsOf(s).map((x) => x.name), ...naturalsOf(s).map((n) => n.name ?? '没上家谱的孩子')];
    if (out.length) aftermath.push(`外头的${out.slice(0, 6).join('、')}${out.length > 6 ? `等 ${out.length} 人` : ''}在乱中失散，没有了音信。`);
    s.affairs = [];
    s.natural = [];
    s.ties = [];
  }
  s.gen = 1;
  // 当家人没换，只是另立了谱：从这里重新记
  s.mark = { ...markOf(s), moved: true, calm: calm || undefined };
  s.headStartYear = s.year;
  s.debtCrisis = false;
  s.prevHeadId = undefined;
  s.handover = null;
  if (s.regentId && !byId(s, s.regentId)?.alive) {
    s.regentId = ageOf(s, h0) < 18 ? home(s).filter((m) => m.id !== h0.id && ageOf(s, m) >= 18)[0]?.id ?? null : null;
  }
  const used = new Set([...s.oldBooks.slice(-6).map((b) => b.place), ...townsOf(s).map((t) => t.place)]);
  s.place = to ?? shelter?.place ?? pick(s, PLACES.filter((x) => !used.has(x)));
  s.neighbors = genNeighbors(s);
  if (s.street) { s.street.loves = []; s.street.news = []; }
  const a = actor(s);
  if (calm ? a.job === 'guan' : s.year < MODERN_YEAR || a.job === 'guan') { a.job = FALLBACK_JOB.id; a.jobYears = Math.floor(a.jobYears / 3); }
  s.ledger = [];
  const root = [...s.members].filter((m) => m.alive && !m.inLaw).sort((x, y) => x.birth - y.birth).find((m) => m.root) ?? h0;
  log(s, `${s.familyName}家从${from}${calm ? '迁' : '逃'}到了${s.place}。旧谱封存，${root.name}是这里的一世祖。`, true);
  const folk = town.folk.length ? `${from}还有 ${town.folk.length} 位族人留在当地` : '';
  if (calm) {
    pic(s, 'migrate', `${yearName(s.year)}，一家人搬到了${s.place}。`);
    moveNote = `一家 ${alive(s).length} 口${s.affairs.length ? '，连同外头的家，' : ''}搬到了${s.place}${old0 ? '，回到了老家' : ''}。带来 ${moneyText(s, carried)}，先租屋住下；名声从 ${Math.round(rep0)} 变成 ${s.rep}。${folk ? `${folk}，往后可以回去寻根。` : ''}`;
    return;
  }
  if (shelter) aftermath.push(`${s.place}的族人听说你们来了，出城十里来接。`);
  aftermath.push(`上路时 ${total} 口人，${dead.length ? `${dead.slice(0, 6).map((m) => m.name).join('、')}${dead.length > 6 ? `等 ${dead.length} 人` : ''}死在了路上` : '同行的一个没少'}${lost ? `，另有 ${lost} 个族人失散` : ''}。田宅铺子都丢下了，只带出 ${moneyText(s, s.assets.cash)}${left > 0 ? `，${left} 件传家宝也没能带走` : ''}。`);
  aftermath.push(`一家人在${s.place}落了脚，旧谱封存，从${root.name}起重新算一世。${folk ? `${folk}，日后太平了可以回去寻根。` : ''}`);
  pic(s, 'migrate', `${yearName(s.year)}，一家人逃到了${s.place}。`);
}
let moveNote = '';
/** 谁跟着搬：家里的人，和安置在城外的家人 */
export function movers(s: GameState): Member[] {
  const out = new Set(tiesOf(s).filter((t) => t.house).flatMap((t) => [t.a, t.b]));
  return alive(s).filter((m) => !m.away || out.has(m.id));
}
/** 田宅铺子急着出手，按卖价的九折；粮按市价；存款全取出来 */
export function moveCash(s: GameState): number {
  const k = landMult(s.year) * factor(s);
  const own = s.assets.houseOwned ? (houseCatalog(s).find((x) => x.name === s.assets.house)?.price ?? 0) * 0.6 : 0;
  return s.assets.cash + (s.assets.bank ?? 0) + 0.9 * (5 * s.assets.land * k + 13 * (s.assets.shops ?? 0) * k + own) + (s.assets.grain ?? 0) * grainPrice(s) * 0.9;
}
export function moveWhy(s: GameState): string | null {
  const why = planWhy(s);
  if (why) return why;
  if (s.year >= 1958 && s.year < 1980) return '这些年户口管得严，不能举家搬迁';
  const last = s.oldBooks?.at(-1)?.to;
  if (last !== undefined && s.year - last < MOVE_GAP) return `刚搬来不久，${last + MOVE_GAP} 年以后再说`;
  if (s.ap < MOVE_AP) return `路上要 ${MOVE_AP} 个月，今年来不及了`;
  if (s.assets.debt > 0) return '先把债还清，债主不放人';
  if (moveCash(s) < moveCost(s, movers(s).length)) return `盘缠不够，要 ${moneyText(s, moveCost(s, movers(s).length))}`;
  return null;
}
/** 主动迁居：旧谱封存，族产、雇工、街坊都留下，没跟着走的族人在老家接着过 */
export function migrate(s: GameState, to: string): string {
  const why = moveWhy(s);
  if (why) return why;
  if (to === placeOf(s) || !PLACES.includes(to)) return '没有这个去处';
  const weak = movers(s).filter((m) => ageOf(s, m) < 6 || ageOf(s, m) >= 60);
  flee(s, 0, to);
  for (const m of weak) m.health = clampHealth(m.health - 6);
  for (let i = 1; i < MOVE_AP; i++) consumeMonth(s);
  return spendMonth(s, 'move', moveNote);
}

// ——— 寻根 ———
export function townWhy(s: GameState, place: string, act: 'visit' | 'send' | 'grave' | 'fetch'): string | null {
  const t = townAt(s, place);
  if (!t) return '没有这处老家';
  const why = act === 'send' ? (s.phase !== 'plan' ? '现在不能行动' : null) : planWhy(s);
  if (why) return why;
  if (act !== 'visit' && act !== 'grave' && !t.folk.length) return '老家已经没有人了';
  if (act === 'send' && t.wrote === s.year) return '今年已经寄过';
  if (act === 'grave' && t.grave !== undefined && s.year - t.grave < GRAVE_GAP) return `${t.grave} 年刚修过`;
  if (act === 'fetch' && t.bond < 45) return '情分要到 45';
  const need = act === 'send' ? sendCost(s) : travelCost(s, t) + (act === 'grave' ? graveCost(s) : 0);
  return s.assets.cash < need ? `现钱不够，要 ${moneyText(s, need)}` : null;
}
export function visitTown(s: GameState, place: string): string {
  const why = townWhy(s, place, 'visit');
  if (why) return why;
  const t = townAt(s, place)!;
  const a = actor(s);
  s.assets.cash -= travelCost(s, t);
  const first = t.seen !== a.id;
  t.seen = a.id;
  const e = elderOf(s, t);
  if (!e) {
    if (first) s.rep = clamp(s.rep + 1, 0, 100);
    return spendMonth(s, 'social', `${a.name}回到${place}，老屋已经空了，在祖坟前烧了纸，坐到天黑才走。`);
  }
  t.bond = clamp(t.bond + (first ? 18 : 10), 0, 100);
  let msg = `${a.name}回${place}看望族人，${e.name}${e.was ? `（当年的${e.was}）` : ''}领着 ${t.folk.length} 口人出来迎。`;
  if (first) {
    s.rep = clamp(s.rep + 3, 0, 100);
    if (rankOn(s)) s.gate = clamp(gateOf(s) + 2, 0, 100);
    msg += '两边的谱摊开一对，一辈一辈都接上了。名声 +3。';
    log(s, `${a.name}回${place}寻根，和老家的族人对上了谱。`, true);
  } else {
    const kid = kidsHere(s)[0];
    if (kid && chance(s, 0.4)) { kid.edu += 1; msg += `${kid.name}跟着族里的先生念了一阵书。`; }
    else if (chance(s, 0.5)) { s.favors.push({ who: `${place}的${e.name}`, kind: '人欠我们', value: 1, year: s.year }); msg += '帮着料理了几件难处，他们记着这份情。'; }
    else { const g = 1.5 * factor(s); s.assets.cash += g; msg += `走时塞了一车土产，值 ${moneyText(s, g)}。`; }
  }
  return spendMonth(s, 'social', msg);
}
export function sendTown(s: GameState, place: string): string {
  const why = townWhy(s, place, 'send');
  if (why) return why;
  const t = townAt(s, place)!;
  s.assets.cash -= sendCost(s);
  t.wrote = s.year;
  t.bond = clamp(t.bond + 7, 0, 100);
  t.rep = clamp(t.rep + 2, 0, 100);
  const msg = `托人给${place}捎去家信和 ${moneyText(s, sendCost(s))}。${t.news.length ? `回信里说：${t.news.at(-1)![1]}` : ''}`;
  pushMonthLog(s, msg);
  return msg;
}
export function graveTown(s: GameState, place: string): string {
  const why = townWhy(s, place, 'grave');
  if (why) return why;
  const t = townAt(s, place)!;
  s.assets.cash -= travelCost(s, t) + graveCost(s);
  t.grave = s.year;
  t.bond = clamp(t.bond + 15, 0, 100);
  t.rep = clamp(t.rep + 15, 0, 100);
  s.rep = clamp(s.rep + 4, 0, 100);
  if (rankOn(s)) s.gate = clamp(gateOf(s) + 3, 0, 100);
  log(s, `${actor(s).name}出钱修了${place}的祖坟和老祠堂。`, true);
  return spendMonth(s, 'social', `${place}的祖坟重新培了土，老祠堂换了新瓦。名声 +4。`);
}
/** 从老家过继一个孩子来 */
export function fetchKid(s: GameState, place: string, id: string): string {
  const why = townWhy(s, place, 'fetch');
  if (why) return why;
  const t = townAt(s, place)!;
  const a = actor(s);
  const sp = spouseOf(s, a);
  const p = fetchable(s, t, Math.min(ageOf(s, a), sp ? ageOf(s, sp) : 999)).find((x) => x.id === id);
  if (!p) return '这个孩子不合适';
  s.assets.cash -= travelCost(s, t);
  const dad = t.folk.find((x) => p.parents.includes(x.id));
  t.folk = t.folk.filter((x) => x !== p);
  t.bond = clamp(t.bond - 10, 0, 100);
  const k = takeOrphan(s, { ...genOrphan(s, 'kin', 4, 10), name: p.name, sex: p.sex, age: s.year - p.birth, bornTo: dad ? `${place}${dad.name}` : `${place}族人` });
  return spendMonth(s, 'family', `从${place}把${k.name}接了来，过继在${a.name}名下。`);
}
const heirloomWorth = (h: { effect: Fx }): number => (h.effect.incomePct ?? 0) + (h.effect.rep ?? 0) * 1.5 + (h.effect.fam ?? 0) * 2;
/** 当家人这一行属士农工商哪一类；民国以后不再讲这个 */
export function classOfHead(s: GameState): JobClass | null {
  const a = actor(s);
  return a && s.year < 1912 ? jobClass(a.job ?? '') : null;
}

/** 只落在点名那位家人身上的效果 */
// ——— 外头的人和私生子女 ———
function wedPair(s: GameState, a: Member, b: Member | undefined): void {
  if (!b) return;
  a.spouseId = b.id;
  b.spouseId = a.id;
  a.wed = b.wed = s.year;
  if (a.id === actor(s).id || b.id === actor(s).id) { s.everMarried = true; s.marriage = '娶妻'; s.suitors = []; }
  s.ties = tiesOf(s).filter((t) => ![t.a, t.b].some((id) => id === a.id || id === b.id));
  // 分出去住的，带着没成年的孩子搬回来
  if (b.away && !a.away) for (const k of s.members) if (k.alive && (k.id === b.id || (k.away && ageOf(s, k) < 18 && k.parents.includes(b.id)))) k.away = false;
  s.kinMatch = null;
  log(s, `${a.name}与${b.name}成了亲。`, true);
}
export function affairWhy(s: GameState): string | null {
  const a = actor(s);
  if (affairsOf(s).length >= AFFAIR_MAX) return '已经安置了四处，顾不过来了';
  if (ageOf(s, a) < AFFAIR_AGE) return '年纪还轻';
  if (!spouseOf(s, a)) return '还没成家，正经说门亲吧';
  if (s.assets.cash < AFFAIR_START * factor(s)) return '现钱不够';
  return planWhy(s);
}
function beginAffair(s: GameState, made?: AffairPick): void {
  if (affairsOf(s).length >= AFFAIR_MAX) return;
  const p = made ?? genPick(s, []);
  const x = newAffair(s, p);
  s.affairs = [...affairsOf(s), x];
  x.nb = leaveFolk(s, p.nb, 0, p.left ? `${p.name}离了夫家，搬走了，谁也说不清去了哪里。` : `${p.name}从家里搬了出去，家里人只说是去了亲戚家。`)?.id;
  s.affairPicks = null;
}
function genPick(s: GameState, taken: AffairPick[]): AffairPick {
  const sex: Sex = actor(s).sex === 'm' ? 'f' : 'm';
  const birth = s.year - ri(s, PICK_AGE[0], PICK_AGE[1]);
  let name = genName(s, sex, spouseSurname(s), birth);
  for (let i = 0; i < 8 && taken.some((x) => x.name === name); i++) name = genName(s, sex, spouseSurname(s), birth);
  const left = Object.keys(TEMPERS).filter((t) => !taken.some((x) => x.temper === t));
  return { id: `x${s.nextId++}`, name, sex, birth, looks: ri(s, 7, 10), temper: pick(s, left) };
}
/** 托人引见：三位里挑一位。不花月份，一年只引见一回 */
export function meetAffair(s: GameState): string {
  const why = affairWhy(s);
  if (why) return why;
  const had = s.affairPicks;
  if (had && had.year === s.year && had.by === actor(s).id) return '今年引见的三位还在';
  const list: AffairPick[] = [];
  for (let i = 0; i < 3; i++) list.push(genPick(s, list));
  // 街坊家年轻未婚的，也可能在里头
  const q = folkFor(s, list[0].sex, PICK_AGE[0], PICK_AGE[1], 40);
  if (q) list[0] = { ...list[0], name: q.p.name, birth: q.p.birth, nb: q.p.id };
  s.affairPicks = { year: s.year, by: actor(s).id, list };
  return '引见了三位，挑一位吧。';
}
export function startAffair(s: GameState, id?: string): string {
  const why = affairWhy(s);
  if (why) return why;
  const p = s.affairPicks?.list.find((x) => x.id === id) ?? genPick(s, []);
  const cost = pickPrice(s, p.looks);
  if (s.assets.cash < cost) return `现钱不够，要备 ${moneyText(s, cost)}`;
  s.assets.cash -= cost;
  beginAffair(s, p);
  return spendMonth(s, 'affair', `${actor(s).name}在外头安置了${p.name}，住在${affairHouse(0, s.year)}。`);
}
/** 断了：自置的宅院折价卖掉；孩子跟着生母，长大了也许会找来 */
function endAffair(s: GameState, x: Affair | undefined): void {
  if (!x) return;
  s.assets.cash += housePriceOf(s, x.house) * 0.6;
  s.affairs = affairsOf(s).filter((y) => y !== x);
}
export function quitAffair(s: GameState, id?: string): string {
  const x = affairOf(s, id);
  const why = !x ? '外头没有人' : planWhy(s);
  if (why) return why;
  const pay = 8 * factor(s);
  if (s.assets.cash < pay) return `安家的钱不够，要备 ${moneyText(s, pay)}`;
  const kids = affairKids(s, x!).length;
  s.assets.cash -= pay;
  endAffair(s, x);
  return spendMonth(s, 'affair', `给了${x!.name}一笔安家的钱，从此断了往来。${kids ? '孩子跟着生母走了。' : ''}`);
}
/** 走漏一处；其余还瞒着的，也可能跟着被翻出来。已经有过前科的，名声掉得更多 */
function leakAffair(s: GameState, x: Affair | undefined): string {
  if (!x || x.known) return '';
  const before = affairsOf(s).filter((y) => y.known).length;
  x.known = s.year;
  const a = actor(s);
  const sp = spouseOf(s, a);
  s.rep = clamp(s.rep - (s.year >= 1950 ? 6 : 4) - 3 * before, 0, 100);
  if (rankOn(s)) s.gate = clamp(gateOf(s) - 3 - 2 * before, 0, 100);
  if (sp) addBond(sp.inLaw ? sp : a, -25);
  const t = `${a.name}在外头养着${x.name}的事瞒不住了${sp ? `，${sp.name}知道了` : ''}，街坊也知道了。`;
  const nb = s.neighbors?.find((n) => n.id === x.nb);
  if (nb) nb.relation = clamp(nb.relation - (x.left ? 70 : 40), 0, 100);
  if (x.left) s.rep = clamp(s.rep - 5, 0, 100);
  log(s, nb ? `${t}${nb.role}那家和你断了来往。` : t);
  const next = affairsOf(s).find((y) => !y.known);
  return next && chance(s, 0.4) ? `${t}这一查，又牵出一处。${leakAffair(s, next)}` : t;
}
/** 去外头住上一阵：情分涨，家里的情分淡 */
export function visitAffair(s: GameState, id?: string): string {
  const x = affairOf(s, id);
  const why = x?.of !== actor(s).id ? '外头没有人' : planWhy(s);
  if (why) return why;
  const a = actor(s);
  const sp = spouseOf(s, a);
  x!.bond = clamp((x!.bond ?? 55) + 14, 0, 100);
  a.health = clampHealth(a.health + 2);
  for (const y of affairsOf(s)) if (y !== x) y.bond = clamp((y.bond ?? 55) - 2, 0, 100);
  if (sp) addBond(sp.inLaw ? sp : a, -4);
  const ok = pleased(s, x!, 'visit');
  noteAffair(s, x!, `${a.name}过来住了一阵。`);
  return spendMonth(s, 'affair', `${a.name}在${x!.name}那边住了一阵。${ok}${sp ? `${sp.name}问起来，只说是出门办事。` : ''}`);
}
/** 遂了今年的心愿：情分另涨一截 */
function pleased(s: GameState, x: Affair, kind: AskKind): string {
  if (askOf(s, x) !== kind) return '';
  x.met = s.year;
  x.bond = clamp((x.bond ?? 55) + 8, 0, 100);
  return `正是${x.name}今年盼着的。`;
}
/** 别院里能做的事：送东西、同游、教孩子、开小铺 */
export type VillaAct = 'gift' | 'outing' | 'teach' | 'shop';
export const VILLA_COST: Record<VillaAct, number> = { gift: 3, outing: 4, teach: 0, shop: 15 };
export const OUTING_LEAK = 0.08;
export function villaWhy(s: GameState, id: string, act: VillaAct): string | null {
  const x = affairOf(s, id);
  if (!x || x.of !== actor(s).id) return '外头没有人';
  if (s.phase !== 'plan') return '现在不能办';
  if (act === 'gift' && x.gift === s.year) return '今年送过了';
  if (act === 'teach' && !taughtKid(s, x)) return '没有五岁到十七岁的孩子';
  if (act === 'shop' && x.shop) return '已经开了小铺';
  if (act === 'shop' && !affairOpen(s.year)) return '这些年不许私下开铺';
  if (s.assets.cash < VILLA_COST[act] * factor(s)) return '现钱不够';
  return act === 'outing' || act === 'teach' ? planWhy(s) : null;
}
export function villaAct(s: GameState, id: string, act: VillaAct): string {
  const why = villaWhy(s, id, act);
  if (why) return why;
  const x = affairOf(s, id)!;
  const a = actor(s);
  const cost = VILLA_COST[act] * factor(s);
  s.assets.cash -= cost;
  const ok = pleased(s, x, act);
  const up = (n: number): void => { x.bond = clamp((x.bond ?? 55) + n, 0, 100); };
  const note = (t: string): void => noteAffair(s, x, t);
  if (act === 'gift') {
    x.gift = s.year;
    up(6);
    note(`收到${a.name}送来的衣料首饰。`);
    const t = `给${x.name}送去几样东西，花去 ${moneyText(s, cost)}。${ok}`;
    pushMonthLog(s, t);
    return t;
  }
  if (act === 'shop') {
    x.shop = s.year;
    up(8);
    note('开了一间小铺，自己坐柜台。');
    const t = `给${x.name}盘下一间小铺，花去 ${moneyText(s, cost)}。往后挣的钱抵那边的开销。${ok}`;
    pushMonthLog(s, t);
    return t;
  }
  const sp = spouseOf(s, a);
  if (sp) addBond(sp.inLaw ? sp : a, -3);
  if (act === 'teach') {
    const n = taughtKid(s, x)!;
    readyNatural(s, n);
    n.edu += 1;
    n.talents!.read = Math.min(10, n.talents!.read + 1);
    up(5);
    note(`${a.name}教${n.name}念了一个月的书。`);
    return spendMonth(s, 'affair', `${a.name}在别院里教${n.name}念了一个月书，学问长了一年。${ok}`);
  }
  up(18);
  a.health = clampHealth(a.health + 3);
  note(`和${a.name}出城住了几天。`);
  const out = !x.known && chance(s, OUTING_LEAK) ? leakAffair(s, x) : '';
  return spendMonth(s, 'affair', `${a.name}带${x.name}出城走了一趟。${ok}${out}`);
}
/** 那边一年里的寻常事 */
const VILLA_NEWS: ((y: number) => string)[] = [
  () => '院里的桂花开了，晒了两匾，捎来一包。', () => '夜里听见门响，起来看，是风。', () => '养了一只猫，起名叫来福。', () => '隔壁搬来新邻居，来打听过两回。',
  (y) => (y < 1950 ? '托人捎来一双新做的鞋。' : '织了一件毛衣，说是给你的。'), () => '病了几天，没有让人告诉你。', () => '过年贴了对联，只摆了两副碗筷。', () => '雨大，西墙塌了一角，自己找人修好了。',
];

/** 借名声办事：一年一回，花一个月 */
export function useFame(s: GameState, use: FameUse): string {
  const why = planWhy(s) ?? fameWhy(s, use);
  if (why) return why;
  const a = actor(s);
  s.fameUsed = s.year;
  s.rep = clamp(s.rep - FAME_COST[use], 0, 100);
  if (use === 'hush') return spendMonth(s, 'social', `${a.name}请了几位老人出面，${hushOne(s)}的事，往后没有人再当面提起。`);
  if (use === 'back') {
    s.backed = s.year;
    return spendMonth(s, 'social', `${a.name}替家里的子弟递了话，今年去考，把握大了些。`);
  }
  const sum = aidSum(s);
  const pay = Math.min(s.assets.debt, sum);
  s.assets.debt -= pay;
  s.assets.cash += sum - pay;
  return spendMonth(s, 'social', `街坊念着往日的好处，凑了 ${moneyText(s, sum)}${pay > 0 ? `，先还掉 ${moneyText(s, pay)} 的债` : ''}。`);
}
/** 换宅院：往好了换要补差价 */
export function affairMove(s: GameState, lv: number, id?: string): string {
  const x = affairOf(s, id);
  if (!x || s.phase !== 'plan') return '现在不能办';
  if (lv <= x.house || lv > 2) return '已经住着更好的了';
  if (!affairOpen(s.year)) return '这些年不许私下买房';
  const cost = housePriceOf(s, lv) - housePriceOf(s, x.house) * 0.6;
  if (s.assets.cash < cost) return `现钱不够，要备 ${moneyText(s, cost)}`;
  s.assets.cash -= cost;
  const ok = pleased(s, x, 'house');
  x.house = lv;
  noteAffair(s, x, `搬进了${affairHouse(lv, s.year)}。`);
  const t = `给${x.name}置了${affairHouse(lv, s.year)}，花去 ${moneyText(s, cost)}。${ok}`;
  pushMonthLog(s, t);
  return t;
}
export function affairServant(s: GameState, d: number, id?: string): string {
  const x = affairOf(s, id);
  if (!x || s.phase !== 'plan') return '现在不能办';
  if (d > 0 && !affairOpen(s.year)) return '这年头不兴雇人';
  if (x.servants + d < 0 || x.servants + d > AFFAIR_SERVANTS) return '人手够了';
  x.servants += d;
  return d > 0 ? '那边添了一位家仆。' : '那边辞了一位家仆。';
}
/** 私生子女上家谱：取名、改姓，住进家里 */
function enrol(s: GameState, n: Natural): Member {
  const dad = byId(s, n.dad)!;
  readyNatural(s, n);
  // 名字跟着孩子回家；和家里人重了才改
  s.natural = naturalsOf(s).filter((x) => x.id !== n.id);
  const name = n.name && !s.members.some((x) => x.alive && x.name === n.name) ? n.name : genName(s, n.sex, s.familyName, n.birth);
  const m = makeMember(s, { sex: n.sex, name, birth: n.birth, parents: [n.dad], talents: { ...n.talents! }, health: n.health!, edu: n.edu, natural: n.mum, zhua: n.zhua, aim: n.aim, aimed: n.aimed });
  s.members.push(m);
  if (n.ill) m.ill = { name: '风寒', since: n.ill };
  if (ageOf(s, m) >= 16) giveJob(s, m);
  log(s, `${m.name}认祖归宗，写进了家谱，是${dad.name}在外头生的${m.sex === 'm' ? '儿子' : '女儿'}。`, true);
  return m;
}
export function enrolWhy(s: GameState, n: Natural | undefined): string | null {
  if (!n || !byId(s, n.dad)) return '没有要认的孩子';
  if (home(s).length >= HOME_CAP + homeRoom(s)) return '家里住不下了';
  return planWhy(s);
}
export function enrolNatural(s: GameState, id: string): string {
  const n = naturalsOf(s).find((x) => x.id === id);
  const why = enrolWhy(s, n);
  if (why) return why;
  const sp = spouseOf(s, actor(s));
  const leaked = leakAffair(s, affairsOf(s).find((x) => x.id === n!.mum));
  s.rep = clamp(s.rep - 2, 0, 100);
  if (sp) addBond(sp.inLaw ? sp : actor(s), -12);
  const m = enrol(s, n!);
  return spendMonth(s, 'kin', `${leaked}把孩子接回了家，取名${m.name}，写进了家谱。`);
}
/** 生母过世：瞒不住了，孩子都认回来写进家谱。没成年的接回家，成年的在外头自过日子 */
function mumGone(s: GameState, m: { id: string; name: string; age?: number; ill?: boolean }): string {
  const x = affairsOf(s).find((y) => y.id === m.id);
  const kids = naturalsOf(s).filter((n) => n.mum === m.id && byId(s, n.dad));
  for (const k of s.members) if (k.natural === m.id && k.alive && !k.away) k.health = clampHealth(k.health - 4);
  const head0 = `${x ? '外头的' : ''}${m.name}${m.ill ? '病了一场，没能好起来，' : ''}过世了${m.age !== undefined ? `，${m.age}岁` : ''}。`;
  if (x) endAffair(s, x);
  if (!kids.length) return head0;
  const fresh = !x?.known;
  s.rep = clamp(s.rep - (fresh ? 5 : 2), 0, 100);
  if (fresh && rankOn(s)) s.gate = clamp(gateOf(s) - 3, 0, 100);
  const a = actor(s);
  const sp = spouseOf(s, a);
  if (sp && kids.some((n) => n.dad === a.id)) addBond(sp.inLaw ? sp : a, fresh ? -18 : -6);
  const names = kids.map((n) => {
    const k = enrol(s, n);
    const dad = byId(s, n.dad)!;
    if (ageOf(s, k) >= 18 || (dad.alive && dad.away)) k.away = true;
    return `${k.name}（${ageOf(s, k)}岁${k.away ? '，在外头过日子' : '，接回了家'}）`;
  });
  return `${head0}${fresh ? '办丧事时事情瞒不住了，' : ''}孩子认祖归宗，写进了家谱：${names.join('、')}。`;
}
/** 没上家谱的孩子：看望、念书、供养、请大夫 */
const natById = (s: GameState, id: string): Natural | undefined => naturalsOf(s).find((x) => x.id === id);
export const seeWhy = (s: GameState, id: string): string | null => (natById(s, id) ? planWhy(s) : '没有这个孩子');
export function seeNatural(s: GameState, id: string): string {
  const why = seeWhy(s, id);
  if (why) return why;
  const n = natById(s, id)!;
  readyNatural(s, n);
  natBond(n, 16);
  n.health = clampHealth(n.health! + 8);
  const age = natAge(s, n);
  return spendMonth(s, 'kin', `去看了${n.name}，${age < 5 ? '抱了一会儿，走时攥着袖子不放' : '坐下来说了半天话'}。`);
}
/** 亲自教一样本事，和教家里的孩子一样 */
export function teachNatural(s: GameState, id: string, key: TalentKey): string {
  const why = seeWhy(s, id);
  if (why) return why;
  const n = readyNatural(s, natById(s, id)!);
  if (natAge(s, n) >= 18) return '已经成年了';
  if (n.talents![key] >= 10) return `${n.name}的${TALENT_NAME[key]}已经到顶了`;
  n.talents![key] += 1;
  n.edu += 1;
  natBond(n, 12);
  return spendMonth(s, 'kin', `去教${n.name}学了一阵${TALENT_NAME[key]}。`);
}
export function schoolNatural(s: GameState, id: string): string {
  const n = natById(s, id);
  if (!n || s.phase !== 'plan') return '现在不能办';
  if (n.school) { n.school = undefined; return `${n.name ?? '孩子'}不再去学堂了。`; }
  if (natAge(s, n) < 5 || natAge(s, n) > 17) return '年纪不合适';
  if (s.assets.cash < schoolFee(s)) return '现钱不够';
  n.school = true;
  natBond(n, 6);
  return `送${n.name ?? '孩子'}去念书，学费每年年底付 ${moneyText(s, schoolFee(s))}。`;
}
export function careNatural(s: GameState, id: string): string {
  const n = natById(s, id);
  if (!n || s.phase !== 'plan') return '现在不能办';
  if (n.care) { n.care = undefined; return `停了${n.name ?? '孩子'}的供养。`; }
  if (s.assets.cash < careFee(s)) return '现钱不够';
  n.care = true;
  natBond(n, 6);
  return `托人照看${n.name ?? '孩子'}，每年年底送去 ${moneyText(s, careFee(s))}。`;
}
export function cureNatural(s: GameState, id: string): string {
  const n = natById(s, id);
  if (!n?.ill || s.phase !== 'plan') return '现在不能办';
  if (s.assets.cash < doctorCost(s)) return '现钱不够';
  s.assets.cash -= doctorCost(s);
  natBond(n, 5);
  const ok = chance(s, 0.75);
  if (ok) n.ill = undefined;
  return ok ? `大夫去看了${n.name ?? '孩子'}，几帖药下去，能下地跑了。` : `大夫去看了${n.name ?? '孩子'}，病还没退，过阵子可以再请。`;
}
/** 请大夫去外头看病：不花月份，一回不一定好 */
export function cureAffair(s: GameState, id: string): string {
  const x = affairOf(s, id);
  if (!x?.ill || s.phase !== 'plan') return '现在不能办';
  if (s.assets.cash < doctorCost(s)) return '现钱不够';
  s.assets.cash -= doctorCost(s);
  x.bond = clamp((x.bond ?? 55) + 4, 0, 100);
  x.health = clampHealth(affairHealth(x) + 4);
  const ok = chance(s, 0.6);
  if (ok) x.ill = undefined;
  noteAffair(s, x, ok ? '请大夫来看过，病退了。' : '请大夫来看过，还得养着。');
  return ok ? `大夫去看了${x.name}，病退了。` : `大夫去看了${x.name}，病还没退，可以再请。`;
}
/** 接进门：配偶已故就正经成亲；妻子在世只能作妾，1950 年起不行 */
export function bringWhy(s: GameState, id?: string): string | null {
  const a = actor(s);
  if (affairOf(s, id)?.of !== a.id) return '外头没有人';
  if (!spouseOf(s, a)) return home(s).length >= HOME_CAP + homeRoom(s) ? '家里住不下了' : null;
  if (s.year >= 1950 || a.sex !== 'm') return '得先和家里的分开';
  return concubineWhy(s);
}
function bringIn(s: GameState, id?: string): string {
  const x = affairOf(s, id)!;
  const a = actor(s);
  const wife = spouseOf(s, a);
  const back = naturalsOf(s).filter((n) => n.mum === x.id);
  const traits = { bond: Math.max(45, x.bond ?? 62), virtue: 6, keep: 5 };
  endAffair(s, x);
  let m: Member;
  if (wife) {
    m = makeMember(s, { sex: 'f', name: x.name, birth: x.birth, spouseId: a.id, inLaw: true, concubine: true, surnameFrom: 'spouse', infertile: false, ...traits });
    giveJob(s, m);
    s.members.push(m);
    addBond(wife, -15);
  } else {
    marry(s, { id: x.id, name: x.name, sex: x.sex, age: s.year - x.birth, family: 3, virtue: 6, skill: 5, looks: x.looks ?? 8, dowry: 0, widowed: false, hasKid: false, flaw: null, revealed: true, talents: talentsFrom(s) }, a.sex === 'm' ? '娶妻' : '招婿');
    m = spouseOf(s, a)!;
  }
  for (const n of back) enrol(s, n);
  // 生母进了门，孩子就有了名分
  for (const k of s.members) if (k.natural === x.id) { k.natural = undefined; k.parents = [...k.parents, m.id]; if (wife) k.shu = true; }
  const t = `${m.name}进了门${wife ? '，算作妾' : ''}。${back.length ? `带来的 ${back.length} 个孩子也上了家谱。` : ''}`;
  log(s, t, true);
  return t;
}
export function bringHome(s: GameState, id?: string): string {
  const why = bringWhy(s, id) ?? planWhy(s);
  if (why) return why;
  s.rep = clamp(s.rep - 3, 0, 100);
  return spendMonth(s, 'kin', bringIn(s, id));
}
/** 劝两人断了：看当家人的交际，一个月 */
export function tieWhy(s: GameState, id: string): string | null {
  return tieOf(s, id) ? planWhy(s) : '没有这回事';
}
export function endTie(s: GameState, id: string): string {
  const why = tieWhy(s, id);
  if (why) return why;
  const t = tieOf(s, id)!;
  const [x, y] = [byId(s, t.a)!, byId(s, t.b)!];
  // 自己的事，下了决心就断得了；劝别人要看说不说得动
  const own = [t.a, t.b].includes(actor(s).id);
  const ok = own || chance(s, tieBreak(s));
  if (ok) {
    s.ties = tiesOf(s).filter((k) => k !== t);
    if (t.house) s.assets.cash += tieHouseCost(s) * 0.6;
  }
  return spendMonth(s, 'kin', ok ? `${x.name}和${y.name}断了来往。` : `${x.name}和${y.name}当面应了，背地里没有断。`);
}
/** 成全：叔嫂、养兄妹两边都没有配偶时可以成亲 */
export function tieWedWhy(s: GameState, id: string): string | null {
  const t = tieOf(s, id);
  if (!t) return '没有这回事';
  const bar = tieBar(t, s.year);
  if (bar) return bar;
  if ([t.a, t.b].some((k) => { const m = byId(s, k)!; return byId(s, m.spouseId)?.alive; })) return '有一方已经另有家室';
  return planWhy(s);
}
export function wedTie(s: GameState, id: string): string {
  const why = tieWedWhy(s, id);
  if (why) return why;
  const t = tieOf(s, id)!;
  const [x, y] = [byId(s, t.a)!, byId(s, t.b)!];
  const m = tiedHome(x, y);
  wedPair(s, m[0], m[1]);
  // 成了亲，从前的孩子也有了名分
  const [mum, dad] = x.sex === 'f' ? [x, y] : [y, x];
  for (const n of naturalsOf(s).filter((k) => k.mum === mum.id && k.dad === dad.id)) enrol(s, n);
  for (const k of s.members) if (k.natural === mum.id && k.parents.includes(dad.id)) { k.natural = undefined; k.parents = [...k.parents, mum.id]; }
  // 两人都在外头住，孩子跟着爹娘
  if (x.away && y.away) leaveHome(s, mum);
  s.rep = clamp(s.rep - (t.known ? 2 : 5), 0, 100);
  return spendMonth(s, 'kin', `成全了${x.name}和${y.name}，两人成了亲。`);
}
/** 在城外另置宅院安置：不成亲，只是更隐蔽，年年要花钱 */
export function tieHouseWhy(s: GameState, id: string): string | null {
  const t = tieOf(s, id);
  if (!t) return '没有这回事';
  if (t.house) return '已经另有住处';
  if (!affairOpen(s.year)) return '这些年不许私下买房';
  if (!tieMover(s, t)) return '两边都走不开';
  if (s.assets.cash < tieHouseCost(s)) return `现钱不够，要备 ${moneyText(s, tieHouseCost(s))}`;
  return planWhy(s);
}
export function houseTie(s: GameState, id: string): string {
  const why = tieHouseWhy(s, id);
  if (why) return why;
  const t = tieOf(s, id)!;
  const m = tieMover(s, t)!;
  const cost = tieHouseCost(s);
  s.assets.cash -= cost;
  t.house = true;
  m.away = true;
  // 爹娘都不在家里住了，没成年的孩子跟过去
  for (const k of kidsOf(s, m)) if (k.alive && !k.away && k.id !== s.headId && ageOf(s, k) < 18 && k.parents.every((p) => byId(s, p)?.away)) k.away = true;
  return spendMonth(s, 'kin', `在城外置了${affairHouse(1, s.year)}，把${m.name}安置过去，花去 ${moneyText(s, cost)}。`);
}
const tiedHome = (x: Member, y: Member): [Member, Member] => (x.away ? [y, x] : [x, y]);
/** 私情传开 */
function outTie(s: GameState, t: Tie): string {
  const [x, y] = [byId(s, t.a)!, byId(s, t.b)!];
  const mates = [x, y].map((m) => byId(s, m.spouseId)).filter((m): m is Member => !!m?.alive && m.id !== x.id && m.id !== y.id);
  t.known = s.year;
  s.rep = clamp(s.rep - TIE_COST[t.kind][0], 0, 100);
  if (rankOn(s)) s.gate = clamp(gateOf(s) - TIE_COST[t.kind][1], 0, 100);
  for (const m of [x, y]) { const sp = byId(s, m.spouseId); if (sp?.alive) addBond(m.inLaw ? m : sp, -30); }
  // 父亲还在，听说了这事
  const man = t.kind === 'step' ? mates.find((m) => m.sex === 'm' && [x, y].some((k) => k.parents.includes(m.id))) : undefined;
  if (man) {
    man.health = clampHealth(man.health - 12);
    return `${x.name}和${y.name}的${TIE_NAME.step}传开了。${man.name}气得病倒，好些日子不肯见人。`;
  }
  if (t.kind !== 'blood') return `${x.name}和${y.name}的${tieTitle(t.kind, x, y)}传开了${mates.length ? `，${mates.map((m) => m.name).join('、')}也知道了` : ''}。`;
  // 名誉扫地：多少代攒下的名声和门第都没了，做官的丢官
  s.rep = Math.min(s.rep, 5);
  if (rankOn(s)) s.gate = gateOf(s) * 0.3;
  const fired = [x, y].filter((m) => m.job === 'guan');
  for (const m of fired) loseOffice(s, m);
  return `${x.name}和${y.name}的${TIE_NAME.blood}传开了，一家人名誉扫地${fired.length ? `，${fired.map((m) => m.name).join('、')}丢了官` : ''}。`;
}
/** 当家人主动：对方愿不愿意，看交际和情面。一个月一回 */
export const courtChance = (s: GameState): number => clamp(0.3 + actor(s).talents.social * 0.05, 0.35, 0.8);
export function courtKin(s: GameState, id: string): string {
  const m = byId(s, id);
  const kind = m ? tieKind(s, m) : null;
  const why = kind ? planWhy(s) : '不能有这样的牵扯';
  if (why) return why;
  const a = actor(s);
  if (!chance(s, courtChance(s))) {
    s.rep = clamp(s.rep - 2, 0, 100);
    return spendMonth(s, 'kin', `${m!.name}听懂了${a.name}的话，起身走了。`);
  }
  s.ties = [...tiesOf(s), { a: a.id, b: m!.id, kind: kind!, since: s.year }];
  return spendMonth(s, 'kin', `从这天起，${a.name}和${m!.name}有了一件不能说的事。`);
}
/** 每见一回，传开的几率 */
export const MEET_LEAK = 0.06;
/** 私下见一面：两人气色好些，可多见一回就多一分走漏；一个月一回 */
export function meetTie(s: GameState, id: string): string {
  const t = tieOf(s, id);
  const a = actor(s);
  const why = !t || ![t.a, t.b].includes(a.id) ? '没有这回事' : planWhy(s);
  if (why) return why;
  const o = byId(s, t!.a === a.id ? t!.b : t!.a)!;
  for (const m of [a, o]) m.health = clampHealth(m.health + 2);
  const sp = spouseOf(s, a);
  if (sp && sp.id !== o.id) addBond(sp.inLaw ? sp : a, -3);
  const out = !t!.known && chance(s, MEET_LEAK) ? outTie(s, t!) : '';
  if (out) log(s, out);
  return spendMonth(s, 'kin', `${a.name}和${o.name}私下见了一面。${out}`);
}
function settleTies(s: GameState, lines: string[]): void {
  for (const t of [...pruneTies(s)]) {
    const [x, y] = [byId(s, t.a)!, byId(s, t.b)!];
    const say = (w: string): void => { lines.push(w); log(s, w); };
    const mates = [x, y].map((m) => byId(s, m.spouseId)).filter((m): m is Member => !!m?.alive && m.id !== x.id && m.id !== y.id);
    const cool = (n: number): void => { for (const m of [x, y]) { const sp = byId(s, m.spouseId); if (sp?.alive) addBond(m.inLaw ? m : sp, n); } };
    if (t.house) {
      const due = tieUpkeep(s);
      if (!affairOpen(s.year) || s.assets.cash < due) {
        t.house = false;
        say(`${x.name}和${y.name}在城外的住处没能留住。`);
      } else s.assets.cash -= due;
    }
    const n = tieChild(s, t);
    if (n) say(`${byId(s, n.mum)!.name}生了个${n.sex === 'm' ? '儿子' : '女儿'}，没有说父亲是谁，也没有上家谱。`);
    if (!t.known && chance(s, tieLeak(t, s) + (n ? 0.3 : 0))) {
      say(outTie(s, t));
      continue;
    }
    cool(t.known ? -8 : -3);
    if (!t.known) continue;
    if (chance(s, 0.4)) s.rep = clamp(s.rep - 1, 0, 100);
    // 传开以后，儿子带着媳妇搬走，这段事也就断了
    const son = t.kind === 'inlaw' ? mates.find((m) => !m.away && m.parents.includes(actor(s).id)) : undefined;
    if (son && son.id !== s.regentId && chance(s, 0.4)) {
      for (const m of houseOf(s, son)) m.away = true;
      s.ties = tiesOf(s).filter((k) => k !== t);
      say(`${son.name}带着一家人搬了出去，从此很少回来。`);
    }
  }
}
/** 一年的账：养家的钱、风声、孩子，和家里的脸色 */
function settleAffair(s: GameState, lines: string[]): void {
  const say = (t: string): void => { lines.push(t); log(s, t); };
  const gone = affairsOf(s).filter((x) => x.of !== actor(s).id);
  if (gone.length) {
    lines.push(`当家的换了人，外头的${gone.map((x) => x.name).join('、')}断了供养。`);
    s.affairs = affairsOf(s).filter((x) => !gone.includes(x));
  }
  for (const x of affairsOf(s)) {
    if (!affairOpen(s.year)) { x.servants = 0; x.shop = undefined; }
    const due = affairCost(s, x);
    if (s.assets.cash + (s.assets.bank ?? 0) < due) {
      say(`拿不出钱养外头的家，${x.name}走了。`);
      endAffair(s, x);
    } else {
      const bank = Math.max(0, due - s.assets.cash);
      s.assets.bank = (s.assets.bank ?? 0) - bank;
      s.assets.cash = Math.max(0, s.assets.cash - (due - bank));
    }
  }
  for (const t of settleNaturals(s)) say(t);
  const out = ageAffairs(s);
  out.news.forEach(say);
  for (const x of out.dead) {
    s.affairGone = [...(s.affairGone ?? []), { name: x.name, sex: x.sex, birth: x.birth, since: x.since, death: s.year, ill: !!x.ill }].slice(-12);
    say(mumGone(s, { id: x.id, name: x.name, age: s.year - x.birth, ill: !!x.ill }));
    const me = actor(s);
    me.health = clampHealth(me.health - 4);
  }
  for (const m of lostMums(s)) say(mumGone(s, m));
  const a = actor(s);
  const sp = spouseOf(s, a);
  const tie = sp && (sp.inLaw ? sp : a);
  const many = affairsOf(s).length - 1;
  if (many > 0 && chance(s, 0.06 * many)) {
    const [p, q] = affairsOf(s);
    for (const x of [p, q]) x.bond = clamp((x.bond ?? 55) - 12, 0, 100);
    say(`${p.name}和${q.name}在街上碰了面，闹了一场。`);
    const shy = [p, q].find((x) => !x.known);
    if (shy && chance(s, 0.5)) lines.push(leakAffair(s, shy));
  }
  for (const y of [...affairsOf(s)]) {
    y.bond = clamp((y.bond ?? 55) - (y.temper === '泼辣' || y.temper === '爱排场' ? 3 : 5) - 2 * many, 0, 100);
    if (askOf(s, y)) y.bond = clamp(y.bond - 2, 0, 100);
    if (chance(s, 0.35)) noteAffair(s, y, pick(s, VILLA_NEWS)(s.year));
    if (y.bond < 12 && chance(s, 0.4)) {
      say(`${y.name}等不下去，自己走了。`);
      endAffair(s, y);
      continue;
    }
    if (!y.known && chance(s, leakChance(s, y))) lines.push(leakAffair(s, y));
    if (tie) addBond(tie, y.known ? -8 : -2);
    if (y.known && chance(s, 0.3)) s.rep = clamp(s.rep - 1, 0, 100);
  }
  if (sp?.inLaw && affairsOf(s).some((y) => y.known) && (sp.bond ?? 50) < 12 && chance(s, s.year >= 1950 ? 0.35 : 0.1)) {
    partWays(s, sp);
    lines.push(`${sp.name}不愿再过下去，离开了家。`);
  }
}
/** 主动和配偶分开：情分淡了，或外头已经有人 */
export function partWhy(s: GameState, m: Member | undefined): string | null {
  const a = actor(s);
  if (!m?.alive || m.away || !m.inLaw || m.concubine || a.spouseId !== m.id) return '只管自己的婚事';
  if ((m.bond ?? 50) >= 35 && !affairsOf(s).length) return '情分还在，不到这一步';
  return planWhy(s);
}
export function partFrom(s: GameState, id: string): string {
  const m = byId(s, id);
  const why = partWhy(s, m);
  if (why) return why;
  s.rep = clamp(s.rep - 3, 0, 100);
  partWays(s, m!);
  return spendMonth(s, 'kin', `和${m!.name}${s.year < 1950 ? '和离' : '离了婚'}。`);
}
/** 夫妻分开：人走了，孩子留在家里；家谱上仍记着 */
function partWays(s: GameState, m: Member): void {
  const sp = spouseOf(s, m);
  if (!sp || !m.inLaw || m.id === s.headId) return;
  if (sp.spouseId === m.id) sp.spouseId = null;
  m.rewed = s.year;
  m.away = true;
  if (s.regentId === m.id) s.regentId = null;
  s.suitors = [];
  s.suitorsFor = undefined;
  const kids = kidsOf(s, m).some((k) => k.alive && !k.away && k.parents.includes(sp.id) && ageOf(s, k) < 18);
  log(s, `${sp.name}和${m.name}${s.year < 1950 ? '和离' : '离了婚'}，${m.name}离开了家。${kids ? '孩子留在家里。' : ''}`, true);
}
export function applyWho(s: GameState, m: Member, w: NonNullable<Fx['who']>): void {
  if (w.health) m.health = clampHealth(m.health + w.health);
  if (w.talent) m.talents[w.talent] = clamp(m.talents[w.talent] + 1, 1, 10);
  if (w.edu) m.edu += w.edu;
  if (w.cure) m.ill = undefined;
  if (w.mend) m.flaw = undefined;
  if (w.bond) addBond(m.inLaw ? m : spouseOf(s, m) ?? m, w.bond);
  if (w.tie) {
    const o = w.tie === 'widow' ? widowFor(s, m) : w.tie === 'foster' ? fosterFor(s, m) : w.tie === 'blood' ? bloodFor(s, m) : w.tie === 'son' ? sonFor(s, m) : actor(s);
    if (o && !hiddenKin(m, o)) s.ties = [...tiesOf(s), { a: m.id, b: o.id, kind: w.tie === 'son' ? 'step' : w.tie, since: s.year }];
  }
  if (w.wed) wedPair(s, m, w.wed === 'widow' ? widowFor(s, m) : fosterFor(s, m));
  if (w.give) { const son = sonFor(s, m); if (son) { m.concubine = undefined; wedPair(s, son, m); } }
  if (w.leave) partWays(s, m);
  // 父亲还在，送走的只是他的妾，不能连父亲一起送出门
  if (w.away && m.concubine && spouseOf(s, m)) partWays(s, m);
  else if (w.away || w.back) {
    const group = houseOf(s, m);
    for (const x of group) x.away = !!w.away;
    if (s.kinMatch && group.some((x) => x.id === s.kinMatch!.id)) s.kinMatch = null;
    const sp = spouseOf(s, m);
    if (w.back && sp) m.wed = sp.wed = s.year;
  }
}

/** 事件卡领养的孩子年龄：卡面写婴儿的 0–1 岁，托孤的稍大 */
const ADOPT_AGES: Record<string, [number, number]> = {
  a_foundling: [0, 1], wetnurse: [0, 1], g_help: [3, 10], orphan_bowl: [0, 1], ec_foundling: [0, 1], a_orphan_kin: [3, 10], a_hungry: [2, 6], a_work_orphan: [8, 14], a_welfare: [2, 10], second_child: [0, 3],
};
let adoptCard = '';
function adoptDirect(s: GameState, kind: 'kin' | 'foster' | 'legal'): void {
  const [lo, hi] = ADOPT_AGES[adoptCard] ?? ADOPT_AGES[adoptCard.replace(/^ec_\d{4}s_/, '')] ?? (kind === 'kin' ? [3, 10] : [0, 6]);
  takeOrphan(s, genOrphan(s, kind, lo, hi));
}

// ——— 成员生灭 ———
export function killMember(s: GameState, m: Member, why: string): void {
  if (!m.alive) return;
  m.alive = false;
  m.death = s.year;
  m.health = 0;
  log(s, `${m.name}${why === '' ? '去世' : why}，享年${s.year - m.birth}岁。`, m.id === s.headId, m);
}

/** 把体质的影响说成一句话；和常人差不多就不说 */
export function bodyNote(m: Member): string {
  const worn = wornNote(m);
  return worn ? `${bodyWord(m)}；${worn}` : bodyWord(m);
}
function bodyWord(m: Member): string {
  const r = Math.round((bodyRisk(m) - 1) * 10);
  if (r === 0) return '体质和常人差不多';
  return r < 0 ? `体质结实，得病、去世的几率比常人低${CN_TENTH[-r]}成` : r >= 10 ? '体质很弱，得病、去世的几率比常人高一倍上下' : `体质偏弱，得病、去世的几率比常人高${CN_TENTH[r]}成`;
}
const CN_TENTH = ['', '一', '两', '三', '四', '五', '六', '七', '八', '九'];
const HEALTH_DELTA: [number, number][] = [[24, 0], [34, -1], [44, -2], [54, -2], [64, -3], [74, -3], [84, -4], [200, -4]];
export function birthChance(s: GameState, woman: Member): number {
  const age = ageOf(s, woman);
  const base = age < 18 ? 0 : age <= 24 ? 0.35 : age <= 29 ? 0.3 : age <= 34 ? 0.22 : age <= 39 ? 0.14 : age <= 44 ? 0.06 : age <= 49 ? 0.015 : age <= 56 ? 0.001 : 0;
  const mod = s.year >= 1980 ? 0.7 : s.year >= 1950 ? 0.9 : 1;
  return base * mod * (woman.infertile ? 0.05 : 1);
}

function surnameFor(s: GameState, k: 'head' | 'spouse', other?: Member): string {
  if (k === 'spouse' && other) return other.name.slice(0, 1);
  return s.familyName;
}

function bornChild(s: GameState, a: Member, b: Member): Member {
  const sex: Sex = rnd(s) < 0.5 ? 'm' : 'f';
  // 入门的一方：两头婚的当家夫妻，孩子或随当家人姓或随入门一方姓；其余一律随本家姓
  const inLaw = a.inLaw && !b.inLaw ? a : b.inLaw && !a.inLaw ? b : undefined;
  const headCouple = a.id === s.headId || b.id === s.headId;
  const outside = !!(a.out || b.out);
  const t: 'head' | 'spouse' = inLaw && outside ? 'spouse' : inLaw && headCouple && s.marriage === '两头婚' ? pick(s, ['head', 'spouse'] as const) : 'head';
  const sur = surnameFor(s, t, inLaw);
  const k = makeMember(s, {
    sex, name: genName(s, sex, sur), birth: s.year, parents: [a.id, b.id], talents: clampTalents(talentsFrom(s, a, b)), surnameFrom: t,
    health: ri(s, 70, 95), away: a.away || b.away, shu: a.concubine || b.concubine || undefined,
  });
  s.members.push(k);
  return k;
}

function pairs(s: GameState): [Member, Member][] {
  const out: [Member, Member][] = [];
  for (const m of alive(s)) {
    const sp = m.rewed && m.concubine ? undefined : spouseOf(s, m);
    if (sp && sp.away === m.away && ((sp.spouseId === m.id && m.id < sp.id) || m.concubine)) out.push([m, sp]);
  }
  return out;
}

function giveJob(s: GameState, m: Member): void {
  const parentJobs = m.parents.map((id) => byId(s, id)?.job).filter(Boolean) as string[];
  const open = openJobs(s, m);
  const pool = open.length ? open : [FALLBACK_JOB];
  const j = weighted(s, pool, (x) => (parentJobs.includes(x.id) ? 4 : 1) * (3 / Math.sqrt(x.base)) * (0.6 + m.talents[x.talent] / 8) * (m.aim === x.talent ? (m.aimed ? 8 : 2.5) : 1)) ?? pool[0];
  m.job = j.id;
  // 照着志向学过几年的，入行就比别人熟
  m.jobYears = m.aimed && m.aim === j.talent ? 2 : 0;
}

// ——— 相亲 ———
/** 对象多大年纪。中年以后说亲，三位里有年纪相当的，也有小一截的：老夫少妻、女大男小都可能 */
function suitorAgeFor(s: GameState, a: Member, slot: number): number {
  const age = ageOf(s, a);
  const near = age + ri(s, -4, 5);
  if (age < 36 || slot === 2) return clamp(near, KIN_WED_AGE, 70);
  const old = s.year < 1950;
  if (a.sex === 'f') return slot === 0 ? Math.max(KIN_WED_AGE, age - ri(s, 5, 15)) : clamp(near, KIN_WED_AGE, 70);
  if (slot === 0) return old ? ri(s, KIN_WED_AGE, Math.min(28, age - 12)) : chance(s, 0.5) ? Math.max(20, age - ri(s, 12, 25)) : clamp(near, KIN_WED_AGE, 70);
  return Math.max(KIN_WED_AGE, age - (old ? ri(s, 8, Math.max(9, Math.round(age * 0.45))) : ri(s, 3, 12)));
}
export function genSuitors(s: GameState, who?: Member, kind?: 'concubine'): Suitor[] {
  const a = who ?? actor(s);
  const age = ageOf(s, a);
  const want: Sex = a.sex === 'm' ? 'f' : 'm';
  const out: Suitor[] = [];
  const turn = ri(s, 0, 2);
  for (let i = 0; i < 3; i++) {
    const suitorAge = kind ? ri(s, KIN_WED_AGE, 30) : suitorAgeFor(s, a, (i + turn) % 3);
    const widowed = suitorAge >= 50 ? chance(s, 0.75) : suitorAge >= 36 ? chance(s, 0.45) : chance(s, kind || age >= 36 ? 0.15 : 0.06);
    /** 对方小得多：多半家境平常，聘礼也要得多 */
    const gap = Math.max(0, age - suitorAge - 8);
    const family = clamp((kind ? ri(s, 1, 4) : gap > 4 ? ri(s, 1, 6) : ri(s, 2, 9)) + (kind || !rankOn(s) ? 0 : Math.floor((rankOf(s) * rankWeight(s.year) + 1) / 2)), 1, 10);
    const virtue = ri(s, 3, 9);
    const skill = ri(s, 3, 9);
    const looks = ri(s, 3, 9);
    const dowry = kind ? -ri(s, 8, 16) : Math.round((family - 5) * 2 + ri(s, -2, 3) - gap / 5);
    // 带来的孩子至少比对方小 16 岁，所以对方要满 20 才可能带孩子
    const hasKid = !kind && widowed && suitorAge >= 20 ? chance(s, 0.5) : false;
    const sur = spouseSurname(s);
    out.push({
      id: 'su' + s.nextId++, name: genName(s, want, sur, s.year - suitorAge), sex: want, age: suitorAge,
      family, virtue, skill, looks, dowry, widowed, hasKid, flaw: chance(s, 0.35) ? pick(s, FLAWS) : null, revealed: false, talents: talentsFrom(s),
    });
  }
  // 街坊家有合适的单身人，交情够就也在里头；知根知底，不用打听
  const q = kind ? undefined : folkFor(s, want, age - (age >= 36 ? 9 : 5), age + 5, 50);
  if (q) out[2] = { ...out[2], name: q.p.name, age: folkAge(s, q.p), widowed: false, hasKid: false, revealed: true, nb: q.p.id };
  return out;
}
/** 在世的妾 */
export const concubinesOf = (s: GameState, m: Member): Member[] => s.members.filter((x) => x.alive && x.concubine && !x.rewed && x.spouseId === m.id);
/** 1950 年婚姻法以前，男当家人有妻在堂，还可以纳妾 */
export function concubineWhy(s: GameState): string | null {
  const a = actor(s);
  if (s.year >= 1950) return '婚姻法行了一夫一妻';
  if (a.sex !== 'm') return '只有男当家人可以';
  if (ageOf(s, a) < 25) return '年纪还轻';
  if (!spouseOf(s, a)) return '还没有妻子，先托人说媒';
  if (concubinesOf(s, a).length >= 2) return '已经有两房妾了';
  if (home(s).length >= HOME_CAP + homeRoom(s)) return '家里住不下了';
  return null;
}
export function takeConcubine(s: GameState, suitorId: string): string {
  const a = actor(s);
  const su = s.suitors.find((x) => x.id === suitorId);
  const why = s.phase !== 'plan' ? '现在不能行动' : concubineWhy(s);
  if (why) return why;
  if (!su || s.suitorsFor !== 'concubine') return '没有这位对象';
  const price = -su.dowry * factor(s);
  if (s.assets.cash < price) return `聘金不够，要备 ${moneyText(s, price)}`;
  s.assets.cash -= price;
  const c = makeMember(s, {
    sex: 'f', name: su.name, birth: s.year - su.age, talents: su.talents, spouseId: a.id, inLaw: true, concubine: true, flaw: su.flaw ?? undefined, ...suitTraits(su),
    health: su.flaw === '身体有隐疾' ? 55 : ri(s, 70, 92), surnameFrom: 'spouse', infertile: chance(s, 0.03),
  });
  giveJob(s, c);
  s.members.push(c);
  s.suitors = [];
  s.suitorsFor = undefined;
  // 没有儿子而纳妾，乡里不说什么；儿子都有了还纳，就有闲话，民国以后更甚
  const sons = s.members.some((m) => m.alive && m.sex === 'm' && m.parents.includes(a.id));
  const talk = s.year >= 1912 ? 4 : sons ? 2 : 0;
  s.rep = clamp(s.rep - talk, 0, 100);
  const wife = spouseOf(s, a);
  if (wife) addBond(wife, -15);
  const text = `${a.name}纳了${c.name}为妾。${talk ? '街坊有些闲话。' : ''}`;
  log(s, text, true);
  surprise(s, su);
  pushMonthLog(s, text);
  return text;
}
/** 旧时妾可以放归，也可以转赠，由不得她自己；民国以后不许再送人 */
export const GIFT_END = 1912;
const RUN_OFF = 0.3;
export const releaseCost = (s: GameState): number => 6 * factor(s);
export const giftBack = (s: GameState): number => 12 * factor(s);
export function sendWhy(s: GameState, c: Member | undefined, how: 'free' | 'gift'): string | null {
  if (!c?.alive || c.away || c.rewed || !c.concubine || c.spouseId !== actor(s).id) return '不归你做主';
  if (how === 'gift' && s.year >= GIFT_END) return '如今不许拿人送人';
  if (how === 'free' && s.assets.cash < releaseCost(s)) return '现钱不够';
  return planWhy(s);
}
export function sendConcubine(s: GameState, id: string, how: 'free' | 'gift'): string {
  const c = byId(s, id);
  const why = sendWhy(s, c, how);
  if (why) return why;
  const a = actor(s);
  const wife = spouseOf(s, a);
  const kids = kidsOf(s, c!).filter((k) => k.alive && !k.away);
  partWays(s, c!);
  s.ties = tiesOf(s).filter((t) => t.a !== id && t.b !== id);
  if (wife) addBond(wife, 5);
  let text: string;
  if (how === 'free') {
    s.assets.cash -= releaseCost(s);
    s.rep = clamp(s.rep + 1, 0, 100);
    text = `${a.name}还了${c!.name}的身契，备下盘缠，由她自己去过日子。`;
  } else if (chance(s, RUN_OFF)) {
    s.rep = clamp(s.rep - 3, 0, 100);
    text = `说好了要把${c!.name}送人，临行前一夜，她自己走了，再没有音信。`;
  } else {
    s.rep = clamp(s.rep - 1, 0, 100);
    s.assets.cash += giftBack(s);
    for (const n of ensureNeighbors(s)) n.relation = clamp(n.relation + 2, 0, 100);
    text = `${a.name}把${c!.name}转赠给了一位朋友，对方回了 ${moneyText(s, giftBack(s))} 的礼。没有人问过她愿不愿意。`;
  }
  if (kids.length) {
    for (const k of kids) k.health = clampHealth(k.health - 4);
    text += `${kids.map((k) => k.name).join('、')}留在家里，好些天不说话。`;
  }
  log(s, text, true);
  return spendMonth(s, 'kin', text);
}
/** 朋友送来的妾 */
function giftIn(s: GameState): string {
  const a = actor(s);
  const birth = s.year - ri(s, 18, 26);
  const c = makeMember(s, { sex: 'f', name: genName(s, 'f', spouseSurname(s), birth), birth, talents: talentsFrom(s), spouseId: a.id, inLaw: true, concubine: true, surnameFrom: 'spouse', bond: 35, virtue: 6, keep: 5, health: ri(s, 70, 92) });
  giveJob(s, c);
  s.members.push(c);
  const wife = spouseOf(s, a);
  if (wife) addBond(wife, -12);
  log(s, `朋友把${c.name}送到家里，${a.name}收作了妾。`, true);
  return `她叫${c.name}，${ageOf(s, c)}岁。`;
}
export function promoteWhy(s: GameState, c: Member | undefined): string | null {
  const a = actor(s);
  if (!c?.alive || c.away || !c.concubine || c.spouseId !== a.id) return '不能扶正';
  if (spouseOf(s, a)) return '妻子还在堂';
  return planWhy(s);
}
/** 妻子过世以后，把妾扶为正室 */
export function promoteConcubine(s: GameState, id: string): string {
  const c = byId(s, id);
  const why = promoteWhy(s, c);
  if (why) return why;
  const a = actor(s);
  a.spouseId = c!.id;
  c!.concubine = undefined;
  const own = kidsOf(s, c!);
  for (const k of own) k.shu = undefined;
  s.suitors = [];
  s.suitorsFor = undefined;
  const text = `${a.name}把${c!.name}扶为正室。${own.some((k) => k.alive) ? '她的孩子从此算嫡出。' : ''}`;
  log(s, text, true);
  return spendMonth(s, 'kin', text);
}
/** 妾跟着男人走：他分出去、回乡，她和未成年的孩子一起 */
function keepTogether(s: GameState): void {
  for (const c of s.members) {
    const man = c.alive && c.concubine && !c.rewed ? spouseOf(s, c) : undefined;
    if (!man || man.away === c.away) continue;
    for (const x of [c, ...s.members.filter((k) => k.alive && k.id !== s.headId && ageOf(s, k) < 18 && k.parents.includes(c.id))]) x.away = man.away;
  }
}
export const marriageStyle = (s: GameState): string => eraOf(s.year).marriage;

/** 没打听就成了亲，过门以后才晓得毛病 */
function surprise(s: GameState, su: Suitor): string {
  if (!su.flaw || su.revealed) return '';
  const t = `过了门才晓得，${su.name}${su.flaw}。`;
  log(s, t);
  return t;
}
export function marry(s: GameState, su: Suitor, type: GameState['marriage'] = '娶妻'): string {
  const a = actor(s);
  if (spouseOf(s, a)) return '你已经成家了';
  const f = factor(s);
  const sp = makeMember(s, {
    sex: su.sex, name: su.name, birth: s.year - su.age, talents: su.talents, spouseId: a.id, inLaw: true, flaw: su.flaw ?? undefined, ...suitTraits(su),
    health: su.flaw === '身体有隐疾' ? 55 : ri(s, 70, 92), surnameFrom: 'spouse', infertile: chance(s, 0.03),
  });
  giveJob(s, sp);
  a.spouseId = sp.id;
  s.members.push(sp);
  leaveFolk(s, su.nb, 20, `${su.name}和${a.name}成了亲，两家成了亲家。`);
  s.everMarried = true;
  s.marriage = type;
  // 亲事定了，媒人带来的其余几位就散了
  s.suitors = [];
  s.suitorsFor = undefined;
  // 聘礼不够：差额记成债（赊欠），不拦着成亲
  s.assets.cash += su.dowry * f;
  let owed = 0;
  if (s.assets.cash < 0) {
    owed = -s.assets.cash;
    s.assets.debt += owed;
    s.assets.cash = 0;
  }
  s.rep = clamp(s.rep + Math.round(su.family / 3), 0, 100);
  s.favors.push({ who: `${su.name.slice(0, 1)}家（姻亲）`, kind: su.family >= 6 ? '人欠我们' : '欠人情', value: 1, year: s.year });
  // 带来的孩子：比对方小 16 岁以上；孩子是对方的，不是当家人亲生的
  if (su.hasKid && su.age >= 20) {
    const kid = makeMember(s, { sex: rnd(s) < 0.5 ? 'm' : 'f', name: '', birth: s.year - ri(s, 2, Math.min(12, su.age - 16)), parents: [sp.id], surnameFrom: 'spouse' });
    kid.name = genName(s, kid.sex, su.name.slice(0, 1), kid.birth);
    s.members.push(kid);
  }
  log(s, `${a.name}与${su.name}成了亲（${type}）。`, true);
  const late = surprise(s, su);
  if (owed > 0) log(s, `聘礼凑不齐，差的 ${moneyText(s, owed)} 先赊着，记在了账上。`);
  if (su.hasKid && su.age >= 20) log(s, `${su.name}前头生的孩子，一起进了门。`);
  pic(s, 'wedding', `${s.year}年，${a.name}与${su.name}成了亲。${marriageStyle(s)}。`);
  return `你与${su.name}成了亲。${owed > 0 ? `聘礼差 ${moneyText(s, owed)}，记了债。` : ''}${late}`;
}

// ——— 给家里人张罗婚事 ———
export const KIN_WED_AGE = 18;
/** 能不能给这位家人说亲；null 表示可以 */
export function kinWedWhy(s: GameState, m: Member | undefined): string | null {
  if (!m || !m.alive || m.away) return '不在家里';
  if (m.id === s.headId || m.id === actor(s).id) return '当家人的婚事请用“托人说媒”';
  if (m.inLaw) return '这位是嫁娶进门的家人';
  if (spouseOf(s, m)) return '已经成家了';
  if (ageOf(s, m) < KIN_WED_AGE) return `满 ${KIN_WED_AGE} 岁才能说亲`;
  if (ageOf(s, m) > 60) return '年纪大了，不再张罗';
  return null;
}
function planWhy(s: GameState): string | null {
  if (s.phase !== 'plan') return '现在不能行动';
  if (s.ap < 1) return '这一年的 12 个月已用完，请结岁';
  if (ageOf(s, actor(s)) < 18) return '代管期内只能休养';
  return null;
}
function spendMonth(s: GameState, tag: string, msg: string): string {
  const mon = currentMonth(s);
  consumeMonth(s);
  s.acted.push(tag);
  pushMonthLog(s, msg, mon);
  return msg;
}
/** 规劝毛病；隐疾是花钱调养。月月可去，同一年里说多了惹人烦 */
export const mendCost = (s: GameState, m: Member): number => (m.flaw === SICKLY ? doctorCost(s) * 3 : 0);
export function mendWhy(s: GameState, m: Member | undefined): string | null {
  if (!m?.alive || m.away || !m.flaw) return '没有要管的毛病';
  if (s.assets.cash < mendCost(s, m)) return '现钱不够';
  return planWhy(s);
}
export function mendFlaw(s: GameState, id: string): string {
  const m = byId(s, id);
  const why = mendWhy(s, m);
  if (why) return why;
  const sick = m!.flaw === SICKLY;
  s.assets.cash -= mendCost(s, m!);
  const again = m!.flawAt === s.year;
  m!.flawAt = s.year;
  if (chance(s, mendChance(s, m!))) {
    const was = m!.flaw;
    m!.flaw = undefined;
    if (sick) m!.health = clampHealth(m!.health + 12);
    if (m!.bond !== undefined) addBond(m!, 6);
    const t = sick ? `调养了一个月，${m!.name}的病根去了。` : was === '有旧相好' ? `话说开了，${m!.name}和从前的人断了往来。` : `劝了一个月，${m!.name}真把“${was}”的毛病改了。`;
    log(s, t);
    return spendMonth(s, 'kin', t);
  }
  if (sick) m!.health = clampHealth(m!.health + 3);
  else if (m!.bond !== undefined) addBond(m!, again ? -6 : -3);
  return spendMonth(s, 'kin', sick ? `药吃了一个月，${m!.name}好了些，病根还在。` : `${m!.name}听得不耐烦，没劝动。`);
}
/** 陪陪妻子（丈夫）：花一个月，情分涨一截 */
export function companyWhy(s: GameState, m: Member | undefined): string | null {
  const a = actor(s);
  if (!m?.alive || m.away || (m.spouseId !== a.id && a.spouseId !== m.id)) return '只陪自己的家室';
  if ((m.bond ?? 50) >= 98) return '已经好得不能再好了';
  return planWhy(s);
}
export function keepCompany(s: GameState, id: string): string {
  const m = byId(s, id);
  const why = companyWhy(s, m);
  if (why) return why;
  addBond(m!, 8);
  for (const x of [m!, actor(s)]) x.health = clampHealth(x.health + 2);
  return spendMonth(s, 'kin', `放下手里的事，陪${m!.name}过了一个月。`);
}
/** 托媒人给家人说亲，花一个月，带来三位对象 */
export function kinMatch(s: GameState, id: string): string {
  const m = byId(s, id);
  const why = planWhy(s) ?? kinWedWhy(s, m);
  if (why) return why;
  s.kinMatch = { id, suitors: genSuitors(s, m).map((x) => ({ ...x, hasKid: false })) };
  return spendMonth(s, 'kin', `托媒人给${m!.name}说亲，来了三位对象。`);
}
export function askKin(s: GameState, suitorId: string): string {
  const why = planWhy(s);
  if (why) return why;
  const t = s.kinMatch?.suitors.find((x) => x.id === suitorId);
  if (!t || t.revealed) return '没有可打听的对象';
  t.revealed = true;
  return spendMonth(s, 'kin', t.flaw ? `打听到${t.name}：${t.flaw}。` : `打听到${t.name}：没发现什么毛病。`);
}
export type KinMode = 'in' | 'out';
/** 这门亲能说成的把握：看自家名声、对方家境；要对方离家进门更难些 */
export const kinChance = (s: GameState, su: Suitor, mode: KinMode): number =>
  clamp(0.75 + (s.rep - 35) / 200 - (su.family - 5) * 0.04 - (mode === 'in' && su.sex === 'm' ? 0.15 : 0) + (rankOn(s) ? rankOf(s) * 0.03 * rankWeight(s.year) : 0), 0.3, 0.95);
/** 嫁出去（或入赘到别家）时手头的进出，正数是收聘礼，负数是陪嫁妆，1840 年基准 */
export const outGift = (su: Suitor): number => Math.round((su.family - 4.5) * 1.5);
/** 定下亲事。对方未必答应；答应了就进门或离家 */
export function marryKin(s: GameState, suitorId: string, mode: KinMode): string {
  const km = s.kinMatch;
  const m = byId(s, km?.id ?? null);
  const su = km?.suitors.find((x) => x.id === suitorId);
  if (s.phase !== 'plan') return '现在不能行动';
  if (!km || !su || !m) return '没有这位对象';
  const why = kinWedWhy(s, m);
  if (why) return why;
  if (!chance(s, kinChance(s, su, mode))) {
    km.suitors = km.suitors.filter((x) => x.id !== suitorId);
    const no = `${su.name}那边没答应，这门亲没说成。`;
    pushMonthLog(s, no);
    return no;
  }
  const out = mode === 'out';
  applyFx(s, { cash: out ? outGift(su) : su.dowry });
  const p = makeMember(s, {
    sex: su.sex, name: su.name, birth: s.year - su.age, talents: su.talents, spouseId: m.id, inLaw: true, flaw: su.flaw ?? undefined, ...suitTraits(su),
    health: su.flaw === '身体有隐疾' ? 55 : ri(s, 70, 92), surnameFrom: 'spouse', infertile: chance(s, 0.03), away: out,
  });
  giveJob(s, p);
  s.members.push(p);
  m.spouseId = p.id;
  leaveFolk(s, su.nb, 20, `${su.name}和${m.name}成了亲，两家成了亲家。`);
  m.out = out || undefined;
  s.kinMatch = null;
  if (out) {
    leaveHome(s, m);
    s.favors.push({ who: `${su.name.slice(0, 1)}家（姻亲）`, kind: '人欠我们', value: 1, year: s.year });
  } else m.wed = p.wed = s.year;
  const text = out
    ? `${m.name}${m.sex === 'f' ? `嫁给了${p.name}` : `入赘到${p.name}家`}，离家过日子去了。`
    : `${m.name}成了亲，${p.name}${p.sex === 'f' ? '嫁' : '入赘'}进了门。`;
  log(s, text, true);
  pushMonthLog(s, text);
  pic(s, 'wedding', `${s.year}年，${m.name}与${p.name}成了亲。${marriageStyle(s)}。`);
  return out ? text : text + surprise(s, su);
}
/** 守寡（丧偶）的入门人去留：不能问时给出原因；当家人的长辈不问 */
export function stayWhy(s: GameState, m: Member | undefined): string | null {
  const d = m && byId(s, m.spouseId);
  if (!m?.alive || !m.inLaw || m.away || !d || d.alive) return '不必问';
  if ([s.headId, s.regentId, actor(s).id].includes(m.id) || d.id === s.headId) return '不必问';
  if (head(s).parents.some((p) => p === m.id || p === d.id) || ageOf(s, m) > 50) return '年纪大了，就在家里养老';
  if (m.rewed !== undefined) return '问过了，愿意留下';
  return planWhy(s);
}
/** 想另过的几率：年轻、膝下没有孩子的多半想走 */
export function leaveChance(s: GameState, m: Member): number {
  const kids = kidsOf(s, m).filter((k) => k.alive && !k.away).length;
  return clamp((ageOf(s, m) < 30 ? 0.7 : ageOf(s, m) < 40 ? 0.45 : 0.2) + (kids ? -0.15 * Math.min(3, kids) - 0.1 : 0.15), 0.05, 0.9);
}
/** 问问本人的打算，走不走由本人定；孩子留在本家 */
export function askStay(s: GameState, id: string): string {
  const m = byId(s, id);
  const why = stayWhy(s, m);
  if (why) return why;
  const ta = m!.sex === 'f' ? '她' : '他';
  const d = byId(s, m!.spouseId)!;
  if (!chance(s, leaveChance(s, m!))) {
    m!.rewed = 0;
    m!.health = clampHealth(m!.health + 4);
    return spendMonth(s, 'kin', `${m!.name}说，这里就是${ta}的家，愿意留下。`);
  }
  const gift = Math.min(s.assets.cash, 2 * factor(s));
  s.assets.cash -= gift;
  s.rep = clamp(s.rep + 1, 0, 100);
  m!.rewed = s.year;
  m!.away = true;
  const stay = kidsOf(s, m!).some((k) => k.alive && !k.away && ageOf(s, k) < 18);
  const text = `${d.name}身后，${m!.name}${m!.sex === 'f' ? '改嫁' : '另娶'}离开了家，家里备了份礼送${ta}。${stay ? '孩子留在本家。' : ''}`;
  log(s, text);
  return spendMonth(s, 'kin', text);
}
/** 离家；丧偶再婚的，未成年孩子跟着走 */
function leaveHome(s: GameState, m: Member): void {
  m.away = true;
  for (const k of s.members) if (k.alive && !k.away && k.id !== s.headId && k.parents.includes(m.id) && ageOf(s, k) < 18) k.away = true;
}

// ——— 安排家里人：教导、行当、分家、接回 ———
function teachOne(s: GameState, k: Member, key: TalentKey): string {
  k.talents[key] = clamp(k.talents[key] + 1, 1, 10);
  k.edu += 1;
  bumpStyle(s, 'study');
  return `你教${k.name}学了一阵${TALENT_NAME[key]}。`;
}
/** 指定教哪个孩子、教哪一样；和“教孩子”算同一种行动 */
export function teachKin(s: GameState, id: string, key: TalentKey): string {
  const why = planWhy(s);
  if (why) return why;
  const k = minors(s).find((m) => m.id === id);
  if (!k) return '只能教家里没成年的孩子';
  if (k.talents[key] >= 10) return `${k.name}的${TALENT_NAME[key]}已经到顶了`;
  const msg = teachOne(s, k, key) + festivalBonus(s, 'teach');
  return spendMonth(s, 'teach', msg);
}
/** 找得到的孩子：家里的，或没上家谱的 */
function kidFor(s: GameState, id: string): (Kid & { name?: string; health?: number; job?: string | null }) | string {
  const n = natById(s, id);
  if (n) return seeWhy(s, id) ?? readyNatural(s, n);
  return planWhy(s) ?? homeKids(s).find((m) => m.id === id && m.id !== actor(s).id) ?? '只能管家里没成年的孩子';
}
/** 成全孩子的志向：那样本事长得快，长大多半入这一行 */
export function backAim(s: GameState, id: string): string {
  const k = kidFor(s, id);
  if (typeof k === 'string') return k;
  if (!aimOpen(s, k)) return '这孩子的前程已经定了';
  const key = k.aim!;
  k.aimed = true;
  k.talents![key] = clamp(k.talents![key] + 2, 1, 10);
  k.edu += 1;
  k.health = clampHealth((k.health ?? 80) + 5);
  const n = natById(s, id);
  if (n) natBond(n, 15);
  const msg = `${k.name}想${AIM_TEXT[key]}，${actor(s).name}点了头，替这孩子找了师傅。`;
  log(s, msg);
  return spendMonth(s, 'kin', msg);
}
/** 劝孩子改走另一条路；说不动还伤和气，可以再劝 */
export function turnAim(s: GameState, id: string, key: TalentKey): string {
  const k = kidFor(s, id);
  if (typeof k === 'string') return k;
  if (!aimOpen(s, k)) return '这孩子的前程已经定了';
  if (key === k.aim) return '本来就是这个志向';
  const n = natById(s, id);
  if (!chance(s, turnChance(k, key))) {
    k.health = clampHealth((k.health ?? 80) - 3);
    if (n) natBond(n, -8);
    return spendMonth(s, 'kin', `劝${k.name}往后${AIM_TEXT[key]}，说不动，闷了好几天。`);
  }
  k.aim = key;
  k.aimed = true;
  k.talents![key] = clamp(k.talents![key] + 1, 1, 10);
  const msg = `${k.name}听了劝，往后去${AIM_TEXT[key]}。`;
  log(s, msg);
  return spendMonth(s, 'kin', msg);
}
/** 家里成年人能改做的行当，按天赋合不合适排 */
export function kinJobs(s: GameState, m: Member): { id: string; name: string; talent: TalentKey }[] {
  return openJobs(s, m).filter((j) => j.id !== m.job)
    .sort((a, b) => b.base * (0.7 + 0.06 * m.talents[b.talent]) - a.base * (0.7 + 0.06 * m.talents[a.talent]))
    .slice(0, 6).map((j) => ({ id: j.id, name: j.name, talent: j.talent }));
}
/** 换行当要从头学起，对方也未必听你的：天赋越对路越肯去 */
export const kinJobChance = (m: Member, talent: TalentKey): number => clamp(0.4 + m.talents[talent] * 0.06 + (m.aim === talent ? 0.15 : 0), 0.4, 0.95);
export function setKinJob(s: GameState, id: string, jobId: string): string {
  const why = planWhy(s);
  if (why) return why;
  const m = byId(s, id);
  if (!m?.alive || m.away || ageOf(s, m) < 16 || m.id === actor(s).id) return '不能给这位安排行当';
  const j = kinJobs(s, m).find((x) => x.id === jobId);
  if (!j) return '眼下没有这个行当';
  if (!chance(s, kinJobChance(m, j.talent))) return spendMonth(s, 'kinjob', `劝${m.name}改行做${j.name}，没说动。`);
  m.job = j.id;
  m.jobYears = 0;
  return spendMonth(s, 'kinjob', `${m.name}改了行，去做${j.name}，从头学起。`);
}
/** 一家子：本人、同在一处的配偶、没成年的孩子 */
function houseOf(s: GameState, m: Member): Member[] {
  const sp = spouseOf(s, m);
  return [m, ...(sp && sp.away === m.away ? [sp] : []), ...s.members.filter((k) => k.alive && k.id !== s.headId && k.away === m.away && ageOf(s, k) < 18 && (k.parents.includes(m.id) || (!!sp && k.parents.includes(sp.id))))];
}
export const settleCost = (s: GameState): number => 5 * factor(s);
export function splitWhy(s: GameState, m: Member | undefined): string | null {
  if (!m?.alive || m.away || m.inLaw) return '不能分出去';
  if (m.id === s.headId || m.id === s.regentId || ageOf(s, m) < 18 || spouseOf(s, m)?.id === s.headId) return '不能分出去';
  if (s.assets.cash < settleCost(s)) return `安家费不够，要备 ${moneyText(s, settleCost(s))}`;
  return null;
}
/** 给一笔安家费，让成年家人带着小家分出去另过 */
export function splitKin(s: GameState, id: string): string {
  const m = byId(s, id);
  const why = planWhy(s) ?? splitWhy(s, m);
  if (why) return why;
  s.assets.cash -= settleCost(s);
  for (const x of houseOf(s, m!)) x.away = true;
  keepTogether(s);
  if (s.kinMatch?.id === id) s.kinMatch = null;
  s.favors.push({ who: `${m!.name}（分家）`, kind: '人欠我们', value: 1, year: s.year });
  const text = `给了${m!.name}一笔安家费，分出去另立门户。`;
  log(s, text);
  return spendMonth(s, 'split', text);
}
export const HOME_CAP = 14;
/** 宅院越大，住得下的人越多 */
export const homeRoom = (s: GameState): number => (SCHOLAR_HOUSES[s.assets.house] ?? 0) * 4;
/** 当家人眼下配得上的士人宅院：做了两年以上才置办得起来 */
export function scholarHouse(s: GameState): string | null {
  if (classOfHead(s) !== '士' || (actor(s).jobYears ?? 0) < 2) return null;
  return actor(s).job === 'guan' ? '三进官宅' : '书香宅院';
}
export function recallWhy(s: GameState, m: Member | undefined): string | null {
  const h = head(s);
  if (!m?.alive || !m.away || m.inLaw) return '不能接回来';
  if (m.out) return '已经是别家的人了，逢年过节多走动';
  // 没成年的跟着爹娘过，不能单独领回来
  const folks = m.parents.map((p) => byId(s, p)).filter((p) => p?.alive);
  if (ageOf(s, m) < 18 && folks.some((p) => p!.away) && !folks.some((p) => !p!.away)) return '还小，跟着爹娘过；要回来得一家人一起回';
  const line = m.parents.includes(h.id) || m.parents.some((p) => h.parents.includes(p) || !!byId(s, p)?.parents.includes(h.id));
  if (!line) return '隔得远了，只能走动';
  if (home(s).length + houseOf(s, m).length > HOME_CAP + homeRoom(s)) return '家里住不下了';
  return null;
}
/** 劝在外的儿孙、兄弟姐妹搬回来住；名声好、家里没债更容易劝动 */
export const recallChance = (s: GameState): number => clamp(0.55 + (s.rep - 35) / 200 - (s.assets.debt > 0 ? 0.2 : 0) + 0.04 * workLv(s, 'hall'), 0.2, 0.9);
export function recallKin(s: GameState, id: string): string {
  const m = byId(s, id);
  const why = planWhy(s) ?? recallWhy(s, m);
  if (why) return why;
  if (!chance(s, recallChance(s))) return spendMonth(s, 'recall', `去劝${m!.name}搬回来，没劝动，说在外头过惯了。`);
  const group = houseOf(s, m!);
  for (const x of group) x.away = false;
  keepTogether(s);
  const sp = spouseOf(s, m!);
  if (sp) m!.wed = sp.wed = s.year;
  const text = `${m!.name}${group.length > 1 ? '一家' : ''}搬回来住了。`;
  log(s, text);
  return spendMonth(s, 'recall', text);
}

// ——— 生病与请大夫 ———
const ILLS = (year: number): string[] => (year < 1950 ? ['风寒', '咳喘', '痢疾', '热病'] : year < 1990 ? ['肺炎', '胃病', '肝炎', '哮喘'] : ['肺炎', '高血压', '心脏病', '胃病']);
/** 请大夫：花钱花一个月，能不能治好看运气，没治好也会减轻、今年更容易熬过去 */
export const doctorCost = (s: GameState): number => 2 * factor(s);
export function callDoctor(s: GameState, id: string): string {
  if (s.phase !== 'plan') return '现在不能行动';
  if (s.ap < 1) return '这一年的 12 个月已用完，请结岁';
  const m = byId(s, id);
  if (!m?.alive || m.away || !m.ill) return '没有要看的病';
  if (s.assets.cash < doctorCost(s)) return `现钱不够，请大夫需 ${moneyText(s, doctorCost(s))}`;
  s.assets.cash -= doctorCost(s);
  const ill = m.ill.name;
  const p = (s.year < 1900 ? 0.4 : s.year < 1950 ? 0.5 : 0.65) - (ageOf(s, m) >= 70 ? 0.15 : 0) - (ill === POX(s.year) ? 0.2 : 0);
  if (chance(s, p)) {
    m.ill = undefined;
    m.health = clampHealth(m.health + 10);
    return spendMonth(s, 'doctor', `请大夫给${m.name}看了${ill}，病好了。`);
  }
  m.ill.treated = true;
  m.health = clampHealth(m.health + 4);
  return spendMonth(s, 'doctor', `请大夫给${m.name}看了${ill}，还没断根，得慢慢养。`);
}
/** 年终：有病的或好转或加重，没病的可能染病 */
function settleIllness(s: GameState, m: Member, lines: string[]): void {
  const age = ageOf(s, m);
  if (m.ill) {
    if (chance(s, (m.ill.name === POX(s.year) ? 0.1 : 0.35) + (m.health > 60 ? 0.15 : 0) + (m.ill.treated ? 0.25 : 0) + (m.talents.body - 6) * 0.04 + 0.05 * staffOf(s, 'maid'))) {
      lines.push(`${m.name}的${m.ill.name}好了。`);
      m.ill = undefined;
    } else {
      m.health = clampHealth(m.health - ri(s, 4, 9));
      m.ill.treated = false;
    }
    return;
  }
  const base = age < 6 ? 0.04 : age < 45 ? 0.015 : age < 65 ? 0.04 : 0.08;
  if (chance(s, base * bodyRisk(m) * (m.health < 40 ? 1.8 : 1) * (1 - 0.08 * staffOf(s, 'maid')))) {
    m.ill = { name: pick(s, ILLS(s.year)), since: s.year };
    m.health = clampHealth(m.health - 6);
    lines.push(`${m.name}得了${m.ill.name}。`);
  }
}

// ——— 领养 ———
export function genOrphan(s: GameState, kind: Orphan['kind'], minAge = 0, maxAge = 12): Orphan {
  const sex: Sex = rnd(s) < 0.5 ? 'm' : 'f';
  const age = ri(s, minAge, maxAge);
  const notes = {
    kin: ['族人过世托孤', '兄弟家遭了难', '叔伯留下的孩子'],
    foster: ['灾年被弃在路边', '邻居养不起', '襁褓里塞着生辰纸条'],
    legal: ['福利院里等了三年', '民政手续已办好', '孤儿院送来'],
  }[kind];
  return { id: 'or' + s.nextId++, name: genName(s, sex, s.familyName, s.year - age), sex, age, talents: talentsFrom(s), kind, note: pick(s, notes), bornTo: `${randomSurname(s)}氏` };
}
export const adoptKindFor = (year: number): 'kin' | 'foster' | 'legal' => (year >= 1992 ? 'legal' : year >= 1900 ? 'foster' : 'kin');
export function takeOrphan(s: GameState, o: Orphan): Member {
  const origin: Origin = o.kind === 'kin' ? 'adopt_kin' : o.kind === 'foster' ? 'adopt_foster' : 'adopt_legal';
  const a = actor(s);
  const sp = spouseOf(s, a);
  // 和两位养父母都至少差 15 岁
  const age = Math.max(0, Math.min(o.age, ageOf(s, a) - 15, sp ? ageOf(s, sp) - 15 : 99));
  const k = makeMember(s, { sex: o.sex, name: o.name, birth: s.year - age, talents: o.talents, origin, bornTo: o.bornTo, surnameFrom: 'adoptive', parents: [] });
  s.members.push(k);
  s.adoptedCount += 1;
  bumpStyle(s, 'family', 2);
  k.parents = [a.id, ...(sp ? [sp.id] : [])];
  const rel = origin === 'adopt_kin' ? (o.sex === 'm' ? '嗣子' : '嗣女') : o.sex === 'm' ? '养子' : '养女';
  log(s, `${o.name}（${age}岁，${o.bornTo}家的孩子）${origin === 'adopt_kin' ? '过继' : origin === 'adopt_foster' ? '抱养' : '领养'}进了门，成了${a.name}${sp ? `与${sp.name}` : ''}的${rel}，叫${a.name}一声“${a.sex === 'm' ? '爹' : '娘'}”。`, true);
  pic(s, 'adopt', `${o.name}进了家门，写进家谱。`);
  return k;
}

// ——— 行动（按月度） ———
export type ActionId = 'work' | 'learn' | 'teach' | 'social' | 'rest' | 'match' | 'concubine' | 'ask' | 'adopt' | 'career' | 'write' | 'market' | 'temple' | 'letter';
export const ACTIONS: { id: ActionId; name: string; desc: string }[] = [
  { id: 'work', name: '打理营生', desc: '这个月多出点力，年内收入 +8%' },
  { id: 'learn', name: '钻研手艺', desc: '有机会涨一项天赋，行当更熟' },
  { id: 'teach', name: '教孩子', desc: '给未成年的孩子添一项天赋' },
  { id: 'social', name: '走动人情', desc: '花点钱，涨名声、拉近邻里' },
  { id: 'rest', name: '休养', desc: '全家恢复一点健康' },
  { id: 'market', name: '赶集置办', desc: '小做买卖或淘换些便宜物件' },
  { id: 'temple', name: '祭祖祈福', desc: '安抚家心，略涨名声与气色' },
  { id: 'letter', name: '寄家书', desc: '给旁支亲眷写信报平安' },
  { id: 'match', name: '托人说媒', desc: '按当年行情推出 3 位对象' },
  { id: 'concubine', name: '纳妾', desc: '有妻在堂，再添一房；要备聘金，家里多一口人' },
  { id: 'ask', name: '打听', desc: '翻出一位对象的隐藏信息' },
  { id: 'adopt', name: '过继/领养', desc: '想领养一个孩子，出 3 位候选' },
  { id: 'career', name: '立业', desc: '承家业或闯新行（每代一次）' },
  { id: 'write', name: '记《传家簿》', desc: '把家里的事写下来，完成心愿' },
];

export const currentMonth = (s: GameState): number => Math.max(1, Math.min(12, s.month ?? 1));

function pushMonthLog(s: GameState, text: string, m?: number): void {
  if (!text) return;
  const list = (s.monthLog ??= []);
  list.push({ month: m ?? currentMonth(s), text });
  if (list.length > 24) list.splice(0, list.length - 24);
}

function consumeMonth(s: GameState): void {
  s.ap = Math.max(0, s.ap - 1);
  const cur = currentMonth(s);
  s.month = s.ap > 0 ? Math.min(12, cur + 1) : 12;
}

/** 推进一个月；若已是腊月/本月无行动点，直接进入年度事件与结算 */
export function nextMonth(s: GameState): string {
  if (s.phase !== 'plan') return '';
  if (s.ap <= 1 || currentMonth(s) >= 12) {
    s.ap = 0;
    s.month = 12;
    endPlan(s);
    return '一年的月份走完了，且看今年世事。';
  }
  const m = currentMonth(s);
  consumeMonth(s);
  for (const x of home(s)) x.health = clampHealth(x.health + 1);
  const msg = `光阴一晃，到了 ${s.month} 月。`;
  pushMonthLog(s, '静度本月，一家人休养生息。', m);
  return msg;
}

/** 钱不够时成亲会赊欠：返回要赊的数额（0 表示够用） */
export function dowryShortfall(s: GameState, su: Suitor): number {
  return Math.max(0, -(s.assets.cash + su.dowry * factor(s)));
}

export function canAct(s: GameState, id: ActionId): string | null {
  const a = actor(s);
  if (s.phase !== 'plan') return '现在不能行动';
  if (s.ap < 1) return '这一年的 12 个月已用完，请结岁';
  if (ageOf(s, a) < 18 && id !== 'rest') return '代管期内只能休养';
  switch (id) {
    case 'teach': if (!minors(s).length) return '家里没有未成年的孩子'; break;
    case 'match': if (spouseOf(s, a)) return '你已经成家了'; if (a.concubine) return '守着这个家，不再另嫁'; break;
    case 'concubine': { const why = concubineWhy(s); if (why) return why; break; }
    case 'ask': if (!s.suitorsFor && spouseOf(s, a)) return '你已经成家了'; if (!s.suitors.some((x) => !x.revealed)) return '先托人说媒'; break;
    case 'adopt': if (minors(s).length >= ADOPT_CAP) return '家里的孩子已经够多了'; break;
    case 'career': if (hasFlag(s, `career_gen_${s.gen}`)) return '这一代已经立过业'; break;
    case 'write': if (!s.wishes.some((w) => !w.done && w.check === 'write')) return '没有要写的心愿'; break;
    default:
  }
  return null;
}

/** 当月节令加成：行动对得上节令就加名声、气色和小进项，返回要附在手记后面的话 */
function festivalBonus(s: GameState, id: string): string {
  const fest = festivalOfMonth(currentMonth(s));
  if (!fest || !fest.bonusActs.includes(id)) return '';
  s.rep = clamp(s.rep + 1, 0, 100);
  s.assets.cash += 0.8 * factor(s);
  for (const m of home(s)) m.health = clampHealth(m.health + 1);
  return `（应季 · ${fest.name}：名声、气色与小进项皆有加成！）`;
}

/** 可以“照去年安排”重复的日常行动；说媒、领养、立业、记心愿要玩家自己拿主意 */
const ROUTINE: readonly ActionId[] = ['work', 'learn', 'teach', 'social', 'rest', 'market', 'temple', 'letter'];
/** 去年做过、今年还能照做的日常行动 */
export const routineOf = (s: GameState): ActionId[] => (s.lastActs ?? []).filter((id): id is ActionId => ROUTINE.includes(id as ActionId));
/** 按去年的顺序把日常行动再做一遍，做不了的跳过，月份用完为止 */
export function repeatLastYear(s: GameState): string {
  if (s.phase !== 'plan') return '现在不能行动';
  const list = routineOf(s);
  if (!list.length) return '去年没有可以照做的安排';
  let done = 0;
  for (const id of list) {
    if (s.ap < 1) break;
    if (canAct(s, id)) continue;
    act(s, id);
    done += 1;
  }
  return done ? `照去年的安排忙了 ${done} 个月，还余 ${s.ap} 个月。` : '去年的安排今年都做不了';
}

/** target：打听时指定第几位对象的 id；不传则打听第一位没打听过的 */
export function act(s: GameState, id: ActionId, target?: string): string {
  const why = canAct(s, id);
  if (why) return why;
  const a = actor(s);
  let msg = '';
  switch (id) {
    case 'work':
      s.boost = Math.min(0.8, s.boost + 0.08);
      bumpStyle(s, 'work');
      msg = `这个月起早贪黑，营生多做了一些（年内加成 ${Math.round(s.boost * 100)}%）。`;
      break;
    case 'learn': {
      const j = jobById(a.job);
      const key = j && chance(s, 0.6) ? j.talent : pick(s, T_KEYS);
      const up = chance(s, 0.35);
      if (up) a.talents[key] = clamp(a.talents[key] + 1, 1, 10);
      a.jobYears += 0.25;
      bumpStyle(s, 'craft');
      bumpStyle(s, 'study');
      msg = up ? `下了苦功，${key === 'read' ? '读书' : key === 'calc' ? '算账' : key === 'craft' ? '手艺' : key === 'social' ? '交际' : '体质'}长进了一分。` : '你下了苦功，手上更熟了。';
      break;
    }
    case 'teach': {
      msg = teachOne(s, pick(s, minors(s)), pick(s, T_KEYS));
      break;
    }
    case 'social': {
      applyFx(s, { cash: -0.8 });
      s.rep = clamp(s.rep + 1, 0, 100);
      const nbs = ensureNeighbors(s);
      if (nbs.length) {
        const n = pick(s, nbs);
        n.relation = clamp(n.relation + ri(s, 3, 7), 0, 100);
      }
      bumpStyle(s, 'social');
      msg = '你走了几户人家，聊了不少，邻里更亲近了。';
      break;
    }
    case 'rest':
      for (const m of home(s)) m.health = clampHealth(m.health + 3);
      msg = '一家人好好歇了这个月，气色好多了。';
      break;
    case 'market': {
      const f = factor(s);
      if (chance(s, 0.65)) {
        const gain = ri(s, 1, 3) * 0.8 * f;
        s.assets.cash += gain;
        msg = `赶集顺手倒腾点小货，净赚 ${moneyText(s, gain)}。`;
      } else {
        s.rep = clamp(s.rep + 1, 0, 100);
        for (const m of home(s)) m.health = clampHealth(m.health + 1);
        msg = '逛了趟集市，买了些时令菜果，一家人欢喜。';
      }
      bumpStyle(s, 'risk', 0.5);
      break;
    }
    case 'temple': {
      applyFx(s, { cash: -0.4 });
      s.rep = clamp(s.rep + 1, 0, 100);
      for (const m of home(s)) m.health = clampHealth(m.health + 2);
      bumpStyle(s, 'family');
      msg = '点一炷香，向祖宗报个平安，心里踏实多了。';
      break;
    }
    case 'letter': {
      const f = factor(s);
      s.rep = clamp(s.rep + 1, 0, 100);
      const br = branchMembers(s);
      if (br.length) {
        const t = pick(s, br);
        if (chance(s, 0.4)) {
          s.favors.push({ who: `${t.name}（旁支）`, kind: '人欠我们', value: 1, year: s.year });
          msg = `你给${t.name}写了封家书，对方回信感念，记着你这份情。`;
        } else {
          const gift = 0.8 * f;
          s.assets.cash += gift;
          msg = `你给${t.name}寄去家书，捎回一点土仪（约 ${moneyText(s, gift)}）。`;
        }
      } else {
        msg = '你写了几封信寄给远房亲眷，打听着外头的光景。';
      }
      bumpStyle(s, 'family');
      break;
    }
    case 'concubine': s.suitors = genSuitors(s, a, 'concubine'); s.suitorsFor = 'concubine'; msg = '媒人带来了 3 位愿意做妾的。'; break;
    case 'match': s.suitors = genSuitors(s); s.suitorsFor = undefined; msg = `媒人带来了 3 位对象（${marriageStyle(s)}）。`; break;
    case 'ask': {
      const t = s.suitors.find((x) => !x.revealed && (!target || x.id === target));
      if (!t) return '没有可打听的对象';
      t.revealed = true;
      msg = t.flaw ? `打听到${t.name}：${t.flaw}。` : `打听到${t.name}：没发现什么毛病。`;
      break;
    }
    case 'adopt': s.orphans = [0, 1, 2].map(() => genOrphan(s, adoptKindFor(s.year), 0, s.year >= 1992 ? 10 : 6)); msg = '出来 3 位候选的孩子。'; break;
    case 'career': return '请选择具体的立业路径';
    case 'write': {
      const w = s.wishes.find((x) => !x.done && x.check === 'write');
      if (w) w.done = true;
      s.rep = clamp(s.rep + 2, 0, 100);
      bumpStyle(s, 'family');
      msg = `你把心愿“${w?.text ?? ''}”写进了《传家簿》。`;
      break;
    }
  }
  const m = currentMonth(s);
  msg += festivalBonus(s, id);
  consumeMonth(s);
  s.acted.push(id);
  pushMonthLog(s, msg, m);
  return msg;
}

/** 家族旁支：外迁、出嫁、分出去的在世血亲或姻亲 */
export function branchMembers(s: GameState): Member[] {
  return s.members.filter((m) => m.alive && m.away && !m.rewed);
}

/** 旁支按户归拢：一对夫妻带未成年孩子算一户，走动时找 rep */
export interface BranchHouse { rep: Member; spouse?: Member; kids: Member[] }
export function branchHouses(s: GameState): BranchHouse[] {
  const list = branchMembers(s);
  const used = new Set<string>();
  const out: BranchHouse[] = [];
  const adult = (m: Member): boolean => ageOf(s, m) >= 18;
  for (const m of [...list.filter((x) => adult(x) && !x.inLaw), ...list.filter((x) => adult(x) && x.inLaw), ...list.filter((x) => !adult(x))]) {
    if (used.has(m.id)) continue;
    used.add(m.id);
    const sp = spouseOf(s, m);
    const spouse = sp && sp.away && !used.has(sp.id) ? sp : undefined;
    if (spouse) used.add(spouse.id);
    const kids = adult(m) ? list.filter((k) => !adult(k) && !used.has(k.id) && k.parents.some((p) => p === m.id || p === spouse?.id)) : [];
    kids.forEach((k) => used.add(k.id));
    out.push({ rep: m, spouse, kids });
  }
  return out;
}

/** 左邻右舍互动：串门送礼 */
export function visitNeighbor(s: GameState, id: string): string {
  if (s.phase !== 'plan') return '现在不能行动';
  if (s.ap < 1) return '这一年的 12 个月已用完，请结岁';
  if (ageOf(s, actor(s)) < 18) return '代管期内暂不便串门';
  const nb = ensureNeighbors(s).find((x) => x.id === id);
  if (!nb) return '没找到这位邻居';
  const f = factor(s);
  const cost = 0.6 * f;
  if (s.assets.cash >= cost) s.assets.cash -= cost;
  nb.relation = clamp(nb.relation + ri(s, 7, 13), 0, 100);
  s.rep = clamp(s.rep + 1, 0, 100);
  const mon = currentMonth(s);
  const bonus = festivalBonus(s, 'neighbor');
  consumeMonth(s);
  s.acted.push('neighbor');
  let msg = `带着点心去${nb.name}家坐了坐，相谈甚欢（好感 ${nb.relation}）。`;
  if (nb.relation >= 75 && chance(s, 0.35)) {
    const gift = 1.2 * f;
    s.assets.cash += gift;
    msg = `去${nb.name}家串门，临走塞回一包干粮和谢礼（值 ${moneyText(s, gift)}）。`;
  }
  msg += bonus + overhear(s, nb);
  pushMonthLog(s, msg, mon);
  return msg;
}
/** 街坊家的事：替人瞒着、劝断、传出去、做媒。都花一个月 */
export function streetAct(s: GameState, id: string, how: 'hush' | 'part' | 'tell' | 'match'): string {
  if (ageOf(s, actor(s)) < 18) return '代管期内先顾着自家';
  const why = planWhy(s);
  if (why) return why;
  const nb = ensureNeighbors(s).find((x) => x.id === id);
  if (!nb) return '没找到这位邻居';
  if (how === 'match' ? !matchFor(s, nb) : !knownAffair(s, nb)) return '眼下没有这样的事';
  return spendMonth(s, 'neighbor', how === 'match' ? makeMatch(s, nb) : meddle(s, nb, how));
}

/** 街坊家这位能不能在外头安置：成年、没有相好；成了亲的也行，只是要多花钱、对方未必答应 */
export const folkOpen = (s: GameState, p: NbFolk): boolean => p.sex !== actor(s).sex && !loveOf(s, p.id) && folkAge(s, p) >= 18 && folkAge(s, p) <= 45;
/** 已成家的愿不愿意离了夫家：看两家交情和你的交际 */
export const folkYes = (s: GameState, n: Neighbor, p: NbFolk): number => (p.mate ? clamp(0.2 + (n.relation - 50) * 0.005 + actor(s).talents.social * 0.03, 0.1, 0.7) : 1);
/** 已成家的最少要备这些钱，单身的照平常 */
export const folkPrice = (s: GameState, p: NbFolk): number => pickPrice(s, 8) * (p.mate ? WIFE_TIMES : 1);
export function folkWhy(s: GameState, n: Neighbor, p: NbFolk): string | null {
  if (!folkOpen(s, p)) return '不能有这样的牵扯';
  const why = affairWhy(s);
  if (why) return why;
  if (n.host === p.id) return '要撑着自家门户，走不开';
  const need = p.mate ? 50 : 40;
  if (n.relation < need) return `两家还不熟，好感需到 ${need}`;
  return s.assets.cash < folkPrice(s, p) ? `现钱不够，要备 ${moneyText(s, folkPrice(s, p))}` : null;
}
export function courtFolk(s: GameState, id: string): string {
  const at = folkById(s, id);
  if (!at) return '不能有这样的牵扯';
  const { n, p } = at;
  const why = folkWhy(s, n, p);
  if (why) return why;
  const wed = !!p.mate;
  const mate = n.folk!.find((x) => x.id === p.mate)?.name;
  if (wed && !chance(s, folkYes(s, n, p))) {
    n.relation = clamp(n.relation - 15, 0, 100);
    s.rep = clamp(s.rep - 3, 0, 100);
    return spendMonth(s, 'affair', `${p.name}没有答应，往后见了你都绕着走。`);
  }
  s.assets.cash -= folkPrice(s, p);
  beginAffair(s, { ...genPick(s, []), name: p.name, sex: p.sex, birth: p.birth, looks: 8, nb: id, left: wed || undefined });
  const mine = `${actor(s).name}在外头安置了${p.name}，住在${affairHouse(0, s.year)}。`;
  return spendMonth(s, 'affair', wed ? `${mate ?? '夫家'}收了一笔钱，${s.year >= 1950 ? '办了离婚' : '写了和离的文书'}，只对外说过不到一处。${mine}` : mine);
}

/** 左邻右舍互动：搭伙帮衬（好感 >= 50） */
export function tradeNeighbor(s: GameState, id: string): string {
  if (s.phase !== 'plan') return '现在不能行动';
  if (s.ap < 1) return '这一年的 12 个月已用完，请结岁';
  if (ageOf(s, actor(s)) < 18) return '代管期内暂不便搭伙';
  const nb = ensureNeighbors(s).find((x) => x.id === id);
  if (!nb) return '没找到这位邻居';
  if (nb.relation < 50) return '交情还浅，好感需到 50';
  const f = factor(s);
  const gain = (1.5 + nb.relation / 60) * f;
  s.assets.cash += gain;
  nb.relation = clamp(nb.relation + 3, 0, 100);
  const a = actor(s);
  if (chance(s, 0.3)) a.talents.social = clamp(a.talents.social + 1, 1, 10);
  const mon = currentMonth(s);
  consumeMonth(s);
  s.acted.push('neighbor');
  const msg = `与${nb.name}（${nb.role}）搭伙忙活了一阵，分得 ${moneyText(s, gain)}。`;
  pushMonthLog(s, msg, mon);
  return msg;
}

/** 左邻右舍互动：周转借钱（好感 >= 60，每年限一次，记人情不计息） */
export function borrowNeighbor(s: GameState, id: string): string {
  if (s.phase !== 'plan') return '现在不能行动';
  if (s.ap < 1) return '这一年的 12 个月已用完，请结岁';
  if (ageOf(s, actor(s)) < 18) return '代管期内暂不便周转';
  const nb = ensureNeighbors(s).find((x) => x.id === id);
  if (!nb) return '没找到这位邻居';
  if (nb.relation < 60) return '交情不够，好感需到 60';
  if (nb.helped) return '今年已经找他家周转过了';
  const f = factor(s);
  const loan = 4 * f;
  s.assets.cash += loan;
  nb.helped = true;
  nb.relation = clamp(nb.relation - 5, 0, 100);
  s.favors.push({ who: `${nb.name}（邻里）`, kind: '欠人情', value: 1, year: s.year });
  const mon = currentMonth(s);
  consumeMonth(s);
  s.acted.push('neighbor');
  const msg = `向${nb.name}周转了 ${moneyText(s, loan)}，记下人情，不计利息。`;
  pushMonthLog(s, msg, mon);
  return msg;
}

/** 家族旁支互动：走动/寄家书 */
export function visitBranch(s: GameState, memberId: string): string {
  if (s.phase !== 'plan') return '现在不能行动';
  if (s.ap < 1) return '这一年的 12 个月已用完，请结岁';
  if (ageOf(s, actor(s)) < 18) return '代管期内暂不便走动';
  const m = byId(s, memberId);
  if (!m || !m.alive || !m.away) return '这位亲眷不在旁支名单里';
  const f = factor(s);
  s.rep = clamp(s.rep + 2, 0, 100);
  const mon = currentMonth(s);
  const bonus = festivalBonus(s, 'branch');
  consumeMonth(s);
  s.acted.push('branch');
  let msg = '';
  if (chance(s, 0.45)) {
    s.favors.push({ who: `${m.name}（旁支）`, kind: '人欠我们', value: 1, year: s.year });
    msg = `走动了${m.name}一家，帮着照应了些难处，他们记着这份情。`;
  } else {
    const gift = 1.1 * f;
    s.assets.cash += gift;
    msg = `去看了${m.name}一家，带回些特产与心意（值 ${moneyText(s, gift)}）。`;
  }
  msg += bonus;
  pushMonthLog(s, msg, mon);
  return msg;
}

export function careerOptions(s: GameState): { inherit: string | null; fresh: { id: string; name: string; cls: JobClass; need?: number }[] } {
  const a = actor(s);
  const last = s.jobChain[s.jobChain.length - 1];
  const j = jobById(last ?? null);
  const inherit = j && jobOpen(j, s.year, a.sex) ? j.id : null;
  // 士农工商各挑几样；识字不够的也列出来，好让人知道差多少
  const pool = jobsFor(s.year, a.sex).filter((x) => x.id !== a.job).sort((p, q) => q.from - p.from || q.base - p.base);
  const fresh = CLASS_LIST.flatMap((cls) => pool.filter((x) => jobClass(x.id) === cls).slice(0, 4).map((x) => {
    const need = jobNeed(s, x.id);
    return { id: x.id, name: x.name, cls, need: canDo(s, a, x.id) ? undefined : need };
  }));
  return { inherit, fresh };
}
export function doCareer(s: GameState, how: 'inherit' | string): string {
  if (canAct(s, 'career') && canAct(s, 'career') !== '请选择具体的立业路径') return canAct(s, 'career')!;
  const a = actor(s);
  const co = careerOptions(s);
  if (how === 'inherit') {
    if (!co.inherit) return '祖业已经没有了';
    a.job = co.inherit;
    a.jobYears = Math.max(a.jobYears, 6);
    s.assets.cash += 4 * factor(s);
    bumpStyle(s, 'craft', 2);
    log(s, `${a.name}承了祖传的营生：${jobById(co.inherit)?.name}。`);
  } else {
    const j = jobById(how);
    if (!j) return '没有这个行当';
    if (!canDo(s, a, j.id)) return `识字不够，做不了${j.name}`;
    a.job = j.id;
    a.jobYears = 0;
    s.rep = clamp(s.rep - 1, 0, 100);
    bumpStyle(s, 'risk', 2);
    log(s, `${a.name}闯进新行当：${j.name}，家里有人不以为然。`);
  }
  setFlag(s, `career_gen_${s.gen}`);
  consumeMonth(s);
  s.acted.push('career');
  return '立业成了。';
}

export function landPrice(s: GameState): number {
  return 6 * landMult(s.year) * factor(s);
}
/** 县城就这么大，田和铺面能买到的有限；事件送的、旧存档里超出的照样留着 */
export function buyLand(s: GameState, n = 1): string {
  const cap = landCap(s);
  if (s.assets.land + n > cap) return `附近能买的田都在你家名下了（${cap} 亩）`;
  const cost = landPrice(s) * n;
  if (s.assets.cash < cost) return `钱不够，置办${n > 1 ? ` ${n} 亩` : '一处'}地产需 ${moneyText(s, cost)}`;
  s.assets.cash -= cost;
  s.assets.land += n;
  s.rep = clamp(s.rep + 1, 0, 100);
  const text = `置办了${n > 1 ? ` ${n} 亩` : '一处'}地产，花去 ${moneyText(s, cost)}。`;
  log(s, text);
  return text;
}
export function repayDebt(s: GameState): string {
  if (s.assets.debt <= 0) return '目前没有欠债';
  if (s.assets.cash <= 0) return '手头没有现钱可还';
  const pay = Math.min(s.assets.cash, s.assets.debt);
  s.assets.cash -= pay;
  s.assets.debt -= pay;
  return s.assets.debt <= 0 ? `还清了 ${moneyText(s, pay)} 欠债，一身轻松！` : `先还了 ${moneyText(s, pay)}，还余 ${moneyText(s, s.assets.debt)}。`;
}
export function callFavor(s: GameState, idx: number): string {
  const fav = s.favors[idx];
  if (!fav || fav.kind !== '人欠我们') return '没有可兑现的人情';
  const f = factor(s);
  const gain = Math.max(1.5, fav.value * 2.5) * f;
  s.assets.cash += gain;
  s.rep = clamp(s.rep + 1, 0, 100);
  s.favors.splice(idx, 1);
  const msg = `兑现了「${fav.who}」的人情，得回 ${moneyText(s, gain)}。`;
  pushMonthLog(s, msg);
  return msg;
}
export function repayFavor(s: GameState, idx: number): string {
  const fav = s.favors[idx];
  if (!fav || fav.kind !== '欠人情') return '没有要还的人情';
  const f = factor(s);
  const cost = Math.max(1.2, fav.value * 2) * f;
  if (s.assets.cash < cost) return `手头现钱不够，还人情需备 ${moneyText(s, cost)}`;
  s.assets.cash -= cost;
  s.rep = clamp(s.rep + 2, 0, 100);
  s.favors.splice(idx, 1);
  const msg = `还清了「${fav.who}」的人情（花 ${moneyText(s, cost)}），名声更好了。`;
  pushMonthLog(s, msg);
  return msg;
}
/** 把“人欠我们”的人情一次兑现；手记只记一条 */
export function callAllFavors(s: GameState): string {
  const list = s.favors.filter((x) => x.kind === '人欠我们');
  if (!list.length) return '没有可兑现的人情';
  const gain = list.reduce((n, x) => n + Math.max(1.5, x.value * 2.5), 0) * factor(s);
  s.assets.cash += gain;
  s.rep = clamp(s.rep + list.length, 0, 100);
  s.favors = s.favors.filter((x) => x.kind !== '人欠我们');
  const msg = `一并兑现了 ${list.length} 笔人情，得回 ${moneyText(s, gain)}。`;
  pushMonthLog(s, msg);
  return msg;
}
/** 从最早的一笔起还人情，手头的钱够还几笔就还几笔 */
export function repayAllFavors(s: GameState): string {
  let paid = 0;
  let cost = 0;
  s.favors = s.favors.filter((x) => {
    const c = Math.max(1.2, x.value * 2) * factor(s);
    if (x.kind !== '欠人情' || s.assets.cash < c) return true;
    s.assets.cash -= c;
    cost += c;
    paid += 1;
    return false;
  });
  if (!paid) return '没有能还的人情，或手头现钱不够';
  s.rep = clamp(s.rep + paid * 2, 0, 100);
  const left = s.favors.filter((x) => x.kind === '欠人情').length;
  const msg = `还了 ${paid} 笔人情（花 ${moneyText(s, cost)}）${left ? `，还剩 ${left} 笔` : '，都还清了'}。`;
  pushMonthLog(s, msg);
  return msg;
}
export function takeVowNow(s: GameState, i: number): string {
  const msg = takeVow(s, i);
  if (s.vow) log(s, msg);
  return msg;
}
export function sellLand(s: GameState): string {
  if (s.assets.land < 1) return '没有地可卖';
  const v = 5 * landMult(s.year) * factor(s);
  s.assets.land -= 1;
  s.assets.cash += v;
  const msg = `卖掉一亩农田，得 ${moneyText(s, v)}。`;
  pushMonthLog(s, msg);
  return msg;
}

// ——— 固定资产：商铺门面与住宅 ———
export function shopPrice(s: GameState): number {
  return 16 * landMult(s.year) * factor(s);
}
export function buyShop(s: GameState): string {
  if ((s.assets.shops ?? 0) >= shopCap(s)) return `街上肯出手的门面都买下了（${shopCap(s)} 间）`;
  const cost = shopPrice(s);
  if (s.assets.cash < cost) return `钱不够，购置一间门面商铺需 ${moneyText(s, cost)}`;
  s.assets.cash -= cost;
  s.assets.shops = (s.assets.shops ?? 0) + 1;
  s.rep = clamp(s.rep + 2, 0, 100);
  const msg = `购置了一间临街门面（花 ${moneyText(s, cost)}），往后每年多一份铺租收益。`;
  log(s, msg, true);
  pushMonthLog(s, msg);
  return msg;
}
export function sellShop(s: GameState): string {
  if ((s.assets.shops ?? 0) < 1) return '没有门面可卖';
  const v = 13 * landMult(s.year) * factor(s);
  s.assets.shops = (s.assets.shops ?? 0) - 1;
  s.assets.cash += v;
  const msg = `转让了一间门面商铺，得 ${moneyText(s, v)}。`;
  pushMonthLog(s, msg);
  return msg;
}
export function shopUpgradePrice(s: GameState): number {
  const lv = s.assets.shopLevel ?? 1;
  return Math.round((lv === 1 ? 22 : 40) * landMult(s.year) * factor(s));
}
export function upgradeShop(s: GameState): string {
  if ((s.assets.shops ?? 0) < 1) return '先购置一间门面商铺，才能升级';
  const lv = s.assets.shopLevel ?? 1;
  if (lv >= 3) return '商铺已是最高等级「大商行」';
  const cost = shopUpgradePrice(s);
  if (s.assets.cash < cost) return `现钱不够，扩建升级需 ${moneyText(s, cost)}`;
  s.assets.cash -= cost;
  s.assets.shopLevel = lv + 1;
  s.rep = clamp(s.rep + 3, 0, 100);
  const name = SHOP_LEVEL_NAME[s.assets.shopLevel];
  const msg = `商铺扩建为「${name}」（花 ${moneyText(s, cost)}），所有门面铺租大幅提升！`;
  log(s, msg, true);
  pushMonthLog(s, msg);
  return msg;
}

// ——— 钱庄 / 银行：存款生息 ———
/** 汉代放债收息的叫子钱家，唐宋有柜坊，明清是钱庄 */
export const bankNameOf = (year: number): string => (year < 618 ? '子钱家' : year < 1400 ? '柜坊' : year < 1949 ? '钱庄' : '银行');
export const BANK_RATE = 0.04;
/** 足息只给头一截；存得太多，柜上只肯给薄息，免得几百年利滚利 */
export const BANK_FULL = 1000;
export const BANK_THIN = 0.01;
export const bankInterest = (s: GameState, bal = s.assets.bank ?? 0): number => {
  const full = Math.min(bal, BANK_FULL * factor(s));
  return full * BANK_RATE + (bal - full) * BANK_THIN;
};
export function depositBank(s: GameState, amount: number): string {
  const amt = Math.min(s.assets.cash, Math.max(0, amount));
  if (amt < 0.5) return '手头没有足够现钱可存';
  s.assets.cash -= amt;
  s.assets.bank = (s.assets.bank ?? 0) + amt;
  const msg = `存入${bankNameOf(s.year)} ${moneyText(s, amt)}（年息 ${Math.round(BANK_RATE * 100)}%）。`;
  pushMonthLog(s, msg);
  return msg;
}
export function withdrawBank(s: GameState, amount: number): string {
  const cur = s.assets.bank ?? 0;
  const amt = Math.min(cur, Math.max(0, amount));
  if (amt < 0.5) return `${bankNameOf(s.year)}里没有可取存款`;
  s.assets.bank = cur - amt;
  s.assets.cash += amt;
  const msg = `从${bankNameOf(s.year)}取出 ${moneyText(s, amt)}。`;
  pushMonthLog(s, msg);
  return msg;
}

export interface HouseOption { name: string; priceBase: number; desc: string }
export function houseCatalog(s: GameState): { name: string; price: number; desc: string }[] {
  const f = factor(s) * landMult(s.year);
  const opts: HouseOption[] = s.year < 1912
    ? [
      { name: '带天井的老屋', priceBase: 14, desc: '青砖小院，采光通透，住着舒心。' },
      { name: '临街铺面楼', priceBase: 22, desc: '前店后宅，体面气派，街坊高看一眼。' },
      { name: '二进院落', priceBase: 32, desc: '两进大院，宽敞体面，可容四世同堂。' },
      ...(classOfHead(s) === '士' ? [{ name: '书香宅院', priceBase: 44, desc: '前后两院，另起一座藏书楼。士人家才许这样盖；买下就是自家的，子孙改了行也住得。' }] : []),
      ...(actor(s).job === 'guan' ? [{ name: '三进官宅', priceBase: 60, desc: '三座楼、两重院，门前立着石狮。做官的人家才许这样盖；买下就传给子孙。' }] : []),
    ]
    : s.year < 1950
      ? [
        { name: '石库门里弄', priceBase: 18, desc: '石框木门，邻里烟火气足。' },
        { name: '临街铺面楼', priceBase: 24, desc: '商住一体，闹中取静。' },
        { name: '洋式小楼', priceBase: 36, desc: '带阳台的红砖洋楼，县里少见。' },
      ]
      : s.year < 1990
        ? [
          { name: '砖瓦平房', priceBase: 14, desc: '宽敞踏实，院里能种菜养鸡。' },
          { name: '自建二层楼', priceBase: 26, desc: '亮堂二层小楼，全村都羡慕。' },
        ]
        : [
          { name: '单元楼房', priceBase: 18, desc: '厨卫齐全，干净利落。' },
          { name: '电梯房', priceBase: 28, desc: '高层采光好，老人上下省力。' },
          { name: '新城公寓', priceBase: 40, desc: '小区绿化佳，学区与商超近便。' },
        ];
  return opts.map((o) => ({ name: o.name, price: Math.round(o.priceBase * f), desc: o.desc }));
}

/** 士人家住更大的宅院：做上士就换，做了官再扩；后人改了行，不是自家买下的慢慢就守不住 */
function settleScholarHouse(s: GameState, lines: string[]): void {
  const now = SCHOLAR_HOUSES[s.assets.house] ?? 0;
  const due = scholarHouse(s);
  const broke = !!s.debtCrisis && s.crisisYear === s.year;
  if (due && SCHOLAR_HOUSES[due] > now && !broke && s.assets.house !== '异乡租屋') {
    s.assets.house = due;
    const text = due === '三进官宅' ? `${actor(s).name}做了官，家里扩成了三进官宅，门前立起一对石狮。` : `${actor(s).name}成了读书人里的体面人，家里扩成了书香宅院，起了一座藏书楼。`;
    log(s, text, true);
    lines.push(text);
    return;
  }
  if (!now || s.assets.houseOwned) return;
  if (broke || s.year >= 1950 || (classOfHead(s) !== '士' && chance(s, 0.04))) {
    const old = s.assets.house;
    s.assets.house = houseFor(s.year, wealth(s) > 300 ? 1 : 0);
    const text = broke ? `债压得太重，${old}守不住了，一家人搬进了${s.assets.house}。` : s.year >= 1950 ? `${old}分给了好几户人家，自家搬进了${s.assets.house}。` : `家里早已没有人做士，${old}一间间典了出去，搬回了${s.assets.house}。`;
    log(s, text, true);
    lines.push(text);
  }
}

export function buyHouse(s: GameState, name: string): string {
  const item = houseCatalog(s).find((x) => x.name === name);
  if (!item) return '眼下没有这套宅子';
  if (s.assets.house === name && s.assets.houseOwned) return `你们家已经住在「${name}」里了`;
  if (s.assets.cash < item.price) return `现钱不够，购置「${name}」需 ${moneyText(s, item.price)}`;
  s.assets.cash -= item.price;
  s.assets.house = name;
  s.assets.houseOwned = true;
  s.rep = clamp(s.rep + 4, 0, 100);
  for (const m of home(s)) m.health = clampHealth(m.health + 4);
  const msg = `置办并搬进了「${name}」（花 ${moneyText(s, item.price)}），一家人喜气洋洋！`;
  log(s, msg, true);
  pushMonthLog(s, msg);
  return msg;
}

// ——— 商铺：传家宝买卖与百货 ———
export function buyableHeirlooms(s: GameState) {
  const owned = new Set(s.heirlooms.map((h) => h.name));
  const pawned = new Set((s.pawned ?? []).map((h) => h.name));
  return HEIRLOOMS.filter((h) => h.from <= s.year && h.to >= s.year && !owned.has(h.name) && !pawned.has(h.name)).slice(0, 6);
}
export function heirloomBuyPrice(s: GameState, base: number): number {
  return Math.round(base * 2.2 * factor(s));
}
export function buyHeirloom(s: GameState, defId: string): string {
  const def = HEIRLOOMS.find((x) => x.id === defId);
  if (!def) return '商铺里没有这件物件';
  if (s.heirlooms.some((h) => h.name === def.name)) return `家里已经有「${def.name}」了`;
  const price = heirloomBuyPrice(s, def.base);
  if (s.assets.cash < price) return `现钱不够，购置「${def.name}」需 ${moneyText(s, price)}`;
  s.assets.cash -= price;
  s.heirlooms.push({
    id: `h_${def.id}_${s.nextId++}`,
    name: def.name,
    from: '街上商铺',
    gen: s.gen,
    year: s.year,
    desc: def.desc,
    effect: def.effect,
  });
  if (def.effect.rep) s.rep = clamp(s.rep + def.effect.rep, 0, 100);
  const msg = `在商铺买下「${def.name}」（花 ${moneyText(s, price)}），添作传家宝。`;
  log(s, msg, true);
  pushMonthLog(s, msg);
  return msg;
}

export function pawnHeirloom(s: GameState, id: string): string {
  const i = s.heirlooms.findIndex((h) => h.id === id);
  if (i < 0) return '没有这件传家宝';
  const h = s.heirlooms[i];
  const val = Math.max(1, heirloomValue(s, h));
  const redeemPrice = Math.round(val * 1.25);
  s.heirlooms.splice(i, 1);
  noteHeir(s, h, '进了当铺。');
  (s.pawned ??= []).push({ ...h, keeper: undefined, pawnYear: s.year, redeemPrice });
  s.assets.cash += val;
  s.rep = clamp(s.rep - 1, 0, 100);
  const msg = `活当了「${h.name}」，得 ${moneyText(s, val)}（日后可用 ${moneyText(s, redeemPrice)} 赎回）。`;
  pushMonthLog(s, msg);
  return msg;
}
export function redeemHeirloom(s: GameState, id: string): string {
  const list = (s.pawned ??= []);
  const i = list.findIndex((h) => h.id === id);
  if (i < 0) return '当铺里没有这件当品';
  const item = list[i];
  if (s.assets.cash < item.redeemPrice) return `现钱不够，赎回「${item.name}」需 ${moneyText(s, item.redeemPrice)}`;
  s.assets.cash -= item.redeemPrice;
  list.splice(i, 1);
  const { pawnYear: _p, redeemPrice: _r, ...rest } = item;
  s.heirlooms.push(rest);
  noteHeir(s, rest, '从当铺赎了回来。');
  s.rep = clamp(s.rep + 2, 0, 100);
  const msg = `从当铺赎回了「${item.name}」（花 ${moneyText(s, item.redeemPrice)}），物归原主。`;
  log(s, msg, true);
  pushMonthLog(s, msg);
  return msg;
}

/** 滋补药材、体面礼盒每年各限一份，免得花钱无限刷健康和名声 */
export const marketItemBought = (s: GameState, kind: 'tonic' | 'gift'): boolean => s.acted.includes(`buy:${kind}`);
export function buyMarketItem(s: GameState, kind: 'tonic' | 'gift'): string {
  if (marketItemBought(s, kind)) return '今年已经买过了，明年再来';
  const f = factor(s);
  if (kind === 'tonic') {
    const cost = Math.max(1, Math.round(3 * f));
    if (s.assets.cash < cost) return `现钱不够，买补品需 ${moneyText(s, cost)}`;
    s.assets.cash -= cost;
    s.acted.push('buy:tonic');
    for (const m of home(s)) m.health = clampHealth(m.health + 8);
    const msg = `买了滋补药材（花 ${moneyText(s, cost)}），全家健康 +8。`;
    pushMonthLog(s, msg);
    return msg;
  }
  const cost = Math.max(1, Math.round(2.5 * f));
  if (s.assets.cash < cost) return `现钱不够，买礼盒需 ${moneyText(s, cost)}`;
  s.assets.cash -= cost;
  s.acted.push('buy:gift');
  s.rep = clamp(s.rep + 3, 0, 100);
  for (const n of ensureNeighbors(s)) n.relation = clamp(n.relation + 5, 0, 100);
  const msg = `备了体面礼盒（花 ${moneyText(s, cost)}），名声 +3、邻里好感 +5。`;
  pushMonthLog(s, msg);
  return msg;
}

// ——— 设置：畅玩工具（加钱 / 加行动点 / 恢复健康） ———
export function cheatAddCash(s: GameState, baseAmount: number): string {
  const add = Math.round(baseAmount * factor(s));
  s.assets.cash += add;
  const msg = `【畅玩工具】增加了 ${moneyText(s, add)} 现钱。`;
  pushMonthLog(s, msg);
  return msg;
}
export function cheatAddAp(s: GameState, amount: number): string {
  s.ap += amount;
  s.month = Math.max(1, 13 - Math.min(12, s.ap));
  const msg = `【畅玩工具】增加了 ${amount} 点行动点（当前剩余 ${s.ap}）。`;
  pushMonthLog(s, msg);
  return msg;
}
export function cheatHealAll(s: GameState): string {
  for (const m of home(s)) m.health = 100;
  const msg = '【畅玩工具】全家人健康已恢复至 100。';
  pushMonthLog(s, msg);
  return msg;
}
export function sellHeirloom(s: GameState, id: string): string {
  const i = s.heirlooms.findIndex((h) => h.id === id);
  if (i < 0) return '没有这件东西';
  const h = s.heirlooms[i];
  const v = heirloomValue(s, h);
  s.heirlooms.splice(i, 1);
  s.assets.cash += v;
  s.rep = clamp(s.rep - 3, 0, 100);
  log(s, `卖掉了传家宝“${h.name}”，换得${moneyText(s, v)}。`);
  return `卖掉了“${h.name}”。`;
}
export { heirloomValue };

// ——— 回合：抽卡 ———
/** 每十年一套的模板卡（1850s_price、1860s_price…）说的是同一类事，算作一类 */
const KEYS = new Map(CARDS.map((c) => [c.id, c.id.replace(/^\d+s_/, 't_')]));
export const cardKey = (id: string): string => KEYS.get(id) ?? id;
/** 同一类事至少隔这么多年再来 */
export const CARD_GAP = 12;
/** 1840 年以前年头长，隔得更久：差不多一代人遇上一回。回响也一样，免得同一桩旧事年年有人上门 */
export const cardGap = (year: number, c: Card): number => (c.kind === 'echo' ? 40 : year < MODERN_YEAR ? 30 : CARD_GAP);
/** 盗贼、天灾各算一伙：不管是哪一张，刚来过一回就歇些年。乱世里盗贼来得勤些 */
const THIEVES = new Set(['g_thief', 'an_zei', 'p_raid', 'p_road', 'p_tribute', 'p_captive']);
export const cardGang = (c: Card): 'thief' | 'disaster' | null => (THIEVES.has(c.id) ? 'thief' : c.decade === '天灾' ? 'disaster' : null);
const GANG_KEYS = { thief: new Set<string>(), disaster: new Set<string>() };
for (const c of CARDS) { const g = cardGang(c); if (g) GANG_KEYS[g].add(cardKey(c.id)); }
export const gangGap = (year: number, g: 'thief' | 'disaster'): number => (g === 'thief' ? (troubled(year) ? 8 : 18) : 10);
/** 每张卡不变的几样，先算好：一年要翻几百张，别回回重算 */
interface Meta { c: Card; key: string; gang: 'thief' | 'disaster' | null }
const META = new Map<Card, Meta>(CARDS.map((c) => [c, { c, key: cardKey(c.id), gang: cardGang(c) }]));
const DECK = [...META.values()].filter((m) => m.c.kind !== 'epoch');
const EPOCHS = CARDS.filter((c) => c.kind === 'epoch');
let deckAt: { year: number; list: Meta[] } = { year: -1, list: [] };
/** 这一年可能出现的牌 */
const deckOf = (year: number): Meta[] => {
  if (deckAt.year !== year) deckAt = { year, list: DECK.filter(({ c }) => !c.span || (year >= c.span[0] && year <= c.span[1])) };
  return deckAt.list;
};
function gangBusy(s: GameState, g: 'thief' | 'disaster'): boolean {
  const gap = gangGap(s.year, g);
  for (const k of GANG_KEYS[g]) if (s.cardLog?.[k] && s.year - s.cardLog[k][0] < gap) return true;
  return false;
}
/** 越久没见、见得越少，越容易抽到；刚见过的不出 */
export function freshness(s: GameState, c: Card): number {
  const m = META.get(c) ?? { c, key: cardKey(c.id), gang: cardGang(c) };
  return m.gang && gangBusy(s, m.gang) ? 0 : freshOf(s, m);
}
function freshOf(s: GameState, m: Meta): number {
  const log = s.cardLog?.[m.key];
  if (!log) return 1;
  const gap = s.year - log[0];
  if (gap < cardGap(s.year, m.c)) return 0;
  if (m.c.kind === 'echo') return 1;
  return Math.min(1, gap / 50) / (1 + Math.min(log[1], 6) * 0.5);
}
/** 把卡变成眼下的样子：换上年代说法，点到具体的家人。同一年里反复调用结果一样 */
export function resolveCard(s: GameState, c: Card): Card {
  const alt = c.alts?.filter((a) => s.year >= a.from).at(-1);
  if (!alt && !c.cast && s.year >= MODERN_YEAR && placeOf(s) === '清溪县' && !c.id.startsWith('an_')) return c;
  const pool = c.cast?.(s) ?? [];
  let h = s.seed ^ s.year;
  for (const ch of c.id) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  const who = pool.length ? pool[(h >>> 0) % pool.length] : undefined;
  const fill = (t: string): string => {
    const x = oldWords(t, s.year).replaceAll('清溪县', placeOf(s));
    return who ? x.replaceAll('{who}', who.name) : x;
  };
  const options = c.options.map((o, i): Opt => {
    const [label, r] = alt?.opts?.[i] ?? [o.label, o.luck?.good.r ?? o.r ?? ''];
    const luck = o.luck && { ...o.luck, good: { ...o.luck.good, r: fill(r || o.luck.good.r) }, bad: { ...o.luck.bad, r: fill(o.luck.bad.r) } };
    return { ...o, label: fill(label), r: fill(r), luck };
  // 古代卡里“让孩子去……”的选项，家里没有孩子就不列
  }).filter((o, _, all) => !(o.fx.kid && /^(an_|epoch_)/.test(c.id) && s.year < 1912 && all.length > 2 && !descendants(s).some((m) => ageOf(s, m) < 18)));
  return { ...c, title: fill(alt?.title ?? c.title), text: fill(alt?.text ?? c.text), options, whoId: who?.id };
}
/** 带运气的选项，眼下有几成把握 */
export function luckChance(s: GameState, c: Card, l: Luck): number {
  const m = l.by === 'who' ? byId(s, c.whoId ?? null) : actor(s);
  return clamp(l.p + (l.key && m ? (m.talents[l.key] - 5) * 0.05 : 0) + (l.guard ? GUARD_EDGE * staffOf(s, 'guard') : 0), 0.1, 0.95);
}
export function availableCards(s: GameState): Card[] {
  const full = minors(s).length >= ADOPT_CAP;
  const busy = { thief: gangBusy(s, 'thief'), disaster: gangBusy(s, 'disaster') };
  const purse = s.assets.cash / factor(s);
  return withKinCache(s, () => deckOf(s.year).filter((m) => !(m.gang && busy[m.gang]) && freshOf(s, m) > 0 && m.c.when(s) && !(hasAdoptOpt(m.c) && (full || hasFlag(s, `adoptcard_${m.c.id}`))) && m.c.options.some((o) => !o.need || purse >= o.need)).map((m) => m.c));
}
/** 交代下去的事：结岁前照办。看病先用剩下的月份，其余不花月份 */
export function runOrders(s: GameState): void {
  const o = s.orders;
  s.orderLog = [];
  if (!o || s.phase !== 'plan' || ageOf(s, actor(s)) < 18) return;
  const say = (t: string): void => { s.orderLog!.push(t); };
  if (o.heal) {
    const cured: string[] = [];
    const sick = home(s).filter((m) => m.ill && !m.ill.treated);
    for (const m of sick) {
      if (s.ap < 1 || s.assets.cash < doctorCost(s)) break;
      callDoctor(s, m.id);
      cured.push(`${m.name}${m.ill ? '（还没断根）' : '（好了）'}`);
    }
    if (cured.length) say(`请大夫看了${cured.join('、')}。`);
  }
  // 仓里年年补满；歉年荒年粮贵，留着吃，不去抢购
  if (o.fill && orderOpen('fill', s.year) && harvestOf(s) < 3) {
    const t = fillGrain(s, keepOf(s));
    if (t) say(t);
  }
  if (o.grain && orderOpen('grain', s.year)) {
    const h = harvestOf(s);
    if (h <= 1) {
      const n = Math.min(Math.floor((GRAIN_CAP - grainOf(s)) / GRAIN_LOT), Math.floor(Math.max(0, s.assets.cash - keepOf(s)) / (GRAIN_LOT * grainPrice(s))));
      const cost = n * GRAIN_LOT * grainPrice(s);
      for (let i = 0; i < n; i++) tradeGrain(s, 'buy');
      if (n > 0) say(`趁粮价低，囤了 ${n * GRAIN_LOT} 石粮，花去 ${moneyText(s, cost)}。`);
    } else if (h >= 3) {
      const spare = grainOf(s) - home(s).length * 5;
      const n = Math.max(0, Math.floor(spare / GRAIN_LOT));
      for (let i = 0; i < n; i++) tradeGrain(s, 'cheap');
      if (n > 0) say(`平价粜了 ${n * GRAIN_LOT} 石粮。`);
    }
  }
  if (o.estate && s.assets.debt <= 0) {
    const spare = (): number => Math.floor((s.assets.cash - keepOf(s)) / landPrice(s));
    let hired = 0;
    let added = 0;
    let cost = 0;
    for (;;) {
      const n = Math.min(landFull(s) - s.assets.land, spare());
      if (n > 0) { cost += landPrice(s) * n; buyLand(s, n); added += n; }
      // 手里的田都照看得过来，钱还够再添八亩，才多雇一位
      if (s.assets.land < landFull(s) || spare() < 8 || hireWhy(s, 'hand')) break;
      staffChange(s, 'hand', 1);
      hired++;
    }
    if (added) say(`添了 ${added} 亩田，花去 ${moneyText(s, cost)}${hired ? `，又雇了 ${hired} 位长工` : ''}。`);
  }
  if (o.save && s.assets.debt <= 0) {
    const amt = s.assets.cash - keepOf(s) * 2;
    if (amt > 10 * factor(s)) { depositBank(s, amt); say(`余钱 ${moneyText(s, amt)}存了起来。`); }
  }
}
export function setOrder(s: GameState, id: 'heal' | 'grain' | 'fill' | 'estate' | 'save', on: boolean): void {
  s.orders = { ...s.orders, [id]: on };
}
export function endPlan(s: GameState): void {
  if (s.phase !== 'plan') return;
  ensureReigns(s);
  runOrders(s);
  const epoch = EPOCHS.filter((c) => c.when(s) && !s.seen.includes(c.id)).map((c) => c.id);
  const roll = rnd(s);
  // 古代的日子过得慢些，平常年份一件事，有的年份风平浪静
  const n = s.year < MODERN_YEAR ? (roll < 0.25 ? 2 : roll < 0.85 ? 1 : 0) : ageOf(s, actor(s)) < 18 ? 1 : roll < 0.3 ? 3 : roll < 0.8 ? 2 : 1;
  s.picks = [];
  const pool = availableCards(s).map((c) => ({ id: c.id, w: c.weight * freshness(s, c) * (c.odds?.(s) ?? 1) }));
  const picked: string[] = [];
  for (let i = 0; i < n; i++) {
    const c = weighted(s, pool.filter((x) => !picked.includes(x.id)), (x) => x.w);
    if (c) picked.push(c.id);
  }
  s.queue = [...epoch, ...picked];
  s.phase = 'cards';
  nextCard(s);
}
function nextCard(s: GameState): void {
  let id = s.queue.shift();
  // 前一张卡可能让要点名的人离了家或过了世：这张就不出了
  while (id && (cardById(id)?.cast || id.startsWith('af_')) && !cardById(id)!.when(s)) id = s.queue.shift();
  if (id) {
    s.cur = id;
  } else {
    s.cur = null;
    settleYear(s);
  }
}
export const curCard = (s: GameState): Card | null => {
  const c = s.cur ? cardById(s.cur) : undefined;
  return c ? resolveCard(s, c) : null;
};
export function choose(s: GameState, idx: number): string {
  const c = curCard(s);
  if (!c || s.phase !== 'cards') return '';
  const o: Opt = c.options[idx];
  if (!o) return '';
  if (o.need && s.assets.cash < o.need * factor(s)) return '钱不够';
  if (hasAdoptOpt(c)) setFlag(s, `adoptcard_${c.id}`);
  adoptCard = c.id;
  aftermath = [];
  const ok = o.luck ? chance(s, luckChance(s, c, o.luck)) : undefined;
  const before = s.members.length;
  const { fx, r: said } = o.luck ? (ok ? o.luck.good : o.luck.bad) : { fx: o.fx, r: o.r || o.label };
  const who = byId(s, c.whoId ?? null);
  applyFx(s, fx);
  if (who && fx.who) applyWho(s, who, fx.who);
  adoptCard = '';
  const kid = fx.adopt && s.members.length > before ? s.members.at(-1) : undefined;
  const r = (kid ? `${said}${kid.name}（${ageOf(s, kid)}岁）从此是家里的人。` : said) + aftermath.join('');
  s.seen.push(c.id);
  const key = cardKey(c.id);
  const book = (s.cardLog ??= {});
  book[key] = [s.year, (book[key]?.[1] ?? 0) + 1];
  s.picks = [...(s.picks ?? []), { title: c.title, text: r, ok }];
  s.stats.cards += 1;
  if (c.kind === 'echo') s.stats.echoes += 1;
  const text = `${c.title}：${r}`;
  if (c.kind === 'epoch' && epochPic(s.year)) pic(s, epochPic(s.year)!, `${yearName(s.year)} · ${c.title}。${r}`);
  log(s, text, !!c.big);
  nextCard(s);
  return text;
}

// ——— 年终结算 ———
/** 债过了 60 的线：变卖铺子、田、自购宅抵债；卖光了还超过 80，债主认赔一截。免得利滚利几十年永世不得翻身 */
function settleHeavyDebt(s: GameState, lines: string[]): void {
  const f = factor(s);
  const pay = (v: number, what: string): void => {
    const used = Math.min(v, s.assets.debt);
    s.assets.debt -= used;
    s.assets.cash += v - used;
    lines.push(`债主上门，${what}抵了 ${moneyText(s, used)} 的债。`);
  };
  const unit = landMult(s.year) * f;
  const need = (price: number, have: number): number => Math.min(have, Math.ceil((s.assets.debt - 60 * f) / price));
  const shops = need(13 * unit, s.assets.shops ?? 0);
  if (shops > 0) { s.assets.shops = (s.assets.shops ?? 0) - shops; pay(shops * 13 * unit, `${shops} 间门面`); }
  const land = need(5 * unit, s.assets.land);
  if (land > 0) { s.assets.land -= land; pay(land * 5 * unit, `${land} 亩田`); }
  if (s.assets.debt > 60 * f && s.assets.houseOwned) { s.assets.houseOwned = false; pay(12 * unit, '自购的宅子'); }
  if (s.assets.debt > 80 * f) {
    s.assets.debt = 50 * f;
    s.rep = clamp(s.rep - 12, 0, 100);
    log(s, `${s.familyName}家破了产。债主们坐下来商量，认赔一截，剩下的 ${moneyText(s, s.assets.debt)} 慢慢还。`, true);
    lines.push('家里破了产，债主认赔了一截，名声大跌。');
  }
}
/** 现钱不够或还欠着债时，先从钱庄/银行存款里支，不让家里一边存钱一边背债 */
function coverFromBank(s: GameState, lines: string[]): void {
  const short = s.assets.debt - s.assets.cash;
  const take = Math.min(s.assets.bank ?? 0, Math.max(0, short));
  if (take <= 0) return;
  s.assets.bank = (s.assets.bank ?? 0) - take;
  s.assets.cash += take;
  lines.push(`从${bankNameOf(s.year)}支了 ${moneyText(s, take)} 填亏空。`);
}
// ——— 消遣：只花钱不占行动，一个月去一次；同一处一年里只有头一回有好处，坏处回回都算 ———
/** 今年去过这一处没有 */
export const funDone = (s: GameState, id: FunId): boolean => s.acted.includes(`fun:${id}`);
export function funWhy(s: GameState, id: FunId): string | null {
  if (s.phase !== 'plan') return '现在不能行动';
  if (!funOpen(id, s.year)) return '这地方关了门';
  if (ageOf(s, actor(s)) < 18) return '年纪还小';
  if (s.acted.includes(`funmonth:${currentMonth(s)}`)) return '这个月去过了';
  return null;
}
/** 押注时 level 是 BETS 的第几档；别处 1 是摆阔 */
export function haveFun(s: GameState, id: FunId, level = 0): string {
  const why = funWhy(s, id);
  if (why) return why;
  const a = actor(s);
  const big = level > 0;
  const price = id === 'gamble' ? betOf(s, (BETS[level] ?? BETS[0])[1]) : funCost(s, id, big);
  if (price < 1 || s.assets.cash < price) return '现钱不够';
  const first = !funDone(s, id);
  s.acted.push(`funmonth:${currentMonth(s)}`);
  if (first) s.acted.push(`fun:${id}`);
  s.assets.cash -= price;
  const spent = `花去 ${moneyText(s, price)}`;
  const rep = (n: number): void => { s.rep = clamp(s.rep + n, 0, 100); };
  const near = (n: number): void => { for (const x of ensureNeighbors(s)) x.relation = clamp(x.relation + n, 0, 100); };
  const fam = (n: number): void => { for (const m of home(s)) m.health = clampHealth(m.health + n); };
  const shame = (n: number): void => { if (rankOn(s)) s.gate = clamp(gateOf(s) - n, 0, 100); };
  let text = '';
  if (id === 'opera') {
    if (first) fam(2);
    if (first && big) near(6);
    text = `${big ? '包了场，请街坊同乐' : '一家人出门散心'}（${funName(id, s.year)}），${spent}。`;
  } else if (id === 'feast') {
    if (first) { rep(big ? 4 : 1); near(big ? 10 : 4); }
    a.health = clampHealth(a.health - (big ? 6 : 2));
    text = `${a.name}${big ? '大宴宾客，流水席摆到街口' : '在酒桌上请了一圈朋友'}，${spent}。`;
  } else if (id === 'race') {
    const win = chance(s, 0.35);
    if (first || !win) rep((win ? 3 : -1) * (big ? 2 : 1));
    text = `${a.name}斗鸡走马，${win ? '赢了满堂彩' : '闹了一场笑话'}，${spent}。`;
  } else if (id === 'brothel') {
    shame(big ? 2 : 1);
    rep(big ? -4 : -2);
    a.worn = Math.min(10, (a.worn ?? 0) + (big ? 2 : 1));
    a.habit = Math.min(10, (a.habit ?? 0) + (big ? 2 : 1));
    const sp = spouseOf(s, a);
    if (sp) sp.health = clampHealth(sp.health - (big ? 6 : 3));
    if (first && chance(s, 0.3)) a.talents.social = clamp(a.talents.social + 1, 1, 10);
    const sick = !a.ill && chance(s, poxChance(a.worn));
    if (sick) catchPox(s, a);
    const fired = a.job === 'guan' && banned(s.year) && chance(s, big ? 0.25 : 0.12);
    if (fired) { loseOffice(s, a); rep(-5); }
    text = `${a.name}在${s.year < 960 ? '倡楼' : '怡红院'}${big ? '包下全场，一掷千金' : '听曲喝酒'}，${spent}。${fired ? '被人告到上头，丢了官。' : ''}${sick ? `染上了${a.ill!.name}。` : sp ? `${sp.name}好些天没同${a.sex === 'm' ? '他' : '她'}说话。` : ''}`;
  } else if (id === 'gamble') {
    const win = chance(s, 0.43);
    shame(1);
    rep(-1);
    a.habit = Math.min(10, (a.habit ?? 0) + 1);
    if (win) s.assets.cash += price * 2;
    text = win ? `${a.name}在赌坊赢了 ${moneyText(s, price)}。` : `${a.name}在赌坊输了 ${moneyText(s, price)}。`;
    if (win || price > 50 * factor(s)) log(s, text, price > 50 * factor(s));
  } else {
    if (first) fam(big ? 8 : 5);
    text = `带着全家出门玩了一趟，${spent}。`;
  }
  if (id !== 'gamble' && (big || id === 'brothel')) log(s, text);
  pushMonthLog(s, text);
  return text;
}
function catchPox(s: GameState, m: Member): void {
  m.ill = { name: POX(s.year), since: s.year };
  m.health = clampHealth(m.health - 12);
}
export const quitChance = (s: GameState, m: Member): number => clamp(0.6 + (m.talents.body - 5) * 0.03 - ((m.habit ?? 0) - HOOKED) * 0.04 + (s.rep - 35) / 400, 0.3, 0.9);
/** 管教迷上吃喝嫖赌的家人，或者自己下决心戒掉 */
export function quitHabit(s: GameState, id: string): string {
  const m = byId(s, id);
  if (!m?.alive || m.away || (m.habit ?? 0) < 1) return '不必管';
  const why = planWhy(s);
  if (why) return why;
  const self = m.id === actor(s).id;
  if (chance(s, quitChance(s, m))) {
    if ((m.habit ?? 0) >= HOOKED) m.reformed = true;
    m.habit = 0;
    const text = self ? `${m.name}发誓不再往那些地方去，真的戒了。` : `关起门来管教了一个月，${m.name}收了心。`;
    log(s, text);
    return spendMonth(s, 'kin', text);
  }
  return spendMonth(s, 'kin', self ? '忍了一个月，脚又往那条街上走。' : `${m.name}嘴上答应，夜里又翻墙出去了。`);
}
/** 瘾头：上了瘾的年年往外扔钱；家底厚的人家容易养出败家子 */
function settleHabits(s: GameState, lines: string[]): void {
  const f = factor(s);
  const a = actor(s);
  const went = (['brothel', 'gamble'] as const).some((id) => funDone(s, id));
  const where = (): string => (s.year < 1950 ? pick(s, ['赌坊', s.year < 960 ? '倡楼' : '怡红院']) : pick(s, ['牌桌上', '酒桌上']));
  for (const m of home(s)) {
    // 身子：自己去过，或上了瘾，就越掏越空；不去，一年养回一分
    const whore = m.id === a.id ? funDone(s, 'brothel') : (m.habit ?? 0) >= HOOKED && s.year < 1950 && chance(s, 0.5);
    if (whore && m.id !== a.id) m.worn = Math.min(10, (m.worn ?? 0) + 1);
    if (!whore && m.worn) m.worn -= 1;
    if (whore && m.id !== a.id && !m.ill && chance(s, poxChance(m.worn ?? 0))) {
      catchPox(s, m);
      lines.push(`${m.name}在外头染上了${m.ill!.name}。`);
    }
    const mate = m.ill?.name === POX(s.year) ? spouseOf(s, m) : undefined;
    if (mate && !mate.away && !mate.ill && chance(s, 0.25)) {
      catchPox(s, mate);
      lines.push(`${mate.name}也被${m.name}过了病。`);
    }
    if (!m.habit) continue;
    if (m.habit >= HOOKED) {
      const have = s.assets.cash + (s.assets.bank ?? 0);
      const lost = Math.min(have, have * 0.03 + 2 * f);
      const bank = Math.max(0, lost - s.assets.cash);
      s.assets.bank = (s.assets.bank ?? 0) - bank;
      s.assets.cash = Math.max(0, s.assets.cash - (lost - bank));
      s.rep = clamp(s.rep - 1, 0, 100);
      if (lost >= 1) lines.push(`${m.name}在${where()}败掉了 ${moneyText(s, lost)}。`);
      // 没钱了还要赌：借赌债，还不上就挨打
      if (have < 8 * f && s.assets.debt < 30 * f && chance(s, 0.4)) {
        s.assets.debt += 5 * f;
        m.health = clampHealth(m.health - 12);
        lines.push(`${m.name}输光了还借，欠下 ${moneyText(s, 5 * f)}，让债主打了一顿。`);
      }
      if (chance(s, 0.2)) { m.habit = 1; lines.push(`${m.name}自己想明白了，不再往外跑。`); }
    } else if (m.id !== a.id || !went) m.habit -= 1;
  }
  const rich = (s.assets.cash + (s.assets.bank ?? 0)) / f;
  if (rich < 300 || home(s).some((m) => (m.habit ?? 0) >= HOOKED)) return;
  const idle = home(s).filter((m) => m.id !== a.id && m.id !== s.headId && !m.inLaw && !m.ill && ageOf(s, m) >= 18 && ageOf(s, m) <= 35);
  if (!idle.length || !chance(s, 0.04 * (1 - 0.14 * workLv(s, 'school')))) return;
  const m = pick(s, idle);
  m.habit = HOOKED + 1;
  const text = `家里钱多，${m.name}不爱做事，迷上了${s.year < 1950 ? '赌坊和酒楼' : '牌桌和酒桌'}。`;
  log(s, text, true);
  lines.push(text);
}
/** 办一级族产：现钱不够从存款里支 */
export function buildWork(s: GameState, id: WorkId): string {
  const why = s.phase !== 'plan' ? '现在不能行动' : workWhy(s, id);
  if (why) return why;
  const price = workCost(s, id);
  const fromBank = Math.max(0, price - s.assets.cash);
  s.assets.bank = Math.max(0, (s.assets.bank ?? 0) - fromBank);
  s.assets.cash = Math.max(0, s.assets.cash - (price - fromBank));
  const lv = workLv(s, id) + 1;
  s.assets.works = { ...s.assets.works, [id]: lv };
  s.acted.push('build');
  s.rep = clamp(s.rep + 1 + lv, 0, 100);
  if (id === 'road') for (const n of ensureNeighbors(s)) n.relation = clamp(n.relation + 8, 0, 100);
  const name = workName(id, s.year);
  const text = id === 'road' ? `${actor(s).name}出钱修桥铺路，花去 ${moneyText(s, price)}。` : `${actor(s).name}出钱${lv === 1 ? '办起了' : '扩办了'}${name}，花去 ${moneyText(s, price)}。`;
  log(s, text, true);
  pushMonthLog(s, text);
  return text;
}
// ——— 功名与官场 ———
/** 得了功名：名声、门第都涨；中进士的当场授官 */
function takeDegree(s: GameState, m: Member): string {
  const lv = examTier(s, m);
  const name = tierName(s.year, lv);
  m.deg = { lv, name };
  s.rep = clamp(s.rep + [3, 6, 15][lv - 1], 0, 100);
  if (rankOn(s)) s.gate = clamp(gateOf(s) + [3, 6, 15][lv - 1], 0, 100);
  let text = recommendEra(s.year) ? `${m.name}被举为${name}，可以出去做官了` : `${m.name}考中了${name}`;
  if (lv === 3 && m.job !== 'guan') {
    m.job = 'guan';
    m.jobYears = 0;
    m.post = 1;
    text += `，授了${postName(s.year, 1)}`;
  } else if (lv === 3 && !m.post) {
    m.post = 1;
    text += `，升了${postName(s.year, 1)}`;
  }
  return `${text}。`;
}
export function examWhy(s: GameState, m: Member | undefined): string | null {
  if (!m) return '找不到这个人';
  const why = planWhy(s) ?? examFit(s, m);
  if (why) return why;
  if (!examYear(s.year)) return `下一${recommendEra(s.year) ? '回举荐' : '科'}在 ${nextExam(s.year)} 年`;
  if (m.examAt === s.year) return '今年去过了';
  if (s.assets.cash < examFee(s, m)) return '盘缠不够';
  return null;
}
export function sitExam(s: GameState, id: string): string {
  const m = byId(s, id);
  const why = examWhy(s, m);
  if (why) return why;
  const k = m!;
  const fee = examFee(s, k);
  const lv = examTier(s, k);
  s.assets.cash -= fee;
  k.examAt = s.year;
  bumpStyle(s, 'study', 2);
  if (chance(s, examChance(s, k))) {
    const text = takeDegree(s, k);
    log(s, text, true);
    if (lv >= 2) pic(s, 'handover', text);
    return spendMonth(s, 'exam', text);
  }
  k.edu += 1;
  const text = recommendEra(s.year) ? `${k.name}没被选上，在外头长了些见识，学问 +1。` : `${k.name}去考${tierName(s.year, lv)}，落了榜。回来接着读，学问 +1。`;
  return spendMonth(s, 'exam', text);
}
/** 有举人以上功名、还没做官的，去候一个缺 */
export function officeWhy(s: GameState, m: Member | undefined): string | null {
  if (!m?.alive || m.away || m.sex !== 'm' || degLv(m) < 2) return '没有做官的功名';
  if (m.job === 'guan') return '已经在做官';
  if (!jobOpen(jobById('guan')!, s.year, m.sex)) return '如今没有这个官了';
  if (ageOf(s, m) < 20 || ageOf(s, m) > 65) return '年纪不合适';
  return planWhy(s);
}
export function takeOffice(s: GameState, id: string): string {
  const m = byId(s, id);
  const why = officeWhy(s, m);
  if (why) return why;
  m!.job = 'guan';
  m!.jobYears = 0;
  m!.post = 0;
  const text = `${m!.name}凭着${m!.deg!.name}的功名，候到了${postName(s.year, 0)}的缺。`;
  log(s, text, true);
  return spendMonth(s, 'office', text);
}
export function bribeWhy(s: GameState, m: Member | undefined): string | null {
  if (!m?.alive || m.away || m.job !== 'guan') return '没在做官';
  if (postOf(m) >= POST_MAX) return '官做到头了';
  const why = planWhy(s);
  if (why) return why;
  return s.assets.cash < bribeCost(s, m) ? '现钱不够' : null;
}
/** 花钱打点上头：升了最好，也可能被参一本丢了官 */
export function bribe(s: GameState, id: string): string {
  const m = byId(s, id);
  const why = bribeWhy(s, m);
  if (why) return why;
  const k = m!;
  const price = bribeCost(s, k);
  s.assets.cash -= price;
  const r = rnd(s);
  let text = `花了 ${moneyText(s, price)} 替${k.name}打点，上头收了钱，没有下文。`;
  if (r < BRIBE_OK) {
    k.post = postOf(k) + 1;
    text = `花了 ${moneyText(s, price)} 打点，${k.name}升了${postName(s.year, k.post)}。`;
  } else if (r > 1 - bribeBad(s)) {
    loseOffice(s, k);
    s.rep = clamp(s.rep - 10, 0, 100);
    text = `花了 ${moneyText(s, price)} 打点，被人参了一本，${k.name}丢了官。`;
  }
  log(s, text, true);
  return spendMonth(s, 'bribe', text);
}
function loseOffice(s: GameState, m: Member): void {
  m.job = FALLBACK_JOB.id;
  m.jobYears = 0;
  m.post = 0;
  if (rankOn(s)) s.gate = clamp(gateOf(s) - 5, 0, 100);
}
/** 年终：官场升降；科年里家里读书的子弟会自己去考 */
function settleOffice(s: GameState, lines: string[]): void {
  for (const m of home(s)) {
    if (m.job !== 'guan') continue;
    const post = postOf(m);
    let text = '';
    if (chance(s, fallChance(m))) {
      if (post >= 2 && chance(s, 0.3)) {
        loseOffice(s, m);
        const lost = (s.assets.cash + (s.assets.bank ?? 0)) * 0.4;
        s.assets.cash *= 0.6;
        s.assets.bank = (s.assets.bank ?? 0) * 0.6;
        s.rep = clamp(s.rep - 10, 0, 100);
        if (rankOn(s)) s.gate = clamp(gateOf(s) - 10, 0, 100);
        text = `${m.name}卷进朝里的案子，丢了官，家也被抄了，没了 ${moneyText(s, lost)}。`;
      } else if (post >= 1) {
        m.post = post - 1;
        text = `${m.name}得罪了人，贬作${postName(s.year, m.post)}。`;
      } else {
        loseOffice(s, m);
        text = `${m.name}得罪了上官，丢了差事。`;
      }
    } else if (chance(s, riseChance(s, m))) {
      m.post = post + 1;
      text = `${m.name}考绩上等，升了${postName(s.year, m.post)}。`;
    }
    if (text) { log(s, text, true); lines.push(text); }
  }
  if (!examYear(s.year) || examShut(s.year)) return;
  const own = actor(s).id;
  for (const m of home(s)) {
    if (m.id === own || m.examAt === s.year || m.talents.read < 6 || ageOf(s, m) > 45 || examFit(s, m)) continue;
    if (!chance(s, 0.3)) continue;
    m.examAt = s.year;
    s.assets.cash = Math.max(0, s.assets.cash - examFee(s, m));
    if (!chance(s, examChance(s, m))) continue;
    const done = takeDegree(s, m);
    const text = recommendEra(s.year) ? done : `${m.name}自己去赶考。${done}`;
    log(s, text, true);
    lines.push(text);
  }
}
// ——— 开祠堂：有祠堂才能召集族人，每五年一回 ———
export type ClanId = 'rite' | 'book' | 'relief' | 'pupil';
export const CLAN_GAP = 5;
export const CLAN: Record<ClanId, { name: string; cost: number; note: string }> = {
  rite: { name: '合族祭祖', cost: 20, note: '在外的族人都回来磕头。全家健康 +4，名声 +3，门第 +1。' },
  book: { name: '重修族谱', cost: 30, note: '请先生把各房的生卒婚配补齐。名声 +2，门第 +3。' },
  relief: { name: '接济族人', cost: 4, note: '按户送钱粮，户数越多花得越多。在外族人健康 +10，名声 +4；病着的有机会好起来。' },
  pupil: { name: '挑子弟读书', cost: 25, note: '从全族 6–17 岁里挑最会读书的一个，由族里供他念书：学问 +3，读书 +1。' },
};
export const clanCost = (s: GameState, id: ClanId): number =>
  Math.round(CLAN[id].cost * (id === 'relief' ? Math.max(1, branchHouses(s).length) : 1) * factor(s));
/** 族里最有读书天分的孩子，家里在外都算 */
export const clanPupil = (s: GameState): Member | undefined =>
  s.members.filter((m) => m.alive && !m.inLaw && !m.rewed && ageOf(s, m) >= 6 && ageOf(s, m) <= 17).sort((p, q) => q.talents.read - p.talents.read || q.edu - p.edu)[0];
export function clanWhy(s: GameState, id: ClanId): string | null {
  const why = planWhy(s);
  if (why) return why;
  if (!workLv(s, 'hall')) return `先办起${workName('hall', s.year)}`;
  const left = (s.clanYear ?? -99) + CLAN_GAP - s.year;
  if (left > 0) return `再过 ${left} 年才好召集族人`;
  if (id === 'relief' && !branchHouses(s).length) return '外头没有族人';
  if (id === 'pupil' && !clanPupil(s)) return '族里没有适龄的孩子';
  if (s.assets.cash < clanCost(s, id)) return '现钱不够';
  return null;
}
export function holdClan(s: GameState, id: ClanId): string {
  const why = clanWhy(s, id);
  if (why) return why;
  const price = clanCost(s, id);
  s.assets.cash -= price;
  s.clanYear = s.year;
  const gate = (n: number): void => { if (rankOn(s)) s.gate = clamp(gateOf(s) + n, 0, 100); };
  const rep = (n: number): void => { s.rep = clamp(s.rep + n, 0, 100); };
  let text = '';
  if (id === 'rite') {
    for (const m of home(s)) m.health = clampHealth(m.health + 4);
    gate(1); rep(3);
    text = `${s.familyName}家合族祭祖，香火烧了一整天`;
  } else if (id === 'book') {
    gate(3); rep(2);
    text = `${actor(s).name}主持重修族谱，各房的名字都补齐了`;
  } else if (id === 'relief') {
    let well = 0;
    for (const m of branchMembers(s)) {
      m.health = clampHealth(m.health + 10);
      if (m.ill && chance(s, 0.4)) { m.ill = undefined; well++; }
    }
    rep(4);
    text = `给在外的 ${branchHouses(s).length} 户族人送去钱粮${well ? `，${well} 个病人好了起来` : ''}`;
  } else {
    const k = clanPupil(s)!;
    k.edu += 3;
    k.talents.read = clamp(k.talents.read + 1, 1, 10);
    text = `族里挑中了${k.name}，供${k.sex === 'f' ? '她' : '他'}念书`;
  }
  text += `，花去 ${moneyText(s, price)}。`;
  log(s, text, true);
  return spendMonth(s, 'clan', text);
}
// ——— 粮仓：丰年买、荒年用 ———
export const grainOf = (s: GameState): number => s.assets.grain ?? 0;
/** 年终：歉年荒年先吃仓里的粮，省下口粮钱；余粮每年霉掉一些。返回省下的比例 */
function eatGrain(s: GameState, lines: string[]): number {
  if (!s.assets.grain) return 0;
  if (!harvestOn(s)) {
    const sum = s.assets.grain * grainPar(s);
    s.assets.cash += sum;
    s.assets.grain = 0;
    lines.push(`粮食统购，仓里的存粮卖给了粮站，得 ${moneyText(s, sum)}。`);
    return 0;
  }
  let saved = 0;
  if (harvestOf(s) >= 3) {
    const need = home(s).length * 5;
    const use = Math.min(need, s.assets.grain);
    s.assets.grain -= use;
    saved = (use / need) * 0.5;
    lines.push(`${HARVEST[harvestOf(s)]}里开了自家的仓，吃掉 ${Math.round(use)} 石，省下不少口粮钱。`);
  }
  s.assets.grain = Math.floor(s.assets.grain * (1 - GRAIN_ROT));
  return saved;
}
export function grainWhy(s: GameState, how: 'buy' | 'sell' | 'cheap' | 'give'): string | null {
  if (s.phase !== 'plan') return '现在不能行动';
  if (!harvestOn(s)) return '粮食统购统销了';
  if (how === 'buy') return grainOf(s) + GRAIN_LOT > GRAIN_CAP ? '仓满了' : s.assets.cash < GRAIN_LOT * grainPrice(s) ? '现钱不够' : null;
  if (grainOf(s) < GRAIN_LOT) return `仓里不足 ${GRAIN_LOT} 石`;
  if (how !== 'sell' && harvestOf(s) < 3) return '歉年荒年才用得上';
  return null;
}
/** 一次补满能买几批：看仓里的空位和手里的钱 */
export const fillLots = (s: GameState, keep = 0): number => Math.max(0, Math.min(Math.floor((GRAIN_CAP - grainOf(s)) / GRAIN_LOT), Math.floor(Math.max(0, s.assets.cash - keep) / (GRAIN_LOT * grainPrice(s)))));
export function fillGrain(s: GameState, keep = 0): string {
  const n = fillLots(s, keep);
  if (n < 1) return '';
  const cost = n * GRAIN_LOT * grainPrice(s);
  s.assets.cash -= cost;
  s.assets.grain = grainOf(s) + n * GRAIN_LOT;
  const text = `${grainOf(s) + GRAIN_LOT > GRAIN_CAP ? '粮仓补满了' : '钱只够补一部分'}：买进 ${n * GRAIN_LOT} 石，花去 ${moneyText(s, cost)}。`;
  pushMonthLog(s, text);
  return text;
}
/** 每次进出一批。歉年荒年：高价卖掉名声；平价粜粮、施粥得人心 */
export function tradeGrain(s: GameState, how: 'buy' | 'sell' | 'cheap' | 'give'): string {
  const why = grainWhy(s, how);
  if (why) return why;
  const hard = harvestOf(s) >= 3;
  const sum = GRAIN_LOT * (how === 'cheap' ? grainPar(s) : grainPrice(s));
  const rep = (n: number): void => { s.rep = clamp(s.rep + n, 0, 100); };
  const near = (n: number): void => { for (const x of ensureNeighbors(s)) x.relation = clamp(x.relation + n, 0, 100); };
  const again = s.acted.includes('alms');
  let text = '';
  if (how === 'buy') {
    s.assets.cash -= sum;
    s.assets.grain = grainOf(s) + GRAIN_LOT;
    text = `买进 ${GRAIN_LOT} 石粮，花去 ${moneyText(s, sum)}。`;
  } else {
    s.assets.grain = grainOf(s) - GRAIN_LOT;
    if (how !== 'give') s.assets.cash += sum;
    if (how === 'sell') {
      if (hard) { rep(-4); near(-4); }
      text = `卖出 ${GRAIN_LOT} 石粮，得 ${moneyText(s, sum)}。${hard ? '有人在背后骂你囤粮发财。' : ''}`;
    } else if (how === 'cheap') {
      if (!again) { rep(3); near(4); }
      text = `平价粜了 ${GRAIN_LOT} 石粮，得 ${moneyText(s, sum)}，买粮的人排到了街口。`;
    } else {
      if (!again) { rep(6); near(8); if (rankOn(s)) s.gate = clamp(gateOf(s) + 2, 0, 100); }
      bumpStyle(s, 'charity', 2);
      text = `开仓施粥，舍出 ${GRAIN_LOT} 石粮，救了不少人。`;
      if (!again) log(s, text, harvestOf(s) === FAMINE);
    }
    if (how !== 'sell' && !again) s.acted.push('alms');
  }
  pushMonthLog(s, text);
  return text;
}
// ——— 雇工 ———
export function hireWhy(s: GameState, id: StaffId): string | null {
  if (s.phase !== 'plan') return '现在不能行动';
  if (!staffOpen(id, s.year)) return '这年头不兴雇人了';
  if (staffOf(s, id) >= STAFF_MAX[id]) return '人手够了';
  if (s.assets.cash + (s.assets.bank ?? 0) < wageBill(s) + wageOf(s, id)) return '付不起一年的工钱';
  return null;
}
/** n 为 1 雇一位，-1 辞一位。工钱年底才付 */
export function staffChange(s: GameState, id: StaffId, n: 1 | -1): string {
  const why = n > 0 ? hireWhy(s, id) : s.phase !== 'plan' ? '现在不能行动' : staffOf(s, id) ? null : '没有雇这样的人';
  if (why) return why;
  s.assets.staff = { ...s.assets.staff, [id]: staffOf(s, id) + n };
  const text = `${n > 0 ? '雇了' : '辞了'}一位${staffName(id, s.year)}。`;
  pushMonthLog(s, text);
  return text;
}
function settleStaff(s: GameState, lines: string[]): void {
  const w = s.assets.staff;
  if (!w) return;
  const shut = STAFF_IDS.filter((id) => w[id] && !staffOpen(id, s.year));
  if (shut.length) {
    for (const id of shut) w[id] = 0;
    log(s, '家里雇的人都结了工钱，各回各家。', true);
    lines.push('家里雇的人都结了工钱，各回各家。');
  }
  const due = wageBill(s);
  if (due <= 0) return;
  if (s.assets.cash + (s.assets.bank ?? 0) < due) {
    for (const id of STAFF_IDS) w[id] = 0;
    s.rep = clamp(s.rep - 2, 0, 100);
    lines.push('发不出工钱，雇的人都走了，名声 −2。');
    return;
  }
  const bank = Math.max(0, due - s.assets.cash);
  s.assets.bank = (s.assets.bank ?? 0) - bank;
  s.assets.cash = Math.max(0, s.assets.cash - (due - bank));
  lines.push(`雇工的工钱 ${moneyText(s, due)}。`);
  const care = staffOf(s, 'maid');
  if (care) for (const m of home(s)) m.health = clampHealth(m.health + care);
}
/** 族产每年的维持：拿不出钱就荒掉一级，不为它背债；1950 年归公 */
function settleWorks(s: GameState, lines: string[]): void {
  const w = s.assets.works;
  if (!w || !WORK_IDS.some((id) => workLv(s, id))) return;
  const shut = WORK_IDS.filter((id) => workLv(s, id) && !workOpen(id, s.year));
  if (shut.length) {
    const text = `${shut.map((id) => workName(id, s.year)).join('、')}归了公。`;
    for (const id of shut) w[id] = 0;
    log(s, text, true);
    lines.push(text);
  }
  const due = workUpkeep(s);
  if (due <= 0) return;
  if (s.assets.cash + (s.assets.bank ?? 0) < due) {
    const id = [...WORK_IDS].sort((p, q) => workLv(s, q) - workLv(s, p))[0];
    w[id] = workLv(s, id) - 1;
    lines.push(`拿不出维持的钱，${id === 'road' ? '路桥' : workName(id, s.year)}荒了一截。`);
    return;
  }
  const bank = Math.max(0, due - s.assets.cash);
  s.assets.bank = (s.assets.bank ?? 0) - bank;
  s.assets.cash = Math.max(0, s.assets.cash - (due - bank));
  lines.push(`族产维持花了 ${moneyText(s, due)}。`);
  if (chance(s, 0.12 * workLv(s, 'hall'))) s.rep = clamp(s.rep + 1, 0, 100);
}
/** 账目：去掉零头，由多到少 */
const tidyAccount = (l: [string, number][], f: number): [string, number][] => l.filter(([, n]) => n >= 0.5 * f).sort((p, q) => q[1] - p[1]);
export function settleYear(s: GameState): void {
  const f = factor(s);
  const lines: string[] = [];
  const births: string[] = [];
  const deaths: string[] = [];
  const a = actor(s);
  // 收支
  const purse = (): number => s.assets.cash + (s.assets.bank ?? 0);
  const [purse0, debt0] = [purse(), s.assets.debt];
  const gains: [string, number][] = [];
  const spends: [string, number][] = [];
  const own = incomeOf(s, a, true);
  let inc = own;
  for (const m of home(s)) if (m.id !== a.id && ageOf(s, m) >= 16) inc += incomeOf(s, m, false);
  // 年景：田租随收成涨落，种田的营生受一半影响
  const yieldK = landYield(s) - 1;
  for (const m of home(s)) if (ageOf(s, m) >= 16 && jobClass(m.job ?? '') === '农') inc += incomeOf(s, m, m.id === a.id) * yieldK * 0.5;
  gains.push([`${a.name}的营生`, own], ['家里人的营生', inc - own]);
  inc += landRent(s) * yieldK;
  gains.push(['田租', landRent(s) * landYield(s)], ['铺租', rentIncome(s) - landRent(s)]);
  const sp = spouseOf(s, a);
  if (sp && !sp.job) { inc += 2 * f; gains.push(['配偶持家', 2 * f]); }
  inc += rentIncome(s);
  const bankBal = s.assets.bank ?? 0;
  if (bankBal > 0) {
    const bankInt = bankInterest(s);
    s.assets.bank = bankBal + bankInt;
    lines.push(`${bankNameOf(s.year)}存息 ${moneyText(s, bankInt)}。`);
    gains.push(['存款利息', bankInt]);
  }
  const paid = (name: string, run: () => void): void => { const was = purse(); run(); spends.push([name, was - purse()]); };
  paid('族产维持', () => settleWorks(s, lines));
  paid('雇工工钱', () => settleStaff(s, lines));
  paid('家人挥霍', () => settleHabits(s, lines));
  paid('外头的家', () => settleAffair(s, lines));
  paid('修传家宝', () => lines.push(...settleHeirlooms(s)));
  settleTies(s, lines);
  const tax = taxOf(s);
  const sold = purse();
  const living = livingCost(s) * foodCost(s) * (1 - eatGrain(s, lines));
  gains.push(['存粮折价', purse() - sold]);
  const cost = living + tax.land + tax.levy;
  const interest = s.assets.debt * 0.06;
  spends.push(['吃穿用度', living], ['田赋', tax.land], ['官府摊派', tax.levy], ['欠债利息', interest]);
  if (classOfHead(s) === '商') { gains.push(['经商多得的', inc * 0.15]); inc *= 1.15; }
  s.assets.cash += inc - cost - interest;
  coverFromBank(s, lines);
  if (s.assets.cash < 0) {
    s.assets.debt += -s.assets.cash;
    s.assets.cash = 0;
  } else if (s.assets.debt > 0) {
    const pay = Math.min(s.assets.cash, s.assets.debt);
    s.assets.debt -= pay;
    s.assets.cash -= pay;
  }
  if (s.assets.debt > 35 * f) {
    for (const m of home(s)) m.health = clampHealth(m.health - 2);
    s.rep = clamp(s.rep - 1, 0, 100);
    s.debtCrisis = true;
    s.crisisYear = s.year;
    lines.push('债压得全家抬不起头。');
    if (s.assets.debt > 60 * f) settleHeavyDebt(s, lines);
  }
  if (harvestOn(s) && harvestOf(s) !== 2) lines.unshift(`今年是${HARVEST[harvestOf(s)]}。`);
  if (s.orderLog?.length) lines.push(`照你的吩咐：${s.orderLog.join('').replace(/。(?=.)/g, '；')}`);
  lines.unshift(`进项 ${moneyText(s, inc)}，开销 ${moneyText(s, cost + interest)}${tax.levy >= factor(s) ? `，其中官府摊派 ${moneyText(s, tax.levy)}` : ''}。`);
  // 名声低了慢慢回来；过了 60 会被人淡忘
  const luck = rnd(s);
  const fade = fameFade(s);
  s.rep = clamp(s.rep - Math.floor(fade + luck) + (fade > 0 ? 0 : luck < Math.abs(35 - s.rep) / 25 ? Math.sign(35 - s.rep) : 0), 0, 100);
  settleOffice(s, lines);
  const rankNews = settleRank(s);
  if (rankNews) { log(s, rankNews, true); lines.push(rankNews); }
  // 士农工商：当家人做哪一行，家里就沾哪一行的光
  const cls = classOfHead(s);
  if (cls === '士' && chance(s, 0.45)) s.rep = clamp(s.rep + 1, 0, 100);
  if (cls === '商' && s.rep > 20 && chance(s, 0.25)) s.rep = clamp(s.rep - 1, 0, 100);
  if (cls === '兵') a.health = clampHealth(a.health - 1);
  if (cls === '杂' && chance(s, 0.06)) s.favors.push({ who: '走街串巷结识的人', kind: '人欠我们', value: 1, year: s.year });
  if ((cls === '士' || cls === '工') && chance(s, 0.12)) {
    const ks = minors(s).filter((m) => ageOf(s, m) >= 6);
    if (ks.length) {
      const k = pick(s, ks);
      const key = cls === '士' ? 'read' : 'craft';
      k.talents[key] = clamp(k.talents[key] + 1, 1, 10);
      if (cls === '士') k.edu += 1;
    }
  }
  // 年资
  for (const m of home(s)) {
    if (m.job) {
      m.jobYears += 1;
      const j = jobById(m.job);
      if (j && j.to < s.year && JOB_HEIR[j.id] && jobOpen(jobById(JOB_HEIR[j.id])!, s.year, m.sex)) m.job = JOB_HEIR[j.id];
      else if (j && j.to < s.year) {
        m.job = FALLBACK_JOB.id;
        m.jobYears = 0;
        if (m.id === a.id) lines.push(`${j.name}这个行当没落了，改做短工。`);
      }
    } else if (ageOf(s, m) >= 16) giveJob(s, m);
  }
  // 教育
  for (const m of home(s)) {
    const age = ageOf(s, m);
    if (age >= 6 && age <= 17) {
      const p = (s.year < 1900 ? 0.18 : s.year < 1950 ? 0.5 : 0.92) + m.talents.read / 40 + (s.houseStyles.reduce((x, n) => x + (styleDef(n)?.edu ?? 0), 0) * 0.08) + 0.06 * workLv(s, 'school');
      if (rnd(s) < p) m.edu += 1;
    }
  }
  for (const m of homeKids(s)) {
    tutorGain(s, m, () => rnd(s));
    const t = growKid(s, m);
    if (t) { log(s, t, false, m); if (m.parents.includes(a.id)) lines.push(t); }
  }
  if (traitHere(s, 'book')) for (const m of kidsHere(s)) if (chance(s, 0.15)) m.edu += 1;
  if (workLv(s, 'school')) for (const m of s.members) if (m.alive && m.away && !m.inLaw && ageOf(s, m) >= 6 && ageOf(s, m) <= 17 && chance(s, 0.06 * workLv(s, 'school'))) m.edu += 1;
  // 健康与死亡
  const heirFam = s.heirlooms.reduce((x, h) => x + (heirSound(h) ? h.effect.fam ?? 0 : 0), 0);
  for (const m of s.members) {
    if (!m.alive) continue;
    if (m.away) m.ill = undefined;
    else settleIllness(s, m, lines);
    const age = ageOf(s, m);
    const d = HEALTH_DELTA.find(([x]) => age <= x)![1];
    const adj = d === 0 ? 0 : Math.round(d * (m.away ? 0.4 : 0.55) * (1 - (m.talents.body - 6) * 0.1) + (rnd(s) < 0.4 ? 1 : 0));
    m.health = clampHealth(m.health + adj + (s.assets.cash > 5 * f ? 1 : 0) + (m.away ? 0 : Math.min(2, heirFam)) + (age < 15 ? 1 : 0));
    if (m.flaw === '身体有隐疾') m.health = clampHealth(m.health - 2);
    if (m.flaw === '嗜赌' && !m.away && chance(s, 0.3)) {
      const lost = Math.min(s.assets.cash, 2 * f + s.assets.cash * 0.03);
      s.assets.cash -= lost;
      if (lost > f) lines.push(`${m.name}在牌桌上输掉了 ${moneyText(s, lost)}。`);
    }
    if (m.flaw === '好吹牛' && !m.away && chance(s, 0.06)) {
      const luck = chance(s, 0.3);
      s.rep = clamp(s.rep + (luck ? 1 : -2), 0, 100);
      lines.push(luck ? `${m.name}吹的牛竟然有人信，家里跟着长了脸。` : `${m.name}夸下海口没兑现，惹人笑话。`);
    }
    if (m.flaw === '脾气差' && !m.away && chance(s, 0.12)) {
      s.rep = clamp(s.rep - 1, 0, 100);
      lines.push(`${m.name}的坏脾气又惹了事。`);
    }
    if (m.flaw === '有旧相好' && !m.away && chance(s, 0.03)) {
      s.rep = clamp(s.rep - 4, 0, 100);
      lines.push(`${m.name}的旧事被人翻了出来，街坊议论纷纷。`);
      addBond(m, -12);
      m.flaw = undefined;
    }
    if (m.health <= 0 || rnd(s) < deathChance(s, m)) {
      const wasHead = m.id === s.headId;
      killMember(s, m, (m.worn ?? 0) >= 5 && s.year - m.birth < 65 ? '流连青楼，掏空了身子，去世' : '');
      deaths.push(m.name);
      if (wasHead) {
        pic(s, 'funeral', `${yearName(s.year)}，当家人${m.name}走了，享年${s.year - m.birth}岁。`);
      }
    }
  }
  // 代管人去世：另找一位成年家人，找不到就由继承人自己顶着
  if (s.regentId && !byId(s, s.regentId)?.alive) {
    const reg = ageOf(s, head(s)) < 18 ? home(s).filter((m) => m.id !== s.headId && ageOf(s, m) >= 18).sort((p, q) => ageOf(s, q) - ageOf(s, p))[0] : undefined;
    s.regentId = reg ? reg.id : null;
    if (reg) lines.push(`代管的人去世了，改由${reg.name}代管。`);
  }
  // 旁支也照常开枝散叶；在外的人越多，走散失了音信的越多，头一个孩子以后添得就慢，免得没完没了地涨
  const room = clamp((40 - branchMembers(s).length) / 24, 0.12, 1);
  /** 本家姓的后人（出嫁女儿的孩子随夫家姓，隔一代就慢慢不来往了） */
  const ownName = (m: Member): boolean => !m.inLaw && (m.name.startsWith(s.familyName) || kinNear(m));
  const kinNear = (m: Member): boolean => m.parents.some((p) => { const x = byId(s, p); return !!x && !x.inLaw && !x.out && x.name.startsWith(s.familyName); });
  // 夫妻情分：平日慢慢回到不咸不淡；有毛病的越过越淡，当家人逛青楼也伤情分
  for (const [x, y] of pairs(s)) {
    const m = x.bond !== undefined ? x : y;
    if (m.bond === undefined || m.away) continue;
    const mine = x.id === a.id || y.id === a.id;
    const kids = kidsOf(s, m).some((k) => k.alive);
    addBond(m, (m.bond < 50 ? 1 : kids ? 0 : -1) - (m.flaw === '有旧相好' ? 3 : m.flaw === '脾气差' || m.flaw === '嗜赌' ? 2 : 0) - (mine && funDone(s, 'brothel') ? 8 : 0));
    if (m.bond >= 75) for (const z of [x, y]) z.health = clampHealth(z.health + 1);
    if (mine && m.bond < 18 && chance(s, 0.15)) {
      s.rep = clamp(s.rep - 1, 0, 100);
      lines.push(`${x.name}和${y.name}一年说不上几句话，外人都看出来了。`);
    }
  }
  // 出生
  const brood = new Map<string, number>();
  for (const k of s.members) if (k.alive) for (const p of k.parents) brood.set(p, (brood.get(p) ?? 0) + 1);
  for (const [x, y] of pairs(s)) {
    const woman = x.sex === 'f' ? x : y;
    const man = x.sex === 'f' ? y : x;
    if (!woman.alive || !man.alive) continue;
    const isHeadCouple = !x.away && (x.id === s.headId || y.id === s.headId || x.id === actor(s).id || y.id === actor(s).id);
    // “要孩子”只管当家人两口子，成了家的儿女自己拿主意
    if (!s.wantKids && isHeadCouple) continue;
    const grand = !isHeadCouple && [...x.parents, ...y.parents].includes(s.headId);
    const kidsAlive = brood.get(woman.id) ?? 0;
    if (kidsAlive >= (isHeadCouple ? 6 : s.year >= 1980 ? 2 : 4)) continue;
    // 膝下还空着的照常生，一支才不会平白断了；有了孩子以后再添，才看在外的人多不多
    const own = ownName(x) || ownName(y);
    const far = kidsAlive === 0 ? (own ? 1 : 0.3 + 0.3 * room) : own ? 0.75 * room * room : 0.08;
    let p = birthChance(s, woman) * (isHeadCouple ? 1.15 : x.away ? (grand ? Math.max(0.75, far) : far) : 0.85);
    if (kidsAlive >= 4) p *= 0.4;
    p *= bondBirth(x) * bondBirth(y);
    if (chance(s, p)) {
      const k = bornChild(s, woman, man);
      births.push(k.name);
      if (isHeadCouple && kidsOf(s, woman).length === 1) pic(s, 'birth', `${yearName(s.year)}，${k.name}出生了，是家里的头一个孩子。`);
      log(s, `${k.name}出生了，是${woman.name}与${man.name}的${k.shu ? (k.sex === 'm' ? '庶子' : '庶女') : k.sex === 'm' ? '儿子' : '女儿'}。`, isHeadCouple || grand || !x.away, k);
    }
  }
  // 子女婚嫁与外迁
  // 满 18 岁就可能成亲；越往后的年代，早婚越少
  const usual = s.year < 1950 ? 18 : s.year < 1990 ? 21 : 24;
  for (const m of alive(s)) {
    const age = ageOf(s, m);
    if (m.id === s.headId || m.id === s.regentId || m.inLaw || m.spouseId || tieOf(s, m.id)) continue;
    // 父母不在了，旁支的后人照样成家；外姓的远亲才断了来往
    if (m.away && !ownName(m) && !m.parents.some((p) => byId(s, p)?.alive && byId(s, p)?.away)) continue;
    if (s.holdKin && !m.away) continue;
    if (age >= KIN_WED_AGE && age <= 40 && chance(s, age < usual ? 0.05 : s.year < 1950 ? 0.3 : 0.2)) {
      // 当家人在家的最后一个血脉不会自己嫁出去
      const lastLine = m.parents.includes(s.headId) && !home(s).some((x) => x.id !== m.id && x.parents.includes(s.headId));
      const outMarry = !m.away && m.sex === 'f' && !lastLine && chance(s, s.year < 1950 ? 0.55 : 0.45);
      if (outMarry) {
        const p = makeMember(s, { sex: 'm', name: genName(s, 'm', spouseSurname(s), s.year - age), birth: s.year - Math.max(18, age + ri(s, -2, 5)), spouseId: m.id, inLaw: true, surnameFrom: 'spouse', away: true });
        giveJob(s, p);
        s.members.push(p);
        m.spouseId = p.id;
        m.out = true;
        leaveHome(s, m);
        log(s, `${m.name}出嫁了，嫁给了${p.name}。`);
      } else {
        const sex: Sex = m.sex === 'm' ? 'f' : 'm';
        // 当家人没成家，兄弟姐妹、养子女成了亲就直接搬出去另过，家里不凭空多出一屋孩子
        const leave = !m.away && !spouseOf(s, actor(s)) && m.id !== actor(s).id;
        const p = makeMember(s, { sex, name: genName(s, sex, spouseSurname(s), s.year - age), birth: s.year - Math.max(18, age + ri(s, -3, 3)), spouseId: m.id, inLaw: true, surnameFrom: 'spouse', away: m.away || leave });
        giveJob(s, p);
        m.spouseId = p.id;
        if (leave) m.away = true;
        else if (!m.away) m.wed = p.wed = s.year;
        s.members.push(p);
        log(s, leave ? `${m.name}成了亲，与${p.name}搬出去另过。` : `${m.name}成了亲，${p.name}${sex === 'f' ? '嫁' : '入赘'}进了门。`, false, m);
      }
    }
  }
  // 兄弟姐妹成家两三年后分出去另过；当家人自己的儿孙留一房在家，三代同堂，人太多了才分
  const line = (m: Member): boolean => m.parents.includes(s.headId) || m.parents.some((p) => { const x = byId(s, p); return !!x && x.parents.includes(s.headId); });
  /** 当家的孩子还小，爹娘不会撇下他搬走 */
  const rearing = (m: Member): boolean => ageOf(s, head(s)) < 18 && head(s).parents.includes(m.id);
  const couples = home(s).filter((m) => !m.inLaw && m.wed && spouseOf(s, m) && m.parents.includes(s.headId)).sort((p, q) => p.wed! - q.wed!);
  for (const m of home(s)) {
    const sp = spouseOf(s, m);
    if (m.inLaw || !sp || !m.wed || m.id === s.headId || m.id === s.regentId || sp.id === s.headId || sp.id === s.regentId || rearing(m) || rearing(sp)) continue;
    if (s.year - m.wed < 2 + (Number(m.id.slice(1)) % 2)) continue;
    if (home(s).length <= 12 + homeRoom(s) && line(m) && (!couples.length || m.id === couples[0].id || m.parents.includes(couples[0].id))) continue;
    // 带上两人各自没成家的孩子；另一位爹娘还在本宅的就留下
    const kids = s.members.filter((k) => k.alive && !k.away && (k.parents.includes(m.id) || (k.parents.includes(sp.id) && k.parents.every((p) => p === sp.id || !byId(s, p)?.alive || byId(s, p)!.away))) && k.id !== s.headId && k.id !== s.regentId && !(k.spouseId && !k.inLaw));
    for (const x of [m, sp, ...kids]) x.away = true;
    log(s, `${m.name}与${sp.name}成家有两三年了，带着${kids.length ? '孩子' : '行李'}搬出去另过。`);
  }
  for (const m of home(s)) {
    if (m.id === s.headId || m.id === s.regentId || m.inLaw || m.wed || ageOf(s, m) < 24 || spouseOf(s, m)?.id === s.headId || rearing(m)) continue;
    // 当家人年纪大了或身体不好时，不再把可能接班的成年人往外送，至少留一位
    const hd = head(s);
    if (ageOf(s, hd) >= 55 || hd.health < 40) continue;
    if (!home(s).some((x) => x.id !== m.id && x.id !== s.headId && !x.inLaw && ageOf(s, x) >= 18)) continue;
    const others = home(s).filter((x) => !x.inLaw && x.id !== s.headId && ageOf(s, x) >= 18).length;
    if ((home(s).length > 5 && chance(s, 0.5)) || (ageOf(s, m) >= 40 && others > 1 && chance(s, 0.2))) {
      const members = [m, ...(spouseOf(s, m) ? [spouseOf(s, m)!] : []), ...s.members.filter((k) => k.alive && !k.away && k.id !== s.headId && k.parents.includes(m.id) && ageOf(s, k) < 18)];
      for (const x of members) x.away = true;
      log(s, `${m.name}一家搬出去另立门户。`);
    }
  }
  // 传家宝、秘密
  for (const sec of s.secrets) {
    if (!sec.revealed && s.year >= sec.revealYear) {
      sec.revealed = true;
      if (sec.gain) applyFx(s, sec.gain, a);
      log(s, `家族秘密揭开了：${sec.text}`, true);
      lines.push(`家族秘密揭开：${sec.text}`);
    }
  }
  if (rnd(s) < 0.04 && !s.secrets.some((x) => !x.revealed)) {
    const pool = ['翻出一张旧借据，欠的是别人，也有人欠你家。', '祖屋夹壁里藏着一小罐银元。', '老人临终前说，当年曾许了一门亲。', '老账本里夹着一封没有寄出的信。', '灶台底下埋着一块刻了字的青砖，写着祖上从哪里来。', '箱底有一件小衣裳，绣着一个谁也没听过的名字。', '祖坟边多出一座没有碑的坟，年年都有人来扫。', '药柜的夹层里塞着一张药方，专治家里代代都有的咳嗽。'].map((x) => oldWords(x, s.year)).filter((x) => !s.secrets.some((k) => k.text === x));
    const t = pool.length ? pick(s, pool) : '';
    if (t) s.secrets.push({ id: 'sec' + s.nextId++, text: t, revealYear: s.year + ri(s, 10, 30), revealed: false, gain: { cash: ri(s, 6, 16), rep: 2 } });
  }
  keepTogether(s);
  // 住所：玩家主动购置的宅院不再被年份结算覆盖回“祖宅三间”
  if (!s.assets.houseOwned) {
    // 逃难来的先租房住；攒下点底子，就在新地方置办老屋
    const settle = s.assets.house === '异乡租屋' && s.year < MODERN_YEAR && s.assets.cash > 12 * f && chance(s, 0.15);
    if (settle) lines.push(`在${placeOf(s)}盖起了自家的屋子。`);
    s.assets.house = s.assets.house === '异乡租屋' && s.year < 1960 && !settle ? s.assets.house : SCHOLAR_HOUSES[s.assets.house] ? s.assets.house : houseFor(s.year, wealth(s) > 300 ? 1 : 0);
  }
  settleScholarHouse(s, lines);
  if (s.goal && !s.goal.done && goalMet(s, s.goal)) {
    s.goal.done = true;
    s.goalsDone = (s.goalsDone ?? 0) + 1;
    s.rep = clamp(s.rep + 1, 0, 100);
    s.assets.cash += 2 * f;
    bumpStyle(s, 'family');
    lines.push(`年度小目标完成：${s.goal.text}。`);
  }
  for (const t of settleVow(s)) {
    lines.push(t);
    log(s, t, t.includes('了却了'));
  }
  for (const x of stampFeats(s)) {
    lines.push(`家里头一回：${x.title}（${x.desc}）。`);
    log(s, `家里头一回：${x.title}。`);
  }
  // 账要轧平：借的、还的单列，剩下的是零星的意外进出
  const lent = s.assets.debt - debt0;
  if (lent > 0) gains.push(['欠下的账', lent]);
  else spends.push(['还债', -lent]);
  const rest = purse() - purse0 - gains.reduce((n, [, x]) => n + x, 0) + spends.reduce((n, [, x]) => n + x, 0);
  (rest > 0 ? gains : spends).push(['零星进出', Math.abs(rest)]);
  s.report = { year: s.year, income: inc, cost: cost + interest, lines, births, deaths, gains: tidyAccount(gains, f), spends: tidyAccount(spends, f) };
  // 下一年
  s.stats.yearsPlayed += 1;
  const oldF = factor(s);
  s.year += 1;
  const newF = factor(s);
  // 1950 换币制等物价骤变的年份：现金和债按购买力折算，不让家产一夜翻倍
  if (Math.abs(newF / oldF - 1) > 0.5) {
    s.assets.cash *= newF / oldF;
    s.assets.debt *= newF / oldF;
    s.assets.bank = (s.assets.bank ?? 0) * (newF / oldF);
    for (const p of s.pawned ?? []) p.redeemPrice = Math.max(1, Math.round(p.redeemPrice * (newF / oldF)));
    log(s, `${s.year}年币制换了，家里的存款和欠账都按新钱折了一遍。`, true);
  }
  s.boost = 0;
  // 什么日常都没做的年份（快进、自动过年）不冲掉上一次的安排
  const routine = s.acted.filter((id) => ROUTINE.includes(id as ActionId));
  if (routine.length) s.lastActs = routine;
  s.acted = [];
  s.suitors = [];
  s.suitorsFor = undefined;
  s.orphans = [];
  s.kinMatch = null;
  s.month = 1;
  s.monthLog = [];
  s.ap = MONTH_AP;
  // 街坊过自己的日子
  for (const n of settleTowns(s)) { log(s, n); }
  const gossip = settleStreet(s);
  if (gossip) log(s, `街坊：${gossip}`);
  s.goal = rollGoal(s);
  s.phase = 'plan';
  s.seen = s.seen.slice(-40);
  if (s.year % 5 === 0) tidyArchive(s);
  if (s.year > END_YEAR) {
    finish(s);
    return;
  }
  if (!byId(s, s.headId)?.alive) {
    enterSuccession(s);
    return;
  }
}

// ——— 年度小目标 ———
export function rollGoal(s: GameState): GameState['goal'] {
  const a = actor(s);
  if (!a || ageOf(s, a) < 18) return null;
  const f = factor(s);
  const opts: NonNullable<GameState['goal']>[] = [];
  const add = (kind: string, text: string, target = 1): void => { opts.push({ kind, text, target, done: false }); };
  const purse = s.assets.cash + (s.assets.bank ?? 0);
  // 已经富足、名声已满、人人健康时，不再出这几样
  if (purse < 400 * f) add('cash', `年底手里攒下 ${moneyText(s, s.assets.cash + Math.max(6 * f, s.assets.cash * 0.05))}`, s.assets.cash + Math.max(6 * f, s.assets.cash * 0.05));
  if (s.rep < 92) add('rep', `名声涨到 ${Math.round(s.rep) + 3}`, Math.round(s.rep) + 3);
  if (home(s).some((m) => m.health < 65)) add('health', '全家人健康都不低于 50', 50);
  const sick = home(s).find((m) => m.ill);
  if (sick) add(`heal:${sick.id}`, `把${sick.name}的${sick.ill!.name}治好`);
  const single = home(s).find((m) => !kinWedWhy(s, m) && ageOf(s, m) <= 35);
  if (single) add(`wed:${single.id}`, `给${single.name}说成一门亲事`);
  if (examYear(s.year) && home(s).some((m) => !examFit(s, m))) add('act:exam', recommendEra(s.year) ? '托人举荐一位子弟' : '送一位子弟去赶考');
  if (WORK_IDS.some((id) => !workWhy(s, id) && workCost(s, id) * 2 < purse)) add('act:build', '替族里办一件事');
  if (workLv(s, 'hall') && (s.clanYear ?? -99) + CLAN_GAP <= s.year) add('act:clan', '召集族人议一回事');
  if (harvestOn(s) && harvestOf(s) <= 1 && grainOf(s) < 100 && purse > 60 * f) add('grain', '趁粮价低，仓里存够 100 石', 100);
  if (harvestOn(s) && harvestOf(s) >= 3 && grainOf(s) >= GRAIN_LOT) add('act:alms', '开仓施粥或平价粜粮');
  if (s.assets.land < Math.min(landCap(s), landFull(s) + 8) && s.assets.cash > landPrice(s) * 2) add('land', `田产添到 ${s.assets.land + 1} 亩`, s.assets.land + 1);
  if (ensureNeighbors(s).length) add('act:neighbor', '去街坊家走动一回');
  if (branchMembers(s).length) add('act:letter', '给在外的亲人寄一封家书');
  if (minors(s).length) opts.push({ kind: 'act:teach', text: '亲自教一回孩子', target: 1, done: false });
  if (!spouseOf(s, a) && s.year - a.birth >= 18 && s.year - a.birth <= 60) opts.push({ kind: 'act:match', text: '托人说一回媒', target: 1, done: false });
  if (s.assets.debt > 0) opts.push({ kind: 'debt', text: '把债压到一半以下', target: s.assets.debt / 2, done: false });
  if (s.wishes.some((w) => !w.done && w.check === 'write')) opts.push({ kind: 'act:write', text: '把心愿写进《传家簿》', target: 1, done: false });
  const fresh = opts.filter((o) => o.kind.split(':').slice(0, 2).join(':') !== s.goal?.kind.split(':').slice(0, 2).join(':'));
  return pick(s, fresh.length ? fresh : opts);
}
export function goalMet(s: GameState, g: NonNullable<GameState['goal']>): boolean {
  if (g.kind === 'cash') return s.assets.cash >= g.target;
  if (g.kind === 'rep') return s.rep >= g.target;
  if (g.kind === 'health') return home(s).every((m) => m.health >= g.target);
  if (g.kind === 'land') return s.assets.land >= g.target;
  if (g.kind === 'grain') return grainOf(s) >= g.target;
  if (g.kind.startsWith('heal:')) { const m = byId(s, g.kind.slice(5)); return !!m?.alive && !m.ill; }
  if (g.kind.startsWith('wed:')) { const m = byId(s, g.kind.slice(4)); return !!m?.alive && !!spouseOf(s, m); }
  if (g.kind === 'debt') return s.assets.debt <= g.target;
  if (g.kind.startsWith('act:')) return s.acted.includes(g.kind.slice(4));
  return false;
}

// ——— 交班 ———
export function candidates(s: GameState): Member[] {
  const h = byId(s, s.headId);
  const homeAlive = home(s).filter((m) => m.id !== s.headId);
  // 夫妻不能互相倒手：上一任是现任当家人的配偶，就不再列入
  const adults = homeAlive.filter((m) => ageOf(s, m) >= 18 && !(m.inLaw && (!m.spouseId || byId(s, m.spouseId)?.alive)) && !(m.id === s.prevHeadId && h?.spouseId === m.id));
  const kidsAll = homeAlive.filter((m) => ageOf(s, m) < 18 && !m.inLaw);
  // 不满五岁的孩子不列入候选，除非家里再没有别人
  const minorsOk = kidsAll.some((m) => ageOf(s, m) >= 5) || adults.length ? kidsAll.filter((m) => ageOf(s, m) >= 5) : kidsAll;
  const hasGuardian = (m: Member): boolean => (!!h?.alive && ageOf(s, h) >= 18) || homeAlive.some((x) => x.id !== m.id && ageOf(s, x) >= 18);
  const all = [...adults, ...minorsOk.filter(hasGuardian)];
  // 妾在丈夫身后不承家业，除非家里再没有别人
  const out = all.some((m) => !m.concubine) ? all.filter((m) => !m.concubine) : all;
  if (out.length) return out;
  // 回乡承业：外迁的成年血亲
  const away = s.members.filter((m) => m.alive && m.away && !m.inLaw && ageOf(s, m) >= 18 && m.id !== h?.id);
  return away;
}
/** 绝了后，族里公议过继一位族侄来承嗣（只在近代以前；名声太坏，族里不肯） */
function clanHeir(s: GameState): boolean {
  if (s.year >= MODERN_YEAR || s.rep < 12) return false;
  const h = head(s);
  const gone = ageOf(s, h);
  const son = gone >= 36;
  // 当家的是嫁进来的，就按配偶那一辈找平辈
  const peer = bloodOf(s, h);
  const age = son ? Math.min(ri(s, 18, 24), gone - 16) : Math.min(ri(s, 18, 20), Math.max(18, s.year - peer.birth));
  const ps = son ? [h.id, ...(h.spouseId && byId(s, h.spouseId) && gone - age >= 16 && byId(s, h.spouseId)!.birth <= s.year - age - 15 ? [h.spouseId] : [])] : [...peer.parents];
  const k = makeMember(s, { sex: 'm', name: genName(s, 'm', s.familyName, s.year - age), birth: s.year - age, origin: 'adopt_kin', bornTo: `族里${s.familyName}氏`, surnameFrom: 'adoptive', parents: ps });
  if (!k.parents.length) k.root = true;
  s.members.push(k);
  s.adoptedCount += 1;
  s.assets.cash *= 0.6;
  s.rep = clamp(s.rep - 5, 0, 100);
  log(s, `${h.name}身后无人，族里公议，把族侄${k.name}过继过来承嗣，家里的现钱分了四成给族中。`, true);
  return true;
}
/** 太平日子过久了，谱和簿子会越积越厚：远支的旧人不再列名，百年前的琐事也不留 */
function tidyArchive(s: GameState): void {
  if (s.members.length > 220) {
    const keep = new Set<string>([s.headId]);
    const add = (id: string | null): void => { if (id && !keep.has(id)) { const m = byId(s, id); if (m) { keep.add(id); add(m.spouseId); m.parents.forEach(add); } } };
    for (const m of s.members) if (m.alive || (m.death ?? 0) > s.year - 60) { keep.add(m.id); add(m.spouseId); m.parents.forEach(add); }
    naturalsOf(s).forEach((n) => add(n.dad)); // 孩子还没认，父亲的名字不能先丢
    s.members = s.members.filter((m) => keep.has(m.id));
  }
  if (s.ledger.length > 900) s.ledger = s.ledger.filter((l, i) => i === 0 || l.year > s.year - 100 || (!!l.big && !/出生了/.test(l.text)));
  if (s.favors.length > 60) s.favors = s.favors.filter((x) => x.year > s.year - 60).slice(-60);
  if (s.wishes.length > 30) s.wishes = s.wishes.slice(-30);
  if (s.secrets.length > 12) s.secrets = s.secrets.slice(-12);
  if (s.jobChain.length > 24) s.jobChain = s.jobChain.slice(-24);
  s.flags = s.flags.filter((x) => x.year > s.year - 200);
}
function enterSuccession(s: GameState): void {
  let c = candidates(s);
  if (!c.length && clanHeir(s)) c = candidates(s);
  if (!c.length) {
    finish(s, true);
    return;
  }
  s.phase = 'succession';
}
export function retire(s: GameState): string {
  const h = head(s);
  if (ageOf(s, h) < 60) return '当家人要六十岁后才能交班';
  if (s.prevHeadId && s.year - s.headStartYear < 5) return '刚接手没几年，还不到再交班的时候';
  if (s.phase !== 'plan') return '现在不能交班';
  if (!candidates(s).length) return '没有可接班的人';
  s.phase = 'succession';
  return '你决定交班了。';
}
export const SHARES = [0, 0.2, 0.4];
export function succeed(s: GameState, id: string, share = 0): string {
  const old = head(s);
  const heir = byId(s, id);
  if (!heir || s.phase !== 'succession') return '';
  const lines: string[] = [];
  const lineName = old.name;
  const reign = closeReign(s);
  const undone = leaveVow(s);
  if (affairsOf(s).length) {
    lines.push(`${old.name}在外头养着的${affairsOf(s).map((x) => x.name).join('、')}，从此断了供养。${affairsOf(s).some((x) => affairKids(s, x).length) ? '外头的孩子，还没有上家谱。' : ''}`);
    s.affairs = [];
  }
  lines.push(`后人说起${old.name}：${reign.word}。${reign.why}。`);
  if (heir.away) {
    heir.away = false;
    heir.out = undefined;
    const sp = spouseOf(s, heir);
    if (sp) sp.away = false;
    for (const k of s.members) if (k.alive && k.parents.includes(heir.id) && ageOf(s, k) < 18) k.away = false;
    lines.push(`${heir.name}从外地回乡承业。`);
  }
  // 分家。接班人的爹娘跟着接班人过，不分出去
  const sameGen = old.spouseId === heir.id || heir.spouseId === old.id; // 夫妻接班，不算新一代
  const sibs = home(s).filter((m) => m.id !== heir.id && m.id !== old.id && m.id !== heir.spouseId && !heir.parents.includes(m.id) && m.parents.some((p) => old.parents.includes(p) || p === old.id) && ageOf(s, m) >= 18 && !m.inLaw);
  const perShare = s.assets.cash > 0 && sibs.length ? (s.assets.cash * share) / sibs.length : 0;
  if (share > 0 && sibs.length && Math.round(perShare / factor(s)) >= 1) {
    const per = perShare;
    s.assets.cash -= s.assets.cash * share;
    for (const m of sibs) {
      m.away = true;
      const sp = spouseOf(s, m);
      if (sp) sp.away = true;
      for (const k of s.members) if (k.alive && k.id !== heir.id && k.parents.includes(m.id) && ageOf(s, k) < 18) k.away = true;
      s.favors.push({ who: `${m.name}（分家）`, kind: '人欠我们', value: 1, year: s.year });
    }
    s.rep = clamp(s.rep + 2, 0, 100);
    lines.push(`分家：${sibs.map((m) => m.name).join('、')}各分得 ${moneyText(s, per)}，另立门户。`);
  } else if (share === 0 && sibs.length > 1) {
    s.rep = clamp(s.rep - 1, 0, 100);
  }
  s.jobChain.push(old.job ?? '');
  // 家风
  const sc = s.styleCount;
  const cand: [string, number][] = [
    ['耕读传家', sc.study ?? 0], ['精打细算', (sc.thrift ?? 0) * 1.2], ['和气生财', (sc.social ?? 0) * 1.2], ['乐善好施', (sc.charity ?? 0) * 1.6],
    ['敢闯敢拼', (sc.risk ?? 0) * 1.4], ['手艺传家', (sc.craft ?? 0) * 1.1], ['勤俭持家', (sc.work ?? 0)], ['诚信为本', (sc.honest ?? 0) * 2], ['重情重义', (sc.family ?? 0) * 1.1],
  ];
  if ((sc.study ?? 0) >= 12) cand.push(['书香门第', (sc.study ?? 0) * 1.3]);
  cand.sort((x, y) => y[1] - x[1]);
  const gained = cand.filter(([n, v]) => v >= 4 && !s.houseStyles.includes(n)).slice(0, 2).map(([n]) => n);
  for (const n of gained) {
    s.houseStyles.push(n);
    lines.push(`家风「${n}」：${styleDef(n)?.desc}`);
  }
  if (s.houseStyles.length > 4) s.houseStyles = s.houseStyles.slice(-4);
  s.styleCount = Object.fromEntries(Object.entries(sc).map(([k, v]) => [k, Math.floor(v / 3)]));
  const proud = passHeirlooms(s, heir);
  if (proud) lines.push(proud);
  // 传家宝：东西一代代传，太多了总有朽坏遗失的
  if (s.heirlooms.length >= 9) {
    // 没人管、最旧最不值钱的那件先没了，不再是最老的那件
    const gone = s.heirlooms.filter((x) => x.id !== 'h_zupu').sort((a, b) => Number(!!a.keeper) - Number(!!b.keeper) || heirloomValue(s, a) - heirloomValue(s, b))[0];
    s.heirlooms = s.heirlooms.filter((x) => x !== gone);
    lines.push(`“${gone.name}”传了多年，朽坏得不能用了。`);
  }
  const avail = HEIRLOOMS.filter((h) => s.year >= h.from && s.year <= h.to && !s.heirlooms.some((x) => x.id.includes(h.id)));
  const pickH = sameGen ? undefined : weighted(s, avail, (h) => 1 + (h.base > 8 ? 0.5 : 0));
  if (pickH) {
    s.heirlooms.push({ id: `h_${pickH.id}`, name: pickH.name, from: lineName, gen: s.gen, year: s.year, desc: pickH.desc, effect: pickH.effect });
    lines.push(`传家宝“${pickH.name}”：${pickH.desc}`);
  }
  if (undone) lines.push(`${old.name}放不下的一桩事：${undone}。`);
  // 旧账与心愿
  const open = s.wishes.filter((w) => !w.done);
  if (s.assets.debt > 0) open.push({ owner: old.id, text: '还清祖上欠下的债', done: false, check: 'debt' });
  for (const w of open) if (!s.wishes.includes(w)) s.wishes.push(w);
  lines.push(`留下：家产 ${moneyText(s, wealth(s))}（折当年币值），债 ${moneyText(s, s.assets.debt / factor(s))}，人情账 ${s.favors.length} 条，${open.length} 件没做完的事。`);
  // 代管
  s.regentId = null;
  if (ageOf(s, heir) < 18) {
    const reg = spouseOf(s, old) ?? (old.alive ? old : undefined) ?? home(s).filter((m) => m.id !== heir.id && ageOf(s, m) >= 18).sort((p, q) => ageOf(s, q) - ageOf(s, p))[0];
    if (reg) {
      s.regentId = reg.id;
      lines.push(`${heir.name}年纪尚幼，由${reg.name}代管。`);
    }
  }
  s.prevHeadId = old.id;
  s.headId = heir.id;
  if (!sameGen) s.gen += 1;
  offerVows(s);
  s.headStartYear = s.year;
  s.stats.handovers += 1;
  s.mark = markOf(s);
  if (!heir.job && ageOf(s, heir) >= 16) giveJob(s, heir);
  keepTogether(s);
  s.handover = { year: s.year, from: old.name, to: heir.name, lines };
  pic(s, 'handover', `${old.name}把家交给了${heir.name}。`);
  log(s, `${old.name}把家交给了${heir.name}。`, true);
  s.ledger[s.ledger.length - 1].gen = s.gen;
  for (const l of lines) log(s, l);
  s.phase = 'plan';
  return `${heir.name}成了当家人。`;
}

export function toggleKids(s: GameState): void {
  s.wantKids = !s.wantKids;
}

// ——— 结局 ———
export const FUJIA_WEALTH = 4000;
/** 照眼下的光景收场会是哪种结局；真正收场时也用它 */
export function endingIdOf(s: GameState, extinct = false): string {
  const living = alive(s);
  const w = wealth(s);
  if (extinct || !living.length) return 'duandai';
  if (s.assets.debt > 30 * factor(s) && s.rep < 25) return 'piaoling';
  if (s.debtCrisis && s.year - (s.crisisYear ?? s.year) <= 100 && w > 1200) return 'dongshan';
  if (w > FUJIA_WEALTH) return 'fujia';
  if (living.length >= 80 && depthOf(s) >= 8) return 'xiangyan';
  if (s.jobChain.length >= 4 && new Set(s.jobChain.slice(-4)).size === 1) return 'shouyi';
  if (s.houseStyles.includes('书香门第') && living.filter((m) => m.edu >= 14).length >= 5) return 'shuxiang';
  if ((hasFlag(s, 'house_kept') || hasFlag(s, 'house_guard')) && s.assets.land > 0) return 'laozhai';
  if (s.adoptedCount >= 4 && living.filter((m) => m.origin !== 'birth').length >= 3) return 'xinzhi';
  if (living.filter((m) => m.away).length >= 60) return 'sanluo';
  if (s.rep >= 70 && w > 500) return 'yijin';
  return 'pingfan';
}
export function finish(s: GameState, extinct = false): void {
  s.phase = 'over';
  if (byId(s, s.headId)) closeReign(s);
  const id = endingIdOf(s, extinct);
  s.ending = { id, title: ENDING_DEFS.find((e) => e.id === id)!.title, text: endingText(s, id) };
  log(s, `结局：${s.ending.title}`, true);
}
const cnNum = (n: number): string => {
  const d = '零一二三四五六七八九';
  if (n >= 1000) return `${d[Math.floor(n / 1000)]}千${n % 1000 ? (n % 1000 < 100 ? '零' : '') + cnNum(n % 1000) : ''}`;
  const h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), o = n % 10;
  return `${h ? d[h] + '百' : ''}${t ? (t === 1 && !h ? '' : d[t]) + '十' : h && o ? '零' : ''}${o ? d[o] : ''}`;
};
function endingText(s: GameState, id: string): string {
  const n = alive(s).length;
  const t: Record<string, string> = {
    xiangyan: `${cnNum(END_YEAR - startOf(s))}年过去，${s.familyName}家在${placeOf(s)}扎着根。家谱上活着的人有${n}个，过年时一屋子坐不下。`,
    shuxiang: `${s.familyName}家出了几代读书人，门前的老槐树下，总有人在念书。`,
    shouyi: `同一门手艺传了好几代，老门牌下，还在敲敲打打。`,
    yijin: `${s.familyName}家在外头有了名声，回乡的时候，街坊都出来迎。`,
    fujia: `家业积了又积，${s.familyName}家成了县里数一数二的人家。`,
    sanluo: `${s.familyName}家的后人散在各地。过年时，微信群里挤着几十个头像。`,
    dongshan: `这家人曾经落魄，债压得喘不过气，后来又一点一点缓了过来。`,
    pingfan: `没有惊天动地的大事，一家人过完了该过的日子。平凡，也是福。`,
    laozhai: `老宅还在，门牌换了三次，墙上贴着一代代人的年画。`,
    xinzhi: `家谱上的“嗣”和“养”越来越多，${s.familyName}家的枝，是一棵接一棵嫁接出来的。`,
    piaoling: `债没还完，人也散了，${s.familyName}家在世上漂泊了半辈子。`,
    duandai: `${s.familyName}家再没有人能接这个家了。老宅锁上了门，门牌上落了一层灰。`,
  };
  return t[id] ?? '';
}

/** 家谱深度：从第一位当家人往下数的代数 */
export function depthOf(s: GameState): number {
  const memo = new Map<string, number>();
  const d = (m: Member): number => {
    if (memo.has(m.id)) return memo.get(m.id)!;
    memo.set(m.id, 1);
    const ps = m.parents.map((p) => byId(s, p)).filter(Boolean) as Member[];
    const v = ps.length ? 1 + Math.max(...ps.map(d)) : m.inLaw ? 0 : 1;
    memo.set(m.id, v);
    return v;
  };
  return Math.max(1, ...s.members.map(d));
}
export const livingCount = (s: GameState): number => alive(s).length;
export const generationLabel = (s: GameState): string => `第${s.gen}代`;
export { actor, ageOf, TRAITS, JOBS, STYLES };
