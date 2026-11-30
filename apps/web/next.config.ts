import type { NextConfig } from 'next';

const config: NextConfig = {
  distDir: process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-staging' ? '.next-staging' : process.env.NEXTSIGNAL_E2E_PG_PORT ? '.next-e2e' : '.next',
  devIndicators: false,
  logging: { incomingRequests: { ignore: [/\/auth\//] } },
  transpilePackages: ['@nextsignal/contracts'],
  poweredByHeader: false,
  /** 配置 Next.js 路由响应的安全标头。 */
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'Cache-Control', value: 'private, no-store' },
      { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'" }
    ] }];
  }
};
export default config;
