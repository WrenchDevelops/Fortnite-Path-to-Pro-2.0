import { expect, type Page } from '@playwright/test';

const SAMPLE_TRACKER = 'https://fortnitetracker.com/profile/kbm/PathToPro';

async function pickSingleOption(page: Page, label: string) {
  const option = page.locator('label.onboarding-option').filter({ hasText: label });
  await expect(option).toBeVisible();
  await option.click();
}

async function headingText(page: Page) {
  return page.getByRole('heading').first().textContent().catch(() => null);
}

/** Skip optional steps, answering mandatory PR and Fortnite Tracker when they appear. */
export async function advanceOnboarding(page: Page, until?: string | RegExp) {
  let leftFirstStep = false;
  for (let guard = 0; guard < 40; guard++) {
    if (until && await page.getByRole('heading', { name: until }).isVisible().catch(() => false)) return;
    if (!until && await page.getByRole('heading', { name: 'Your player card is ready.' }).isVisible().catch(() => false)) return;

    const onUsername = await page.getByRole('heading', { name: 'What should we call you?' }).isVisible().catch(() => false);
    if (onUsername) {
      // A taken username during final save sends the player back to the first step.
      if (!until && leftFirstStep) return;
    } else {
      leftFirstStep = true;
    }

    if (await page.getByRole('heading', { name: 'Where do you compete?' }).isVisible().catch(() => false)) {
      await pickSingleOption(page, 'Europe — EU');
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByRole('heading', { name: 'Where do you compete?' })).toHaveCount(0);
      continue;
    }

    if (await page.getByRole('heading', { name: "What's your main role?" }).isVisible().catch(() => false)) {
      await pickSingleOption(page, 'IGL');
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByRole('heading', { name: "What's your main role?" })).toHaveCount(0);
      continue;
    }

    if (await page.getByRole('heading', { name: "What's your PR?" }).isVisible().catch(() => false)) {
      const field = page.getByLabel('Power ranking');
      await expect(field).toBeVisible();
      await field.fill('100000');
      await field.blur();
      await expect(field).toHaveValue('100,000+');
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByRole('dialog', { name: 'Is your PR correct?' })).toBeVisible();
      await page.getByRole('button', { name: 'Accept' }).click();
      await expect(page.getByRole('heading', { name: "What's your PR?" })).toHaveCount(0);
      continue;
    }

    if (await page.getByRole('heading', { name: 'Link your Fortnite Tracker' }).isVisible().catch(() => false)) {
      const field = page.getByLabel('Fortnite Tracker profile URL');
      await expect(field).toBeVisible();
      await field.fill(SAMPLE_TRACKER);
      await expect(field).toHaveValue(SAMPLE_TRACKER);
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByRole('heading', { name: 'Link your Fortnite Tracker' })).toHaveCount(0);
      continue;
    }

    if (
      until !== 'What year were you born?'
      && await page.getByRole('heading', { name: 'What year were you born?' }).isVisible().catch(() => false)
    ) {
      const wheel = page.getByRole('listbox', { name: 'Birth year' });
      await wheel.focus();
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowDown');
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByRole('heading', { name: 'What year were you born?' })).toHaveCount(0);
      continue;
    }

    const skip = page.getByRole('button', { name: 'Skip for now' });
    if (await skip.count()) {
      const previous = await headingText(page);
      await skip.click();
      if (previous) {
        await expect.poll(async () => headingText(page), { timeout: 3000 }).not.toBe(previous);
      }
      continue;
    }

    await page.waitForTimeout(75);
  }
  throw new Error(until ? `Timed out before reaching: ${String(until)}` : 'Timed out before onboarding finished');
}
