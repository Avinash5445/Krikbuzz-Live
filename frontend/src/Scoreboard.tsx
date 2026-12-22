import { useEffect, useState } from 'react';
import { Ball, getBalls, getMatches, Match } from './api';

const mark = (b: Ball) =>
  b.wicket ? 'W' : b.extra === 'wide' ? 'Wd' : b.extra === 'noball' ? `Nb${b.runs}` : String(b.runs);

const tone = (b: Ball) =>
  b.wicket ? 'bg-cherry text-white' : b.runs >= 4 && !b.extra ? 'bg-willow' : 'bg-pitch/10';

const describe = (b: Ball) =>
  b.wicket ? 'Wicket' : b.extra === 'wide' ? 'Wide' : b.extra === 'noball' ? 'No ball' : `${b.runs} ${b.runs === 1 ? 'run' : 'runs'}`;

export default function Scoreboard() {
  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let stopped = false;
    let timer: number;
    let since: number | null = null;

    // Polling until the WebSocket feed arrives in Slice 3.
    async function poll() {
      try {
        if (since === null) {
          const demo = (await getMatches()).find((m) => m.id === 'demo');
          if (!demo) throw new Error('The demo match is missing.');
          if (stopped) return;
          setMatch(demo);
          since = Math.max(0, demo.lastSeq - 30);
        }
        const next = (await getBalls('demo', since)).balls;
        if (stopped) return;
        if (next.length) {
          since = next[next.length - 1].seq;
          setBalls((old) => [...old, ...next].slice(-30));
        }
        setError('');
      } catch (e) {
        if (!stopped) setError((e as Error).message);
      }
      if (stopped) return;
      setLoading(false);
      timer = window.setTimeout(poll, 2000);
    }
    poll();
    return () => { stopped = true; window.clearTimeout(timer); };
  }, []);

  const last = balls[balls.length - 1];
  if (loading) return <p role="status" className="py-8">Loading the match…</p>;
  if (!last) return <p role={error ? 'alert' : 'status'} className="py-8">{error || 'Waiting for the first ball.'}</p>;

  const thisOver = balls.filter((b) => b.game === last.game && b.innings === last.innings && b.over === last.over);

  return (
    <section aria-label="Live score" className="mt-6">
      {error && <p role="alert" className="mb-2 text-cherry">{error} Retrying.</p>}
      <div className="rounded-2xl bg-pitch p-5 text-chalk">
        <p className="flex justify-between text-sm">
          <span>{match?.teamA} v {match?.teamB}</span>
          <span>Game {last.game}, innings {last.innings}</span>
        </p>
        <div aria-live="polite" aria-atomic="true">
          <h3 className="mt-3 text-lg">{last.battingTeam}</h3>
          <p className="font-display text-7xl leading-none">{last.score}/{last.wickets}</p>
          <p className="mt-2">{last.overs} overs, run rate {last.runRate.toFixed(2)}</p>
        </div>
        {last.target !== null && (
          <p className="mt-1 text-willow">
            {last.score >= last.target ? 'Target reached' : `Target ${last.target}, needs ${last.target - last.score}`}
          </p>
        )}
      </div>

      <h3 className="mt-5 font-semibold">Over {last.over}</h3>
      <ol className="mt-2 flex flex-wrap gap-2">
        {thisOver.map((b) => (
          <li key={b.seq} aria-label={describe(b)} className={`grid h-10 min-w-10 place-items-center rounded-full px-2 font-semibold ${tone(b)}`}>
            {mark(b)}
          </li>
        ))}
      </ol>

      <h3 className="mt-5 font-semibold">Recent balls</h3>
      <ol className="divide-y divide-ink/10">
        {balls.slice(-8).reverse().map((b) => (
          <li key={b.seq} className="flex justify-between py-2">
            <span>{describe(b)}</span>
            <span className="text-ink/60">{b.score}/{b.wickets} after {b.overs}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
