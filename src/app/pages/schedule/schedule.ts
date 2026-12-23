import { NgTemplateOutlet } from '@angular/common';
import type { OnInit } from '@angular/core';
import { Component, computed, signal, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  AlertController,
  Config,
  IonAvatar,
  IonButton,
  IonButtons,
  IonChip,
  IonRippleEffect,
  IonContent,
  IonFab,
  IonFabButton,
  IonFabList,
  IonHeader,
  IonIcon,
  IonItemDivider,
  IonItemGroup,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonListHeader,
  IonMenuButton,
  IonRouterOutlet,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  LoadingController,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  caretDown,
  checkmark,
  logoFacebook,
  logoInstagram,
  logoVimeo,
  logoX,
  options,
  search,
  shareSocial,
  star,
} from 'ionicons/icons';

import type { Group, Session } from '../../interfaces/conference.interfaces';
import { ConferenceService, GENERAL_FILTER } from '../../providers/conference.service';
import { SettingsService } from '../../providers/settings.service';
import { UserService } from '../../providers/user.service';
import { dayParts, formatDayLong } from '../../util/schedule-time';
import { ScheduleTimePipe } from '../../util/schedule-time.pipe';
import type { ScheduleFilter } from '../schedule-filter/schedule-filter';
import { ScheduleFilterPage } from '../schedule-filter/schedule-filter';

interface ScheduleDayTab {
  date: string;
  weekday: string;
  day: string;
  fullLabel: string;
}

@Component({
  selector: 'page-schedule',
  templateUrl: 'schedule.html',
  styleUrls: ['./schedule.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonRippleEffect,
    IonContent,
    IonTitle,
    IonSearchbar,
    IonAvatar,
    IonButton,
    IonChip,
    IonIcon,
    IonList,
    IonListHeader,
    IonFab,
    IonFabButton,
    IonFabList,
    FormsModule,
    IonItemSliding,
    NgTemplateOutlet,
    RouterLink,
    IonItemGroup,
    IonItemDivider,
    IonItemOption,
    IonItemOptions,
    IonLabel,
    IonMenuButton,
    IonSegment,
    IonSegmentButton,
    ScheduleTimePipe,
  ],
  providers: [ModalController, AlertController, LoadingController, ToastController, Config],
})
export class SchedulePage implements OnInit {
  alertCtrl = inject(AlertController);
  confService = inject(ConferenceService);
  loadingCtrl = inject(LoadingController);
  modalCtrl = inject(ModalController);
  router = inject(Router);
  routerOutlet = inject(IonRouterOutlet);
  toastCtrl = inject(ToastController);
  user = inject(UserService);
  config = inject(Config);

  // Gets a reference to the list element
  @ViewChild('scheduleList', { static: true }) scheduleList: IonList;
  @ViewChild(IonContent, { static: true }) content: IonContent;
  @ViewChild(IonFab, { static: true }) fab: IonFab;

  ios: boolean;
  days = signal<ScheduleDayTab[]>([]);
  dayIndex = 0;
  settings = inject(SettingsService);
  private conferenceTimeZone = signal('');
  // The conference time zone, or the device time zone when the setting to use the conference one is off.
  timeZone = computed(() => this.settings.scheduleTimeZone(this.conferenceTimeZone()));
  queryText = '';
  favoritesOnly = false;
  excludeCategoryNames: string[] = [];
  categoryNames = signal<string[]>([]);
  shownSessions = signal(0);
  groups = signal<Group[]>([]);
  showSearchbar: boolean;
  // The share button slides away while scrolling down so it does not cover the sessions
  fabHidden = signal(false);
  private lastScrollTop = 0;

  constructor() {
    addIcons({
      search,
      options,
      shareSocial,
      logoVimeo,
      logoX,
      logoInstagram,
      logoFacebook,
      star,
      caretDown,
      checkmark,
    });
  }

  ngOnInit(): void {
    this.ios = this.config.get('mode') === 'ios';
    this.confService.load().subscribe((data) => {
      this.conferenceTimeZone.set(data.timeZone);
      this.categoryNames.set(data.categories.map((category) => category.name));
      this.days.set(
        data.schedule.map((day) => ({
          date: day.date,
          ...dayParts(day.date),
          fullLabel: formatDayLong(day.date),
        })),
      );
    });
  }

  // Ionic keeps this page alive while a session or speaker is open on top of it, so reload the
  // timeline every time it is shown: favorites may have changed on the session detail page.
  ionViewWillEnter(): void {
    this.updateSchedule();
  }

  async onScroll(scrollTop: number): Promise<void> {
    const delta = scrollTop - this.lastScrollTop;
    // Ignore small movements so the button does not flicker
    if (Math.abs(delta) < 8) {
      return;
    }
    this.lastScrollTop = scrollTop;
    // At the end of the list there is room for the button below the last session, so it comes back
    const scrollElement = await this.content.getScrollElement();
    const atEnd = scrollElement.scrollHeight - scrollElement.clientHeight - scrollTop < 24;
    const hide = delta > 0 && scrollTop > 56 && !atEnd;
    this.fabHidden.set(hide);
    // Scrolling the button away also closes its list of networks
    if (hide) {
      this.fab?.close();
    }
  }

  selectDay(date: string): void {
    this.dayIndex = this.days().findIndex((day) => day.date === date);
    this.content.scrollToTop();
    this.updateSchedule();
  }

  cancelSearch(): void {
    // Cancelling hides the searchbar before it reports its cleared value, so clear the search here.
    this.showSearchbar = false;
    this.queryText = '';
    this.updateSchedule();
  }

  updateSchedule(): void {
    // Close any open sliding items when the schedule updates
    if (this.scheduleList) {
      this.scheduleList.closeSlidingItems();
    }

    this.confService
      .getTimeline(this.dayIndex, this.queryText, this.excludeCategoryNames, this.favoritesOnly)
      .subscribe((data) => {
        this.shownSessions.set(data.shownSessions ?? 0);
        // getTimeline mutates group.hide in place on the cached day object and
        // returns the same groups array reference each call. Spread into a new
        // array so the signal's Object.is check notifies and the list re-renders
        // under zoneless change detection (a same-count filter change otherwise
        // leaves the view stale).
        this.groups.set([...data.groups]);
      });
  }

  // The theme color of a category, for example "var(--ion-color-angular)"
  categoryColor(category: string): string {
    return `var(--ion-color-${category.toLowerCase()})`;
  }

  // The card surface of a category, for example "var(--ion-color-angular-surface)"
  categorySurface(category: string): string {
    return `var(--ion-color-${category.toLowerCase()}-surface)`;
  }

  // The speaker names of a session, for example "Burt Bear, Rachel Rabbit"
  speakerNames(session: Session): string {
    return (session.speakers ?? []).map((speaker) => speaker.name).join(', ');
  }

  get categorySummary(): string {
    const categoryNames = this.categoryNames();
    const shown = categoryNames.filter((name) => !this.excludeCategoryNames.includes(name));
    const categories = shown.length === 1 ? shown[0] : `${shown.length} of ${categoryNames.length} Categories`;
    if (!this.excludeCategoryNames.includes(GENERAL_FILTER)) {
      return categories;
    }
    // General events are hidden too
    return shown.length === categoryNames.length ? 'No General' : `${categories}, No General`;
  }

  get filterSummary(): string {
    const filters: string[] = [];
    if (this.favoritesOnly) {
      filters.push('Favorites');
    }
    if (this.excludeCategoryNames.length) {
      filters.push(this.categorySummary);
    }
    return filters.join(', ');
  }

  toggleFavoritesOnly(): void {
    this.favoritesOnly = !this.favoritesOnly;
    this.updateSchedule();
  }

  async presentFilter(): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: ScheduleFilterPage,
      presentingElement: this.routerOutlet.nativeEl,
      componentProps: { excludedCategories: this.excludeCategoryNames, favoritesOnly: this.favoritesOnly },
    });
    await modal.present();

    const { data } = await modal.onWillDismiss<ScheduleFilter>();
    if (data) {
      this.excludeCategoryNames = data.excludedCategories;
      this.favoritesOnly = data.favoritesOnly;
      this.updateSchedule();
    }
  }

  async addFavorite(slidingItem: IonItemSliding, sessionData: Session): Promise<void> {
    if (this.user.hasFavorite(sessionData.name)) {
      // Prompt to remove favorite
      this.removeFavorite(slidingItem, sessionData, 'Favorite already added');
    } else {
      // Add as a favorite
      this.user.addFavorite(sessionData.name);

      // Close the open item
      slidingItem.close();

      // Create a toast
      const toast = await this.toastCtrl.create({
        header: `${sessionData.name} was successfully added as a favorite.`,
        duration: 3000,
        buttons: [
          {
            text: 'Close',
            role: 'cancel',
          },
        ],
      });

      // Present the toast at the bottom of the page
      await toast.present();
    }
  }

  async removeFavorite(slidingItem: IonItemSliding, sessionData: Session, title: string): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: title,
      message: 'Would you like to remove this session from your favorites?',
      buttons: [
        {
          text: 'Cancel',
          handler: () => {
            // they clicked the cancel button, do not remove the session
            // close the sliding item and hide the option buttons
            slidingItem.close();
          },
        },
        {
          text: 'Remove',
          handler: () => {
            // they want to remove this session from their favorites
            this.user.removeFavorite(sessionData.name);
            this.updateSchedule();

            // close the sliding item and hide the option buttons
            slidingItem.close();
          },
        },
      ],
    });
    // now present the alert on top of all other content
    await alert.present();
  }

  async openSocial(network: string): Promise<void> {
    const loading = await this.loadingCtrl.create({
      message: `Posting to ${network}`,
      duration: 1000,
    });
    await loading.present();
  }
}
