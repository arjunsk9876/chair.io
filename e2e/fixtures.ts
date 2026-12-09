import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'
export type { Page } from '@playwright/test'

/** Every page starts with a staff name on the device, so workspaces skip the name prompt. */
export const test = base.extend<{ staffName: string }>({
  staffName: ['Sam', { option: true }],
  context: async ({ context, staffName }, use) => {
    await context.addInitScript((name) => {
      if (!localStorage.getItem('chairio:staff-name')) localStorage.setItem('chairio:staff-name', name)
    }, staffName)
    await use(context)
  },
})
