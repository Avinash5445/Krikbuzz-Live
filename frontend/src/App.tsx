import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, LogOut, MessageCircle, Radio, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { authenticate, health, Session } from './api';

const KEY = 'krikbuzz.session';

function load(): Session | null {
  try {
    const s: Session | null = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!s) return null;
    const part = s.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part)).exp * 1000 > Date.now() ? s : null;
  } catch {
    return null;
  }
}

type Mode = 'login' | 'signup';
type Server = 'checking' | 'online' | 'offline';

const COMING = [
  { icon: Radio, title: 'Ball-by-ball scores', text: 'Every delivery as it happens' },
  { icon: Trophy, title: 'Over predictions', text: 'Call the runs and climb the leaderboard' },
  { icon: MessageCircle, title: 'Fan chat', text: 'Talk through the match together' },
  { icon: Sparkles, title: 'Ask the match', text: 'Answers from the scorecard' },
];

const STATUS: Record<Server, { dot: string; label: string }> = {
  checking: { dot: 'bg-willow', label: 'Connecting' },
  online: { dot: 'bg-emerald-400', label: 'Server online' },
  offline: { dot: 'bg-red-400', label: 'Server offline' },
};

/** A cricket ground from above: boundary, 30-yard circle, pitch and creases. */
function Ground() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden className="pointer-events-none absolute -right-12 -top-8 w-64 text-chalk/20 md:-bottom-24 md:-right-24 md:top-auto md:w-[34rem]">
      <g fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r="96" strokeWidth="2" />
        <ellipse cx="100" cy="100" rx="52" ry="62" strokeDasharray="3 4" />
        <path d="M86 76h28M86 124h28" />
      </g>
      <rect x="91" y="68" width="18" height="64" fill="#e8c26a" opacity=".55" />
    </svg>
  );
}

const inputClass = 'mt-1 w-full rounded-lg border border-ink/20 bg-white p-3 font-normal focus:border-pitch';

export default function App() {
  const [session, setSession] = useState<Session | null>(load);
  const [mode, setMode] = useState<Mode>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const [server, setServer] = useState<Server>('checking');

  const check = useCallback(() => {
    setServer('checking');
    health().then(() => setServer('online'), () => setServer('offline'));
  }, []);
  useEffect(check, [check]);

  function save(next: Session | null) {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
    setSession(next);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError('');
    try {
      save(await authenticate(mode, data));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-2">
      <header className="relative overflow-hidden bg-pitch px-6 pb-12 pt-6 text-chalk md:flex md:flex-col md:justify-between md:p-12">
        <Ground />
        <div className="relative flex items-center gap-2 text-sm">
          <span className={`h-2.5 w-2.5 rounded-full ${STATUS[server].dot}`} aria-hidden />
          <span role="status">{STATUS[server].label}</span>
          {server === 'offline' && (
            <button onClick={check} className="flex items-center gap-1 underline">
              <RefreshCw size={14} aria-hidden /> Retry
            </button>
          )}
        </div>
        <div className="relative mt-10">
          <h1 className="font-display text-6xl leading-none md:text-8xl">Krikbuzz Live</h1>
          <p className="mt-3 max-w-xs text-lg text-chalk/80">Follow every ball, call the next over and talk cricket.</p>
        </div>
      </header>

      <main className="relative -mt-5 rounded-t-3xl bg-chalk px-6 py-8 md:mt-0 md:flex md:items-center md:justify-center md:rounded-none">
        <div className="mx-auto w-full max-w-sm">
          {session ? (
            <section aria-label="Your account">
              <div className="flex items-center gap-4">
                <div aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-cherry font-display text-3xl text-white">
                  {session.user.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-3xl">Welcome, {session.user.name}</h2>
                  <p className="truncate text-sm text-ink/70">{session.user.email} ({session.user.role})</p>
                </div>
              </div>
              <h3 className="mt-8 font-semibold">Coming to your match centre</h3>
              <ul className="mt-2 divide-y divide-ink/10">
                {COMING.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="flex items-center gap-4 py-4">
                    <Icon className="shrink-0 text-pitch" aria-hidden />
                    <div>
                      <p className="font-semibold">{title}</p>
                      <p className="text-sm text-ink/70">{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <button onClick={() => save(null)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-ink/20 p-3 font-semibold">
                <LogOut size={18} aria-hidden /> Sign out
              </button>
            </section>
          ) : (
            <>
              <div role="group" aria-label="Account" className="grid grid-cols-2 rounded-xl bg-pitch/10 p-1">
                {(['login', 'signup'] as Mode[]).map((m) => (
                  <button key={m} type="button" aria-pressed={mode === m} disabled={busy}
                    onClick={() => { setMode(m); setError(''); }}
                    className={`rounded-lg py-2 font-semibold ${mode === m ? 'bg-white shadow' : 'text-ink/60'}`}>
                    {m === 'login' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>
              <form onSubmit={submit} className="mt-6 space-y-4" aria-busy={busy}>
                {mode === 'signup' && (
                  <label className="block font-semibold">
                    Name
                    <input name="name" required maxLength={80} autoComplete="name" className={inputClass} />
                  </label>
                )}
                <label className="block font-semibold">
                  Email
                  <input name="email" type="email" required autoComplete="email" className={inputClass} />
                </label>
                <div>
                  <label htmlFor="password" className="font-semibold">Password</label>
                  <div className="relative">
                    <input id="password" name="password" type={show ? 'text' : 'password'} required maxLength={72}
                      minLength={mode === 'signup' ? 8 : undefined}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      aria-describedby={mode === 'signup' ? 'hint' : undefined}
                      className={`${inputClass} pr-12`} />
                    <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-2 p-2.5 text-ink/60">
                      {show ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
                    </button>
                  </div>
                  {mode === 'signup' && <p id="hint" className="mt-1 text-sm text-ink/70">Use at least 8 characters.</p>}
                </div>
                {error && <p role="alert" className="rounded-lg border-l-4 border-cherry bg-cherry/10 p-3 text-cherry">{error}</p>}
                <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-lg bg-pitch p-3.5 font-semibold text-chalk hover:bg-ink disabled:opacity-60">
                  {busy && <Loader2 size={20} className="animate-spin" aria-hidden />}
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}