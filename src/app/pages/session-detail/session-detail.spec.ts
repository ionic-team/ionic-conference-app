import { CUSTOM_ELEMENTS_SCHEMA, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { of } from 'rxjs';

import conferenceData from '../../../assets/data/data.json';
import type { ConferenceData, Speaker } from '../../interfaces/conference.interfaces';
import { ConferenceService } from '../../providers/conference.service';
import { SettingsService } from '../../providers/settings.service';
import { UserService } from '../../providers/user.service';

import { SessionDetailPage } from './session-detail';

describe('SessionDetailPage', () => {
  let fixture: ComponentFixture<SessionDetailPage>;
  let app: SessionDetailPage;
  let user: UserService;

  const createPage = async (sessionId: string) => {
    await TestBed.configureTestingModule({
      imports: [SessionDetailPage],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        provideZonelessChangeDetection(),
        provideIonicAngular({ useSetInputAPI: true }),
        { provide: ConferenceService, useValue: { load: () => of(structuredClone(conferenceData) as ConferenceData) } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ sessionId }) } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SessionDetailPage);
    app = fixture.componentInstance;
    user = TestBed.inject(UserService);
    fixture.detectChanges();
  };

  const starIcon = () => fixture.nativeElement.querySelector('ion-buttons[slot="end"] ion-icon')?.getAttribute('name');

  it('should show the session from the route', async () => {
    await createPage('6');

    app.ionViewWillEnter();
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    expect(app.session()?.name).toBe('Getting Started with Ionic');
    expect(element.querySelector('h1')?.textContent).toBe('Getting Started with Ionic');
    expect(element.querySelector('.category-chip')?.textContent).toBe('Ionic');
    expect(element.querySelector('.session-info')?.textContent).toContain('Tuesday, October 12');
    expect(element.querySelector('.session-info')?.textContent).toContain('10:00 am – 10:45 am');
    expect(element.querySelector('.session-info')?.textContent).toContain('Lecture Hall');
    expect(element.querySelector('.session-info')?.textContent).toContain('45-minute session');
    expect(element.querySelector('.date-tile')?.textContent).toContain('Oct');
  });

  it('should show the event badge instead of a category chip for a general event', async () => {
    await createPage('26');

    app.ionViewWillEnter();
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('h1')?.textContent).toBe('Breakfast');
    expect(element.querySelector('.event-badge')?.textContent).toBe('Food & Drink');
    expect(element.querySelector('.category-chip')).toBeNull();
  });

  it('should show the times in the device time zone when the conference time zone is turned off', async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'America/New_York',
    } as Intl.ResolvedDateTimeFormatOptions);
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    await createPage('6');
    await TestBed.inject(SettingsService).setConferenceTimeZone(false);

    app.ionViewWillEnter();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.session-info')?.textContent).toContain('11:00 am – 11:45 am');
  });

  it('should show nothing for an unknown session', async () => {
    await createPage('999');

    app.ionViewWillEnter();
    await fixture.whenStable();

    expect(app.session()).toBeUndefined();
    expect(fixture.nativeElement.querySelector('h1')).toBeNull();
  });

  it('should show whether the session is a favorite', async () => {
    await createPage('10');
    user.addFavorite('Navigation Patterns in Ionic');

    app.ionViewWillEnter();
    await fixture.whenStable();

    expect(app.isFavorite()).toBe(true);
    expect(starIcon()).toBe('star');
  });

  it('should add and remove the session as a favorite', async () => {
    await createPage('10');
    app.ionViewWillEnter();
    await fixture.whenStable();
    expect(starIcon()).toBe('star-outline');

    app.toggleFavorite();
    await fixture.whenStable();

    expect(user.hasFavorite('Navigation Patterns in Ionic')).toBe(true);
    expect(starIcon()).toBe('star');

    app.toggleFavorite();
    await fixture.whenStable();

    expect(user.hasFavorite('Navigation Patterns in Ionic')).toBe(false);
    expect(starIcon()).toBe('star-outline');
  });

  // Ionic renders the label inside the button after its own update, so the e2e tests check what screen readers get.
  it('should label the favorite button by what tapping it does', async () => {
    await createPage('10');
    app.ionViewWillEnter();

    expect(app.favoriteLabel()).toBe('Add favorite');

    app.toggleFavorite();
    expect(app.favoriteLabel()).toBe('Remove favorite');

    app.toggleFavorite();
    expect(app.favoriteLabel()).toBe('Add favorite');
  });

  it('should not change favorites before a session is shown', async () => {
    await createPage('999');

    app.toggleFavorite();

    expect(user.favorites).toEqual([]);
    expect(app.isFavorite()).toBe(false);
  });

  it('should go back to the schedule by default', async () => {
    await createPage('6');

    app.ionViewDidEnter();

    expect(app.defaultHref()).toBe('/app/tabs/schedule');
  });
  describe('speakers', () => {
    const ted = conferenceData.speakers.find((s) => s.name === 'Ted Turtle') as Speaker;

    const showSpeakers = async () => {
      await createPage('6');
      app.ionViewWillEnter();
      await fixture.whenStable();
      const session = app.session();
      if (session) {
        app.session.set({ ...session, speakers: [ted] });
      }
      await fixture.whenStable();
    };

    it('should list the session speakers', async () => {
      await showSpeakers();

      const names = Array.from(fixture.nativeElement.querySelectorAll('ion-avatar + ion-label h3')).map(
        (h3) => (h3 as HTMLElement).textContent,
      );
      expect(names).toEqual(['Ted Turtle']);
    });

    it('should open a speaker in the schedule tab when the session was opened from the schedule', async () => {
      await showSpeakers();
      vi.spyOn(TestBed.inject(Router), 'url', 'get').mockReturnValue('/app/tabs/schedule/session/6');

      expect(app.speakerLink(ted)).toBe(`/app/tabs/schedule/speaker-details/${ted.id}`);
    });

    it('should open a speaker in the speakers tab when the session was opened from a speaker', async () => {
      await showSpeakers();
      vi.spyOn(TestBed.inject(Router), 'url', 'get').mockReturnValue('/app/tabs/speakers/session/6');

      expect(app.speakerLink(ted)).toBe(`/app/tabs/speakers/speaker-details/${ted.id}`);
    });
  });
});
