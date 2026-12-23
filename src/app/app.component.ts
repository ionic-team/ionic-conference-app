import type { OnInit } from '@angular/core';
import { Component, DestroyRef, computed, effect, inject, signal, ViewEncapsulation } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar } from '@capacitor/status-bar';
import {
  IonApp,
  IonAvatar,
  IonCard,
  IonContent,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonMenu,
  IonMenuToggle,
  IonRouterLink,
  IonRouterOutlet,
  IonSplitPane,
  MenuController,
  Platform,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  helpCircleOutline,
  informationCircleOutline,
  logOutOutline,
  mapOutline,
  peopleOutline,
  personOutline,
  schoolOutline,
  settingsOutline,
} from 'ionicons/icons';

import { ConferenceService } from './providers/conference.service';
import { SettingsService } from './providers/settings.service';
import { UserService } from './providers/user.service';
import { avatarUrl } from './util/avatar';
import { revealFocusedField } from './util/reveal-focused-field';
import { formatDayRange } from './util/schedule-time';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  imports: [
    RouterLink,
    RouterLinkActive,
    // Reads routerDirection on the menu links, so changing pages from the menu replaces the page without a transition
    IonRouterLink,
    IonRouterOutlet,
    IonLabel,
    IonIcon,
    IonMenuToggle,
    IonList,
    IonListHeader,
    IonItem,
    IonContent,
    IonMenu,
    IonSplitPane,
    IonApp,
    IonAvatar,
    IonCard,
  ],
  providers: [MenuController, ToastController],
  encapsulation: ViewEncapsulation.None,
  host: {
    // The keyboard opening, or switching to a taller one for a password, resizes the app
    '(window:ionKeyboardDidShow)': 'revealFocusedField()',
    '(window:resize)': 'revealFocusedField()',
  },
})
export class AppComponent implements OnInit {
  protected readonly revealFocusedField = revealFocusedField;

  private router = inject(Router);
  private userService = inject(UserService);
  private swUpdate = inject(SwUpdate);
  private toastCtrl = inject(ToastController);
  private menu = inject(MenuController);
  private platform = inject(Platform);
  private destroyRef = inject(DestroyRef);
  private settings = inject(SettingsService);
  private confService = inject(ConferenceService);

  appPages = [
    {
      title: 'Schedule',
      url: '/app/tabs/schedule',
      icon: 'calendar',
    },
    {
      title: 'Speakers',
      url: '/app/tabs/speakers',
      icon: 'people',
    },
    {
      title: 'Map',
      url: '/app/tabs/map',
      icon: 'map',
    },
    {
      title: 'About',
      url: '/app/tabs/about',
      icon: 'information-circle',
    },
  ];
  loggedIn = signal(false);
  username = signal<string | null>(null);
  private savedPicture = signal<string | null>(null);
  picture = computed(() => avatarUrl(this.username() ?? '', this.savedPicture()));
  private conferenceDays = signal<string[]>([]);
  // The first and last conference days, for example "October 12–14, 2027"
  conferenceDates = computed(() => {
    const days = this.conferenceDays();
    return days.length ? formatDayRange(days[0], days[days.length - 1]) : '';
  });
  dark = this.settings.dark;

  constructor() {
    addIcons({
      calendarOutline,
      peopleOutline,
      personOutline,
      mapOutline,
      informationCircleOutline,
      helpCircleOutline,
      logOutOutline,
      schoolOutline,
      settingsOutline,
    });

    effect(() => document.documentElement.classList.toggle('ion-palette-dark', this.dark()));
  }

  ngOnInit(): void {
    this.initializeApp();
    this.loadSettings();
    this.checkLoginStatus();
    this.listenForLoginEvents();
    this.confService.load().subscribe((data) => this.conferenceDays.set(data.schedule.map((day) => day.date)));

    this.swUpdate.versionUpdates.subscribe(async () => {
      const toast = await this.toastCtrl.create({
        message: 'Update available!',
        position: 'bottom',
        buttons: [
          {
            role: 'cancel',
            text: 'Reload',
          },
        ],
      });

      await toast.present();

      toast
        .onDidDismiss()
        .then(() => this.swUpdate.activateUpdate())
        .then(() => window.location.reload());
    });
  }

  initializeApp(): void {
    this.platform.ready().then(() => {
      if (this.platform.is('hybrid')) {
        StatusBar.hide();
        SplashScreen.hide();
      }
    });
  }

  checkLoginStatus(): Promise<void> {
    return this.userService.isLoggedIn().then((loggedIn) => {
      return this.updateLoggedInStatus(loggedIn);
    });
  }

  updateLoggedInStatus(loggedIn: boolean): void {
    setTimeout(async () => {
      this.username.set(loggedIn ? await this.userService.getUsername() : null);
      this.savedPicture.set(loggedIn ? await this.userService.getPicture() : null);
      this.loggedIn.set(loggedIn);
    }, 300);
  }

  listenForLoginEvents(): void {
    window.addEventListener('user:login', () => {
      this.updateLoggedInStatus(true);
    });

    window.addEventListener('user:signup', () => {
      this.updateLoggedInStatus(true);
    });

    window.addEventListener('user:logout', () => {
      this.updateLoggedInStatus(false);
    });

    window.addEventListener('user:username', async () => {
      if (this.loggedIn()) {
        this.username.set(await this.userService.getUsername());
      }
    });

    window.addEventListener('user:picture', async () => {
      if (this.loggedIn()) {
        this.savedPicture.set(await this.userService.getPicture());
      }
    });
  }

  logout(): void {
    this.userService.logout().then(() => {
      return this.router.navigateByUrl('/app/tabs/schedule');
    });
  }

  async openTutorial(): Promise<void> {
    const { value } = await Preferences.get({ key: 'ion_did_tutorial' });
    await Preferences.set({ key: 'ion_did_tutorial', value: 'false' });

    // The Support page can ask to stay, so keep the menu and put the tutorial state back if the tutorial does not open.
    if (await this.router.navigateByUrl('/tutorial')) {
      this.menu.enable(false);
    } else if (value === null) {
      await Preferences.remove({ key: 'ion_did_tutorial' });
    } else {
      await Preferences.set({ key: 'ion_did_tutorial', value });
    }
  }

  async loadSettings(): Promise<void> {
    const stop = await this.settings.load();
    this.destroyRef.onDestroy(stop);
  }
}
