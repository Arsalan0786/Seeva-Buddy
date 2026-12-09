import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  Bell,
  BookOpen,
  Camera,
  CheckCheck,
  Monitor,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { AVATAR_ACCENTS, cropAndCompressAvatarFile } from '../lib/avatar';
import { UserAvatar } from './UserAvatar';
import type {
  AppLanguage,
  AppearanceMode,
  AvatarAccent,
  ColorPalette,
  WorkerRole,
} from '../types/clinical';

export function NotificationsView() {
  const { notifications, markNotificationRead, markAllNotificationsRead, navigate } = useApp();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Emergency escalations, pending human verifications, and hospital referral updates.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <CheckCheck className="w-4 h-4" />
          Mark all read
        </button>
      </div>

      <div
        className="rounded-xl border divide-y"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        {notifications.map((n) => (
          <div key={n.id} className="p-4 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {n.severity === 'emergency' ? (
                <AlertOctagon className="w-4 h-4 mt-1 shrink-0" style={{ color: 'var(--triage-emergency-solid)' }} />
              ) : (
                <Bell className="w-4 h-4 mt-1 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              )}
              <div>
                <p className={`text-sm ${n.read ? 'font-medium' : 'font-bold'}`}>{n.title}</p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {n.message}
                </p>
                <p className="font-mono-tabular text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  {new Date(n.timestamp).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {!n.read && (
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.id)}
                  className="text-xs hover:underline cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Mark read
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  markNotificationRead(n.id);
                  if (n.targetRoute === 'results') {
                    navigate('results', { assessmentId: n.targetId });
                  } else if (n.targetRoute === 'referrals') {
                    navigate('referrals', { referralId: n.targetId });
                  } else {
                    navigate(n.targetRoute);
                  }
                }}
                className="text-xs font-semibold hover:underline cursor-pointer"
                style={{ color: 'var(--accent-primary)' }}
              >
                Open
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsView() {
  const {
    user,
    updateUserProfile,
    pushToast,
    appearance,
    setAppearance,
    palette,
    setPalette,
    language,
    setLanguage,
    geminiServerConfigured,
    useSimulatedMode,
    setUseSimulatedMode,
    materniqEnabled,
    setMaterniqEnabled,
    retentionDays,
    setRetentionDays,
    resetDemoData,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState(user?.displayName ?? '');

  useEffect(() => {
    setNameDraft(user?.displayName ?? '');
  }, [user?.displayName]);

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError(null);
    setUploadingPhoto(true);
    try {
      const dataUrl = await cropAndCompressAvatarFile(file, 256);
      updateUserProfile({ photoUrl: dataUrl });
      pushToast('Profile picture updated', 'success', 'Cropped and saved to your workspace profile.');
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Unable to process the selected photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setAvatarError(null);
    updateUserProfile({ photoUrl: null });
    pushToast('Profile picture removed', 'info', 'Reverted to your initials avatar.');
  };

  const handleUseGooglePhoto = () => {
    if (!user?.googlePhotoUrl) return;
    setAvatarError(null);
    updateUserProfile({ photoUrl: user.googlePhotoUrl });
    pushToast('Restored Google profile photo', 'success');
  };

  const handleAccentSelect = (accent: AvatarAccent) => {
    updateUserProfile({ avatarAccent: accent });
    pushToast('Avatar badge color updated', 'info');
  };

  const handleSaveDisplayName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    updateUserProfile({ displayName: trimmed });
    pushToast('Profile display name updated', 'success');
  };

  const palettes: Array<{ id: ColorPalette; label: string; desc: string; swatch: string }> = [
    {
      id: 'clinical-blue',
      label: t(language, 'paletteBlue'),
      desc: 'Deep medical blue, sky blue, soft off-white, cyan accent.',
      swatch: '#1d4ed8',
    },
    {
      id: 'healthcare-teal',
      label: t(language, 'paletteTeal'),
      desc: 'Deep teal, mint neutral white, emerald accent.',
      swatch: '#0f766e',
    },
    {
      id: 'modern-indigo',
      label: t(language, 'paletteIndigo'),
      desc: 'Indigo, violet, cool gray, soft blue accent.',
      swatch: '#4338ca',
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          {t(language, 'navSettings')}
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Manage your profile picture, appearance, clinical color palette, interface language, AI
          pipeline mode, and data-retention governance.
        </p>
      </div>

      {/* Profile Picture & Account Identity */}
      {user && (
        <section
          id="profile-picture-section"
          aria-labelledby="profile-section-heading"
          className="rounded-xl border p-6 space-y-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 id="profile-section-heading" className="font-display text-base font-semibold">
              Profile &amp; Picture
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Upload a square headshot (JPG, PNG, or WebP up to 5 MB) or personalize your initials
              badge color across the workspace.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative w-20 h-20 shrink-0">
              <UserAvatar
                displayName={user.displayName}
                photoUrl={user.photoUrl}
                avatarAccent={user.avatarAccent}
                size="lg"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                aria-label="Upload new profile picture"
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full border flex items-center justify-center shadow-xs cursor-pointer transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-fg)',
                  borderColor: 'var(--bg-surface)',
                }}
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
              </button>
              <input
                ref={fileInputRef}
                id="profile-photo-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoFileChange}
                className="sr-only"
                aria-label="Choose profile picture file"
              />
            </div>

            <div className="flex-1 min-w-0 space-y-3">
              <div>
                <p className="text-sm font-semibold truncate">{user.displayName}</p>
                <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  {user.role} · {user.facilityName}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-fg)',
                  }}
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  {uploadingPhoto
                    ? 'Processing photo...'
                    : user.photoUrl
                      ? 'Change Photo'
                      : 'Upload Photo'}
                </button>

                {user.googlePhotoUrl && user.photoUrl !== user.googlePhotoUrl && (
                  <button
                    type="button"
                    onClick={handleUseGooglePhoto}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    Use Google Photo
                  </button>
                )}

                {user.photoUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Remove Photo
                  </button>
                )}
              </div>

              {avatarError && (
                <p
                  role="alert"
                  className="text-xs font-medium px-3 py-2 rounded-lg border"
                  style={{
                    backgroundColor: 'var(--triage-emergency-bg)',
                    borderColor: 'var(--triage-emergency-border)',
                    color: 'var(--triage-emergency-fg)',
                  }}
                >
                  {avatarError}
                </p>
              )}
            </div>
          </div>

          <div
            className="pt-4 border-t grid grid-cols-1 md:grid-cols-2 gap-5 items-end"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <form onSubmit={handleSaveDisplayName} className="space-y-1.5">
              <label htmlFor="profile-display-name" className="block text-xs font-semibold">
                Display Name
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="profile-display-name"
                  type="text"
                  maxLength={120}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border text-xs"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-strong)',
                  }}
                />
                <button
                  type="submit"
                  disabled={!nameDraft.trim() || nameDraft.trim() === user.displayName}
                  className="px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  Save Name
                </button>
              </div>
            </form>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold">Initials Avatar Color</p>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Initials avatar badge colors">
                {AVATAR_ACCENTS.map((accent) => {
                  const selected = (user.avatarAccent ?? 'clinical-blue') === accent.id;
                  return (
                    <button
                      key={accent.id}
                      type="button"
                      aria-label={`Set initials avatar color to ${accent.label}`}
                      aria-pressed={selected}
                      onClick={() => handleAccentSelect(accent.id)}
                      className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                      style={{
                        backgroundColor: accent.bg,
                        color: accent.fg,
                        outline: selected ? '2px solid var(--accent-primary)' : 'none',
                        outlineOffset: '2px',
                      }}
                    >
                      {selected && (
                        <span className="w-2 h-2 rounded-full bg-white" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Appearance & Palette Engine */}
      <section
        className="rounded-xl border p-6 space-y-5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h2 className="font-display text-base font-semibold">Appearance Mode</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Persists across sessions and adapts all three clinical palettes cleanly.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { id: 'light' as AppearanceMode, label: t(language, 'appearanceLight'), Icon: Sun },
              { id: 'dark' as AppearanceMode, label: t(language, 'appearanceDark'), Icon: Moon },
              { id: 'system' as AppearanceMode, label: t(language, 'appearanceSystem'), Icon: Monitor },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={appearance === id}
              onClick={() => setAppearance(id)}
              className="rounded-lg border p-3.5 flex items-center justify-center gap-2 text-sm font-medium cursor-pointer"
              style={{
                backgroundColor: appearance === id ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                borderColor: appearance === id ? 'var(--accent-primary)' : 'var(--border-subtle)',
                color: appearance === id ? 'var(--accent-soft-fg)' : 'var(--text-primary)',
              }}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div className="pt-2">
          <h2 className="font-display text-base font-semibold mb-3">Clinical Color Palette</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {palettes.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={palette === p.id}
                onClick={() => setPalette(p.id)}
                className="text-left rounded-lg border p-4 space-y-2 cursor-pointer"
                style={{
                  backgroundColor: palette === p.id ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor: palette === p.id ? 'var(--accent-primary)' : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: p.swatch }} aria-hidden="true" />
                  <span className="text-sm font-semibold">{p.label}</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {p.desc}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Language & AI Engine */}
      <section
        className="rounded-xl border p-6 space-y-5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h2 className="font-display text-base font-semibold mb-2">Interface Language</h2>
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                { id: 'en' as AppLanguage, label: 'English' },
                { id: 'hi' as AppLanguage, label: 'हिन्दी (Hindi)' },
                { id: 'pa' as AppLanguage, label: 'ਪੰਜਾਬੀ (Punjabi)' },
              ] as const
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={language === l.id}
                onClick={() => setLanguage(l.id)}
                className="rounded-lg border py-2.5 px-3 text-sm font-medium cursor-pointer"
                style={{
                  backgroundColor: language === l.id ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor: language === l.id ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: language === l.id ? 'var(--accent-soft-fg)' : 'var(--text-primary)',
                }}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t space-y-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="setting-simulated-mode" className="cursor-pointer">
              <p className="text-sm font-semibold">Simulated AI Demo Fallback Mode</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {geminiServerConfigured
                  ? 'Server Gemini API key detected. Toggle off to run live Gemini multimodal inference, or keep on for deterministic offline demo.'
                  : 'No server Gemini key configured — Simulated Demo Mode is active and clearly labeled in results.'}
              </p>
            </label>
            <input
              id="setting-simulated-mode"
              type="checkbox"
              role="switch"
              aria-checked={useSimulatedMode || !geminiServerConfigured}
              checked={useSimulatedMode || !geminiServerConfigured}
              disabled={!geminiServerConfigured}
              onChange={(e) => setUseSimulatedMode(e.target.checked)}
              className="w-5 h-5 shrink-0 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <label htmlFor="setting-materniq" className="cursor-pointer">
              <p className="text-sm font-semibold">MaterniQ Exploratory Risk Analytics Module</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Optional K-Means antenatal risk cluster card (Tanzania n=8,817 &amp; UCI n=1,014).
                Never overrides emergency danger-sign rules.
              </p>
            </label>
            <input
              id="setting-materniq"
              type="checkbox"
              role="switch"
              aria-checked={materniqEnabled}
              checked={materniqEnabled}
              onChange={(e) => setMaterniqEnabled(e.target.checked)}
              className="w-5 h-5 shrink-0 cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label htmlFor="setting-retention-days">
              <p className="text-sm font-semibold">Data Retention Policy</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Configure retention window for raw voice recordings and ANC card attachments.
              </p>
            </label>
            <select
              id="setting-retention-days"
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border text-xs font-mono-tabular"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
            >
              <option value={30}>30 days (Minimal PII)</option>
              <option value={90}>90 days (Standard)</option>
              <option value={365}>365 days (Full Antenatal Cycle)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Demo Data Reset */}
      <section
        className="rounded-xl border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h2 className="font-display text-base font-semibold">Hackathon Demo Data Reset</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Restore all synthetic demo patients, assessments, and referrals back to clean initial
            scenarios.
          </p>
        </div>
        <button
          type="button"
          onClick={resetDemoData}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <RefreshCw className="w-4 h-4" />
          {t(language, 'resetDemoData')}
        </button>
      </section>
    </div>
  );
}

export function RolesView() {
  const {
    user,
    setActiveRole,
    managedUsers,
    updateManagedUserRole,
    addManagedUser,
    auditLogs,
  } = useApp();

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<WorkerRole>('ASHA Worker');
  const [newFacility, setNewFacility] = useState('PHC Raikot Rural');

  const roles: WorkerRole[] = [
    'ASHA Worker',
    'ANM / Nurse',
    'Medical Officer',
    'Hospital Administrator',
  ];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.includes('@')) return;
    addManagedUser(newName.trim(), newEmail.trim(), newRole, newFacility.trim());
    setNewName('');
    setNewEmail('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            User &amp; Role Management
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Role-based access controls and immutable audit trail across ASHA workers, ANMs,
            Medical Officers, and Hospital Administrators.
          </p>
        </div>
        {user && (
          <div className="flex items-center gap-2">
            <label htmlFor="active-role-demo" className="text-xs font-medium">
              Active Demo Role:
            </label>
            <select
              id="active-role-demo"
              value={user.role}
              onChange={(e) => setActiveRole(e.target.value as WorkerRole)}
              className="h-9 px-3 rounded-lg border text-xs font-semibold"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Add User Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl border p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <label htmlFor="u-name" className="block text-xs font-medium mb-1">
            Name
          </label>
          <input
            id="u-name"
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Worker full name"
            className="w-full px-3 py-2 rounded-lg border text-xs"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
          />
        </div>
        <div>
          <label htmlFor="u-email" className="block text-xs font-medium mb-1">
            Work Email
          </label>
          <input
            id="u-email"
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="name@phc.health.in"
            className="w-full px-3 py-2 rounded-lg border text-xs"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
          />
        </div>
        <div>
          <label htmlFor="u-role" className="block text-xs font-medium mb-1">
            Role
          </label>
          <select
            id="u-role"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as WorkerRole)}
            className="w-full px-3 py-2 rounded-lg border text-xs"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="u-fac" className="block text-xs font-medium mb-1">
            Facility
          </label>
          <input
            id="u-fac"
            type="text"
            value={newFacility}
            onChange={(e) => setNewFacility(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border text-xs"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-strong)' }}
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-primary-fg)' }}
        >
          <UserPlus className="w-3.5 h-3.5" />
          Add Staff
        </button>
      </form>

      {/* Staff Table */}
      <div
        className="rounded-xl border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr
                className="border-b text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <th className="px-5 py-3">Healthcare Worker</th>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3">Assigned Role</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {managedUsers.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        displayName={u.name}
                        photoUrl={
                          user &&
                          (u.email.toLowerCase() === user.email.toLowerCase() ||
                            u.name.toLowerCase() === user.displayName.toLowerCase())
                            ? user.photoUrl
                            : null
                        }
                        avatarAccent={
                          user &&
                          (u.email.toLowerCase() === user.email.toLowerCase() ||
                            u.name.toLowerCase() === user.displayName.toLowerCase())
                            ? user.avatarAccent
                            : 'slate'
                        }
                        size="xs"
                        decorative
                      />
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{u.name}</p>
                        <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                          {u.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">{u.facility}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Change role for ${u.name}`}
                      value={u.role}
                      onChange={(e) => updateManagedUserRole(u.id, e.target.value as WorkerRole)}
                      className="px-2.5 py-1.5 rounded border text-xs"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      {roles.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Immutable Audit Trail */}
      <section
        className="rounded-xl border p-5 space-y-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <h2 className="font-display text-base font-semibold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          Immutable Clinical Decision Audit Log
        </h2>
        <div className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
          {auditLogs.slice(0, 12).map((log) => (
            <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <span className="font-mono-tabular font-semibold" style={{ color: 'var(--accent-primary)' }}>
                  {log.action}
                </span>{' '}
                <span>— {log.summary}</span>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Actor: {log.actorName} ({log.actorRole})
                </p>
              </div>
              <span className="font-mono-tabular text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                {new Date(log.timestamp).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function GuidelinesView() {
  const { rules, toggleClinicalRule } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-tight flex items-center gap-2.5">
          <BookOpen className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
          Versioned Clinical Guideline Configuration
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Deterministic maternal danger-sign rules grounded in WHO IMPAC / ANC Recommendations and
          Indian MoHFW protocols. Evaluated strictly outside Gemini prompts and backed by automated
          unit tests.
        </p>
      </div>

      <div
        className="rounded-xl border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr
                className="border-b font-semibold"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <th className="px-4 py-3">Rule ID</th>
                <th className="px-4 py-3">Clinical Indicator &amp; Threshold</th>
                <th className="px-4 py-3">Source &amp; Version</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3 text-right">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {rules.map((r) => (
                <tr key={r.ruleId}>
                  <td className="px-4 py-3.5 font-mono-tabular font-semibold whitespace-nowrap">
                    {r.ruleId}
                  </td>
                  <td className="px-4 py-3.5 max-w-md">
                    <p className="font-semibold text-sm">{r.clinicalIndicator}</p>
                    <p className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {r.thresholdDescription}
                    </p>
                    <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Context: {r.gestationalContext}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p>{r.sourceGuideline}</p>
                    <p className="font-mono-tabular text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {r.guidelineVersion}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 font-semibold">
                    <span
                      style={{
                        color:
                          r.severity === 'EMERGENCY'
                            ? 'var(--triage-emergency-fg)'
                            : 'var(--triage-urgent-fg)',
                      }}
                    >
                      {r.severity}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <input
                      type="checkbox"
                      aria-label={`Enable rule ${r.ruleId}`}
                      checked={r.enabled}
                      onChange={() => toggleClinicalRule(r.ruleId)}
                      className="w-4 h-4 cursor-pointer"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
