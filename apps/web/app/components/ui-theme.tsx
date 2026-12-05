'use client';

import { ConfigProvider, type ThemeConfig } from 'antd';
import enGB from 'antd/locale/en_GB';
import zhCN from 'antd/locale/zh_CN';
import { useSyncExternalStore, type ReactNode } from 'react';

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const theme = {
  token: {
    colorPrimary: '#087f5b',
    colorLink: '#087f5b',
    colorLinkHover: '#066a4d',
    colorLinkActive: '#04543d',
    colorInfo: '#235d9b',
    colorSuccess: '#0b7653',
    colorWarning: '#8a5608',
    colorError: '#ad3541',
    colorText: '#152922',
    colorTextSecondary: '#52675c',
    colorTextPlaceholder: '#667a70',
    colorBorder: '#b7c9c0',
    colorBorderSecondary: '#dde7e1',
    colorInfoBg: '#e8f1fa',
    colorSuccessBg: '#e6f6ed',
    colorWarningBg: '#fff4dc',
    colorErrorBg: '#fdecef',
    fontFamily: 'var(--ns-font-sans)',
    borderRadius: 8,
    borderRadiusLG: 12,
    controlHeight: 44,
    controlHeightLG: 48,
  },
  components: {
    Button: { fontWeight: 600, primaryShadow: 'none', defaultShadow: 'none', motionDurationMid: '0s' },
    Input: { colorBorder: '#667a70' },
  },
} satisfies ThemeConfig;

/** 跟随系统动态效果偏好。 */
function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** 将站点主题和语言应用到 Ant Design 组件。 */
export function UiTheme({ locale, children }: { locale: string; children: ReactNode }) {
  const reducedMotion = useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  );
  return <ConfigProvider
    locale={locale === 'en' ? enGB : zhCN}
    wave={{ disabled: true }}
    theme={reducedMotion ? { ...theme, token: { ...theme.token, motion: false } } : theme}
    button={{ shape: 'round' }}
  >{children}</ConfigProvider>;
}
