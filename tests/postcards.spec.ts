import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

test('fictional postcards open matching prompts without sending any visitor data', async ({page}) => {
  const hosts = new Set<string>()
  page.on('request', request => hosts.add(new URL(request.url()).host))
  await page.goto('./postcards/#june')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Three clues for Santa')
  const base = new URL(page.url())
  const articles = page.getByRole('article')
  await expect(articles).toHaveCount(3)
  for (const [index, name] of ['Kit', 'June', 'Noa'].entries()) {
    const card = articles.nth(index)
    await expect(card).toHaveAttribute('id', name.toLowerCase())
    await expect(card.getByRole('heading')).toHaveText(name)
    const image = card.getByRole('img')
    await image.evaluate((el: HTMLImageElement) => el.decode())
    expect(await image.evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight])).toEqual([1000,1500])
    const asset = name.toLowerCase()+'.jpg'
    await expect(image).toHaveAttribute('src', asset)
    const save = card.getByRole('link', { name: 'Save postcard for '+name })
    await expect(save).toHaveAttribute('href', asset)
    await expect(save).toHaveAttribute('download', 'Astra-'+name+'.jpg')
    await expect(card.getByRole('link', { name: 'Try '+name+'’s clue' })).toHaveAttribute('href',
      'https://astranorthpole-astra-santa.static.hf.space/index.html#prompt-en-'+(index+1)+'00')
  }
  await expect(page.getByRole('link', { name: /Open a story/ })).toHaveAttribute('href','https://astranorthpole.itch.io/astras-christmas-gift')
  await expect(page.getByRole('link', { name: /Make a prompt on Hugging Face/ })).toHaveAttribute('href','https://huggingface.co/spaces/AstraNorthPole/astra-santa')
  expect([...hosts]).toEqual([base.host])
  expect(await page.locator('script,iframe,form').count()).toBe(0)
  expect(await page.locator('body').innerText()).not.toMatch(/000001|#gift=|@gmail|@outlook/i)
  await page.evaluate(() => document.fonts.ready)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  const result = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
  expect(result.violations.map(v => ({rule:v.id, nodes:v.nodes.map(n=>n.target)}))).toEqual([])
  await page.getByRole('link',{name:/Invite my AI/}).click()
  await expect(page).toHaveURL(new URL('../?invite=1',base).href)
  await expect(page.getByRole('dialog', {name:'Invite your AI to be Santa'})).toBeVisible()
})
