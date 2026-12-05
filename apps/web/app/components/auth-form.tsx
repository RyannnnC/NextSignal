'use client';

import { AppButton } from './app-button';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { z } from 'zod';
import { ArrowRightOutlined } from '@ant-design/icons';
import { Input } from 'antd';
import { requestAuth, useAuthFormReady } from '../../lib/client-api';
import { useLanguage } from './site-shell';
import { AuthPanel } from './auth-panel';
import { UiAlert } from './ui-feedback';
import styles from './auth-panel.module.css';

/** 通过服务端认证入口提交注册或登录，浏览器不保存访问令牌。 */
export function AuthForm({ signup = false, sent = false, returnTo = '/account', verificationError = false,
  showGoogle = false, googleEnabled = false, googleCallbackError = false }: {
  signup?: boolean; sent?: boolean; returnTo?: string; verificationError?: boolean;
  showGoogle?: boolean; googleEnabled?: boolean; googleCallbackError?: boolean;
}) {
  const { t } = useLanguage();
  const ready = useAuthFormReady();
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState(googleCallbackError ? 'Google sign-in didn’t finish. Try again or use your email.' : '');
  const [error, setError] = useState(verificationError ? 'The verification link is invalid or expired. Sign in or register to try again.' : '');
  const next = `?next=${encodeURIComponent(returnTo)}`;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || googleBusy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true); setError('');
    try {
      const response = await requestAuth({
        action: signup ? 'sign-up' : 'sign-in', email: data.get('email'), password: data.get('password'), next: returnTo,
      });
      if (!response.ok) setError('Check your details and email verification, then try again.');
      else {
        window.location.replace(signup ? `/auth/sign-up${next}&sent=1` : returnTo);
        return;
      }
    } catch { setError('Unable to connect. Please try again.'); }
    setBusy(false);
  }

  async function signInWithGoogle() {
    if (busy || googleBusy) return;
    setGoogleBusy(true);
    setGoogleError('');
    try {
      const response = await requestAuth({ action: 'sign-in-google', next: returnTo });
      if (response.ok) {
        const { url } = z.object({ url: z.url({ protocol: /^https$/ }) }).parse(await response.json());
        window.location.assign(url);
        return;
      }
    } catch { /* Offer email sign-in if the Google request fails. */ }
    setGoogleError('Google sign-in is unavailable right now. Try again or use your email.');
    setGoogleBusy(false);
  }

  return <AuthPanel
    title={t(sent ? 'Check your email' : signup ? 'Create your account' : 'Sign In')}
    description={sent ? undefined : t('Use your email to access your private projects and reports.')}
    footer={<AppButton size="large" fullWidth href={`/auth/${signup ? 'sign-in' : 'sign-up'}${next}`}>
      {t(signup ? 'Already have an account? Sign in' : 'Create an account')}
    </AppButton>}
  >
    {showGoogle && <div className={styles.social}>
      <AppButton size="large" fullWidth className={styles.googleButton} loading={googleBusy} disabled={!googleEnabled || !ready || busy || googleBusy}
        aria-describedby={googleEnabled ? undefined : 'google-availability'} onClick={signInWithGoogle}>
        <Image src="/google-sign-in.png" width={18} height={18} alt="" unoptimized />
        {t('Continue with Google')}
      </AppButton>
      {!googleEnabled && <p className={styles.socialStatus} id="google-availability">{t('Google sign-in is not enabled in this preview yet.')}</p>}
      {googleBusy && <p className={styles.socialStatus} role="status">{t('Opening Google…')}</p>}
      {googleError && <UiAlert type="error" title={t(googleError)} />}
      <div className={styles.separator} aria-hidden="true">{t('or')}</div>
    </div>}
    {sent ? <>
      <UiAlert type="success" title={t('Check your email for a verification link. If this address can register, a message will arrive.')} description={<div className={styles.notice}>
        <p>{t('Open the verification link in the same browser.')}</p>
        {returnTo === '/validate' && <p>{t('If you verify in another tab, come back here and continue in this tab to reopen your saved draft.')} <Link href={returnTo}>{t('Continue to your idea')}</Link></p>}
      </div>} />
      <AppButton appearance="text" href={`/auth/sign-up${next}`}>{t('Use a different email')}</AppButton>
    </> : <form className={styles.form} method="post" onSubmit={submit}>
      <div className={styles.field}>
        <label htmlFor="email">{t('Email')}</label>
        <Input size="large" id="email" name="email" type="email" autoComplete="username" required maxLength={320} />
      </div>
      <div className={styles.field}>
        <label htmlFor="password">{t('Password')}</label>
        <Input size="large" id="password" name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'}
          minLength={signup ? 12 : 1} maxLength={128} required aria-describedby={signup ? 'password-hint' : undefined} />
        {signup ? <p id="password-hint" className={styles.hint}>{t('Use at least 12 characters.')}</p>
          : <AppButton appearance="text" href={`/auth/forgot-password${next}`}>{t('Forgot password?')}</AppButton>}
      </div>
      {error && <UiAlert type="error" title={t(error)} />}
      {!showGoogle && googleError && <UiAlert type="error" title={t(googleError)} />}
      <AppButton htmlType="submit" appearance="primary" size="large" fullWidth loading={busy} disabled={!ready || busy || googleBusy}
        icon={<ArrowRightOutlined aria-hidden="true" />} iconPlacement="end">
        <span role={busy ? 'status' : undefined}>{t(busy ? signup ? 'Sending verification email…' : 'Signing in…' : signup ? 'Create account' : 'Sign In')}</span>
      </AppButton>
    </form>}
  </AuthPanel>;
}
