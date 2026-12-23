import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { login, openMenu, visibleButton, visibleTitle } from './helpers';

const pickAppearance = async (menu: Locator, appearance: string) => {
  const radio = menu.getByRole('radio', { name: appearance });
  await radio.click();
  await expect(radio).toBeChecked();
};

const tabPages = [
  { name: 'Speakers', url: /\/app\/tabs\/speakers$/, title: 'Speakers' },
  { name: 'Map', url: /\/app\/tabs\/map$/, title: 'Map' },
  { name: 'About', url: /\/app\/tabs\/about$/, title: 'About' },
  { name: 'Schedule', url: /\/app\/tabs\/schedule$/, title: 'Schedule' },
];

// The About page has no toolbar title, so check its heading instead.
const expectPageTitle = async (page: Page, title: string) => {
  if (title === 'About') {
    await expect(page.locator('page-about').getByRole('heading', { name: 'About', exact: true })).toBeVisible();
  } else {
    await expect(visibleTitle(page)).toHaveText(title);
  }
};

const openSupport = async (page: Page) => {
  await page.goto('/app/tabs/schedule');
  const menu = await openMenu(page);
  await menu.getByRole('link', { name: 'Support' }).click();
  await expect(page).toHaveURL(/\/support$/);
  await expect(visibleTitle(page)).toHaveText('Support');
};

const aboutLinks = [
  { name: 'Learn Ionic', url: 'https://ionicframework.com/getting-started' },
  { name: 'Documentation', url: 'https://ionicframework.com/docs/' },
  { name: 'Showcase', url: 'https://showcase.ionicframework.com/' },
  { name: 'GitHub Repo', url: 'https://github.com/ionic-team/ionic-framework' },
];

// The About page also keeps its date picker popover in the DOM, so match the options by content.
const aboutOptions = (page: Page) => page.locator('ion-popover').filter({ hasText: 'Learn Ionic' });

const openAboutOptions = async (page: Page) => {
  await visibleButton(page, 'More options').click();
  await expect(aboutOptions(page)).toBeVisible();
};

test.describe('Navigation', () => {
  test('the side menu opens each conference page', async ({ page }) => {
    await page.goto('/app/tabs/schedule');

    for (const tabPage of tabPages) {
      const menu = await openMenu(page);
      await menu.getByRole('link', { name: tabPage.name }).click();

      await expect(page).toHaveURL(tabPage.url);
      await expectPageTitle(page, tabPage.title);
      await expect(page.getByRole('tab', { name: tabPage.name })).toHaveAttribute('aria-selected', 'true');
    }
  });

  test('the side menu opens the Login, Signup and Support pages', async ({ page }) => {
    await page.goto('/app/tabs/schedule');

    for (const { name, url } of [
      { name: 'Login', url: /\/login$/ },
      { name: 'Signup', url: /\/signup$/ },
      { name: 'Support', url: /\/support$/ },
    ]) {
      const menu = await openMenu(page);
      await menu.getByRole('link', { name }).click();

      await expect(page).toHaveURL(url);
      await expect(visibleTitle(page)).toHaveText(name);
    }
  });

  test('the tab bar opens each tab page', async ({ page }) => {
    await page.goto('/app/tabs/schedule');

    for (const tabPage of tabPages) {
      await page.getByRole('tab', { name: tabPage.name }).click();

      await expect(page).toHaveURL(tabPage.url);
      await expectPageTitle(page, tabPage.title);
      await expect(page.getByRole('tab', { name: tabPage.name })).toHaveAttribute('aria-selected', 'true');
    }
  });

  test('the Map page shows the map with the conference locations', async ({ page }) => {
    // Keep the test off the network: the map works without its tiles and marker images.
    await page.route(/^https:\/\/(.+\.tile\.openstreetmap\.org|unpkg\.com)\//, (route) => route.abort());
    await page.goto('/app/tabs/map');

    await expect(visibleTitle(page)).toHaveText('Map');
    const map = page.locator('.map-canvas');
    await expect(map).toHaveClass(/show-map/);
    await expect(map).toHaveClass(/leaflet-container/);
    await expect(map.locator('.leaflet-marker-icon')).toHaveCount(3);

    await map.locator('.leaflet-marker-icon').first().click();
    await expect(map.locator('.location-popup .leaflet-popup-content')).toHaveText('Monona Terrace Convention Center');
  });

  test('the About page shows the conference date and location', async ({ page }) => {
    await page.goto('/app/tabs/about');

    const about = page.locator('page-about').filter({ visible: true });
    await expect(about).toContainText('a three-day event taking place May 15–17, 2047');
    await expect(about.locator('ion-item').filter({ hasText: 'Dates' })).toContainText('May 15–17, 2047');
    await expect(about.getByRole('button', { name: 'Location, Madison, WI' })).toBeVisible();
    await expect(about).toContainText('ica2047');
  });

  test('choosing another location on the About page shows it and its image', async ({ page }) => {
    await page.goto('/app/tabs/about');
    const about = page.locator('page-about').filter({ visible: true });
    await expect(about.locator('.about-image.madison')).toHaveCSS('opacity', '1');

    // The select's own button sits under its visible control, so click the select itself.
    await about.locator('ion-select').click();
    const alert = page.getByRole('alertdialog', { name: 'Select a Location' });
    await alert.getByRole('radio', { name: 'Austin, TX' }).click();
    await alert.getByRole('button', { name: 'OK' }).click();

    await expect(alert).toHaveCount(0);
    await expect(about.getByRole('button', { name: 'Location, Austin, TX' })).toBeVisible();
    await expect(about.locator('.about-image.austin')).toHaveCSS('opacity', '1');
    await expect(about.locator('.about-image.madison')).toHaveCSS('opacity', '0');
  });

  test('the Dates calendar shows the conference days and cannot change them', async ({ page }) => {
    await page.goto('/app/tabs/about');
    const about = page.locator('page-about').filter({ visible: true });

    await about.locator('ion-item').filter({ hasText: 'Dates' }).click();
    const popover = page.locator('ion-popover').filter({ has: page.locator('ion-datetime') });
    const calendar = popover.locator('ion-datetime');
    await expect(calendar).toContainText('May 2047');
    for (const name of ['Wednesday, May 15', 'Thursday, May 16', 'Friday, May 17']) {
      await expect(calendar.getByRole('button', { name })).toHaveAttribute('aria-selected', 'true');
    }
    // The calendar is read-only, so the other days cannot be picked.
    await expect(calendar.getByRole('button', { name: 'Monday, May 20' })).toBeDisabled();

    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
  });

  test('the About page options open the Ionic links and the Support page', async ({ page }) => {
    // The links open in a new tab, so answer them locally to keep the test off the network.
    await page
      .context()
      .route(/^https:\/\/(\w+\.)?(ionicframework|github)\.com\//, (route) => route.fulfill({ body: '' }));
    await page.goto('/app/tabs/about');

    for (const { name, url } of aboutLinks) {
      await openAboutOptions(page);
      const popup = page.waitForEvent('popup');
      await visibleButton(page, name).click();

      await expect(await popup).toHaveURL(url);
      await expect(aboutOptions(page)).toHaveCount(0);
    }

    await openAboutOptions(page);
    await visibleButton(page, 'Support').click();

    await expect(page).toHaveURL(/\/support$/);
    await expect(visibleTitle(page)).toHaveText('Support');
    await expect(aboutOptions(page)).toHaveCount(0);
  });

  test('the appearance choices switch the dark palette', async ({ page }) => {
    await page.goto('/app/tabs/schedule');
    const html = page.locator('html');
    await expect(html).not.toHaveClass(/ion-palette-dark/);

    const menu = await openMenu(page);
    await pickAppearance(menu, 'Dark');
    await expect(html).toHaveClass(/ion-palette-dark/);

    await pickAppearance(menu, 'Light');
    await expect(html).not.toHaveClass(/ion-palette-dark/);
  });

  test('the appearance choices are in the menu when logged in', async ({ page }) => {
    await login(page, 'ionitron');

    const menu = await openMenu(page);
    await expect(menu.getByRole('button', { name: 'Logout' })).toBeVisible();
    await pickAppearance(menu, 'Dark');

    await expect(page.locator('html')).toHaveClass(/ion-palette-dark/);
  });

  test('the System appearance follows the system setting', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/app/tabs/schedule');
    const html = page.locator('html');
    await expect(html).toHaveClass(/ion-palette-dark/);
    const menu = await openMenu(page);
    await expect(menu.getByRole('radio', { name: 'System' })).toBeChecked();

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).not.toHaveClass(/ion-palette-dark/);

    await pickAppearance(menu, 'Dark');
    await page.emulateMedia({ colorScheme: 'dark' });
    await pickAppearance(menu, 'System');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).not.toHaveClass(/ion-palette-dark/);
  });

  test('the appearance is kept after a reload', async ({ page }) => {
    await page.goto('/app/tabs/schedule');
    const menu = await openMenu(page);
    await pickAppearance(menu, 'Dark');
    await expect(page.locator('html')).toHaveClass(/ion-palette-dark/);

    await page.reload();

    await expect(page.locator('html')).toHaveClass(/ion-palette-dark/);
  });
});

test.describe('Support', () => {
  test('the Support page tells the user that messages are not actually sent', async ({ page }) => {
    await openSupport(page);

    await expect(page.getByText('This does not actually send a support request.')).toBeVisible();
  });

  test('the Support page shows the required message when the message is left empty', async ({ page }) => {
    await openSupport(page);
    const message = page.getByRole('textbox', { name: 'Enter your support message below' });
    await expect(page.getByText('Support message is required')).toBeHidden();

    await message.focus();
    await message.blur();

    await expect(page.getByText('Support message is required')).toBeVisible();
  });

  test('the Support page shows a confirmation and clears the form after sending', async ({ page }) => {
    await openSupport(page);
    const message = page.getByRole('textbox', { name: 'Enter your support message below' });

    await message.fill('The schedule is great!');
    await page.getByRole('button', { name: 'Submit' }).click();

    await expect(page.getByText('Your support request has been sent.')).toBeVisible();
    await expect(message).toHaveValue('');
    await expect(page.getByText('Support message is required')).toBeHidden();
  });

  test('the Support page shows the confirmation even while the notice is still open', async ({ page }) => {
    await openSupport(page);
    await page.getByRole('textbox', { name: 'Enter your support message below' }).fill('The schedule is great!');
    await expect(page.getByText('This does not actually send a support request.')).toBeVisible();

    await page.getByRole('button', { name: 'Submit' }).click();

    await expect(page.getByText('Your support request has been sent.')).toBeVisible();
    // The notice closes on its own after 3 seconds, so count the toasts once instead of waiting for it to go.
    expect(await page.locator('ion-toast').count()).toBe(1);
  });

  test('the Support page shows the required message when an empty message is submitted', async ({ page }) => {
    await openSupport(page);

    await page.getByRole('button', { name: 'Submit' }).click();

    await expect(page.getByText('Support message is required')).toBeVisible();
    await expect(page.getByText('Your support request has been sent.')).toHaveCount(0);
  });

  test('the Support page asks before leaving with an unsent message', async ({ page }) => {
    await openSupport(page);
    await page.getByRole('textbox', { name: 'Enter your support message below' }).fill('Unsent message');

    let menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Schedule' }).click();
    const alert = page.locator('ion-alert');
    await expect(alert).toContainText('Leave this page?');
    await alert.getByRole('button', { name: 'Stay' }).click();

    await expect(alert).toHaveCount(0);
    await expect(page).toHaveURL(/\/support$/);
    await expect(page.getByRole('textbox', { name: 'Enter your support message below' })).toHaveValue('Unsent message');

    menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Schedule' }).click();
    await alert.getByRole('button', { name: 'Leave' }).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expect(visibleTitle(page)).toHaveText('Schedule');
  });

  test('the Support page asks before showing the tutorial with an unsent message', async ({ page }) => {
    await openSupport(page);
    await page.getByRole('textbox', { name: 'Enter your support message below' }).fill('Unsent message');

    let menu = await openMenu(page);
    await menu.getByRole('button', { name: 'Show Tutorial' }).click();
    const alert = page.locator('ion-alert');
    await expect(alert).toContainText('Leave this page?');
    await alert.getByRole('button', { name: 'Stay' }).click();

    // Staying leaves the menu and the tutorial state as they were.
    await expect(alert).toHaveCount(0);
    await expect(page).toHaveURL(/\/support$/);
    await expect(page.getByRole('textbox', { name: 'Enter your support message below' })).toHaveValue('Unsent message');
    expect(await page.evaluate(() => localStorage.getItem('CapacitorStorage.ion_did_tutorial'))).not.toBe('false');

    menu = await openMenu(page);
    await menu.getByRole('button', { name: 'Show Tutorial' }).click();
    await alert.getByRole('button', { name: 'Leave' }).click();

    await expect(page).toHaveURL(/\/tutorial$/);
  });

  test('the Support page leaves without asking when the message is empty', async ({ page }) => {
    await openSupport(page);

    const menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Schedule' }).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expect(page.locator('ion-alert')).toHaveCount(0);
  });
});
