import type { Page } from '@playwright/test';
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

const angularSessions = ["What's New in Angular", 'Bulding with Ionic and Angular'];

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
    await expect(shownSessions(page)).toHaveCount(20);

    const group = page.getByRole('group').filter({ hasText: '9:15 am' });
    // Sessions in a time slot are listed by start time.
    await expect(group.getByRole('heading', { level: 3 })).toHaveText([
      'University of Ionic',
      'Getting Started with Ionic',
      'Ionic Tooling',
    ]);
    await expect(sessionItem(page, 'Getting Started with Ionic')).toContainText('9:30 am — 9:45 am: Hall 2');
    await expect(noSessionsFound(page)).toBeHidden();
  });

  test('shows one tab per conference day with the first day selected', async ({ page }) => {
    await expect(dayButtons(page)).toHaveText(['Wed 15', 'Thu 16', 'Fri 17']);
    await expect(dayButton(page, 'Wednesday, May 15').getByRole('tab')).toHaveAttribute('aria-selected', 'true');
  });

  test('choosing a day lists the sessions of that day', async ({ page }) => {
    await dayButton(page, 'Thursday, May 16').click();

    await expect(shownSessions(page)).toHaveCount(17);
    await expect(sessionItem(page, 'Keynote: The Future of Ionic')).toBeVisible();
    await expect(sessionItem(page, 'Getting Started with Ionic')).toHaveCount(0);

    await dayButton(page, 'Wednesday, May 15').click();

    await expect(shownSessions(page)).toHaveCount(20);
  });

  test('search and filters carry over when switching days', async ({ page }) => {
    const search = await openSearch(page);
    await search.fill('Angular');
    await expect(shownSessions(page)).toHaveCount(2);

    await dayButton(page, 'Friday, May 17').click();

    await expect(sessionItem(page, 'Ionic and Angular: Lessons Learned')).toBeVisible();
    await expect(sessionItem(page, "What's New in Angular")).toHaveCount(0);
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
    const networks = ['Vimeo', 'Instagram', 'Twitter', 'Facebook'];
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
    await search.fill('lunch, breakfast');
    await expect(shownSessions(page)).toHaveText(['Breakfast', 'Lunch']);

    await search.fill('');
    await expect(shownSessions(page)).toHaveCount(20);
  });

  test('cancelling the search hides the searchbar and shows every session again', async ({ page }) => {
    test.skip(isIos(), 'iOS keeps the searchbar in the page without a cancel button');
    const search = await openSearch(page);
    const searchbar = page.locator('ion-searchbar').filter({ visible: true });
    await search.fill('angular');
    await expect(shownSessions(page)).toHaveText(angularSessions);

    await searchbar.getByRole('button', { name: 'cancel' }).click();

    await expect(searchbar).toHaveCount(0);
    await expect(shownSessions(page)).toHaveCount(20);
  });

  test('search shows an empty state when no session matches', async ({ page }) => {
    const search = await openSearch(page);
    await search.fill('xyzzy');

    await expect(shownSessions(page)).toHaveCount(0);
    await expect(noSessionsFound(page)).toBeVisible();

    await search.fill('');
    await expect(shownSessions(page)).toHaveCount(20);
    await expect(noSessionsFound(page)).toBeHidden();
  });

  test('Favorites only shows an empty state when there are no favorites', async ({ page }) => {
    await showFavoritesOnly(page, true);

    await expect(shownSessions(page)).toHaveCount(0);
    await expect(noSessionsFound(page)).toBeVisible();

    await showFavoritesOnly(page, false);
    await expect(shownSessions(page)).toHaveCount(20);
  });

  test('Favorites only shows only favorited sessions', async ({ page }) => {
    for (const name of ['Ionic Tooling', 'Lunch']) {
      const item = sessionItem(page, name);
      await swipeOpen(page, item);
      await item.getByRole('button', { name: 'Favorite' }).click();
      await expect(page.getByText(`${name} was successfully added as a favorite.`)).toBeVisible();
    }

    await showFavoritesOnly(page, true);

    await expect(shownSessions(page)).toHaveText(['Ionic Tooling', 'Lunch']);
    await expect(noSessionsFound(page)).toBeHidden();
  });

  test('removing a favorite while Favorites only is on hides it', async ({ page }) => {
    const item = sessionItem(page, 'Ionic Tooling');
    await swipeOpen(page, item);
    await item.getByRole('button', { name: 'Favorite' }).click();
    await showFavoritesOnly(page, true);
    await expect(shownSessions(page)).toHaveText(['Ionic Tooling']);

    await swipeOpen(page, item);
    await item.getByRole('button', { name: 'Remove' }).click();
    const alert = page.getByRole('alertdialog', { name: 'Remove Favorite' });
    await alert.getByRole('button', { name: 'Remove' }).click();

    await expect(shownSessions(page)).toHaveCount(0);
    await expect(noSessionsFound(page)).toBeVisible();
  });

  test('search and Favorites only combine', async ({ page }) => {
    for (const name of ['Ionic Tooling', 'Lunch']) {
      const item = sessionItem(page, name);
      await swipeOpen(page, item);
      await item.getByRole('button', { name: 'Favorite' }).click();
      await expect(page.getByText(`${name} was successfully added as a favorite.`)).toBeVisible();
    }
    await showFavoritesOnly(page, true);

    const search = await openSearch(page);
    await search.fill('ionic');

    await expect(shownSessions(page)).toHaveText(['Ionic Tooling']);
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
    await expect(sessionItem(page, 'Breakfast').getByRole('img', { name: 'Favorite' })).toHaveCount(0);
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
      const filteredBy = visibleButton(page, 'Filtered by: Favorites, 9 of 10 Tracks');
      await filteredBy.click();
      modal = page.locator('ion-modal');
      await expect(modal.getByText('Filter Sessions')).toBeVisible();
      return;
    }

    const favoritesChip = visibleButton(page, 'Favorites');
    await expect(favoritesChip).toHaveAttribute('aria-pressed', 'true');
    await favoritesChip.click();
    await expect(favoritesChip).toHaveAttribute('aria-pressed', 'false');
    await expect(shownSessions(page)).toHaveCount(18);

    await visibleButton(page, '9 of 10 Tracks').click();
    modal = page.locator('ion-modal');
    await expect(modal.getByText('Filter Sessions')).toBeVisible();
  });

  test('the filter can exclude a track and include it again', async ({ page }) => {
    let modal = await openFilter(page);
    await modal.getByRole('checkbox', { name: 'Angular' }).click();
    await expect(modal.getByRole('checkbox', { name: 'Angular' })).not.toBeChecked();
    await applyFilter(page);

    await expect(shownSessions(page)).toHaveCount(18);
    for (const name of angularSessions) {
      await expect(sessionItem(page, name)).toHaveCount(0);
    }
    await expect(sessionItem(page, 'Ionic Tooling')).toBeVisible();

    // The filter remembers the excluded track.
    modal = await openFilter(page);
    await expect(modal.getByRole('checkbox', { name: 'Angular' })).not.toBeChecked();
    await expect(modal.getByRole('checkbox', { name: 'Tooling' })).toBeChecked();
    await modal.getByRole('checkbox', { name: 'Angular' }).click();
    await applyFilter(page);

    await expect(shownSessions(page)).toHaveCount(20);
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

    await expect(shownSessions(page)).toHaveCount(20);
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

  test('Deselect All hides every session and Select All brings them back', async ({ page }) => {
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

    await expect(shownSessions(page)).toHaveCount(20);
  });

  test('Reset in the filter deselects every track and turns off Favorites only', async ({ page }) => {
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
    await expect(shownSessions(page)).toHaveCount(20);
    modal = await openFilter(page);
    await expect(modal.getByRole('checkbox', { name: 'Angular' })).toBeChecked();
    await expect(modal.getByRole('switch', { name: 'Favorites only' })).not.toBeChecked();
  });

  test('search and the track filter combine', async ({ page }) => {
    const modal = await openFilter(page);
    await modal.getByRole('checkbox', { name: 'Angular' }).click();
    await applyFilter(page);

    const search = await openSearch(page);
    await search.fill('ionic');

    await expect(shownSessions(page)).not.toHaveCount(0);
    await expect(sessionItem(page, 'Bulding with Ionic and Angular')).toHaveCount(0);
    await expect(sessionItem(page, 'Getting Started with Ionic')).toBeVisible();
    await expect(sessionItem(page, 'Breakfast')).toHaveCount(0);
  });
});
