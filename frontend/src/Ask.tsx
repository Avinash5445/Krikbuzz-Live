import { FormEvent, useState } from 'react';
import { askMatch } from './api';

export default function Ask({ token }: { token: string }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!question.trim() || busy) return;
    setBusy(true);
    setError('');
    setAnswer('');
    try {
      setAnswer((await askMatch('demo', token, question)).answer);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Ask the match" className="mt-6 rounded-2xl border border-ink/10 bg-white p-4">
      <h3 className="font-semibold">Ask the match</h3>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} aria-label="Question"
          placeholder="How many sixes?" className="min-w-0 flex-1 rounded-lg border border-ink/20 p-3" />
        <button disabled={busy || !question.trim()} className="rounded-lg bg-pitch px-4 font-semibold text-chalk disabled:opacity-50">
          {busy ? 'Checking…' : 'Ask'}
        </button>
      </form>
      <p role="status" className="mt-2">{answer}</p>
      {error && <p role="alert" className="text-sm text-cherry">{error}</p>}
    </section>
  );
}
