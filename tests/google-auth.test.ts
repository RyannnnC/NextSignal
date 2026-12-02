import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { POST } from '../apps/web/app/auth/action/route';
import { GET } from '../apps/web/app/auth/callback/route';
import { googleReturnCookie } from '../apps/web/lib/google-auth';

const auth = vi.hoisted(() => ({ signInWithOAuth: vi.fn(), exchangeCodeForSession: vi.fn() }));
const jar = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('../apps/web/lib/supabase-server', () => ({ supabaseServer: async () => ({ auth }) }));
vi.mock('../apps/web/lib/auth-recovery', () => ({ pendingRecovery: async () => undefined }));

const origin = 'http://127.0.0.1:3002';
const callback = `${origin}/auth/callback`;
const authHost = 'https://staging.supabase.co';
const authorization = new URL('/auth/v1/authorize', authHost);
authorization.search = new URLSearchParams({
  provider: 'google', redirect_to: callback, code_challenge_method: 's256', code_challenge: 'test-challenge',
}).toString();

function start(next = '/validate', caller = origin) {
  return POST(new Request(`${origin}/auth/action`, {
    method: 'POST', headers: { host: '127.0.0.1:3002', origin: caller, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'sign-in-google', next }),
  }));
}

function complete(query: string) {
  return GET(new Request(`${callback}?${query}`, { headers: { host: '127.0.0.1:3002' } }));
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('NEXTSIGNAL_AUTH_MODE', 'supabase-staging');
  vi.stubEnv('NEXTSIGNAL_STAGING_AUTH_URL', authHost);
  vi.stubEnv('NEXTSIGNAL_STAGING_AUTH_KEY', 'test-publishable-key');
  vi.stubEnv('NEXTSIGNAL_STAGING_GOOGLE_ENABLED', '1');
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ external: { google: true } })));
  auth.signInWithOAuth.mockResolvedValue({ data: { url: authorization.href }, error: null });
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

test('starts Google OAuth with the shared callback and preserves the allowed destination', async () => {
  const response = await start();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ url: authorization.href });
  expect(auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: 'google', options: { redirectTo: callback, skipBrowserRedirect: true },
  });
  expect(jar.set).toHaveBeenCalledWith(googleReturnCookie, '/validate', expect.objectContaining({ httpOnly: true, sameSite: 'lax' }));
});

test('Google OAuth rejects cross-origin starts and skips the provider when disabled', async () => {
  expect((await start('/validate', 'https://foreign.example')).status).toBe(403);
  vi.stubEnv('NEXTSIGNAL_STAGING_GOOGLE_ENABLED', '0');
  expect((await start()).status).toBe(404);
  expect(fetch).not.toHaveBeenCalled();
});

test('Google OAuth fails cleanly when Supabase has not enabled the provider', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ external: { google: false } }));
  expect((await start()).status).toBe(503);
  expect(auth.signInWithOAuth).not.toHaveBeenCalled();
});

test('Google OAuth validates both redirect destinations and requires S256', async () => {
  const preserved = await start('https://foreign.example');
  expect(preserved.status).toBe(200);
  expect(jar.set).toHaveBeenCalledWith(googleReturnCookie, '/account', expect.anything());

  const wrongHost = new URL(authorization.pathname + authorization.search, 'https://foreign.example');
  const missingProof = new URL(authorization);
  missingProof.searchParams.delete('code_challenge');
  for (const url of [wrongHost, missingProof]) {
    auth.signInWithOAuth.mockResolvedValueOnce({ data: { url: url.href }, error: null });
    expect((await start()).status).toBe(503);
  }
});

test('Google callback exchanges the code and consumes its return cookie', async () => {
  jar.get.mockImplementation(name => name === googleReturnCookie ? { value: '/validate' } : undefined);
  auth.exchangeCodeForSession.mockResolvedValue({ data: {}, error: null });
  const response = await complete('code=test-code');
  expect(response.status).toBe(303);
  expect(response.headers.get('Location')).toBe(`${origin}/validate`);
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('test-code');
  expect(jar.set).toHaveBeenCalledWith(googleReturnCookie, '', expect.objectContaining({ maxAge: 0 }));
});

test('cancelled Google authorization returns to login with a safe retry path', async () => {
  jar.get.mockReturnValue({ value: '/validate' });
  const response = await complete('error=access_denied');
  expect(response.headers.get('Location')).toBe(`${origin}/auth/sign-in?error=google&next=%2Fvalidate`);
  expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
});
