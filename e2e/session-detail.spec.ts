import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  backButton,
  openSchedule,
  sessionDetail,
  sessionItem,
  showFavoritesOnly,
  shownSessions,
  visibleButton,
} from './helpers';

interface DataSession {
  id: string;
  name: string;
  location: string;
  description: string;
  categories: string[];
  eventType?: string;
}

const conferenceData = JSON.parse(readFileSync(join(__dirname, '../src/assets/data/data.json'), 'utf8')) as {
  schedule: { groups: { sessions: DataSession[] }[] }[];
};
const allSessions = conferenceData.schedule.flatMap((day) => day.groups).flatMap((group) => group.sessions);

const openSession = async (page: Page, name: string) => {
  await sessionItem(page, name).click();
  await expect(sessionDetail(page).getByRole('heading', { level: 1 })).toHaveText(name);
};

const goBackToFavorites = async (page: Page) => {
  await backButton(page).click();
  await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
  await showFavoritesOnly(page, true);
};

test.describe('Session detail', () => {
  test.beforeEach(async ({ page }) => {
    await openSchedule(page);
  });

  test('shows the session title, category, time and location', async ({ page }) => {
    await openSession(page, 'Getting Started with Ionic');

    await expect(page).toHaveURL(/\/app\/tabs\/schedule\/session\/6$/);
    const content = sessionDetail(page);
    await expect(content.locator('.category-chip')).toHaveText(['Ionic']);
    await expect(content).toContainText('New to Ionic? This session builds a small app from an empty project');
    await expect(content).toContainText('Tuesday, October 12');
    await expect(content).toContainText('10:00 am – 10:45 am');
    await expect(content).toContainText('Lecture Hall');
  });

  test('shows a general event with its event badge instead of a category chip', async ({ page }) => {
    await openSession(page, 'Lunch');

    await expect(page).toHaveURL(/\/app\/tabs\/schedule\/session\/14$/);
    await expect(sessionDetail(page).locator('.event-badge')).toHaveText(['Food & Drink']);
    await expect(sessionDetail(page).locator('.category-chip')).toHaveCount(0);
  });

  test('lists the session speakers and opens one in the schedule tab', async ({ page }) => {
    await openSession(page, 'Getting Started with Ionic');

    const speaker = sessionDetail(page).locator('ion-item').filter({ hasText: 'Karl Kitten' });
    await expect(speaker).toBeVisible();
    await speaker.click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule\/speaker-details\/\d+$/);
    const speakerPage = page.locator('page-speaker-detail').filter({ visible: true });
    await expect(speakerPage.getByRole('heading', { level: 2 })).toHaveText('Karl Kitten');

    // The session page is still visible while the speaker page animates in, so use the speaker page back button.
    await speakerPage.getByRole('button', { name: /^back$/i }).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule\/session\/6$/);
  });

  test('opens a session from a direct link', async ({ page }) => {
    await page.goto('/app/tabs/schedule/session/8');

    const content = sessionDetail(page);
    await expect(content.getByRole('heading', { level: 1 })).toHaveText('Designing for iOS and Material Design');
    await expect(content.locator('.category-chip')).toHaveText(['Design']);
    await expect(content).toContainText('10:00 am – 10:45 am');

    // There is no earlier page to go back to, so the back button opens the schedule.
    await backButton(page).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expect(shownSessions(page)).toHaveCount(23);
  });

  test('shows the Tuesday Design session as a 25-minute session ending at 9:55 am', async ({ page }) => {
    await openSession(page, 'Designing Cross-Platform Experiences That Feel Native');

    await expect(page).toHaveURL(/\/app\/tabs\/schedule\/session\/75$/);
    const content = sessionDetail(page);
    await expect(content.locator('.category-chip')).toHaveText(['Design']);
    await expect(content.locator('.date-tile')).toHaveText(/Oct\s*12/);
    await expect(content.locator('.session-date')).toHaveText('Tuesday, October 12');
    await expect(content.locator('.session-time')).toHaveText('9:30 am – 9:55 am');
    await expect(content.locator('.session-duration')).toHaveText('25-minute session');
    await expect(content.locator('.session-location')).toHaveText('Hall of Ideas F');
    await expect(content.locator('ion-item').getByRole('heading', { level: 3 })).toHaveText(['Gino Giraffe']);
  });

  test('every session opens with its title, badge, location and description', async ({ page }) => {
    test.setTimeout(180_000);
    expect(allSessions.length).toBe(72);

    for (const session of allSessions) {
      await page.goto(`/app/tabs/schedule/session/${session.id}`);

      const content = sessionDetail(page);
      await expect(content.getByRole('heading', { level: 1 }), `session ${session.id}`).toHaveText(session.name);
      await expect(content.locator('.session-location'), `session ${session.id}`).toHaveText(session.location);
      await expect(content.locator('.description'), `session ${session.id}`).toHaveText(session.description);
      const label = `session ${session.id}`;
      if (session.categories.length) {
        await expect(content.locator('.category-chip'), label).toHaveText(session.categories);
        await expect(content.locator('.event-badge'), label).toHaveCount(0);
      } else {
        await expect(content.locator('.event-badge'), label).toHaveText([session.eventType ?? '']);
        await expect(content.locator('.category-chip'), label).toHaveCount(0);
      }
    }
  });

  test('shows the day of a session on a later day', async ({ page }) => {
    await page.goto('/app/tabs/schedule/session/27');

    const content = sessionDetail(page);
    await expect(content.getByRole('heading', { level: 1 })).toHaveText(
      "Keynote: What's Next for Cross-Platform Development",
    );
    await expect(content).toContainText('Wednesday, October 13');
  });

  test('the favorite and share buttons have accessible names', async ({ page }) => {
    await openSession(page, 'Navigation Patterns in Ionic');

    // The schedule's Share button can still be on screen while the detail page animates in.
    const detail = sessionDetail(page);
    await expect(detail.getByRole('button', { name: 'Add favorite', exact: true })).toBeVisible();
    await expect(detail.getByRole('button', { name: 'Share', exact: true })).toBeVisible();
  });

  test('Share opens a share sheet for the session that Cancel closes', async ({ page }) => {
    await openSession(page, 'Navigation Patterns in Ionic');

    await sessionDetail(page).getByRole('button', { name: 'Share', exact: true }).click();

    const sheet = page.locator('ion-action-sheet');
    await expect(sheet.getByText('Share Navigation Patterns in Ionic')).toBeVisible();
    for (const name of ['Copy Link', 'Share via ...', 'Cancel']) {
      await expect(sheet.getByRole('button', { name, exact: true })).toBeVisible();
    }

    await sheet.getByRole('button', { name: 'Cancel', exact: true }).click();

    await expect(sheet).toHaveCount(0);
  });

  test('Copy Link in the share sheet copies the session link', async ({ context, page }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openSession(page, 'Navigation Patterns in Ionic');

    await sessionDetail(page).getByRole('button', { name: 'Share', exact: true }).click();
    const sheet = page.locator('ion-action-sheet');
    await sheet.getByRole('button', { name: 'Copy Link', exact: true }).click();

    await expect(sheet).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
  });

  test('the back button returns to the schedule', async ({ page }) => {
    await openSession(page, 'Navigation Patterns in Ionic');

    await backButton(page).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expect(shownSessions(page)).toHaveCount(23);
  });

  test('favoriting a session from the detail page adds it to Favorites', async ({ page }) => {
    await openSession(page, 'Navigation Patterns in Ionic');

    await visibleButton(page, 'Add favorite').click();
    await expect(visibleButton(page, 'Remove favorite')).toBeVisible();

    await goBackToFavorites(page);
    await expect(shownSessions(page)).toHaveText(['Navigation Patterns in Ionic']);
  });

  test('unfavoriting a session from the detail page removes it from Favorites', async ({ page }) => {
    await openSession(page, 'Navigation Patterns in Ionic');
    await visibleButton(page, 'Add favorite').click();
    await goBackToFavorites(page);
    await expect(shownSessions(page)).toHaveText(['Navigation Patterns in Ionic']);
    await showFavoritesOnly(page, false);
    await expect(shownSessions(page)).toHaveCount(23);

    await openSession(page, 'Navigation Patterns in Ionic');
    // The detail page shows the session is already a favorite.
    await visibleButton(page, 'Remove favorite').click();
    await expect(visibleButton(page, 'Add favorite')).toBeVisible();

    await goBackToFavorites(page);
    await expect(shownSessions(page)).toHaveCount(0);
    await expect(page.getByText('No Sessions Found')).toBeVisible();
  });

  test('unfavoriting a session opened from Favorites removes it from the list', async ({ page }) => {
    await openSession(page, 'Navigation Patterns in Ionic');
    await visibleButton(page, 'Add favorite').click();
    await goBackToFavorites(page);
    await expect(shownSessions(page)).toHaveText(['Navigation Patterns in Ionic']);

    await openSession(page, 'Navigation Patterns in Ionic');
    await visibleButton(page, 'Remove favorite').click();
    await backButton(page).click();
    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);

    await expect(page.getByText('No Sessions Found')).toBeVisible();
    await expect(shownSessions(page)).toHaveCount(0);
  });
});
