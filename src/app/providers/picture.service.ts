import { Injectable } from '@angular/core';
import type { CameraSource } from '@capacitor/camera';
import { Camera, CameraResultType } from '@capacitor/camera';

import { squarePicture } from '../util/avatar';

@Injectable({
  providedIn: 'root',
})
export class PictureService {
  // Takes or chooses a photo and crops it for the account picture, or gives null if the user backs out
  async getPicture(source: CameraSource.Camera | CameraSource.Photos): Promise<string | null> {
    try {
      const photo = await Camera.getPhoto({
        source,
        resultType: CameraResultType.DataUrl,
        width: 600,
        quality: 85,
      });
      return photo.dataUrl ? await squarePicture(photo.dataUrl) : null;
    } catch {
      // Closing the camera or the picker without a photo
      return null;
    }
  }
}
