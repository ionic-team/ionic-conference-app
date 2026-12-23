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
  selector: 'page-signup',
  templateUrl: 'signup.html',
  imports: [
    IonText,
    FormsModule,
    IonHeader,
    IonIcon,
    IonToolbar,
    IonButtons,
    IonMenuButton,
    IonNote,
    IonTitle,
    IonContent,
    IonInput,
    IonInputPasswordToggle,
    IonButton,
    IonItem,
    IonList,
  ],
})
export class SignupPage {
  ios = inject(Config).get('mode') === 'ios';

  private navCtrl = inject(NavController);
  userService = inject(UserService);

  signup: UserOptions = { username: '', password: '' };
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

  onSignup(form: NgForm): void {
    this.submitted = true;

    if (form.valid) {
      this.userService.signup(this.signup.username);
      this.navCtrl.navigateRoot('/app/tabs/schedule');
    } else {
      // Show the required messages of the fields left empty
      form.control.markAllAsTouched();
    }
  }

  onSignin(): void {
    this.navCtrl.navigateRoot('/signin');
  }
}
