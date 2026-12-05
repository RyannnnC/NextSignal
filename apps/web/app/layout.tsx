import { authOrigin } from '../lib/auth-mode';
import type { Metadata } from 'next';
import { AntdRegistry } from '@ant-design/nextjs-registry';
import './globals.css';
import { SiteShell } from './components/site-shell';

export const metadata: Metadata = { title: { default: 'NextSignal', template: '%s | NextSignal' }, robots: { index: false, follow: false } };
/** 装配文档结构、全局样式和共享站点布局。 */
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><AntdRegistry><SiteShell realAuth={Boolean(authOrigin())} hostedPreview={process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-staging'}>{children}</SiteShell></AntdRegistry></body></html>;
}
