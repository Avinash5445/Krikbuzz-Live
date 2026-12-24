import { FormEvent, useState } from 'react';
import { ChatMessage, sendChat } from './api';

export default function Chat({ messages, token, userId }: { messages: ChatMessage[]; token: string; userId: number }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await sendChat('demo', token, text);
      setText('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Fan chat" className="mt-6 rounded-2xl border border-ink/10 bg-white p-4">
      <h3 className="font-semibold">Fan chat</h3>
      {/* Newest first, so new messages are visible without scrolling. */}
      <ul role="log" aria-live="polite" tabIndex={0} className="mt-2 flex h-56 flex-col-reverse gap-2 overflow-y-auto">
        {[...messages].reverse().map((m) => (
          <li key={m.id} className="break-words">
            <span className={`font-semibold ${m.userId === userId ? 'text-cherry' : 'text-pitch'}`}>{m.name}: </span>
            {m.text}
          </li>
        ))}
        {!messages.length && <li className="text-ink/60">No messages yet. Start the chat.</li>}
      </ul>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={280} aria-label="Message"
          placeholder="Say something" className="min-w-0 flex-1 rounded-lg border border-ink/20 p-3" />
        <button disabled={busy || !text.trim()} className="rounded-lg bg-pitch px-4 font-semibold text-chalk disabled:opacity-50">
          {busy ? 'Checking…' : 'Send'}
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-cherry">{error}</p>}
    </section>
  );
}
