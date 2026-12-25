import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { Ball } from './api';

export default function WicketAlerts({ ball }: { ball: Ball }) {
  const [on, setOn] = useState(false);
  const [note, setNote] = useState('');
  const seen = useRef(ball.seq);

  useEffect(() => {
    if (ball.seq <= seen.current) return;
    seen.current = ball.seq;
    if (!on || !ball.wicket) return;
    const title = `Wicket! ${ball.battingTeam} ${ball.score}/${ball.wickets}`;
    const options = { body: `${ball.overs} overs`, tag: 'wicket', icon: '/icon.svg' };
    (async () => {
      try {
        const worker = await navigator.serviceWorker?.getRegistration();
        if (worker) await worker.showNotification(title, options);
        else new Notification(title, options);
      } catch {
        setNote('This browser could not show the alert.');
      }
    })();
  }, [ball, on]);

  async function toggle() {
    setNote('');
    if (on) return setOn(false);
    if (!('Notification' in window)) return setNote('This browser does not support alerts.');
    if ((await Notification.requestPermission()) === 'granted') setOn(true);
    else setNote('Notifications are blocked in your browser settings.');
  }

  return (
    <div className="mb-3">
      <button onClick={toggle} aria-pressed={on} className="flex items-center gap-2 rounded-lg border border-ink/20 px-3 py-2 text-sm font-semibold">
        {on ? <Bell size={16} aria-hidden /> : <BellOff size={16} aria-hidden />}
        Wicket alerts {on ? 'on' : 'off'}
      </button>
      <p role="status" className="text-sm text-cherry">{note}</p>
    </div>
  );
}
