import { authOrigin } from '../../../lib/auth-mode';
import { PasswordForm } from '../../components/password-form';

export const metadata = { title: 'Set a new password' };

/** 更新密码必须由服务端认证入口重新核验会话。 */
export default function Page() {
  if (!authOrigin()) return <p>Recovery is available in local Supabase mode.</p>;
  return <PasswordForm reset />;
}
