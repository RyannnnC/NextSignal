export function authOrigin() {
  if (process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-staging') return 'http://127.0.0.1:3002';
  if (process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-local') return 'http://127.0.0.1:3000';
  return undefined;
}
