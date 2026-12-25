import { Ball } from './api';
import { useLiveBalls } from './useLiveBalls';
import Predictions from './Predictions';
import Chat from './Chat';
import Ask from './Ask';
import WicketAlerts from './WicketAlerts';

const mark = (b: Ball) =>
  b.wicket ? 'W' : b.extra === 'wide' ? 'Wd' : b.extra === 'noball' ? `Nb${b.runs}` : String(b.runs);

const tone = (b: Ball) =>
  b.wicket ? 'bg-cherry text-white' : b.runs >= 4 && !b.extra ? 'bg-willow' : 'bg-pitch/10';

const describe = (b: Ball) =>
  b.wicket ? 'Wicket' : b.extra === 'wide' ? 'Wide' : b.extra === 'noball' ? 'No ball' : `${b.runs} ${b.runs === 1 ? 'run' : 'runs'}`;

export default function Scoreboard({ token, userId }: { token: string; userId: number }) {
  const { match, balls, notes, summary, chats, connected, error } = useLiveBalls('demo');

  const last = balls[balls.length - 1];
  if (!last) return <p role={error ? 'alert' : 'status'} className="py-8">{error || 'Loading the match…'}</p>;

  const thisOver = balls.filter((b) => b.game === last.game && b.innings === last.innings && b.over === last.over);

  return (
    <section aria-label="Live score" className="mt-6">
      <p role="status" className={`mb-2 text-sm font-semibold ${connected ? 'text-pitch' : 'text-cherry'}`}>
        {connected ? '● Live' : 'Reconnecting. Showing the last saved score.'}
      </p>
      <WicketAlerts ball={last} />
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

      <Predictions last={last} token={token} userId={userId} />
      <Ask token={token} />
      <Chat messages={chats} token={token} userId={userId} />

      {summary && (
        <section aria-label="Innings highlights" className="mt-6 rounded-2xl bg-willow/30 p-4">
          <h3 className="font-semibold">Highlights: game {summary.game}, innings {summary.innings}</h3>
          <ul className="mt-2 list-disc pl-5">
            {summary.highlights.map((h) => <li key={h}>{h}</li>)}
          </ul>
        </section>
      )}

      <h3 className="mt-5 font-semibold">Recent balls</h3>
      <ol className="divide-y divide-ink/10">
        {balls.slice(-8).reverse().map((b) => (
          <li key={b.seq} className="flex justify-between gap-3 py-2">
            <span>
              {describe(b)}
              <span className="block text-sm text-ink/70">{notes[b.seq] ?? b.commentary}</span>
            </span>
            <span className="shrink-0 text-ink/60">{b.score}/{b.wickets} after {b.overs}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
