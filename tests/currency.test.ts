import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { simpleParser } from 'mailparser'
import { firstMail } from '../src/catalog.ts'
import { makeEmail } from '../src/email.ts'
import { decode, encode, giftLink, unpack } from '../src/exchange.ts'
import { languageCodes, translator } from '../src/lang.ts'
import { buildInvitation } from '../src/prompt.ts'
import { blankDraft, currencies, money } from '../src/types.ts'

const example = JSON.parse(readFileSync('public/for-ai/example.json', 'utf8'))
const schema = JSON.parse(readFileSync('public/gift.schema.json', 'utf8'))

test('new invitations preserve the selected unit in every language and at every limit', () => {
  for (const lang of languageCodes) for (const currency of currencies) {
    for (const budget of [0, 345, 'unlimited'] as const) {
      const {text, review} = buildInvitation({ ...blankDraft(lang), budget, currency, preferredLanguage: 'pt-BR' }, lang)
      const lines = text.split('\n')
      const workshop = new URL(lines.find(line => line.startsWith('https://'))!)
      const data = JSON.parse(lines.find(line => line.startsWith('{"recipient"'))!)
      const gift = decode(text.slice(text.lastIndexOf('\n{') + 1), lang)
      assert.equal(workshop.searchParams.get('currency'), currency)
      assert.equal(workshop.searchParams.get('budget'), String(budget))
      assert.equal(data.currency, currency)
      assert.equal(data.budget, budget)
      assert.equal(gift.currency, currency)
      assert.equal(gift.budget, budget)
      assert.equal(gift.letterLanguage, 'pt-BR')
      assert.ok(review.join('\n').includes(currency))
      assert.doesNotMatch(text, /\{currency\}/)
      if (currency !== 'CNY') assert.doesNotMatch(text, /CNY|yuan|人民币|人民元|0 元/i)
    }
  }
})

test('older links, JSON files and mailboxes keep yuan even in a different interface', () => {
  const old = { ...example, currency: undefined, budget: 500, spent: 89 }
  const legacy = JSON.stringify(old)
  const fragment = '#gift=' + Buffer.from(legacy).toString('base64url')
  for (const lang of languageCodes) {
    for (const gift of [decode(legacy,lang), unpack(fragment,lang), decode(encode(old),lang)]) {
      assert.equal(gift.currency,'CNY')
      assert.equal(gift.budget,500)
      assert.equal(gift.spent,89)
    }
  }
  assert.equal(money(old.budget,'en',old.currency), '500 CNY')
  assert.equal(money(old.spent,'ja',old.currency), '89 CNY')
  assert.equal(money('unlimited','en',old.currency), 'Unlimited')
})

test('the public schema, example and gift decoder agree on currency codes', () => {
  assert.deepEqual(schema.properties.currency.enum, currencies)
  assert.equal(schema.properties.currency.default, 'CNY')
  assert.ok(!schema.required.includes('currency'))
  assert.equal(example.currency, 'USD')
  for (const currency of ['', 'usd', 'EUR ', 'GBP', null, 3, [], {}, 'USD\nBcc: x', '<img>']) {
    assert.throws(() => decode(JSON.stringify({...example, currency}), 'es'), { message: translator('es')('errCurrency') })
  }
  for (const currency of currencies) {
    const gift = decode(JSON.stringify({...example, currency}))
    assert.equal(unpack(giftLink(gift)!, 'zh').currency, currency)
    assert.throws(() => decode(JSON.stringify({ ...gift, spent: example.budget + 1 })))
  }
})

test('email and saved files use the author’s unit independently of letter and site language', async () => {
  const image = 'data:image/jpeg;base64,' + readFileSync('public/art/cover.jpg').toString('base64')
  const gift = { ...firstMail('en'), letterLanguage: 'pt-BR', currency: 'JPY' as const, budget: 10000, spent: 1800 }
  const copy = decode(encode(gift),'es')
  assert.equal(copy.currency, 'JPY')
  assert.equal(copy.letterLanguage,'pt-BR')
  const message = await simpleParser(makeEmail(gift,image,image), { skipImageLinks:true })
  assert.ok(message.html && message.html.includes('<bdi translate="no" dir="auto">10,000 JPY</bdi>'))
  for (const part of [message.text, message.html]) {
    assert.ok(part && part.includes('10,000 JPY') && part.includes('1,800 JPY'))
    assert.doesNotMatch(part, /CNY|USD|EUR/)
  }
})
