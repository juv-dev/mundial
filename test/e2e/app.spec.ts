import { expect, test, type Page } from '@playwright/test'

const finishedMatch = {
  id: 'G-A-1',
  stage: 'group',
  group_name: 'A',
  label: null,
  home_code: 'MEX',
  away_code: 'RSA',
  home_slot: null,
  away_slot: null,
  home_score: 2,
  away_score: 1,
  home_pens: null,
  away_pens: null,
  status: 'finished',
  kickoff: '2026-06-11T19:00:00Z',
  matchday: 1,
  updated_at: '2026-06-11T21:00:00Z',
}

async function mockSupabase(page: Page) {
  await page.route('**/rest/v1/matches*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify([finishedMatch]),
    }),
  )
}

test.describe('mundial app', () => {
  test.beforeEach(async ({ page }) => {
    await mockSupabase(page)
  })

  test('should ask who is playing and remember the participant', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: '¿Quién juega?' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeDisabled()

    await page.getByPlaceholder('Tu nombre').fill('  Ana ')
    await page.getByRole('button', { name: 'Entrar' }).click()

    await expect(page.getByRole('heading', { name: '¿Quién juega?' })).toBeHidden()
    await expect(page.getByText('Ana', { exact: true })).toBeVisible()

    await page.reload()
    await expect(page.getByRole('heading', { name: '¿Quién juega?' })).toBeHidden()
    await expect(page.getByText('Ana', { exact: true })).toBeVisible()
  })

  test('should list the groups and switch between them', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('mundial:participant', 'Ana'))
    await page.goto('/')

    await expect(page.getByRole('button', { name: 'Grupo A' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Grupo L' })).toBeVisible()
    await expect(page.getByText('México').first()).toBeVisible()

    await page.getByRole('button', { name: 'Grupo B' }).click()
    await expect(page.getByText('Canadá').first()).toBeVisible()
  })

  test('should show the knockout bracket from the eliminatorias tab', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('mundial:participant', 'Ana'))
    await page.goto('/')

    await page.getByRole('button', { name: 'Eliminatorias' }).click()

    await expect(page.getByText('Final').first()).toBeVisible()
    await expect(page.getByText('Tercer Puesto').first()).toBeVisible()
  })

  test('should switch the viewing country', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('mundial:participant', 'Ana'))
    await page.goto('/')

    await page.getByRole('button', { name: /España/ }).click()

    expect(await page.evaluate(() => localStorage.getItem('app-country'))).toBe('spain')
  })
})
