import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { of } from 'rxjs';
import { map, shareReplay } from 'rxjs/operators';

import type {
  ConferenceData,
  Group,
  MapLocation,
  ScheduleDay,
  Session,
  Speaker,
  Category,
} from '../interfaces/conference.interfaces';

import { UserService } from './user.service';

// The filter name for general events like meals, which have no category
export const GENERAL_FILTER = 'General';

@Injectable({
  providedIn: 'root',
})
export class ConferenceService {
  http = inject(HttpClient);
  user = inject(UserService);
  data: ConferenceData | null = null;
  private request?: Observable<ConferenceData>;

  load(): Observable<ConferenceData> {
    if (this.data) {
      return of(this.data);
    }
    // Pages load the data at the same time when the app starts, so share one request between them.
    this.request ??= this.http
      .get<ConferenceData>('assets/data/data.json')
      .pipe(map(this.processData, this), shareReplay(1));
    return this.request;
  }

  processData(data: ConferenceData): ConferenceData {
    // just some good 'ol JS fun with objects and arrays
    // build up the data by linking speakers to sessions
    this.data = data;

    // loop through each day in the schedule
    data.schedule.forEach((day: ScheduleDay) => {
      // loop through each timeline group in the day
      day.groups.forEach((group: Group) => {
        // loop through each session in the timeline group
        group.sessions.forEach((session: Session) => {
          const sessionSpeakers: Speaker[] = [];
          session.speakers = sessionSpeakers;
          if (session.speakerNames) {
            session.speakerNames.forEach((speakerName: string) => {
              const speaker = data.speakers.find((s: Speaker) => s.name === speakerName);
              if (speaker) {
                sessionSpeakers.push(speaker);
                const speakerSessions = speaker.sessions ?? [];
                speakerSessions.push(session);
                speaker.sessions = speakerSessions;
              }
            });
          }
        });
      });
    });

    return data;
  }

  getTimeline(
    dayIndex: number,
    queryText = '',
    excludeCategories: string[] = [],
    favoritesOnly = false,
  ): Observable<ScheduleDay> {
    return this.load().pipe(
      map((data: ConferenceData) => {
        const day = data.schedule[dayIndex];
        let shownSessions = 0;

        queryText = queryText.toLowerCase().replace(/,|\.|-/g, ' ');
        const queryWords = queryText.split(' ').filter((w) => !!w.trim().length);

        day.groups.forEach((group: Group) => {
          group.hide = true;

          // Sort sessions within each group by start time
          group.sessions.sort((a, b) => Date.parse(a.timeStart) - Date.parse(b.timeStart));

          group.sessions.forEach((session: Session) => {
            // check if this session should show or not
            this.filterSession(session, queryWords, excludeCategories, favoritesOnly);

            if (!session.hide) {
              // if this session is not hidden then this group should show
              group.hide = false;
              shownSessions++;
            }
          });
        });

        day.shownSessions = shownSessions;
        return day;
      }),
    );
  }

  filterSession(session: Session, queryWords: string[], excludeCategories: string[], favoritesOnly: boolean): void {
    let matchesQueryText = false;
    if (queryWords.length) {
      // of any query word is in the session name than it passes the query test
      queryWords.forEach((queryWord: string) => {
        if (session.name.toLowerCase().indexOf(queryWord) > -1) {
          matchesQueryText = true;
        }
      });
    } else {
      // if there are no query words then this session passes the query test
      matchesQueryText = true;
    }

    // if any of the sessions categories are not in the
    // exclude categories then this session passes the category test.
    // General events like meals have no category, so they pass unless General is excluded.
    let matchesCategories = !session.categories.length && !excludeCategories.includes(GENERAL_FILTER);
    session.categories.forEach((categoryName: string) => {
      if (excludeCategories.indexOf(categoryName) === -1) {
        matchesCategories = true;
      }
    });

    // when only favorites are shown, a session that is not a user favorite
    // does not pass the favorites test
    const matchesFavorites = !favoritesOnly || this.user.hasFavorite(session.name);

    // all tests must be true if it should not be hidden
    session.hide = !(matchesQueryText && matchesCategories && matchesFavorites);
  }

  getSpeakers(): Observable<Speaker[]> {
    return this.load().pipe(map((data: ConferenceData) => data.speakers));
  }

  getCategories(): Observable<Category[]> {
    return this.load().pipe(map((data: ConferenceData) => data.categories));
  }

  getMap(): Observable<MapLocation[]> {
    return this.load().pipe(map((data: ConferenceData) => data.map));
  }
}
