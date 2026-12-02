import { authOrigin } from '../../../lib/auth-mode';
import { cookies } from 'next/headers';
import { supabaseServer } from '../../../lib/supabase-server';
import { authReturn } from '../../../lib/auth-return';
import { grantRecovery, pendingRecovery } from '../../../lib/auth-recovery';
import { googleReturnCookie, googleReturnOptions } from '../../../lib/google-auth';

/** 用 PKCE 验证码交换会话，失败时返回通用错误，不回显验证码。 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = authOrigin();
  if (!origin || process.env.NODE_ENV === 'production' || request.headers.get('host') !== new URL(origin).host) return new Response(null, { status: 404 });
  const pending = await pendingRecovery();
  const jar = await cookies();
  const google = process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-staging' ? jar.get(googleReturnCookie)?.value : undefined;
  if (google) jar.set(googleReturnCookie, '', { ...googleReturnOptions, maxAge: 0 });
  const redirect = (path: string) => new Response(null, { status: 303, headers: {
    Location: new URL(path, origin).href, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
  } });
  const code = url.searchParams.get('code');
  if (code && code.length < 2048) {
    const client = await supabaseServer();
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (!error) {
      // Supabase's PKCE exchange returns the verifier's flow even though its public type omits it.
      if ('redirectType' in data && data.redirectType === 'recovery') {
        const { data: verified } = await client.auth.getClaims(data.session.access_token);
        if (verified?.claims.session_id) {
          await grantRecovery(verified.claims.session_id);
          const next = authReturn(pending);
          return redirect(next === '/account' ? '/auth/reset-password' : `/auth/reset-password?next=${encodeURIComponent(next)}`);
        }
      } else {
        const next = authReturn(google ?? jar.get('nextsignal-auth-return')?.value);
        jar.set('nextsignal-auth-return', '', { path: '/auth', maxAge: 0 });
        return redirect(next);
      }
    }
  }
  if (google) return redirect(`/auth/sign-in?error=google&next=${encodeURIComponent(authReturn(google))}`);
  if (pending || url.searchParams.get('flow') === 'recovery') {
    return redirect(`/auth/forgot-password?error=recovery&next=${encodeURIComponent(authReturn(pending))}`);
  }
  return redirect('/auth/sign-in?error=verification');
}
