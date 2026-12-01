import { authOrigin } from '../../../lib/auth-mode';
import { recoverySessionId } from '../../../lib/auth-recovery';
import { authReturn } from '../../../lib/auth-return';
import { PasswordForm } from '../../components/password-form';
import { notFound } from 'next/navigation';

export const metadata = { title: 'Set a new password' };

/** 更新密码必须由服务端认证入口重新核验会话。 */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  if (!authOrigin()) notFound();
  const { next } = await searchParams;
  return <PasswordForm reset invalid={!(await recoverySessionId())} returnTo={authReturn(next)} />;
}
