import { ApiError } from '@nextsignal/contracts';
import { useSyncExternalStore } from 'react';

const subscribeToHydration = () => () => {};

/** Keep authentication submits disabled until the client handler is available. */
export function useAuthFormReady() {
  return useSyncExternalStore(subscribeToHydration, () => true, () => false);
}

type AuthAction =
  | { action: 'sign-in-google'; next: string }
  | { action: 'sign-in' | 'sign-up'; email: FormDataEntryValue | null; password: FormDataEntryValue | null; next: string }
  | { action: 'forgot-password'; email: FormDataEntryValue | null; next: string }
  | { action: 'reset-password'; password: FormDataEntryValue | null; confirmation: FormDataEntryValue | null }
  | { action: 'sign-out' };

/** 通过同源认证入口提交操作，交由各页面处理结果。 */
export async function requestAuth(action: AuthAction) {
  return fetch('/auth/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action), cache: 'no-store' });
}

export class ClientApiError extends Error {
  /** 保存 HTTP 状态与业务错误码，供界面区分失败原因。 */
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
/** 发起同源 API 请求，并将错误响应解析为类型化异常。 */
export async function api(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(`/api/${path}`, { method, headers: { 'Content-Type': 'application/json' }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}), signal: signal ?? null, cache: 'no-store' });
  const data: unknown = await response.json();
  if (!response.ok) {
    const error = ApiError.parse(data);
    throw new ClientApiError(response.status, error.code, error.error);
  }
  return data;
}
