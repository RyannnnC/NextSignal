import { authOrigin } from '../../../lib/auth-mode';
import { z } from 'zod';
import { cookies } from 'next/headers';
import { clearSupabaseSession, supabaseServer } from '../../../lib/supabase-server';
import { authReturn } from '../../../lib/auth-return';
import { beginRecovery, clearRecovery, recoverySessionId } from '../../../lib/auth-recovery';
import { googleAuthorizationUrl, googleProviderReady, googleReturnCookie, googleReturnOptions, googleSignInEnabled } from '../../../lib/google-auth';

const Input = z.object({
  action: z.enum(['sign-in', 'sign-up', 'sign-out', 'forgot-password', 'reset-password', 'sign-in-google']),
  email: z.email().max(320).optional(), password: z.string().min(1).max(128).optional(),
  confirmation: z.string().max(128).optional(),
  next: z.string().max(200).optional(),
}).strict();
/** 受同源保护的认证入口，凭据只转交所选环境的 Supabase Auth。 */
export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  const origin = authOrigin();
  if (!origin || process.env.NODE_ENV === 'production') return Response.json({ error: 'unavailable' }, { status: 404, headers });
  if (request.headers.get('host') !== new URL(origin).host || request.headers.get('origin') !== origin) return Response.json({ error: 'origin_required' }, { status: 403, headers });
  if (!request.headers.get('content-type')?.startsWith('application/json')) return Response.json({ error: 'invalid_input' }, { status: 415, headers });
  try {
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = request.body?.getReader();
    if (!reader) throw new Error('Missing body');
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 2048) { await reader.cancel(); return Response.json({ error: 'invalid_input' }, { status: 413, headers }); }
      chunks.push(part.value);
    }
    const text = Buffer.concat(chunks).toString('utf8');
    const input = Input.parse(JSON.parse(text));
    if (input.action === 'sign-in-google') {
      if (!googleSignInEnabled()) return Response.json({ error: 'unavailable' }, { status: 404, headers });
      const authUrl = process.env.NEXTSIGNAL_STAGING_AUTH_URL!;
      const key = process.env.NEXTSIGNAL_STAGING_AUTH_KEY!;
      const unavailable = () => Response.json({ error: 'google_unavailable' }, { status: 503, headers });
      if (!(await googleProviderReady(authUrl, key))) return unavailable();
      const client = await supabaseServer();
      const callback = `${origin}/auth/callback`;
      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google', options: { redirectTo: callback, skipBrowserRedirect: true },
      });
      const url = !error && data.url ? googleAuthorizationUrl(data.url, authUrl, callback) : undefined;
      if (!url) return unavailable();
      (await cookies()).set(googleReturnCookie, authReturn(input.next), { ...googleReturnOptions, maxAge: 900 });
      return Response.json({ url }, { headers });
    }
    const client = await supabaseServer();
    if (input.action === 'sign-out') {
      const { error } = await client.auth.signOut();
      if (!error) await clearRecovery();
      return Response.json({ ok: !error }, { status: error ? 503 : 200, headers });
    }
    if (input.action === 'forgot-password') {
      const email = z.email().parse(input.email);
      await clearGoogleReturn();
      await beginRecovery(input.next);
      // Keep the response uniform for known, unknown and throttled addresses.
      await client.auth.resetPasswordForEmail(email, { redirectTo: origin + '/auth/callback' });
      return Response.json({ ok: true }, { headers });
    }
    if (input.action === 'reset-password') {
      const recoveryId = await recoverySessionId();
      const claims = recoveryId ? (await client.auth.getClaims()).data?.claims : undefined;
      if (!claims || claims.session_id !== recoveryId) return Response.json({ error: 'recovery_required' }, { status: 401, headers });
      const { data } = await client.auth.getUser();
      if (data.user?.id !== claims.sub || !data.user.email_confirmed_at) return Response.json({ error: 'recovery_required' }, { status: 401, headers });
      const password = z.string().min(12).parse(input.password);
      if (input.confirmation !== password) return Response.json({ error: 'password_mismatch' }, { status: 422, headers });
      const { error } = await client.auth.updateUser({ password });
      if (error) {
        let status = 503;
        if (error.status === 401 || error.status === 403) status = 401;
        if (error.code === 'same_password' || error.code === 'weak_password') status = 422;
        return Response.json({ error: 'password_update_failed' }, { status, headers });
      }
      await clearRecovery();
      const signedOut = await client.auth.signOut().then(({ error }) => !error, () => false);
      if (!signedOut) await clearSupabaseSession();
      return Response.json({ ok: true }, { headers });
    }
    const email = z.email().parse(input.email), password = z.string().min(input.action === 'sign-up' ? 12 : 1).parse(input.password);
    if (input.action === 'sign-up') {
      await clearGoogleReturn();
      (await cookies()).set('nextsignal-auth-return', authReturn(input.next), { httpOnly: true, sameSite: 'lax', path: '/auth', maxAge: 900 });
      const { error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: origin + '/auth/callback' } });
      // Registration responses do not reveal whether an address already exists.
      return Response.json({ ok: !error }, { status: error ? 400 : 200, headers });
    }
    const { error } = await client.auth.signInWithPassword({ email, password });
    return Response.json({ ok: !error }, { status: error ? 400 : 200, headers });
  } catch { return Response.json({ error: 'auth_failed' }, { status: 400, headers }); }
}

async function clearGoogleReturn() {
  const jar = await cookies();
  if (jar.has(googleReturnCookie)) jar.set(googleReturnCookie, '', { ...googleReturnOptions, maxAge: 0 });
}
