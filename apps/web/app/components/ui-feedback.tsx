'use client';

import { Alert, Spin, type AlertProps } from 'antd';
import { CheckCircleFilled, CloseCircleFilled, ExclamationCircleFilled, InfoCircleFilled } from '@ant-design/icons';

const alertIcons = {
  error: CloseCircleFilled,
  info: InfoCircleFilled,
  success: CheckCircleFilled,
  warning: ExclamationCircleFilled,
};

/** 统一页内提示的图标和播报优先级。 */
export function UiAlert({ type = 'info', ...props }: Pick<AlertProps, 'id' | 'className' | 'type' | 'title' | 'description'>) {
  const Icon = alertIcons[type];
  return <Alert {...props} type={type} showIcon icon={<Icon aria-hidden="true" />} role={type === 'error' ? 'alert' : 'status'} />;
}

/** 以简短说明播报等待状态，动态效果仅用于辅助。 */
export function LoadingState({ label, detail }: { label: string; detail?: string }) {
  return <div className="ui-loading" role="status">
    <span aria-hidden="true"><Spin size="small" /></span>
    <div><strong>{label}</strong>{detail && <p>{detail}</p>}</div>
  </div>;
}
