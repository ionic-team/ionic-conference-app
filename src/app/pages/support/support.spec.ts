import { CUSTOM_ELEMENTS_SCHEMA, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, NgForm, Validators } from '@angular/forms';
import { ToastController, provideIonicAngular } from '@ionic/angular';

import { SupportPage } from './support';

// A form with the page's required message field, filled with the given value.
const form = (message: string): NgForm => {
  const ngForm = new NgForm([], []);
  ngForm.form.addControl('supportQuestion', new FormControl(message, Validators.required));
  return ngForm;
};

describe('SupportPage', () => {
  let app: SupportPage;
  let element: HTMLElement;
  let toast: { present: ReturnType<typeof vi.fn> };
  let toastCtrl: {
    create: ReturnType<typeof vi.fn>;
    getTop: ReturnType<typeof vi.fn>;
    dismiss: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    toast = { present: vi.fn().mockResolvedValue(undefined) };
    toastCtrl = {
      create: vi.fn().mockResolvedValue(toast),
      getTop: vi.fn().mockResolvedValue(undefined),
      dismiss: vi.fn().mockResolvedValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [SupportPage],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [provideZonelessChangeDetection(), provideIonicAngular({ useSetInputAPI: true })],
    })
      // The page provides its own ToastController, so replace it there.
      .overrideComponent(SupportPage, { set: { providers: [{ provide: ToastController, useValue: toastCtrl }] } })
      .compileComponents();

    const fixture = TestBed.createComponent(SupportPage);
    app = fixture.componentInstance;
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('should clear the message and confirm it was sent', async () => {
    const sent = form('Help!');
    sent.form.markAllAsTouched();

    await app.submit(sent);

    expect(sent.form.get('supportQuestion')?.value).toBe('');
    // The emptied field doesn't show its required message
    expect(sent.form.get('supportQuestion')?.touched).toBe(false);
    expect(app.submitted).toBe(false);
    expect(toastCtrl.create).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Your message was not sent. This is a demo.' }),
    );
    expect(toast.present).toHaveBeenCalled();
    // No toast is open, so there's nothing to close
    expect(toastCtrl.dismiss).not.toHaveBeenCalled();
  });

  it('should close a confirmation that is still open before showing the next', async () => {
    toastCtrl.getTop.mockResolvedValue(toast);

    await app.submit(form('Help!'));

    expect(toastCtrl.dismiss).toHaveBeenCalled();
    expect(toastCtrl.dismiss.mock.invocationCallOrder[0]).toBeLessThan(toast.present.mock.invocationCallOrder[0]);
  });

  it('should keep the form when it is invalid', async () => {
    const empty = form('');

    await app.submit(empty);

    expect(app.submitted).toBe(true);
    // Touching the field shows its required message
    expect(empty.form.get('supportQuestion')?.touched).toBe(true);
    expect(toastCtrl.create).not.toHaveBeenCalled();
  });

  describe('when the keyboard opens', () => {
    // Lays the page out like a 640px Android screen with the keyboard open: 285px left to scroll in,
    // the logo 16 to 60px down, the heading at 72px and the message from 146 to 308px
    const layOut = () => {
      const scrollEl = {
        scrollTop: 0,
        clientHeight: 285,
        getBoundingClientRect: () => ({ top: 56 }),
        scrollTo: vi.fn(),
      };
      vi.spyOn(app['content'](), 'getScrollElement').mockResolvedValue(scrollEl as unknown as HTMLElement);
      const place = (selector: string, top: number, bottom: number) => {
        const el = element.querySelector(selector) as HTMLElement;
        el.getBoundingClientRect = () => ({ top: 56 + top, bottom: 56 + bottom }) as DOMRect;
        return el;
      };
      place('.form-logo', 16, 60);
      place('.form-header h1', 72, 100);
      const field = place('ion-textarea', 146, 308);
      const textarea = document.createElement('textarea');
      field.append(textarea);
      return { scrollEl, textarea };
    };

    it('should start the page at the heading instead of cutting off the logo', async () => {
      app.ios = false;
      const { scrollEl, textarea } = layOut();
      textarea.focus();

      await app.keepLogoClear();

      expect(scrollEl.scrollTo).toHaveBeenCalledWith({ top: 64, behavior: 'smooth' });
    });

    it('should leave the page alone when the message is not focused', async () => {
      app.ios = false;
      const { scrollEl } = layOut();

      await app.keepLogoClear();

      expect(scrollEl.scrollTo).not.toHaveBeenCalled();
    });

    it('should leave iOS alone', async () => {
      app.ios = true;
      const { scrollEl, textarea } = layOut();
      textarea.focus();

      await app.keepLogoClear();

      expect(scrollEl.scrollTo).not.toHaveBeenCalled();
    });
  });
});
