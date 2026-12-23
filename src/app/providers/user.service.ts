import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  favorites: string[] = [];
  HAS_LOGGED_IN = 'hasLoggedIn';
  HAS_SEEN_TUTORIAL = 'hasSeenTutorial';
  PICTURE = 'picture';

  hasFavorite(sessionName: string): boolean {
    return this.favorites.indexOf(sessionName) > -1;
  }

  addFavorite(sessionName: string): void {
    this.favorites.push(sessionName);
  }

  clearFavorites(): void {
    this.favorites = [];
  }

  removeFavorite(sessionName: string): void {
    const index = this.favorites.indexOf(sessionName);
    if (index > -1) {
      this.favorites.splice(index, 1);
    }
  }

  login(username: string): Promise<boolean> {
    return Preferences.set({ key: this.HAS_LOGGED_IN, value: 'true' })
      .then(() => this.setUsername(username))
      .then(() => window.dispatchEvent(new CustomEvent('user:login')));
  }

  signup(username: string): Promise<boolean> {
    return Preferences.set({ key: this.HAS_LOGGED_IN, value: 'true' })
      .then(() => this.setUsername(username))
      .then(() => window.dispatchEvent(new CustomEvent('user:signup')));
  }

  logout(): Promise<void> {
    return Preferences.remove({ key: this.HAS_LOGGED_IN })
      .then(() => {
        return Preferences.remove({ key: 'username' });
      })
      .then(() => {
        return Preferences.remove({ key: this.PICTURE });
      })
      .then(() => {
        window.dispatchEvent(new CustomEvent('user:logout'));
      });
  }

  // Tells the app about the new name once it is saved, so the menu can show it
  setUsername(username: string): Promise<void> {
    return Preferences.set({ key: 'username', value: username }).then(() => {
      window.dispatchEvent(new CustomEvent('user:username'));
    });
  }

  getUsername(): Promise<string | null> {
    return Preferences.get({ key: 'username' }).then(({ value }) => {
      return value;
    });
  }

  // Saves the picture the user took or chose, or removes it to go back to their initials
  setPicture(picture: string | null): Promise<void> {
    const saved = picture
      ? Preferences.set({ key: this.PICTURE, value: picture })
      : Preferences.remove({ key: this.PICTURE });
    return saved.then(() => {
      window.dispatchEvent(new CustomEvent('user:picture'));
    });
  }

  getPicture(): Promise<string | null> {
    return Preferences.get({ key: this.PICTURE }).then(({ value }) => {
      return value;
    });
  }

  isLoggedIn(): Promise<boolean> {
    return Preferences.get({ key: this.HAS_LOGGED_IN }).then(({ value }) => {
      return value === 'true';
    });
  }
}
