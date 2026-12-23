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
import { star } from 'ionicons/icons';

import { ConferenceService, GENERAL_FILTER } from '../../providers/conference.service';

export interface ScheduleFilter {
  excludedCategories: string[];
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
  excludedCategories = input<string[]>([]);
  favoritesOnly = input(false);

  ios = signal(false);

  showFavoritesOnly = signal(false);

  // General and the conference categories, each with a checkbox
  categories = signal<{ name: string; color: string; isChecked: boolean }[]>([]);

  constructor() {
    addIcons({ star });
  }

  ionViewWillEnter(): void {
    this.ios.set(this.config.get('mode') === 'ios');
    this.showFavoritesOnly.set(this.favoritesOnly());

    // passed in array of category names that should be excluded (unchecked)
    const excludedCategoryNames = this.excludedCategories();

    this.confService.getCategories().subscribe((categories) => {
      const filterCategories = categories.map((category) => ({
        name: category.name,
        color: `var(--ion-color-${category.name.toLowerCase()})`,
        isChecked: excludedCategoryNames.indexOf(category.name) === -1,
      }));

      // Events like meals have no category, so General is a separate row for general events
      filterCategories.push({
        name: GENERAL_FILTER,
        color: 'var(--ion-color-general)',
        isChecked: !excludedCategoryNames.includes(GENERAL_FILTER),
      });

      // Sort the rows alphabetically by name
      filterCategories.sort((a, b) => a.name.localeCompare(b.name));
      this.categories.set(filterCategories);
    });
  }

  reset(): void {
    this.showFavoritesOnly.set(false);
    this.selectAll(false);
  }

  selectAll(check: boolean): void {
    // set all to checked or unchecked
    this.categories.update((categories) => categories.map((category) => ({ ...category, isChecked: check })));
  }

  applyFilters(): void {
    // Pass back a new array of category names to exclude and whether to show only favorites
    const excludedCategories = this.categories()
      .filter((c) => !c.isChecked)
      .map((c) => c.name);
    this.dismiss({ excludedCategories, favoritesOnly: this.showFavoritesOnly() });
  }

  dismiss(data?: ScheduleFilter): void {
    // using the injected ModalController this page
    // can "dismiss" itself and pass back data
    this.modalCtrl.dismiss(data);
  }
}
