'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRightOutlined } from '@ant-design/icons';
import { requestAuth, useAuthFormReady } from '../../lib/client-api';
import { useLanguage } from './site-shell';
import { AuthPanel } from './auth-panel';
import styles from './auth-panel.module.css';

/** 通过服务端认证入口提交注册或登录，浏览器不保存访问令牌。 */
export function AuthForm({ signup = false, sent = false, returnTo = '/account', verificationError = false }: {
  signup?: boolean; sent?: boolean; returnTo?: string; verificationError?: boolean;
}) {
  const { t } = useLanguage();
  const ready = useAuthFormReady();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(verificationError ? 'The verification link is invalid or expired. Sign in or register to try again.' : '');
  const next = `?next=${encodeURIComponent(returnTo)}`;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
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
  return <AuthPanel
    title={t(sent ? 'Check your email' : signup ? 'Create your account' : 'Sign In')}
    description={sent ? undefined : t('Use your email to access your private projects and reports.')}
    footer={<Link className={`button secondary ${styles.action}`} href={`/auth/${signup ? 'sign-in' : 'sign-up'}${next}`}>
      {t(signup ? 'Already have an account? Sign in' : 'Create an account')}
    </Link>}
  >
    {sent ? <>
      <div className={`status-banner ${styles.notice}`} role="status">
        <p>{t('Check your email for a verification link. If this address can register, a message will arrive.')}</p>
        <p>{t('Open the verification link in the same browser.')}</p>
        {returnTo === '/validate' && <p>{t('If you verify in another tab, come back here and continue in this tab to reopen your saved draft.')} <Link href={returnTo}>{t('Continue to your idea')}</Link></p>}
      </div>
      <Link className={`text-action ${styles.textButton}`} href={`/auth/sign-up${next}`}>{t('Use a different email')}</Link>
    </> : <form className={styles.form} method="post" onSubmit={submit}>
      <div className={styles.field}>
        <label htmlFor="email">{t('Email')}</label>
        <input id="email" name="email" type="email" autoComplete="username" required maxLength={320} />
      </div>
      <div className={styles.field}>
        <label htmlFor="password">{t('Password')}</label>
        <input id="password" name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'}
          minLength={signup ? 12 : 1} maxLength={128} required aria-describedby={signup ? 'password-hint' : undefined} />
        {signup ? <p id="password-hint" className={styles.hint}>{t('Use at least 12 characters.')}</p>
          : <Link className="text-action" href={`/auth/forgot-password${next}`}>{t('Forgot password?')}</Link>}
      </div>
      {error && <p className={`error-banner ${styles.notice}`} role="alert">{t(error)}</p>}
      <button className={styles.action} disabled={!ready || busy}>
        <span role={busy ? 'status' : undefined}>{t(busy ? signup ? 'Sending verification email…' : 'Signing in…' : signup ? 'Create account' : 'Sign In')}</span>
        <ArrowRightOutlined aria-hidden="true" />
      </button>
    </form>}
  </AuthPanel>;
}
