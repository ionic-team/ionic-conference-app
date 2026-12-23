import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import {
  isIos,
  openSchedule,
  sessionItem,
  showFavoritesOnly,
  shownSessions,
  swipeOpen,
  visibleButton,
  visibleTitle,
} from './helpers';

const angularSessions = ['Modern Angular for Ionic Apps', 'State Management with Angular Signals'];

// The general events of the first day, which have no category, so the General filter controls them.
const generalEvents = ['Registration and Badge Pickup', 'Lunch', 'Coffee Break', 'Welcome Reception'];

// The filter lists General and the categories sorted by name.
const filterCategories = ['Angular', 'Community', 'Design', 'General', 'Ionic', 'React', 'Tooling', 'Vue'];

// The color of each category, which marks its filter dot, chip dot and card accent.
const categoryColors: Record<string, string> = {
  angular: '#ac282b',
  community: '#ffc107',
  design: '#673ab7',
  general: '#ff9800',
  react: '#61dafb',
  tooling: '#009688',
  vue: '#42b883',
};

// Converts a hex color like #ff9800 to the rgb() form computed styles use.
const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};

// The background of an item, which Ionic draws inside its shadow root.
const itemBackground = (item: Locator) =>
  item.evaluate(
    (element) => getComputedStyle(element.shadowRoot?.querySelector('.item-native') as Element).backgroundColor,
  );

// The color of the dot a category chip or event badge draws before its text.
const chipDotColor = (chip: Locator) =>
  chip.evaluate((element) => getComputedStyle(element, '::before').backgroundColor);

const noSessionsFound = (page: Page) => page.getByText('No Sessions Found');

const dayButtons = (page: Page) => page.locator('ion-segment-button').filter({ visible: true });

// The segment button for a day, matched by the full date its tab is named with.
const dayButton = (page: Page, name: string) => dayButtons(page).filter({ has: page.getByRole('tab', { name }) });

// Android shows the searchbar after tapping Search, iOS shows it at the top of the list.
const openSearch = async (page: Page) => {
  if (!isIos()) {
    await visibleButton(page, 'Search').click();
  }
  const search = page.getByRole('searchbox').filter({ visible: true });
  await expect(search).toBeVisible();
  return search;
};

const openFilter = async (page: Page) => {
  await visibleButton(page, 'Filter').click();
  // The dialog role sits in the modal's shadow root, so search the modal element itself.
  const modal = page.locator('ion-modal');
  await expect(modal.getByText('Filter Sessions')).toBeVisible();
  return modal;
};

const applyFilter = async (page: Page) => {
  await page.locator('ion-modal').getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('ion-modal')).toHaveCount(0);
};

test.describe('Schedule', () => {
  test.beforeEach(async ({ page }) => {
    await openSchedule(page);
  });

  test('lists the sessions grouped by time', async ({ page }) => {
    await expect(visibleTitle(page)).toHaveText('Schedule');
    await expect(shownSessions(page)).toHaveCount(23);

    const group = page.getByRole('group').filter({ hasText: '11:00 am' });
    await expect(group.getByRole('heading', { level: 3 })).toHaveText([
      'Navigation Patterns in Ionic',
      'Workshop: Capacitor Plugins from Scratch',
      'Accessible Mobile Interfaces',
      'TypeScript-First Ionic Vue Apps',
    ]);
    await expect(sessionItem(page, 'Workshop: Capacitor Plugins from Scratch')).toContainText(
      '11:00 am – 12:30 pm · Hall of Ideas E',
    );
    await expect(noSessionsFound(page)).toBeHidden();
  });

  test('general events show their event badge instead of a category chip', async ({ page }) => {
    const registration = sessionItem(page, 'Registration and Badge Pickup');
    await expect(registration).toHaveClass(/session-card-general/);
    await expect(registration.locator('.category-chip')).toHaveCount(0);
    await expect(registration.locator('.event-badge')).toHaveText(['Registration']);

    const lunch = sessionItem(page, 'Lunch');
    await expect(lunch).toHaveClass(/session-card-general/);
    await expect(lunch.locator('.category-chip')).toHaveCount(0);
    await expect(lunch.locator('.event-badge')).toHaveText(['Food & Drink']);

    const reception = sessionItem(page, 'Welcome Reception');
    await expect(reception).toHaveClass(/session-card-general/);
    await expect(reception.locator('.event-badge')).toHaveText(['Social Event']);

    const panel = sessionItem(page, 'Panel: Shipping Cross-Platform Apps at Scale');
    await expect(panel).not.toHaveClass(/session-card-general/);
    await expect(panel.locator('.category-chip')).toHaveText(['Community']);
    await expect(panel.locator('.event-badge')).toHaveCount(0);
  });

  test('the Tuesday 9:30 am slot holds the Design session, which ends at 9:55 am', async ({ page }) => {
    const group = page
      .locator('ion-item-group')
      .filter({ visible: true, has: page.locator('ion-item-divider', { hasText: /^\s*9:30 am\s*$/ }) });
    await expect(group.getByRole('heading', { level: 3 })).toHaveText([
      'Designing Cross-Platform Experiences That Feel Native',
    ]);

    const session = sessionItem(page, 'Designing Cross-Platform Experiences That Feel Native');
    await expect(session).toContainText('9:30 am – 9:55 am · Hall of Ideas F');
    await expect(session.locator('.category-chip')).toHaveText(['Design']);
    await expect(session.locator('.session-speakers')).toHaveText('Gino Giraffe');
    // The only coffee break on Tuesday is in the afternoon
    await expect(sessionItem(page, 'Coffee Break')).toHaveCount(1);
    await expect(sessionItem(page, 'Coffee Break')).toContainText('3:30 pm – 3:45 pm');
  });

  test('session cards are filled and marked in their category colors', async ({ page }) => {
    const design = sessionItem(page, 'Designing Cross-Platform Experiences That Feel Native');
    const lunch = sessionItem(page, 'Lunch');
    const designItem = design.locator('ion-item');
    const lunchItem = lunch.locator('ion-item');

    // Light cards are filled with the Material Design 50 surface of their category
    expect(await itemBackground(designItem)).toBe(rgb('#ede7f6'));
    expect(await itemBackground(lunchItem)).toBe(rgb('#fff3e0'));
    // Material Design cards have a leading accent in the category color, light iOS cards have none
    await expect(designItem).toHaveCSS('border-left-width', isIos() ? '0px' : '4px');
    await expect(lunchItem).toHaveCSS('border-left-width', isIos() ? '0px' : '4px');
    if (!isIos()) {
      await expect(designItem).toHaveCSS('border-left-color', rgb(categoryColors.design));
      await expect(lunchItem).toHaveCSS('border-left-color', rgb(categoryColors.general));
    }
    // The chip and badge dots use the category color
    expect(await chipDotColor(design.locator('.category-chip'))).toBe(rgb(categoryColors.design));
    expect(await chipDotColor(lunch.locator('.event-badge'))).toBe(rgb(categoryColors.general));

    // Dark cards share a neutral surface and every mode shows the accent
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveClass(/ion-palette-dark/);
    await expect.poll(() => itemBackground(designItem)).toBe(rgb('#1e1e1e'));
    expect(await itemBackground(lunchItem)).toBe(rgb('#1e1e1e'));
    await expect(designItem).toHaveCSS('border-left-width', '4px');
    await expect(designItem).toHaveCSS('border-left-color', rgb(categoryColors.design));
    await expect(lunchItem).toHaveCSS('border-left-width', '4px');
    await expect(lunchItem).toHaveCSS('border-left-color', rgb(categoryColors.general));
  });

  test('shows one tab per conference day with the first day selected', async ({ page }) => {
    await expect(dayButtons(page).locator('.day-weekday')).toHaveText(['Tue', 'Wed', 'Thu']);
    await expect(dayButtons(page).locator('.day-number')).toHaveText(['12', '13', '14']);
    await expect(dayButton(page, 'Tuesday, October 12').getByRole('tab')).toHaveAttribute('aria-selected', 'true');
  });

  test('choosing a day lists the sessions of that day', async ({ page }) => {
    await dayButton(page, 'Wednesday, October 13').click();

    await expect(shownSessions(page)).toHaveCount(22);
    await expect(sessionItem(page, "Keynote: What's Next for Cross-Platform Development")).toBeVisible();
    await expect(sessionItem(page, 'Getting Started with Ionic')).toHaveCount(0);

    await dayButton(page, 'Tuesday, October 12').click();

    await expect(shownSessions(page)).toHaveCount(23);
    await expect(sessionItem(page, 'Getting Started with Ionic')).toBeVisible();
  });

  test('search and filters carry over when switching days', async ({ page }) => {
    const search = await openSearch(page);
    await search.fill('Angular');
    await expect(shownSessions(page)).toHaveCount(2);

    await dayButton(page, 'Thursday, October 14').click();

    await expect(sessionItem(page, 'Structuring Large Angular Apps')).toBeVisible();
    await expect(sessionItem(page, 'Modern Angular for Ionic Apps')).toHaveCount(0);
  });

  test('the icon-only buttons have accessible names', async ({ page }) => {
    if (isIos()) {
      // iOS shows the searchbar in the page instead of a Search button.
      await expect(visibleButton(page, 'Search')).toHaveCount(0);
      await expect(page.getByRole('searchbox', { name: 'Search' }).filter({ visible: true })).toBeVisible();
    } else {
      await expect(visibleButton(page, 'Search')).toBeVisible();
    }
    await expect(visibleButton(page, 'Filter')).toBeVisible();
    await expect(visibleButton(page, 'Share')).toBeVisible();
  });

  test('the share button opens the social share buttons', async ({ page }) => {
    const networks = ['Vimeo', 'Instagram', 'X', 'Facebook'];
    await visibleButton(page, 'Share').click();
    for (const name of networks) {
      await expect(visibleButton(page, name)).toBeVisible();
    }

    // The posting message only shows for one second, so record it when it is presented.
    await page.evaluate(() => {
      document.addEventListener('ionLoadingWillPresent', (event) => {
        (window as Window & { loadingMessage?: string }).loadingMessage = (
          event.target as HTMLElement & { message: string }
        ).message;
      });
    });
    await visibleButton(page, 'Vimeo').click();

    await expect
      .poll(() => page.evaluate(() => (window as Window & { loadingMessage?: string }).loadingMessage))
      .toBe('Posting to Vimeo');
    // Choosing a network closes the share buttons while it posts.
    for (const name of networks) {
      await expect(visibleButton(page, name)).toHaveCount(0);
    }
  });

  test('the posting message shows for one second', async ({ page }) => {
    await visibleButton(page, 'Share').click();
    // Record the duration the loading indicator is given and how long it stays open.
    const timing = page.evaluate(
      () =>
        new Promise<{ duration: number; shownFor: number }>((resolve) => {
          document.addEventListener(
            'ionLoadingDidPresent',
            (presented) => {
              const shownAt = performance.now();
              const { duration } = presented.target as HTMLElement & { duration: number };
              document.addEventListener(
                'ionLoadingDidDismiss',
                () => resolve({ duration, shownFor: performance.now() - shownAt }),
                { once: true },
              );
            },
            { once: true },
          );
        }),
    );
    await visibleButton(page, 'Vimeo').click();

    const { duration, shownFor } = await timing;
    expect(duration).toBe(1000);
    // It closes itself once the duration is up, plus the time its leave animation takes.
    expect(shownFor).toBeGreaterThanOrEqual(1000);
    expect(shownFor).toBeLessThan(2000);
  });

  test('search filters the sessions by name and clearing it restores the list', async ({ page }) => {
    const search = await openSearch(page);

    await search.fill('angular');
    await expect(shownSessions(page)).toHaveText(angularSessions);

    // Each word is matched on its own, so a session matching any word is shown.
    await search.fill('lunch, registration');
    await expect(shownSessions(page)).toHaveText(['Registration and Badge Pickup', 'Lunch']);

    await search.fill('');
    await expect(shownSessions(page)).toHaveCount(23);
  });

  test('cancelling the search hides the searchbar and shows every session again', async ({ page }) => {
    test.skip(isIos(), 'iOS keeps the searchbar in the page without a cancel button');
    const search = await openSearch(page);
    const searchbar = page.locator('ion-searchbar').filter({ visible: true });
    await search.fill('angular');
    await expect(shownSessions(page)).toHaveText(angularSessions);

    await searchbar.getByRole('button', { name: 'cancel' }).click();

    await expect(searchbar).toHaveCount(0);
    await expect(shownSessions(page)).toHaveCount(23);
  });

  test('search shows an empty state when no session matches', async ({ page }) => {
    const search = await openSearch(page);
    await search.fill('xyzzy');

    await expect(shownSessions(page)).toHaveCount(0);
    await expect(noSessionsFound(page)).toBeVisible();

    await search.fill('');
    await expect(shownSessions(page)).toHaveCount(23);
    await expect(noSessionsFound(page)).toBeHidden();
  });

  test('Favorites only shows an empty state when there are no favorites', async ({ page }) => {
    await showFavoritesOnly(page, true);

    await expect(shownSessions(page)).toHaveCount(0);
    await expect(noSessionsFound(page)).toBeVisible();

    await showFavoritesOnly(page, false);
    await expect(shownSessions(page)).toHaveCount(23);
  });

  test('Favorites only shows only favorited sessions', async ({ page }) => {
    for (const name of ['Navigation Patterns in Ionic', 'Lunch']) {
      const item = sessionItem(page, name);
      await swipeOpen(page, item);
      await item.getByRole('button', { name: 'Favorite' }).click();
      await expect(page.getByText(`${name} was successfully added as a favorite.`)).toBeVisible();
    }

    await showFavoritesOnly(page, true);

    await expect(shownSessions(page)).toHaveText(['Navigation Patterns in Ionic', 'Lunch']);
    await expect(noSessionsFound(page)).toBeHidden();
  });

  test('removing a favorite while Favorites only is on hides it', async ({ page }) => {
    const item = sessionItem(page, 'Navigation Patterns in Ionic');
    await swipeOpen(page, item);
    await item.getByRole('button', { name: 'Favorite' }).click();
    await showFavoritesOnly(page, true);
    await expect(shownSessions(page)).toHaveText(['Navigation Patterns in Ionic']);

    await swipeOpen(page, item);
    await item.getByRole('button', { name: 'Remove' }).click();
    const alert = page.getByRole('alertdialog', { name: 'Remove Favorite' });
    await alert.getByRole('button', { name: 'Remove' }).click();

    await expect(shownSessions(page)).toHaveCount(0);
    await expect(noSessionsFound(page)).toBeVisible();
  });

  test('search and Favorites only combine', async ({ page }) => {
    for (const name of ['Navigation Patterns in Ionic', 'Lunch']) {
      const item = sessionItem(page, name);
      await swipeOpen(page, item);
      await item.getByRole('button', { name: 'Favorite' }).click();
      await expect(page.getByText(`${name} was successfully added as a favorite.`)).toBeVisible();
    }
    await showFavoritesOnly(page, true);

    const search = await openSearch(page);
    await search.fill('ionic');

    await expect(shownSessions(page)).toHaveText(['Navigation Patterns in Ionic']);
  });

  test('favoriting a session that is already a favorite offers to remove it', async ({ page }) => {
    const item = sessionItem(page, 'Lunch');
    await swipeOpen(page, item);
    await item.getByRole('button', { name: 'Favorite' }).click();
    await expect(page.getByText('Lunch was successfully added as a favorite.')).toBeVisible();

    await swipeOpen(page, item);
    await item.getByRole('button', { name: 'Favorite' }).click();
    const alert = page.getByRole('alertdialog', { name: 'Favorite already added' });
    await alert.getByRole('button', { name: 'Cancel' }).click();
    await expect(alert).toBeHidden();

    // Cancel keeps the favorite.
    await showFavoritesOnly(page, true);
    await expect(shownSessions(page)).toHaveText(['Lunch']);
  });

  test('favorite sessions are marked with a star', async ({ page }) => {
    const item = sessionItem(page, 'Lunch');
    await expect(item.getByRole('img', { name: 'Favorite' })).toHaveCount(0);

    await swipeOpen(page, item);
    await item.getByRole('button', { name: 'Favorite' }).click();

    await expect(item.getByRole('img', { name: 'Favorite' })).toBeVisible();
    await expect(sessionItem(page, 'Registration and Badge Pickup').getByRole('img', { name: 'Favorite' })).toHaveCount(
      0,
    );
  });

  test('the schedule shows which filters are on', async ({ page }) => {
    const item = sessionItem(page, 'Lunch');
    await swipeOpen(page, item);
    await item.getByRole('button', { name: 'Favorite' }).click();
    let modal = await openFilter(page);
    await modal.getByRole('checkbox', { name: 'Angular' }).click();
    await modal.getByRole('switch', { name: 'Favorites only' }).click();
    await applyFilter(page);
    await expect(shownSessions(page)).toHaveText(['Lunch']);

    if (isIos()) {
      const filteredBy = visibleButton(page, 'Filtered by: Favorites, 6 of 7 Categories');
      await filteredBy.click();
      modal = page.locator('ion-modal');
      await expect(modal.getByText('Filter Sessions')).toBeVisible();
      return;
    }

    const favoritesChip = visibleButton(page, 'Favorites');
    await expect(favoritesChip).toHaveAttribute('aria-pressed', 'true');
    await favoritesChip.click();
    await expect(favoritesChip).toHaveAttribute('aria-pressed', 'false');
    await expect(shownSessions(page)).toHaveCount(21);

    await visibleButton(page, '6 of 7 Categories').click();
    modal = page.locator('ion-modal');
    await expect(modal.getByText('Filter Sessions')).toBeVisible();
  });

  test('the filter can exclude a category and include it again', async ({ page }) => {
    let modal = await openFilter(page);
    await modal.getByRole('checkbox', { name: 'Angular' }).click();
    await expect(modal.getByRole('checkbox', { name: 'Angular' })).not.toBeChecked();
    await applyFilter(page);

    await expect(shownSessions(page)).toHaveCount(21);
    for (const name of angularSessions) {
      await expect(sessionItem(page, name)).toHaveCount(0);
    }
    await expect(sessionItem(page, 'Debugging on Real Devices')).toBeVisible();

    // The filter remembers the excluded category.
    modal = await openFilter(page);
    await expect(modal.getByRole('checkbox', { name: 'Angular' })).not.toBeChecked();
    await expect(modal.getByRole('checkbox', { name: 'Tooling' })).toBeChecked();
    await modal.getByRole('checkbox', { name: 'Angular' }).click();
    await applyFilter(page);

    await expect(shownSessions(page)).toHaveCount(23);
    for (const name of angularSessions) {
      await expect(sessionItem(page, name)).toBeVisible();
    }
  });

  test('closing the filter without Done keeps the filter', async ({ page }) => {
    let modal = await openFilter(page);
    await modal.getByRole('checkbox', { name: 'Angular' }).click();
    await expect(modal.getByRole('checkbox', { name: 'Angular' })).not.toBeChecked();
    await modal.getByRole('switch', { name: 'Favorites only' }).click();

    // Escape closes the modal the way swiping the card down or tapping the backdrop does.
    await page.keyboard.press('Escape');
    await expect(page.locator('ion-modal')).toHaveCount(0);

    await expect(shownSessions(page)).toHaveCount(23);
    modal = await openFilter(page);
    await expect(modal.getByRole('checkbox', { name: 'Angular' })).toBeChecked();
    await expect(modal.getByRole('switch', { name: 'Favorites only' })).not.toBeChecked();
  });

  test('the filter toolbar buttons keep their casing', async ({ page }) => {
    test.skip(isIos(), 'iOS does not uppercase toolbar buttons');
    const modal = await openFilter(page);

    // Not Android's uppercase.
    await expect(modal.getByRole('button', { name: 'Deselect All' })).toHaveCSS('text-transform', 'capitalize');
  });

  test('the filter lists General and the categories alphabetically, each with a dot in its color', async ({ page }) => {
    const modal = await openFilter(page);

    await expect(modal.locator('ion-list-header')).toHaveText('Categories');
    await expect(modal.locator('ion-item[category] ion-checkbox')).toHaveText(filterCategories);
    // Every category shows a 12px dot in its color in both modes, and no icon
    await expect(modal.locator('ion-item[category] .category-dot').filter({ visible: true })).toHaveCount(
      filterCategories.length,
    );
    await expect(modal.locator('ion-item[category] ion-icon')).toHaveCount(0);

    // The Ionic category uses the primary color, which the theme sets
    const primary = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--ion-color-primary').trim(),
    );
    const colors: Record<string, string> = { ...categoryColors, ionic: primary };
    for (const name of filterCategories) {
      const dot = modal.locator(`ion-item[category="${name.toLowerCase()}"] .category-dot`);
      await expect(dot, name).toHaveCSS('width', '12px');
      await expect(dot, name).toHaveCSS('height', '12px');
      await expect(dot, name).toHaveCSS('background-color', rgb(colors[name.toLowerCase()]));
      // The dots line up under the Favorites star, which sits differently in each mode
      await expect(dot, name).toHaveCSS('margin-left', isIos() ? '7px' : '6px');
      await expect(dot, name).toHaveCSS('margin-right', isIos() ? '23px' : '38px');
    }
  });

  test('unchecking General hides the general events and checking it shows them again', async ({ page }) => {
    let modal = await openFilter(page);
    await modal.getByRole('checkbox', { name: 'General' }).click();
    await expect(modal.getByRole('checkbox', { name: 'General' })).not.toBeChecked();
    await applyFilter(page);

    await expect(shownSessions(page)).toHaveCount(19);
    for (const name of generalEvents) {
      await expect(sessionItem(page, name)).toHaveCount(0);
    }
    await expect(sessionItem(page, 'Keynote: Building for Every Platform')).toBeVisible();
    if (isIos()) {
      await expect(visibleButton(page, 'Filtered by: No General')).toBeVisible();
    } else {
      await expect(visibleButton(page, 'No General')).toHaveClass(/filter-chip-selected/);
    }

    // The filter remembers that General is unchecked.
    modal = await openFilter(page);
    await expect(modal.getByRole('checkbox', { name: 'General' })).not.toBeChecked();
    await modal.getByRole('checkbox', { name: 'General' }).click();
    await applyFilter(page);

    await expect(shownSessions(page)).toHaveCount(23);
    await expect(sessionItem(page, 'Lunch')).toBeVisible();
  });

  test('the schedule summarizes the hidden categories along with General', async ({ page }) => {
    const modal = await openFilter(page);
    await modal.getByRole('checkbox', { name: 'General' }).click();
    await modal.getByRole('checkbox', { name: 'Angular' }).click();
    await applyFilter(page);

    await expect(shownSessions(page)).toHaveCount(17);
    await expect(
      visibleButton(page, isIos() ? 'Filtered by: 6 of 7 Categories, No General' : '6 of 7 Categories, No General'),
    ).toBeVisible();
  });

  test('checking only General after Deselect All shows only the general events', async ({ page }) => {
    const modal = await openFilter(page);
    await modal.getByRole('button', { name: 'Deselect All' }).click();
    await modal.getByRole('checkbox', { name: 'General' }).click();
    await applyFilter(page);

    await expect(shownSessions(page)).toHaveText(generalEvents);
  });

  test('Deselect All empties the schedule and Select All brings every session back', async ({ page }) => {
    let modal = await openFilter(page);
    await modal.getByRole('button', { name: 'Deselect All' }).click();
    await expect(modal.getByRole('checkbox', { checked: true })).toHaveCount(0);
    await applyFilter(page);

    await expect(shownSessions(page)).toHaveCount(0);
    await expect(noSessionsFound(page)).toBeVisible();

    modal = await openFilter(page);
    await modal.getByRole('button', { name: 'Select All', exact: true }).click();
    await expect(modal.getByRole('checkbox', { checked: false })).toHaveCount(0);
    await applyFilter(page);

    await expect(shownSessions(page)).toHaveCount(23);
  });

  test('Reset in the filter deselects every category and turns off Favorites only', async ({ page }) => {
    test.skip(isIos(), 'iOS shows Cancel instead of Reset');
    const modal = await openFilter(page);
    const favoritesOnly = modal.getByRole('switch', { name: 'Favorites only' });
    await favoritesOnly.click();
    await expect(favoritesOnly).toBeChecked();

    await modal.getByRole('button', { name: 'Reset' }).click();
    await expect(modal.getByRole('checkbox', { checked: true })).toHaveCount(0);
    await expect(favoritesOnly).not.toBeChecked();

    await modal.getByRole('checkbox', { name: 'Angular' }).click();
    await applyFilter(page);

    // Reset also unchecks General, so only the Angular sessions show.
    await expect(shownSessions(page)).toHaveText(angularSessions);
  });

  test('Cancel in the filter closes it without applying the changes', async ({ page }) => {
    test.skip(!isIos(), 'Android shows Reset instead of Cancel');
    let modal = await openFilter(page);
    await modal.getByRole('checkbox', { name: 'Angular' }).click();
    await expect(modal.getByRole('checkbox', { name: 'Angular' })).not.toBeChecked();
    await modal.getByRole('switch', { name: 'Favorites only' }).click();

    await modal.getByRole('button', { name: 'Cancel' }).click();

    await expect(page.locator('ion-modal')).toHaveCount(0);
    await expect(shownSessions(page)).toHaveCount(23);
    modal = await openFilter(page);
    await expect(modal.getByRole('checkbox', { name: 'Angular' })).toBeChecked();
    await expect(modal.getByRole('switch', { name: 'Favorites only' })).not.toBeChecked();
  });

  test('search and the category filter combine', async ({ page }) => {
    const modal = await openFilter(page);
    await modal.getByRole('checkbox', { name: 'Community' }).click();
    await applyFilter(page);

    // Excluding Community hides its sessions but not the general events.
    await expect(sessionItem(page, 'Panel: Shipping Cross-Platform Apps at Scale')).toHaveCount(0);
    await expect(sessionItem(page, 'Registration and Badge Pickup')).toBeVisible();
    await expect(sessionItem(page, 'Lunch')).toBeVisible();

    const search = await openSearch(page);
    await search.fill('platform');

    await expect(shownSessions(page)).toHaveText([
      'Keynote: Building for Every Platform',
      'Designing Cross-Platform Experiences That Feel Native',
    ]);
    await expect(sessionItem(page, 'Panel: Shipping Cross-Platform Apps at Scale')).toHaveCount(0);
    await expect(sessionItem(page, 'Registration and Badge Pickup')).toHaveCount(0);
  });
});
