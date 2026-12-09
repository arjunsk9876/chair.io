import { expect, test, type Page } from './fixtures'

async function setupCrisis(page: Page, name: string) {
  await page.goto('/')
  await page.getByLabel('Committee name').fill(name)
  await page.getByLabel('Type').selectOption('crisis')
  await page.getByRole('button', { name: 'Add committee' }).click()
  await page.getByRole('listitem').filter({ hasText: name }).getByRole('link', { name: 'Chair' }).click()
  await page.getByRole('tab', { name: 'Roster and attendance' }).click()
  await page.getByLabel(/One per line/).fill('Brazil\nJapan')
  await page.getByRole('button', { name: 'Add list' }).click()
  return page.url().split('/c/')[1].split('/')[0]
}

test('feed: notices, unread count, announcements and backroom privacy', async ({ context }) => {
  const chair = await context.newPage()
  const id = await setupCrisis(chair, 'Crisis Cabinet')
  await chair.getByRole('tab', { name: 'Feedback' }).click()

  const tech = await context.newPage()
  await tech.goto(`/c/${id}/tech`)
  const backroom = await context.newPage()
  await backroom.goto(`/c/${id}/backroom`)

  // Tech enters a motion: the chair window gets a notice and an unread count.
  const motions = tech.getByRole('region', { name: 'Motions' })
  await motions.getByLabel('Motion type').selectOption('other')
  await motions.getByRole('textbox', { name: 'Motion', exact: true }).fill('Close debate')
  await motions.getByRole('button', { name: 'Add motion' }).click()
  await expect(chair.getByRole('status').filter({ hasText: 'Motion entered' })).toBeVisible()
  await expect(chair.getByRole('button', { name: /Activity/ })).toContainText('1')
  await expect(chair).toHaveTitle('(1) chair.io')

  // Backroom logs a crisis note: chairs are told, tech is not.
  await backroom.getByLabel('Title').fill('Seize the port')
  await backroom.getByRole('button', { name: 'Log', exact: true }).click()
  await expect(chair.getByRole('status').filter({ hasText: 'Seize the port' })).toBeVisible()
  await tech.getByRole('button', { name: /Activity/ }).click()
  const techFeed = tech.getByRole('list', { name: 'Activity entries' })
  await expect(techFeed).toContainText('Motion entered')
  await expect(techFeed).not.toContainText('Seize the port')

  // Releasing a timeline event reaches everyone, including tech.
  const timeline = backroom.getByRole('region', { name: 'Crisis timeline' })
  await timeline.getByRole('textbox', { name: 'Event' }).fill('Coup in the capital')
  await timeline.getByRole('button', { name: 'Add event' }).click()
  await timeline.getByRole('button', { name: 'Release' }).click()
  await expect(techFeed).toContainText('Released to the room: Coup in the capital')

  // An announcement stays on other screens until dismissed.
  await tech.getByLabel('Announcement to the committee').fill('Lunch at 12:30')
  await tech.getByRole('button', { name: 'Send' }).click()
  const notice = chair.getByRole('alert').filter({ hasText: 'Lunch at 12:30' })
  await expect(notice).toBeVisible()
  await chair.waitForTimeout(6500)
  await expect(notice).toBeVisible()
  await notice.getByRole('button', { name: 'Dismiss notice' }).click()
  await expect(notice).toBeHidden()

  // Chairs read the same record the backroom works on.
  await chair.getByRole('tab', { name: 'Crisis notes' }).click()
  await expect(chair.getByRole('row', { name: /Seize the port/ })).toContainText('Submitted')

  // Home flags what is waiting.
  await chair.goto('/')
  await expect(chair.getByRole('list', { name: 'Waiting' })).toContainText('Frontroom: 1 new submissions to log and route')
})

test('helper observations reach the chairs; awards and resolution links save', async ({ context }) => {
  const chair = await context.newPage()
  const id = await setupCrisis(chair, 'Joint Cabinet')

  const helper = await context.newPage()
  await helper.goto(`/c/${id}/helper`)
  await expect(helper.getByRole('link', { name: 'Tech' })).toHaveCount(0)
  const who = helper.getByLabel('Delegation')
  await who.fill('Jap')
  await who.press('Enter')
  await helper.getByLabel('Observation').fill('Brokered the compromise')
  await helper.getByRole('button', { name: 'Send to chairs' }).click()
  await expect(helper.getByText('Sent observation on Japan')).toBeVisible()

  await expect(chair.getByRole('tab', { name: 'Observations (1 new)' })).toBeVisible()
  await chair.getByRole('tab', { name: 'Feedback' }).click()
  await chair.getByLabel('Find delegation').fill('Jap')
  await chair.keyboard.press('Enter')
  await expect(chair.getByRole('list', { name: 'Observations' })).toContainText('Brokered the compromise')
  await chair.getByRole('button', { name: 'Mark reviewed' }).click()
  await expect(chair.getByRole('tab', { name: 'Observations', exact: true })).toBeVisible()

  await chair.getByRole('button', { name: 'Add point of information for Japan' }).click()
  await chair.getByRole('button', { name: 'Add point of information for Japan' }).click()
  await expect(chair.getByRole('row', { name: /Japan/ }).getByRole('cell').nth(2)).toHaveText('2')

  await chair.getByRole('tab', { name: 'Awards' }).click()
  await chair.getByLabel(/Award decisions/).fill('Best delegate: Japan')
  await chair.getByRole('button', { name: 'Save' }).click()
  await expect(chair.getByText('Last saved by Sam')).toBeVisible()

  const tech = await context.newPage()
  await tech.goto(`/c/${id}/tech`)
  const docs = tech.getByRole('region', { name: 'Documents and projector' })
  await docs.getByRole('textbox', { name: 'Resolution' }).fill('DR 1.1')
  await docs.getByRole('textbox', { name: 'Link' }).fill('javascript:alert(1)')
  await docs.getByRole('button', { name: 'Add' }).click()
  await expect(docs.getByRole('alert')).toHaveText('Not a web link')
  await docs.getByRole('textbox', { name: 'Link' }).fill('https://docs.google.com/document/d/abc')
  await docs.getByRole('button', { name: 'Add' }).click()
  await expect(docs.getByRole('link', { name: 'DR 1.1' })).toHaveAttribute('href', 'https://docs.google.com/document/d/abc')
  await expect(docs).toContainText('1 unfinished')
})
