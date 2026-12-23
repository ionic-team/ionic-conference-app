import { expect, test } from '@playwright/test';

import { signIn, visibleTitle } from './helpers';

// Chromium's fake camera stands in for a real one, and the camera permission is granted up front.
// Launch options start a new browser, so these tests live in their own file.
test.use({
  launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  permissions: ['camera'],
});

test.describe('Account picture from the camera', () => {
  test('Take Photo opens the camera and uses the photo taken', async ({ page }) => {
    await signIn(page, 'ionitron');
    await page.goto('/account');
    await expect(visibleTitle(page)).toHaveText('Account');
    const picture = page.locator('page-account .user-avatar img');

    await page.getByText('Update Picture').click();
    await page.locator('ion-action-sheet').getByRole('button', { name: 'Take Photo' }).click();
    const camera = page.locator('pwa-camera');
    await camera.locator('.shutter').click();
    await camera.locator('.accept-use').click();

    await expect(picture).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
  });
});
