import { authOrigin } from '../../../lib/auth-mode';
import { PasswordForm } from '../../components/password-form';

export const metadata = { title: 'Reset password' };

/** 独立本地 Auth 模式的邮件恢复页面。 */
export default function Page() {
  if (!authOrigin()) return <p>Recovery is available in local Supabase mode.</p>;
  return <PasswordForm />;
}
