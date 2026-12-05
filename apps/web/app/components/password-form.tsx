'use client';

import { AppButton } from './app-button';
import { useState, type FormEvent } from 'react';
import { ArrowLeftOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { Input } from 'antd';
import { requestAuth, useAuthFormReady } from '../../lib/client-api';
import { AuthPanel } from './auth-panel';
import { UiAlert } from './ui-feedback';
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
    footer={!(success && reset) && <AppButton size="large" fullWidth href={signIn} icon={<ArrowLeftOutlined aria-hidden="true" />}>
      {t('Back to sign in')}
    </AppButton>}
  >
    {recoveryRequired ? <>
      <UiAlert type="error" title={t('This reset link is invalid or expired. Request a new one to continue.')} />
      <AppButton appearance="primary" size="large" fullWidth href={forgot} icon={<ArrowRightOutlined aria-hidden="true" />} iconPlacement="end">{t('Request a new reset link')}</AppButton>
    </> : success ? <>
      <UiAlert type="success"
        title={t(reset ? 'Password updated. You can sign in with your new password.' : 'If this address can receive a reset link, check your email.')}
        description={reset ? undefined : t('Open the reset link in this browser. If the email doesn’t arrive, check spam or try again in a minute.')} />
      {reset ? <AppButton appearance="primary" size="large" fullWidth href={signIn} icon={<ArrowRightOutlined aria-hidden="true" />} iconPlacement="end">{t('Sign In')}</AppButton>
        : <AppButton appearance="text" onClick={() => setSuccess(false)}>{t('Request another link')}</AppButton>}
    </> : <form className={styles.form} onSubmit={submit} method="post">
      {showExpired && <UiAlert type="error" title={t('This reset link is invalid or expired. Request a new one to continue.')} />}
      {reset ? <>
        <div className={styles.field}>
          <label htmlFor="password">{t('New password')}</label>
          <Input size="large" id="password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required aria-describedby="reset-password-hint" onChange={() => setMismatch(false)} />
          <p className={styles.hint} id="reset-password-hint">{t('Use at least 12 characters.')}</p>
        </div>
        <div className={styles.field}>
          <label htmlFor="confirmation">{t('Confirm new password')}</label>
          <Input size="large" id="confirmation" name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required status={mismatch ? 'error' : ''}
            aria-invalid={mismatch || undefined} aria-describedby={mismatch ? 'password-mismatch' : undefined} onChange={() => setMismatch(false)} />
          {mismatch && <UiAlert id="password-mismatch" type="error" title={t('The passwords don’t match.')} />}
        </div>
      </> : <div className={styles.field}>
        <label htmlFor="email">{t('Email')}</label>
        <Input size="large" id="email" name="email" type="email" autoComplete="email" maxLength={320} required value={email} onChange={event => setEmail(event.target.value)} />
      </div>}
      {error && <UiAlert type="error" title={t(error)} />}
      <AppButton htmlType="submit" appearance="primary" size="large" fullWidth loading={busy} disabled={!ready || busy}
        icon={<ArrowRightOutlined aria-hidden="true" />} iconPlacement="end">
        <span role={busy ? 'status' : undefined}>{t(busy ? reset ? 'Updating password…' : 'Requesting reset email…' : reset ? 'Update password' : 'Send reset link')}</span>
      </AppButton>
    </form>}
  </AuthPanel>;
}
