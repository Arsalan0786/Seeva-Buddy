import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardPlus,
  FileCheck2,
  Hospital,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  Monitor,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { t } from '../i18n/translations';
import { UserAvatar } from './UserAvatar';
import type { AppLanguage, AppRoute, AppearanceMode } from '../types/clinical';

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    navigate,
    user,
    signOutUser,
    language,
    setLanguage,
    appearance,
    setAppearance,
    notifications,
    assessments,
    referrals,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeDrawerBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    closeDrawerBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        mobileMenuBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: Array<{
    id: AppRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: t(language, 'navDashboard'), icon: LayoutDashboard },
    { id: 'new-assessment', label: t(language, 'navNewAssessment'), icon: ClipboardPlus },
    { id: 'patients', label: t(language, 'navPatients'), icon: Users },
    { id: 'results', label: 'Clinical Results', icon: FileCheck2 },
    {
      id: 'referrals',
      label: t(language, 'navReferrals'),
      icon: Hospital,
      badge: referrals.filter((r) => r.status !== 'Assessment completed').length,
    },
    { id: 'analytics', label: t(language, 'navAnalytics'), icon: BarChart3 },
    { id: 'guidelines', label: t(language, 'navGuidelines'), icon: BookOpen },
    { id: 'notifications', label: t(language, 'navNotifications'), icon: Bell, badge: unreadCount },
    { id: 'roles', label: t(language, 'navRoles'), icon: UserCog },
    { id: 'settings', label: t(language, 'navSettings'), icon: Settings },
  ];

  const cycleAppearance = () => {
    const order: AppearanceMode[] = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(appearance) + 1) % order.length];
    setAppearance(next);
  };

  const AppearanceIcon = appearance === 'dark' ? Moon : appearance === 'light' ? Sun : Monitor;

  const handleNavClick = (id: AppRoute) => {
    if (id === 'results' && assessments[0]) {
      navigate('results', { assessmentId: assessments[0].id });
    } else {
      navigate(id);
    }
    setMobileMenuOpen(false);
  };

  const activeNavLabel =
    navItems.find((item) => item.id === route)?.label ?? route.replace(/-/g, ' ');

  return (
    <div
      className="min-h-screen flex"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {activeNavLabel} view active
      </div>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r shrink-0 h-screen sticky top-0 transition-all duration-200 no-print ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="h-16 px-4 flex items-center justify-between border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {!collapsed && (
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
            >
              <Activity className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              <span className="font-display font-bold text-sm truncate">
                {t(language, 'brandName')}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className="p-2 rounded-lg hover:opacity-80 cursor-pointer shrink-0"
            style={{ color: 'var(--text-muted)' }}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              route === item.id ||
              (item.id === 'patients' && route === 'patient-profile') ||
              (item.id === 'results' && (route === 'evidence' || route === 'referral-note' || route === 'audio-review' || route === 'anc-review'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent-soft-fg)' : 'var(--text-secondary)',
                }}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && item.badge && item.badge > 0 ? (
                  <span
                    aria-label={`${item.badge} pending`}
                    className="font-mono-tabular text-xs font-semibold shrink-0"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          {user && (
            <button
              type="button"
              onClick={() => navigate('settings')}
              title={collapsed ? `${user.displayName} — Profile & Settings` : 'Manage profile picture & settings'}
              aria-label="Open profile picture and account settings"
              className={`w-full flex items-center ${
                collapsed ? 'justify-center px-1' : 'gap-2.5 px-2'
              } py-2 mb-1 rounded-lg text-left transition-colors hover:opacity-90 cursor-pointer`}
              style={{ backgroundColor: route === 'settings' ? 'var(--accent-soft)' : 'transparent' }}
            >
              <UserAvatar
                displayName={user.displayName}
                photoUrl={user.photoUrl}
                avatarAccent={user.avatarAccent}
                size="sm"
                decorative
              />
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{user.displayName}</p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                    {user.role} · {user.facilityName}
                  </p>
                </div>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={signOutUser}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{t(language, 'signOut')}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
          className="fixed inset-0 z-50 lg:hidden flex no-print"
        >
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => {
              setMobileMenuOpen(false);
              mobileMenuBtnRef.current?.focus();
            }}
          />
          <aside
            className="relative w-72 max-w-[85vw] h-full flex flex-col border-r z-10"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div
              className="h-14 px-4 flex items-center justify-between border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span className="font-display font-bold text-sm">{t(language, 'brandName')}</span>
              <button
                ref={closeDrawerBtnRef}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  mobileMenuBtnRef.current?.focus();
                }}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => handleNavClick(item.id)}
                    className="w-full flex items-center justify-between px-3 py-3 rounded-lg text-sm font-medium cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      color: active ? 'var(--accent-soft-fg)' : 'var(--text-secondary)',
                    }}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      {item.label}
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span className="font-mono-tabular text-xs font-semibold">{item.badge}</span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
              {user && (
                <button
                  type="button"
                  onClick={() => handleNavClick('settings')}
                  aria-label="Open profile picture and account settings"
                  className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left cursor-pointer"
                >
                  <UserAvatar
                    displayName={user.displayName}
                    photoUrl={user.photoUrl}
                    avatarAccent={user.avatarAccent}
                    size="sm"
                    decorative
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{user.displayName}</p>
                    <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {user.role}
                    </p>
                  </div>
                </button>
              )}
              <button
                type="button"
                onClick={signOutUser}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                {t(language, 'signOut')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Workspace Bar (compact <= 64px on mobile for <15% sticky cap) */}
        <header
          className="sticky top-0 z-20 h-14 lg:h-16 px-4 lg:px-6 border-b flex items-center justify-between gap-4 no-print"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              ref={mobileMenuBtnRef}
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden p-2 rounded-lg cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            {user && (
              <button
                type="button"
                onClick={() => navigate('settings')}
                aria-label="Edit profile picture and account settings"
                title="Profile picture & account settings"
                className="rounded-full shrink-0 cursor-pointer transition-opacity hover:opacity-85"
              >
                <UserAvatar
                  displayName={user.displayName}
                  photoUrl={user.photoUrl}
                  avatarAccent={user.avatarAccent}
                  size="sm"
                  decorative
                />
              </button>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">
                {user ? `${user.displayName} · ${user.role}` : 'Maternal Triage Workspace'}
              </p>
              <p className="text-xs truncate hidden sm:block" style={{ color: 'var(--text-muted)' }}>
                {user?.facilityName || 'PHC Raikot Rural'} · {user?.district || 'Ludhiana, Punjab'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <label htmlFor="header-lang-select" className="sr-only">
              Interface Language
            </label>
            <select
              id="header-lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="h-9 px-2.5 rounded-lg border text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="pa">ਪੰਜਾਬੀ</option>
            </select>

            <button
              type="button"
              onClick={cycleAppearance}
              aria-label={`Switch theme appearance (currently ${appearance})`}
              title={`Theme: ${appearance}`}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <AppearanceIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate('notifications')}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg border cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono-tabular font-bold flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--triage-emergency-solid)',
                    color: '#ffffff',
                  }}
                >
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('new-assessment')}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-primary-fg)',
              }}
            >
              <ClipboardPlus className="w-4 h-4" />
              {t(language, 'navNewAssessment')}
            </button>
          </div>
        </header>

        {/* Quiet Demo Environment Notice (non-sticky so mobile sticky cap stays tiny) */}
        <div
          className="px-4 lg:px-6 py-2 border-b text-xs flex flex-wrap items-center justify-between gap-2 no-print"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <span>{t(language, 'demoBanner')}</span>
          <button
            type="button"
            onClick={() => navigate('settings')}
            className="font-medium hover:underline whitespace-nowrap cursor-pointer"
            style={{ color: 'var(--accent-primary)' }}
          >
            Theme &amp; Demo Controls →
          </button>
        </div>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 lg:p-8 max-w-[1320px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
