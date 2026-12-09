import { useEffect, useState } from 'react';
import { getAvatarAccentMeta, getInitials, isSafeAvatarSrc } from '../lib/avatar';
import type { AvatarAccent } from '../types/clinical';

interface UserAvatarProps {
  displayName: string;
  photoUrl?: string | null;
  avatarAccent?: AvatarAccent;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  decorative?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-20 h-20 text-xl',
};

export function UserAvatar({
  displayName,
  photoUrl,
  avatarAccent,
  size = 'sm',
  decorative = false,
  className = '',
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const safeSrc = !imgFailed && isSafeAvatarSrc(photoUrl) ? photoUrl : null;
  const accent = getAvatarAccentMeta(avatarAccent);
  const initials = getInitials(displayName);
  const sizeClass = SIZE_CLASSES[size];

  if (safeSrc) {
    return (
      <img
        src={safeSrc}
        alt={decorative ? '' : `${displayName} profile picture`}
        aria-hidden={decorative ? true : undefined}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 border select-none ${className}`}
        style={{ borderColor: 'var(--border-strong)' }}
      />
    );
  }

  return (
    <span
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : `${displayName} initials avatar`}
      aria-hidden={decorative ? true : undefined}
      className={`${sizeClass} rounded-full shrink-0 inline-flex items-center justify-center font-display font-semibold tracking-tight select-none border ${className}`}
      style={{
        backgroundColor: accent.bg,
        color: accent.fg,
        borderColor: 'var(--border-subtle)',
      }}
    >
      {initials}
    </span>
  );
}
