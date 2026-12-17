import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, statSync } from 'node:fs'
import { simpleParser } from 'mailparser'
import { artKeys, chooseColumn, compose, firstMail, letters, shelves } from '../src/catalog.ts'
import { makeEmail } from '../src/email.ts'
import { decode, encode, giftLink, unpack, validAmount } from '../src/exchange.ts'
import { dictionaries, languageCodes, translator, site } from '../src/lang.ts'
import { buildInvitation, buildPrompt, christmas } from '../src/prompt.ts'
import { score } from '../src/music.ts'
import { makeWave } from '../src/wave.ts'
import { blankDraft, budgets, currencies, deliveryOptions, wishes } from '../src/types.ts'

const example = readFileSync('public/for-ai/example.json','utf8')
const schema = JSON.parse(readFileSync('public/gift.schema.json','utf8'))
const sample = decode(example)

test('fallback tracks are non-silent mono PCM matching the original score', () => {
  const files = new Set<string>()
  for (const part of [undefined, 0, 1]) {
    const { file, notes, duration } = score(part)
    files.add(file)
    const wave = Buffer.from(makeWave(notes, duration))
    assert.equal(wave.toString('ascii',0,4), 'RIFF')
    assert.equal(wave.toString('ascii',8,12), 'WAVE')
    assert.equal(wave.readUInt16LE(22), 1)
    assert.equal(wave.readUInt32LE(40), wave.length - 44)
    assert.equal(wave.length, 44 + Math.ceil(duration * wave.readUInt32LE(24)) * 2)
    const samples = new Int16Array(wave.buffer, wave.byteOffset + 44, (wave.length - 44) / 2)
    assert.ok(samples.some(v => v > 500) && samples.some(v => v < -500))
    assert.ok(samples.every(v => Math.abs(v) < 32767))
  }
  assert.equal(files.size, 3)
})

test('default order and all translation placeholders are consistent', () => {
  assert.deepEqual(languageCodes, ['en','es','ja','zh'])
  for (const lang of languageCodes) {
    const dictionary = dictionaries[lang]
    assert.deepEqual(Object.keys(dictionary), Object.keys(dictionaries.en))
    for (const [key,value] of Object.entries(dictionary)) {
      assert.ok(value.trim() || key === 'possessive')
      assert.deepEqual(value.match(/\{\d+\}/g), dictionaries.en[key as keyof typeof dictionary].match(/\{\d+\}/g))
    }
    assert.deepEqual(Object.keys(letters[lang]), Object.keys(letters.en))
    assert.equal(Object.keys(letters[lang]).length, 29)
    for (const [id,fields] of Object.entries(letters[lang])) {
      assert.equal(fields.length, 5)
      assert.ok(fields.every(v => v.trim()))
      assert.ok(statSync('public/art/' + id + '.webp').size > 1000)
    }
    const first = firstMail(lang)
    assert.equal(first.serial, '000001')
    assert.equal(first.budget, blankDraft(lang).budget)
    assert.equal(first.currency, blankDraft(lang).currency)
    assert.equal(first.art,'station')
  }
})

test('seven budgets and four wishes map to 28 unique gifts per locale and currency', () => {
  for (const lang of languageCodes) for (const currency of currencies) {
    const seen = new Set<string>()
    for (const budget of budgets[currency]) for (const wish of wishes) {
      const gift = compose({ ...blankDraft(lang), currency, budget, wish, nickname:'Mi', note:'stars' },lang)
      assert.equal(gift.currency,currency)
      assert.ok(gift.letter.includes('stars'))
      assert.equal(gift.recipient,'Mi')
      assert.equal(gift.language,lang)
      assert.ok(artKeys.has(gift.art))
      assert.ok(gift.title && gift.reason && gift.instructions.length === 2)
      assert.equal(gift.art, shelves[budgets[currency].indexOf(budget)].name + '-' + wishes.indexOf(wish))
      seen.add(gift.art)
      const link = giftLink(gift)!
      assert.ok(link.startsWith(site))
      assert.ok(!link.includes('stars'))
      assert.equal(encode(unpack(link,lang)), encode(gift))
    }
    assert.equal(seen.size, 28)
  }
})

test('budget boundaries are inclusive and finite custom amounts never overspend', () => {
  for (const currency of currencies) for (const row of shelves) for (const [i,cost] of row.cost[currency].entries()) {
    if (cost === null) continue
    for (const budget of [Math.max(0,cost-1),cost,cost+1,9999999999]) {
      const gift = compose({ ...blankDraft('en'), currency, budget, wish: wishes[i] },'en')
      assert.ok(gift.spent !== null && gift.spent <= budget)
      if (budget === cost) assert.equal(gift.spent,cost)
    }
  }
  for (const value of [NaN,Infinity,2.3,-1,1e10,'100',null]) assert.equal(validAmount(value),false)
})

test('explicit wishes outrank clues in four languages', () => {
  const draft = blankDraft('en')
  assert.equal(chooseColumn({ ...draft, note: 'I miss my friends' },2),3)
  assert.equal(chooseColumn({ ...draft, note: 'Estoy muy cansada' },2),1)
  assert.equal(chooseColumn({ ...draft, note: '旅行へ行きたい' },1),2)
  assert.equal(chooseColumn({ ...draft, note: '开发新项目' },2),0)
  assert.equal(chooseColumn({ ...draft, note: 'travel',wish:'rest' },0),1)
  assert.equal(chooseColumn(draft,3),3)
})

test('a specific detail can win over a bigger gift without overriding a wish or spending limit', () => {
  const clues = [
    ['whistling together','silbábamos','口笛','口哨'],
    ['a paper rabbit','un conejo de papel','紙のうさぎ','纸兔'],
    ['a cup of cocoa','chocolate caliente','ココア','一杯热可可'],
    ['an old map','un mapa antiguo','古い地図','一张旧地图'],
    ['a film camera','una cámara de carrete','フィルムカメラ','胶片相机'],
  ]
  for (const [i, lang] of languageCodes.entries()) {
    const draft = blankDraft(lang)
    const cost = [9, 9, 1800, 89][i]
    const match = (n: number, budget = draft.budget) =>
      compose({ ...draft, budget, note: clues[n][i] },lang,0)
    assert.equal(match(0).art, 'token-3')
    assert.equal(match(0).spent, cost)
    assert.equal(match(0,cost).spent, cost)
    assert.equal(match(0,cost-1).spent, 0)
    assert.equal(match(0,'unlimited').spent, cost)
    assert.equal(match(1).art, 'handmade-0')
    assert.equal(match(2).art, 'token-1')
    assert.equal(match(3).art, 'handmade-2')
    assert.equal(match(4,10_000).art, 'keepsake-2')
    const handmade = ['something handmade','algo hecho a mano','手作りで','请亲手做'][i]
    assert.equal(compose({ ...draft, wish:'create', note: handmade },lang).spent, 0)
    assert.equal(compose({ ...draft, wish:'rest', note: clues[0][i] },lang).art, 'keepsake-1')
    assert.equal(compose({ ...draft, wish:'connect', note: clues[0][i] },lang).art, 'token-3')
  }
})

test('all invitations tailor the choice to the limit and keep replies in the original chat', () => {
  for (const lang of languageCodes) for (const delivery of deliveryOptions) {
    for (const budget of [0, 89, 'unlimited'] as const) {
      const { text, review } = buildInvitation({ ...blankDraft(lang), budget, delivery },lang)
      const choice = review.find(line => line.includes('reason') && line.includes('spent'))!
      assert.ok(choice && text.includes(choice))
      if (budget === 0) assert.match(choice,/0/)
      else assert.match(choice,/null/)
      assert.equal(text.includes('budget=' + budget), true)
      const gift = decode(text.slice(text.lastIndexOf('\n{') + 1),lang)
      assert.equal(gift.budget,budget)
      assert.equal(gift.spent,budget === 0 ? 0 : null)
      assert.equal(/write back|responder en nuestro chat|元のチャットで返事|想回信/.test(text), delivery !== 'chat')
    }
  }
})

test('saved mail preserves free versus unpriced gifts and points imported gifts back to chat', async () => {
  const image = 'data:image/jpeg;base64,YQ=='
  for (const lang of languageCodes) for (const source of ['local','import','first'] as const) {
    const gift = { ...firstMail(lang), source, budget:0, spent:source === 'import' ? 0 : null }
    const message = await simpleParser(makeEmail(gift,image,image), { skipImageLinks:true })
    for (const version of [message.text, message.html]) {
      assert.ok(version)
      assert.equal(version.includes(dictionaries[lang].replyEmail), source === 'import')
      assert.equal(version.includes(dictionaries[lang].priceless),gift.spent === null)
      assert.ok(version.includes(dictionaries[lang].budget) && version.includes(dictionaries[lang].spent))
      assert.doesNotMatch(version,/mailto:|<form|<textarea|opencollective\.com/i)
    }
  }
})

test('Christmas times roll over only after the requested local time', () => {
  const before = new Date(2026,11,25,8,59)
  const at = new Date(2026,11,25,9,0)
  const delivery = christmas('09:00',before)
  assert.equal(delivery.year,2026)
  assert.equal(delivery.local,'2026-12-25 09:00')
  assert.equal(new Date(delivery.utc).valueOf(),at.valueOf())
  assert.equal(christmas('09:00',at).year,2027)
  assert.equal(christmas('10:30',at).year,2026)
  assert.equal(christmas('broken',before).local,delivery.local)
})

test('all prompts hand off to a named workshop without putting personal notes in the URL', () => {
  for (const lang of languageCodes) for (const delivery of deliveryOptions) {
    const prompt = buildPrompt({ ...blankDraft(lang), nickname:'player',note:'my-private-note',delivery, budget:'unlimited' },lang,new Date(2026,11,3))
    const url = new URL(prompt.split('\n').find(line => line.startsWith('https://'))!)
    assert.equal(url.searchParams.get('studio'),'1')
    assert.equal(url.searchParams.get('lang'),lang)
    assert.equal(url.searchParams.get('budget'),'unlimited')
    assert.ok(!url.href.includes('player') && !url.href.includes('private'))
    assert.ok(prompt.includes('santa.json') && prompt.includes('my-private-note'))
    assert.ok(prompt.includes(site + '?lang=' + lang + '&import=1'))
    assert.ok(prompt.includes(site + '?lang=' + lang + '#gift='))
    assert.ok(prompt.includes('base64url') && prompt.includes('7600'))
    assert.doesNotMatch(prompt,/\{(?:prefix|limit)\}/)
    assert.equal(prompt.includes('2026-12-25 09:00'),delivery === 'christmas')
    assert.equal(prompt.includes('{time}'),false)
    const output = decode(prompt.slice(prompt.lastIndexOf('\n{') + 1),lang)
    assert.equal(output.recipient,'player')
    assert.equal(output.language,lang)
    if (lang === 'en' && delivery !== 'chat') {
      assert.match(prompt,/not permission/)
      assert.match(prompt,/ask me directly/i)
    }
  }
})

test('only expected fields survive a round trip from an AI or backup', () => {
  assert.equal(encode(decode('Here it is\n\x60\x60\x60json\n' + example + '\n\x60\x60\x60')),encode(sample))
  const base = { ...sample, id:'abc',serial:'000001', art:'https://example.com',opened:1, source:'first' }
  const received = decode(JSON.stringify(base))
  assert.equal(received.art,'ticket')
  assert.ok(!('id' in received) && !('opened' in received) && !('source' in received))
  assert.deepEqual(new Set(schema.properties.art.enum), artKeys)
  assert.equal(unpack(giftLink(sample)!.split('?')[1].replace(/^.*#/,'#'),'es').language,'en')
  assert.equal(giftLink({...sample, photo:'data:image/jpeg;base64,YQ=='}),null)
  assert.equal(giftLink({...sample, letter: '贈'.repeat(2900)}),null)
  assert.equal(giftLink(firstMail('en'))!.includes('000001'), false)
})

test('a plain JSON reply and a single code block preserve backticks inside the letter', () => {
  const letter = 'The note reads \x60\x60\x60rain\x60\x60\x60 and it smells like pine.'
  const text = JSON.stringify({ ...sample, letter })
  assert.equal(decode(text).letter, letter)
  assert.equal(decode('A gift!\n\x60\x60\x60json\n' + text + '\n\x60\x60\x60').letter, letter)
})

test('assistants can build a gift independently using just the invitation', () => {
  for (const lang of languageCodes) {
    const prompt = buildPrompt({ ...blankDraft(lang), nickname:'☃', budget:0 },lang)
    const prefix = prompt.match(/https:\/\/[^\s]+?#gift=/)![0]
    const gift = JSON.parse(prompt.slice(prompt.lastIndexOf('\n{') + 1))
    const filled = { ...gift, sender:'Robin', title:'A snowflake ❄️', spent:0, letter:'A winter’s night. 雪の夜。' }
    const link = prefix + Buffer.from(JSON.stringify(filled),'utf8').toString('base64url')
    const received = unpack(link, lang)
    assert.equal(received.art, 'ticket')
    assert.equal(received.letter, filled.letter)
    assert.equal(received.recipient, '☃')
    assert.equal(received.language, lang)
  }
})

test('bad gifts, remote images, header controls and broken links fail closed', () => {
  const bad = [
    { spent:501 }, { budget:-3 }, { spent:'4' }, { budget:'∞' }, { title:'' }, { sender:'X\nBcc: untrusted' },
    { recipient:'a'.repeat(33) }, { instructions:[] }, { instructions:Array(6).fill('hello') },
    { photo:'https://example.org/a.jpg' }, { wrapping:'data:image/svg+xml;base64,YQ==' },
  ]
  for (const patch of bad) assert.throws(() => decode(JSON.stringify({...sample,...patch})))
  for (const text of ['', '[]', '42','{x}', '#gift=***', '#gift=Iw', '#gift=' + 'A'.repeat(7601)]) {
    assert.throws(() => unpack(text,'ja'))
  }
})

test('exported email parses offline with two inline JPEG parts and escaped content', async () => {
  const image = 'data:image/jpeg;base64,' + readFileSync('public/art/cover.jpg').toString('base64')
  for (const lang of languageCodes) {
    const gift = { ...firstMail(lang), sender:'贈り主から長い名前のテスト🎄', reason:'<img src="danger"> & "hello"',letter:'Hello\n\n雪の日' }
    const eml = makeEmail(gift,image,image)
    const mail = await simpleParser(eml, { skipImageLinks:true })
    assert.equal(mail.subject,translator(lang)('emlSubject',gift.sender))
    assert.match(mail.text!,/雪の日/)
    assert.ok(mail.html && mail.html.includes('&lt;img') && !mail.html.includes('<img src="danger"'))
    assert.equal(mail.attachments.length,2)
    assert.ok(mail.attachments.every(item=>item.contentType==='image/jpeg' && item.contentDisposition==='inline'))
    assert.ok(eml.split('\r\n').every(line => line.length < 998))
  }
})
