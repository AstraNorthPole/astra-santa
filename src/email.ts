import { contentLang, dictionaries, htmlLang, translator, validLang } from './lang.ts'
import { money, shortDate, type Budget, type Mail } from './types.ts'

function safe(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;').replaceAll('\n','<br>')
}

function base64(text: string) {
  const bytes = new TextEncoder().encode(text)
  let raw = ''
  for (let i = 0; i < bytes.length; i += 2048) raw += String.fromCharCode(...bytes.subarray(i, i + 2048))
  return btoa(raw)
}
const lines = (b64: string) => b64.match(/.{1,76}/g)?.join('\r\n') ?? ''

function encodedSubject(text: string) {
  const words: string[] = []
  let buf = ''
  for (const ch of text) {
    if (base64(buf + ch).length > 56) {
      words.push(buf)
      buf = ''
    }
    buf += ch
  }
  words.push(buf)
  return words.map(part => '=?UTF-8?B?' + base64(part) + '?=').join('\r\n ')
}

// An offline, received-message document. No mailbox addresses, remote pixels
// or sending credentials are involved. All images are MIME parts.
export function makeEmail(mail: Mail, wrappingJpeg: string, giftJpeg: string) {
  const written = contentLang(mail)
  const base = written.split('-')[0]
  const lang = validLang(base) ? base : mail.language
  const labels = htmlLang(lang)
  const t = translator(lang)
  const greeting = mail.letterLanguage ? '' : t('dear', mail.recipient)
  const sign = mail.letterLanguage ? mail.sender : t('merry') + '\n' + mail.sender
  const literal = (text: string) => '<bdi translate="no" dir="auto">' + safe(text) + '</bdi>'
  const [before, after] = dictionaries[lang].dear.split('{0}')
  function receiptLine(label: string, amount: Budget | null) {
    const value = amount === null ? t('priceless') : money(amount, lang, mail.currency)
    const html = typeof amount === 'number' ? literal(value) : safe(value)
    return { plain: label + ' · ' + value, html: safe(label) + ' · ' + html }
  }
  const budget = receiptLine(t('budget'), mail.budget)
  const used = receiptLine(t('spent'), mail.spent)
  // An offline .eml has no reply mailbox. Point back to the player's own chat.
  const reply = mail.source === 'import' ? t('replyEmail') : ''
  const serial = 'Nº ' + mail.serial + ' · ' + shortDate(mail.date, lang)
  const plain = [serial, greeting, mail.letter, sign, mail.title, t('why'), mail.reason, budget.plain, used.plain,
    t('howTo'), ...mail.instructions.map((v,i) => (i + 1) + '. ' + v), reply].filter(Boolean).join('\n\n')
  const img = (cid: string, alt: string) =>
    '<img width="440" style="display:block;margin:18px auto;width:100%;max-width:440px;border-radius:6px" src="cid:' + cid + '@santa.invalid" alt="' + safe(alt) + '">'
  const html = [
    '<!doctype html><html lang="' + written + '"><head><meta charset="utf-8"></head><body lang="' + written + '" translate="yes" style="margin:0;background:#0b1b32;padding:20px 8px">',
    '<div style="max-width:542px;margin:auto;background:#fff7e6;color:#392e32;padding:24px;font:17px/1.7 Georgia,serif;overflow-wrap:anywhere">',
    '<div lang="en" translate="no" style="text-align:center;color:#912735;letter-spacing:3px;font:14px Arial">NORTH POLE POST</div>',
    '<p lang="' + labels + '" style="text-align:center;font-size:13px">' + safe(serial) + '</p>',
    img('wrapped', t('wrap')),
    greeting ? '<p>' + safe(before) + literal(mail.recipient) + safe(after) + '</p>' : '',
    '<p dir="auto">' + safe(mail.letter) + '</p>',
    '<p style="text-align:right;color:#982731">' + (greeting ? safe(t('merry')) + '<br>' : '') + literal(mail.sender) + '</p>',
    '<h2 dir="auto" style="color:#982731;text-align:center">' + safe(mail.title) + '</h2>',
    img('unwrapped',mail.title),
    '<h3 lang="' + labels + '">' + safe(t('why')) + '</h3><p dir="auto">' + safe(mail.reason) + '</p>',
    '<p lang="' + labels + '" style="font-size:14px">' + budget.html + '<br>' + used.html + '</p>',
    '<h3 lang="' + labels + '">' + safe(t('howTo')) + '</h3><ol dir="auto">',
    ...mail.instructions.map(step => '<li dir="auto">' + safe(step) + '</li>'),
    '</ol>',
    reply ? '<p lang="' + labels + '" style="font-size:14px;color:#754330">' + safe(reply) + '</p>' : '',
    '</div></body></html>',
  ].join('')
  const part = (id: string, data: string) => {
    if (!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(data)) throw Error(t('errImage'))
    return [
      '--north-parts', 'Content-Type: image/jpeg; name="' + id + '.jpg"',
      'Content-Disposition: inline; filename="' + id + '.jpg"',
      'Content-ID: <' + id + '@santa.invalid>', 'Content-Transfer-Encoding: base64',
      '', lines(data.slice(data.indexOf(',') + 1)),
    ]
  }
  return [
    'From: North Pole Post <letter@santa.invalid>',
    'Date: ' + new Date(mail.date).toUTCString(),
    'Subject: ' + encodedSubject(t('emlSubject', mail.sender)),
    'MIME-Version: 1.0', 'Content-Language: ' + written, 'Content-Type: multipart/alternative; boundary="north-letter"', '',
    '--north-letter', 'Content-Type: text/plain; charset=utf-8', 'Content-Language: ' + written, 'Content-Transfer-Encoding: base64', '', lines(base64(plain)),
    '--north-letter', 'Content-Type: multipart/related; boundary="north-parts"', '',
    '--north-parts', 'Content-Type: text/html; charset=utf-8', 'Content-Language: ' + written, 'Content-Transfer-Encoding: base64', '', lines(base64(html)),
    ...part('wrapped',wrappingJpeg), ...part('unwrapped',giftJpeg),
    '--north-parts--', '--north-letter--','',
  ].join('\r\n')
}
