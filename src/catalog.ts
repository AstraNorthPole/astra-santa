import { translator, type Lang } from './lang.ts'
import { blankDraft, wishes, type Draft, type Gift, type Mail } from './types.ts'
import en from './letters/en.json' with { type: 'json' }
import es from './letters/es.json' with { type: 'json' }
import ja from './letters/ja.json' with { type: 'json' }
import zh from './letters/zh.json' with { type: 'json' }

// One column per wish. Amounts are fictional CNY, never store prices.
export const shelves = [
  { name: 'handmade', cost: [0, 0, 0, 0] },
  { name: 'token', cost: [78, 68, 92, 89] },
  { name: 'keepsake', cost: [365, 428, 459, 396] },
  { name: 'treasure', cost: [8600, 9200, 7680, 6800] },
  { name: 'retreat', cost: [860000, 780000, 650000, 720000] },
  { name: 'world', cost: [85000000, 76000000, 98000000, 92000000] },
  { name: 'infinite', cost: [null, null, null, null] },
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

export function compose(draft: Draft, lang: Lang, fallback = Math.floor(Math.random() * 4)): Gift {
  const { budget } = draft
  const t = translator(lang)
  const col = chooseColumn(draft, fallback)
  const row = budget === 'unlimited' ? shelves.at(-1)! : shelves.findLast(s => {
    const cost = s.cost[col]
    return cost !== null && cost <= budget
  })!
  const art = row.name + '-' + col
  const [title, body, reason, first, second] = letters[lang][art]
  const note = draft.note.trim()
  const prelude = note ? t('preamble', note) + '\n\n' : ''
  return {
    language: lang, recipient: draft.nickname.trim() || t('friend'), sender: 'Astra', budget,
    spent: row.cost[col], title, letter: prelude + body, reason, instructions: [first, second], art,
  }
}

// Public retelling, independent of the original private letter.
export function firstMail(lang: Lang): Mail {
  const [title, letter, reason, ...instructions] = letters[lang].station
  return {
    ...compose({ ...blankDraft, nickname: translator(lang)('traveller'), wish: 'rest' }, lang),
    id: 'first', serial: '000001', date: Date.UTC(2026, 11, 15, 8), source: 'first', art: 'station',
    title, letter, reason, instructions,
  }
}
