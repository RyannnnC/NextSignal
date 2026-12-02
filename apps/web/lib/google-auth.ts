import { z } from 'zod';

export const googleReturnCookie = 'nextsignal-staging-google-return';
export const googleReturnOptions = { httpOnly: true, sameSite: 'lax', path: '/auth' } as const;

export function googleSignInEnabled() {
  return process.env.NODE_ENV !== 'production'
    && process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-staging'
    && process.env.NEXTSIGNAL_STAGING_GOOGLE_ENABLED === '1';
}

const ProviderSettings = z.object({ external: z.object({ google: z.boolean() }) });

export async function googleProviderReady(authUrl: string, publishableKey: string) {
  try {
    const response = await fetch(`${authUrl}/auth/v1/settings`, {
      headers: { apikey: publishableKey }, cache: 'no-store', signal: AbortSignal.timeout(5000),
    });
    return response.ok && ProviderSettings.safeParse(await response.json()).data?.external.google === true;
  } catch { return false; }
}

export function googleAuthorizationUrl(value: string, authUrl: string, callback: string) {
  const url = URL.parse(value);
  if (url?.origin !== authUrl || url.pathname !== '/auth/v1/authorize' || url.username || url.password
    || url.searchParams.get('provider') !== 'google' || url.searchParams.get('redirect_to') !== callback
    || url.searchParams.get('code_challenge_method') !== 's256' || !url.searchParams.get('code_challenge')) return undefined;
  return url.href;
}
