export type User = { id: number; email: string; name: string; role: 'fan' | 'admin' };
export type Session = { token: string; user: User };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init).catch(() => {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  });
  const body = await res.json().catch(() => null);
  if (res.status === 401 && !body) throw new Error('Your session has expired. Sign out and sign in again.');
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

export type Ball = {
  type: 'ball'; seq: number; game: number; innings: number; over: number; battingTeam: string;
  runs: number; extra: 'wide' | 'noball' | null; wicket: boolean; score: number; wickets: number;
  overs: string; runRate: number; target: number | null; commentary: string | null;
};
export type Match = { id: string; teamA: string; teamB: string; status: string; lastSeq: number; latest: Ball | null };

export const getMatches = () => request<Match[]>('/api/matches');
export const getBalls = (id: string, since: number) =>
  request<{ balls: Ball[] }>(`/api/matches/${id}/balls?since=${since}`);

export type Row = { rank: number; userId: number; name: string; points: number; exact: number; scored: number };

export const getLeaderboard = (id: string) => request<{ leaderboard: Row[] }>(`/api/matches/${id}/leaderboard`);

export const predict = (id: string, token: string, data: { innings: number; over: number; bucket: string }) =>
  request(`/api/matches/${id}/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(data),
  });

export type ChatMessage = { type: 'chat'; id: string; userId: number; name: string; text: string; sentAt: string };

export const sendChat = (id: string, token: string, text: string) =>
  request<ChatMessage>(`/api/matches/${id}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text }),
  });

export type Summary = { type: 'summary'; game: number; innings: number; highlights: string[] };
export type Commentary = { type: 'commentary'; seq: number; commentary: string };

export const askMatch = (id: string, token: string, question: string) =>
  request<{ answer: string }>(`/api/matches/${id}/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ question }),
  });
