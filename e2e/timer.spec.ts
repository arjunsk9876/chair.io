import { expect, test } from '@playwright/test'

const committee = 'e2e-room'

function seconds(text: string | null) {
  const [m, s] = (text ?? '0:00').split(':').map(Number)
  return m * 60 + s
}

test('projector mirrors the tech controls and survives a closed tab and lost Wi-Fi', async ({ context }) => {
  const tech = await context.newPage()
  await tech.goto(`/c/${committee}/tech`)

  await tech.getByLabel('Next speaker').fill('Japan')
  await tech.getByRole('button', { name: 'Set speaker' }).click()

  let projector = await context.newPage()
  await projector.goto(`/projector/${committee}`)
  await expect(projector.getByText('Japan')).toBeVisible()
  await expect(projector.getByText('0:30')).toBeVisible()
  await expect(projector.getByText('Paused')).toBeVisible()

  await tech.getByRole('button', { name: 'Start' }).click()
  await expect(projector.getByText('Paused')).toBeHidden()
  await expect(projector.getByText('0:28')).toBeVisible({ timeout: 4_000 })

  // Close the projector and reopen it: countdown resumes from the saved end time.
  await projector.close()
  await tech.waitForTimeout(2_000)
  projector = await context.newPage()
  await projector.goto(`/projector/${committee}`)
  const digits = projector.locator('.font-mono')
  const after = seconds(await digits.textContent())
  expect(after).toBeLessThanOrEqual(27)
  expect(after).toBeGreaterThan(20)

  // Wi-Fi drops: controls and projector keep talking on the same device.
  await context.setOffline(true)
  await tech.getByRole('button', { name: 'Pause' }).click()
  await expect(projector.getByText('Paused')).toBeVisible()
  await expect(tech.getByRole('status')).toContainText('Offline')

  await tech.getByLabel('Next speaker').fill('Brazil')
  await tech.getByRole('button', { name: 'Set speaker' }).click()
  await expect(projector.getByText('Brazil')).toBeVisible()
  await expect(projector.getByText('0:30')).toBeVisible()
})

test('tally calculator matches the release plan example', async ({ page }) => {
  await page.goto(`/c/${committee}/tech`)
  await page.getByLabel('Present and voting').fill('50')
  await page.getByLabel('Abstentions').fill('4')
  const values = page.locator('dd')
  await expect(values).toHaveText(['46', '24', '31'])
})

test('chair search opens a delegation and keeps blank distinct from zero', async ({ page }) => {
  await page.goto(`/c/${committee}/chair`)
  await page.getByLabel('Find delegation').fill('Bra')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Note')).toBeFocused()

  await page.getByLabel('Note').fill('Strong opening on debt relief')
  await page.getByLabel(/Score/).fill('0')
  const brazilRow = page.getByRole('row', { name: /Brazil/ })
  await expect(brazilRow).toContainText('0 ✎')

  await page.getByLabel(/Score/).fill('')
  await expect(brazilRow).not.toContainText('0')
  await expect(brazilRow).toContainText('✎')
})
