import { test, expect, type Page, type Download } from '@playwright/test'
import { simpleParser } from 'mailparser'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import jsQR from 'jsqr'
import { site, dictionaries, languageCodes } from '../src/lang'
import { unpack } from '../src/exchange'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const close = (page: Page) => button(page,'Close').click()
const body = (page: Page) => page.locator('.letter-body')
const pages = new WeakMap<Page, string[]>()
const example = {
  recipient: 'Rowan', sender: 'My AI', budget:500, spent:112,
  title:'A compass for Saturday', letter:'You always keep Saturdays free to get lost.\n\nI left this compass a little off course.',
  reason:'You take the long way home.',instructions:['Take a walk.','Let a new street choose you.'], art:'token-2',
}
async function fill(page: Page) {
  for (const key of ['recipient','sender','title','letter','reason','spent'] as const) {
    await page.locator('#'+key).fill(String(example[key]))
  }
  await page.locator('#instructions').fill(example.instructions.join('\n'))
  await page.locator('#art').selectOption(example.art)
}
async function fileData(download: Download) {
  return readFile(await download.path())
}
async function downloadWith(page: Page, label: string) {
  const next = page.waitForEvent('download')
  await button(page,label).click()
  return fileData(await next)
}
async function openLocal(page: Page) {
  await page.goto('./')
  await button(page,'Invite my AI').click()
  await page.locator('summary').click()
  await page.getByLabel('Nickname').fill('Pip')
  await button(page,'A little rest').click()
  await page.locator('#note').fill('It was a long December.')
  await button(page,'Try a gift from Astra’s collection').click()
  await expect(page.locator('.parcel')).toBeVisible()
}
async function layout(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBeTruthy()
  const modal = page.locator('.sheet-scroll')
  if (await modal.count()) {
    const dimensions = await modal.evaluate(el=>[el.scrollWidth,el.clientWidth])
    expect(dimensions[0]).toBeLessThanOrEqual(dimensions[1]+2)
  }
}
test.beforeEach(async ({ page }) => {
  pages.set(page,[])
  page.on('pageerror',e => pages.get(page)?.push(e.message))
  page.on('request',req => {
    const url = new URL(req.url())
    if (url.protocol.startsWith('http') && req.method() !== 'GET') pages.get(page)?.push('Unexpected network write')
    if (url.protocol.startsWith('http') && (url.href.includes('Rowan') || url.href.includes('December.'))) pages.get(page)?.push('Personal data in request')
  })
})
test.afterEach(async ({page}) => { expect(pages.get(page)).toEqual([]) })

test('AI fills out the workshop, then an isolated recipient opens the exact link', async ({ page,browser,baseURL }) => {
  await page.goto('./?studio=1&lang=en&budget=500')
  await fill(page)
  await button(page,'Wrap this gift').click()
  const url = new URL(await page.locator('#gift-link').inputValue())
  expect(url.href.startsWith(site)).toBeTruthy()
  expect(url.href).not.toContain('Rowan')
  expect(unpack(url.href,'en').title).toEqual(example.title)
  const recipient = await browser.newPage({ baseURL, reducedMotion:'reduce' })
  try {
    const requested:string[]=[]
    recipient.on('request', req=> { if(req.url().startsWith('http')) requested.push(req.url()) })
    await recipient.goto('./'+url.search+url.hash)
    await expect(recipient.locator('.parcel')).toContainText('Rowan')
    await expect(recipient.locator('body')).not.toContainText(example.title)
    await button(recipient,'Unwrap my gift').click()
    await expect(body(recipient)).toContainText('Saturdays')
    expect(recipient.url()).not.toContain('#gift=')
    expect(requested.every(s=>!s.includes('Rowan') && !s.includes('gift=') && !s.includes('Saturdays'))).toBeTruthy()
    await button(recipient,'Gift guide').click()
    await expect(recipient.locator('.manual')).toContainText(example.reason)
    await expect(recipient.locator('.manual')).toContainText('112 CNY')
    await close(recipient)
    await recipient.reload()
    await button(recipient,'My mailbox').click()
    await expect(recipient.locator('.letter-row')).toContainText(example.title)
    await button(page, 'Back').click()
    await expect(page.locator('#title')).toHaveValue(example.title)
    await close(page)
    await button(page,'My mailbox').click()
    await expect(page.locator('.empty')).toBeVisible()
  } finally { await recipient.close() }
})

test('Christmas prompt has exact time and requires direct approval for email and scheduling', async ({page}) => {
  await page.goto('./')
  await button(page,'Invite my AI').click()
  await button(page,'Unlimited').click()
  await button(page,'Christmas email').click()
  await page.getByLabel('Delivery time').fill('07:20')
  await expect(page.locator('.timing')).toContainText('Asia/Shanghai')
  await expect(page.locator('input[type=email]')).toHaveCount(0)
  await button(page,'Get my prompt').click()
  const value = await page.locator('#ai-prompt').inputValue()
  expect(value).toContain('12-25 07:20 Asia/Shanghai')
  expect(value).toContain('12-24T23:20:00Z')
  expect(value).toContain('not permission to schedule or send')
  expect(value).toContain('budget=unlimited')
  await button(page,'Copy prompt').click()
  await expect(page.locator('.prompt')).toContainText(/Copied|Text selected/)
  const invitation = await downloadWith(page, 'Download prompt (.txt)')
  expect(invitation.toString('utf8')).toBe(value)
  await button(page,'Back').click()
  await expect(button(page,'Christmas email')).toHaveAttribute('aria-pressed','true')
  await button(page,'In our chat').click()
  await button(page,'Custom').click()
  await page.getByLabel('Custom amount in CNY').fill('a')
  await expect(button(page,'Get my prompt')).toBeDisabled()
  await page.getByLabel('Custom amount in CNY').fill('120')
  await button(page,'Email me').click()
  await button(page,'Get my prompt').click()
  expect(await page.locator('#ai-prompt').inputValue()).toContain('not permission to send')
})

test('an unopened gift persists, opens, earns a keepsake and can be erased', async ({page}) => {
  await openLocal(page)
  await page.reload()
  await page.locator('.nav-box').click()
  await expect(page.locator('.letter-row')).not.toContainText('Lamp')
  await expect(page.locator('.letter-row')).toContainText('Unopened')
  await page.locator('.letter-row').click()
  await button(page,'Unwrap my gift').click()
  await expect(body(page)).toContainText('long December')
  await page.getByRole('button',{name:/Make this my/}).click()
  await button(page,'Confirm').click()
  await expect(page.locator('.annual')).toBeVisible()
  await close(page)
  await button(page,'My mailbox').click()
  await button(page,'Yearly keepsakes').click()
  await expect(page.locator('.mail-list li')).toHaveCount(1)
  await page.locator('.delete-btn').click()
  await button(page,'Cancel').click()
  await page.locator('.delete-btn').click()
  await button(page,'Delete').click()
  await expect(page.locator('.empty')).toBeVisible()
  await page.reload()
  await button(page,'My mailbox').click()
  await expect(page.locator('.mail-list li')).toHaveCount(0)
})

test('photos travel in a file, import without spoilers, return in the email', async ({page}) => {
  await page.goto('./')
  await button(page,'For AI').click()
  await fill(page)
  await page.locator('#photo').setInputFiles('public/art/station.webp')
  await page.locator('#wrapping').setInputFiles('public/art/parcel.webp')
  await page.locator('#wrap-gift').click()
  await expect(page.locator('#gift-link')).toHaveCount(0)
  const data = await downloadWith(page,'Download gift file')
  const output = JSON.parse(data.toString())
  expect(output.photo).toContain('data:image/jpeg;base64,')
  expect(output.wrapping).toContain('data:image/jpeg;base64,')
  await close(page)
  await button(page,'Import a gift').click()
  await page.getByLabel('Gift file',{exact:true}).setInputFiles({name:'santa.json', mimeType:'application/json',buffer:data})
  await button(page,'Add to my mailbox').click()
  await expect(page.locator('.parcel')).not.toContainText(example.title)
  await button(page,'Unwrap my gift').click()
  await button(page,'Save email').click()
  const result = await downloadWith(page,'Download email')
  const mail = await simpleParser(result)
  expect(mail.subject).toContain('My AI')
  expect(mail.text).toContain('Saturdays')
  expect(mail.text).toContain('Let a new street choose you.')
  expect(mail.attachments.length).toBe(2)
  expect(mail.attachments[0].content.length).toBeGreaterThan(20000)
  expect(mail.attachments[0].content.equals(mail.attachments[1].content)).toBeFalsy()
})

test('the first gift is a sample and a poster QR only links to the public homepage', async ({page}) => {
  await page.goto('./')
  await page.locator('.story').click()
  await button(page,'Unwrap the first gift').click()
  await expect(body(page)).toContainText('stationmaster')
  await button(page,'Share card').click()
  const data = await downloadWith(page,'Save image')
  const { data:pixels,info } = await sharp(data).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  expect([info.width,info.height]).toEqual([1080,1440])
  const code = jsQR(new Uint8ClampedArray(pixels), info.width,info.height)
  expect(code?.data).toBe(site)
  await close(page)
  await button(page,'My mailbox').click()
  await expect(page.locator('.empty')).toBeVisible()
})

test('untrusted replies cannot become markup or remote images, malformed links are recoverable',async({page})=>{
  await page.goto('./#gift=invalid')
  const notice = page.getByRole('dialog')
  await expect(notice).toContainText('incomplete')
  await notice.getByRole('button', { name:'Import a gift' }).click()
  await page.locator('.paste-area textarea').fill('{"broken":1}')
  await button(page,'Add to my mailbox').click()
  await expect(page.getByRole('alert')).toContainText('budget')
  await page.locator('.paste-area textarea').fill(JSON.stringify({...example, photo:'https://invalid.invalid/asset'}))
  await button(page,'Add to my mailbox').click()
  await expect(page.getByRole('alert')).toContainText('PNG')
  await page.locator('.paste-area textarea').fill(JSON.stringify({...example, title:'<b>Snowball</b>', letter:'<img src="nowhere">',art:'ticket'}))
  await button(page,'Add to my mailbox').click()
  await button(page,'Unwrap my gift').click()
  await expect(body(page)).toContainText('<img src="nowhere">')
  await expect(page.locator('.letter-body img')).toHaveCount(0)
  await expect(page.locator('.polaroid img')).toHaveAttribute('src',/^data:image\/jpeg/)
  await layout(page)
})

test('changing the interface language preserves the original letter',async({page})=>{
  await openLocal(page)
  await button(page,'Unwrap my gift').click()
  await expect(body(page)).toHaveAttribute('lang','en')
  await close(page)
  await page.locator('.languages select').selectOption('zh')
  await page.goto('./')
  await expect(button(page,'我的信箱')).toBeVisible()
  await button(page,'我的信箱').click()
  await page.locator('.letter-row').click()
  await expect(body(page)).toContainText('Dear Pip')
  await expect(button(page,'礼物说明')).toBeVisible()
})

test('all four languages and controls fit the current viewport',async({page})=>{
  await page.goto('./')
  const select = page.locator('.languages select')
  await expect(select).toHaveValue('en')
  await expect(select.locator('option')).toHaveText(['English','Español','日本語','简体中文'])
  for (const lang of languageCodes){
    const d = dictionaries[lang]
    await select.selectOption(lang)
    await expect(page.getByRole('heading', {level:1})).toHaveAccessibleName(d.title)
    await layout(page)
    await button(page,d.primary).click()
    await button(page,d.christmas).click()
    await layout(page)
    await button(page,d.makePrompt).click()
    await layout(page)
    await button(page,d.close).click()
    await button(page,d.import).click()
    await layout(page)
    await button(page,d.close).click()
  }
})

test('native dialog supports keyboard escape and returns focus',async({page})=>{
  await page.goto('./')
  const trigger=button(page,'How it works')
  await trigger.focus()
  await trigger.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('a browser blocking storage can still receive, unwrap and back up a gift', async ({ page }) => {
  await page.addInitScript(() => {
    const blocked = () => { throw new DOMException('Storage blocked', 'SecurityError') }
    Object.defineProperty(window, 'indexedDB', { get: blocked })
    Object.defineProperty(window, 'localStorage', { get: blocked })
  })
  await openLocal(page)
  await expect(page.locator('.temporary')).toContainText('Download a copy')
  await button(page,'Unwrap my gift').click()
  const backup = await downloadWith(page,'Back up gift')
  expect(unpack(backup.toString(),'en').recipient).toBe('Pip')
  await close(page)
  await button(page,'My mailbox').click()
  await expect(page.locator('.mail-list li')).toHaveCount(1)
  await page.reload()
  await button(page,'My mailbox').click()
  await expect(page.locator('.empty')).toBeVisible()
})

test('an assistant without JavaScript can follow the plain HTML instructions', async ({ browser, baseURL }) => {
  const reader = await browser.newPage({ baseURL, javaScriptEnabled: false })
  try {
    await reader.goto('./?studio=1')
    await reader.getByRole('link', { name: 'workshop instructions' }).click()
    await expect(reader.getByRole('heading', { level: 1 })).toHaveText('Make a gift for one person.')
    await expect(reader.locator('main')).toContainText('permission for both scheduling and sending')
    await expect(reader.locator('main')).toContainText('request their authorization in the original conversation')
    const path = await reader.getByRole('link', { name: 'example', exact:true }).getAttribute('href')
    const file = await reader.goto(new URL(path!,reader.url()).href)
    expect(file?.ok()).toBeTruthy()
    expect(unpack(await file!.text(),'en').art).toBe('station')
  } finally { await reader.close() }
})

test('a text-only recipient can paste a fenced AI reply without seeing the gift early', async ({page}) => {
  await page.goto('./?lang=zh&import=1')
  const gift = { ...example, language:'zh', title:'周六的小指南针', recipient:'小雪', letter:'去试一条陌生的路吧。' }
  await page.locator('.paste-area textarea').fill('你有一封来信。\n\x60\x60\x60json\n' + JSON.stringify(gift) + '\n\x60\x60\x60')
  await button(page, dictionaries.zh.importButton).click()
  await expect(page.locator('.parcel')).toContainText(gift.recipient)
  await expect(page.locator('.parcel')).not.toContainText(gift.title)
  await button(page, dictionaries.zh.openGift).click()
  await expect(body(page)).toContainText(gift.letter)
  await expect(page.locator('#screen-title')).toHaveText(gift.title)
})

test('a reply is opt-in, copies only the reader’s words and stays out of exports and storage', async ({page}) => {
  const words = 'private-draft-marker · شكراً\nThat pause was my favourite part.'
  const writes: string[] = []
  page.on('request', request => {
    if (request.url().includes('private-draft-marker') || request.postData()?.includes('private-draft-marker')) writes.push(request.url())
  })
  await page.addInitScript(() => {
    let value = ''
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (text: string) => { value = text },
      readText: async () => value,
    } })
  })
  const reply = page.locator('.reply')
  const input = reply.locator('textarea')
  await page.goto('./?import=1&lang=en')
  await page.locator('.paste-area textarea').fill(JSON.stringify(example))
  await button(page,'Add to my mailbox').click()
  await expect(reply).toHaveCount(0)
  await button(page,'Unwrap my gift').click()
  await expect(reply.locator('summary')).toHaveText(dictionaries.en.reply)
  await expect(input).toBeHidden()
  await reply.locator('summary').click()
  await expect(input).toHaveAttribute('translate','no')
  await expect(input).toHaveAttribute('dir','auto')
  await input.fill('   ')
  await expect(button(page,dictionaries.en.copyReply)).toBeDisabled()
  await input.fill(words)
  await button(page,dictionaries.en.copyReply).click()
  await expect(reply.locator('button')).toHaveText(dictionaries.en.copied)
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(words)
  await input.fill(words + '!')
  await expect(reply.locator('button')).toHaveText(dictionaries.en.copyReply)
  await layout(page)
  await button(page,'Gift guide').click()
  await expect(reply).toBeHidden()
  await expect(page.locator('.receipt dd')).toHaveText(['500 CNY','112 CNY'])
  await button(page,'Your letter').click()
  await expect(input).toHaveValue(words + '!')
  const backup = (await downloadWith(page,'Back up gift')).toString()
  expect(backup).not.toContain('private-draft-marker')
  await button(page,'Save email').click()
  const message = await simpleParser(await downloadWith(page,'Download email'))
  for (const version of [message.text, message.html]) {
    expect(version).toContain(dictionaries.en.replyEmail)
    expect(version).not.toContain('private-draft-marker')
  }
  await button(page,'Back').click()
  await expect(input).toHaveValue(words + '!')
  await close(page)
  await button(page,'My mailbox').click()
  await page.locator('.letter-row').click()
  await expect(input).toHaveValue('')
  await expect(input).toBeHidden()
  const saved = await page.evaluate(async () => {
    const entries = JSON.stringify([localStorage,sessionStorage])
    return new Promise<string>((resolve, reject) => {
      const open = indexedDB.open('astra-santa-mail-v1')
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        const all = db.transaction('letters').objectStore('letters').getAll()
        all.onsuccess = () => { db.close(); resolve(entries + JSON.stringify(all.result)) }
        all.onerror = () => reject(all.error)
      }
    })
  })
  expect(saved).not.toContain('private-draft-marker')
  expect(page.url()).not.toContain('private-draft-marker')
  expect(writes).toEqual([])
})

test('all four languages allow a simpler local gift and manual copying without clipboard access', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {value: undefined}))
  for (const lang of languageCodes) {
    const d = dictionaries[lang]
    await page.goto('./?invite=1&lang=' + lang)
    const hint = page.locator('#budget-hint')
    await expect(hint).toHaveText(d.budgetChoice)
    await button(page,d.limitless).click()
    await expect(hint).toHaveText(d.budgetInfinite)
    await button(page,d.custom).click()
    const amount = page.locator('.custom input')
    await amount.fill('0')
    await expect(hint).toHaveText(d.budgetZero)
    await amount.fill('')
    await expect(button(page,d.tryLocal)).toBeDisabled()
    await amount.fill('500')
    await expect(hint).toHaveText(d.budgetChoice)
    await page.locator('.add-note summary').click()
    await button(page,d.connect).click()
    await page.locator('#note').fill('We used to whistle to each other.')
    await button(page,d.tryLocal).click()
    await button(page,d.openGift).click()
    await expect(page.locator('.wind')).toBeVisible()
    const reply = page.locator('.reply')
    await expect(reply.locator('summary')).toHaveText(d.replyLocal)
    await reply.locator('summary').click()
    await expect(reply).toContainText(d.replyLocalHelp)
    const input = reply.locator('textarea')
    await input.fill('One little song. 🎵')
    await button(page,d.copyReply).click()
    await expect(reply.getByRole('status')).toHaveText(d.selectAll)
    expect(await input.evaluate((el:HTMLTextAreaElement) => el.value.slice(el.selectionStart,el.selectionEnd))).toBe('One little song. 🎵')
    await layout(page)
    await button(page,d.details).click()
    await expect(page.locator('.receipt dd')).toHaveText([/500/,/89/])
    await layout(page)
  }
})

test('the two robins wait for the recipient to start each phrase', async ({page}) => {
  const gift = { ...example, language:'en', title:'A music box for two', art:'token-3' }
  const code = Buffer.from(JSON.stringify(gift),'utf8').toString('base64url')
  await page.goto('./?lang=en#gift=' + code)
  await button(page,'Unwrap my gift').click()
  await button(page,'Wind the music box').click()
  await expect(button(page,'Stop the music box')).toBeVisible()
  await expect(button(page,'Let the second robin sing')).toBeVisible({ timeout: 12_000 })
  await button(page,'Let the second robin sing').click()
  await expect(button(page,'Stop the music box')).toBeVisible()
  await expect(button(page,'Wind the music box')).toBeVisible({ timeout: 12_000 })
  await button(page,'Wind the music box').click()
  await button(page,'Stop the music box').click()
  await expect(button(page,'Wind the music box')).toBeVisible()
  await close(page)
  await expect(button(page,'Play music')).toHaveAttribute('aria-pressed','false')
})

test('music is opt-in and can be muted again', async ({page}) => {
  const tracks: string[] = []
  page.on('request', request => {
    if (request.url().includes('/audio/')) tracks.push(request.url())
  })
  await page.goto('./')
  await expect(button(page,'Play music')).toHaveAttribute('aria-pressed','false')
  expect(tracks).toHaveLength(0)
  await button(page,'Play music').click()
  await expect(button(page,'Mute music')).toHaveAttribute('aria-pressed','true')
  await button(page,'Mute music').click()
  await expect(button(page,'Play music')).toHaveAttribute('aria-pressed','false')
})
