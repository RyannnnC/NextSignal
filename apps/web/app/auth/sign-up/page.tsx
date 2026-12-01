import { authOrigin } from '../../../lib/auth-mode';
import { AuthForm } from '../../components/auth-form';
import { authReturn } from '../../../lib/auth-return';

export const metadata = { title: 'Create your account' };

/** 在本地或 Staging Auth 模式下启用邮箱注册。 */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; sent?: string }> }) {
  if (!authOrigin()) return <p>Registration is available in local Supabase mode.</p>;
  const { next, sent } = await searchParams;
  return <AuthForm signup sent={sent === '1'} returnTo={authReturn(next)} />;
}
