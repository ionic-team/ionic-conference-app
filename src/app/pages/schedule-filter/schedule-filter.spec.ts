import { CUSTOM_ELEMENTS_SCHEMA, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { ModalController, provideIonicAngular } from '@ionic/angular';
import { of } from 'rxjs';

import type { Category } from '../../interfaces/conference.interfaces';
import { ConferenceService, GENERAL_FILTER } from '../../providers/conference.service';

import { ScheduleFilterPage } from './schedule-filter';

const categories: Category[] = [{ name: 'Tooling' }, { name: 'Angular' }, { name: 'Documentation' }];

describe('ScheduleFilterPage', () => {
  let fixture: ComponentFixture<ScheduleFilterPage>;
  let app: ScheduleFilterPage;

  beforeEach(async () => {
    const confServiceSub = { getCategories: () => of(categories) };

    await TestBed.configureTestingModule({
      imports: [ScheduleFilterPage],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        provideZonelessChangeDetection(),
        provideIonicAngular({ useSetInputAPI: true }),
        { provide: ConferenceService, useValue: confServiceSub },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ScheduleFilterPage);
    app = fixture.componentInstance;
  });

  it('should create the schedule filter page', () => {
    fixture.detectChanges();
    expect(app).toBeTruthy();
  });

  it('should uncheck the categories named in the excludedCategories input', () => {
    fixture.componentRef.setInput('excludedCategories', ['Angular']);
    fixture.detectChanges();

    app.ionViewWillEnter();

    const byName = new Map(app.categories().map((t) => [t.name, t.isChecked]));
    expect(byName.get(GENERAL_FILTER)).toBe(true);
    expect(byName.get('Angular')).toBe(false);
    expect(byName.get('Tooling')).toBe(true);
    expect(byName.get('Documentation')).toBe(true);
  });

  it('should uncheck General when the excludedCategories input names it', () => {
    fixture.componentRef.setInput('excludedCategories', [GENERAL_FILTER]);
    fixture.detectChanges();

    app.ionViewWillEnter();

    const byName = new Map(app.categories().map((t) => [t.name, t.isChecked]));
    expect(byName.get(GENERAL_FILTER)).toBe(false);
    expect(byName.get('Angular')).toBe(true);
  });

  it('should check General and every category when excludedCategories is empty', () => {
    fixture.detectChanges();

    app.ionViewWillEnter();

    expect(app.categories().length).toBe(categories.length + 1);
    expect(app.categories().every((t) => t.isChecked)).toBe(true);
  });

  it('should show only favorites when the favoritesOnly input is set', () => {
    fixture.componentRef.setInput('favoritesOnly', true);
    fixture.detectChanges();

    app.ionViewWillEnter();

    expect(app.showFavoritesOnly()).toBe(true);
  });

  it('should pass back the excluded categories and favorites setting when applied', () => {
    fixture.componentRef.setInput('excludedCategories', ['Angular']);
    fixture.detectChanges();
    app.ionViewWillEnter();
    const dismiss = vi.spyOn(app, 'dismiss').mockImplementation(() => undefined);

    app.showFavoritesOnly.set(true);
    app.applyFilters();

    expect(dismiss).toHaveBeenCalledWith({ excludedCategories: ['Angular'], favoritesOnly: true });
  });

  it('should pass back General with every category when all are deselected', () => {
    fixture.detectChanges();
    app.ionViewWillEnter();
    const dismiss = vi.spyOn(app, 'dismiss').mockImplementation(() => undefined);

    app.selectAll(false);
    app.applyFilters();

    expect(dismiss).toHaveBeenCalledWith({
      excludedCategories: ['Angular', 'Documentation', GENERAL_FILTER, 'Tooling'],
      favoritesOnly: false,
    });
  });

  it('should turn off favorites only and deselect General and every category on reset', () => {
    fixture.componentRef.setInput('favoritesOnly', true);
    fixture.detectChanges();
    app.ionViewWillEnter();

    app.reset();

    expect(app.showFavoritesOnly()).toBe(false);
    expect(app.categories().some((t) => t.isChecked)).toBe(false);
  });

  it('should list General and the categories sorted alphabetically by name', () => {
    fixture.detectChanges();

    app.ionViewWillEnter();

    expect(app.categories().map((t) => t.name)).toEqual(['Angular', 'Documentation', GENERAL_FILTER, 'Tooling']);
    expect(app.categories().map((t) => t.color)).toEqual([
      'var(--ion-color-angular)',
      'var(--ion-color-documentation)',
      'var(--ion-color-general)',
      'var(--ion-color-tooling)',
    ]);
  });

  // Presents a real modal, so this covers the componentProps wiring the tests above don't.
  // Without useSetInputAPI, Object.assign overwrites the input signal and this throws.
  it('should populate the input from componentProps when presented as a modal', async () => {
    const modalCtrl = TestBed.inject(ModalController);
    const modal = await modalCtrl.create({
      component: ScheduleFilterPage,
      componentProps: { excludedCategories: ['Angular'], favoritesOnly: true },
      // The open animation waits on animation frames, which can stall in jsdom on a slow machine.
      animated: false,
    });
    await modal.present();

    // Let the presented page finish its first render before reading the checkboxes.
    await new Promise((resolve) => setTimeout(resolve));

    const checkedFor = (name: string) =>
      modal.querySelector<HTMLIonCheckboxElement>(`ion-item[category="${name}"] ion-checkbox`)?.checked;

    expect(checkedFor('angular'), 'categories rendered').toBeDefined();
    expect(checkedFor('general')).toBe(true);
    expect(checkedFor('angular')).toBe(false);
    expect(checkedFor('tooling')).toBe(true);
    expect(modal.querySelector<HTMLIonToggleElement>('ion-toggle')?.checked).toBe(true);

    await modal.dismiss();
  });
});
