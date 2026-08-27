export type ApiError = { code: string; message: string; fields?: Record<string, string> };

export async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  });
  const body = await response.json() as { data: T | null; error: ApiError | null };
  if (!response.ok || body.error) {
    const error = new Error(body.error?.message || '本地服务请求失败。');
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('life-app-api-error', { detail: error.message }));
    throw error;
  }
  if (options?.method?.toUpperCase() === 'DELETE' && typeof window !== 'undefined' && url !== '/api/meals/shopping/completed' && url !== '/api/data/all') {
    window.dispatchEvent(new CustomEvent('life-app-delete', { detail: { url } }));
  }
  return body.data as T;
}
