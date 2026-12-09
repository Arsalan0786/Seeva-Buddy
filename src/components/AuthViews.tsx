import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { WorkerRole } from '../types/clinical';

const ROLES: WorkerRole[] = [
  'ASHA Worker',
  'ANM / Nurse',
  'Medical Officer',
  'Hospital Administrator',
];

export function AuthViews() {
  const { route, navigate, enterDemoMode, signInGoogleAccount, pushToast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [facility, setFacility] = useState('PHC Raikot Rural');
  const [role, setRole] = useState<WorkerRole>('ANM / Nurse');
  const [resetSent, setResetSent] = useState(false);
  const [error, setError] = useState('');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (route === 'forgot-password') {
      if (!email.includes('@')) {
        setError('Please enter a valid work email address.');
        return;
      }
      setResetSent(true);
      pushToast('Password recovery instructions prepared', 'info', 'In Demo Mode, use Google Sign-In or role entry.');
      return;
    }
    if (route === 'register' && name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid work email address.');
      return;
    }
    enterDemoMode(role, name || email.split('@')[0], facility);
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-center items-center px-6 py-12"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="inline-flex items-center gap-2 text-sm mb-6 hover:underline cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          Back to overview
        </button>

        <div
          className="rounded-2xl border p-7"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5 mb-4">
            <Shield className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
            <span className="font-display font-bold text-base">Seeva Buddy</span>
          </div>

          <h1 className="font-display text-2xl font-bold mb-1">
            {route === 'login' && 'Sign in to workspace'}
            {route === 'register' && 'Register healthcare worker'}
            {route === 'forgot-password' && 'Reset account access'}
          </h1>
          <p className="text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
            {route === 'login' &&
              'Authenticate with Google for Firestore cloud persistence, or launch a role-scoped demo session.'}
            {route === 'register' &&
              'Configure your frontline role and health facility assignment.'}
            {route === 'forgot-password' &&
              'Enter your registered facility email to request access recovery.'}
          </p>

          {route !== 'forgot-password' && (
            <div className="space-y-2.5 mb-6">
              <button
                type="button"
                onClick={signInGoogleAccount}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-fg)',
                }}
              >
                Continue with Google (Firebase Auth)
              </button>
              <button
                type="button"
                onClick={() => enterDemoMode(role, name || undefined, facility)}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-medium border transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                Instant Demo Workspace ({role})
              </button>
            </div>
          )}

          <div className="relative my-5">
            <div className="border-t" style={{ borderColor: 'var(--border-subtle)' }} />
            <span
              className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-muted)' }}
            >
              {route === 'forgot-password' ? 'Recovery form' : 'Or enter role details'}
            </span>
          </div>

          {resetSent ? (
            <div
              className="rounded-xl border p-4 flex items-start gap-3"
              style={{
                backgroundColor: 'var(--status-verified-bg)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--status-verified-fg)' }} />
              <div>
                <p className="text-sm font-medium">Recovery request logged</p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  Facility administrators handle password resets for Google Workspace accounts. You
                  can return to Sign In or open Demo Mode immediately.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleFormSubmit} className="space-y-4">
              {route === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Sunita Kaur"
                    className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium mb-1.5">
                  Facility Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="worker@phc.health.in"
                  className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              {route !== 'forgot-password' && (
                <>
                  <div>
                    <label htmlFor="auth-role" className="block text-xs font-medium mb-1.5">
                      Healthcare Role
                    </label>
                    <select
                      id="auth-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as WorkerRole)}
                      className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="auth-facility" className="block text-xs font-medium mb-1.5">
                      Primary Health Facility
                    </label>
                    <input
                      id="auth-facility"
                      type="text"
                      value={facility}
                      onChange={(e) => setFacility(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </>
              )}

              {error && (
                <p className="text-xs font-medium" style={{ color: 'var(--triage-emergency-fg)' }}>
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-lg text-sm font-medium border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                {route === 'login' && 'Sign In to Demo Session'}
                {route === 'register' && 'Create Role Session'}
                {route === 'forgot-password' && 'Send Recovery Instructions'}
              </button>
            </form>
          )}

          <div
            className="mt-6 pt-4 border-t flex items-center justify-between text-xs"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            {route === 'login' ? (
              <>
                <button type="button" onClick={() => navigate('forgot-password')} className="hover:underline cursor-pointer">
                  Forgot password?
                </button>
                <button type="button" onClick={() => navigate('register')} className="hover:underline cursor-pointer">
                  Register worker
                </button>
              </>
            ) : (
              <button type="button" onClick={() => navigate('login')} className="hover:underline cursor-pointer">
                Return to Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
