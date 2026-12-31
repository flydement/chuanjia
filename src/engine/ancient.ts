import type { Fx, TalentKey } from './types';

/** 1840 年以前的世道：一朝一段，字段与 world.ts 的 ERAS 相同 */
export const ANCIENT_ERAS: [number, string, number, string, string, string, string, string, string, string, string, number][] = [
  [1, '西汉末年', 100, '父母之命，媒妁之言', '豪强占田，流民渐多', '粟价', '陶灯', '乡学', '市上有人说起长安的新政', '想借几斗粟度春荒', '粟米饭', 1.15],
  [25, '东汉', 100, '纳采、问名，六礼俱全', '天下重归太平，田里有了耕牛', '粟价', '陶灶', '乡学', '市上来了西域的胡商', '想借耕牛钱', '麦饭', 1],
  [184, '汉末·三国', 135, '乱世里草草成礼', '各路兵马来来去去，村落空了一半', '粟价', '陶罐', '私学', '有人结寨自保', '断了粮，来借粟米', '野菜羹', 1.35],
  [280, '两晋', 115, '看门第，讲阀阅', '士族占山占水，寒门难出头', '绢价', '青瓷灯', '私学', '北边的流民过了江', '想借几匹绢完税', '稻米饭', 1.2],
  [420, '南北朝', 118, '门当户对', '江山几番易主，寺塔越修越高', '绢价', '青瓷碗', '私学', '街口新修了一座佛寺', '想借钱还寺里的债', '麦饼', 1.2],
  [581, '隋', 104, '父母之命，媒妁之言', '南北一统，征夫往河工上去', '米价', '白瓷碗', '州学', '运河通了，南货北来', '家里的男丁征去修河，借点口粮', '蒸饼', 1.1],
  [618, '大唐·盛世', 92, '媒人说合，下聘亲迎', '年成好，路上行人不必带粮', '米价', '铜镜', '州学', '市上添了胡饼铺和胡琴', '想凑盘缠去长安应举', '胡饼', 0.95],
  [755, '中晚唐·藩镇', 125, '乱里从简', '藩镇各占一方，税一年重过一年', '盐价', '陶灯', '私学', '街上有人卖雕版的历书', '交不起两税，来借钱', '粟米粥', 1.2],
  [907, '五代十国', 135, '一切从简', '换了一朝又一朝，旗号都认不全', '米价', '陶罐', '私学', '有人从南边逃来避乱', '断了口粮，来借米', '杂粮粥', 1.3],
  [960, '北宋', 100, '榜下捉婿，厚嫁成风', '夜市开到三更，车马不断', '茶价', '瓷盏', '书院', '瓦舍里说书的一坐满堂', '想盘个小铺，缺本钱', '炊饼', 0.98],
  [1127, '南宋', 112, '厚嫁成风', '北人南来，田价房价都涨了', '米价', '青瓷盏', '书院', '海船运来了香料', '一家人刚逃到这里，来借米', '稻米饭', 1.1],
  [1276, '元', 112, '聘财按户等定', '驿站通到天边，户口分了几等', '盐价', '青花碗', '社学', '棉花种到了本县，有人教弹花织布', '匠役太重，来借钱雇人', '面条', 1.15],
  [1368, '明初', 96, '里长作证，媒人说合', '重新丈田造册，移民垦荒', '米价', '棉布', '社学', '里甲编好了，家家有了户帖', '想借种子开荒', '米饭', 1],
  [1465, '明中叶', 98, '看门第，也看家底', '市镇兴旺，银子用得越来越多', '丝价', '青花碗', '社学', '街上开了书坊，卖起了小说', '想添一张织机，缺本钱', '糕饼', 1],
  [1620, '明末', 130, '早早嫁娶，怕乱世', '加派一道接一道，北边连年大旱', '米价', '油灯', '私塾', '街上来了操外乡口音的流民', '交不起辽饷，来借银子', '番薯粥', 1.4],
  [1644, '清初', 110, '父母之命，媒妁之言', '剃了发，换了衣冠，荒田等人来种', '米价', '油灯', '私塾', '官府招人垦荒，给牛给种', '想借牛开荒', '杂粮饭', 1.15],
  [1700, '康乾年间', 96, '父母之命，媒妁之言', '人丁越来越多，山上也种了玉米', '米价', '油灯', '私塾', '会馆里请来了外省的戏班', '人多地少，想借钱佃几亩田', '白米饭', 0.95],
  [1796, '嘉道年间', 102, '父母之命，媒妁之言', '银子一年比一年贵，日子紧了', '银价', '油灯', '私塾', '街上开了一家票号', '地租涨了，来借钱', '糙米饭', 1.05],
];

export const ANCIENT_NEWS: Record<number, string> = {
  2: '大旱又遇飞蝗', 9: '王莽改国号为新', 105: '蔡伦改进造纸', 220: '魏代汉', 280: '三国归晋', 383: '淝水大战', 589: '南北一统', 607: '开进士科',
  618: '唐朝立国', 713: '开元元年', 907: '唐亡', 960: '宋朝立国', 1024: '官府印行交子', 1127: '宋室南渡', 1279: '宋亡', 1368: '明朝立国',
  1405: '郑和下西洋', 1593: '番薯传入福建', 1644: '清军入关', 1712: '滋生人丁永不加赋', 1823: '票号兴起',
};

/** [id, 行当, 起, 止, 收谁, 底薪, 本事] */
export const ANCIENT_JOBS: [string, string, number, number, 'all' | 'f' | number, number, TalentKey][] = [
  ['guan', '县丞', 1, 1911, 1912, 22, 'read'],
  ['muyou', '幕友', 1400, 1911, 1912, 15, 'read'],
  ['nongfu', '佃农', 1, 1949, 'all', 6, 'body'],
  ['zigeng', '自耕农', 1, 1949, 'all', 8, 'body'],
  ['cannong', '蚕农', 1, 1949, 'all', 8, 'craft'],
  ['yuhu', '渔户', 1, 1949, 'all', 7, 'body'],
  ['liehu', '猎户', 1, 1911, 1912, 8, 'body'],
  ['nongmin', '农民', 1950, 2026, 'all', 8, 'body'],
  ['zhongliang', '种粮大户', 1995, 2026, 'all', 18, 'calc'],
  ['zhifu', '织妇', 1, 1911, 'f', 7, 'craft'],
  ['shijiang', '石匠', 1, 1949, 1950, 9, 'craft'],
  ['niangjiu', '酿酒师傅', 1, 1949, 1900, 10, 'craft'],
  ['yinjiang', '银匠', 618, 1949, 1900, 12, 'craft'],
  ['liangshang', '粮商', 1, 1949, 1912, 15, 'calc'],
  ['yanshang', '盐商', 960, 1911, 1912, 20, 'calc'],
  ['yaren', '牙人', 618, 1911, 1912, 12, 'social'],
  ['yaoshang', '药材商', 618, 1949, 1912, 15, 'calc'],
  ['shuzu', '戍卒', 1, 1911, 1912, 9, 'body'],
  ['lingren', '伶人', 713, 1949, 'all', 9, 'social'],
  ['tiejiang', '铁匠', 1, 1949, 1900, 9, 'craft'],
  ['mujiang', '木匠', 1, 1949, 1900, 9, 'craft'],
  ['yaogong', '窑工', 1, 1911, 'all', 7, 'craft'],
  ['xingshang', '行商', 1, 959, 960, 11, 'social'],
  ['jiusi', '酒肆帮工', 1, 959, 'all', 7, 'social'],
  ['yigong', '医工', 1, 959, 960, 12, 'read'],
  ['shuzuo', '县里书佐', 1, 617, 618, 12, 'read'],
  ['jizhang', '记账先生', 1, 1399, 1400, 11, 'calc'],
  ['xuli', '县衙书吏', 618, 1911, 1912, 12, 'read'],
  ['yizu', '驿卒', 1, 1911, 1912, 8, 'body'],
  ['chaoshu', '抄书人', 200, 1099, 'all', 9, 'read'],
  ['keshu', '刻书匠', 800, 1905, 1906, 10, 'craft'],
  ['chashang', '茶商', 780, 1911, 1912, 16, 'calc'],
  ['cishang', '瓷器商', 960, 1911, 1912, 16, 'calc'],
  ['shuoshu', '说书人', 1000, 1949, 1900, 8, 'social'],
  ['bushang', '布商', 1400, 1911, 1912, 17, 'calc'],
  ['biaoshi', '镖师', 1600, 1911, 1912, 12, 'body'],
];
/** 要识几年字才做得来 */
export const JOB_NEED: Record<string, number> = { guan: 10, muyou: 6, xuli: 4, shuzuo: 4, sishu: 2, yigong: 2, chaoshu: 2 };

/** 士农工商，另有兵勇和杂役 */
export type JobClass = '士' | '农' | '工' | '商' | '兵' | '杂';
const CLASS_IDS: Record<Exclude<JobClass, '杂'>, string> = {
  士: 'guan muyou xuli shuzuo sishu chaoshu yigong langzhong fanyi dianbao jiaoxi jizhe xiyi huli jiaoshi xiangyi chengxuyuan aixun',
  农: 'nongfu zigeng cannong yuhu liehu nongmin zhongliang',
  工: 'zhifu xiuniang tiejiang mujiang shijiang yaogong niangjiu yinjiang keshu rangfang chuangong paizi zhaoxiang tielu jishi gongren xiuli fangying siji sheji',
  商: 'xingshang huolang xutu liangshang yanshang yaren yaoshang chashang cishang bushang jizhang zhangfang maiban sishang qianzhuang kuaiji gongxiao getihu waimao changzhang wangdian zhongjie zhubo dianshang tuanzhang',
  兵: 'shuzu biaoshi xunjing',
};
const CLASS_OF = new Map(Object.entries(CLASS_IDS).flatMap(([k, v]) => v.split(' ').map((id) => [id, k as JobClass] as const)));
export const jobClass = (id: string): JobClass => CLASS_OF.get(id) ?? '杂';
export const CLASS_LIST: JobClass[] = ['士', '农', '工', '商', '兵', '杂'];
/** 民国以前，当家人做哪一行，家里就沾哪一行的光 */
export const CLASS_NOTE: Record<JobClass, string> = {
  士: '受人敬重，名声涨得快，孩子耳濡目染也爱读书；要先识字',
  农: '自家的田种得细，每亩收成多三成；挣钱慢，但稳当',
  工: '手艺在身，孩子从小跟着学，手艺更好',
  商: '进项多一成半；可商人地位低，名声容易往下掉',
  兵: '乱世里护得住家人，战祸中伤亡少；自己常受伤',
  杂: '三教九流，走街串巷，人情往来多',
};
/** 行当改了叫法：手艺和年资都接着算 */
export const JOB_HEIR: Record<string, string> = { xingshang: 'huolang', jiusi: 'chalou', yigong: 'langzhong', shuzuo: 'xuli', jizhang: 'zhangfang', chaoshu: 'keshu', zhifu: 'xiuniang' };

/** [id, 名, 起, 止, 说明, 效果, 底价] */
export const ANCIENT_HEIRLOOMS: [string, string, number, number, string, Fx, number][] = [
  ['zhujian', '竹简家训', 1, 420, '麻绳断过三次，字还看得清。', { fam: 1, rep: 1 }, 4],
  ['tongjing', '铜镜', 1, 1200, '背面铸着“长毋相忘”，照过好几代新妇。', { rep: 2 }, 8],
  ['wuzhu', '一串五铢钱', 1, 620, '始祖留下的压箱钱，谁也没舍得花。', { incomePct: 2 }, 3],
  ['tieli', '老铁犁', 1, 1839, '犁头换过，犁身还是当年那一副。', { incomePct: 3 }, 4],
  ['yupei', '玉佩', 1, 1839, '摔过一道纹，用金线补上了。', { rep: 2 }, 14],
  ['qingci', '青瓷碗', 220, 1300, '釉色像雨后的天，过年才拿出来。', { fam: 1 }, 8],
  ['yantai', '一方老砚', 600, 1911, '磨凹了一个坑，出过三个读书人。', { incomePct: 2, rep: 1 }, 9],
  ['xiejing', '手抄经卷', 420, 1100, '祖母一字一字抄的，抄了三年。', { fam: 1, rep: 1 }, 6],
  ['kaiyuan', '开元通宝', 640, 1100, '盛世的钱，沉甸甸的。', { incomePct: 2 }, 3],
  ['cizhen', '瓷枕', 960, 1400, '上头写着一句“清风随枕”。', { fam: 1 }, 7],
  ['diaoban', '祖传雕版', 960, 1905, '印过历书，也印过家训。', { incomePct: 3 }, 8],
  ['fangche', '老纺车', 1300, 1911, '吱呀声响了几代人。', { incomePct: 3 }, 4],
  ['hutie', '洪武户帖', 1370, 1839, '官府发的，写着全家几口人、几亩地。', { rep: 2 }, 4],
];

/** 说法随年代变：早年还没有的东西换成当时的叫法。[到哪年为止, 原词, 换成] */
const OLD_WORDS: [number, RegExp, string][] = [
  [1840, /一点零花钱?/g, '几文钱'], [1600, /先生戴着眼镜看了一下午/g, '先生凑在窗边看了一下午'], [1276, /省城/g, '州城'], [1840, /工友们/g, '伙计们'],
  [1000, /茶馆/g, '酒肆'], [760, /茶凉了/g, '饭凉了'], [760, /茶喝/g, '酒喝'], [760, /茶续/g, '酒添'], [1560, /卖瓜子/g, '卖果子'], [1560, /瓜子/g, '果子'], [200, /张纸条/g, '片木牍'], [200, /烧点纸/g, '供点酒肉'], [200, /纸灰/g, '香灰'],
  [200, /字条/g, '木牍'], [200, /三页纸/g, '三片竹简'], [200, /那张纸/g, '那片木牍'], [200, /纸笔/g, '刀笔'],
  [1400, /算盘/g, '算筹'], [960, /郎中/g, '医工'], [960, /掌柜/g, '店主'], [1000, /茶楼/g, '酒肆'], [760, /喝茶/g, '喝酒'],
  [1249, /育婴堂/g, '官府'], [1660, /育婴堂/g, '慈幼局'], [1000, /抽屉/g, '匣子'], [1840, /银元/g, '铜钱'], [1840, /医生/g, '大夫'],
  [1600, /花生/g, '豆子'], [960, /戏班子?/g, '百戏班子'],
  [1840, /学堂/g, '学馆'], [1840, /书包/g, '书箧'], [1840, /一分钱/g, '一文钱'], [1840, /摊位/g, '摊子'],
];
export function oldWords(text: string, year: number): string {
  if (year >= 1840) return text;
  let t = text;
  for (const [until, re, to] of OLD_WORDS) if (year < until) t = t.replace(re, to);
  return t;
}
