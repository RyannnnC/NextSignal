import { authOrigin } from '../../../lib/auth-mode';
import { authReturn } from '../../../lib/auth-return';
import { PasswordForm } from '../../components/password-form';
import { notFound } from 'next/navigation';

export const metadata = { title: 'Reset password' };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string }> }) {
  if (!authOrigin()) notFound();
  const { next, error } = await searchParams;
  return <PasswordForm returnTo={authReturn(next)} expired={error === 'recovery'} />;
}
