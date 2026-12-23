import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ActionSheetController,
  Config,
  IonAvatar,
  IonChip,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { locationOutline, shareOutline, shareSharp, star, starOutline } from 'ionicons/icons';

import type { Session, Speaker } from '../../interfaces/conference.interfaces';
import { ConferenceService } from '../../providers/conference.service';
import { SettingsService } from '../../providers/settings.service';
import { UserService } from '../../providers/user.service';
import { formatDuration, monthDay, weekdayAndDate } from '../../util/schedule-time';
import { ScheduleTimePipe } from '../../util/schedule-time.pipe';

@Component({
  selector: 'page-session-detail',
  styleUrls: ['./session-detail.scss'],
  templateUrl: 'session-detail.html',
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonContent,
    IonButton,
    IonIcon,
    IonList,
    IonItem,
    IonLabel,
    IonAvatar,
    IonChip,
    IonListHeader,
    RouterLink,
    ScheduleTimePipe,
  ],
  providers: [ActionSheetController],
})
export class SessionDetailPage {
  private confService = inject(ConferenceService);
  private userService = inject(UserService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private actionSheetCtrl = inject(ActionSheetController);

  ios = inject(Config).get('mode') === 'ios';
  session = signal<Session | undefined>(undefined);
  settings = inject(SettingsService);
  private conferenceTimeZone = signal('');
  // The conference time zone, or the device time zone when the setting to use the conference one is off.
  timeZone = computed(() => this.settings.scheduleTimeZone(this.conferenceTimeZone()));
  // The weekday beside the date tile, with the rest of the date for screen readers
  sessionDay = computed(() => {
    const session = this.session();
    return session ? weekdayAndDate(session.timeStart, this.timeZone()) : { weekday: '', rest: '' };
  });
  // The month and day for the date tile, for example "May" and "15"
  sessionMonthDay = computed(() => {
    const session = this.session();
    return session ? monthDay(session.timeStart, this.timeZone()) : { month: '', day: '' };
  });
  sessionDuration = computed(() => {
    const session = this.session();
    return session ? formatDuration(session.timeStart, session.timeEnd) : '';
  });
  isFavorite = signal(false);
  // Names the favorite button by what tapping it does
  favoriteLabel = computed(() => (this.isFavorite() ? 'Remove favorite' : 'Add favorite'));
  defaultHref = signal('');

  constructor() {
    addIcons({ locationOutline, shareOutline, shareSharp, star, starOutline });
  }

  ionViewWillEnter(): void {
    const sessionId = this.route.snapshot.paramMap.get('sessionId');
    this.confService.load().subscribe((data) => {
      const session = data.schedule
        .flatMap((day) => day.groups)
        .flatMap((group) => group.sessions)
        .find((s) => s.id === sessionId);
      this.conferenceTimeZone.set(data.timeZone);
      this.session.set(session);
      this.isFavorite.set(!!session && this.userService.hasFavorite(session.name));
    });
  }

  ionViewDidEnter(): void {
    this.defaultHref.set('/app/tabs/schedule');
  }

  // Opens the speaker in the tab the session was opened from, so going back returns to the session.
  speakerLink(speaker: Speaker): string {
    const tab = this.router.url.startsWith('/app/tabs/speakers') ? 'speakers' : 'schedule';
    return `/app/tabs/${tab}/speaker-details/${speaker.id}`;
  }

  toggleFavorite(): void {
    const sessionName = this.session()?.name;
    if (!sessionName) {
      return;
    }
    if (this.userService.hasFavorite(sessionName)) {
      this.userService.removeFavorite(sessionName);
      this.isFavorite.set(false);
    } else {
      this.userService.addFavorite(sessionName);
      this.isFavorite.set(true);
    }
  }

  async shareSession(): Promise<void> {
    const session = this.session();
    if (!session) {
      return;
    }
    const link = window.location.href;

    const actionSheet = await this.actionSheetCtrl.create({
      header: 'Share ' + session.name,
      buttons: [
        {
          text: 'Copy Link',
          handler: () => {
            navigator.clipboard.writeText(link);
          },
        },
        {
          text: 'Share via ...',
        },
        {
          text: 'Cancel',
          role: 'cancel',
        },
      ],
    });

    await actionSheet.present();
  }
}
