// 引擎层：今日运势 + 每日一签
// 机制：以公历日期串为种子（通胜式，同日同签），确定性伪随机；历法数据来自 lunar-typescript
// 定位：纯本地计算 · 不联网 · 文化研究与娱乐参考，不做预测结论
import { Solar } from 'lunar-typescript';

// ---- 确定性随机：FNV-1a 哈希 + mulberry32 PRNG ----
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function todayStr(): string {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// ---- 箴言池（文化向，无吉凶断语） ----
const QUOTES: string[] = [
  '凡益之道，与时偕行。',
  '君子藏器于身，待时而动。',
  '积善之家，必有余庆。',
  '行到水穷处，坐看云起时。',
  '但行好事，莫问前程。',
  '水流心不竞，云在意俱迟。',
  '竹密不妨流水过，山高岂碍白云飞。',
  '宠辱不惊，闲看庭前花开花落。',
  '心静则明，水止则照。',
  '万物皆有裂痕，那是光照进来的地方。',
  '腹有诗书气自华。',
  '不经一番寒彻骨，怎得梅花扑鼻香。',
  '事来则应，事过不留。',
  '一念放下，万般自在。',
  '知止而后有定，定而后能静。',
  '海纳百川，有容乃大。',
];

// ---- 每日一签：32 支精简灵签（传统民俗文本整理） ----
export interface DailySign {
  no: number;
  grade: string;
  title: string;
  verse: [string, string];
  brief: string;
}
const SIGNS: DailySign[] = [
  { no: 1, grade: '上上', title: '旭日东升', verse: ['朝阳初上东方明', '万里山河一片金'], brief: '光明始进之象，宜振作行事，诸事焕新。' },
  { no: 2, grade: '上吉', title: '春木向阳', verse: ['东风解冻雪初融', '万木抽芽次第红'], brief: '萌发生机之象，顺时而动，自有新机。' },
  { no: 3, grade: '上吉', title: '云开月明', verse: ['云散长空月正圆', '清光万里照山川'], brief: '澄澈明朗之象，守持本心，心愿可期。' },
  { no: 4, grade: '中吉', title: '清泉漱石', verse: ['一脉清泉出幽谷', '漱石鸣琴自作音'], brief: '从容自得之象，循序渐进，不必他求。' },
  { no: 5, grade: '上上', title: '帆风正顺', verse: ['潮平两岸阔如练', '风正一帆天际悬'], brief: '平顺通达之象，乘势而行，诸事相宜。' },
  { no: 6, grade: '中平', title: '静水深流', verse: ['潭深水静流无声', '映月含星自有明'], brief: '沉潜蓄势之象，宜静观涵养，不宜躁进。' },
  { no: 7, grade: '上吉', title: '旱苗得雨', verse: ['久旱苗禾待雨滋', '一犁春雨正当时'], brief: '恰逢其时之象，凡事及时，莫失良机。' },
  { no: 8, grade: '中吉', title: '循径登山', verse: ['拾级徐行莫问高', '沿途风物自堪娱'], brief: '稳步渐进之象，量力而行，功到自成。' },
  { no: 9, grade: '上上', title: '金鳞跃门', verse: ['鱼跃龙门浪千尺', '一跃风云从此始'], brief: '转机腾变之象，当断则断，机不可失。' },
  { no: 10, grade: '中平', title: '秉烛前行', verse: ['枯株守月月难圆', '何如秉烛照庭前'], brief: '宜务实舍虚之象，弃侥幸心，事在人为。' },
  { no: 11, grade: '上吉', title: '宝剑新磨', verse: ['十年磨得剑锋利', '出匣寒光射斗牛'], brief: '厚积薄发之象，学以致用，正是其时。' },
  { no: 12, grade: '中吉', title: '顺水行舟', verse: ['顺水行舟不用撑', '两岸风物送客程'], brief: '顺势而为之象，减少强求，从容自至。' },
  { no: 13, grade: '上吉', title: '久雾对晴', verse: ['晓雾初开天宇阔', '青山历历眼中来'], brief: '迷雾散尽之象，前事渐明，可以笃行。' },
  { no: 14, grade: '中平', title: '慢火煎茶', verse: ['慢火煎茶候汤沸', '急则生涩缓生香'], brief: '火候有时之象，欲速不达，从容得味。' },
  { no: 15, grade: '上上', title: '枯木逢春', verse: ['枯木逢春枝再发', '寒林一夜绿意新'], brief: '生机复苏之象，旧事可续，新事可为。' },
  { no: 16, grade: '中吉', title: '竹报平安', verse: ['绿竹猗猗映粉墙', '平安二字报高堂'], brief: '平安顺遂之象，家宅安宁，小事宜缓。' },
  { no: 17, grade: '上吉', title: '月满西楼', verse: ['月满西楼夜气清', '一帘花影伴书声'], brief: '安定丰盈之象，心有所得，静中生意。' },
  { no: 18, grade: '中平', title: '蜗行亦远', verse: ['蜗牛缓步亦登壁', '行到峰头自有天'], brief: '迟缓亦有功之象，不弃不馁，终有所至。' },
  { no: 19, grade: '上上', title: '石中藏玉', verse: ['粗石深掩玉光寒', '一经琢磨天下看'], brief: '蕴藏珍贵之象，耐心打磨，其华自现。' },
  { no: 20, grade: '中吉', title: '花开有时', verse: ['未开之蕾莫相催', '时到自然花满枝'], brief: '花开有时之象，凡事有序，耐心即成。' },
  { no: 21, grade: '上吉', title: '灯火阑珊', verse: ['蓦然回首灯火处', '那人正在阑珊间'], brief: '蓦然领悟之象，答案或在近处，向内求之。' },
  { no: 22, grade: '中平', title: '曲径通幽', verse: ['曲径通幽行渐远', '花明柳暗又一程'], brief: '迂回亦通之象，路径非直，行则将至。' },
  { no: 23, grade: '上上', title: '云从龙行', verse: ['龙行千里云相随', '虎啸风生自有时'], brief: '得势相随之象，正宜奋进，同行有助。' },
  { no: 24, grade: '中吉', title: '汲井得泉', verse: ['井深汲绠莫辞劳', '一勺清甘胜海涛'], brief: '深耕有得之象，专注一处，甘泉自涌。' },
  { no: 25, grade: '上吉', title: '时雨润田', verse: ['时雨均调润四野', '田家喜色上眉梢'], brief: '普惠均沾之象，众人共济，凡事有助。' },
  { no: 26, grade: '中平', title: '拂拭古镜', verse: ['古镜蒙尘久未磨', '拂拭之后自光明'], brief: '自省拂拭之象，勤于整理，明自心生。' },
  { no: 27, grade: '上吉', title: '遗珠复得', verse: ['失珠入水人怅惘', '一朝网起还旧筐'], brief: '失而复得之象，旧事重提，或有转圜。' },
  { no: 28, grade: '中吉', title: '燕归旧垒', verse: ['燕归旧垒认前檐', '衔得新泥筑旧椽'], brief: '重返故地之象，旧谊可续，故地重游。' },
  { no: 29, grade: '上上', title: '松柏后凋', verse: ['岁寒然后知松柏', '霜雪之中色更青'], brief: '经寒愈坚之象，耐得风雨，本心不折。' },
  { no: 30, grade: '中吉', title: '渡口待舟', verse: ['渡口潮平舟未至', '且看沙鸟立汀洲'], brief: '等待有时之象，暂且从容，舟到自渡。' },
  { no: 31, grade: '上吉', title: '春山如笑', verse: ['春山如笑迎人面', '涧水如歌送客行'], brief: '山水有情之象，出门遇喜，诸缘相适。' },
  { no: 32, grade: '中平', title: '如履薄冰', verse: ['如临深渊如履冰', '步步为营可全行'], brief: '慎重行事之象，步步为营，可保无虞。' },
];

export function getDailySign(dateKey: string): DailySign {
  const h = hashStr('lipan-sign-' + dateKey);
  return SIGNS[h % SIGNS.length];
}

// ---- 今日运势 ----
export interface FortuneItem { label: string; value: number; stars: number }
export interface DailyFortune {
  dateKey: string;
  solarText: string;
  lunarShort: string;
  jieQi: string;
  items: FortuneItem[];
  quote: string;
  yi: string[];
  ji: string[];
  xiDesc: string;
  caiDesc: string;
  chongDesc: string;
}
function starOf(v: number): number {
  return Math.max(1, Math.min(5, Math.round(v / 20)));
}
export function getDailyFortune(dateKey: string): DailyFortune {
  const parts = dateKey.split('-').map(Number);
  const y = parts[0] || 2000;
  const m = parts[1] || 1;
  const d = parts[2] || 1;
  const solar = Solar.fromYmd(y, m, d);
  const lunar = solar.getLunar();
  const rng = mulberry32(hashStr('lipan-fortune-' + dateKey));
  const pick = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

  const career = pick(42, 95);
  const love = pick(42, 95);
  const wealth = pick(42, 95);
  const health = pick(55, 96);
  const overall = Math.max(40, Math.min(97, Math.round((career + love + wealth + health) / 4 + (rng() * 6 - 3))));

  const fest = solar.getFestivals().join('、');
  const solarText = m + '月' + d + '日 星期' + (solar.getWeekInChinese() || '日') + (fest ? ' · ' + fest : '');

  return {
    dateKey,
    solarText,
    lunarShort: lunar.getYearInGanZhi() + '年 ' + (lunar.getMonth() < 0 ? '闰' : '') + lunar.getMonthInChinese() + '月' + lunar.getDayInChinese(),
    jieQi: lunar.getJieQi() || '当日无节气',
    items: [
      { label: '综合', value: overall, stars: starOf(overall) },
      { label: '事业', value: career, stars: starOf(career) },
      { label: '爱情', value: love, stars: starOf(love) },
      { label: '财富', value: wealth, stars: starOf(wealth) },
      { label: '健康', value: health, stars: starOf(health) },
    ],
    quote: QUOTES[hashStr('lipan-quote-' + dateKey) % QUOTES.length],
    yi: lunar.getDayYi().slice(0, 4),
    ji: lunar.getDayJi().slice(0, 4),
    xiDesc: lunar.getDayPositionXiDesc() || '—',
    caiDesc: lunar.getDayPositionCaiDesc() || '—',
    chongDesc: lunar.getDayChongDesc() || '—',
  };
}