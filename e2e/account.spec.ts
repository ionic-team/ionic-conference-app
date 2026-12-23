import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { isIos, signIn, openMenu, visibleTitle } from './helpers';

const expectLoggedIn = async (menu: Locator) => {
  await expect(menu.locator('.menu-user')).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Sign Out' })).toBeVisible();
  await expect(menu.locator('.menu-guest')).toHaveCount(0);
};

const expectLoggedOut = async (menu: Locator) => {
  await expect(menu.getByRole('link', { name: /^Sign In/ })).toBeVisible();
  await expect(menu.locator('.menu-user')).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Sign Out' })).toHaveCount(0);
};

// Opens the Account page from the menu, opening the menu first unless it's already open.
const openAccount = async (page: Page, menu?: Locator) => {
  menu ??= await openMenu(page);
  await menu.locator('.menu-user').click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(visibleTitle(page)).toHaveText('Account');
};

const accountUsername = (page: Page) => page.locator('page-account h2');

// On iOS, Ionic briefly clones a focused input while it scrolls it into view
const passwordInput = (page: Page) =>
  page.getByRole('textbox', { name: 'Password' }).and(page.locator(':not(.cloned-input)'));

test.describe('Account', () => {
  test('the menu starts logged out', async ({ page }) => {
    await page.goto('/app/tabs/schedule');

    await expectLoggedOut(await openMenu(page));
  });

  test('logging in marks the user as logged in', async ({ page }) => {
    await page.goto('/app/tabs/schedule');
    await expectLoggedOut(await openMenu(page));
    await page
      .getByRole('navigation', { name: 'menu' })
      .getByRole('link', { name: /^Sign In/ })
      .click();
    await expect(page).toHaveURL(/\/signin$/);
    await expect(visibleTitle(page)).toHaveText('Sign In');

    await page.getByRole('textbox', { name: 'Username' }).fill('ionitron');
    await page.getByRole('textbox', { name: 'Password' }).fill('secret');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expectLoggedIn(await openMenu(page));
  });

  test('logging in requires a username and a password', async ({ page }) => {
    await page.goto('/signin');

    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/signin$/);

    await page.getByRole('textbox', { name: 'Username' }).fill('ionitron');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/signin$/);

    await expectLoggedOut(await openMenu(page));
  });

  test('pressing Enter in the password field logs in', async ({ page }) => {
    await page.goto('/signin');

    await page.getByRole('textbox', { name: 'Username' }).fill('ionitron');
    await passwordInput(page).fill('secret');
    await passwordInput(page).press('Enter');

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expectLoggedIn(await openMenu(page));
  });

  for (const path of ['/signin', '/signup']) {
    test(`the password toggle on ${path} shows and hides the password`, async ({ page }) => {
      await page.goto(path);
      const password = passwordInput(page);
      await password.fill('secret');
      await expect(password).toHaveAttribute('type', 'password');

      await page.getByRole('button', { name: 'Show password' }).click();
      await expect(password).toHaveAttribute('type', 'text');

      await page.getByRole('button', { name: 'Hide password' }).click();
      await expect(password).toHaveAttribute('type', 'password');
    });
  }

  test('the Account page redirects to Sign In while logged out', async ({ page }) => {
    await page.goto('/account');

    await expect(page).toHaveURL(/\/signin$/);
    await expect(visibleTitle(page)).toHaveText('Sign In');
  });

  test('the Account page shows the username and can change it', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);
    await expect(accountUsername(page)).toHaveText('ionitron');

    await page.getByText('Change Username').click();
    const alert = page.locator('ion-alert');
    await expect(alert.getByRole('textbox')).toHaveValue('ionitron');
    await alert.getByRole('textbox').fill('ionic-fan');
    await alert.getByRole('button', { name: 'Ok' }).click();

    await expect(accountUsername(page)).toHaveText('ionic-fan');

    await page.reload();
    await expect(accountUsername(page)).toHaveText('ionic-fan');
  });

  test('the menu shows who is logged in and follows a username change', async ({ page }) => {
    await signIn(page, 'ionitron');
    let menu = await openMenu(page);
    await expect(menu.locator('.menu-user h2')).toHaveText('ionitron');

    await openAccount(page, menu);
    await page.getByText('Change Username').click();
    const alert = page.locator('ion-alert');
    await alert.getByRole('textbox').fill('ionic-fan');
    await alert.getByRole('button', { name: 'Ok' }).click();
    await expect(accountUsername(page)).toHaveText('ionic-fan');

    menu = await openMenu(page);
    await expect(menu.locator('.menu-user h2')).toHaveText('ionic-fan');
  });

  test('the Account page updates the picture from the library and can go back to the initials', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);
    const picture = page.locator('page-account .user-avatar img');
    await expect(picture).toHaveAttribute(
      'src',
      'https://api.dicebear.com/9.x/initials/svg?seed=ionitron&backgroundColor=e0eafc&textColor=0054e9&fontWeight=600',
    );

    await page.getByText('Update Picture').click();
    const actionSheet = page.locator('ion-action-sheet');
    await expect(actionSheet.getByRole('button', { name: 'Use Initials' })).toHaveCount(0);
    // On the web, the library opens the browser file picker
    const fileChooser = page.waitForEvent('filechooser');
    await actionSheet.getByRole('button', { name: 'Choose from Library' }).click();
    await (
      await fileChooser
    ).setFiles({
      name: 'me.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
        'base64',
      ),
    });

    await expect(picture).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
    const menu = await openMenu(page);
    await expect(menu.locator('.menu-user img')).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
    await menu.locator('.menu-user').click();

    await page.reload();
    await expect(picture).toHaveAttribute('src', /^data:image\/jpeg;base64,/);

    // Tapping the picture opens the same options
    await page.locator('page-account').getByLabel('Update Picture').click();
    await actionSheet.getByRole('button', { name: 'Use Initials' }).click();
    await expect(picture).toHaveAttribute(
      'src',
      'https://api.dicebear.com/9.x/initials/svg?seed=ionitron&backgroundColor=e0eafc&textColor=0054e9&fontWeight=600',
    );
  });

  test('tapping who is logged in at the top of the menu opens the Account page', async ({ page }) => {
    await signIn(page, 'ionitron');
    const menu = await openMenu(page);

    await menu.locator('.menu-user').click();

    await expect(page).toHaveURL(/\/account$/);
    await expect(accountUsername(page)).toHaveText('ionitron');
  });

  test('the Account page changes the password once it is entered twice the same way', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);
    await page.getByText('Change Password').click();
    const alert = page.locator('ion-alert');

    await alert.getByRole('button', { name: 'Ok' }).click();
    await expect(alert.getByText('Enter a new password')).toBeVisible();

    await alert.getByLabel('New Password').fill('new-secret');
    await alert.getByLabel('Confirm Password').fill('new-secrte');
    await alert.getByRole('button', { name: 'Ok' }).click();
    await expect(alert.getByText('The passwords do not match')).toBeVisible();

    await alert.getByLabel('Confirm Password').fill('new-secret');
    await alert.getByRole('button', { name: 'Ok' }).click();
    await expect(alert).toBeHidden();
    await expect(page.getByText('Your password has been changed.')).toBeVisible();
  });

  test('the Account page keeps the username when the change is cancelled', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);

    await page.getByText('Change Username').click();
    const alert = page.locator('ion-alert');
    await alert.getByRole('textbox').fill('ionic-fan');
    await alert.getByRole('button', { name: 'Cancel' }).click();
    await expect(alert).toHaveCount(0);

    await expect(accountUsername(page)).toHaveText('ionitron');
  });

  test('logging out from the menu returns to the logged-out state', async ({ page }) => {
    await signIn(page, 'ionitron');
    const menu = await openMenu(page);
    await expectLoggedIn(menu);

    await menu.getByRole('button', { name: 'Sign Out' }).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expectLoggedOut(await openMenu(page));

    await page.reload();
    await expectLoggedOut(await openMenu(page));
  });

  test('logging out from the Account page opens the sign in page', async ({ page }) => {
    await signIn(page, 'ionitron');
    await openAccount(page);

    await page.locator('page-account').getByText('Sign Out').click();
    const alert = page.locator('ion-alert');
    await expect(alert).toContainText('Sign Out?');
    await alert.getByRole('button', { name: 'Cancel' }).click();
    await expect(alert).toHaveCount(0);
    await expect(page).toHaveURL(/\/account$/);

    await page.locator('page-account').getByText('Sign Out').click();
    await alert.getByRole('button', { name: 'Sign Out' }).click();

    await expect(page).toHaveURL(/\/signin$/);
    await expect(visibleTitle(page)).toHaveText('Sign In');
    await expectLoggedOut(await openMenu(page));
  });

  test('logging in again after logging out from the Account page shows the schedule', async ({ page }) => {
    await signIn(page, 'ionitron');
    const menu = await openMenu(page);
    await openAccount(page, menu);

    await (await openMenu(page)).getByRole('button', { name: 'Sign Out' }).click();
    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expect(page.locator('page-account')).toBeHidden();

    await (await openMenu(page)).getByRole('link', { name: /^Sign In/ }).click();
    await expect(page).toHaveURL(/\/signin$/);
    await page.getByRole('textbox', { name: 'Username' }).fill('ionitron');
    await page.getByRole('textbox', { name: 'Password' }).fill('secret');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    await expect(page.locator('page-account')).toBeHidden();
    await expect(visibleTitle(page)).toHaveText('Schedule');
  });

  test('signing up logs the user in', async ({ page }) => {
    await page.goto('/signin');
    await page.getByRole('button', { name: 'Sign Up' }).click();
    await expect(page).toHaveURL(/\/signup$/);
    await expect(visibleTitle(page)).toHaveText('Sign Up');

    await page.getByRole('textbox', { name: 'Username' }).fill('newbie');
    await page.getByRole('textbox', { name: 'Password' }).fill('secret');
    await page.getByRole('button', { name: 'Create Account' }).click();

    await expect(page).toHaveURL(/\/app\/tabs\/schedule$/);
    const menu = await openMenu(page);
    await expectLoggedIn(menu);
    await openAccount(page, menu);
    await expect(accountUsername(page)).toHaveText('newbie');
  });

  test('the Sign In page links to Sign Up', async ({ page }) => {
    await page.goto('/app/tabs/schedule');
    const menu = await openMenu(page);
    await menu.getByRole('link', { name: /^Sign In/ }).click();
    await expect(visibleTitle(page)).toHaveText('Sign In');

    await page.getByRole('button', { name: 'Sign Up' }).click();

    await expect(page).toHaveURL(/\/signup$/);
    await expect(visibleTitle(page)).toHaveText('Sign Up');
  });

  test('the Sign Up page links back to Sign In', async ({ page }) => {
    await page.goto('/signup');
    await expect(visibleTitle(page)).toHaveText('Sign Up');

    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page).toHaveURL(/\/signin$/);
    await expect(visibleTitle(page)).toHaveText('Sign In');
  });

  test('signing up requires a username and a password', async ({ page }) => {
    await page.goto('/signup');

    await page.getByRole('textbox', { name: 'Username' }).fill('newbie');
    await page.getByRole('button', { name: 'Create Account' }).click();

    await expect(page).toHaveURL(/\/signup$/);
    await expectLoggedOut(await openMenu(page));
  });

  for (const form of [
    {
      name: 'Sign In',
      path: '/signin',
      selector: 'page-signin',
      button: 'Sign In',
    },
    {
      name: 'Sign Up',
      path: '/signup',
      selector: 'page-signup',
      button: 'Create Account',
    },
  ]) {
    test(`the ${form.name} page shows the required messages when submitted empty`, async ({ page }) => {
      await page.goto(form.path);
      const formPage = page.locator(form.selector);
      const button = formPage.getByRole('button', { name: form.button });
      const demoNote = formPage.getByText('This demo accepts any username and password.');
      await expect(demoNote).toBeVisible();
      const errors = isIos()
        ? ['Username and password are required']
        : ['Username is required', 'Password is required'];
      for (const error of errors) {
        await expect(formPage.getByText(error)).toBeHidden();
      }
      const buttonTop = (await button.boundingBox())?.y;

      await button.click();

      for (const error of errors) {
        await expect(formPage.getByText(error)).toBeVisible();
      }
      await expect(demoNote).toBeVisible();
      // The errors fill the line kept for them under the fields, so the form does not move. The exception is
      // iOS on a short screen like this one, which makes room between the message and the button.
      const moved = ((await button.boundingBox())?.y ?? 0) - (buttonTop ?? 0);
      expect(moved).toBe(isIos() ? 12 : 0);
      await expect(page).toHaveURL(new RegExp(`${form.path}$`));
    });

    test(`the ${form.name} page shows a required message when an empty field is left`, async ({ page }) => {
      await page.goto(form.path);
      const formPage = page.locator(form.selector);
      const username = formPage.getByRole('textbox', { name: 'Username' });

      await username.focus();
      await username.blur();

      await expect(formPage.getByText('Username is required')).toBeVisible();
      await expect(formPage.getByText('Password is required')).toBeHidden();

      await username.fill('ionitron');
      await expect(formPage.getByText('Username is required')).toBeHidden();
    });
  }

  test('logging in survives a reload', async ({ page }) => {
    await signIn(page, 'ionitron');
    await expectLoggedIn(await openMenu(page));

    await page.reload();

    const menu = await openMenu(page);
    await expectLoggedIn(menu);
    await openAccount(page, menu);
    await expect(accountUsername(page)).toHaveText('ionitron');
  });
});
