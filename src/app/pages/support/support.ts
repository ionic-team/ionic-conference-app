import { Component, ElementRef, inject, viewChild } from '@angular/core';
import type { NgForm, NgModel } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import {
  AlertController,
  Config,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonList,
  IonMenuButton,
  IonNote,
  IonText,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { informationCircleOutline } from 'ionicons/icons';

import { requiredMessage } from '../../util/required-message';

@Component({
  selector: 'page-support',
  templateUrl: 'support.html',
  imports: [
    FormsModule,
    IonHeader,
    IonIcon,
    IonButton,
    IonButtons,
    IonContent,
    IonMenuButton,
    IonNote,
    IonText,
    IonTextarea,
    IonTitle,
    IonToolbar,
    IonItem,
    IonList,
  ],
  providers: [AlertController, ToastController],
  host: { '(window:ionKeyboardDidShow)': 'keepLogoClear()' },
})
export class SupportPage {
  ios = inject(Config).get('mode') === 'ios';

  private toastCtrl = inject(ToastController);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private content = viewChild.required(IonContent);

  submitted = false;
  supportMessage: string;

  // On iOS, the one line under the form names every required field left empty
  missingMessage(message: NgModel): string | null {
    return requiredMessage([{ label: 'Support message', control: message }]);
  }

  constructor() {
    addIcons({ informationCircleOutline });
  }

  // On a short Android screen, showing the whole message above the keyboard would leave the logo cut off under the
  // toolbar, so start the page at the heading instead
  async keepLogoClear(): Promise<void> {
    const page = this.host.nativeElement;
    const field = page.querySelector('ion-textarea');
    if (this.ios || !field?.contains(document.activeElement)) {
      return;
    }

    const scrollEl = await this.content().getScrollElement();
    const top = scrollEl.getBoundingClientRect().top - scrollEl.scrollTop;
    // Positions within the page, whatever it is scrolled to now
    const offset = (el: Element | null): { top: number; bottom: number } => {
      const rect = el?.getBoundingClientRect() ?? { top: 0, bottom: 0 };
      return { top: rect.top - top, bottom: rect.bottom - top };
    };
    const logo = offset(page.querySelector('.form-logo'));
    const heading = offset(page.querySelector('.form-header h1'));
    const message = offset(field);

    // The least the page has to scroll to show the whole message
    const needed = message.bottom - scrollEl.clientHeight;
    const cutsLogo = needed > logo.top && needed < logo.bottom;
    const atHeading = heading.top - 8;
    if (cutsLogo && message.bottom - atHeading <= scrollEl.clientHeight) {
      scrollEl.scrollTo({ top: atHeading, behavior: 'smooth' });
    }
  }

  async submit(form: NgForm): Promise<void> {
    this.submitted = true;

    if (form.valid) {
      // Clear the message and its touched state, so the empty field doesn't show its required message
      form.resetForm({ supportQuestion: '' });
      this.submitted = false;

      // Replace a confirmation that's still open, so two quick sends don't stack their toasts
      if (await this.toastCtrl.getTop()) {
        await this.toastCtrl.dismiss();
      }

      const toast = await this.toastCtrl.create({
        message: 'Your message was not sent. This is a demo.',
        duration: 3000,
      });
      await toast.present();
    } else {
      // Show the required message even if the field was never touched
      form.control.markAllAsTouched();
    }
  }
}
