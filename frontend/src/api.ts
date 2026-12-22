export type User = { id: number; email: string; name: string; role: 'fan' | 'admin' };
export type Session = { token: string; user: User };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init).catch(() => {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error ?? `Server unavailable (${res.status}). Try again shortly.`);
  return body as T;
}

export const health = () => request<{ status: string }>('/api/health');

export const authenticate = (mode: 'login' | 'signup', data: Record<string, string>) =>
  request<Session>(`/api/auth/${mode}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
