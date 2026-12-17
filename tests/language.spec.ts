import { test, expect, type Page } from '@playwright/test'
import { simpleParser } from 'mailparser'
import { readFile } from 'node:fs/promises'
import { unpack } from '../src/exchange'
import { dictionaries, languageCodes } from '../src/lang'

const button = (p: Page, name: string) => p.getByRole('button', {name, exact:true})
const letter = {
  language: 'en', letterLanguage: 'ar', recipient: 'Luna', sender: 'Codex',
  budget: 500, spent: 112, title: 'مصباح على الرصيف',
  letter: 'يا قمر،\n\nتركت لك ضوءًا في المحطة الأخيرة.\n\nعيد ميلاد مجيد!',
  reason: 'لأنك تحب السفر في الشتاء.', instructions: ['أضئ المصباح.', 'افتح النافذة.'],
}
async function file(page: Page, label: string) {
  const next = page.waitForEvent('download')
  await button(page,label).click()
  return readFile(await (await next).path())
}

test('four interfaces accept an independent letter preference and protect the prompt during translation', async ({page}) => {
  await page.goto('./')
  const picker = page.locator('.languages select')
  await expect(picker.locator('option')).toHaveCount(4)
  for (const lang of languageCodes) {
    const d = dictionaries[lang]
    await picker.selectOption(lang)
    await button(page,d.primary).click()
    const currency = { en:'USD', es:'EUR', ja:'JPY', zh:'CNY' }[lang]
    await expect(page.locator('#currency')).toHaveValue(currency)
    await page.locator('summary').click()
    const preference = page.locator('#preferred-language')
    await preference.fill('Português do Brasil')
    await button(page,d.makePrompt).click()
    const prompt = page.locator('#ai-prompt')
    await expect(prompt).toHaveAttribute('translate','no')
    const value = await prompt.inputValue()
    expect(value).toContain('"preferredLanguage":"Português do Brasil"')
    expect(value).toContain('"currency":"' + currency + '"')
    expect(value).toContain('letterLanguage')
    expect(value).not.toContain('opencollective')
    expect(value).not.toContain('Codex')
    expect((await file(page,d.savePrompt)).toString()).toBe(value)
    await button(page,d.back).click()
    await expect(preference).toHaveValue('Português do Brasil')
    await preference.clear()
    await button(page,d.close).click()
  }
})

test('a Codex workshop gift opens in Arabic inside the English UI and retains its language across backup and email', async ({page}) => {
  const requests: string[] = []
  page.on('request', request => {
    if (request.url().startsWith('http')) requests.push(request.url())
  })
  await page.goto('./?lang=en&studio=1&budget=500')
  for (const field of ['title','sender','recipient','reason','letter','spent'] as const) {
    await page.locator('#'+field).fill(String(letter[field]))
  }
  await page.locator('#instructions').fill(letter.instructions.join('\n'))
  const code = page.locator('#letterLanguage')
  await code.fill('not a tag')
  await expect(page.locator('#wrap-gift')).toBeDisabled()
  await code.fill(letter.letterLanguage)
  await expect(page.locator('#letter')).toHaveAttribute('lang','ar')
  await page.locator('#wrap-gift').click()
  const result = page.locator('#gift-link')
  await expect(result).toHaveAttribute('translate','no')
  const link = await result.inputValue()
  expect(unpack(link,'en').letterLanguage).toBe('ar')
  await button(page,'Close').click()
  await button(page,'Import a gift').click()
  const paste = page.locator('.paste-area textarea')
  await expect(paste).toHaveAttribute('translate','no')
  await paste.fill('Your Christmas post has arrived. [Unwrap it](' + link + ')')
  await button(page,'Add to my mailbox').click()
  await expect(page.locator('.parcel')).not.toContainText(letter.title)
  await expect(page.locator('.parcel h2 bdi')).toHaveAttribute('translate','no')
  await button(page,'Unwrap my gift').click()
  await expect(page.locator('html')).toHaveAttribute('lang','en')
  const body = page.locator('.letter-body')
  await expect(body).toHaveAttribute('lang','ar')
  await expect(body).toHaveCSS('direction','rtl')
  await expect(body).toContainText(letter.letter)
  await expect(body).not.toContainText('Dear Luna')
  await expect(body.locator('.sign bdi')).toHaveAttribute('translate','no')
  await expect(page.locator('#screen-title')).toHaveAttribute('lang','ar')
  await button(page,'Gift guide').click()
  await expect(page.locator('.manual ol')).toHaveAttribute('lang','ar')
  await expect(page.locator('.manual li').first()).toHaveCSS('direction','rtl')
  const saved = await file(page,'Back up gift')
  expect(unpack(saved.toString(),'en').letterLanguage).toBe('ar')
  await button(page,'Save email').click()
  const mail = await simpleParser(await file(page,'Download email'))
  expect(mail.headers.get('content-language')).toBe('ar')
  expect(mail.text).toContain(letter.letter)
  expect(mail.text).not.toContain('Merry Christmas,')
  expect(mail.html).toContain('lang="ar"')
  await button(page,'Close').click()
  await page.reload()
  await button(page,'My mailbox').click()
  await expect(page.locator('.letter-row strong')).toHaveAttribute('lang','ar')
  expect(requests.some(url => url.includes('Luna') || url.includes('gift=') || url.includes('opencollective.com'))).toBe(false)
})

test('old and multilingual gift links work when only the fragment changes in an open tab', async ({page}) => {
  const link = (gift: object) => './?lang=en#gift=' + Buffer.from(JSON.stringify(gift)).toString('base64url')
  const legacy = { ...letter, letterLanguage:undefined, title:'A snow globe', letter:'A light at the last station.' }
  await page.goto('./?lang=en')
  await expect(page.locator('.write-btn')).toBeVisible()
  await page.goto(link(legacy))
  await expect(page.locator('.parcel')).not.toContainText(legacy.title)
  await button(page,'Unwrap my gift').click()
  await expect(page.locator('.letter-body')).toContainText('Dear Luna,')
  await button(page,'Close').click()
  await page.goto('./?lang=en#gift=invalid')
  await expect(page.getByRole('dialog')).toContainText('incomplete')
  await page.goto(link(letter))
  await button(page,'Unwrap my gift').click()
  await expect(page.locator('.letter-body')).toHaveAttribute('lang','ar')
  await expect(page.locator('.letter-body')).not.toContainText('Dear Luna,')
  await button(page,'Close').click()
  await button(page,'My mailbox').click()
  await expect(page.locator('.letter-row')).toHaveCount(2)
})

test('translated button labels still allow copying, file import and an original-language email', async ({page}) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(() => {
    let copied = ''
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (text: string) => { copied = text },
      readText: async () => copied,
    } })
  })
  // Model the text-node replacement used by in-page translators. No translation
  // service, real clipboard or personal content is involved.
  async function translate() {
    await page.locator('dialog[open]').evaluate(dialog => {
      const walker = document.createTreeWalker(dialog, NodeFilter.SHOW_TEXT)
      const nodes: Node[] = []
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement
        if (el?.translate && !el.closest('textarea, option, svg, font') && n.textContent?.trim()) nodes.push(n)
      }
      for (const n of nodes) {
        const wrapper = document.createElement('font')
        wrapper.textContent = '☆' + n.textContent
        n.parentNode!.replaceChild(wrapper,n)
      }
    })
  }
  await page.goto('./?lang=en&invite=1')
  await page.locator('.add-note summary').click()
  await page.locator('#note').fill('only-in-the-original')
  await button(page,'Get my prompt').click()
  const prompt = await page.locator('#ai-prompt').inputValue()
  expect(prompt).toContain('only-in-the-original')
  const review = page.locator('.prompt-review')
  await expect(review.locator('div')).toHaveCount(0)
  await review.locator('summary').click()
  await expect(review).toContainText('Secret Santa')
  await expect(review).not.toContainText('only-in-the-original')
  await translate()
  await expect(review.locator('div')).toContainText('☆')
  await review.locator('summary').click()
  await expect(review.locator('div')).toHaveCount(0)
  await page.locator('.prompt .primary').click()
  await expect(page.locator('.prompt .primary')).toHaveText(dictionaries.en.copied)
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(prompt)
  await page.locator('.prompt .secondary').click()
  await translate()
  await page.locator('.import input[type=file]').first().setInputFiles({
    name:'santa.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(letter)),
  })
  await expect(page.locator('.choose-file')).toHaveText(dictionaries.en.hasFile)
  await page.locator('.import .primary').click()
  await page.locator('.parcel .write-btn').click()
  await page.locator('.letter-body').waitFor()
  await translate()
  await expect(page.locator('.letter-body')).toContainText('☆')
  await expect(page.locator('.sign bdi')).toHaveText('Codex')
  await page.locator('.reply summary').click()
  const response = 'شكراً على الرسالة.\nI like the lamp.'
  await page.locator('.reply textarea').fill(response)
  await translate()
  await page.locator('.reply button').click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(response)
  await page.locator('.letter-actions .secondary').click()
  await translate()
  const next = page.waitForEvent('download')
  await page.locator('.export .primary').click()
  const saved = await simpleParser(await readFile(await (await next).path()))
  expect(saved.text).toContain(letter.letter)
  expect(saved.text).not.toContain('I like the lamp.')
  expect(saved.text).not.toContain('☆')
  await expect(page.locator('.export .primary')).toBeEnabled()
  expect(errors).toEqual([])
})
