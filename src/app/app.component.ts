import type { OnInit } from '@angular/core';
import { Component, computed, DestroyRef, effect, inject, signal, ViewEncapsulation } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar } from '@capacitor/status-bar';
import {
  IonApp,
  IonContent,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonMenu,
  IonMenuToggle,
  IonRouterOutlet,
  IonRadio,
  IonRadioGroup,
  IonSplitPane,
  MenuController,
  Platform,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  contrastOutline,
  hammer,
  help,
  informationCircleOutline,
  logIn,
  logOut,
  mapOutline,
  moonOutline,
  peopleOutline,
  person,
  personAdd,
  sunnyOutline,
} from 'ionicons/icons';

import { UserService } from './providers/user.service';

type Appearance = 'system' | 'light' | 'dark';

const APPEARANCE = 'appearance';
const APPEARANCES: Appearance[] = ['system', 'light', 'dark'];

const toAppearance = (value: unknown): Appearance | undefined => APPEARANCES.find((choice) => choice === value);

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  imports: [
    RouterLink,
    RouterLinkActive,
    IonRouterOutlet,
    IonLabel,
    IonIcon,
    IonMenuToggle,
    IonRadio,
    IonRadioGroup,
    IonList,
    IonListHeader,
    IonItem,
    IonContent,
    IonMenu,
    IonSplitPane,
    IonApp,
  ],
  providers: [MenuController, ToastController],
  encapsulation: ViewEncapsulation.None,
})
export class AppComponent implements OnInit {
  private router = inject(Router);
  private userService = inject(UserService);
  private swUpdate = inject(SwUpdate);
  private toastCtrl = inject(ToastController);
  private menu = inject(MenuController);
  private platform = inject(Platform);
  private destroyRef = inject(DestroyRef);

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
  readonly appearances: { value: Appearance; label: string; icon: string }[] = [
    { value: 'system', label: 'System', icon: 'contrast-outline' },
    { value: 'light', label: 'Light', icon: 'sunny-outline' },
    { value: 'dark', label: 'Dark', icon: 'moon-outline' },
  ];
  appearance = signal<Appearance>('system');
  private systemDark = signal(false);
  dark = computed(() => this.appearance() === 'dark' || (this.appearance() === 'system' && this.systemDark()));
  // Set once the user picks an appearance in the menu, so the saved one does not replace it.
  private hasPickedAppearance = false;

  constructor() {
    addIcons({
      calendarOutline,
      peopleOutline,
      mapOutline,
      informationCircleOutline,
      person,
      help,
      logOut,
      logIn,
      personAdd,
      hammer,
      contrastOutline,
      sunnyOutline,
      moonOutline,
    });

    effect(() => document.documentElement.classList.toggle('ion-palette-dark', this.dark()));
  }

  ngOnInit(): void {
    this.initializeApp();
    this.initializeAppearance();
    this.checkLoginStatus();
    this.listenForLoginEvents();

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
    setTimeout(() => {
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

  async initializeAppearance(): Promise<void> {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => this.systemDark.set(event.matches);
    this.systemDark.set(prefersDark.matches);
    prefersDark.addEventListener('change', onChange);
    this.destroyRef.onDestroy(() => prefersDark.removeEventListener('change', onChange));

    const { value } = await Preferences.get({ key: APPEARANCE });
    const saved = toAppearance(value);
    if (saved && !this.hasPickedAppearance) {
      this.appearance.set(saved);
    }
  }

  async setAppearance(value: unknown): Promise<void> {
    const appearance = toAppearance(value);
    if (!appearance) {
      return;
    }

    this.hasPickedAppearance = true;
    this.appearance.set(appearance);
    await Preferences.set({ key: APPEARANCE, value: appearance });
  }
}
