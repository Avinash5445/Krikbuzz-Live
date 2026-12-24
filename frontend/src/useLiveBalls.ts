import { useEffect, useState } from 'react';
import { Ball, ChatMessage, getMatches, Match } from './api';

const WS_URL =
  import.meta.env.VITE_WS_URL || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

export function useLiveBalls(matchId: string) {
  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [chats, setChats] = useState<ChatMessage[]>([]);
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
        const ball = JSON.parse(event.data) as Ball | ChatMessage;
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

  return { match, balls, chats, connected, error };
}
