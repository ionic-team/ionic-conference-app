import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonMenuButton,
  IonPopover,
  IonText,
  IonToolbar,
  PopoverController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { ellipsisHorizontal, ellipsisVertical } from 'ionicons/icons';

import { ConferenceService } from '../../providers/conference.service';
import { formatDayRange } from '../../util/schedule-time';
import { PopoverPage } from '../about-popover/about-popover';

@Component({
  selector: 'page-about',
  templateUrl: 'about.html',
  styleUrls: ['./about.scss'],
  imports: [
    RouterLink,
    IonContent,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonMenuButton,
    IonButton,
    IonIcon,
    IonList,
    IonItem,
    IonLabel,
    IonPopover,
    IonDatetime,
    IonText,
  ],
  providers: [PopoverController],
})
export class AboutPage {
  // The conference days (YYYY-MM-DD), from the schedule.
  conferenceDays = signal<string[]>([]);
  conferenceDates = computed(() => {
    const days = this.conferenceDays();
    return days.length ? formatDayRange(days[0], days[days.length - 1]) : '';
  });
  conferenceYear = computed(() => this.conferenceDays()[0]?.slice(0, 4) ?? '');

  private popoverCtrl = inject(PopoverController);
  private confService = inject(ConferenceService);

  constructor() {
    addIcons({ ellipsisHorizontal, ellipsisVertical });
    this.confService.load().subscribe((data) => this.conferenceDays.set(data.schedule.map((day) => day.date)));
  }

  async presentPopover(event: Event): Promise<void> {
    const popover = await this.popoverCtrl.create({
      component: PopoverPage,
      event,
    });
    await popover.present();
  }
}
