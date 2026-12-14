import { CUSTOM_ELEMENTS_SCHEMA, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';
import { ActionSheetController, AlertController, Config, provideIonicAngular } from '@ionic/angular';
import type { ActionSheetButton, AlertButton } from '@ionic/angular';

import { SettingsService } from '../../providers/settings.service';
import { UserService } from '../../providers/user.service';

import { SettingsPage } from './settings';

describe('SettingsPage', () => {
  let fixture: ComponentFixture<SettingsPage>;
  let settings: SettingsService;
  let user: UserService;
  let page: SettingsPage;

  beforeEach(async () => {
    await Preferences.clear();
    TestBed.configureTestingModule({
      imports: [SettingsPage],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [provideZonelessChangeDetection(), provideIonicAngular({ useSetInputAPI: true })],
    });
  });

  // Renders the page in the given mode.
  const render = async (mode: 'ios' | 'md') => {
    TestBed.overrideProvider(Config, { useValue: { get: (key: string) => (key === 'mode' ? mode : undefined) } });
    settings = TestBed.inject(SettingsService);
    user = TestBed.inject(UserService);
    fixture = TestBed.createComponent(SettingsPage);
    page = fixture.componentInstance;
    await fixture.whenStable();
  };

  const element = (): HTMLElement => fixture.nativeElement;
  const items = () => [...element().querySelectorAll('ion-item')];
  const item = (text: string) => items().find((candidate) => candidate.textContent?.includes(text));
  const toggle = () => element().querySelector('ion-toggle') as HTMLIonToggleElement;
  const clearFavoritesItem = () => item('Clear favorites') as HTMLIonItemElement;

  // Shows the page with the given favorites, as Ionic does when the page opens.
  const showWithFavorites = async (...names: string[]) => {
    names.forEach((name) => user.addFavorite(name));
    page.ionViewWillEnter();
    await fixture.whenStable();
  };

  // Returns the alert the page creates, with its buttons.
  const mockAlert = () => {
    const alert = { present: vi.fn().mockResolvedValue(undefined) };
    const create = vi
      .spyOn(fixture.debugElement.injector.get(AlertController), 'create')
      .mockResolvedValue(alert as unknown as HTMLIonAlertElement);
    return {
      create,
      button: (text: string) =>
        (create.mock.calls[0][0]?.buttons as AlertButton[]).find((button) => button.text === text),
    };
  };

  describe('in Material Design mode', () => {
    beforeEach(async () => {
      await render('md');
    });

    it('should show the theme with the current choice under it', () => {
      expect(item('Theme')?.querySelector('p')?.textContent?.trim()).toBe('System default');
    });

    it('should change the theme from the dialog', async () => {
      const { create, button } = mockAlert();

      item('Theme')?.click();
      await vi.waitFor(() => expect(create).toHaveBeenCalled());

      expect(create.mock.calls[0][0]?.header).toBe('Theme');
      expect(create.mock.calls[0][0]?.inputs?.map(({ label, checked }) => ({ label, checked }))).toEqual([
        { label: 'System default', checked: true },
        { label: 'Light', checked: false },
        { label: 'Dark', checked: false },
      ]);
      (button('OK')?.handler as (value: string) => void)('dark');
      await fixture.whenStable();

      expect(settings.appearance()).toBe('dark');
      expect(item('Theme')?.querySelector('p')?.textContent?.trim()).toBe('Dark');
    });

    it('should show the conference time zone setting turned on with a note', () => {
      expect(toggle().textContent?.trim()).toBe('Use conference time zone');
      expect(toggle().checked).toBe(true);
      expect(toggle().helperText).toBe("Turn off to show times in this device's time zone.");
    });

    it('should turn the conference time zone off when the toggle is turned off', async () => {
      toggle().dispatchEvent(new CustomEvent('ionChange', { detail: { checked: false } }));
      await fixture.whenStable();

      expect(settings.conferenceTimeZone()).toBe(false);
      expect(toggle().checked).toBe(false);
    });

    it('should show the time format with the current choice under it', () => {
      expect(item('Time format')?.querySelector('p')?.textContent?.trim()).toBe('System default');
    });

    it('should change the time format from the dialog', async () => {
      const { create, button } = mockAlert();

      item('Time format')?.click();
      await vi.waitFor(() => expect(create).toHaveBeenCalled());

      expect(create.mock.calls[0][0]?.header).toBe('Time format');
      expect(create.mock.calls[0][0]?.inputs?.map(({ label }) => label)).toEqual([
        'System default',
        '12-hour',
        '24-hour',
      ]);
      (button('OK')?.handler as (value: string) => void)('24h');
      await fixture.whenStable();

      expect(settings.timeFormat()).toBe('24h');
      expect(item('Time format')?.querySelector('p')?.textContent?.trim()).toBe('24-hour');
    });

    it('should disable Clear favorites when there are no favorites', async () => {
      await showWithFavorites();

      expect(clearFavoritesItem().disabled).toBe(true);
      expect(clearFavoritesItem().querySelector('p')?.textContent?.trim()).toBe('No favorite sessions');
    });

    it('should clear the favorites after the user confirms', async () => {
      await showWithFavorites('Lunch', 'Breakfast');
      expect(clearFavoritesItem().disabled).toBe(false);
      expect(clearFavoritesItem().querySelector('p')?.textContent?.trim()).toBe('2 favorite sessions');
      const { create, button } = mockAlert();

      clearFavoritesItem().click();
      await vi.waitFor(() => expect(create).toHaveBeenCalled());

      expect(create.mock.calls[0][0]?.header).toBe('Clear favorites?');
      expect(create.mock.calls[0][0]?.message).toBe('All 2 favorite sessions will be removed.');
      expect(user.favorites).toEqual(['Lunch', 'Breakfast']);
      (button('Clear')?.handler as () => void)();
      await fixture.whenStable();

      expect(user.favorites).toEqual([]);
      expect(clearFavoritesItem().disabled).toBe(true);
    });

    it('should keep the favorites when the user cancels', async () => {
      await showWithFavorites('Lunch');
      const { create, button } = mockAlert();

      clearFavoritesItem().click();
      await vi.waitFor(() => expect(create).toHaveBeenCalled());

      expect(create.mock.calls[0][0]?.message).toBe('Your favorite session will be removed.');
      expect(button('Cancel')?.role).toBe('cancel');
      expect(user.favorites).toEqual(['Lunch']);
    });

    it('should show the Ionic version and link to the source code and license', () => {
      expect(item('Ionic Framework')?.querySelector('p')?.textContent?.trim()).toMatch(/^\d+\.\d+\.\d+/);
      expect(item('Source code')?.getAttribute('href')).toBe('https://github.com/ionic-team/ionic-conference-app');
      expect(item('License')?.getAttribute('href')).toBe(
        'https://github.com/ionic-team/ionic-conference-app/blob/main/LICENSE',
      );
      expect(item('License')?.querySelector('p')?.textContent?.trim()).toBe('MIT');
    });
  });

  describe('in iOS mode', () => {
    beforeEach(async () => {
      await render('ios');
    });

    const radioGroup = () => element().querySelector('ion-radio-group') as HTMLIonRadioGroupElement;
    const select = () => element().querySelector('ion-select') as HTMLIonSelectElement;

    it('should list the appearance choices with the current one checked', () => {
      expect([...element().querySelectorAll('ion-radio')].map((radio) => radio.textContent?.trim())).toEqual([
        'System',
        'Light',
        'Dark',
      ]);
      expect(radioGroup().value).toBe('system');
    });

    it('should change the appearance when a choice is picked', async () => {
      radioGroup().dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'dark' } }));
      await fixture.whenStable();

      expect(settings.appearance()).toBe('dark');
      expect(radioGroup().value).toBe('dark');
    });

    it('should pick the time format from a popover menu', async () => {
      expect(select().getAttribute('label')).toBe('Time Format');
      expect(select().getAttribute('interface')).toBe('popover');
      expect([...element().querySelectorAll('ion-select-option')].map((option) => option.textContent?.trim())).toEqual([
        'System',
        '12-hour',
        '24-hour',
      ]);

      select().dispatchEvent(new CustomEvent('ionChange', { detail: { value: '24h' } }));
      await fixture.whenStable();

      expect(settings.timeFormat()).toBe('24h');
      expect(select().value).toBe('24h');
    });

    it('should explain the conference time zone setting below its group', () => {
      expect(toggle().textContent?.trim()).toBe('Use Conference Time Zone');
      expect(toggle().helperText).toBeUndefined();
      expect(element().querySelector('.group-footer')?.textContent?.trim()).toBe(
        "Turn off to show times in this device's time zone.",
      );
    });

    it('should confirm Clear Favorites with an action sheet', async () => {
      await showWithFavorites('Lunch', 'Breakfast');
      const actionSheet = { present: vi.fn().mockResolvedValue(undefined) };
      const create = vi
        .spyOn(fixture.debugElement.injector.get(ActionSheetController), 'create')
        .mockResolvedValue(actionSheet as unknown as HTMLIonActionSheetElement);

      item('Clear Favorites')?.click();
      await vi.waitFor(() => expect(create).toHaveBeenCalled());

      expect(create.mock.calls[0][0]?.header).toBe('This removes all 2 favorite sessions.');
      const buttons = create.mock.calls[0][0]?.buttons as ActionSheetButton[];
      expect(buttons.map(({ text, role }) => ({ text, role }))).toEqual([
        { text: 'Clear Favorites', role: 'destructive' },
        { text: 'Cancel', role: 'cancel' },
      ]);
      (buttons[0].handler as () => void)();
      await fixture.whenStable();

      expect(user.favorites).toEqual([]);
      expect((item('Clear Favorites') as HTMLIonItemElement).disabled).toBe(true);
    });

    it('should show the Ionic version and license at the end of their rows', () => {
      expect(item('Ionic Framework')?.querySelector('ion-note')?.textContent?.trim()).toMatch(/^\d+\.\d+\.\d+/);
      expect(item('Source Code')?.getAttribute('href')).toBe('https://github.com/ionic-team/ionic-conference-app');
      expect(item('License')?.querySelector('ion-note')?.textContent?.trim()).toBe('MIT');
    });
  });
});
