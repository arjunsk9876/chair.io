import { expect, test, type Page } from './fixtures'

const committee = 'e2e-members'

async function addMembers(page: Page) {
  await page.goto(`/c/${committee}/chair`)
  await page.getByRole('tab', { name: 'Roster and attendance' }).click()
  await page
    .getByLabel(/One per line/)
    .fill('Brazil\tAna Silva\nJapan\tKenji Sato\nKenya\nMinister of Defence, Sam Lee\nbrazil')
  await page.getByRole('button', { name: 'Add list' }).click()
  await expect(page.getByText(/^Added 4/)).toBeVisible()
  await expect(page.getByText(/^Added 4/)).toContainText('skipped duplicates: brazil')
}

test('chairs add the roster, take attendance and undo a removal', async ({ page }) => {
  await addMembers(page)

  await page.getByLabel('Position', { exact: true }).fill('Chile')
  await page.getByRole('button', { name: 'Add position' }).click()
  await expect(page.getByRole('heading', { name: 'Roster (5)' })).toBeVisible()

  await page.getByRole('group', { name: 'Attendance for Brazil' }).getByRole('button', { name: 'Present and voting' }).click()
  await page.getByRole('group', { name: 'Attendance for Japan' }).getByRole('button', { name: 'Present and voting' }).click()
  await page.getByRole('group', { name: 'Attendance for Kenya' }).getByRole('button', { name: 'Absent' }).click()
  await expect(page.getByText('Voting 2')).toBeVisible()

  await page.getByRole('button', { name: 'Remove Chile' }).click()
  await expect(page.getByRole('heading', { name: 'Roster (4)' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { name: 'Roster (5)' })).toBeVisible()

  // Tally starts from present and voting.
  await page.goto(`/c/${committee}/tech`)
  await expect(page.getByLabel('Present and voting')).toHaveValue('2')
})

test('speakers list and caucus drive the projector and count speeches', async ({ context }) => {
  const tech = await context.newPage()
  await addMembers(tech)
  const caucus = tech.getByRole('region', { name: /^Moderated caucus/ })
  await tech.goto(`/c/${committee}/tech`)
  const projector = await context.newPage()
  await projector.goto(`/projector/${committee}`)

  // General speakers list
  const addGsl = tech.getByLabel('Add to speakers list')
  await addGsl.fill('Ken')
  await addGsl.press('Enter')
  await addGsl.fill('def') // matches "Minister of Defence"
  await addGsl.press('Enter')
  await expect(tech.getByRole('list', { name: 'Speakers list queue' }).getByRole('listitem')).toHaveText([/Kenya/, /Minister of Defence/])

  await tech.getByRole('button', { name: 'Move Minister of Defence to top' }).click()
  await tech.getByRole('button', { name: 'Call next speaker' }).click()
  await expect(projector.getByText('Minister of Defence')).toBeVisible()
  await expect(projector.getByText('1:00')).toBeVisible()

  // Moderated caucus: 1 minute at 30 seconds = 2 slots
  await caucus.getByLabel('Topic').fill('Climate finance')
  await caucus.getByLabel('Total minutes').fill('1')
  await caucus.getByLabel('Speaker seconds').fill('30')
  await caucus.getByRole('button', { name: 'Open caucus' }).click()
  await expect(tech.getByText('0 of 2 slots used')).toBeVisible()

  const addCaucus = tech.getByLabel('Add to caucus')
  for (const q of ['Jap', 'Bra']) {
    await addCaucus.fill(q)
    await addCaucus.press('Enter')
  }
  await expect(tech.getByText('2 of 2 slots used')).toBeVisible()

  await caucus.getByRole('button', { name: 'Call next', exact: true }).click()
  await expect(projector.getByText('Japan')).toBeVisible()
  await expect(projector.getByText('0:30')).toBeVisible()

  await caucus.getByRole('button', { name: 'Call next', exact: true }).click()
  await expect(projector.getByText('Brazil')).toBeVisible()
  const queue = tech.getByRole('list', { name: 'Caucus queue' })
  await expect(queue.getByRole('listitem').first()).toContainText('spoken')

  await caucus.getByRole('button', { name: 'Finish speaker' }).click()
  await expect(tech.getByText('Speakers list complete')).toBeVisible()

  // Restore Japan's spoken mark, then extend by a minute: 4 slots.
  await tech.getByRole('button', { name: 'Restore Japan' }).click()
  await expect(queue.getByRole('listitem').first()).toContainText('waiting')
  await tech.getByLabel('Extend by sec').fill('60')
  await tech.getByRole('button', { name: 'Extend' }).click()
  await expect(tech.getByText('of 4 slots used')).toBeVisible()

  // Chair grid shows members, delegate names, speech counts and the caucus column.
  const chair = await context.newPage()
  await chair.goto(`/c/${committee}/chair`)
  await expect(chair.getByRole('button', { name: 'Climate finance' })).toHaveAttribute('aria-pressed', 'true')
  await expect(chair.getByRole('row', { name: /Brazil/ })).toContainText('Ana Silva')
  await expect(chair.getByRole('row', { name: /Brazil/ }).getByRole('cell').nth(1)).toHaveText('1')
  await expect(chair.getByRole('row', { name: /Japan/ }).getByRole('cell').nth(1)).toHaveText('0')
})

test('chair search opens a member and keeps blank distinct from zero', async ({ page }) => {
  await addMembers(page)
  await page.getByRole('tab', { name: 'Feedback' }).click()
  await page.getByLabel('Find delegation').fill('Bra')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Note', { exact: true })).toBeFocused()

  await page.getByLabel('Note', { exact: true }).fill('Strong opening on debt relief')
  await page.getByLabel(/Score/).fill('0')
  const scoreCell = page.getByRole('row', { name: /Brazil/ }).getByRole('cell').last()
  await expect(scoreCell).toHaveText('0 ✎')

  await page.getByLabel(/Score/).fill('')
  await expect(scoreCell).toHaveText(' ✎')
})
