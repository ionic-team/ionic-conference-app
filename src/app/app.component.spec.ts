import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { CUSTOM_ELEMENTS_SCHEMA, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { Preferences } from '@capacitor/preferences';
import { MenuController, ToastController, provideIonicAngular } from '@ionic/angular';
import type { Mock } from 'vitest';

import { AppComponent } from './app.component';
import { routes } from './app.routes';
import { SettingsService } from './providers/settings.service';
import { UserService } from './providers/user.service';

describe('AppComponent', () => {
  let menuSpy: { toggle: Mock; enable: Mock };
  let userDataSpy: { isLoggedIn: Mock; logout: Mock; getUsername: Mock; getPicture: Mock };
  let swUpdateSpy;
  let app: AppComponent;
  let fixture: ComponentFixture<AppComponent>;

  beforeEach(async () => {
    await Preferences.clear();
    menuSpy = {
      toggle: vi.fn().mockName('MenuController.toggle'),
      enable: vi.fn().mockName('MenuController.enable'),
    };
    userDataSpy = {
      isLoggedIn: vi.fn().mockName('UserService.isLoggedIn'),
      logout: vi.fn().mockName('UserService.logout'),
      getUsername: vi.fn().mockName('UserService.getUsername').mockResolvedValue('ada'),
      getPicture: vi.fn().mockName('UserService.getPicture').mockResolvedValue(null),
    };
    userDataSpy.isLoggedIn.mockResolvedValue(false);
    swUpdateSpy = {
      available: vi.fn().mockName('SwUpdate.available'),
      activateUpdate: vi.fn().mockName('SwUpdate.activateUpdate'),
      versionUpdates: {
        subscribe: vi
          .fn()
          .mockName('subscribe')
          .mockReturnValue({ unsubscribe: () => {} }),
      },
    };

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        provideZonelessChangeDetection(),
        provideIonicAngular({ useSetInputAPI: true }),
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MenuController, useValue: menuSpy },
        { provide: UserService, useValue: userDataSpy },
        { provide: SwUpdate, useValue: swUpdateSpy },
      ],
    })
      // The component provides its own MenuController, so replace it there.
      .overrideComponent(AppComponent, {
        set: { providers: [{ provide: MenuController, useValue: menuSpy }, ToastController] },
      })
      .compileComponents();
  });

  const createApp = (): void => {
    fixture = TestBed.createComponent(AppComponent);
    app = fixture.debugElement.componentInstance;
    fixture.detectChanges();
  };

  // The labels of the menu items, without the list headers.
  const menuLabels = (): string[] =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('ion-menu ion-item ion-label')].map((label) =>
      (label.textContent ?? '').trim(),
    );

  describe('on start', () => {
    // Only fake setTimeout. jsdom also runs animation frames on it, so start() runs the pending timers before waiting.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    // The menu shows the saved login state 300 ms after the app starts.
    const start = async (loggedIn: boolean): Promise<void> => {
      userDataSpy.isLoggedIn.mockResolvedValue(loggedIn);
      createApp();
      await vi.advanceTimersByTimeAsync(300);
      await vi.runOnlyPendingTimersAsync();
      await fixture.whenStable();
    };

    it('should show a card to log in or sign up in the menu when logged out', async () => {
      await start(false);

      expect(app.loggedIn()).toBe(false);
      const guest = (fixture.nativeElement as HTMLElement).querySelector('.menu-guest');
      expect(guest?.querySelector('h2')?.textContent).toBe('Sign In');
      expect(guest?.getAttribute('routerLink')).toBe('/signin');
      expect(menuLabels()).not.toContain('Sign Out');
    });

    it('should restore a saved login', async () => {
      await start(true);

      expect(app.loggedIn()).toBe(true);
      expect((fixture.nativeElement as HTMLElement).querySelector('.menu-user')).not.toBeNull();
      expect(menuLabels()).toContain('Sign Out');
      expect((fixture.nativeElement as HTMLElement).querySelector('.menu-guest')).toBeNull();
    });

    it('should show who is logged in at the top of the menu', async () => {
      await start(true);

      const user = (fixture.nativeElement as HTMLElement).querySelector('.menu-user');
      expect(user?.querySelector('h2')?.textContent).toBe('ada');
      expect(user?.querySelector('ion-avatar img')?.getAttribute('src')).toBe(
        'https://api.dicebear.com/9.x/initials/svg?seed=ada&backgroundColor=e0eafc&textColor=0054e9&fontWeight=600',
      );
    });

    it('should not show a user at the top of the menu when logged out', async () => {
      await start(false);

      expect((fixture.nativeElement as HTMLElement).querySelector('.menu-user')).toBeNull();
    });

    it('should show Settings in the menu when logged out', async () => {
      await start(false);

      expect(menuLabels()).toContain('Settings');
    });

    it('should show Settings in the menu when logged in', async () => {
      await start(true);

      expect(menuLabels()).toEqual(expect.arrayContaining(['Sign Out', 'Settings']));
    });
  });

  describe('once started', () => {
    beforeEach(() => {
      createApp();
    });

    it('should create the app', () => {
      expect(app).toBeTruthy();
    });

    it('should reset the tutorial flag when opening the tutorial', async () => {
      await Preferences.set({ key: 'ion_did_tutorial', value: 'true' });
      vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

      await app.openTutorial();

      expect((await Preferences.get({ key: 'ion_did_tutorial' })).value).toBe('false');
    });

    it('should keep the tutorial flag and the menu when the tutorial does not open', async () => {
      await Preferences.set({ key: 'ion_did_tutorial', value: 'true' });
      vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(false);

      await app.openTutorial();

      expect((await Preferences.get({ key: 'ion_did_tutorial' })).value).toBe('true');
      expect(menuSpy.enable).not.toHaveBeenCalledWith(false);
    });

    it('should group the menu into Conference and App', () => {
      const headers = [...(fixture.nativeElement as HTMLElement).querySelectorAll('ion-menu ion-list-header')];

      expect(headers.map((header) => header.textContent?.trim())).toEqual(['Conference', 'App']);
      expect((fixture.nativeElement as HTMLElement).querySelector('.menu-brand h2')?.textContent).toBe(
        'Ionic Conference',
      );
    });

    it('should show the new name in the menu after user:username', async () => {
      window.dispatchEvent(new CustomEvent('user:login'));
      await vi.waitFor(() => expect(app.username()).toBe('ada'));

      userDataSpy.getUsername.mockResolvedValue('grace');
      window.dispatchEvent(new CustomEvent('user:username'));

      await vi.waitFor(() => expect(app.username()).toBe('grace'));
    });

    it('should show the new picture in the menu after user:picture', async () => {
      window.dispatchEvent(new CustomEvent('user:login'));
      await vi.waitFor(() => expect(app.username()).toBe('ada'));

      userDataSpy.getPicture.mockResolvedValue('data:image/jpeg;base64,abc');
      window.dispatchEvent(new CustomEvent('user:picture'));

      await vi.waitFor(() => expect(app.picture()).toBe('data:image/jpeg;base64,abc'));
    });

    it('should list the conference pages in the menu', () => {
      expect(menuLabels()).toEqual(
        expect.arrayContaining(['Schedule', 'Speakers', 'Map', 'About', 'Support', 'Show Tutorial']),
      );
    });

    it.each(['user:login', 'user:signup'])('should show Account and Sign Out in the menu after %s', async (event) => {
      window.dispatchEvent(new CustomEvent(event));

      await vi.waitFor(() => expect(app.loggedIn()).toBe(true));
      await fixture.whenStable();
      expect((fixture.nativeElement as HTMLElement).querySelector('.menu-user')).not.toBeNull();
      expect(menuLabels()).toContain('Sign Out');
      expect((fixture.nativeElement as HTMLElement).querySelector('.menu-guest')).toBeNull();
    });

    it('should show the logged-out menu again after user:logout', async () => {
      window.dispatchEvent(new CustomEvent('user:login'));
      await vi.waitFor(() => expect(app.loggedIn()).toBe(true));

      window.dispatchEvent(new CustomEvent('user:logout'));

      await vi.waitFor(() => expect(app.loggedIn()).toBe(false));
      await fixture.whenStable();
      expect((fixture.nativeElement as HTMLElement).querySelector('.menu-guest')).not.toBeNull();
      expect(menuLabels()).not.toContain('Sign Out');
    });

    it('should log out and open the schedule', async () => {
      userDataSpy.logout.mockResolvedValue(undefined);
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

      app.logout();

      expect(userDataSpy.logout).toHaveBeenCalled();
      await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/app/tabs/schedule'));
    });

    it('should disable the menu and open the tutorial', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

      await app.openTutorial();

      expect(menuSpy.enable).toHaveBeenCalledWith(false);
      expect(navigate).toHaveBeenCalledWith('/tutorial');
    });
  });

  describe('appearance', () => {
    afterEach(() => {
      document.documentElement.classList.remove('ion-palette-dark');
    });

    // Runs the effect that applies the palette before reading it.
    const isDark = (): boolean => {
      TestBed.tick();
      return document.documentElement.classList.contains('ion-palette-dark');
    };

    it('should apply the dark palette while the appearance is dark', async () => {
      createApp();
      const settings = TestBed.inject(SettingsService);

      await settings.setAppearance('dark');
      expect(isDark()).toBe(true);

      await settings.setAppearance('light');
      expect(isDark()).toBe(false);
    });

    it('should load the saved appearance on start', async () => {
      await Preferences.set({ key: 'appearance', value: 'dark' });
      createApp();

      await vi.waitFor(() => expect(isDark()).toBe(true));
    });
  });
});
