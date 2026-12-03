/**
 * @file StorageUploadService.ts
 * @description Real Firebase Storage upload & cleanup service for WorkLink mandatory
 * proof-of-work review images. Enforces MIME type, size (<= 5 MB), and Storage path rules.
 */

import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import { storage } from '../lib/firebase';
import type { ProofImageMeta } from '../types';

export const ALLOWED_PROOF_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const MAX_PROOF_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PROOF_IMAGES_PER_REVIEW = 5;

export interface UploadProgressItem {
  fileIndex: number;
  fileName: string;
  progress: number; // 0..100
  status: 'uploading' | 'completed' | 'error';
  error?: string;
}

export function sanitizeStorageFileName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
  return cleaned || 'proof.jpg';
}

export function validateProofImageFile(file: File): string | null {
  const normalizedType = (file.type || '').toLowerCase();
  if (/\.svg$/i.test(file.name) || normalizedType === 'image/svg+xml') {
    return `"${file.name}" is an SVG vector file. Please upload a real JPG, PNG, or WEBP photograph.`;
  }
  if (!ALLOWED_PROOF_MIME_TYPES.has(normalizedType)) {
    return `"${file.name}" has unsupported format (${file.type || 'unknown'}). Allowed: JPG, JPEG, PNG, WEBP.`;
  }
  if (file.size <= 0) {
    return `"${file.name}" is empty (0 bytes).`;
  }
  if (file.size > MAX_PROOF_IMAGE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `"${file.name}" is ${mb} MB. Maximum allowed size per proof photo is 5 MB.`;
  }
  return null;
}

export function detectMagicImageType(
  bytes: Uint8Array
): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

async function readFileHeaderBytes(file: File, maxBytes = 16): Promise<Uint8Array> {
  const slice = file.slice(0, maxBytes);
  if (typeof slice.arrayBuffer === 'function') {
    return new Uint8Array(await slice.arrayBuffer());
  }
  return new Uint8Array(await new Response(slice).arrayBuffer());
}

async function verifyBrowserImageDecode(file: File): Promise<boolean> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      const valid = bitmap.width > 0 && bitmap.height > 0;
      bitmap.close?.();
      return valid;
    } catch {
      return false;
    }
  }

  const isJsdom =
    typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  if (isJsdom || typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return true;
  }

  return new Promise<boolean>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const valid = img.naturalWidth > 0 && img.naturalHeight > 0;
      URL.revokeObjectURL(objectUrl);
      resolve(valid);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(false);
    };
    img.src = objectUrl;
  });
}

export async function verifyRealProofImageFile(
  file: File
): Promise<{ error: string | null; detectedContentType?: 'image/jpeg' | 'image/png' | 'image/webp' }> {
  const syncError = validateProofImageFile(file);
  if (syncError) {
    return { error: syncError };
  }

  const headerBytes = await readFileHeaderBytes(file, 16);
  const detectedContentType = detectMagicImageType(headerBytes);
  if (!detectedContentType) {
    return {
      error: `"${file.name}" is not a genuine JPG, PNG, or WEBP image file (invalid image signature).`,
    };
  }

  const decodable = await verifyBrowserImageDecode(file);
  if (!decodable) {
    return {
      error: `"${file.name}" could not be decoded as a real photograph. Please choose another image.`,
    };
  }

  return { error: null, detectedContentType };
}

export async function uploadSingleProofImage(
  file: File,
  reviewerUid: string,
  applicationId: string,
  onProgress?: (pct: number) => void
): Promise<ProofImageMeta> {
  const { error: validationError, detectedContentType } = await verifyRealProofImageFile(file);
  if (validationError || !detectedContentType) {
    throw new Error(validationError || `"${file.name}" is not a valid image.`);
  }
  if (!reviewerUid || !applicationId) {
    throw new Error('Authenticated user and shift ID are required before uploading proof.');
  }

  const safeName = sanitizeStorageFileName(file.name);
  const uniqueName = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${safeName}`;
  const storagePath = `reviews/${reviewerUid}/${applicationId}/${uniqueName}`;
  const storageRef = ref(storage, storagePath);
  const contentType = detectedContentType;

  const uploadTask = uploadBytesResumable(storageRef, file, { contentType });

  await new Promise<void>((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && onProgress) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress(pct);
        }
      },
      (error) => {
        const code = (error as { code?: string })?.code || '';
        if (code === 'storage/unauthorized') {
          reject(
            new Error(
              'Firebase Storage upload permission denied. Ensure storage.rules allow authenticated review proof uploads.'
            )
          );
        } else if (code === 'storage/canceled') {
          reject(new Error('Image upload was cancelled.'));
        } else {
          reject(new Error(error.message || 'Failed to upload proof image to Firebase Storage.'));
        }
      },
      () => {
        onProgress?.(100);
        resolve();
      }
    );
  });

  const url = await getDownloadURL(uploadTask.snapshot.ref);
  return {
    url,
    storagePath,
    fileName: safeName,
    contentType,
    sizeBytes: file.size,
  };
}

export async function deleteProofImageFromStorage(storagePath: string): Promise<void> {
  if (!storagePath || !storagePath.startsWith('reviews/')) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch (err) {
    console.warn('Proof image cleanup notice:', err);
  }
}

export async function cleanupProofImages(images: ProofImageMeta[]): Promise<void> {
  await Promise.all(images.map((img) => deleteProofImageFromStorage(img.storagePath)));
}
