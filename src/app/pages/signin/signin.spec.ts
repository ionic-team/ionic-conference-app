import { CUSTOM_ELEMENTS_SCHEMA, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, NgForm, Validators } from '@angular/forms';
import { NavController, provideIonicAngular } from '@ionic/angular';

import { UserService } from '../../providers/user.service';

import { SigninPage } from './signin';

// A form with the page's required fields, filled with the given values.
const form = (username: string, password: string): NgForm => {
  const ngForm = new NgForm([], []);
  ngForm.form.addControl('username', new FormControl(username, Validators.required));
  ngForm.form.addControl('password', new FormControl(password, Validators.required));
  return ngForm;
};

describe('SigninPage', () => {
  let app: SigninPage;
  let navCtrl: { navigateRoot: ReturnType<typeof vi.fn> };
  let user: { login: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    navCtrl = { navigateRoot: vi.fn().mockResolvedValue(true) };
    user = { login: vi.fn().mockResolvedValue(true) };

    await TestBed.configureTestingModule({
      imports: [SigninPage],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        provideZonelessChangeDetection(),
        provideIonicAngular({ useSetInputAPI: true }),
        { provide: NavController, useValue: navCtrl },
        { provide: UserService, useValue: user },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(SigninPage);
    app = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should log in with the username and open the schedule', () => {
    app.signin = { username: 'ionitron', password: 'secret' };

    app.onSignin(form('ionitron', 'secret'));

    expect(app.submitted).toBe(true);
    expect(user.login).toHaveBeenCalledWith('ionitron');
    expect(navCtrl.navigateRoot).toHaveBeenCalledWith('/app/tabs/schedule');
  });

  it('should not log in when the form is invalid', () => {
    const invalid = form('', '');

    app.onSignin(invalid);

    expect(app.submitted).toBe(true);
    // Touching the fields shows their required messages
    expect(invalid.form.get('username')?.touched).toBe(true);
    expect(invalid.form.get('password')?.touched).toBe(true);
    expect(user.login).not.toHaveBeenCalled();
    expect(navCtrl.navigateRoot).not.toHaveBeenCalled();
  });

  it('should open the signup page', () => {
    app.onSignup();

    expect(navCtrl.navigateRoot).toHaveBeenCalledWith('/signup');
  });
});
