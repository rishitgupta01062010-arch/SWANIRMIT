/**
 * SWANIRMIT account API client.
 *
 * Calls the same-origin Worker API at /api (or EXPO_PUBLIC_API_URL when the
 * web build is served from a different origin than the API). Uses cookie
 * sessions with credentials: 'include'. Never stores tokens or secrets in
 * JavaScript or local storage.
 */

export type ApiUser = {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  createdAt: string;
};

export type ServerHistoryRecord = {
  id: string;
  createdAt: string;
  symptoms: string[];
  suggestions: string[];
  urgent: boolean;
  status: 'suggestions_available' | 'comfort_guidance' | 'urgent_care' | 'clinician_evaluation' | 'no_exact_match';
  withholdReason?: string;
  draftSavedAt?: string;
};

export type MeData = { user: ApiUser; inventory: string[]; history: ServerHistoryRecord[] };

export type ApiFailure = {
  ok: false;
  kind: 'unavailable' | 'unauthenticated' | 'error';
  error: string;
  message: string;
};

export type ApiSuccess<T> = { ok: true; data: T };
export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

export type ExportData = {
  exportedAt: string;
  application: string;
  account: { email: string; displayName: string; emailVerified: boolean; createdAt: string; storageConsentAt: string | null };
  inventory: string[];
  history: ServerHistoryRecord[];
};

const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

async function request<T>(path: string, options: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 8000);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    const text = await response.text();
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      // A static-only host returns HTML for unknown paths: no account server here.
      return { ok: false, kind: 'unavailable', error: 'backend_unavailable', message: 'The account server is not available on this host. You can keep using SWANIRMIT on this device.' };
    }
    const payload = (data ?? {}) as { error?: string; message?: string };
    if (!response.ok) {
      const message = typeof payload.message === 'string' ? payload.message : 'Something went wrong. Please try again.';
      if (response.status === 401) return { ok: false, kind: 'unauthenticated', error: payload.error ?? 'not_signed_in', message };
      return { ok: false, kind: 'error', error: payload.error ?? 'request_failed', message };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, kind: 'unavailable', error: 'network_error', message: 'Cannot reach the account server. Check your connection and try again.' };
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  health: () => request<{ ok: boolean }>('/api/health', { timeoutMs: 5000 }),
  getMe: () => request<MeData & { ok: boolean }>('/api/me'),
  register: (input: { email: string; password: string; displayName: string; consent: boolean; inventory: string[] }) =>
    request<{ ok: boolean; message?: string }>('/api/auth/register', { method: 'POST', body: input }),
  verifyEmail: (token: string) => request<{ ok: boolean; message?: string }>('/api/auth/verify-email', { method: 'POST', body: { token } }),
  resendVerification: (email: string) =>
    request<{ ok: boolean; message?: string }>('/api/auth/resend-verification', { method: 'POST', body: { email } }),
  login: (email: string, password: string) =>
    request<{ ok: boolean; user: ApiUser; inventory: string[]; history: ServerHistoryRecord[] }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', body: {} }),
  forgotPassword: (email: string) =>
    request<{ ok: boolean; message?: string }>('/api/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (token: string, password: string) =>
    request<{ ok: boolean; message?: string }>('/api/auth/reset-password', { method: 'POST', body: { token, password } }),
  updateProfile: (displayName: string) => request<{ ok: boolean; displayName: string }>('/api/me/profile', { method: 'PUT', body: { displayName } }),
  putInventory: (inventory: string[]) => request<{ ok: boolean; inventory: string[] }>('/api/me/inventory', { method: 'PUT', body: { inventory } }),
  addHistory: (record: {
    symptoms: string[];
    suggestions: string[];
    urgent: boolean;
    status: string;
    withholdReason?: string;
    draftSavedAt?: string;
  }) => request<{ ok: boolean; record: ServerHistoryRecord }>('/api/me/history', { method: 'POST', body: record }),
  clearHistory: () => request<{ ok: boolean }>('/api/me/history', { method: 'DELETE' }),
  exportData: () => request<ExportData>('/api/me/export'),
  deleteAccount: (password: string) => request<{ ok: boolean }>('/api/account/delete', { method: 'POST', body: { password } }),
};
