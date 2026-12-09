import type { AvatarAccent } from '../types/clinical';

export interface AvatarAccentMeta {
  id: AvatarAccent;
  label: string;
  bg: string;
  fg: string;
}

export const AVATAR_ACCENTS: AvatarAccentMeta[] = [
  { id: 'clinical-blue', label: 'Clinical Blue', bg: '#1d4ed8', fg: '#ffffff' },
  { id: 'healthcare-teal', label: 'Healthcare Teal', bg: '#0f766e', fg: '#ffffff' },
  { id: 'modern-indigo', label: 'Modern Indigo', bg: '#4338ca', fg: '#ffffff' },
  { id: 'emerald', label: 'Emerald', bg: '#047857', fg: '#ffffff' },
  { id: 'amber', label: 'Amber', bg: '#b45309', fg: '#ffffff' },
  { id: 'slate', label: 'Slate', bg: '#334155', fg: '#ffffff' },
];

export const ALLOWED_AVATAR_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_AVATAR_FILE_BYTES = 5 * 1024 * 1024; // 5 MB raw upload limit

const STORAGE_PREFIX = 'seevabuddy_profile_v1_';

export interface StoredProfilePrefs {
  displayName?: string;
  photoUrl?: string | null;
  avatarAccent?: AvatarAccent;
}

export function getAvatarAccentMeta(accent?: AvatarAccent): AvatarAccentMeta {
  return AVATAR_ACCENTS.find((a) => a.id === accent) ?? AVATAR_ACCENTS[0];
}

/**
 * Extracts crisp 2-character initials for a healthcare worker name,
 * ignoring clinical titles such as "Dr." or "Nurse".
 */
export function getInitials(displayName: string): string {
  const cleaned = displayName
    .trim()
    .replace(/^(dr\.?|nurse|anm|asha|mr\.?|mrs\.?|ms\.?)\s+/i, '')
    .trim();
  if (!cleaned) return 'SB';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  const first = parts[0].replace(/[^a-zA-Z0-9]/g, '')[0] ?? parts[0][0];
  const last = parts[parts.length - 1].replace(/[^a-zA-Z0-9]/g, '')[0] ?? parts[parts.length - 1][0];
  return `${first}${last}`.toUpperCase();
}

/**
 * Validates that an avatar URL is either a safe HTTPS URL (<= 512 chars)
 * or a safe raster data URL (jpeg, png, webp). Explicitly rejects SVG/script URIs.
 */
export function isSafeAvatarSrc(src: string | null | undefined): src is string {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (/^https:\/\/[^\s]+$/i.test(trimmed) && trimmed.length <= 512) {
    return true;
  }
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= 250_000) {
    return true;
  }
  return false;
}

export function validateAvatarFile(file: {
  type: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  if (!ALLOWED_AVATAR_MIME_TYPES.has(file.type.toLowerCase())) {
    return {
      ok: false,
      error: 'Unsupported file format. Please upload a PNG, JPG, or WebP image.',
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      error: 'The selected image file appears to be empty.',
    };
  }
  if (file.size > MAX_AVATAR_FILE_BYTES) {
    return {
      ok: false,
      error: 'Image is too large. Please choose a photo smaller than 5 MB.',
    };
  }
  return { ok: true };
}

/**
 * Center-crops and compresses an uploaded image file into a crisp square JPEG data URL
 * so profile pictures stay fast, lightweight, and safe for local persistence.
 */
export async function cropAndCompressAvatarFile(file: File, sizePx = 256): Promise<string> {
  const check = validateAvatarFile(file);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unable to decode the selected image file.'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = sizePx;
    canvas.height = sizePx;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas is unavailable for image processing.');
    }

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const cropSize = Math.min(srcW, srcH);
    const offsetX = Math.floor((srcW - cropSize) / 2);
    const offsetY = Math.floor((srcH - cropSize) / 2);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sizePx, sizePx);
    ctx.drawImage(img, offsetX, offsetY, cropSize, cropSize, 0, 0, sizePx, sizePx);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    if (!isSafeAvatarSrc(dataUrl)) {
      throw new Error('Processed avatar exceeded safe size limits.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function loadStoredProfilePrefs(uid: string): StoredProfilePrefs {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredProfilePrefs;
    const safePhoto =
      parsed.photoUrl === null
        ? null
        : isSafeAvatarSrc(parsed.photoUrl)
          ? parsed.photoUrl
          : undefined;
    const validAccent = AVATAR_ACCENTS.some((a) => a.id === parsed.avatarAccent)
      ? parsed.avatarAccent
      : undefined;
    return {
      displayName: typeof parsed.displayName === 'string' && parsed.displayName.trim()
        ? parsed.displayName.trim().slice(0, 120)
        : undefined,
      photoUrl: safePhoto,
      avatarAccent: validAccent,
    };
  } catch {
    return {};
  }
}

export function saveStoredProfilePrefs(uid: string, prefs: StoredProfilePrefs): void {
  try {
    const existing = loadStoredProfilePrefs(uid);
    const merged: StoredProfilePrefs = {
      ...existing,
      ...prefs,
    };
    localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(merged));
  } catch {
    // ignore storage quota failures gracefully
  }
}
