import { CUSTOM_ELEMENTS_SCHEMA, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';
import { AlertController, provideIonicAngular } from '@ionic/angular';
import type { AlertButton } from '@ionic/angular';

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
    await TestBed.configureTestingModule({
      imports: [SettingsPage],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [provideZonelessChangeDetection(), provideIonicAngular({ useSetInputAPI: true })],
    }).compileComponents();

    settings = TestBed.inject(SettingsService);
    user = TestBed.inject(UserService);
    fixture = TestBed.createComponent(SettingsPage);
    page = fixture.componentInstance;
    await fixture.whenStable();
  });

  const element = (): HTMLElement => fixture.nativeElement;
  const radioGroup = () => element().querySelector('ion-radio-group') as HTMLIonRadioGroupElement;
  const toggle = () => element().querySelector('ion-toggle') as HTMLIonToggleElement;
  const select = () => element().querySelector('ion-select') as HTMLIonSelectElement;
  const clearFavoritesItem = () =>
    [...element().querySelectorAll('ion-item')].find((item) => item.textContent?.includes('Clear Favorites'));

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

  it('should list the appearance choices with the current one selected', () => {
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

  it('should show the conference time zone setting turned on', () => {
    expect(toggle().textContent?.trim()).toBe('Use conference time zone');
    expect(toggle().checked).toBe(true);
  });

  it('should turn the conference time zone off when the toggle is turned off', async () => {
    toggle().dispatchEvent(new CustomEvent('ionChange', { detail: { checked: false } }));
    await fixture.whenStable();

    expect(settings.conferenceTimeZone()).toBe(false);
    expect(toggle().checked).toBe(false);
  });

  it('should list the time formats with System selected', () => {
    expect(select().getAttribute('label')).toBe('Time Format');
    expect([...element().querySelectorAll('ion-select-option')].map((option) => option.textContent?.trim())).toEqual([
      'System',
      '12-hour',
      '24-hour',
    ]);
    expect(select().value).toBe('system');
  });

  it('should change the time format when one is picked', async () => {
    select().dispatchEvent(new CustomEvent('ionChange', { detail: { value: '24h' } }));
    await fixture.whenStable();

    expect(settings.timeFormat()).toBe('24h');
    expect(select().value).toBe('24h');
  });

  it('should disable Clear Favorites when there are no favorites', async () => {
    await showWithFavorites();

    expect((clearFavoritesItem() as HTMLIonItemElement).disabled).toBe(true);
  });

  it('should clear the favorites after the user confirms', async () => {
    await showWithFavorites('Lunch', 'Breakfast');
    expect((clearFavoritesItem() as HTMLIonItemElement).disabled).toBe(false);
    const { create, button } = mockAlert();

    clearFavoritesItem()?.click();
    await vi.waitFor(() => expect(create).toHaveBeenCalled());

    expect(create.mock.calls[0][0]?.message).toBe('Remove all 2 favorite sessions?');
    expect(user.favorites).toEqual(['Lunch', 'Breakfast']);
    (button('Clear')?.handler as () => void)();
    await fixture.whenStable();

    expect(user.favorites).toEqual([]);
    expect((clearFavoritesItem() as HTMLIonItemElement).disabled).toBe(true);
  });

  it('should keep the favorites when the user cancels', async () => {
    await showWithFavorites('Lunch');
    const { create, button } = mockAlert();

    clearFavoritesItem()?.click();
    await vi.waitFor(() => expect(create).toHaveBeenCalled());

    expect(create.mock.calls[0][0]?.message).toBe('Remove your favorite session?');
    expect(button('Cancel')?.role).toBe('cancel');
    expect(user.favorites).toEqual(['Lunch']);
  });

  it('should show the Ionic version and link to the source code and license', () => {
    const items = [...element().querySelectorAll('ion-item')];
    const item = (text: string) => items.find((candidate) => candidate.textContent?.includes(text));

    expect(item('Ionic Framework')?.querySelector('ion-note')?.textContent?.trim()).toMatch(/^\d+\.\d+\.\d+/);
    expect(item('Source Code')?.getAttribute('href')).toBe('https://github.com/ionic-team/ionic-conference-app');
    expect(item('License')?.getAttribute('href')).toBe(
      'https://github.com/ionic-team/ionic-conference-app/blob/main/LICENSE',
    );
    expect(item('License')?.querySelector('ion-note')?.textContent?.trim()).toBe('MIT');
  });
});
