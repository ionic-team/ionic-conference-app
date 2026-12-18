// Until a user picks a picture, they get their initials in the app colors
export function avatarUrl(username: string, picture?: string | null): string {
  return (
    picture ||
    `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(username)}&backgroundColor=e0eafc&textColor=0054e9&fontWeight=600`
  );
}

// Crops a photo to a small square, so it fits in Preferences (local storage on the web)
export function squarePicture(dataUrl: string, size = 300): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      canvas
        .getContext('2d')
        ?.drawImage(
          image,
          (image.naturalWidth - side) / 2,
          (image.naturalHeight - side) / 2,
          side,
          side,
          0,
          0,
          size,
          size,
        );
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    image.onerror = () => reject(new Error('The picture could not be loaded'));
    image.src = dataUrl;
  });
}
