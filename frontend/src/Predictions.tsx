import { useEffect, useState } from 'react';
import { Ball, getLeaderboard, predict, Row } from './api';

const BUCKETS = ['0-5', '6-10', '11+'] as const;

/** The first over that has not started yet. */
function nextOver(b: Ball) {
  const ended = b.wickets >= 10 || b.overs === '20.0' || (b.target !== null && b.score >= b.target);
  if (!ended && b.over < 20) return { innings: b.innings, over: b.over + 1 };
  return { innings: b.innings === 1 ? 2 : 1, over: 1 };
}

export default function Predictions({ last, token, userId }: { last: Ball; token: string; userId: number }) {
  const { innings, over } = nextOver(last);
  const game = last.innings === 2 && innings === 1 ? last.game + 1 : last.game;
  const key = `${game}-${innings}-${over}`;
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState({ key: '', text: '' });
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stale = false;
    getLeaderboard('demo').then(
      (r) => { if (!stale) { setRows(r.leaderboard); setFailed(false); } },
      () => { if (!stale) setFailed(true); },
    );
    return () => { stale = true; };
  }, [last.game, last.innings, last.overs, last.score]);

  async function pick(bucket: string) {
    setBusy(true);
    setNote({ key, text: '' });
    try {
      await predict('demo', token, { innings, over, bucket });
      setPicks((p) => ({ ...p, [key]: bucket }));
    } catch (e) {
      setNote({ key, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-4">
        <h3 className="font-semibold">Runs in over {over}, innings {innings}?</h3>
        <p className="text-sm text-ink/70">Exact range 10 points, next range 3 points.</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {BUCKETS.map((b) => (
            <button key={b} onClick={() => pick(b)} disabled={busy || !!picks[key]} aria-pressed={picks[key] === b}
              className={`rounded-lg border border-pitch p-3 font-semibold ${picks[key] === b ? 'bg-pitch text-chalk' : 'disabled:opacity-50'}`}>
              {b}
            </button>
          ))}
        </div>
        <p role="status" className="mt-2 text-sm">
          {picks[key] ? `Locked in: ${picks[key]} runs.` : note.key === key ? note.text : ''}
        </p>
      </div>

      <h3 className="mt-6 font-semibold">Leaderboard</h3>
      {failed && <p role="alert" className="text-cherry">Could not update the leaderboard.</p>}
      {rows === null && !failed && <p role="status">Loading…</p>}
      {rows?.length === 0 && <p className="text-ink/70">No scored predictions yet.</p>}
      <ol className="divide-y divide-ink/10">
        {rows?.map((r) => (
          <li key={r.userId} className={`flex justify-between py-2 ${r.userId === userId ? 'font-semibold' : ''}`}>
            <span>{r.rank}. {r.name}{r.userId === userId && ' (you)'}</span>
            <span>{r.points} pts</span>
          </li>
        ))}
      </ol>
    </>
  );
}
