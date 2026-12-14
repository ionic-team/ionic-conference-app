import { Component, computed, inject, signal } from '@angular/core';
import {
  ActionSheetController,
  AlertController,
  Config,
  IonButtons,
  IonContent,
  IonHeader,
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

import type { Appearance, TimeFormat } from '../../providers/settings.service';
import { SettingsService } from '../../providers/settings.service';
import { UserService } from '../../providers/user.service';

interface Choice<T> {
  value: T;
  label: string;
}

@Component({
  selector: 'page-settings',
  templateUrl: 'settings.html',
  styleUrls: ['./settings.scss'],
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
    IonRadioGroup,
    IonRadio,
    IonToggle,
    IonSelect,
    IonSelectOption,
  ],
  providers: [ActionSheetController, AlertController],
})
export class SettingsPage {
  settings = inject(SettingsService);
  private user = inject(UserService);
  private actionSheetCtrl = inject(ActionSheetController);
  private alertCtrl = inject(AlertController);
  // Each mode follows its platform's settings screens: iOS 17 grouped lists or Material Design preferences.
  ios = inject(Config).get('mode') === 'ios';

  private readonly systemLabel = this.ios ? 'System' : 'System default';

  readonly appearances: Choice<Appearance>[] = [
    { value: 'system', label: this.systemLabel },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  readonly timeFormats: Choice<TimeFormat>[] = [
    { value: 'system', label: this.systemLabel },
    { value: '12h', label: '12-hour' },
    { value: '24h', label: '24-hour' },
  ];

  readonly appearanceLabel = computed(() => labelFor(this.appearances, this.settings.appearance()));
  readonly timeFormatLabel = computed(() => labelFor(this.timeFormats, this.settings.timeFormat()));

  readonly timeZoneNote = "Turn off to show times in this device's time zone.";
  readonly ionicVersion = ionicVersion;

  favoriteCount = signal(0);
  readonly favoriteSummary = computed(() => {
    const count = this.favoriteCount();
    if (count === 0) {
      return 'No favorite sessions';
    }
    return count === 1 ? '1 favorite session' : `${count} favorite sessions`;
  });

  // Favorites change on other pages, so count them each time the page is shown.
  ionViewWillEnter(): void {
    this.favoriteCount.set(this.user.favorites.length);
  }

  chooseAppearance(): Promise<void> {
    return this.choose('Theme', this.appearances, this.settings.appearance(), (value) =>
      this.settings.setAppearance(value),
    );
  }

  chooseTimeFormat(): Promise<void> {
    return this.choose('Time format', this.timeFormats, this.settings.timeFormat(), (value) =>
      this.settings.setTimeFormat(value),
    );
  }

  // iOS confirms a destructive action with an action sheet, Material Design with a dialog.
  async clearFavorites(): Promise<void> {
    const count = this.favoriteCount();
    const clear = () => {
      this.user.clearFavorites();
      this.favoriteCount.set(0);
    };

    if (this.ios) {
      const actionSheet = await this.actionSheetCtrl.create({
        header: `This removes ${count === 1 ? 'your favorite session' : `all ${count} favorite sessions`}.`,
        buttons: [
          { text: 'Clear Favorites', role: 'destructive', handler: clear },
          { text: 'Cancel', role: 'cancel' },
        ],
      });
      await actionSheet.present();
      return;
    }

    const alert = await this.alertCtrl.create({
      header: 'Clear favorites?',
      message:
        count === 1 ? 'Your favorite session will be removed.' : `All ${count} favorite sessions will be removed.`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Clear', role: 'destructive', handler: clear },
      ],
    });
    await alert.present();
  }

  // Material Design picks one value from a list in a dialog of radio buttons.
  private async choose<T extends string>(
    header: string,
    choices: Choice<T>[],
    current: T,
    apply: (value: T) => void,
  ): Promise<void> {
    const alert = await this.alertCtrl.create({
      header,
      inputs: choices.map((choice) => ({
        type: 'radio' as const,
        label: choice.label,
        value: choice.value,
        checked: choice.value === current,
      })),
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'OK', handler: (value: T) => apply(value) },
      ],
    });
    await alert.present();
  }
}

const labelFor = <T>(choices: Choice<T>[], value: T): string =>
  choices.find((choice) => choice.value === value)?.label ?? '';
