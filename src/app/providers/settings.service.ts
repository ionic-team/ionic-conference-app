import { computed, Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

export type Appearance = 'system' | 'light' | 'dark';
export type TimeFormat = 'system' | '12h' | '24h';

const APPEARANCE = 'appearance';
const CONFERENCE_TIME_ZONE = 'conference_time_zone';
const TIME_FORMAT = 'time_format';
const APPEARANCES: Appearance[] = ['system', 'light', 'dark'];

const TIME_FORMATS: TimeFormat[] = ['system', '12h', '24h'];

const toAppearance = (value: unknown): Appearance | undefined => APPEARANCES.find((choice) => choice === value);
const toTimeFormat = (value: unknown): TimeFormat | undefined => TIME_FORMATS.find((choice) => choice === value);

// Whether the device shows times on a 24-hour clock.
const deviceUses24Hour = (): boolean => {
  const { hourCycle } = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
  return hourCycle === 'h23' || hourCycle === 'h24';
};

@Injectable({
  providedIn: 'root',
})
export class SettingsService {
  readonly appearance = signal<Appearance>('system');
  private systemDark = signal(false);
  readonly dark = computed(() => this.appearance() === 'dark' || (this.appearance() === 'system' && this.systemDark()));
  // Whether the schedule shows times in the conference time zone instead of the device time zone.
  readonly conferenceTimeZone = signal(true);
  readonly timeFormat = signal<TimeFormat>('system');
  // Whether times show on a 24-hour clock, following the device when the time format is System.
  readonly hour24 = computed(() => (this.timeFormat() === 'system' ? deviceUses24Hour() : this.timeFormat() === '24h'));
  // Set once the user changes a setting, so the saved one does not replace it.
  private picked = { appearance: false, conferenceTimeZone: false, timeFormat: false };

  // Follows the system color scheme and loads the saved settings. Returns a function that stops following it.
  async load(): Promise<() => void> {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => this.systemDark.set(event.matches);
    this.systemDark.set(prefersDark.matches);
    prefersDark.addEventListener('change', onChange);

    const [appearance, conferenceTimeZone, timeFormat] = await Promise.all([
      Preferences.get({ key: APPEARANCE }),
      Preferences.get({ key: CONFERENCE_TIME_ZONE }),
      Preferences.get({ key: TIME_FORMAT }),
    ]);
    const savedAppearance = toAppearance(appearance.value);
    if (savedAppearance && !this.picked.appearance) {
      this.appearance.set(savedAppearance);
    }
    if (conferenceTimeZone.value !== null && !this.picked.conferenceTimeZone) {
      this.conferenceTimeZone.set(conferenceTimeZone.value !== 'false');
    }
    const savedTimeFormat = toTimeFormat(timeFormat.value);
    if (savedTimeFormat && !this.picked.timeFormat) {
      this.timeFormat.set(savedTimeFormat);
    }

    return () => prefersDark.removeEventListener('change', onChange);
  }

  async setAppearance(value: unknown): Promise<void> {
    const appearance = toAppearance(value);
    if (!appearance) {
      return;
    }

    this.picked.appearance = true;
    this.appearance.set(appearance);
    await Preferences.set({ key: APPEARANCE, value: appearance });
  }

  async setConferenceTimeZone(on: boolean): Promise<void> {
    this.picked.conferenceTimeZone = true;
    this.conferenceTimeZone.set(on);
    await Preferences.set({ key: CONFERENCE_TIME_ZONE, value: String(on) });
  }

  async setTimeFormat(value: unknown): Promise<void> {
    const timeFormat = toTimeFormat(value);
    if (!timeFormat) {
      return;
    }

    this.picked.timeFormat = true;
    this.timeFormat.set(timeFormat);
    await Preferences.set({ key: TIME_FORMAT, value: timeFormat });
  }

  // The time zone to show schedule times in: the conference's, or the device's when the setting is off.
  scheduleTimeZone(conferenceTimeZone: string): string {
    return this.conferenceTimeZone() ? conferenceTimeZone : Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
}
