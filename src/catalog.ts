import { translator, type Lang } from './lang.ts'
import { blankDraft, wishes, type Currency, type Draft, type Gift, type Mail, type Wish } from './types.ts'
import en from './letters/en.json' with { type: 'json' }
import es from './letters/es.json' with { type: 'json' }
import ja from './letters/ja.json' with { type: 'json' }
import zh from './letters/zh.json' with { type: 'json' }

// The four columns match the four wishes. Each price list belongs to the story.
type Prices = readonly [number, number, number, number] | readonly [null, null, null, null]
function costs(cny: Prices, usd: Prices = cny, jpy: Prices = cny): Record<Currency, Prices> {
  return { CNY: cny, USD: usd, EUR: usd, JPY: jpy }
}
export const shelves = [
  { name: 'handmade', cost: costs([0, 0, 0, 0]) },
  { name: 'token', cost: costs([78, 68, 92, 89], [8, 6, 10, 9], [1500, 1200, 1900, 1800]) },
  { name: 'keepsake', cost: costs([365, 428, 459, 396], [35, 42, 46, 39], [7000, 8500, 9200, 7900]) },
  { name: 'treasure', cost: costs([8600, 9200, 7680, 6800], [860, 920, 760, 680], [170000, 185000, 150000, 135000]) },
  { name: 'retreat', cost: costs([860000, 780000, 650000, 720000], [86000, 78000, 65000, 72000], [17000000, 15500000, 13000000, 14500000]) },
  { name: 'world', cost: costs([85000000, 76000000, 98000000, 92000000], [8500000, 7600000, 9800000, 9200000], [1700000000, 1500000000, 1950000000, 1850000000]) },
  { name: 'infinite', cost: costs([null, null, null, null]) },
] as const
// Each localized entry holds the name, letter, choice of gift, and two rituals.
export const letters: Record<Lang, Record<string, string[]>> = { en, es, ja, zh }
export const artKeys = new Set(['ticket', ...Object.keys(letters.en)])
const clues = [
  /创作|创造|写|灵感|画|开发|作品|好奇|点子|研究|创意|设计|故事|代码|项目|创业|学习|梦想|发明|創作|書く|絵|アイデア|仕事|勉強|作り|\b(?:art|writ|creat|build|project|idea|inspir|read|paint|music|cod(?:e|ing)|invent|dream|design|crear|escrib|dibuja|proyect|pint|libro|diseñ)/gi,
  /睡|累|休息|放松|压力|加班|失眠|安静|放假|忙|焦虑|疲惫|停下来|平静|孤独|难过|眠|休み|疲れ|静か|のんびり|\b(?:rest\b|sleep|burn\s?out|exhaust|tired|relax|peace|slow|pause|busy|quiet|stress|anxi|overwhelm|cansad|descans|dorm|agotad|tranqui|pausa)/gi,
  /旅|远方|出发|世界|冒险|海|自由|极光|风景|出去|探索|火车|散步|远行|冒険|遠く|出かけ|景色|電車|\b(?:travel|explor|adventur|elsewhere|road|ocean|mountain|island|hike|hiking|trip|train|viaj|aventur|playa|lejos|mundo|excursi)/gi,
  /想念|怀念|爸|妈|朋友|故乡|团聚|家人|团圆|再见|奶奶|爷爷|外婆|外公|过去|回忆|回家|重逢|想他|想她|思念|会いたい|寂し|家族|友達|思い出|懐かし|\b(?:miss\b|loved ones|parents?|famil|m[ou]m|dad|friend|nostalgi|reunion|memories|grandpa|grandma|homesick|extraño|echo de menos|recuerd|amig|añor|abuel)/gi,
]

export function chooseColumn(draft: Draft, fallback: number) {
  if (draft.wish) return wishes.indexOf(draft.wish)
  const scores = clues.map(re => draft.note.match(re)?.length ?? 0)
  const strongest = Math.max(...scores)
  return strongest > 0 ? scores.indexOf(strongest) : fallback
}

// Specific details can point to a simpler gift. An explicit wish still wins,
// and a note without a match keeps the original seven budget choices.
const handmade = /亲手做|手作礼物|别花钱|不要花钱|不花一分钱|手作りで|お金をかけず|\b(make it by hand|something handmade|spend nothing|sin gastar dinero|algo hecho a mano)\b/i
const details: [Wish, typeof shelves[number]['name'], RegExp][] = [
  ['create', 'handmade', /纸兔|纸偶|第一句|紙のウサギ|紙のうさぎ|書き出し|\b(paper rabbits?|first (line|sentence)s?|conejos? de papel|primera frase)\b/i],
  ['create', 'token', /水彩|调色|調色|絵の具|\b(watercolou?rs?|paintbox|palettes?|acuarelas?|paleta de colores)\b/i],
  ['create', 'keepsake', /钢笔|鋼筆|万年筆|\b(fountain pens?|pluma estilográfica)\b/i],
  ['rest', 'handmade', /纸星|纸做的星|夜班|紙の星|夜勤|\b(paper stars?|night shifts?|work nights|estrellas? de papel|turno de noche)\b/i],
  ['rest', 'token', /可可|热巧克力|馬克杯|马克杯|ココア|マグカップ|\b(cocoa|hot chocolate|mugs?|chocolate caliente|tazas?)\b/i],
  ['rest', 'keepsake', /站台灯|车站灯|窓の明かり|駅灯|\b(station lamp|lit window|ventana iluminada|farol de la estación)\b/i],
  ['travel', 'handmade', /纸船|折纸船|旧地图|紙の船|古い地図|\b(paper boats?|old maps?|barcos? de papel|mapa antiguo)\b/i],
  ['travel', 'token', /指南针|罗盘|羅針盤|方位磁針|\b(compass|compasses|brújulas?)\b/i],
  ['travel', 'keepsake', /胶片|胶卷|フィルムカメラ|\b(film cameras?|roll of film|cámara de carrete)\b/i],
  ['connect', 'handmade', /相册|纪念册|アルバム|álbum de fotos|\b(photo albums?|scrapbooks?)\b/i],
  ['connect', 'token', /知更鸟|八音盒|口哨|オルゴール|口笛|コマドリ|\b(robins?|music box|whistl(e|es|ed|ing)|petirrojos?|caja de música|silb(ar|o|ábamos|idos?))\b/i],
  ['connect', 'keepsake', /黑胶|唱片机|レコード|\b(vinyl|record player|tocadiscos|discos? de vinilo)\b/i],
]

export function compose(draft: Draft, lang: Lang, fallback = Math.floor(Math.random() * 4)): Gift {
  const { budget, currency } = draft
  const t = translator(lang)
  const detail = details.find(([wish,,pattern]) => (!draft.wish || draft.wish === wish) && pattern.test(draft.note))
  const col = detail ? wishes.indexOf(detail[0]) : chooseColumn(draft, fallback)
  const affordable = shelves.filter(s => {
    const cost = s.cost[currency][col]
    return budget === 'unlimited' || (cost !== null && cost <= budget)
  })
  const preferred = handmade.test(draft.note) ? 'handmade' : detail?.[1]
  const row = affordable.find(s => s.name === preferred) ?? affordable.at(-1)!
  const art = row.name + '-' + col
  const [title, body, reason, first, second] = letters[lang][art]
  const note = draft.note.trim()
  const prelude = note ? t('preamble', note) + '\n\n' : ''
  return {
    language: lang, recipient: draft.nickname.trim() || t('friend'), sender: 'Astra', budget, currency,
    spent: row.cost[currency][col], title, letter: prelude + body, reason, instructions: [first, second], art,
  }
}

// Public retelling, independent of the original private letter.
export function firstMail(lang: Lang): Mail {
  const [title, letter, reason, ...instructions] = letters[lang].station
  return {
    ...compose({ ...blankDraft(lang), nickname: translator(lang)('traveller'), wish: 'rest' }, lang),
    id: 'first', serial: '000001', date: Date.UTC(2026, 11, 15, 8), source: 'first', art: 'station',
    title, letter, reason, instructions,
  }
}
