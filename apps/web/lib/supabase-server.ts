import 'server-only';
import { cookies } from 'next/headers';
import { resolve } from 'node:path';
import { createServerClient } from '@supabase/ssr';
import { readLocalAuth } from '@nextsignal/adapters/auth-config';

function sessionCookieName() {
  return process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-staging' ? 'nextsignal-staging-auth' : 'nextsignal-auth';
}

/** Clear this environment’s session from this browser when remote sign-out is unavailable. */
export async function clearSupabaseSession() {
  const jar = await cookies();
  const base = sessionCookieName();
  for (const { name } of jar.getAll()) {
    if (name === base || (name.startsWith(`${base}.`) && /^\d+$/.test(name.slice(base.length + 1)))) {
      jar.set(name, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
    }
  }
}

/** 服务端维护 HttpOnly 会话 cookie，刷新只在可写路由中发生。 */
export async function supabaseServer() {
  const root = process.env.NEXTSIGNAL_ROOT ?? resolve(process.cwd(), '../..');
  const config = process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-staging'
    ? { url: process.env.NEXTSIGNAL_STAGING_AUTH_URL!, key: process.env.NEXTSIGNAL_STAGING_AUTH_KEY! }
    : await readLocalAuth(root);
  const jar = await cookies();
  return createServerClient(config.url, config.key, {
    cookieOptions: { name: sessionCookieName(), httpOnly: true, sameSite: 'lax', secure: false, path: '/' },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: values => { for (const { name, value, options } of values) jar.set(name, value, options); },
    },
  });
}
