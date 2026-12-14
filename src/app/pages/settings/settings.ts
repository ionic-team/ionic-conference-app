import { Component, inject, signal } from '@angular/core';
import {
  AlertController,
  Config,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonMenuButton,
  IonNote,
  IonRadio,
  IonRadioGroup,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';
import { version as ionicVersion } from '@ionic/angular/package.json';
import { addIcons } from 'ionicons';
import {
  contrastOutline,
  documentTextOutline,
  globeOutline,
  logoGithub,
  logoIonic,
  moonOutline,
  sunnyOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';

import type { Appearance, TimeFormat } from '../../providers/settings.service';
import { SettingsService } from '../../providers/settings.service';
import { UserService } from '../../providers/user.service';

@Component({
  selector: 'page-settings',
  templateUrl: 'settings.html',
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonMenuButton,
    IonTitle,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonIcon,
    IonRadioGroup,
    IonRadio,
    IonToggle,
    IonSelect,
    IonSelectOption,
  ],
  providers: [AlertController],
})
export class SettingsPage {
  settings = inject(SettingsService);
  private user = inject(UserService);
  private alertCtrl = inject(AlertController);
  // iOS groups settings in inset lists on a gray background, like the Settings app.
  ios = inject(Config).get('mode') === 'ios';

  readonly appearances: { value: Appearance; label: string; icon: string }[] = [
    { value: 'system', label: 'System', icon: 'contrast-outline' },
    { value: 'light', label: 'Light', icon: 'sunny-outline' },
    { value: 'dark', label: 'Dark', icon: 'moon-outline' },
  ];

  readonly timeFormats: { value: TimeFormat; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: '12h', label: '12-hour' },
    { value: '24h', label: '24-hour' },
  ];

  readonly ionicVersion = ionicVersion;
  favoriteCount = signal(0);

  constructor() {
    addIcons({
      contrastOutline,
      sunnyOutline,
      moonOutline,
      timeOutline,
      globeOutline,
      trashOutline,
      logoIonic,
      logoGithub,
      documentTextOutline,
    });
  }

  // Favorites change on other pages, so count them each time the page is shown.
  ionViewWillEnter(): void {
    this.favoriteCount.set(this.user.favorites.length);
  }

  async clearFavorites(): Promise<void> {
    const count = this.favoriteCount();
    const alert = await this.alertCtrl.create({
      header: 'Clear Favorites',
      message: `Remove ${count === 1 ? 'your favorite session' : `all ${count} favorite sessions`}?`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Clear',
          role: 'destructive',
          handler: () => {
            this.user.clearFavorites();
            this.favoriteCount.set(0);
          },
        },
      ],
    });
    await alert.present();
  }
}
