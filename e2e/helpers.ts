import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

// The iOS mode project runs the app with an iPhone user agent, the others in Android (md) mode.
export const isIos = (): boolean => test.info().project.name === 'Mobile Chrome (iOS mode)';

// Ionic keeps the pages it has shown in the DOM (hidden), so only look at visible elements.
export const visibleTitle = (page: Page): Locator => page.locator('ion-title').filter({ visible: true }).first();

// A button shown on the current page, found by its accessible name. Ionic keeps the pages it
// has shown in the DOM (hidden), so only look at visible buttons.
export const visibleButton = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

// A session in the schedule list, matched by its name.
export const sessionItem = (page: Page, name: string): Locator =>
  page.locator('ion-item-sliding').filter({ visible: true, has: page.getByRole('heading', { name, exact: true }) });

// The names of the sessions the schedule list shows, in order.
export const shownSessions = (page: Page): Locator =>
  page.locator('ion-item-sliding').filter({ visible: true }).getByRole('heading', { level: 3 });

// Turns the filter's Favorites only toggle on or off and applies the filter.
export const showFavoritesOnly = async (page: Page, on: boolean): Promise<void> => {
  await visibleButton(page, 'Filter').click();
  const modal = page.locator('ion-modal');
  const toggle = modal.getByRole('switch', { name: 'Favorites only' });
  if ((await toggle.isChecked()) !== on) {
    await toggle.click();
  }
  await expect(toggle).toBeChecked({ checked: on });
  await modal.getByRole('button', { name: 'Done' }).click();
  await expect(modal).toHaveCount(0);
};

export const openSchedule = async (page: Page): Promise<void> => {
  await page.goto('/app/tabs/schedule');
  await expect(shownSessions(page).first()).toBeVisible();
};

export const openMenu = async (page: Page): Promise<Locator> => {
  const menu = page.getByRole('navigation', { name: 'menu' });
  // Let the menu finish closing if a menu item was just tapped.
  await expect(menu).toBeHidden();
  // Right after a navigation the outgoing page's menu button can still be visible and then
  // disappear mid-click, so retry until the menu is open. Every menu button opens the same menu.
  await expect(async () => {
    if (!(await menu.isVisible())) {
      await page.getByRole('button', { name: 'menu' }).filter({ visible: true }).first().click({ timeout: 1000 });
    }
    await expect(menu).toBeVisible({ timeout: 1000 });
  }).toPass();
  return menu;
};

export const signIn = async (page: Page, username: string): Promise<void> => {
  await page.goto('/signin');
  await page.getByRole('textbox', { name: 'Username' }).fill(username);
  await page.getByRole('textbox', { name: 'Password' }).fill('secret');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
};

// Swipes a sliding list item to the left to reveal its options.
export const swipeOpen = async (page: Page, item: Locator): Promise<void> => {
  // Center the item so the floating share button at the bottom of the schedule does not cover it.
  await item.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  // Wait for an earlier swipe to finish closing the item.
  await expect(item).not.toHaveClass(/item-sliding-active-slide/);
  const box = await item.boundingBox();
  if (!box) {
    throw new Error('The item to swipe is not visible');
  }
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width - 20, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 50, y, { steps: 10 });
  await page.mouse.up();
  await expect(item).toHaveClass(/item-sliding-active-options-end/);
};

// Android shows an icon-only button named "back", iOS shows a "Back" label next to the icon. The iOS page
// transition animates a copy of the back button outside the pages, so only look inside them.
export const backButton = (page: Page): Locator =>
  page
    .locator('.ion-page')
    .getByRole('button', { name: /^back$/i })
    .filter({ visible: true });

// The session detail page currently shown.
export const sessionDetail = (page: Page): Locator => page.locator('page-session-detail').filter({ visible: true });
