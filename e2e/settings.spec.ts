import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import {
  backButton,
  isIos,
  signIn,
  openMenu,
  openSchedule,
  sessionDetail,
  sessionItem,
  showFavoritesOnly,
  shownSessions,
  visibleTitle,
} from './helpers';

const settingsPage = (page: Page) => page.locator('page-settings').filter({ visible: true });

const openSettings = async (page: Page) => {
  const menu = await openMenu(page);
  await menu.getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(visibleTitle(page)).toHaveText('Settings');
  return settingsPage(page);
};

// iOS lists the choices on the page; Material Design shows the current one under the row and picks in a dialog.
const settingsRow = (page: Page, name: RegExp) => settingsPage(page).locator('ion-item').filter({ hasText: name });

const chooseInDialog = async (page: Page, row: string, choice: string) => {
  await settingsRow(page, new RegExp(`^\\s*${row}`)).click();
  const alert = page.getByRole('alertdialog', { name: row });
  await alert.getByRole('radio', { name: choice }).click();
  await alert.getByRole('button', { name: 'OK' }).click();
  await expect(alert).toHaveCount(0);
};

const systemLabel = () => (isIos() ? 'System' : 'System default');

const expectAppearance = async (page: Page, appearance: string) => {
  if (isIos()) {
    await expect(settingsPage(page).getByRole('radio', { name: appearance })).toBeChecked();
  } else {
    await expect(settingsRow(page, /Theme/)).toContainText(appearance);
  }
};

const pickAppearance = async (page: Page, appearance: string) => {
  if (isIos()) {
    await settingsPage(page).getByRole('radio', { name: appearance }).click();
  } else {
    await chooseInDialog(page, 'Theme', appearance);
  }
  await expectAppearance(page, appearance);
};

const pickTimeFormat = async (page: Page, timeFormat: string) => {
  if (isIos()) {
    await settingsPage(page).locator('ion-select').click();
    const popover = page.locator('ion-popover');
    await popover.getByRole('radio', { name: timeFormat }).click();
    await expect(popover).toHaveCount(0);
  } else {
    await chooseInDialog(page, 'Time format', timeFormat);
  }
};

const conferenceTimeZone = (page: Page) =>
  settingsPage(page).getByRole('switch', { name: /use conference time zone/i });

const clearFavoritesRow = (page: Page) => settingsRow(page, /clear favorites/i);

// iOS confirms in an action sheet and Material Design in a dialog.
const clearFavoritesPrompt = (page: Page) =>
  isIos() ? page.locator('ion-action-sheet') : page.getByRole('alertdialog', { name: 'Clear favorites?' });

const confirmClearButton = (page: Page) =>
  clearFavoritesPrompt(page).getByRole('button', { name: isIos() ? 'Clear Favorites' : 'Clear', exact: true });

test.describe('Settings', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/app/tabs/schedule');
  });

  test('the Settings page opens from the menu when logged out', async ({ page }) => {
    const settings = await openSettings(page);

    await expect(settings).toBeVisible();
    await expectAppearance(page, systemLabel());
    await expect(conferenceTimeZone(page)).toBeChecked();
  });

  test('the Settings page opens from the menu when logged in', async ({ page }) => {
    await signIn(page, 'ionitron');

    await openSettings(page);

    await expectAppearance(page, systemLabel());
  });

  test('the appearance choices switch the dark palette', async ({ page }) => {
    const html = page.locator('html');
    await expect(html).not.toHaveClass(/ion-palette-dark/);
    await openSettings(page);

    await pickAppearance(page, 'Dark');
    await expect(html).toHaveClass(/ion-palette-dark/);

    await pickAppearance(page, 'Light');
    await expect(html).not.toHaveClass(/ion-palette-dark/);
  });

  test('the System appearance follows the system setting', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    const html = page.locator('html');
    await expect(html).toHaveClass(/ion-palette-dark/);
    await openSettings(page);
    await expectAppearance(page, systemLabel());

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).not.toHaveClass(/ion-palette-dark/);

    await pickAppearance(page, 'Dark');
    await page.emulateMedia({ colorScheme: 'dark' });
    await pickAppearance(page, systemLabel());
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).not.toHaveClass(/ion-palette-dark/);
  });

  test('the appearance is kept after a reload', async ({ page }) => {
    await openSettings(page);
    await pickAppearance(page, 'Dark');
    await expect(page.locator('html')).toHaveClass(/ion-palette-dark/);

    await page.reload();

    await expect(page.locator('html')).toHaveClass(/ion-palette-dark/);
    await expectAppearance(page, 'Dark');
  });
});

test.describe('Conference time zone', () => {
  // The conference is in Chicago, an hour behind this device.
  test.use({ timezoneId: 'America/New_York' });

  test.beforeEach(async ({ page }) => {
    await openSchedule(page);
  });

  test('the schedule shows conference times until the setting is turned off', async ({ page }) => {
    await expect(sessionItem(page, 'Getting Started with Ionic')).toContainText('10:00 am – 10:45 am · Lecture Hall');

    await openSettings(page);
    await conferenceTimeZone(page).click();
    await expect(conferenceTimeZone(page)).not.toBeChecked();
    await openSchedule(page);

    await expect(sessionItem(page, 'Getting Started with Ionic')).toContainText('11:00 am – 11:45 am · Lecture Hall');
    await expect(page.getByRole('group').filter({ hasText: '11:00 am' }).first()).toBeVisible();
  });

  test('session detail shows times in the device time zone when the setting is off', async ({ page }) => {
    await openSettings(page);
    await conferenceTimeZone(page).click();
    await expect(conferenceTimeZone(page)).not.toBeChecked();

    await page.goto('/app/tabs/schedule/session/6');

    await expect(sessionDetail(page)).toContainText('11:00 am – 11:45 am');
  });

  test('the time zone setting is kept after a reload', async ({ page }) => {
    await openSettings(page);
    await conferenceTimeZone(page).click();
    await expect(conferenceTimeZone(page)).not.toBeChecked();

    await page.reload();

    await expect(conferenceTimeZone(page)).not.toBeChecked();
    await openSchedule(page);
    await expect(sessionItem(page, 'Getting Started with Ionic')).toContainText('11:00 am – 11:45 am · Lecture Hall');
  });
});

test.describe('Time format', () => {
  test.beforeEach(async ({ page }) => {
    await openSchedule(page);
  });

  test('the System time format follows the device clock', async ({ page }) => {
    await expect(sessionItem(page, 'Getting Started with Ionic')).toContainText('10:00 am – 10:45 am · Lecture Hall');
  });

  test('the 24-hour time format shows times on a 24-hour clock', async ({ page }) => {
    await openSettings(page);
    await pickTimeFormat(page, '24-hour');
    await openSchedule(page);

    await expect(sessionItem(page, 'Getting Started with Ionic')).toContainText('10:00 – 10:45 · Lecture Hall');
    await expect(page.getByRole('group').filter({ hasText: '10:00' }).first()).toBeVisible();

    await page.goto('/app/tabs/schedule/session/6');
    await expect(sessionDetail(page)).toContainText('10:00 – 10:45');
  });

  test('the time format is kept after a reload', async ({ page }) => {
    await openSettings(page);
    await pickTimeFormat(page, '24-hour');

    await page.reload();

    if (isIos()) {
      await expect(settingsPage(page).locator('ion-select')).toHaveJSProperty('value', '24h');
    } else {
      await expect(settingsRow(page, /Time format/)).toContainText('24-hour');
    }
  });
});

test.describe('Time format on a device with a 24-hour clock', () => {
  test.use({ locale: 'en-GB' });

  test('the System time format follows the device clock', async ({ page }) => {
    await openSchedule(page);

    await expect(sessionItem(page, 'Getting Started with Ionic')).toContainText('10:00 – 10:45 · Lecture Hall');
  });
});

test.describe('Clear Favorites', () => {
  test.beforeEach(async ({ page }) => {
    await openSchedule(page);
  });

  test('Clear Favorites is disabled when there are no favorites', async ({ page }) => {
    await openSettings(page);

    await expect(clearFavoritesRow(page)).toHaveClass(/item-disabled/);
  });

  test('Clear Favorites removes every favorite after confirming', async ({ page }) => {
    await sessionItem(page, 'Getting Started with Ionic').click();
    await sessionDetail(page).getByRole('button', { name: 'Add favorite', exact: true }).click();
    await backButton(page).click();
    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);

    await openSettings(page);
    await clearFavoritesRow(page).click();
    await expect(clearFavoritesPrompt(page)).toContainText(
      isIos() ? 'This removes your favorite session.' : 'Your favorite session will be removed.',
    );
    await confirmClearButton(page).click();
    await expect(clearFavoritesPrompt(page)).toHaveCount(0);
    await expect(clearFavoritesRow(page)).toHaveClass(/item-disabled/);

    const menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Schedule', exact: true }).click();
    await showFavoritesOnly(page, true);
    await expect(shownSessions(page)).toHaveCount(0);
  });

  test('cancelling Clear Favorites keeps the favorites', async ({ page }) => {
    await sessionItem(page, 'Getting Started with Ionic').click();
    await sessionDetail(page).getByRole('button', { name: 'Add favorite', exact: true }).click();
    await backButton(page).click();

    await openSettings(page);
    await clearFavoritesRow(page).click();
    await clearFavoritesPrompt(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(clearFavoritesPrompt(page)).toHaveCount(0);

    const menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Schedule', exact: true }).click();
    await showFavoritesOnly(page, true);
    await expect(shownSessions(page)).toHaveText(['Getting Started with Ionic']);
  });
});

test.describe('About section', () => {
  test('the About section shows the Ionic version and links to the source code and license', async ({ page }) => {
    await page.goto('/app/tabs/schedule');
    const settings = await openSettings(page);

    await expect(settings.locator('ion-item').filter({ hasText: 'Ionic Framework' })).toContainText(/\d+\.\d+\.\d+/);
    await expect(settings.getByRole('link', { name: /^source code/i })).toHaveAttribute(
      'href',
      'https://github.com/ionic-team/ionic-conference-app',
    );
    await expect(settings.getByRole('link', { name: 'License MIT' })).toHaveAttribute(
      'href',
      'https://github.com/ionic-team/ionic-conference-app/blob/main/LICENSE',
    );
  });
});
