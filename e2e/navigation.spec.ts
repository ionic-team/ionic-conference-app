import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { isIos, openMenu, visibleButton, visibleTitle } from './helpers';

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
      await menu.getByRole('link', { name: tabPage.name, exact: true }).click();

      await expect(page).toHaveURL(tabPage.url);
      await expectPageTitle(page, tabPage.title);
      await expect(page.getByRole('tab', { name: tabPage.name })).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator('ion-menu ion-item.selected')).toHaveText(tabPage.name);
    }
  });

  test('the side menu opens the Sign In and Support pages', async ({ page }) => {
    await page.goto('/app/tabs/schedule');

    for (const { link, url, title } of [
      { link: /^Sign In/, url: /\/signin$/, title: 'Sign In' },
      { link: 'Support', url: /\/support$/, title: 'Support' },
    ]) {
      const menu = await openMenu(page);
      await menu.getByRole('link', { name: link }).click();

      await expect(page).toHaveURL(url);
      await expect(visibleTitle(page)).toHaveText(title);
    }
  });

  test('the side menu changes pages without a page transition', async ({ page }) => {
    await page.goto('/app/tabs/schedule');
    await expectPageTitle(page, 'Schedule');

    for (const { name, selector } of [
      { name: /^Sign In/, selector: 'page-signin' },
      { name: 'Support', selector: 'page-support' },
      { name: 'Schedule', selector: 'page-schedule' },
    ]) {
      const menu = await openMenu(page);
      // Collect every page that animates while the menu link changes the page
      await page.evaluate(() => {
        const w = window as unknown as { animatedPages: string[]; pagePoll: number };
        w.animatedPages = [];
        w.pagePoll = window.setInterval(() => {
          for (const animation of document.getAnimations()) {
            const target = (animation.effect as KeyframeEffect | null)?.target;
            const animatedPage = target?.closest('ion-router-outlet .ion-page');
            if (animatedPage && !target?.closest('ion-menu')) {
              w.animatedPages.push(animatedPage.tagName);
            }
          }
        }, 10);
      });
      await menu.getByRole('link', { name, exact: true }).click();
      await expect(page.locator(selector)).toBeVisible();
      await page.waitForTimeout(600);

      const animatedPages = await page.evaluate(() => {
        const w = window as unknown as { animatedPages: string[]; pagePoll: number };
        window.clearInterval(w.pagePoll);
        return w.animatedPages;
      });
      expect(animatedPages, `${selector} should not slide in`).toEqual([]);
    }
  });

  test('the tab bar opens each tab page', async ({ page }) => {
    await page.goto('/app/tabs/schedule');

    for (const tabPage of tabPages) {
      await page.getByRole('tab', { name: tabPage.name }).click();

      await expect(page).toHaveURL(tabPage.url);
      await expectPageTitle(page, tabPage.title);
      await expect(page.getByRole('tab', { name: tabPage.name })).toHaveAttribute('aria-selected', 'true');
      // The menu marks the same page as the tab bar
      await expect(page.locator('ion-menu ion-item.selected')).toHaveText(tabPage.name);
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
    await expect(map.locator('.leaflet-marker-icon')).toHaveCount(2);

    await map.locator('.leaflet-marker-icon').first().click();
    await expect(map.locator('.location-popup .leaflet-popup-content')).toHaveText('Monona Terrace Convention Center');
  });

  test('the About page shows the conference date and location', async ({ page }) => {
    await page.goto('/app/tabs/about');

    const about = page.locator('page-about').filter({ visible: true });
    await expect(about).toContainText('a three-day event taking place October 12–14, 2027');
    await expect(about.locator('ion-item').filter({ hasText: 'Dates' })).toContainText('October 12–14, 2027');
    await expect(about.locator('ion-item').filter({ hasText: 'Location' })).toContainText('Madison, WI');
    await expect(about).toContainText('ica2027');
  });

  test('the menu shows the conference and groups its pages', async ({ page }) => {
    await page.goto('/app/tabs/schedule');
    const menu = await openMenu(page);

    await expect(menu.locator('.menu-brand')).toContainText('Ionic Conference');
    await expect(menu.locator('.menu-brand')).toContainText('October 12–14, 2027');
    await expect(menu.locator('.menu-brand')).toContainText('Madison, WI');
    await expect(menu.locator('.menu-guest')).toContainText('Save your favorites');
    await expect(menu.locator('ion-list-header')).toHaveText(['Conference', 'App']);
    await expect(menu.locator('.menu-user')).toHaveCount(0);
  });

  test('an unknown address opens the schedule', async ({ page }) => {
    await page.goto('/app/tabs/schedule');
    await page.goto('/no-such-page');

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
  });

  test('the About page Location opens the map', async ({ page }) => {
    await page.goto('/app/tabs/about');
    const about = page.locator('page-about').filter({ visible: true });

    await about.locator('ion-item').filter({ hasText: 'Location' }).click();

    await expect(page).toHaveURL(/\/app\/tabs\/map$/);
    await expect(visibleTitle(page)).toHaveText('Map');
  });

  test('the Dates calendar shows the conference days and cannot change them', async ({ page }) => {
    await page.goto('/app/tabs/about');
    const about = page.locator('page-about').filter({ visible: true });

    await about.locator('ion-item').filter({ hasText: 'Dates' }).click();
    const popover = page.locator('ion-popover').filter({ has: page.locator('ion-datetime') });
    const calendar = popover.locator('ion-datetime');
    await expect(calendar).toContainText('October 2027');
    for (const name of ['Tuesday, October 12', 'Wednesday, October 13', 'Thursday, October 14']) {
      await expect(calendar.getByRole('button', { name })).toHaveAttribute('aria-selected', 'true');
    }
    // The calendar is read-only, so the other days cannot be picked.
    await expect(calendar.getByRole('button', { name: 'Monday, October 18' })).toBeDisabled();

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
});

test.describe('Support', () => {
  test('the Support page tells the user that messages are not actually sent', async ({ page }) => {
    await openSupport(page);

    await expect(page.getByText('This is a demo. No real support requests will be submitted.')).toBeVisible();
    await expect(page.locator('ion-toast')).toHaveCount(0);
  });

  test('the Support page shows the required message when the message is left empty', async ({ page }) => {
    await openSupport(page);
    const message = page.getByRole('textbox', { name: 'Message' });
    await expect(page.getByText('Support message is required')).toBeHidden();

    await message.focus();
    await message.blur();

    await expect(page.getByText('Support message is required')).toBeVisible();
  });

  test('the Support page shows a confirmation and clears the form after sending', async ({ page }) => {
    await openSupport(page);
    const message = page.getByRole('textbox', { name: 'Message' });

    await message.fill('The schedule is great!');
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(page.getByText('Your message was not sent. This is a demo.')).toBeVisible();
    await expect(message).toHaveValue('');
    await expect(page.getByText('Support message is required')).toBeHidden();
  });

  test('the Support page shows one confirmation when two messages are sent quickly', async ({ page }) => {
    await openSupport(page);
    const message = page.getByRole('textbox', { name: 'Message' });

    await message.fill('The schedule is great!');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Your message was not sent. This is a demo.')).toBeVisible();
    await message.fill('So is the map!');
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(page.getByText('Your message was not sent. This is a demo.')).toBeVisible();
    // The confirmation closes on its own after 3 seconds, so count the toasts once instead of waiting for it to go.
    expect(await page.locator('ion-toast').count()).toBe(1);
  });

  test('the Support page shows the required message when an empty message is submitted', async ({ page }) => {
    await openSupport(page);
    const send = page.getByRole('button', { name: 'Send' });
    // Only iOS shows a hint under the group, which the error replaces
    const hint = page.getByText('Ask a question or tell us what went wrong');
    await expect(hint).toHaveCount(isIos() ? 1 : 0);
    const sendTop = (await send.boundingBox())?.y;

    await send.click();

    await expect(page.getByText('Support message is required')).toBeVisible();
    await expect(hint).toHaveCount(0);
    // The error fills the line kept for it under the field, so the form does not move
    expect((await send.boundingBox())?.y).toBe(sendTop);
    await expect(page.getByText('Your message was not sent. This is a demo.')).toHaveCount(0);
  });

  test('the Support page asks before leaving with an unsent message', async ({ page }) => {
    await openSupport(page);
    await page.getByRole('textbox', { name: 'Message' }).fill('Unsent message');

    let menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Schedule', exact: true }).click();
    const alert = page.locator('ion-alert');
    await expect(alert).toContainText('Leave this page?');
    await alert.getByRole('button', { name: 'Stay' }).click();

    await expect(alert).toHaveCount(0);
    await expect(page).toHaveURL(/\/support$/);
    await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue('Unsent message');

    menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Schedule', exact: true }).click();
    await alert.getByRole('button', { name: 'Leave' }).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expect(visibleTitle(page)).toHaveText('Schedule');
  });

  test('the Support page asks before showing the tutorial with an unsent message', async ({ page }) => {
    await openSupport(page);
    await page.getByRole('textbox', { name: 'Message' }).fill('Unsent message');

    let menu = await openMenu(page);
    await menu.getByRole('button', { name: 'Show Tutorial' }).click();
    const alert = page.locator('ion-alert');
    await expect(alert).toContainText('Leave this page?');
    await alert.getByRole('button', { name: 'Stay' }).click();

    // Staying leaves the menu and the tutorial state as they were.
    await expect(alert).toHaveCount(0);
    await expect(page).toHaveURL(/\/support$/);
    await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue('Unsent message');
    expect(await page.evaluate(() => localStorage.getItem('CapacitorStorage.ion_did_tutorial'))).not.toBe('false');

    menu = await openMenu(page);
    await menu.getByRole('button', { name: 'Show Tutorial' }).click();
    await alert.getByRole('button', { name: 'Leave' }).click();

    await expect(page).toHaveURL(/\/tutorial$/);
  });

  test('the Support page leaves without asking when the message is empty', async ({ page }) => {
    await openSupport(page);

    const menu = await openMenu(page);
    await menu.getByRole('link', { name: 'Schedule', exact: true }).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expect(page.locator('ion-alert')).toHaveCount(0);
  });
});
