import { CUSTOM_ELEMENTS_SCHEMA, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { CameraSource } from '@capacitor/camera';
import type { ActionSheetButton, AlertButton, AlertInput } from '@ionic/angular';
import {
  ActionSheetController,
  AlertController,
  NavController,
  ToastController,
  provideIonicAngular,
} from '@ionic/angular';

import { PictureService } from '../../providers/picture.service';
import { UserService } from '../../providers/user.service';

import { AccountPage } from './account';

describe('AccountPage', () => {
  let fixture: ComponentFixture<AccountPage>;
  let app: AccountPage;
  let navCtrl: { navigateRoot: ReturnType<typeof vi.fn> };
  let user: {
    getUsername: ReturnType<typeof vi.fn>;
    setUsername: ReturnType<typeof vi.fn>;
    getPicture: ReturnType<typeof vi.fn>;
    setPicture: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
  };
  let pictures: { getPicture: ReturnType<typeof vi.fn> };
  let actionSheet: { present: ReturnType<typeof vi.fn> };
  let actionSheetCtrl: { create: ReturnType<typeof vi.fn> };
  let alert: { present: ReturnType<typeof vi.fn>; message?: string };
  let toastCtrl: { create: ReturnType<typeof vi.fn> };
  let alertCtrl: { create: ReturnType<typeof vi.fn> };

  const createPage = async (username: string | null, picture: string | null = null) => {
    navCtrl = { navigateRoot: vi.fn().mockResolvedValue(true) };
    user = {
      getUsername: vi.fn().mockResolvedValue(username),
      setUsername: vi.fn().mockResolvedValue(undefined),
      getPicture: vi.fn().mockResolvedValue(picture),
      setPicture: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
    };
    pictures = { getPicture: vi.fn().mockResolvedValue(null) };
    actionSheet = { present: vi.fn().mockResolvedValue(undefined) };
    actionSheetCtrl = { create: vi.fn().mockResolvedValue(actionSheet) };
    alert = { present: vi.fn().mockResolvedValue(undefined) };
    alertCtrl = { create: vi.fn().mockResolvedValue(alert) };
    toastCtrl = { create: vi.fn().mockResolvedValue({ present: vi.fn().mockResolvedValue(undefined) }) };

    await TestBed.configureTestingModule({
      imports: [AccountPage],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        provideZonelessChangeDetection(),
        provideIonicAngular({ useSetInputAPI: true }),
        { provide: NavController, useValue: navCtrl },
        { provide: UserService, useValue: user },
        { provide: ActionSheetController, useValue: actionSheetCtrl },
        { provide: PictureService, useValue: pictures },
        { provide: ToastController, useValue: toastCtrl },
      ],
    })
      // The page provides its own AlertController, so replace it there.
      .overrideComponent(AccountPage, { set: { providers: [{ provide: AlertController, useValue: alertCtrl }] } })
      .compileComponents();

    fixture = TestBed.createComponent(AccountPage);
    app = fixture.componentInstance;
    fixture.detectChanges();
    // Wait for the page to read the username, then for the view to show it.
    await user.getUsername.mock.results[0]?.value;
    await user.getPicture.mock.results[0]?.value;
    await fixture.whenStable();
  };

  const shownPicture = () => fixture.nativeElement.querySelector('.user-avatar img')?.getAttribute('src');

  const openPictureOptions = async () => {
    await app.updatePicture();
    expect(actionSheet.present).toHaveBeenCalled();
    const options = actionSheetCtrl.create.mock.calls[0][0];
    return options.buttons as ActionSheetButton[];
  };

  const shownUsername = () => fixture.nativeElement.querySelector('h2')?.textContent;

  it('should show the username', async () => {
    await createPage('ionitron');

    expect(app.username()).toBe('ionitron');
    expect(shownUsername()).toBe('ionitron');
  });

  it('should show nothing when there is no username', async () => {
    await createPage(null);

    expect(app.username()).toBe('');
    expect(fixture.nativeElement.querySelector('ion-list')).toBeNull();
  });

  it('should change the username from the alert', async () => {
    await createPage('ionitron');

    await app.changeUsername();

    const options = alertCtrl.create.mock.calls[0][0];
    expect(options.header).toBe('Change Username');
    expect((options.inputs as AlertInput[])[0]).toEqual(
      expect.objectContaining({ name: 'username', value: 'ionitron' }),
    );
    expect(alert.present).toHaveBeenCalled();

    user.getUsername.mockResolvedValue('ionic-fan');
    const ok = (options.buttons as (AlertButton | string)[]).find(
      (button): button is AlertButton => typeof button !== 'string' && button.text === 'Ok',
    );
    (ok?.handler as (data: { username: string }) => void)({ username: 'ionic-fan' });

    expect(user.setUsername).toHaveBeenCalledWith('ionic-fan');
    await vi.waitFor(() => expect(app.username()).toBe('ionic-fan'));
    await fixture.whenStable();
    expect(shownUsername()).toBe('ionic-fan');
  });

  it('should show the initials of the username until a picture is picked', async () => {
    await createPage('ionitron');

    expect(shownPicture()).toBe(
      'https://api.dicebear.com/9.x/initials/svg?seed=ionitron&backgroundColor=e0eafc&textColor=0054e9&fontWeight=600',
    );
  });

  it('should show the picture the user picked', async () => {
    await createPage('ionitron', 'data:image/jpeg;base64,abc');

    expect(shownPicture()).toBe('data:image/jpeg;base64,abc');
  });

  it('should offer to take or choose a photo', async () => {
    await createPage('ionitron');

    const buttons = await openPictureOptions();

    expect(buttons.map((button) => button.text)).toEqual(['Take Photo', 'Choose from Library', 'Cancel']);
  });

  it('should open the picture options when the picture is tapped', async () => {
    await createPage('ionitron');

    fixture.nativeElement.querySelector('.user-avatar-button').click();

    await vi.waitFor(() => expect(actionSheet.present).toHaveBeenCalled());
    expect(actionSheetCtrl.create.mock.calls[0][0].header).toBe('Update Picture');
  });

  it('should offer the initials again once the user has picked a picture', async () => {
    await createPage('ionitron', 'data:image/jpeg;base64,abc');

    const buttons = await openPictureOptions();
    const initials = buttons.find((button) => button.text === 'Use Initials');
    await initials?.handler?.();

    expect(user.setPicture).toHaveBeenCalledWith(null);
    await fixture.whenStable();
    expect(shownPicture()).toBe(
      'https://api.dicebear.com/9.x/initials/svg?seed=ionitron&backgroundColor=e0eafc&textColor=0054e9&fontWeight=600',
    );
  });

  it('should save the photo chosen from the library', async () => {
    await createPage('ionitron');
    pictures.getPicture.mockResolvedValue('data:image/jpeg;base64,xyz');

    const buttons = await openPictureOptions();
    await buttons.find((button) => button.text === 'Choose from Library')?.handler?.();

    expect(pictures.getPicture).toHaveBeenCalledWith(CameraSource.Photos);
    expect(user.setPicture).toHaveBeenCalledWith('data:image/jpeg;base64,xyz');
    await fixture.whenStable();
    expect(shownPicture()).toBe('data:image/jpeg;base64,xyz');
  });

  it('should keep the current picture when the camera is closed without a photo', async () => {
    await createPage('ionitron');
    pictures.getPicture.mockResolvedValue(null);

    const buttons = await openPictureOptions();
    await buttons.find((button) => button.text === 'Take Photo')?.handler?.();

    expect(pictures.getPicture).toHaveBeenCalledWith(CameraSource.Camera);
    expect(user.setPicture).not.toHaveBeenCalled();
  });

  describe('change password', () => {
    const submit = async (data: { password: string; confirm: string }) => {
      await app.changePassword();
      const options = alertCtrl.create.mock.calls[0][0];
      const ok = (options.buttons as (AlertButton | string)[]).find(
        (button): button is AlertButton => typeof button !== 'string' && button.text === 'Ok',
      );
      return (ok?.handler as (value: typeof data) => boolean)(data);
    };

    it('should ask for the new password twice', async () => {
      await createPage('ionitron');

      await app.changePassword();

      const options = alertCtrl.create.mock.calls[0][0];
      expect(options.header).toBe('Change Password');
      expect((options.inputs as AlertInput[]).map((input) => [input.name, input.type])).toEqual([
        ['password', 'password'],
        ['confirm', 'password'],
      ]);
    });

    it('should keep the alert open until a new password is entered', async () => {
      await createPage('ionitron');

      expect(await submit({ password: '', confirm: '' })).toBe(false);
      expect(alert.message).toBe('Enter a new password');
      expect(toastCtrl.create).not.toHaveBeenCalled();
    });

    it('should keep the alert open when the passwords do not match', async () => {
      await createPage('ionitron');

      expect(await submit({ password: 'secret', confirm: 'secert' })).toBe(false);
      expect(alert.message).toBe('The passwords do not match');
      expect(toastCtrl.create).not.toHaveBeenCalled();
    });

    it('should confirm the change when the passwords match', async () => {
      await createPage('ionitron');

      expect(await submit({ password: 'secret', confirm: 'secret' })).toBe(true);
      await vi.waitFor(() =>
        expect(toastCtrl.create).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Your password has been changed.' }),
        ),
      );
    });
  });

  it('should ask before signing out, then open the sign in page', async () => {
    await createPage('ionitron');

    await app.logout();

    const options = alertCtrl.create.mock.calls[0][0];
    expect(options.header).toBe('Sign Out?');
    expect(alert.present).toHaveBeenCalled();
    expect(user.logout).not.toHaveBeenCalled();

    options.buttons.find((button: { text: string }) => button.text === 'Sign Out').handler();

    expect(user.logout).toHaveBeenCalled();
    expect(navCtrl.navigateRoot).toHaveBeenCalledWith('/signin');
  });

  it('should stay signed in when signing out is canceled', async () => {
    await createPage('ionitron');

    await app.logout();

    const cancel = alertCtrl.create.mock.calls[0][0].buttons.find(
      (button: { text: string }) => button.text === 'Cancel',
    );
    expect(cancel.role).toBe('cancel');
    expect(cancel.handler).toBeUndefined();
    expect(user.logout).not.toHaveBeenCalled();
  });

  it('should open the support page', async () => {
    await createPage('ionitron');

    app.support();

    expect(navCtrl.navigateRoot).toHaveBeenCalledWith('/support');
  });
});
