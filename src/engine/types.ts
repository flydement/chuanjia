export type Sex = 'm' | 'f';
export type Origin = 'birth' | 'adopt_kin' | 'adopt_foster' | 'adopt_legal';
export type TalentKey = 'read' | 'calc' | 'craft' | 'social' | 'body';
export type Talents = Record<TalentKey, number>;
export const TALENT_NAME: Record<TalentKey, string> = { read: '读书', calc: '算账', craft: '手艺', social: '交际', body: '体质' };

export interface Member {
  id: string;
  name: string;
  sex: Sex;
  birth: number;
  death?: number;
  spouseId: string | null;
  parents: string[];
  talents: Talents;
  trait: string;
  health: number;
  edu: number;
  job: string | null;
  jobYears: number;
  alive: boolean;
  away: boolean;
  origin: Origin;
  bornTo: string | null;
  surnameFrom: 'head' | 'spouse' | 'both' | 'adoptive';
  /** 入门的配偶（非血亲） */
  inLaw?: boolean;
  /** 妾：spouseId 指着当家的男人，男人的 spouseId 仍是妻 */
  concubine?: boolean;
  /** 离开这个家的年份：守寡后另嫁，或夫妻分开；0 表示问过，愿意留下 */
  rewed?: number;
  /** 吃喝嫖赌的瘾头，到 4 就年年往外扔钱；不去会慢慢淡 */
  habit?: number;
  /** 上过瘾，后来戒了 */
  reformed?: boolean;
  /** 身子亏空 0–10：怡红院去得越多越高，去世的几率跟着涨；不去会慢慢养回来 */
  worn?: number;
  /** 功名：1 秀才（乡贡）2 举人（孝廉）3 进士 */
  deg?: { lv: number; name: string };
  /** 上回赴考的年份 */
  examAt?: number;
  /** 官阶：0 县丞 1 知县 2 知府 3 京官，做官时才算数 */
  post?: number;
  /** 庶出：妾所生；生母扶正后改作嫡出 */
  shu?: boolean;
  /** 私生子女，后来认回家谱的；记着生母的编号 */
  natural?: string;
  /** 抓周抓到的、十二岁立的志向（对应一样天赋）、当家人成全或劝改过 */
  zhua?: TalentKey;
  aim?: TalentKey;
  aimed?: boolean;
  flaw?: string;
  /** 上回规劝（调养）的年份 */
  flawAt?: number;
  /** 入门的人：夫妻情分 0–100、品性、持家的本事 */
  bond?: number;
  virtue?: number;
  keep?: number;
  infertile?: boolean;
  /** 在家里成亲的年份（兄弟姐妹成家后两三年分出去另过） */
  wed?: number;
  /** 嫁出去 / 入赘到别家：孩子随对方姓 */
  out?: boolean;
  /** 迁到新地方后谱上的第一辈：父母在旧谱里 */
  root?: boolean;
  /** 眼下的病；treated 表示今年请过大夫 */
  ill?: { name: string; since: number; treated?: boolean };
}

export interface Heirloom { id: string; name: string; from: string; gen: number; year: number; desc: string; effect: Fx; /** 磨损 0–100，满了就残破 */ worn?: number; /** 交给谁保管 */ keeper?: string; /** 传过几任当家人 */ passed?: number; /** 来历 */ log?: [number, string][] }
export interface Favor { who: string; kind: '欠人情' | '人欠我们'; value: number; year: number }
export interface Secret { id: string; text: string; revealYear: number; revealed: boolean; gain?: Fx }
/** 当家人在外头养的人。house：0 租屋 1 小院 2 别院；known 是哪年被家里知道的 */
export interface Affair { id: string; /** 是谁养着的；当家的人换了，这段也就断了 */ of: string; name: string; sex: Sex; birth: number; since: number; house: number; servants: number; known?: number; looks?: number; temper?: string; bond?: number; /** 健康 0–100、体质 1–10、哪年病的 */ health?: number; body?: number; ill?: number; /** 原是街坊家成了亲的，离了夫家出来 */ left?: boolean; /** 街坊家出来的，记着是哪一户 */ nb?: string; /** 哪年送过东西、哪年遂过心愿、哪年开的小铺 */ gift?: number; met?: number; shop?: number; /** 那边这些年的事 */ log?: [number, string][] }
/** 引见的三位，还没定 */
export interface AffairPick { id: string; name: string; sex: Sex; birth: number; looks: number; temper: string; nb?: string; left?: boolean }
/** 家里两个人私下来往，没有成亲；known 是哪年传开的 */
export interface Tie { a: string; b: string; kind: 'widow' | 'foster' | 'inlaw' | 'blood' | 'sister' | 'step' | 'cousin' | 'clan' | 'aunt' | 'nwife' | 'far'; since: number; known?: number; /** 在城外另置了宅院 */ house?: boolean }
/** 还没上家谱的私生子女 */
export interface Natural { id: string; mum: string; dad: string; sex: Sex; birth: number; edu: number; name?: string; mumName?: string; /** 生母哪年生的：断了往来以后也还记着 */ mumBirth?: number; talents?: Talents; health?: number; zhua?: TalentKey; aim?: TalentKey; aimed?: boolean; job?: null; /** 病着：哪年起 */ ill?: number; /** 当家人出钱供着念书、供着吃穿 */ school?: boolean; care?: boolean; bond?: number; /** 上门认过亲，给了钱请回的年份 */ paid?: number }
/** 在外头过世的人 */
export interface AffairGone { name: string; sex: Sex; birth: number; since: number; death: number; ill?: boolean }
export interface NatGone { name: string; sex: Sex; birth: number; death: number; dad: string; mum?: string }
export type VowKind = 'wealth' | 'land' | 'shops' | 'house' | 'rep' | 'deg' | 'grand' | 'edu' | 'works' | 'close' | 'debt';
/** 当家人的平生所愿；from 是最早立下它的前人，pass 是传了几回 */
export interface Vow { kind: VowKind; target: number; by: string; year: number; from?: string; pass?: number; done?: number; said?: string }
export interface Wish { owner: string; text: string; done: boolean; check: string }
export interface LedgerEntry { year: number; text: string; big?: boolean; /** 远房旁支的事，簿子里默认收起 */ far?: boolean; /** 交班那一条：接手的是第几代 */ gen?: number }
/** 封存的旧谱：只留当家人这一支直系，不能再改 */
/** 一位当家人的一笔账；w 是折成当年币值的家产 */
export interface Reign { name: string; sex?: Sex; gen: number; book: number; from: number; to: number; job?: string; w0?: number; w1?: number; rep0?: number; rep1?: number; kids?: number; works?: number; moved?: string; /** 自己搬走的 */ calm?: boolean; vow?: string; vowDone?: boolean; word?: string; why?: string }
export interface ReignMark { id: string; year: number; w?: number; rep?: number; works?: number; moved?: boolean; calm?: boolean }
export interface OldBookPerson { name: string; mate?: string; birth: number; death?: number; sex: Sex; job?: string }
export interface OldBook { place: string; from: number; to: number; heads: number; people: number; why: string; line: OldBookPerson[]; notes: LedgerEntry[]; /** 自己搬走的，不是逃难 */ calm?: boolean }
export interface Flag { id: string; year: number }

export interface Fx {
  cash?: number; // 以 1840 年为基准，结算时乘生活成本系数
  health?: number;
  rep?: number;
  fam?: number; // 全家健康
  kid?: number; // 随机未成年孩子某项天赋
  talent?: TalentKey; // 当家人天赋 +1
  land?: number;
  flag?: string;
  favor?: { who: string; kind: Favor['kind']; value: number };
  job?: string;
  adopt?: 'kin' | 'foster' | 'legal';
  wish?: string;
  style?: string; // 家风计数
  incomePct?: number; // 传家宝：收入加成
  /** 家人去世 / 外迁等 */
  moveAway?: boolean;
  /** 战乱里逃往外县：数字是同行家人各自的死亡几率。田宅铺子、存款全丢，另立新谱 */
  flee?: number;
  /** 兵祸、疫病：家里每人的死亡几率（老人孩子更高） */
  toll?: number;
  /** 现钱、存款、田地损失的比例 */
  lose?: number;
  /** 被抢：只丢现钱和存粮的比例 */
  rob?: number;
  /** 雇工增减 */
  staff?: Partial<Record<'guard' | 'maid' | 'hand' | 'clerk' | 'tutor', number>>;
  migrate?: boolean;
  unflag?: string; // 回响触发后消掉的 flag 前缀
  danger?: number; // 当家人去世的概率
  sell?: 'land' | 'heirloom';
  /** 只作用在卡上点名的那位家人身上 */
  who?: { health?: number; talent?: TalentKey; edu?: number; cure?: boolean; away?: boolean; back?: boolean; /** 毛病改了 */ mend?: boolean; bond?: number; /** 夫妻分开，离开这个家 */ leave?: boolean; /** 和守寡的嫂子、没有血缘的养兄妹成亲 */ wed?: 'widow' | 'foster'; /** 不成亲，只私下来往 */ tie?: Tie['kind'] | 'son'; /** 把妾许给年纪相当的儿子 */ give?: boolean };
  /** 外头养的人：安置、断了、接进门、瞒不住 */
  affair?: 'start' | 'end' | 'home' | 'leak';
  /** 别人送来一位妾 */
  gift?: boolean;
  /** 来认亲的私生子女：认下、打发 */
  natural?: 'take' | 'drop';
}
/** 成不成要看运气和本事：p 是本事中等（5）时的把握，key 每高一点多 5% */
export interface Luck { p: number; key?: TalentKey; by?: 'who'; /** 家丁能帮上忙 */ guard?: boolean; good: { fx: Fx; r: string }; bad: { fx: Fx; r: string } }
/** 从 from 年起换一种说法；opts 逐项对应 [选项, 结果]，效果不变 */
export interface CardAlt { from: number; title?: string; text?: string; opts?: [string, string][] }

export interface Opt { label: string; fx: Fx; r?: string; need?: number; when?: (s: GameState) => boolean; luck?: Luck }
export interface Card {
  /** 只在这些年份里出现：先按年份筛，省得张张都问 */
  span?: [number, number];
  id: string;
  decade: string;
  tags: string[];
  weight: number;
  when: (s: GameState) => boolean;
  title: string;
  text: string;
  options: Opt[];
  big?: boolean;
  callback?: string;
  /** 能被这张卡点名的家人；文案里用 {who}、{rel} */
  cast?: (s: GameState) => Member[];
  alts?: CardAlt[];
  /** 随家境、世道变的权重倍数 */
  odds?: (s: GameState) => number;
  /** 本次点到的人（resolveCard 填上） */
  whoId?: string;
  kind: 'era' | 'epoch' | 'echo' | 'female' | 'male' | 'adopt' | 'gen';
}

export interface Suitor {
  id: string;
  name: string;
  sex: Sex;
  age: number;
  family: number; // 家境 1-10
  virtue: number;
  skill: number;
  looks: number;
  dowry: number; // 聘礼/嫁妆（基准 1840 单位）
  widowed: boolean;
  hasKid: boolean;
  flaw: string | null; // 隐藏信息
  revealed: boolean;
  nb?: string; // 街坊家的人
  talents: Talents;
}
export interface Orphan { id: string; name: string; sex: Sex; age: number; talents: Talents; kind: 'kin' | 'foster' | 'legal'; note: string; bornTo: string }

export type Phase = 'plan' | 'cards' | 'settle' | 'succession' | 'over';

export interface YearReport { year: number; income: number; cost: number; lines: string[]; births: string[]; deaths: string[]; /** 进出的明细，由多到少 */ gains?: [string, number][]; spends?: [string, number][] }

/** 街坊家里的一个人；real 是私生孩子的生父 */
export interface NbFolk { id: string; name: string; sex: Sex; birth: number; parents: string[]; mate?: string; real?: string; known?: boolean; /** 迁走那年是当家人的什么人 */ was?: string }
/** 街坊之间的情缘：court 相好，affair 私情；seen 是你晓得的年份 */
export interface StreetLove { a: string; b: string; kind: 'court' | 'affair'; since: number; seen?: number }
/** 离开过的地方：留下的族人、跟他们的情分、自家在那里的名声 */
export interface Town { place: string; left: number; bond: number; rep: number; folk: NbFolk[]; news: [number, string][]; n?: number; /** 哪位当家人回来过 */ seen?: string; wrote?: number; grave?: number }
export interface Street { rng: number; id: number; loves: StreetLove[]; news: [number, string][] }
export interface Neighbor {
  host?: string;
  folk?: NbFolk[];
  log?: [number, string][];
  id: string;
  name: string;
  familyName: string;
  role: string;
  sex: Sex;
  age: number;
  relation: number; // 0-100 邻里好感
  desc: string;
  helped?: boolean; // 当年是否已互助/周转
}

export interface GameState {
  v: 1;
  seed: number;
  rng: number;
  familyName: string;
  year: number;
  /** 当前月份 1–12（按月行动） */
  month?: number;
  /** 当年月度手记 */
  monthLog?: { month: number; text: string }[];
  phase: Phase;
  headId: string;
  regentId: string | null;
  /** 上一任当家人（夫妻互相倒手交班时不再算数） */
  prevHeadId?: string;
  gen: number;
  members: Member[];
  /** 左邻右舍 */
  neighbors?: Neighbor[];
  street?: Street;
  assets: { cash: number; land: number; house: string; debt: number; shops?: number; shopLevel?: number; houseOwned?: boolean; bank?: number; /** 仓里的粮，石 */ grain?: number; /** 雇工各几人 */ staff?: Partial<Record<'guard' | 'maid' | 'hand' | 'clerk' | 'tutor', number>>; /** 族产各办到几级；逃难带不走 */ works?: Partial<Record<'hall' | 'school' | 'grain' | 'road', number>> };
  rep: number;
  /** 门第分 0–100；祖上出过几代做官的当家人 */
  gate?: number;
  officials?: number;
  /** 上回开祠堂议事的年份 */
  clanYear?: number;
  heirlooms: Heirloom[];
  /** 当铺暂存的活当物件（可加价赎回） */
  pawned?: (Heirloom & { pawnYear: number; redeemPrice: number })[];
  houseStyles: string[];
  styleCount: Record<string, number>;
  favors: Favor[];
  secrets: Secret[];
  wishes: Wish[];
  ledger: LedgerEntry[];
  flags: Flag[];
  ap: number;
  wantKids: boolean;
  queue: string[];
  cur: string | null;
  boost: number;
  /** 当年已做的行动 */
  acted: string[];
  /** 最近一个有安排的年份里做过的日常行动，供“照去年安排”用 */
  lastActs?: string[];
  /** 最近一次交班的传家簿页 */
  handover: { year: number; from: string; to: string; lines: string[] } | null;
  seen: string[];
  /** 每类卡上次出现的年份和总次数，抽卡时避开刚见过的 */
  cardLog?: Record<string, [number, number]>;
  /** 今年选过的事和结果 */
  picks?: { title: string; text: string; ok?: boolean }[];
  suitors: Suitor[];
  /** 眼下这几位对象是说来做妾的 */
  suitorsFor?: 'concubine';
  orphans: Orphan[];
  /** 正在给哪位家人说亲，以及媒人带来的对象 */
  kinMatch?: { id: string; suitors: Suitor[] } | null;
  /** 家人的婚事等当家人张罗，不自行成亲 */
  holdKin?: boolean;
  affairs?: Affair[];
  affairPicks?: { year: number; by: string; list: AffairPick[] } | null;
  natural?: Natural[];
  natGone?: NatGone[];
  affairGone?: AffairGone[];
  ties?: Tie[];
  vow?: Vow | null;
  vowOffer?: Vow[];
  vowAsked?: number;
  vowLeft?: Vow | null;
  vowsDone?: number;
  /** 家里的头一回：哪样、哪年 */
  feats?: Record<string, number>;
  reigns?: Reign[];
  /** 现任当家人接手时的光景 */
  mark?: ReignMark;
  /** 交代下去、年年照办的事 */
  /** 哪年借过名声办事、哪年替子弟说过话 */
  fameUsed?: number;
  backed?: number;
  orders?: Partial<Record<'heal' | 'grain' | 'fill' | 'estate' | 'save', boolean>>;
  /** 今年照办了什么，年终小结里说 */
  orderLog?: string[];
  report: YearReport | null;
  jobChain: string[];
  nextId: number;
  marriage: 'none' | '娶妻' | '招婿' | '两头婚' | '不婚';
  everMarried: boolean;
  debtCrisis: boolean;
  adoptedCount: number;
  headStartYear: number;
  heirNote: string;
  ending: { id: string; title: string; text: string } | null;
  /** 这一局从哪年开始；旧存档没有，按 1840 年算 */
  startYear?: number;
  /** 现在住的县 */
  place?: string;
  /** 历次迁徙时封存的旧谱，早的在前 */
  oldBooks?: OldBook[];
  towns?: Town[];
  townRng?: number;
  /** 被债压垮的年份 */
  crisisYear?: number;
  /** 年度小目标 */
  goal?: { kind: string; text: string; target: number; done: boolean } | null;
  goalsDone?: number;
  /** 待展示的一屏插画（有插画时停表） */
  pics?: { kind: string; caption: string; year: number }[];
  stats: { yearsPlayed: number; handovers: number; echoes: number; cards: number };
}
