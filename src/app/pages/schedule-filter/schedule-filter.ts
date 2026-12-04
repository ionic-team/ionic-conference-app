import { LowerCasePipe } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Config,
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonList,
  IonListHeader,
  IonTitle,
  IonToggle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  call,
  cog,
  colorPalette,
  compass,
  construct,
  document,
  hammer,
  logoAngular,
  logoIonic,
  restaurant,
  star,
} from 'ionicons/icons';

import { ConferenceService } from '../../providers/conference.service';

export interface ScheduleFilter {
  excludedTracks: string[];
  favoritesOnly: boolean;
}

@Component({
  selector: 'page-schedule-filter',
  templateUrl: 'schedule-filter.html',
  styleUrls: ['./schedule-filter.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonTitle,
    IonContent,
    IonList,
    IonListHeader,
    IonCheckbox,
    IonFooter,
    IonItem,
    FormsModule,
    LowerCasePipe,
    IonIcon,
    IonToggle,
  ],
  providers: [ModalController],
})
export class ScheduleFilterPage {
  private config = inject(Config);
  private modalCtrl = inject(ModalController);
  private confService = inject(ConferenceService);

  // Set from the modal's componentProps, via useSetInputAPI in main.ts.
  excludedTracks = input<string[]>([]);
  favoritesOnly = input(false);

  ios = signal(false);

  showFavoritesOnly = signal(false);

  tracks = signal<{ name: string; icon: string; isChecked: boolean }[]>([]);

  constructor() {
    addIcons({
      logoAngular,
      document,
      restaurant,
      logoIonic,
      hammer,
      star,
      colorPalette,
      cog,
      construct,
      call,
      compass,
    });
  }

  ionViewWillEnter(): void {
    this.ios.set(this.config.get('mode') === 'ios');
    this.showFavoritesOnly.set(this.favoritesOnly());

    // passed in array of track names that should be excluded (unchecked)
    const excludedTrackNames = this.excludedTracks();

    this.confService.getTracks().subscribe((tracks) => {
      const filterTracks = tracks.map((track) => ({
        name: track.name,
        icon: track.icon,
        isChecked: excludedTrackNames.indexOf(track.name) === -1,
      }));
      // Sort tracks alphabetically by name
      filterTracks.sort((a, b) => a.name.localeCompare(b.name));
      this.tracks.set(filterTracks);
    });
  }

  reset(): void {
    this.showFavoritesOnly.set(false);
    this.selectAll(false);
  }

  selectAll(check: boolean): void {
    // set all to checked or unchecked
    this.tracks.update((tracks) => tracks.map((track) => ({ ...track, isChecked: check })));
  }

  applyFilters(): void {
    // Pass back a new array of track names to exclude and whether to show only favorites
    const excludedTracks = this.tracks()
      .filter((c) => !c.isChecked)
      .map((c) => c.name);
    this.dismiss({ excludedTracks, favoritesOnly: this.showFavoritesOnly() });
  }

  dismiss(data?: ScheduleFilter): void {
    // using the injected ModalController this page
    // can "dismiss" itself and pass back data
    this.modalCtrl.dismiss(data);
  }
}
