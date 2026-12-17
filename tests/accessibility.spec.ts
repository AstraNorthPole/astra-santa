import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

test('the invitation, letters, reply and guide have no automated accessibility violations', async ({ page }) => {
  test.setTimeout(120_000)
  const check = async (name: string) => {
    await page.evaluate(() => document.fonts.ready)
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    const issues = result.violations.map(({ id, nodes }) => ({
      id, targets: nodes.map(node => node.target),
    }))
    expect.soft(issues, name).toEqual([])
  }
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await page.goto('./')
  await expect(page.locator('h1')).toHaveAccessibleName('Astra’s Christmas Gift')
  await check('front page')
  await click('Invite my AI')
  await click('Christmas email')
  await check('Christmas delivery')
  await click('Get my prompt')
  await check('invitation')
  await click('Close')
  await page.locator('.story').click()
  await check('unopened parcel')
  await click('Unwrap the first gift')
  await expect(page.locator('.letter-body')).toBeVisible()
  await check('opened letter')
  await expect(page.locator('.reply')).toHaveCount(0)
  await click('Close')
  await click('Invite my AI')
  await click('In our chat')
  await click('Try a gift from Astra’s collection')
  await click('Unwrap my gift')
  await page.locator('.reply summary').click()
  await page.locator('.reply textarea').fill('Thank you for the little light.')
  await check('optional reply')
  await click('Gift guide')
  await check('personal choice and budget')
})
