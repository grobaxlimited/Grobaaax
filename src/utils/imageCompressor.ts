/**
 * Utility to square-crop and compress avatar photos client-side.
 * Keeps payload lightweight (< 40KB) for lightning-fast Firebase storage
 * and safe Firestore fallback without exceeding document size limits.
 */
export const compressAvatarImage = (
  file: File | Blob,
  maxDimension = 256,
  quality = 0.78
): Promise<{ blob: Blob; dataUrl: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      if (!src) {
        return resolve({ blob: file, dataUrl: '' });
      }

      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const originalWidth = img.naturalWidth || img.width;
          const originalHeight = img.naturalHeight || img.height;

          // Square center-crop
          const minDim = Math.min(originalWidth, originalHeight);
          const startX = (originalWidth - minDim) / 2;
          const startY = (originalHeight - minDim) / 2;

          canvas.width = maxDimension;
          canvas.height = maxDimension;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            return resolve({ blob: file, dataUrl: src });
          }

          // Anti-aliasing / smoothing
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          // Fill white background for transparent PNGs converted to JPEG
          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(0, 0, maxDimension, maxDimension);

          // Draw cropped & resized square
          ctx.drawImage(
            img,
            startX,
            startY,
            minDim,
            minDim,
            0,
            0,
            maxDimension,
            maxDimension
          );

          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);

          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve({ blob, dataUrl: compressedDataUrl });
              } else {
                resolve({ blob: file, dataUrl: compressedDataUrl });
              }
            },
            'image/jpeg',
            quality
          );
        } catch (err) {
          console.warn('Canvas compression fallback to raw:', err);
          resolve({ blob: file, dataUrl: src });
        }
      };

      img.onerror = () => {
        resolve({ blob: file, dataUrl: src });
      };

      img.src = src;
    };

    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
};

/**
 * Utility to compress document photos (e.g. Student ID Cards, certificates) client-side.
 * Preserves the document aspect ratio while capping max dimension (e.g. 900px)
 * and keeping the payload lightweight for fast, reliable storage.
 */
export const compressDocumentImage = (
  file: File | Blob,
  maxDimension = 900,
  quality = 0.76
): Promise<{ blob: Blob; dataUrl: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      if (!src) {
        return resolve({ blob: file, dataUrl: '' });
      }

      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;

          // Scale down proportionally if larger than maxDimension
          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          canvas.width = Math.max(width, 10);
          canvas.height = Math.max(height, 10);

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            return resolve({ blob: file, dataUrl: src });
          }

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          // White background for transparent or empty regions
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // Draw proportionally resized image
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);

          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve({ blob, dataUrl: compressedDataUrl });
              } else {
                resolve({ blob: file, dataUrl: compressedDataUrl });
              }
            },
            'image/jpeg',
            quality
          );
        } catch (err) {
          console.warn('Canvas document compression fallback to raw:', err);
          resolve({ blob: file, dataUrl: src });
        }
      };

      img.onerror = () => {
        resolve({ blob: file, dataUrl: src });
      };

      img.src = src;
    };

    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
};

/**
 * Utility to compress marketplace product photos from user devices client-side.
 * Constrains max dimensions to 720px and keeps payloads lightweight to cut storage egress.
 */
export const compressProductImage = (
  file: File | Blob,
  maxDimension = 720,
  quality = 0.74
): Promise<{ blob: Blob; dataUrl: string }> => {
  return compressDocumentImage(file, maxDimension, quality);
};

/**
 * Utility to compress community/blog post photos client-side before upload or JSON storage.
 */
export const compressPostImage = (
  file: File | Blob,
  maxDimension = 720,
  quality = 0.72
): Promise<{ blob: Blob; dataUrl: string }> => {
  return compressDocumentImage(file, maxDimension, quality);
};

/**
 * Normalizes supported CDN image URLs (e.g., Unsplash) to compact display dimensions & quality
 * so thumbnails never download full-resolution assets unnecessarily.
 */
export const optimizeImageUrl = (url?: string | null, width = 480): string => {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('data:') || url.startsWith('/')) return url;
  try {
    if (url.includes('images.unsplash.com/')) {
      const parsed = new URL(url);
      const currentW = Number(parsed.searchParams.get('w') || '0');
      if (!currentW || currentW > width) {
        parsed.searchParams.set('w', String(width));
      }
      parsed.searchParams.set('q', '75');
      parsed.searchParams.set('auto', 'format');
      return parsed.toString();
    }
  } catch {
    return url;
  }
  return url;
};


