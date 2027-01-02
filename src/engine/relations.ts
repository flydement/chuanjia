import type { GameState, Member } from './types';

/**
 * 成员相对当家人的称谓，例如「儿子」「嗣子」「儿媳」「侄女」「弟媳」「孙子」「外孙女」「叔叔」。
 * 男女当家都适用；认不出的远亲返回「族亲」。
 */
export function relationLabel(s: GameState, m: Member): string {
  const H = s.members.find((x) => x.id === s.headId);
  if (!H) return '';
  if (m.id === H.id) return '当家';
  const by = (id: string | null | undefined): Member | undefined => (id ? s.members.find((x) => x.id === id) : undefined);
  const par = (x: Member): Member[] => x.parents.map(by).filter(Boolean) as Member[];
  const kids = (x: Member): Member[] => s.members.filter((k) => k.parents.includes(x.id));
  const spouseOf = (x: Member): Member | undefined => by(x.spouseId) ?? s.members.find((y) => y.spouseId === x.id);
  const male = (x: Member): boolean => x.sex === 'm';
  const adoptive = (x: Member): boolean => x.origin !== 'birth';
  const sibs = (x: Member): Member[] => {
    const ps = x.parents;
    return s.members.filter((y) => y.id !== x.id && y.parents.some((p) => ps.includes(p)));
  };
  const older = (a: Member, b: Member): boolean => a.birth < b.birth;
  const dead = (x: Member): boolean => !x.alive;

  // 妾
  if (m.concubine && m.spouseId === H.id) return dead(m) ? '亡妾' : m.rewed ? '前妾' : '妾';
  // 配偶
  const sp = spouseOf(H);
  if (sp && sp.id === m.id) return dead(m) ? (male(m) ? '亡夫' : '亡妻') : male(m) ? '丈夫' : '妻子';
  if (m.spouseId === H.id || H.spouseId === m.id) return dead(m) ? (male(m) ? '亡夫' : '亡妻') : male(m) ? '前夫' : '前妻';

  // 父母、继父母
  if (H.parents.includes(m.id)) return adoptive(H) ? (male(m) ? '养父' : '养母') : male(m) ? '父亲' : '母亲';
  const parents = par(H);
  if (m.concubine && parents.some((p) => p.id === m.spouseId)) return '庶母';
  if (m.concubine && parents.some((p) => p.parents.includes(m.spouseId ?? '') && !p.parents.includes(m.id))) return '庶祖母';
  if (parents.some((p) => spouseOf(p)?.id === m.id)) return male(m) ? '继父' : '继母';

  // 子女、继子女
  if (m.parents.includes(H.id)) {
    if (m.origin === 'adopt_kin') return male(m) ? '嗣子' : '嗣女';
    if (adoptive(m)) return male(m) ? '养子' : '养女';
    return male(m) ? '儿子' : '女儿';
  }
  if (sp && m.parents.includes(sp.id) && !m.parents.includes(H.id)) return male(m) ? '继子' : '继女';
  const children = kids(H);
  // 儿媳、女婿
  for (const c of children) {
    const cs = spouseOf(c);
    if (cs && cs.id === m.id) return male(c) ? '儿媳' : '女婿';
  }
  // 孙辈、曾孙
  for (const c of children) {
    if (m.parents.includes(c.id)) return male(c) ? (male(m) ? '孙子' : '孙女') : male(m) ? '外孙' : '外孙女';
  }
  for (const c of children) for (const g of kids(c)) if (m.parents.includes(g.id)) return male(m) ? '曾孙' : '曾孙女';
  for (const c of children) for (const g of kids(c)) {
    const gs = spouseOf(g);
    if (gs && gs.id === m.id) return male(g) ? '孙媳' : '孙女婿';
  }

  // 兄弟姐妹、嫂弟媳姐夫妹夫
  const sib = sibs(H);
  if (sib.some((x) => x.id === m.id)) {
    const o = older(m, H);
    return male(m) ? (o ? '哥哥' : '弟弟') : o ? '姐姐' : '妹妹';
  }
  for (const b of sib) {
    const bs = spouseOf(b);
    if (bs && bs.id === m.id) {
      const o = older(b, H);
      return male(b) ? (o ? '嫂子' : '弟媳') : o ? '姐夫' : '妹夫';
    }
  }
  // 侄、甥及其配偶
  for (const b of sib) {
    if (m.parents.includes(b.id)) return male(b) ? (male(m) ? '侄子' : '侄女') : male(m) ? '外甥' : '外甥女';
  }

  // 祖辈、叔伯姑舅姨
  for (const p of parents) {
    for (const g of par(p)) {
      if (g.id === m.id) return male(p) ? (male(g) ? '祖父' : '祖母') : male(g) ? '外祖父' : '外祖母';
    }
    for (const g of par(p)) {
      const gs = spouseOf(g);
      if (gs && gs.id === m.id) return male(p) ? (male(gs) ? '祖父' : '祖母') : male(gs) ? '外祖父' : '外祖母';
    }
    for (const u of sibs(p)) {
      if (u.id === m.id) {
        if (male(p)) return male(u) ? (older(u, p) ? '伯父' : '叔叔') : '姑姑';
        return male(u) ? '舅舅' : '姨妈';
      }
      const us = spouseOf(u);
      if (us && us.id === m.id) {
        if (male(p)) return male(u) ? (older(u, p) ? '伯母' : '婶婶') : '姑父';
        return male(u) ? '舅妈' : '姨父';
      }
      if (m.parents.includes(u.id)) {
        const kind = male(p) && male(u) ? '堂' : '表';
        const o = older(m, H);
        return kind + (male(m) ? (o ? '哥' : '弟') : o ? '姐' : '妹');
      }
    }
  }

  // 曾祖以上的直系：顺着父母往上找
  let row = parents.map((p) => ({ m: p, out: !male(p) }));
  const seen = new Set(row.map((x) => x.m.id));
  for (let up = 2; row.length; up++) {
    row = row.flatMap((x) => par(x.m).map((g) => ({ m: g, out: x.out }))).filter((x) => !seen.has(x.m.id) && !!seen.add(x.m.id));
    const hit = up >= 3 ? row.find((x) => x.m.id === m.id) : undefined;
    if (hit) return up > 4 ? (male(m) ? '先祖' : '先祖母') : `${hit.out ? '外' : ''}${up === 3 ? '曾' : '高'}${male(m) ? '祖父' : '祖母'}`;
  }

  // 配偶的父母、岳家公婆
  if (sp) {
    for (const g of par(sp)) {
      if (g.id === m.id) return male(H) ? (male(g) ? '岳父' : '岳母') : male(g) ? '公公' : '婆婆';
    }
  }
  return '族亲';
}

/** 已故的丈夫或妻子；另娶另嫁了的不算，配偶还在的也不算 */
export function lateMate(s: GameState, m: Member): Member | undefined {
  const sp = m.spouseId ? s.members.find((x) => x.id === m.spouseId) : undefined;
  return m.alive && sp && !sp.alive && !parted(s, m) ? sp : undefined;
}
/** 配偶不在了的标记：1950 年以前女子写“寡居”，其余写“丧偶” */
/** 夫妻都在世时就分开了的（对方后来过世也算），返回从前的丈夫或妻子 */
export const parted = (s: GameState, m: Member): Member | undefined =>
  (m.alive && m.inLaw && m.rewed ? s.members.find((x) => x.id === m.spouseId && (x.alive || (x.death ?? 0) > m.rewed!)) : undefined);
export const bereft = (s: GameState, m: Member): string => (parted(s, m) ? (m.concubine ? '已离家' : m.rewed! < 1950 ? '已和离' : '已离婚') : !lateMate(s, m) ? '' : m.rewed ? (m.sex === 'f' ? '已改嫁' : '已另娶') : m.sex === 'f' && s.year < 1950 ? '寡居' : '丧偶');
/** “亡夫周钧”“亡妻张荷” */
export const lateText = (s: GameState, m: Member): string => {
  const d = lateMate(s, m);
  return d ? `亡${d.sex === 'm' ? '夫' : '妻'}${d.name}` : '';
};
/**
 * 界面上写的称谓。嫂子、儿媳、婶婶这些照旧；叫不出称谓的入门人，随配偶来称：
 * 配偶在世写“表哥的妻子”，丈夫过世写“表哥遗孀”。
 */
export function kinTitle(s: GameState, m: Member): string {
  const ex = parted(s, m);
  if (ex) return `${ex.id === s.headId ? '' : `${ex.name}的`}前${m.concubine ? '妾' : m.sex === 'f' ? '妻' : '夫'}`;
  const r = relationLabel(s, m);
  if (r !== '族亲' || !m.inLaw) return r;
  const sp = s.members.find((x) => x.id === m.spouseId);
  if (!sp) return r;
  const by = relationLabel(s, sp);
  if (m.alive && !sp.alive && m.sex === 'f') return `${by}遗孀`;
  return by === '族亲' ? r : `${by}的${m.sex === 'f' ? '妻子' : '丈夫'}`;
}

const isShu = (s: GameState, m: Member): boolean => m.origin === 'birth' && (!!m.shu || m.parents.some((p) => s.members.find((x) => x.id === p)?.concubine));
/**
 * 嫡出、庶出。妾生的是庶出；同一个父亲名下有庶出的，妻生的才标嫡出，没有妾的人家不标。
 * 过继、领养的另有“嗣”“养”，不论嫡庶；1950 年以后不再分。
 */
export function birthRank(s: GameState, m: Member): '' | '嫡出' | '庶出' {
  if (s.year >= 1950 || m.origin !== 'birth' || m.inLaw || m.natural) return '';
  if (isShu(s, m)) return '庶出';
  const dad = m.parents.find((p) => s.members.find((x) => x.id === p)?.sex === 'm');
  return dad && s.members.some((x) => x.id !== m.id && x.parents.includes(dad) && isShu(s, x)) ? '嫡出' : '';
}
/** 交班时的先后：民国以前先嫡后庶，同为嫡庶再论长幼 */
export function heirOrder(s: GameState, list: Member[]): Member[] {
  const di = new Set(list.filter((m) => birthRank(s, m) === '嫡出').flatMap((m) => m.parents));
  const after = (m: Member): number => (s.year < 1912 && birthRank(s, m) === '庶出' && m.parents.some((p) => di.has(p)) ? 1 : 0);
  return [...list].sort((p, q) => after(p) - after(q) || p.birth - q.birth);
}
