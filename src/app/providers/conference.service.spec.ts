import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import conferenceData from '../../assets/data/data.json';
import type { ConferenceData, ScheduleDay } from '../interfaces/conference.interfaces';
import { formatTime } from '../util/schedule-time';

import { ConferenceService, GENERAL_FILTER } from './conference.service';
import { UserService } from './user.service';

const DATA_URL = 'assets/data/data.json';

// The names of the sessions a timeline shows, in order.
const shownNames = (day: ScheduleDay) =>
  day.groups.flatMap((group) => group.sessions.filter((session) => !session.hide).map((session) => session.name));

// The time slots a timeline shows, as clock times at the venue.
const shownGroups = (day: ScheduleDay) =>
  day.groups.filter((group) => !group.hide).map((group) => formatTime(group.time, conferenceData.timeZone));

describe('ConferenceService', () => {
  let service: ConferenceService;
  let httpTesting: HttpTestingController;
  let user: UserService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ConferenceService);
    httpTesting = TestBed.inject(HttpTestingController);
    user = TestBed.inject(UserService);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  // Runs a request and answers it with a fresh copy of the real conference data, since the
  // service links speakers and sessions into the objects it receives.
  const respond = async <T>(request: Promise<T>): Promise<T> => {
    httpTesting.expectOne(DATA_URL).flush(structuredClone(conferenceData) as ConferenceData);
    return request;
  };

  const timeline = (queryText?: string, excludeCategories?: string[], favoritesOnly?: boolean, dayIndex = 0) =>
    respond(firstValueFrom(service.getTimeline(dayIndex, queryText, excludeCategories, favoritesOnly)));

  describe('load', () => {
    it('should fetch the conference data once and reuse it', async () => {
      const data = await respond(firstValueFrom(service.load()));

      expect(data.timeZone).toBe('America/Chicago');
      expect(data.schedule.map((day) => day.date)).toEqual(['2027-10-12', '2027-10-13', '2027-10-14']);
      expect(data.speakers.length).toBe(13);
      expect(await firstValueFrom(service.load())).toBe(data);
      httpTesting.expectNone(DATA_URL);
    });

    it('should share one request between loads that start before it finishes', async () => {
      const first = firstValueFrom(service.load());
      const second = firstValueFrom(service.load());

      const data = await respond(first);
      expect(await second).toBe(data);
    });

    it('should link each session to its speakers and each speaker to their sessions', async () => {
      const data = await respond(firstValueFrom(service.load()));
      const sessions = data.schedule.flatMap((day) => day.groups).flatMap((group) => group.sessions);
      const designing = sessions.find((session) => session.name === 'Designing for iOS and Material Design');
      const rachel = data.speakers.find((speaker) => speaker.name === 'Rachel Rabbit');

      expect(designing?.speakers?.map((speaker) => speaker.name)).toEqual(['Molly Mouse', 'Isabella Iguana']);
      // A speaker is linked to their sessions on every day, in schedule order.
      expect(rachel?.sessions?.map((session) => session.name)).toEqual([
        'Keynote: Building for Every Platform',
        'Modern React Patterns for Ionic Apps',
        'Panel: Shipping Cross-Platform Apps at Scale',
        'Error Boundaries and Resilient UI in Ionic React',
        'Lightning Talks',
        'Structuring Large Angular Apps',
        'Panel: Angular, React or Vue?',
      ]);
      expect(rachel?.sessions?.[0]).toBe(
        sessions.find((session) => session.name === 'Keynote: Building for Every Platform'),
      );
    });

    it('should give sessions without speakers an empty speaker list', async () => {
      const data = await respond(firstValueFrom(service.load()));
      const registration = data.schedule[0].groups[0].sessions.find(
        (session) => session.name === 'Registration and Badge Pickup',
      );

      expect(registration?.speakers).toEqual([]);
    });

    it('should skip speaker names that are not in the speaker list', () => {
      const data: ConferenceData = {
        timeZone: 'America/Chicago',
        schedule: [
          {
            date: '2047-05-15',
            groups: [
              {
                time: '2047-05-15T09:00:00-05:00',
                sessions: [
                  {
                    id: '1',
                    name: 'Keynote',
                    location: 'Hall 1',
                    timeStart: '2047-05-15T09:00:00-05:00',
                    timeEnd: '2047-05-15T10:00:00-05:00',
                    categories: ['Ionic'],
                    speakerNames: ['Nobody', 'Ada'],
                  },
                ],
              },
            ],
          },
        ],
        speakers: [{ id: '1', name: 'Ada' } as ConferenceData['speakers'][number]],
        categories: [],
        map: [],
      };

      service.processData(data);

      const keynote = data.schedule[0].groups[0].sessions[0];
      expect(keynote.speakers?.map((speaker) => speaker.name)).toEqual(['Ada']);
      expect(data.speakers[0].sessions).toEqual([keynote]);
    });
  });

  describe('getTimeline', () => {
    it('should show every session when nothing is filtered', async () => {
      const day = await timeline();

      expect(day.shownSessions).toBe(23);
      expect(shownGroups(day)).toEqual(day.groups.map((group) => formatTime(group.time, 'America/Chicago')));
    });

    it('should show the sessions of the requested day', async () => {
      const day = await timeline('', [], false, 1);

      expect(day.date).toBe('2027-10-13');
      expect(day.shownSessions).toBe(22);
      expect(shownNames(day)[1]).toBe("Keynote: What's Next for Cross-Platform Development");
    });

    it('should sort the sessions in each time slot by start time', async () => {
      const session = (id: string, name: string, timeStart: string) => ({
        id,
        name,
        location: 'Lecture Hall',
        timeStart,
        timeEnd: '2047-05-15T10:00:00-05:00',
        categories: ['Ionic'],
        speakerNames: [],
      });
      const data: ConferenceData = {
        timeZone: 'America/Chicago',
        schedule: [
          {
            date: '2047-05-15',
            groups: [
              {
                time: '2047-05-15T09:00:00-05:00',
                sessions: [
                  session('1', 'Third', '2047-05-15T09:30:00-05:00'),
                  session('2', 'First', '2047-05-15T09:00:00-05:00'),
                  session('3', 'Second', '2047-05-15T09:15:00-05:00'),
                ],
              },
            ],
          },
        ],
        speakers: [],
        categories: [],
        map: [],
      };

      const request = firstValueFrom(service.getTimeline(0));
      httpTesting.expectOne(DATA_URL).flush(data);
      const day = await request;

      expect(day.groups[0].sessions.map((s) => formatTime(s.timeStart, 'America/Chicago'))).toEqual([
        '9:00 am',
        '9:15 am',
        '9:30 am',
      ]);
      expect(day.groups[0].sessions.map((s) => s.name)).toEqual(['First', 'Second', 'Third']);
    });

    it('should show only the sessions whose name contains the search text, ignoring case', async () => {
      const day = await timeline('ANGULAR');

      expect(shownNames(day)).toEqual(['Modern Angular for Ionic Apps', 'State Management with Angular Signals']);
      expect(day.shownSessions).toBe(2);
      expect(shownGroups(day)).toEqual(['10:00 am', '1:30 pm']);
    });

    it('should show sessions matching any word of the search text', async () => {
      const day = await timeline('lunch, registration');

      expect(shownNames(day)).toEqual(['Registration and Badge Pickup', 'Lunch']);
    });

    it.each([
      ['dashes', 'lunch-panel'],
      ['dots', 'lunch.panel'],
      ['commas', 'lunch,panel'],
      ['extra spaces', '  lunch   panel '],
    ])('should split the search text on %s', async (_, queryText) => {
      const day = await timeline(queryText);

      expect(shownNames(day)).toEqual(['Lunch', 'Panel: Shipping Cross-Platform Apps at Scale']);
    });

    it('should show nothing when no session matches the search text', async () => {
      const day = await timeline('xyzzy');

      expect(day.shownSessions).toBe(0);
      expect(shownGroups(day)).toEqual([]);
    });

    it('should hide the sessions of excluded categories', async () => {
      const day = await timeline('', ['Community', 'Ionic']);
      const names = shownNames(day);

      expect(day.shownSessions).toBe(17);
      expect(names).not.toContain('Panel: Shipping Cross-Platform Apps at Scale');
      expect(names).not.toContain('Getting Started with Ionic');
      expect(shownGroups(day)).not.toContain('2:30 pm');
    });

    it('should keep general events with no category when categories are excluded', async () => {
      const day = await timeline('', ['Community', 'Angular']);
      const names = shownNames(day);

      expect(names).toContain('Registration and Badge Pickup');
      expect(names).toContain('Coffee Break');
      expect(names).toContain('Lunch');
      expect(names).toContain('Welcome Reception');
      expect(shownGroups(day)).toContain('7:30 am');
      expect(shownGroups(day)).toContain('3:30 pm');
    });

    it('should hide the general events with no category when General is excluded', async () => {
      const day = await timeline('', [GENERAL_FILTER]);
      const names = shownNames(day);

      expect(day.shownSessions).toBe(19);
      expect(names).not.toContain('Registration and Badge Pickup');
      expect(names).not.toContain('Coffee Break');
      expect(names).not.toContain('Lunch');
      expect(names).not.toContain('Welcome Reception');
      expect(names).toContain('Keynote: Building for Every Platform');
      expect(shownGroups(day)).not.toContain('7:30 am');
      expect(shownGroups(day)).not.toContain('5:00 pm');
    });

    it('should show nothing when General and every category are excluded', async () => {
      const allCategories = conferenceData.categories.map((category) => category.name);
      const day = await timeline('', [GENERAL_FILTER, ...allCategories]);

      expect(day.shownSessions).toBe(0);
      expect(shownGroups(day)).toEqual([]);
    });

    it('should keep a session with several categories unless all of them are excluded', () => {
      const session = {
        id: '1',
        name: 'Ionic and Angular',
        location: 'Hall 1',
        timeStart: '2047-05-15T09:00:00-05:00',
        timeEnd: '2047-05-15T10:00:00-05:00',
        categories: ['Ionic', 'Angular'],
        speakerNames: [],
      };

      service.filterSession(session, [], ['Angular'], false);
      expect(session).toHaveProperty('hide', false);

      service.filterSession(session, [], ['Angular', 'Ionic'], false);
      expect(session).toHaveProperty('hide', true);
    });

    it('should show only favorite sessions when favoritesOnly is set', async () => {
      user.addFavorite('Lunch');
      user.addFavorite('Navigation Patterns in Ionic');

      const day = await timeline('', [], true);

      expect(shownNames(day)).toEqual(['Navigation Patterns in Ionic', 'Lunch']);
      expect(day.shownSessions).toBe(2);
    });

    it('should show nothing when favoritesOnly is set and there are no favorites', async () => {
      const day = await timeline('', [], true);

      expect(day.shownSessions).toBe(0);
    });

    it('should apply the search text, excluded categories and favorites together', async () => {
      user.addFavorite('Navigation Patterns in Ionic');
      user.addFavorite('Modern Angular for Ionic Apps');
      user.addFavorite('Lunch');

      const day = await timeline('ionic angular', ['Ionic'], true);

      expect(shownNames(day)).toEqual(['Modern Angular for Ionic Apps']);
    });

    it('should show sessions again once a filter is cleared', async () => {
      await timeline('angular', ['Ionic']);

      const day = await firstValueFrom(service.getTimeline(0));

      expect(day.shownSessions).toBe(23);
    });
  });

  describe('getSpeakers, getCategories and getMap', () => {
    it('should return the speakers in the order of the data', async () => {
      const speakers = await respond(firstValueFrom(service.getSpeakers()));

      expect(speakers.map((speaker) => speaker.name)).toEqual(conferenceData.speakers.map((s) => s.name));
    });

    it('should return the categories', async () => {
      const categories = await respond(firstValueFrom(service.getCategories()));

      expect(categories).toContainEqual({ name: 'Angular' });
      expect(categories.length).toBe(7);
    });

    it('should return the map locations', async () => {
      const locations = await respond(firstValueFrom(service.getMap()));

      expect(locations.map((location) => location.name)).toEqual([
        'Monona Terrace Convention Center',
        'Hilton Madison Monona Terrace (Conference Hotel)',
      ]);
    });
  });
});
