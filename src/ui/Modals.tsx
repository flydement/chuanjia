import { FLAW_NOTE } from '../engine/flaws';
import { SuitHelp } from './SuitHelp';
import { STAFF_IDS, staffName, staffOf } from '../engine/staff';
import { jobTitle } from '../engine/exam';
import { CLASS_LIST, CLASS_NOTE } from '../engine/ancient';
import { useEffect, useRef, useState, type JSX } from 'react';
import type { Card, Fx, GameState, Member, Opt } from '../engine/types';
import { TALENT_NAME } from '../engine/types';
import {
  SHARES, luckChance, canAct, careerOptions, candidates, choose, curCard, doCareer, marry, succeed, takeConcubine, takeOrphan, depthOf, marriageStyle } from '../engine/game';
import { actor, ageOf, alive, byId, factor, head, home, spouseOf, placeOf, startOf, totalGen } from '../engine/state';
import { bereft, birthRank, heirOrder, kinTitle, lateText } from '../engine/relations';
import { ENDING_DEFS, END_YEAR, jobById, paletteOf, yearName } from '../engine/world';
import Illustration from './Illustration';
import { drawIllust, type IllustKind } from './art/illust';
import { drawPerson } from './art/person';
import { ground, hills, rect, type Pal } from './art/pixel';
import { eduName, money, originBadge } from './format';
import { askSuitor } from '../engine/flow';
import { sfx } from './sound';
import { Dialog, Meter, oddsWord, type Stamp } from './modalkit';
import { PortraitFrame } from './PortraitFrame';
import { readEndings } from './settings';
import type { Run } from './types';

const TK = Object.keys(TALENT_NAME) as (keyof typeof TALENT_NAME)[];
const seedOf = (id: string): number => Number(id.replace(/\D/g, '')) || 1;
const money0 = (n: number, year: number): string => money(Math.abs(n), year);

/* ————————————————— 事件卡 ————————————————— */

/** 从选项的 fx 推出大致影响，只写方向和轻重，不写精确数。 */
export function hintsOf(fx: Fx, ta = '这位家人', year = 1900): { t: string; up?: boolean }[] {
  const out: { t: string; up?: boolean }[] = [];
  const mag = (n: number, small: number, big: number): string => (Math.abs(n) >= big ? (n > 0 ? '▲▲' : '▼▼') : Math.abs(n) >= small ? (n > 0 ? '▲' : '▼') : n > 0 ? '△' : '▽');
  if (fx.cash) out.push({ t: `钱 ${mag(fx.cash, 4, 15)}`, up: fx.cash > 0 });
  if (fx.rep) out.push({ t: `名声 ${mag(fx.rep, 2, 5)}`, up: fx.rep > 0 });
  if (fx.health) out.push({ t: `健康 ${mag(fx.health, 3, 8)}`, up: fx.health > 0 });
  if (fx.fam) out.push({ t: `全家健康 ${mag(fx.fam, 3, 8)}`, up: fx.fam > 0 });
  if (fx.land) out.push({ t: fx.land > 0 ? '田产 ▲' : '田产 ▼', up: fx.land > 0 });
  const w = fx.who;
  if (w?.health) out.push({ t: `${ta}健康 ${mag(w.health, 3, 8)}`, up: w.health > 0 });
  if (w?.talent) out.push({ t: `${ta}${TALENT_NAME[w.talent]}长进 ▲`, up: true });
  if (w?.mend) out.push({ t: `${ta}的毛病改了`, up: true });
  if (w?.bond) out.push({ t: `夫妻情分 ${w.bond > 0 ? '▲' : '▼'}`, up: w.bond > 0 });
  if (w?.leave) out.push({ t: `${ta}离开这个家`, up: false });
  if (w?.edu) out.push({ t: `${ta}学问 ▲`, up: true });
  if (w?.away) out.push({ t: `${ta}会搬出去` });
  if (w?.back) out.push({ t: `${ta}会搬回来` });
  if (w?.cure) out.push({ t: `${ta}病愈`, up: true });
  if (fx.kid) out.push({ t: fx.kid > 0 ? '孩子长进 ▲' : '孩子耽误 ▼', up: fx.kid > 0 });
  if (fx.talent) out.push({ t: `${TALENT_NAME[fx.talent]}长进 ▲`, up: true });
  if (fx.favor) out.push({ t: fx.favor.kind === '人欠我们' ? '别人欠你人情' : '你欠人情', up: fx.favor.kind === '人欠我们' });
  if (fx.job) out.push({ t: '换行当' });
  if (fx.gift) out.push({ t: '家里多一口人' });
  if (w?.give) out.push({ t: '成了儿子的妻子' });
  if (fx.affair) out.push({ start: { t: '外头多一个家，年年花钱' }, end: { t: '外头的人断了往来' }, home: { t: '外头的人进门' }, leak: { t: '事情瞒不住', up: false } }[fx.affair]);
  if (fx.natural === 'take') out.push({ t: '家里添一位私生子女' });
  if (w?.tie) out.push({ t: w.tie === 'blood' ? '不能成亲，传开了名誉扫地' : w.tie === 'step' || w.tie === 'son' || w.tie === 'clan' || w.tie === 'aunt' || w.tie === 'nwife' || w.tie === 'inlaw' ? '不能成亲，传开了名声大跌' : '眼下不声张，传开了名声大跌' });
  if (w?.wed) out.push({ t: `${ta}成亲` });
  if (fx.adopt) out.push({ t: '会收养一个孩子' });
  if (fx.migrate) out.push({ t: '举家迁走' });
  if (fx.flee !== undefined) out.push({ t: '田宅铺子全丢' }, { t: '旧谱封存，另立一世' }, { t: `路上每人约${Math.max(1, Math.round(fx.flee * 10))}成会死`, });
  if (fx.toll) out.push({ t: fx.toll >= 0.15 ? '会死不少人' : '可能死人' });
  if (fx.lose) out.push({ t: `家财损失${Math.round(fx.lose * 10)}成` });
  if (fx.rob) out.push({ t: `被抢走现钱约${Math.round(fx.rob * 100)}%`, up: false });
  for (const id of STAFF_IDS) if (fx.staff?.[id]) out.push({ t: `${staffName(id, year)} ${fx.staff[id]! > 0 ? '+' : '−'}${Math.abs(fx.staff[id]!)}` });
  if (fx.moveAway) out.push({ t: '有人要外出' });
  if (fx.sell) out.push({ t: fx.sell === 'land' ? '卖地' : '当传家宝', up: undefined });
  if (fx.danger) out.push({ t: '有性命之险', up: false });
  if (fx.wish) out.push({ t: '多一桩心愿' });
  if (fx.incomePct) out.push({ t: '收入 ▲', up: true });
  return out;
}

const STAMP_OF = (c: Card): Stamp =>
  c.big || c.kind === 'epoch' ? '时代大事' : c.kind === 'echo' ? '回响' : c.kind === 'female' ? '女性' : c.kind === 'male' ? '男性' : c.kind === 'adopt' ? '领养' : c.whoId ? '家事' : c.kind === 'gen' ? '日常' : '年代';

const ECHO_WHAT: [string, string][] = [
  ['lent_', '借出过一笔钱'], ['hoard_', '囤过一批粮'], ['helped_refugee', '收留过逃难的外乡人'], ['yanghuo', '赊过洋货铺的货'],
  ['moved_', '丢下祖宅，逃到了这里'], ['an_scholar', '留一个赶考的书生吃过饭'], ['an_yizhuang', '给义庄出过一份粮'],
  ['migrated', '举家迁了出去'], ['house_kept', '没卖祖宅'], ['photo_family', '拍过一张全家福'], ['school_donate', '捐过学堂'],
  ['le_purse', '在街心等过失主'], ['le_bridge', '捐钱修过桥'], ['le_plague', '在时疫里施过药'], ['le_wall', '帮人砌过墙'], ['le_well', '打过一口井'],
  ['le_inlaw', '接济过亲家'], ['le_story', '给小辈讲过祖上的事'], ['le_medal', '救人得过一块匾'], ['le_tenant', '宽限过租客'], ['le_broker', '给人做过中人'], ['jar_kept', '把一罐钱藏回了墙里'],
  ['bought_rail', '买下一块地'], ['promise_', '许下一门亲事'], ['xiahai', '下海闯过一回'], ['gaokao', '把孩子送进了考场'],
];

/** 回响卡的来历：X 年前，谁做了什么。flag 里只存了年份，所以“谁”用当时的家姓和世代推出。 */
export function echoLine(s: GameState, card: Card): string | null {
  if (card.kind !== 'echo' || !card.callback) return null;
  const f = s.flags.find((x) => x.id.startsWith(card.callback!));
  if (!f) return null;
  const n = s.year - f.year;
  const what = ECHO_WHAT.find(([p]) => card.callback!.startsWith(p) || f.id.startsWith(p))?.[1] ?? '种下过一桩因';
  const gap = n >= 25 ? `，那是上一辈、上上辈的事了` : n >= 10 ? '，家里的老人还记得' : '';
  return `${n} 年前（${yearName(f.year)}），${s.familyName}家的当家人${what}${gap}。`;
}

const SCENE_KEYS: [RegExp, IllustKind][] = [
  [/^年节/, 'newyear'], [/的婚事/, 'wedding'], [/战|兵|炮|枪声|逃难|壮丁/, 'war'], [/荒|饥|粮|灾|饿/, 'famine'], [/高考|录取|考场/, 'gaokao'], [/学堂|学校|私塾|读书人|教书|家庭教师/, 'school'],
  [/电报/, 'telegraph'], [/火车|铁路|铁道/, 'railway'], [/照片|合影|相馆/, 'photo'], [/拆迁/, 'demolish'], [/下海|炒股|股票/, 'xiahai'],
  [/网店|淘宝|快递/, 'netshop'], [/直播|短视频/, 'livestream'], [/进城|南洋|迁|外出打工|闯关东/, 'migrate'], [/婚|亲事|媒|嫁|娶/, 'wedding'],
  [/葬|丧|时疫|大疫|去世/, 'funeral'], [/团圆|年夜|春节|过年/, 'newyear'], [/收养|抱养|孤儿|弃婴|托孤/, 'adopt'],
];
const sceneKind = (c: Card): IllustKind | null => {
  if (c.options.some((o) => o.fx.flee !== undefined || o.luck?.bad.fx.flee !== undefined)) return 'war';
  if (c.decade === '土匪') return 'war';
  const t = `${c.title}${c.text}`;
  return SCENE_KEYS.find(([re]) => re.test(t))?.[1] ?? null;
};

/** 事件卡的小插画：能对上主题就用现成插画，否则画当家人一家站在院里。 */
function CardScene({ s, card }: { s: GameState; card: Card }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const kind = sceneKind(card) ?? (card.kind === 'adopt' ? 'adopt' : null);
  const pal = paletteOf(s.year).c as Pal;
  const palKey = pal.join(',');
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    if (kind) {
      drawIllust(g, kind, { year: s.year, pal, frame: 0 });
      return;
    }
    rect(g, 0, 0, 480, 270, pal[3]);
    hills(g, 150, pal[2]);
    ground(g, pal, 200);
    const folks = home(s).slice().sort((a, b) => Number(b.id === s.headId) - Number(a.id === s.headId) || ageOf(s, b) - ageOf(s, a)).slice(0, 4);
    g.save();
    g.scale(4, 4);
    folks.forEach((m, i) => drawPerson(g, 48 - (folks.length - 1) * 13 + i * 26, 50 - 32 + 1, { sex: m.sex, age: ageOf(s, m), year: s.year, seed: seedOf(m.id), action: 'idle', frame: 0, pal }));
    g.restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id, s.year, palKey]);
  return <div className="m-scene"><canvas ref={ref} width={480} height={270} role="img" aria-label={`${yearName(s.year)}场景`} /></div>;
}

function OptionButton({ s, card, o, n, picked, locked, onPick }: { s: GameState; card: Card; o: Opt; n: number; picked: boolean; locked: boolean; onPick: () => void }): JSX.Element {
  const need = o.need ? o.need * factor(s) : 0;
  const lack = need > 0 && need > s.assets.cash;
  const ta = byId(s, card.whoId ?? null)?.name;
  const hints = hintsOf(o.fx, ta, s.year);
  const l = o.luck;
  const side = (word: string, fx: Fx): JSX.Element => <span>{word}：{hintsOf(fx, ta, s.year).map((h) => <b key={h.t}>{h.t} </b>)}{!hintsOf(fx, ta, s.year).length && <b>平安无事</b>}</span>;
  return (
    <button type="button" className={`m-opt ${picked ? 'pending' : ''}`} disabled={lack} aria-disabled={lack || locked} onClick={onPick}>
      <span className="m-opt-l"><kbd className="m-key" aria-hidden="true">{n}</kbd>{o.label}</span>
      {(hints.length > 0 || need > 0 || l) && (
        <span className="m-opt-h">
          {hints.map((h) => <span key={h.t}><b>{h.t}</b></span>)}
          {l && <span className="m-odds">{oddsWord(luckChance(s, card, l))}{l.key ? ` · 看${l.by === 'who' ? `${ta}的` : '你的'}${TALENT_NAME[l.key]}` : ' · 看运气'}{l.guard && s.year < 1950 ? `，${staffName('guard', s.year)} ${staffOf(s, 'guard')} 人` : ''}</span>}
          {l && side('成', l.good.fx)}
          {l && side('不成', l.bad.fx)}
          {need > 0 && !lack && <span>要备 {money0(need, s.year)}</span>}
          {lack && <span className="m-why">钱不够：要备 {money0(need, s.year)}，还差 {money0(need - s.assets.cash, s.year)}</span>}
        </span>
      )}
    </button>
  );
}

export function CardModal({ s, run }: { s: GameState; run: Run }): JSX.Element | null {
  const card = curCard(s);
  const key = card ? `${card.id}-${s.stats.cards}` : '';
  const lockUntil = useRef(0);
  const lastKey = useRef('');
  const [picked, setPicked] = useState(-1);
  // 新卡出现的头 300ms 不接受点击，免得上一张卡的连点落到这张上
  if (key !== lastKey.current) {
    lastKey.current = key;
    lockUntil.current = Date.now() + 300;
  }
  useEffect(() => { setPicked(-1); }, [key]);
  // 数字键 1–3 直接选；钱不够的选项按了不算
  const pickRef = useRef<(i: number) => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
      // 事件卡上面还叠着别的弹窗（如设置）时不响应
      if (document.querySelectorAll('.m-overlay').length !== 1) return;
      pickRef.current(Number(e.key) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!card) return null;
  const echo = echoLine(s, card);
  const last = s.picks?.at(-1);
  const who = byId(s, card.whoId ?? null);
  const pick = (i: number): void => {
    const now = Date.now();
    if (now < lockUntil.current) return;
    lockUntil.current = now + 300;
    setPicked(i);
    sfx('click', s.year);
    run((g) => { choose(g, i); });
  };
  pickRef.current = (i) => {
    const o = card.options[i];
    if (o && !(o.need && s.assets.cash < o.need * factor(s))) pick(i);
  };
  return (
    <Dialog key={key} label={card.title} title={card.title} year={s.year} stamp={STAMP_OF(card)} size="md" className={card.big ? 'm-big' : ''}
      footer={<div className="m-opts" role="group" aria-label="选项">{card.options.map((o, i) => <OptionButton key={i} n={i + 1} s={s} card={card} o={o} picked={picked === i} locked={picked >= 0} onPick={() => pick(i)} />)}</div>}>
      {last && <p className={`m-last ${last.ok === undefined ? '' : last.ok ? 'ok' : 'no'}`} role="status"><b>刚才{last.ok === undefined ? '' : last.ok ? ' · 成了' : ' · 没成'}</b>{last.text}</p>}
      {echo && <p className="m-echo">{echo}</p>}
      <div className="m-event">
        <CardScene s={s} card={card} />
        <div>
          <p className="m-text">{card.text}</p>
          {who && <p className="m-muted m-cast">{who.name}：{kinTitle(s, who)}，{ageOf(s, who)} 岁{who.job ? `，${jobById(who.job)?.name}` : ''}{who.ill ? `，正病着（${who.ill.name}）` : ''}</p>}
        </div>
      </div>
    </Dialog>
  );
}

/* ————————————————— 相亲 ————————————————— */

const MARRY_NOTE: Record<string, string> = {
  招婿: '对方入赘，住进本家，孩子随母姓，家业仍在你手里。',
  两头婚: '两家都认这门亲。孩子有的随父姓、有的随母姓，各家说好，谁也不吃亏。',
};

export function Match({ s, run, close }: { s: GameState; run: Run; close: () => void }): JSX.Element {
  const a = actor(s);
  const [type, setType] = useState<GameState['marriage']>(a.sex === 'f' ? '招婿' : '娶妻');
  const y = s.year;
  const askWhy = canAct(s, 'ask');
  const side = s.suitorsFor === 'concubine';
  const note = type === '娶妻' ? `对方嫁进本家，孩子随你姓（${s.familyName}），家谱里添一位儿媳。` : MARRY_NOTE[type] ?? '';
  return (
    <Dialog label={side ? '纳妾' : '相亲'} year={y} stamp="相亲" onClose={close} size="lg" title={side ? '媒人带来了三位愿意做妾的' : '媒人带来了三位对象'}
      footer={<div className="m-row">
        <span className="m-muted">{askWhy ?? '点对象卡片上的“打听”，花 1 点行动揭开一位的底细。'}</span>
        <span className="m-head-fill" />
        <button type="button" className="m-btn text" onClick={close}>再等等</button>
      </div>}>
      <p className="m-muted">{y} 年的婚俗：{marriageStyle(s)}。{a.name}今年 {ageOf(s, a)} 岁，{side ? `妻子${spouseOf(s, a)?.name ?? ''}在堂。` : a.sex === 'm' ? '男当家，按老规矩是娶妻。' : '女当家，可以招婿，也可以两头婚。'}</p>
      {a.sex === 'f' && (
        <div className="m-field"><span className="m-lab">婚姻的形式</span>
          <div className="m-seg" role="group" aria-label="婚姻形式">
            <button type="button" aria-pressed={type === '招婿'} onClick={() => setType('招婿')}>招婿入赘</button>
            <button type="button" aria-pressed={type === '两头婚'} onClick={() => setType('两头婚')}>两头婚</button>
          </div>
        </div>
      )}
      <div className="m-note"><b>{side ? '纳妾' : type}</b>　{side ? '聘金要现付。进门后一同过日子，生的孩子算庶出，一样随你姓、上家谱、能接班。已有儿子还纳妾，名声会掉一些，民国以后掉得更多。' : note}</div>
      <SuitHelp />
      <div className="m-cards">
        {s.suitors.map((x) => {
          const brings = x.dowry >= 0;
          const short = brings ? 0 : Math.max(0, -x.dowry * factor(s) - s.assets.cash);
          const word = side ? '聘金' : a.sex === 'm' ? (brings ? '嫁妆' : '聘礼') : brings ? '带来家当' : '需备聘礼';
          return (
            <div key={x.id} className="m-person pick">
              <div className="m-p-top">
                <PortraitFrame sex={x.sex} age={x.age} year={y} name={x.name} size="sm" usePortrait={false} seed={x.id} />
                <div>
                  <div className="m-p-name">{x.name}</div>
                  <div className="m-muted">{x.age} 岁 · {x.sex === 'm' ? '男' : '女'}{Math.abs(ageOf(s, a) - x.age) >= 10 ? ` · 比你${x.age < ageOf(s, a) ? '小' : '大'} ${Math.abs(ageOf(s, a) - x.age)} 岁` : ''}{x.widowed ? ' · 丧偶' : ''}{x.hasKid ? ' · 带着孩子' : ''}{x.nb ? ' · 街坊家的，知根知底' : ''}</div>
                </div>
              </div>
              <div className="m-muted m-small">家境 {x.family}　品性 {x.virtue}　才干 {x.skill}　相貌 {x.looks}</div>
              {TK.map((k) => <Meter key={k} label={TALENT_NAME[k]} v={x.talents[k]} />)}
              <div>{word}：<b>{money0(x.dowry * factor(s), y)}</b></div>
              <div className={`m-flaw ${x.revealed ? '' : 'hide'}`}>{x.revealed ? (x.flaw ? `打听到：${x.flaw}。${FLAW_NOTE[x.flaw] ?? ''}` : '打听过：没听到什么毛病') : '还没打听，不知道有没有毛病'}</div>
              {short > 0 && <div className="m-note">现钱不够：要备 {money0(-x.dowry * factor(s), y)}，还差 {money0(short, y)}。</div>}
              <div className="m-row">
                <button type="button" className="m-btn" disabled={x.revealed || !!askWhy} title={x.revealed ? '已经打听过了' : askWhy ?? '花 1 点行动'} onClick={() => run((g) => askSuitor(g, x.id))}>{x.revealed ? '已打听' : '打听 · 1点'}</button>
                <button type="button" className="m-btn primary" disabled={side && short > 0} onClick={() => { if (side) { run((g) => takeConcubine(g, x.id)); close(); return; } run((g) => { const t = g.suitors.find((z) => z.id === x.id); if (t) return marry(g, t, type); }); sfx('wedding', y); close(); }}>就是这位</button>
              </div>
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}

/* ————————————————— 领养 ————————————————— */

export function Adopt({ s, run, close }: { s: GameState; run: Run; close: () => void }): JSX.Element {
  const kind = s.year >= 1992 ? '领养' : s.year >= 1900 ? '抱养' : '过继';
  const y = s.year;
  const a = actor(s);
  const minors = home(s).filter((m) => ageOf(s, m) < 18).length;
  const kindWord = (k: string): string => (k === 'kin' ? '本家族里的孩子，过继' : k === 'foster' ? '外头的孩子，抱来养' : '办了手续的领养');
  return (
    <Dialog label="领养" year={y} stamp="领养" onClose={close} size="lg" title={`${kind}一个孩子`}
      footer={<div className="m-row end"><button type="button" className="m-btn text" onClick={close}>先不了</button></div>}>
      <p>孩子要由{a.name}亲口应下，进门后写进家谱，叫你一声“{a.sex === 'm' ? '爹' : '娘'}”，与亲生同权，也能接班。家里现在有 {minors} 个未成年的孩子，每多一张嘴，开销年年都在。</p>
      <div className="m-cards">
        {s.orphans.map((o) => (
          <div key={o.id} className="m-person pick">
            <div className="m-p-top">
              <PortraitFrame sex={o.sex} age={o.age} year={y} name={o.name} size="sm" usePortrait={false} seed={o.id} />
              <div>
                <div className="m-p-name">{o.name}</div>
                <div className="m-muted">{o.age} 岁 · {o.sex === 'm' ? '男孩' : '女孩'}</div>
              </div>
            </div>
            <div className="m-note">{o.note}。{kindWord(o.kind)}。</div>
            {TK.map((k) => <Meter key={k} label={TALENT_NAME[k]} v={o.talents[k]} />)}
            <button type="button" className="m-btn primary" onClick={() => { run((g) => { const t = g.orphans.find((z) => z.id === o.id); if (t) { takeOrphan(g, t); g.orphans = []; return `${t.name}成了家里人。`; } }); close(); }}>{kind}{o.name}</button>
          </div>
        ))}
      </div>
    </Dialog>
  );
}

/* ————————————————— 立业 ————————————————— */

export function Career({ s, run, close }: { s: GameState; run: Run; close: () => void }): JSX.Element {
  const co = careerOptions(s);
  const inh = jobById(co.inherit);
  const a = actor(s);
  const cur = jobById(a.job);
  const old = s.year < 1912;
  return (
    <Dialog label="立业" year={s.year} stamp="立业" onClose={close} size="md" title="立业：承家业，还是闯新行？"
      footer={<div className="m-row end"><button type="button" className="m-btn text" onClick={close}>再想想</button></div>}>
      <p>{a.name}眼下{cur ? `做着${cur.name}` : '没有固定营生'}。这一代只能立一次业，选了就不能反悔。</p>
      <div className="m-note"><b>承家业</b>　带着“祖传手艺”，起步高，手头还能多得一点现钱；可是行业会被时代淘汰。</div>
      <div className="m-opts">
        {inh ? <button type="button" className="m-opt" data-autofocus onClick={() => { run((g) => doCareer(g, 'inherit')); close(); }}><span className="m-opt-l">承家业：{inh.name}</span><span className="m-opt-h"><span>起步高</span><span>钱 △</span></span></button>
          : <button type="button" className="m-opt" disabled><span className="m-opt-l">承家业</span><span className="m-opt-h"><span className="m-why">祖业已经不在了</span></span></button>}
      </div>
      <div className="m-note"><b>闯新行</b>　从学徒做起，名声先掉一点，家里也可能反对；成了，能给整个家转一次型。</div>
      {CLASS_LIST.map((cls) => {
        const list = co.fresh.filter((j) => j.cls === cls).sort((p, q) => Number(!!p.need) - Number(!!q.need));
        return list.length > 0 && (
          <section key={cls} className="m-class" aria-label={`${cls}类行当`}>
            <h4><b>{cls}</b>{old && <span>{CLASS_NOTE[cls]}</span>}</h4>
            <div className="m-opts two">
              {list.map((j) => <button type="button" key={j.id} className="m-opt" disabled={!!j.need} onClick={() => { run((g) => doCareer(g, j.id)); close(); }}><span className="m-opt-l">{j.name}</span><span className="m-opt-h">{j.need ? <span className="m-why">学问要到 {j.need}，现在 {a.edu}</span> : <><span>名声 ▽</span><span>从头学起</span></>}</span></button>)}
            </div>
          </section>
        );
      })}
    </Dialog>
  );
}

/* ————————————————— 交班 ————————————————— */

const SHARE_TEXT = (x: number): string => (x === 0 ? '不分，家产都留在家里' : `分出 ${x * 100}% 现钱，成年兄弟姐妹各自出去立门户`);

export function Succession({ s, share, setShare, run }: { s: GameState; share: number; setShare: (n: number) => void; run: Run }): JSX.Element {
  const old = head(s);
  // ≤5 岁的婴幼儿不列入候选（除非只剩他们）；年长的排前面，配偶不再占头位
  const all = candidates(s);
  const older = all.filter((m) => ageOf(s, m) > 5);
  const c = heirOrder(s, older.length ? older : all);
  const y = s.year;
  const regentFor = (m: Member): Member | undefined => (ageOf(s, m) >= 18 ? undefined : spouseOf(s, old) ?? (old.alive ? old : undefined) ?? home(s).filter((x) => x.id !== m.id && ageOf(s, x) >= 18).sort((p, q) => ageOf(s, q) - ageOf(s, p))[0]);
  const sibs = home(s).filter((m) => m.id !== old.id && ageOf(s, m) >= 18 && !m.inLaw && m.parents.some((p) => old.parents.includes(p) || p === old.id)).length;
  const pay = Math.round(s.assets.cash * SHARES[share]);
  return (
    <Dialog label="交班" year={y} stamp="交班" size="lg" title={old.alive ? `${old.name}决定交班，谁来当家？` : `${old.name}走了，谁来当家？`}>
      <p className="m-muted">候选不分男女，亲生、过继、抱养、领养都算。未成年的由长辈代管，代管人说了算，直到孩子满十八岁。</p>
      {s.assets.cash > 0 && sibs > 0 && <div className="m-field"><span className="m-lab">遗嘱：分给其他成年子女的现钱</span>
        <div className="m-seg" role="group" aria-label="遗嘱分家">
          {SHARES.map((x, i) => <button type="button" key={x} aria-pressed={share === i} onClick={() => setShare(i)}>{x === 0 ? '不分' : `分 ${x * 100}%`}</button>)}
        </div>
        <div className="m-note">{SHARE_TEXT(SHARES[share])}。{SHARES[share] > 0 ? (sibs > 0 ? `现在有 ${sibs} 位成年的兄弟姐妹，约共分走 ${money0(pay, y)}，换一点名声。` : '家里没有成年的兄弟姐妹，这笔钱不会分出去。') : sibs > 1 ? '兄弟姐妹多，一个都不分，名声会受点损。' : ''}</div>
      </div>}
      <div className="m-cards">
        {c.map((m) => {
          const reg = regentFor(m);
          const rel = kinTitle(s, m);
          const age = ageOf(s, m);
          return (
            <div key={m.id} className="m-person pick">
              <div className="m-p-top">
                <PortraitFrame sex={m.sex} age={age} year={y} name={m.name} size="sm" showBadge usePortrait={m.id === s.headId} seed={m.id} />
                <div>
                  <div className="m-p-name">{m.name}{originBadge(s, m) && <span className="m-tag">{originBadge(s, m)}</span>}</div>
                  <div className="m-muted">{[rel, birthRank(s, m), `${age} 岁`, m.sex === 'm' ? '男' : '女', bereft(s, m), lateText(s, m), m.away ? '在外地' : ''].filter(Boolean).join(' · ')}</div>
                </div>
              </div>
              {TK.map((k) => <Meter key={k} label={TALENT_NAME[k]} v={m.talents[k]} />)}
              <Meter label="健康" v={m.health} max={100} />
              <div className="m-muted m-small">{eduName(m)}{m.job ? ` · ${jobTitle(m) ?? ''}` : ''}{m.flaw ? ` · ${m.flaw}` : ''}</div>
              {age < 18 && <div className="m-note">年纪尚幼{reg ? `，由${reg.name}代管到十八岁` : '，眼下没有合适的代管人'}。</div>}
              {m.away && <div className="m-note">在外地，请回来要走一趟。</div>}
              <button type="button" className="m-btn primary" onClick={() => { sfx('handover', y); run((g) => succeed(g, m.id, SHARES[share])); }}>请{m.name}当家</button>
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}

/* ————————————————— 结局 ————————————————— */

/** 当家人名单：开局那位 + 传家簿里每一次“把家交给”。 */
export function headNames(s: GameState): string[] {
  const out: string[] = [];
  for (const e of s.ledger) {
    const first = /^(.+?)十八岁，当家了/.exec(e.text);
    const next = /把家交给了(.+?)。/.exec(e.text);
    if (first && !out.length) out.push(first[1]);
    if (next) out.push(next[1]);
  }
  if (!out.length) out.push(head(s)?.name ?? '');
  return out.filter(Boolean);
}

export function Ending({ s, onRestart }: { s: GameState; onRestart: () => void }): JSX.Element {
  const e = s.ending!;
  const endY = Math.min(s.year, END_YEAR);
  const heads = headNames(s);
  const got = new Set([...readEndings(), e.id]);
  const tally = new Map<string, number>();
  for (const r of s.reigns ?? []) if (r.word) tally.set(r.word, (tally.get(r.word) ?? 0) + 1);
  const words = [...tally].sort((a, b) => b[1] - a[1]);
  return (
    <Dialog label="结局" year={endY} stamp="尾声" size="lg" title={e.title} className="m-illust"
      footer={<div className="m-row end"><button type="button" className="m-btn primary" data-autofocus onClick={onRestart}>再开一局，换一种活法</button></div>}>
      <Illustration kind={e.id === 'duandai' ? 'funeral' : 'ending'} year={endY} pal={paletteOf(endY).c} />
      <p>{e.text}</p>
      <div className="m-sum">
        <div><b>{startOf(s)}–{endY}</b><span>走过的年份</span></div>
        <div><b>{totalGen(s)}</b><span>代当家人</span></div>
        <div><b>{depthOf(s)}</b><span>代家谱</span></div>
        <div><b>{alive(s).length}</b><span>家里还有几口人</span></div>
        <div><b>{s.ledger.length}</b><span>传家簿条目</span></div>
      </div>
      <h3>历代当家人</h3>
      <ol className="m-heads">{heads.map((n, i) => <li key={i}>{n}</li>)}</ol>
      {words.length > 0 && <><h3>后人的评语</h3><ul className="m-chips">{words.map(([w, n]) => <li key={w}>{w} {n} 位</li>)}</ul></>}
      {!!s.oldBooks?.length && <><h3>走过的地方</h3><ol className="m-heads">{[...s.oldBooks.map((b) => b.place), placeOf(s)].map((n, i) => <li key={i}>{n}</li>)}</ol></>}
      <h3>传家宝</h3>
      {s.heirlooms.length ? <ul className="m-chips">{s.heirlooms.map((h) => <li key={h.id} title={h.desc}>{h.name}</li>)}</ul> : <p className="m-muted">没有留下什么。</p>}
      <h3>家风</h3>
      {s.houseStyles.length ? <ul className="m-chips">{s.houseStyles.map((h) => <li key={h}>{h}</li>)}</ul> : <p className="m-muted">还没有立下什么家风。</p>}
      <h3>结局图鉴（见过 {got.size}/{ENDING_DEFS.length}）</h3>
      <ul className="m-chips">{ENDING_DEFS.map((d) => <li key={d.id} className={d.id === e.id ? 'on' : got.has(d.id) ? '' : 'locked'}>{got.has(d.id) ? d.title : `？${d.title}`}</li>)}</ul>
    </Dialog>
  );
}

/* ————————————————— 插画页、交班页 ————————————————— */

export function PicModal({ s, run }: { s: GameState; run: Run }): JSX.Element | null {
  if (s.phase === 'cards' || s.phase === 'over' || !(s.pics?.length)) return null;
  const p = s.pics[0];
  return (
    <Dialog key={`${p.kind}-${p.year}-${s.pics.length}`} label="插画" year={p.year} stamp="插画" size="lg" className="m-illust"
      footer={<div className="m-row end"><button type="button" className="m-btn primary" data-autofocus onClick={() => run((g) => { g.pics?.shift(); })}>继续{s.pics.length > 1 ? `（还有 ${s.pics.length - 1} 张）` : ''}</button></div>}>
      <Illustration kind={p.kind as IllustKind} year={p.year} pal={paletteOf(p.year).c} caption={p.caption} />
    </Dialog>
  );
}

export function HandoverModal({ s, run }: { s: GameState; run: Run }): JSX.Element | null {
  if (s.pics?.length || !s.handover || s.phase !== 'plan' || s.handover.year !== s.year) return null;
  const h = s.handover;
  return (
    <Dialog label="传家簿一页" year={h.year} stamp="传家簿" size="md" className="m-page" title="传家簿 · 交班"
      footer={<div className="m-row end"><button type="button" className="m-btn primary" data-autofocus onClick={() => run((g) => { g.handover = null; })}>翻过这一页</button></div>}>
      <div className="m-flow"><span>{h.from}</span><span className="arrow" aria-label="交给">→</span><span>{h.to}</span></div>
      <ul>{h.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
    </Dialog>
  );
}

/* ————————————————— 重开确认 ————————————————— */

export function ConfirmRestart({ close, ok }: { close: () => void; ok: () => void }): JSX.Element {
  return (
    <Dialog label="重开" stamp="设置" onClose={close} size="sm" title="放弃这一局？"
      footer={<div className="m-row end"><button type="button" className="m-btn text" data-autofocus onClick={close}>再想想</button><button type="button" className="m-btn primary" onClick={ok}>放弃，回到开始</button></div>}>
      <p>这一局的存档会被清掉，回到开始页。设置里的自动存档还在。</p>
    </Dialog>
  );
}
