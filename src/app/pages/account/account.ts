import type { AfterViewInit } from '@angular/core';
import { Component, computed, inject, signal } from '@angular/core';
import { CameraSource } from '@capacitor/camera';
import {
  ActionSheetController,
  AlertController,
  IonAvatar,
  IonButtons,
  IonContent,
  IonIcon,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonMenuButton,
  IonTitle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { camera } from 'ionicons/icons';

import { PictureService } from '../../providers/picture.service';
import { UserService } from '../../providers/user.service';
import { avatarUrl } from '../../util/avatar';

@Component({
  selector: 'page-account',
  templateUrl: 'account.html',
  styleUrls: ['./account.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonMenuButton,
    IonTitle,
    IonContent,
    IonItem,
    IonLabel,
    IonList,
    IonAvatar,
    IonIcon,
  ],
  providers: [AlertController],
})
export class AccountPage implements AfterViewInit {
  private actionSheetCtrl = inject(ActionSheetController);
  private alertCtrl = inject(AlertController);
  private navCtrl = inject(NavController);
  private toastCtrl = inject(ToastController);
  private pictures = inject(PictureService);
  private user = inject(UserService);

  username = signal<string>('');
  private savedPicture = signal<string | null>(null);
  hasOwnPicture = computed(() => !!this.savedPicture());
  picture = computed(() => avatarUrl(this.username(), this.savedPicture()));

  constructor() {
    addIcons({ camera });
  }

  ngAfterViewInit(): void {
    this.getUsername();
    this.user.getPicture().then((picture) => this.savedPicture.set(picture));
  }

  async updatePicture(): Promise<void> {
    const buttons = [
      { text: 'Take Photo', handler: () => this.choosePicture(CameraSource.Camera) },
      { text: 'Choose from Library', handler: () => this.choosePicture(CameraSource.Photos) },
    ];
    if (this.hasOwnPicture()) {
      buttons.push({ text: 'Use Initials', handler: () => this.savePicture(null) });
    }

    const actionSheet = await this.actionSheetCtrl.create({
      header: 'Update Picture',
      buttons: [...buttons, { text: 'Cancel', role: 'cancel' }],
    });
    await actionSheet.present();
  }

  async choosePicture(source: CameraSource.Camera | CameraSource.Photos): Promise<void> {
    const picture = await this.pictures.getPicture(source);
    // Backing out of the camera or the picker keeps the current picture
    if (picture) {
      await this.savePicture(picture);
    }
  }

  async savePicture(picture: string | null): Promise<void> {
    await this.user.setPicture(picture);
    this.savedPicture.set(picture);
  }

  // Present an alert with the current username populated
  // clicking OK will update the username and display it
  // clicking Cancel will close the alert and do nothing
  async changeUsername(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Change Username',
      buttons: [
        'Cancel',
        {
          text: 'Ok',
          handler: (data: { username: string }) => {
            // Wait for the write to land, otherwise getUsername races it and reads
            // the old value back out of storage.
            this.user.setUsername(data.username).then(() => this.getUsername());
          },
        },
      ],
      inputs: [
        {
          type: 'text',
          name: 'username',
          value: this.username(),
          placeholder: 'username',
        },
      ],
    });
    await alert.present();
  }

  getUsername(): void {
    this.user.getUsername().then((username) => {
      this.username.set(username ?? '');
    });
  }

  // The demo accepts any password when logging in, so the new one only has to be entered twice the same way
  async changePassword(): Promise<void> {
    const message = 'This demo accepts any password, so it is not checked when you sign in.';
    const alert = await this.alertCtrl.create({
      header: 'Change Password',
      message,
      buttons: [
        'Cancel',
        {
          text: 'Ok',
          handler: (data: { password: string; confirm: string }) => {
            if (!data.password) {
              alert.message = 'Enter a new password';
              return false;
            }
            if (data.password !== data.confirm) {
              alert.message = 'The passwords do not match';
              return false;
            }
            this.showToast('Your password has been changed.');
            return true;
          },
        },
      ],
      inputs: [
        {
          type: 'password',
          name: 'password',
          placeholder: 'New Password',
          attributes: { 'aria-label': 'New Password' },
        },
        {
          type: 'password',
          name: 'confirm',
          placeholder: 'Confirm Password',
          attributes: { 'aria-label': 'Confirm Password' },
        },
      ],
    });
    await alert.present();
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 3000 });
    await toast.present();
  }

  // Asks before signing out, since it also forgets the picture
  async logout(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Sign Out?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Sign Out',
          role: 'destructive',
          handler: () => {
            this.user.logout();
            this.navCtrl.navigateRoot('/signin');
          },
        },
      ],
    });
    await alert.present();
  }

  support(): void {
    this.navCtrl.navigateRoot('/support');
  }
}
