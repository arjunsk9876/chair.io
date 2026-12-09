import { expect, test, type Page } from '@playwright/test'

async function addRoster(page: Page, committee: string, voting: string[]) {
  await page.goto(`/c/${committee}/chair`)
  await page.getByRole('tab', { name: 'Roster and attendance' }).click()
  await page.getByLabel(/One per line/).fill('Brazil\nJapan\nKenya\nChile')
  await page.getByRole('button', { name: 'Add list' }).click()
  for (const name of voting) {
    await page.getByRole('group', { name: `Attendance for ${name}` }).getByRole('button', { name: 'Present and voting' }).click()
  }
}

test('motions sort longest first; a passing moderated caucus opens its queue', async ({ context }) => {
  const committee = 'e2e-motions'
  const tech = await context.newPage()
  await addRoster(tech, committee, ['Brazil', 'Japan', 'Kenya', 'Chile'])
  await tech.goto(`/c/${committee}/tech`)
  const projector = await context.newPage()
  await projector.goto(`/projector/${committee}`)

  const motions = tech.getByRole('region', { name: 'Motions' })
  const addMotion = async (proposer: string, kind: string, topic: string, minutes: string, sec?: string) => {
    const who = motions.getByLabel('Proposer')
    await who.fill(proposer)
    await who.press('Enter')
    await motions.getByLabel('Motion type').selectOption({ label: kind })
    await motions.getByLabel(/Topic/).fill(topic)
    await motions.getByLabel('Minutes').fill(minutes)
    if (sec) await motions.getByLabel('Speaker sec').fill(sec)
    await motions.getByRole('button', { name: 'Add motion' }).click()
  }

  await addMotion('Bra', 'Moderated caucus', 'Debt relief', '5', '30')
  await addMotion('Jap', 'Unmoderated caucus', 'Drafting', '10')
  await addMotion('Ken', 'Moderated caucus', 'Climate finance', '9', '30')

  const floor = motions.getByRole('list', { name: 'Motions on the floor' }).getByRole('listitem')
  await expect(floor).toHaveText([/Japan · Unmoderated · 10 min/, /Kenya · Moderated · 9 min · 30 sec/, /Brazil · Moderated · 5 min/])

  // Unmod fails 1–3 with 4 present and voting.
  await floor.nth(0).getByRole('button', { name: 'Vote' }).click()
  await motions.getByLabel('For').fill('1')
  await motions.getByLabel('Against').fill('3')
  await expect(motions.getByLabel('Present and voting')).toHaveValue('4')
  await expect(motions.getByText('Fails')).toBeVisible()
  await motions.getByRole('button', { name: 'Record vote' }).click()

  // Kenya's moderated caucus passes 3–1 and becomes the business.
  await floor.nth(0).getByRole('button', { name: 'Vote' }).click()
  await motions.getByLabel('For').fill('3')
  await motions.getByLabel('Against').fill('1')
  await expect(motions.getByText('Passes')).toBeVisible()
  await motions.getByRole('button', { name: 'Record vote' }).click()

  const voted = motions.getByRole('list', { name: 'Voted motions' }).getByRole('listitem')
  await expect(voted).toHaveText([/failed.*Japan/i, /passed.*Kenya/i, /not voted.*Brazil/i])
  await expect(tech.getByRole('region', { name: 'Moderated caucus · Climate finance' })).toContainText('0 of 18 slots used')
  await expect(projector.getByText('0:30')).toBeVisible()

  // Correct the failed tally: history is kept.
  await voted.nth(0).getByRole('button', { name: 'Correct' }).click()
  await motions.getByLabel('For').fill('2')
  await motions.getByRole('button', { name: 'Save correction' }).click()
  await expect(voted.nth(0)).toContainText('2–3–0 (corrected)')

  // Brazil's motion can return to the floor.
  await voted.nth(2).getByRole('button', { name: 'Return to floor' }).click()
  await expect(floor).toHaveText([/Brazil/])
})

test('backroom traces a crisis note from receipt to decision', async ({ page }) => {
  const committee = 'e2e-backroom'
  await addRoster(page, committee, [])
  await page.goto(`/c/${committee}/backroom`)

  await page.getByLabel('Your name').fill('Sam')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Committee type').selectOption('crisis')

  const from = page.getByLabel('From')
  await from.fill('Bra')
  await from.press('Enter')
  await page.getByLabel('Title').fill('Seize the port')
  await page.getByLabel('Text').fill('Brazil deploys the navy to the strait.')
  await page.getByLabel('Priority').selectOption('urgent')
  await page.getByRole('button', { name: 'Log' }).click()

  await expect(page.getByRole('region', { name: 'Submitted' })).toContainText('Seize the port')
  await page.getByRole('button', { name: /Seize the port/ }).click()

  const detail = page.getByRole('region', { name: 'Seize the port' })
  await detail.getByRole('button', { name: 'Claim' }).click()
  await detail.getByRole('button', { name: 'Frontroom check →' }).click()
  await detail.getByRole('button', { name: 'In backroom →' }).click()
  await detail.getByLabel('Decision').selectOption('partially_accepted')
  await detail.getByLabel('Add a note').fill('Navy blocked by storm')
  await detail.getByRole('button', { name: 'Add' }).click()
  await detail.getByRole('button', { name: 'Response ready →' }).click()

  await expect(page.getByRole('region', { name: 'Response ready' })).toContainText('Sam')
  const history = detail.getByRole('list', { name: 'History' }).getByRole('listitem')
  await expect(history).toHaveText([
    /Sam: Moved to Response ready/,
    /Sam: Navy blocked by storm/,
    /Sam: Decision: Partially accepted/,
    /Sam: Moved to In backroom/,
    /Sam: Moved to Frontroom check/,
    /Sam: Claimed/,
    /Sam: Logged directive/,
  ])
})
