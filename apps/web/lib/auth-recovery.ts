import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { authReturn } from './auth-return';

const lifetime = 15 * 60;
const options = { httpOnly: true, sameSite: 'lax', path: '/auth' } as const;
const SessionId = z.uuid();

function name(kind: 'pending' | 'grant') {
  return process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-staging'
    ? `nextsignal-staging-recovery-${kind}` : `nextsignal-recovery-${kind}`;
}

function signature(value: string) {
  const secret = process.env.NEXTSIGNAL_RECOVERY_SECRET;
  if (!secret) throw new Error('Missing recovery signing secret');
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export async function beginRecovery(next: unknown) {
  (await cookies()).set(name('pending'), authReturn(next), { ...options, maxAge: lifetime });
}

export async function pendingRecovery() {
  return (await cookies()).get(name('pending'))?.value;
}

export async function grantRecovery(sessionId: unknown) {
  const value = `${SessionId.parse(sessionId)}.${Date.now() + lifetime * 1000}`;
  const jar = await cookies();
  jar.set(name('pending'), '', { ...options, maxAge: 0 });
  jar.set(name('grant'), `${value}.${signature(value)}`, { ...options, maxAge: lifetime });
}

/** The grant expires and can only be used by the session established by the recovery email. */
export async function recoverySessionId() {
  const cookie = (await cookies()).get(name('grant'))?.value ?? '';
  const match = /^([\da-f-]{36})\.(\d{13})\.([\w-]{43})$/i.exec(cookie);
  if (!match || Number(match[2]) <= Date.now() || !process.env.NEXTSIGNAL_RECOVERY_SECRET) return undefined;
  const expected = Buffer.from(signature(`${match[1]}.${match[2]}`));
  return timingSafeEqual(expected, Buffer.from(match[3]!)) ? match[1] : undefined;
}

export async function clearRecovery() {
  (await cookies()).set(name('grant'), '', { ...options, maxAge: 0 });
}
