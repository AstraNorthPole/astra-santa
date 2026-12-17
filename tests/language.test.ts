import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { simpleParser } from 'mailparser'
import { firstMail } from '../src/catalog.ts'
import { makeEmail } from '../src/email.ts'
import { decode, encode, giftLink, unpack } from '../src/exchange.ts'
import { contentLang, htmlLang, languageCodes, languageTag } from '../src/lang.ts'
import { buildInvitation, buildPrompt } from '../src/prompt.ts'
import { blankDraft, deliveryOptions } from '../src/types.ts'

const example = JSON.parse(readFileSync('public/for-ai/example.json', 'utf8'))
const photo = 'data:image/jpeg;base64,' + readFileSync('public/art/cover.jpg').toString('base64')

test('language preferences stay in the invitation and never enter the workshop URL', () => {
  for (const lang of languageCodes) {
    for (const preferredLanguage of ['', 'Português do Brasil', 'العربية', 'pt-br', 'fr']) {
      const prompt = buildPrompt({ ...blankDraft(lang), preferredLanguage }, lang)
      const lines = prompt.split('\n')
      const data = JSON.parse(lines.find(line => line.startsWith('{"recipient"'))!)
      assert.equal(data.preferredLanguage, preferredLanguage)
      const workshop = new URL(lines.find(line => line.startsWith('https://'))!)
      assert.deepEqual(Array.from(workshop.searchParams.keys()), ['studio','lang','budget','currency'])
      assert.equal(workshop.searchParams.get('currency'), blankDraft(lang).currency)
      assert.equal(workshop.searchParams.get('lang'), lang)
      const gift = decode(prompt.slice(prompt.lastIndexOf('\n{') + 1))
      assert.equal(gift.language,lang)
      assert.equal(gift.letterLanguage, languageTag(preferredLanguage) ?? (preferredLanguage ? 'und' : htmlLang(lang)))
      assert.ok(prompt.includes('letterLanguage') && prompt.includes('preferredLanguage'))
      assert.ok(!prompt.toLowerCase().includes('opencollective'))
    }
  }
})

test('the translatable review keeps consent instructions and omits personal fields', () => {
  for (const lang of languageCodes) for (const delivery of deliveryOptions) {
    const draft = { ...blankDraft(lang), delivery, nickname:'Nyx', note:'my-winter-project', preferredLanguage:'Português' }
    const { review, text } = buildInvitation(draft, lang, new Date(2026,11,3))
    for (const part of review) assert.ok(text.includes(part))
    const preview = review.join('\n')
    assert.doesNotMatch(preview, /Nyx|my-winter-project|Português|https:|#gift=/)
    assert.equal(preview.includes('2026-12-25 09:00'), delivery === 'christmas')
    if (lang === 'en' && delivery !== 'chat') assert.match(preview, /not permission/)
    assert.match(text,/my-winter-project/)
  }
})

test('letter language survives compact links and files, with a legacy fallback', () => {
  for (const tag of ['fr', 'pt-BR', 'ar', 'ja', 'es-419', 'zh-Hant', 'sr-Latn-RS']) {
    const gift = decode(JSON.stringify({ ...example, letterLanguage: tag.toLowerCase() }))
    const url = giftLink(gift)!
    assert.equal(new URL(url).search, '?lang=en')
    assert.equal(contentLang(unpack(url, 'zh')), tag)
    assert.equal(decode(encode(gift), 'ja').letterLanguage,tag)
  }
  const legacy = firstMail('zh')
  assert.equal(contentLang(legacy), 'zh-CN')
  assert.ok(!encode(legacy).includes('letterLanguage'))
  const alternate = decode(JSON.stringify({ ...example, language:'fr', letterLanguage: undefined }), 'es')
  assert.equal(alternate.language,'es')
  assert.equal(contentLang(alternate),'fr')
})

test('untrusted language tags cannot change MIME headers or HTML attributes', () => {
  for (const letterLanguage of ['', 'fr\r\nBcc: bad', 'zh\n', '" autofocus="', 'Português', 'en_US', '**', 1, null, {}]) {
    assert.equal(languageTag(letterLanguage),undefined)
    assert.throws(() => decode(JSON.stringify({ ...example, letterLanguage })))
  }
  const mail = makeEmail({ ...firstMail('en'), letterLanguage: 'fr\r\nBcc: bad' },photo,photo)
  assert.ok(!mail.includes('Bcc:'))
  assert.match(mail,/Content-Language: en\r\n/)
})

test('chat replies accept one official wrapped link without following URLs in letters', () => {
  const original = decode(JSON.stringify(example))
  const link = giftLink(original)!
  for (const text of ['[Open your gift](' + link + ')', 'Merry Christmas!\n<' + link + '>', link + '。圣诞快乐！']) {
    assert.equal(encode(unpack(text, 'ja')),encode(original))
  }
  const literal = { ...original, letter: 'A link in a letter stays text. ' + link }
  assert.equal(unpack(encode(literal),'zh').letter,literal.letter)
  assert.throws(() => unpack(link + '\n' + link, 'en'))
  assert.throws(() => unpack('[Gift](' + link.replace('themajunjian.github.io','elsewhere.example') + ')','en'))
})

test('custom letters retain their own greeting, closing and writing direction in both MIME alternatives', async () => {
  for (const [letterLanguage,letter] of [['pt-BR','Olá, Lua!\n\nFeliz Natal!'],['ar','يا قمر،\n\nكل عام وأنت بخير']]) {
    const mail = { ...firstMail('en'), letterLanguage, letter, sender:'Other <AI>', title:'<title>' }
    const raw = makeEmail(mail,photo,photo)
    const message = await simpleParser(raw, { skipImageLinks:true })
    assert.equal(raw.split('Content-Language: ' + letterLanguage + '\r\n').length,4)
    assert.equal(message.headers.get('content-language'),letterLanguage)
    assert.ok(message.text?.includes(letter))
    assert.ok(!message.text?.includes('Dear ') && !message.text?.includes('Merry Christmas,'))
    assert.ok(message.html && message.html.includes('<html lang="' + letterLanguage + '">'))
    assert.ok(message.html.includes('dir="auto"') && message.html.includes('translate="no"'))
    assert.ok(message.html.includes('Other &lt;AI&gt;') && message.html.includes('&lt;title&gt;'))
    assert.ok(!message.html.includes('opencollective.com'))
    assert.equal(message.attachments.length,2)
  }
})
