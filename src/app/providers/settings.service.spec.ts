import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';

import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  let settings: SettingsService;
  let systemDarkListeners: ((event: { matches: boolean }) => void)[];

  // Reports whether the system prefers dark mode, and keeps the listeners so a test can change it.
  const mockSystemDarkMode = (matches: boolean): void => {
    systemDarkListeners = [];
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query === '(prefers-color-scheme: dark)' && matches,
          media: query,
          onchange: null,
          addListener: () => undefined,
          removeListener: () => undefined,
          addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
            if (query === '(prefers-color-scheme: dark)') {
              systemDarkListeners.push(listener);
            }
          },
          removeEventListener: () => undefined,
          dispatchEvent: () => false,
        }) as unknown as MediaQueryList,
    );
  };

  beforeEach(async () => {
    await Preferences.clear();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    settings = TestBed.inject(SettingsService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('appearance', () => {
    it('should be dark when the system prefers dark mode', async () => {
      mockSystemDarkMode(true);

      await settings.load();

      expect(settings.appearance()).toBe('system');
      expect(settings.dark()).toBe(true);
    });

    it('should be light when the system prefers light mode', async () => {
      mockSystemDarkMode(false);

      await settings.load();

      expect(settings.dark()).toBe(false);
    });

    it('should use the saved appearance over the system setting', async () => {
      await Preferences.set({ key: 'appearance', value: 'light' });
      mockSystemDarkMode(true);

      await settings.load();

      expect(settings.appearance()).toBe('light');
      expect(settings.dark()).toBe(false);
    });

    it('should use the system setting when the saved appearance is not a choice', async () => {
      await Preferences.set({ key: 'appearance', value: 'true' });
      mockSystemDarkMode(true);

      await settings.load();

      expect(settings.appearance()).toBe('system');
      expect(settings.dark()).toBe(true);
    });

    it('should follow the system setting only when System is picked', async () => {
      mockSystemDarkMode(false);
      await settings.load();

      systemDarkListeners.forEach((listener) => listener({ matches: true }));
      expect(settings.dark()).toBe(true);

      await settings.setAppearance('light');
      expect(settings.dark()).toBe(false);
      systemDarkListeners.forEach((listener) => listener({ matches: true }));
      expect(settings.dark()).toBe(false);

      await settings.setAppearance('system');
      expect(settings.dark()).toBe(true);
      systemDarkListeners.forEach((listener) => listener({ matches: false }));
      expect(settings.dark()).toBe(false);
    });

    it('should save the appearance when the user picks one', async () => {
      mockSystemDarkMode(false);
      await settings.load();

      await settings.setAppearance('dark');

      expect(settings.dark()).toBe(true);
      expect((await Preferences.get({ key: 'appearance' })).value).toBe('dark');
    });

    it('should ignore a value that is not an appearance', async () => {
      mockSystemDarkMode(false);
      await settings.load();

      await settings.setAppearance('blue');

      expect(settings.appearance()).toBe('system');
      expect((await Preferences.get({ key: 'appearance' })).value).toBeNull();
    });

    it('should keep the picked appearance when the saved one loads after it', async () => {
      await Preferences.set({ key: 'appearance', value: 'light' });
      mockSystemDarkMode(false);

      const loading = settings.load();
      await settings.setAppearance('dark');
      await loading;

      expect(settings.appearance()).toBe('dark');
      expect(settings.dark()).toBe(true);
    });
  });

  describe('time format', () => {
    // Reports the hour cycle the device uses for its locale.
    const mockDeviceHourCycle = (hourCycle: Intl.ResolvedDateTimeFormatOptions['hourCycle']): void => {
      vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
        hourCycle,
      } as Intl.ResolvedDateTimeFormatOptions);
    };

    beforeEach(() => {
      mockSystemDarkMode(false);
    });

    it('should follow the device clock by default', async () => {
      await settings.load();
      expect(settings.timeFormat()).toBe('system');

      mockDeviceHourCycle('h23');
      expect(settings.hour24()).toBe(true);
    });

    it('should use a 12-hour clock when the device does', async () => {
      mockDeviceHourCycle('h12');

      await settings.load();

      expect(settings.hour24()).toBe(false);
    });

    it('should save the time format when the user picks one', async () => {
      mockDeviceHourCycle('h12');
      await settings.load();

      await settings.setTimeFormat('24h');

      expect(settings.hour24()).toBe(true);
      expect((await Preferences.get({ key: 'time_format' })).value).toBe('24h');
    });

    it('should load the saved time format', async () => {
      await Preferences.set({ key: 'time_format', value: '12h' });
      mockDeviceHourCycle('h23');

      await settings.load();

      expect(settings.timeFormat()).toBe('12h');
      expect(settings.hour24()).toBe(false);
    });

    it('should ignore a value that is not a time format', async () => {
      await settings.load();

      await settings.setTimeFormat('36h');

      expect(settings.timeFormat()).toBe('system');
      expect((await Preferences.get({ key: 'time_format' })).value).toBeNull();
    });
  });

  describe('conference time zone', () => {
    const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    beforeEach(() => {
      mockSystemDarkMode(false);
    });

    it('should use the conference time zone by default', async () => {
      await settings.load();

      expect(settings.conferenceTimeZone()).toBe(true);
      expect(settings.scheduleTimeZone('America/Chicago')).toBe('America/Chicago');
    });

    it('should use the device time zone when the setting is off', async () => {
      await settings.load();

      await settings.setConferenceTimeZone(false);

      expect(settings.scheduleTimeZone('America/Chicago')).toBe(deviceTimeZone);
      expect((await Preferences.get({ key: 'conference_time_zone' })).value).toBe('false');
    });

    it('should load the saved setting', async () => {
      await Preferences.set({ key: 'conference_time_zone', value: 'false' });

      await settings.load();

      expect(settings.conferenceTimeZone()).toBe(false);
    });

    it('should keep the picked setting when the saved one loads after it', async () => {
      await Preferences.set({ key: 'conference_time_zone', value: 'false' });

      const loading = settings.load();
      await settings.setConferenceTimeZone(true);
      await loading;

      expect(settings.conferenceTimeZone()).toBe(true);
    });
  });
});
