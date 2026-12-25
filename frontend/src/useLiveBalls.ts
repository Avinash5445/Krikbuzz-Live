import { useEffect, useState } from 'react';
import { Ball, ChatMessage, Commentary, getMatches, Match, Summary } from './api';

const WS_URL =
  import.meta.env.VITE_WS_URL || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

type Saved = { match: Match | null; balls: Ball[] };

function saved(matchId: string): Saved {
  try {
    return JSON.parse(localStorage.getItem(`krikbuzz.score.${matchId}`) ?? 'null') ?? { match: null, balls: [] };
  } catch {
    return { match: null, balls: [] };
  }
}

export function useLiveBalls(matchId: string) {
  const [match, setMatch] = useState<Match | null>(() => saved(matchId).match);
  const [balls, setBalls] = useState<Ball[]>(() => saved(matchId).balls);
  const [chats, setChats] = useState<ChatMessage[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [summary, setSummary] = useState<Summary | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stopped = false;
    let socket: WebSocket | undefined;
    let timer: number;
    let since: number | null = null;
    let delay = 1000;

    function retry() {
      if (stopped) return;
      setConnected(false);
      timer = window.setTimeout(connect, delay);
      delay = Math.min(delay * 2, 10000);
    }

    async function connect() {
      try {
        if (since === null) {
          const found = (await getMatches()).find((m) => m.id === matchId);
          if (!found) throw new Error('Match not found.');
          if (stopped) return;
          setMatch(found);
          setBalls([]); // the replay replaces the saved scorecard
          since = Math.max(0, found.lastSeq - 30);
        }
      } catch (e) {
        if (!stopped) setError((e as Error).message);
        return retry();
      }
      if (stopped) return;
      socket = new WebSocket(`${WS_URL}?matchId=${encodeURIComponent(matchId)}&since=${since}`);
      socket.onopen = () => { delay = 1000; setError(''); setConnected(true); };
      socket.onmessage = (event) => {
        const ball = JSON.parse(event.data) as Ball | ChatMessage | Commentary | Summary;
        if (ball.type === 'summary') return setSummary(ball);
        if (ball.type === 'commentary') {
          return setNotes((old) => {
            const next = { ...old, [ball.seq]: ball.commentary };
            delete next[ball.seq - 60];
            return next;
          });
        }
        if (ball.type === 'chat') {
          setChats((old) => [...old, ball].slice(-50));
          return;
        }
        if (ball.type !== 'ball' || ball.seq <= since!) return;
        since = ball.seq;
        setBalls((old) => [...old, ball].slice(-30));
      };
      socket.onclose = retry;
    }

    connect();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      socket?.close();
    };
  }, [matchId]);

  useEffect(() => {
    if (!balls.length) return;
    try {
      localStorage.setItem(`krikbuzz.score.${matchId}`, JSON.stringify({ match, balls }));
    } catch {
      // Storage full or blocked: offline viewing is optional.
    }
  }, [matchId, match, balls]);

  return { match, balls, notes, summary, chats, connected, error };
}
