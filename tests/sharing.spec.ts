import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { dictionaries, languageCodes, site } from '../src/lang'
import { giftLink } from '../src/exchange'
import type { Gift } from '../src/types'

const gift: Gift = {
  language: 'en', recipient: 'private-recipient', sender: 'private-sender',
  title: 'private-title', letter: 'private-letter', reason: 'private-reason',
  instructions: ['private-step'], currency: 'JPY', budget: 12345, spent: 6432, art: 'ticket',
}
const btn = (page: Page, name: string) => page.getByRole('button',{ name, exact: true })
const privateData = /private-|12[.,]?345|6[.,]?432|JPY|#gift=|@example|data:image/
async function download(page: Page) {
  const next = page.waitForEvent('download')
  await btn(page,'Save image').click()
  const saved = await next
  expect(saved.suggestedFilename()).toBe('astra-christmas-card.png')
  return readFile(await saved.path())
}

test('an AI gift can be shared without its private link, title, ticket text, reply or receipt', async ({page}) => {
  const writes:string[] = []
  page.on('request', req => {
    if (req.url().startsWith('http') && (req.method() !== 'GET' || req.url().includes('private-'))) writes.push(req.url())
  })
  // Intercept the platform boundary. Never open an actual share target in tests.
  await page.addInitScript(() => {
    let clipboard = ''
    Object.defineProperty(navigator,'clipboard',{value:{
      writeText:async (text:string)=>{clipboard = text},readText:async ()=>clipboard,
    }})
    Object.defineProperty(navigator,'canShare',{value:()=>true})
    Object.defineProperty(navigator,'share',{value:async ({files,...data}:ShareData)=>{
      const file = files![0]
      const hash = await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
      const digest = Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
      document.body.dataset.share = JSON.stringify({...data,digest,filename:file.name,files:files!.length})
    }})
  })
  const link = new URL(giftLink(gift)!)
  await page.goto('./'+link.search+link.hash)
  await btn(page,'Unwrap my gift').click()
  await page.locator('.reply summary').click()
  await page.locator('.reply textarea').fill('private-reply')
  await btn(page,'Share card').click()
  const caption = page.locator('#card-caption')
  const name = page.locator('#card-name')
  const image = page.locator('.card-preview img')
  await expect(image).toBeVisible()
  await expect(name).toHaveValue('')
  await expect(page.locator('#card-budget')).not.toBeChecked()
  await expect(page.locator('#card-photo')).toHaveCount(0)
  await expect(page.locator('.preview')).not.toContainText(privateData)
  expect(await image.getAttribute('alt')).not.toMatch(privateData)
  expect(await caption.inputValue()).not.toMatch(privateData)
  const original = await download(page)
  await btn(page,'Use original title').click()
  await expect(caption).toHaveValue(/private-title/)
  await btn(page,'Reset').click()
  await expect(caption).not.toHaveValue(privateData)
  await name.fill('#gift=private-link')
  await expect(btn(page,'Save image')).toBeDisabled()
  await expect(btn(page,'Copy caption and link')).toBeDisabled()
  await expect(page.getByRole('alert')).toHaveText(dictionaries.en.cardNameError)
  await name.fill('The little compass')
  await page.check('#card-budget')
  await expect(image).toHaveAttribute('alt', /12,345 JPY/)
  await expect(caption).toHaveValue(/12,345 JPY/)
  await page.uncheck('#card-budget')
  await expect(image).toHaveAttribute('alt',/The little compass/)
  await expect(caption).not.toHaveValue(privateData)
  await btn(page,'Copy caption and link').click()
  const copied = await page.evaluate(()=>navigator.clipboard.readText())
  expect(copied).toBe(await caption.inputValue())
  expect(copied).toContain('The little compass')
  expect(copied.endsWith(site+'?lang=en&invite=1')).toBeTruthy()
  const chosen = await download(page)
  expect(chosen.equals(original)).toBeFalsy()
  await expect(page.locator('body')).not.toHaveAttribute('data-share',/.+/)
  await btn(page,'Share').click()
  await expect(page.locator('body')).toHaveAttribute('data-share',/astra-christmas-card.png/)
  const payload = JSON.parse((await page.locator('body').getAttribute('data-share'))!)
  expect(payload).toEqual({text:copied,title:dictionaries.en.title,files:1,filename:'astra-christmas-card.png',
    digest:createHash('sha256').update(chosen).digest('hex')})
  await btn(page,'Back').click()
  await expect(page.locator('.reply textarea')).toHaveValue('private-reply')
  await btn(page,'Share card').click()
  await expect(name).toHaveValue('')
  expect((await download(page)).equals(original)).toBeTruthy()
  expect(writes).toEqual([])
})

test('custom photos are opt-in and removing one restores the exact safe image', async ({page}) => {
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'canShare',{value:undefined})
    Object.defineProperty(navigator,'clipboard',{value:undefined})
  })
  const open = async (item:Gift) => {
    await page.goto('./?lang=en&import=1')
    await page.locator('input[type=file]').first().setInputFiles({
      name:'santa.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(item)),
    })
    await btn(page,'Add to my mailbox').click()
    await btn(page,'Unwrap my gift').click()
    await btn(page,'Share card').click()
  }
  await open(gift)
  const safe = await download(page)
  const photo = 'data:image/webp;base64,' + (await readFile('public/art/token-3.webp')).toString('base64')
  await open({...gift, title:'A different secret', budget:500, spent:47, currency:'EUR', art:'station', photo})
  await expect(page.locator('#card-photo')).not.toBeChecked()
  expect((await download(page)).equals(safe)).toBeTruthy()
  await page.check('#card-photo')
  expect((await download(page)).equals(safe)).toBeFalsy()
  await page.uncheck('#card-photo')
  await page.check('#card-photo')
  await page.uncheck('#card-photo')
  expect((await download(page)).equals(safe)).toBeTruthy()
  await expect(btn(page,'Share')).toHaveCount(0)
  await btn(page,'Copy caption and link').click()
  const area = page.locator('#card-caption')
  await expect(area).toBeFocused()
  expect(await area.evaluate((el:HTMLTextAreaElement)=>el.value.slice(el.selectionStart,el.selectionEnd))).toBe(await area.inputValue())
})

test('each localized share caption leads to a fresh invitation and reveals no virtual cost', async ({page})=>{
  for (const lang of languageCodes) {
    const t = dictionaries[lang]
    await page.goto('./?lang='+lang+'&invite=1')
    await page.locator('.add-note summary').click()
    await page.fill('#note','private-note: whistling together')
    await btn(page,t.tryLocal).click()
    await btn(page,t.openGift).click()
    await btn(page,t.share).click()
    const caption = page.locator('#card-caption')
    await expect(page.locator('.card-preview img')).toBeVisible()
    const before = await caption.inputValue()
    expect(before).not.toMatch(/private-|#gift=|\d+ (?:USD|CNY|JPY|EUR)|\d+円|\d+ 元/)
    expect(before).toContain(t.cardQuestion)
    expect(before.split('\n').at(-1)).toEqual(site+'?lang='+lang+'&invite=1')
    await page.check('#card-budget')
    await expect(caption).toHaveValue(new RegExp(t.budget))
    expect(await caption.inputValue()).toContain(t.cardBudgetQuestion)
    expect(await caption.inputValue()).not.toContain(t.spent)
    expect(await page.locator('.sheet-scroll').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2)
    await page.uncheck('#card-budget')
    await expect(caption).toHaveValue(before)
  }
})
