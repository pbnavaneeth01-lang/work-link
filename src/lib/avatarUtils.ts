/**
 * @file avatarUtils.ts
 * @description Utilities for validating, compressing, and safely formatting user profile images
 * so uploaded photos and custom URLs fit cleanly within Firestore payload limits and UI rules.
 */

export const AVATAR_MAX_BYTES = 145_000;

export const DEFAULT_AVATAR_URL =
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150';

export const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150',
];

/**
 * Validates that a profile image string is either an HTTPS/HTTP image URL
 * or a sanitized JPEG/PNG/WebP base64 data URI within the Firestore size cap.
 */
export function isValidAvatarSource(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > AVATAR_MAX_BYTES) return false;
  if (/^https?:\/\/\S+$/i.test(trimmed)) return true;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  return false;
}

/**
 * Loads an image File, center-crops it to a square 256x256 canvas,
 * and encodes a compact JPEG data URI guaranteed to fit under AVATAR_MAX_BYTES.
 */
export async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, or WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image file is too large (max 15 MB before compression).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image.'));
      el.src = objectUrl;
    });

    const targetSize = 256;
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    // Center-crop to square before scaling down cleanly
    const srcMin = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - srcMin) / 2;
    const sy = ((img.naturalHeight || img.height) - srcMin) / 2;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetSize, targetSize);
    ctx.drawImage(img, sx, sy, srcMin, srcMin, 0, 0, targetSize, targetSize);

    // Step down JPEG quality only if needed to stay strictly under Firestore limit
    const qualities = [0.86, 0.74, 0.6, 0.45];
    for (const quality of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= AVATAR_MAX_BYTES) {
        return dataUrl;
      }
    }

    // Final compact fallback at 160x160 if image detail was exceptionally dense
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = 160;
    smallCanvas.height = 160;
    const smallCtx = smallCanvas.getContext('2d');
    if (smallCtx) {
      smallCtx.drawImage(canvas, 0, 0, 160, 160);
      const compactUrl = smallCanvas.toDataURL('image/jpeg', 0.65);
      if (compactUrl.length <= AVATAR_MAX_BYTES) {
        return compactUrl;
      }
    }

    throw new Error('Compressed image still exceeds size limit. Please choose another photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
