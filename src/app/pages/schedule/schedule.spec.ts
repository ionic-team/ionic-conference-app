import { CUSTOM_ELEMENTS_SCHEMA, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { AlertButton, IonItemSliding } from '@ionic/angular';
import { IonRouterOutlet, provideIonicAngular } from '@ionic/angular';
import { of } from 'rxjs';

import type { ScheduleDay, Session } from '../../interfaces/conference.interfaces';
import { ConferenceService } from '../../providers/conference.service';
import { SettingsService } from '../../providers/settings.service';
import { UserService } from '../../providers/user.service';
import type { ScheduleFilter } from '../schedule-filter/schedule-filter';
import { ScheduleFilterPage } from '../schedule-filter/schedule-filter';

import { SchedulePage } from './schedule';

const session = (id: string, name: string, hide = false): Session => ({
  id,
  name,
  hide,
  location: 'Hall 1',
  timeStart: '2047-05-15T09:00:00-05:00',
  timeEnd: '2047-05-15T09:30:00-05:00',
  tracks: ['Ionic'],
  speakerNames: [],
});

const day: ScheduleDay = {
  date: '2047-05-15',
  shownSessions: 2,
  groups: [
    { time: '2047-05-15T09:00:00-05:00', sessions: [session('1', 'Keynote'), session('2', 'Hidden talk', true)] },
    { time: '2047-05-15T10:00:00-05:00', sessions: [session('3', 'Workshop')] },
    { time: '2047-05-15T11:00:00-05:00', sessions: [session('4', 'Filtered out', true)], hide: true },
  ],
};

describe('SchedulePage', () => {
  let fixture: ComponentFixture<SchedulePage>;
  let app: SchedulePage;
  let confService: { getTimeline: ReturnType<typeof vi.fn>; load: ReturnType<typeof vi.fn> };
  let user: UserService;
  let slidingItem: { close: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    confService = {
      getTimeline: vi.fn().mockReturnValue(of(day)),
      load: vi.fn().mockReturnValue(
        of({
          timeZone: 'America/Chicago',
          tracks: [{ name: 'Angular' }, { name: 'Food' }, { name: 'Ionic' }],
          schedule: [
            day,
            { ...day, date: '2047-05-16', groups: [{ ...day.groups[0], time: '2047-05-16T08:00:00-05:00' }] },
          ],
        }),
      ),
    };
    slidingItem = { close: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [SchedulePage],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        provideZonelessChangeDetection(),
        provideIonicAngular({ useSetInputAPI: true }),
        provideRouter([]),
        { provide: ConferenceService, useValue: confService },
        { provide: IonRouterOutlet, useValue: { nativeEl: document.createElement('div') } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SchedulePage);
    app = fixture.componentInstance;
    user = TestBed.inject(UserService);
    // Ionic calls this when the page is shown, including the first time.
    app.ionViewWillEnter();
    fixture.detectChanges();
    await fixture.whenStable();
  });

  // Returns the alert the page created, with its buttons.
  const mockAlert = () => {
    const alert = { present: vi.fn().mockResolvedValue(undefined) };
    const create = vi.spyOn(app.alertCtrl, 'create').mockResolvedValue(alert as unknown as HTMLIonAlertElement);
    return {
      alert,
      create,
      button: (text: string) =>
        (create.mock.calls[0][0]?.buttons as AlertButton[]).find((button) => button.text === text),
    };
  };

  it('should load the whole timeline when the page is shown', () => {
    expect(confService.getTimeline).toHaveBeenCalledWith(0, '', [], false);
    expect(app.shownSessions()).toBe(2);
    expect(app.groups().map((group) => group.time)).toEqual([
      '2047-05-15T09:00:00-05:00',
      '2047-05-15T10:00:00-05:00',
      '2047-05-15T11:00:00-05:00',
    ]);
  });

  it('should render the shown sessions grouped by time', () => {
    const element: HTMLElement = fixture.nativeElement;
    const shownGroups = [...element.querySelectorAll('ion-item-group:not([hidden])')];

    expect(shownGroups.map((group) => group.querySelector('ion-label')?.textContent?.trim())).toEqual([
      '9:00 am',
      '10:00 am',
    ]);
    expect([...element.querySelectorAll('ion-item-sliding:not([hidden]) h3')].map((name) => name.textContent)).toEqual([
      'Keynote',
      'Workshop',
    ]);
    expect(element.querySelector('ion-list-header')?.hasAttribute('hidden')).toBe(true);
  });

  it('should show times in the device time zone when the conference time zone is turned off', async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'America/New_York',
    } as Intl.ResolvedDateTimeFormatOptions);
    onTestFinished(() => {
      vi.restoreAllMocks();
    });

    await TestBed.inject(SettingsService).setConferenceTimeZone(false);
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    expect(
      [...element.querySelectorAll('ion-item-group:not([hidden]) ion-item-divider ion-label')].map((label) =>
        label.textContent?.trim(),
      ),
    ).toEqual(['10:00 am', '11:00 am']);
  });

  it('should show times on a 24-hour clock when that time format is picked', async () => {
    await TestBed.inject(SettingsService).setTimeFormat('24h');
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    expect(
      [...element.querySelectorAll('ion-item-group:not([hidden]) ion-item-divider ion-label')].map((label) =>
        label.textContent?.trim(),
      ),
    ).toEqual(['09:00', '10:00']);
    expect(element.querySelector('ion-item-sliding:not([hidden]) p')?.textContent).toContain('09:00 — 09:30');
  });

  it('should show one segment button per conference day', () => {
    const element: HTMLElement = fixture.nativeElement;
    const buttons = [...element.querySelectorAll('ion-segment-button')];

    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['Wed 15', 'Thu 16']);
    // ion-segment-button moves aria-label from the host onto its inner button, so check the labels it was given.
    expect(app.days().map((day) => day.fullLabel)).toEqual(['Wednesday, May 15', 'Thursday, May 16']);
  });

  it('should load the timeline of the selected day and scroll back to the top', () => {
    const scrollToTop = vi.spyOn(app.content, 'scrollToTop').mockResolvedValue(undefined);

    app.selectDay('2047-05-16');

    expect(app.dayIndex).toBe(1);
    expect(scrollToTop).toHaveBeenCalled();
    expect(confService.getTimeline).toHaveBeenLastCalledWith(1, '', [], false);
  });

  it('should show the empty state when no session is shown', async () => {
    confService.getTimeline.mockReturnValue(of({ ...day, shownSessions: 0 }));

    app.updateSchedule();
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('ion-list')?.hasAttribute('hidden')).toBe(true);
    expect(element.querySelector('ion-list-header')?.hasAttribute('hidden')).toBe(false);
    expect(element.querySelector('ion-list-header')?.textContent?.trim()).toBe('No Sessions Found');
  });

  it('should reload the timeline with the current search text, excluded tracks and favorites setting', () => {
    app.queryText = 'ionic';
    app.excludeTrackNames = ['Angular'];
    app.favoritesOnly = true;

    app.updateSchedule();

    expect(confService.getTimeline).toHaveBeenLastCalledWith(0, 'ionic', ['Angular'], true);
  });

  it('should reload the timeline every time the page is shown, so favorite changes made elsewhere show', () => {
    app.favoritesOnly = true;
    confService.getTimeline.mockClear();
    confService.getTimeline.mockReturnValue(of({ ...day, shownSessions: 0 }));

    app.ionViewWillEnter();

    expect(confService.getTimeline).toHaveBeenCalledWith(0, '', [], true);
    expect(app.shownSessions()).toBe(0);
  });

  it('should mark the favorite sessions with a star', async () => {
    user.addFavorite('Workshop');

    app.updateSchedule();
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    const starred = [...element.querySelectorAll('ion-item-sliding')].filter((item) =>
      item.querySelector('ion-icon[aria-label="Favorite"]'),
    );
    expect(starred.map((item) => item.querySelector('h3')?.textContent)).toEqual(['Workshop']);
  });

  describe('filter indicator', () => {
    const element = () => fixture.nativeElement as HTMLElement;
    const text = (node: Element | null) => node?.textContent?.replace(/\s+/g, ' ').trim();
    const chips = () => [...element().querySelectorAll<HTMLButtonElement>('.filter-chip')];

    const applyFilters = async (favoritesOnly: boolean, excludeTrackNames: string[]) => {
      app.favoritesOnly = favoritesOnly;
      app.excludeTrackNames = excludeTrackNames;
      app.updateSchedule();
      fixture.detectChanges();
      await fixture.whenStable();
    };

    describe('Material Design', () => {
      it('should show unselected Favorites and Tracks chips when nothing is filtered', () => {
        expect(chips().map(text)).toEqual(['Favorites', 'Tracks']);
        expect(chips().map((chip) => chip.classList.contains('filter-chip-selected'))).toEqual([false, false]);
        expect(chips()[0].getAttribute('aria-pressed')).toBe('false');
      });

      it('should select the chips and count the shown tracks when filtered', async () => {
        await applyFilters(true, ['Angular']);

        expect(chips().map(text)).toEqual(['Favorites', '2 of 3 Tracks']);
        expect(chips().map((chip) => chip.classList.contains('filter-chip-selected'))).toEqual([true, true]);
        expect(chips()[0].getAttribute('aria-pressed')).toBe('true');
      });

      it('should name the track when only one track is shown', async () => {
        await applyFilters(false, ['Angular', 'Food']);

        expect(text(chips()[1])).toBe('Ionic');
      });

      it('should turn Favorites only on and off from the Favorites chip', async () => {
        chips()[0].click();
        await fixture.whenStable();

        expect(app.favoritesOnly).toBe(true);
        expect(confService.getTimeline).toHaveBeenLastCalledWith(0, '', [], true);

        chips()[0].click();
        await fixture.whenStable();

        expect(app.favoritesOnly).toBe(false);
        expect(confService.getTimeline).toHaveBeenLastCalledWith(0, '', [], false);
      });

      it('should open the filter from the Tracks chip', () => {
        const presentFilter = vi.spyOn(app, 'presentFilter').mockResolvedValue();

        expect(chips()[1].getAttribute('aria-haspopup')).toBe('dialog');
        chips()[1].click();

        expect(presentFilter).toHaveBeenCalled();
      });

      it('should show the days in the toolbar below the title', () => {
        expect(element().querySelectorAll('ion-header:not([collapse]) ion-segment').length).toBe(1);
        expect(element().querySelector('ion-header[collapse="condense"] ion-segment')).toBeNull();
      });

      it('should not show the Filtered by line', async () => {
        await applyFilters(true, ['Angular']);

        expect(element().querySelector('.filtered-by')).toBeNull();
      });
    });

    describe('iOS', () => {
      beforeEach(() => {
        app.ios = true;
        fixture.detectChanges();
      });

      it('should show the days below the large title and searchbar', () => {
        expect(element().querySelector('ion-header:not([collapse]) ion-segment')).toBeNull();
        expect(element().querySelectorAll('ion-header[collapse="condense"] ion-segment').length).toBe(1);
      });

      it('should show no Filtered by line or chips when nothing is filtered', () => {
        expect(element().querySelector('.filtered-by')).toBeNull();
        expect(chips()).toEqual([]);
      });

      it('should list the active filters in the Filtered by line', async () => {
        await applyFilters(true, ['Angular']);

        expect(text(element().querySelector('.filtered-by'))).toBe('Filtered by: Favorites, 2 of 3 Tracks');
      });

      it('should list only the track filter when favorites are not filtered', async () => {
        await applyFilters(false, ['Angular', 'Food']);

        expect(text(element().querySelector('.filtered-by'))).toBe('Filtered by: Ionic');
      });

      it('should open the filter from the Filtered by line', async () => {
        await applyFilters(true, []);
        const presentFilter = vi.spyOn(app, 'presentFilter').mockResolvedValue();

        expect(element().querySelector('.filtered-by')?.getAttribute('aria-haspopup')).toBe('dialog');
        element().querySelector<HTMLButtonElement>('.filtered-by')?.click();

        expect(presentFilter).toHaveBeenCalled();
      });
    });
  });

  it('should hand out a new groups array on every update so the view re-renders', () => {
    const before = app.groups();

    app.updateSchedule();

    expect(app.groups()).not.toBe(before);
    expect(app.groups()).toEqual(before);
  });

  describe('presentFilter', () => {
    const mockModal = (data: ScheduleFilter | undefined) => {
      const modal = {
        present: vi.fn().mockResolvedValue(undefined),
        onWillDismiss: vi.fn().mockResolvedValue({ data }),
      };
      const create = vi.spyOn(app.modalCtrl, 'create').mockResolvedValue(modal as unknown as HTMLIonModalElement);
      return { modal, create };
    };

    it('should open the filter with the excluded tracks and favorites setting', async () => {
      app.excludeTrackNames = ['Food'];
      app.favoritesOnly = true;
      const { modal, create } = mockModal(undefined);

      await app.presentFilter();

      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          component: ScheduleFilterPage,
          componentProps: { excludedTracks: ['Food'], favoritesOnly: true },
        }),
      );
      expect(modal.present).toHaveBeenCalled();
    });

    it('should reload the timeline with the tracks the filter excluded', async () => {
      mockModal({ excludedTracks: ['Angular', 'Food'], favoritesOnly: false });

      await app.presentFilter();

      expect(app.excludeTrackNames).toEqual(['Angular', 'Food']);
      expect(confService.getTimeline).toHaveBeenLastCalledWith(0, '', ['Angular', 'Food'], false);
    });

    it('should reload the timeline with only favorites when the filter turns it on', async () => {
      mockModal({ excludedTracks: [], favoritesOnly: true });

      await app.presentFilter();

      expect(app.favoritesOnly).toBe(true);
      expect(confService.getTimeline).toHaveBeenLastCalledWith(0, '', [], true);
    });

    it('should keep the filter when the modal is dismissed without data', async () => {
      app.excludeTrackNames = ['Food'];
      app.favoritesOnly = true;
      mockModal(undefined);
      confService.getTimeline.mockClear();

      await app.presentFilter();

      expect(app.excludeTrackNames).toEqual(['Food']);
      expect(app.favoritesOnly).toBe(true);
      expect(confService.getTimeline).not.toHaveBeenCalled();
    });
  });

  describe('favorites', () => {
    it('should add a session as a favorite and confirm it with a toast', async () => {
      const toast = { present: vi.fn().mockResolvedValue(undefined) };
      const createToast = vi.spyOn(app.toastCtrl, 'create').mockResolvedValue(toast as unknown as HTMLIonToastElement);

      await app.addFavorite(slidingItem as unknown as IonItemSliding, session('1', 'Keynote'));

      expect(user.hasFavorite('Keynote')).toBe(true);
      expect(slidingItem.close).toHaveBeenCalled();
      expect(createToast).toHaveBeenCalledWith(
        expect.objectContaining({ header: 'Keynote was successfully added as a favorite.' }),
      );
      expect(toast.present).toHaveBeenCalled();
    });

    it('should offer to remove a session that is already a favorite', async () => {
      user.addFavorite('Keynote');
      const { alert, create } = mockAlert();

      await app.addFavorite(slidingItem as unknown as IonItemSliding, session('1', 'Keynote'));

      expect(create).toHaveBeenCalledWith(expect.objectContaining({ header: 'Favorite already added' }));
      expect(alert.present).toHaveBeenCalled();
      expect(user.favorites).toEqual(['Keynote']);
    });

    it('should remove the favorite and reload the timeline when Remove is chosen', async () => {
      user.addFavorite('Keynote');
      const { button } = mockAlert();
      confService.getTimeline.mockClear();

      await app.removeFavorite(slidingItem as unknown as IonItemSliding, session('1', 'Keynote'), 'Remove Favorite');
      (button('Remove')?.handler as () => void)();

      expect(user.hasFavorite('Keynote')).toBe(false);
      expect(confService.getTimeline).toHaveBeenCalled();
      expect(slidingItem.close).toHaveBeenCalled();
    });

    it('should keep the favorite when Cancel is chosen', async () => {
      user.addFavorite('Keynote');
      const { create, button } = mockAlert();

      await app.removeFavorite(slidingItem as unknown as IonItemSliding, session('1', 'Keynote'), 'Remove Favorite');
      (button('Cancel')?.handler as () => void)();

      expect(create).toHaveBeenCalledWith(expect.objectContaining({ header: 'Remove Favorite' }));
      expect(user.hasFavorite('Keynote')).toBe(true);
      expect(slidingItem.close).toHaveBeenCalled();
    });
  });
});
