import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  ActionSheetController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonText,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cloudDownload, share, shareOutline, star, starOutline } from 'ionicons/icons';

import type { Session } from '../../interfaces/conference.interfaces';
import { ConferenceService } from '../../providers/conference.service';
import { SettingsService } from '../../providers/settings.service';
import { UserService } from '../../providers/user.service';
import { formatDate } from '../../util/schedule-time';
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
    IonText,
    ScheduleTimePipe,
  ],
  providers: [ActionSheetController],
})
export class SessionDetailPage {
  private confService = inject(ConferenceService);
  private userService = inject(UserService);
  private route = inject(ActivatedRoute);
  private actionSheetCtrl = inject(ActionSheetController);

  session = signal<Session | undefined>(undefined);
  settings = inject(SettingsService);
  private conferenceTimeZone = signal('');
  // The conference time zone, or the device time zone when the setting to use the conference one is off.
  timeZone = computed(() => this.settings.scheduleTimeZone(this.conferenceTimeZone()));
  sessionDate = computed(() => {
    const session = this.session();
    return session ? formatDate(session.timeStart, this.timeZone()) : '';
  });
  isFavorite = signal(false);
  // Names the favorite button by what tapping it does
  favoriteLabel = computed(() => (this.isFavorite() ? 'Remove favorite' : 'Add favorite'));
  defaultHref = signal('');

  constructor() {
    addIcons({ shareOutline, starOutline, star, cloudDownload, share });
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

  sessionClick(item: string): void {
    console.log('Clicked', item);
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
