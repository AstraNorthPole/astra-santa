import { test, expect } from '@playwright/test'
import { dictionaries, languageCodes } from '../src/lang'
import { tipsEnabled } from '../src/tips'

const checkout = 'https://opencollective.com/astra-santa/contribute/support-north-pole-post-108629/checkout'

test('only an opened letter can offer voluntary one-time support', async ({ page, context }, info) => {
  const enabled = tipsEnabled || info.config.metadata.tipsPreview === true
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const links = page.locator('a[href*="opencollective.com"]')
  const requests: { url: string, method: string, referrer?: string }[] = []

  // Always intercept the external destination. Tests never visit a payment provider.
  await context.route('https://opencollective.com/**', async route => {
    const request = route.request()
    requests.push({ url: request.url(), method: request.method(), referrer: request.headers().referer })
    await route.fulfill({ contentType: 'text/html', body: '<title>Test destination</title>' })
  })

  // A URL shared by a third party cannot turn on a disabled payment link.
  await page.goto('./?tips=1&mode=tips-preview&lang=en')
  for (const lang of languageCodes) {
    const d = dictionaries[lang]
    await page.locator('.languages select').selectOption(lang)
    await expect(links).toHaveCount(0)
    await page.locator('.story').click()
    await expect(button(d.openStory)).toBeVisible()
    await expect(links).toHaveCount(0)
    await button(d.openStory).click()
    await expect(page.locator('.letter-body')).toBeVisible()
    await expect(links).toHaveCount(enabled ? 1 : 0)
    await expect(page.locator('.post-support')).toHaveCount(enabled ? 1 : 0)
    if (enabled) {
      await expect(page.locator('#tip-purpose')).toHaveText(d.tipPurpose)
      await expect(page.locator('#tip-note')).toHaveText(d.tipNote)
      await expect(links).toHaveText(d.tip)
      await expect(links).toHaveAccessibleName(d.tipLabel)
      await expect(links).toHaveAccessibleDescription(`${d.tipPurpose} ${d.tipNote}`)
      await expect(links).toHaveAttribute('href', checkout)
      await expect(links).toHaveAttribute('target', '_blank')
      await expect(links).toHaveAttribute('rel', 'noopener noreferrer')
      await expect(links).toHaveAttribute('referrerpolicy', 'no-referrer')
      await links.scrollIntoViewIfNeeded()
      await expect(links).toBeInViewport()
    }
    await button(d.details).click()
    await expect(page.locator('.receipt')).toBeVisible()
    await expect(links).toHaveCount(0)
    await expect(page.locator('.post-support')).toHaveCount(0)
    await button(d.close).click()
  }
  expect(requests).toEqual([])

  await page.locator('.languages select').selectOption('en')
  await button('Invite my AI').click()
  await page.locator('summary').click()
  await page.getByLabel('Nickname').fill('Robin')
  await page.locator('#note').fill('A private Christmas memory')
  await expect(links).toHaveCount(0)
  await button('Try a gift from Astra’s collection').click()
  await button('Unwrap my gift').click()
  await expect(page.locator('.letter-body')).toContainText('A private Christmas memory')
  await expect(links).toHaveCount(enabled ? 1 : 0)
  expect(requests).toEqual([])
  if (enabled) {
    const opened = context.waitForEvent('page')
    await links.click()
    const tab = await opened
    await expect(tab).toHaveTitle('Test destination')
    expect(await tab.evaluate(() => window.opener === null && document.referrer === '')).toBe(true)
    expect(requests).toEqual([{ url: checkout, method: 'GET', referrer: undefined }])
    await tab.close()
    await expect(page.locator('.letter-body')).toContainText('A private Christmas memory')
  }
})
