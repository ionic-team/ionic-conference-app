import { Component, inject } from '@angular/core';
import type { NgForm, NgModel } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import {
  Config,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonInputPasswordToggle,
  IonItem,
  IonList,
  IonText,
  IonMenuButton,
  IonNote,
  IonTitle,
  IonToolbar,
  NavController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { informationCircleOutline } from 'ionicons/icons';

import type { UserOptions } from '../../interfaces/user-options';
import { UserService } from '../../providers/user.service';
import { requiredMessage } from '../../util/required-message';

@Component({
  selector: 'page-signin',
  templateUrl: 'signin.html',
  imports: [
    IonText,
    FormsModule,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonInputPasswordToggle,
    IonMenuButton,
    IonNote,
    IonTitle,
    IonToolbar,
    IonItem,
    IonList,
  ],
})
export class SigninPage {
  ios = inject(Config).get('mode') === 'ios';

  private navCtrl = inject(NavController);
  private user = inject(UserService);

  signin: UserOptions = { username: '', password: '' };
  submitted = false;

  constructor() {
    addIcons({ informationCircleOutline });
  }

  // On iOS, the one line under the form names every required field left empty
  missingMessage(username: NgModel, password: NgModel): string | null {
    return requiredMessage([
      { label: 'Username', control: username },
      { label: 'Password', control: password },
    ]);
  }

  onSignin(form: NgForm): void {
    this.submitted = true;

    if (form.valid) {
      this.user.login(this.signin.username);
      this.navCtrl.navigateRoot('/app/tabs/schedule');
    } else {
      // Show the required messages of the fields left empty
      form.control.markAllAsTouched();
    }
  }

  onSignup(): void {
    this.navCtrl.navigateRoot('/signup');
  }
}
