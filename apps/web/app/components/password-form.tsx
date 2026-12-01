'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeftOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { requestAuth, useAuthFormReady } from '../../lib/client-api';
import { AuthPanel } from './auth-panel';
import { useLanguage } from './site-shell';
import styles from './auth-panel.module.css';

export function PasswordForm({ reset = false, invalid = false, expired = false, returnTo }: {
  reset?: boolean;
  invalid?: boolean;
  expired?: boolean;
  returnTo: string;
}) {
  const { t } = useLanguage();
  const ready = useAuthFormReady();
  const [error, setError] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const [recoveryRequired, setRecoveryRequired] = useState(invalid);
  const [showExpired, setShowExpired] = useState(expired);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const next = returnTo === '/account' ? '' : `?next=${encodeURIComponent(returnTo)}`;
  const signIn = `/auth/sign-in${next}`;
  const forgot = `/auth/forgot-password${next}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = data.get('password');
    const confirmation = data.get('confirmation');
    setShowExpired(false);
    setError('');
    setMismatch(false);
    if (reset && password !== confirmation) {
      setMismatch(true);
      form.querySelector<HTMLInputElement>('[name="confirmation"]')?.focus();
      return;
    }
    setBusy(true);
    try {
      const response = await requestAuth(reset
        ? { action: 'reset-password', password, confirmation }
        : { action: 'forgot-password', email: email.trim(), next: returnTo });
      if (response.ok) setSuccess(true);
      else if (reset && response.status === 401) setRecoveryRequired(true);
      else if (reset && response.status === 422) setError('Choose a different password and try again.');
      else setError(reset ? 'Could not update your password. Try again.' : 'Could not request a reset link. Try again.');
    } catch { setError('Unable to connect. Please try again.'); }
    finally { setBusy(false); }
  }

  return <AuthPanel
    title={t(success ? reset ? 'Password updated' : 'Check your email' : reset ? 'Set a new password' : 'Reset password')}
    description={success || recoveryRequired ? undefined : t(reset
      ? 'Choose a new password for your NextSignal account.'
      : 'Enter your account email and we’ll send you a password reset link.')}
    footer={!(success && reset) && <Link className={`button secondary ${styles.action}`} href={signIn}>
      <ArrowLeftOutlined aria-hidden="true" />{t('Back to sign in')}
    </Link>}
  >
    {recoveryRequired ? <>
      <p className={`error-banner ${styles.notice}`} role="alert">{t('This reset link is invalid or expired. Request a new one to continue.')}</p>
      <Link className={`button ${styles.action}`} href={forgot}>{t('Request a new reset link')}<ArrowRightOutlined aria-hidden="true" /></Link>
    </> : success ? <>
      <div className={`status-banner ${styles.notice}`} role="status">
        <p>{t(reset ? 'Password updated. You can sign in with your new password.' : 'If this address can receive a reset link, check your email.')}</p>
        {!reset && <p>{t('Open the reset link in this browser. If the email doesn’t arrive, check spam or try again in a minute.')}</p>}
      </div>
      {reset ? <Link className={`button ${styles.action}`} href={signIn}>{t('Sign In')}<ArrowRightOutlined aria-hidden="true" /></Link>
        : <button className={styles.textButton} onClick={() => setSuccess(false)}>{t('Request another link')}</button>}
    </> : <form className={styles.form} onSubmit={submit} method="post">
      {showExpired && <p className={`error-banner ${styles.notice}`} role="alert">{t('This reset link is invalid or expired. Request a new one to continue.')}</p>}
      {reset ? <>
        <div className={styles.field}>
          <label htmlFor="password">{t('New password')}</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required aria-describedby="reset-password-hint" onChange={() => setMismatch(false)} />
          <p className={styles.hint} id="reset-password-hint">{t('Use at least 12 characters.')}</p>
        </div>
        <div className={styles.field}>
          <label htmlFor="confirmation">{t('Confirm new password')}</label>
          <input id="confirmation" name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required
            aria-invalid={mismatch || undefined} aria-describedby={mismatch ? 'password-mismatch' : undefined} onChange={() => setMismatch(false)} />
          {mismatch && <p className={`error-banner ${styles.notice}`} id="password-mismatch" role="alert">{t('The passwords don’t match.')}</p>}
        </div>
      </> : <div className={styles.field}>
        <label htmlFor="email">{t('Email')}</label>
        <input id="email" name="email" type="email" autoComplete="email" maxLength={320} required value={email} onChange={event => setEmail(event.target.value)} />
      </div>}
      {error && <p className={`error-banner ${styles.notice}`} role="alert">{t(error)}</p>}
      <button className={styles.action} disabled={!ready || busy}>
        <span role={busy ? 'status' : undefined}>{t(busy ? reset ? 'Updating password…' : 'Requesting reset email…' : reset ? 'Update password' : 'Send reset link')}</span>
        <ArrowRightOutlined aria-hidden="true" />
      </button>
    </form>}
  </AuthPanel>;
}
