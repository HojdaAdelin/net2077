import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Trophy, Zap } from 'lucide-react';
import { networkRequest } from '../services/networkProblems';

function Countdown({ deadline }) {
  const [remaining, setRemaining] = useState(() => Math.max(0, deadline - Date.now()));
  useEffect(() => {
    const tick = () => setRemaining(Math.max(0, deadline - Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);
  const minutes = Math.ceil(remaining / 60000);
  return <span title="Resets at 20:00 Romania time">
    {minutes ? `Resets in ${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m` : 'Resetting…'}
  </span>;
}

function Leaderboard({ leaderboard }) {
  return <>
    {leaderboard.top.length ? <ol className="npc-leaders">
      {leaderboard.top.map(player => <li key={player.username} className={player.you ? 'is-you' : undefined}>
        <span className="npc-leader-rank">#{player.rank}</span>
        <Link to={`/profile/${encodeURIComponent(player.username)}`}>{player.username}</Link>
        <span className="npc-leader-score" aria-label={`${player.solved} labs completed`}>{player.solved}</span>
      </li>)}
    </ol> : <p className="npc-dashboard-message">No labs completed yet.</p>}
    <div className="npc-dashboard-footer npc-your-rank">
      <strong>Your rank</strong><span>{leaderboard.rank === null ? 'Unranked' : `#${leaderboard.rank} · ${leaderboard.solved} ${leaderboard.solved === 1 ? 'lab' : 'labs'}`}</span>
    </div>
  </>;
}

export default function NetworkLabDashboard() {
  const [state, setState] = useState({});
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let request;
    let timer;
    async function load() {
      request?.abort();
      window.clearTimeout(timer);
      const controller = new AbortController();
      request = controller;
      try {
        const data = await networkRequest('/dashboard', { signal: controller.signal });
        if (controller.signal.aborted) return;
        const duration = Date.parse(data.daily.resetAt) - Date.parse(data.daily.serverTime);
        const deadline = Date.now() + duration;
        setState({ data, deadline });
        timer = window.setTimeout(load, Math.max(500, duration + 300));
      } catch {
        if (!controller.signal.aborted) setState({ error: true });
      }
    }
    function refreshOnFocus() {
      if (document.visibilityState === 'visible') load();
    }
    load();
    document.addEventListener('visibilitychange', refreshOnFocus);
    return () => {
      request?.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshOnFocus);
    };
  }, [retry]);

  const { data, deadline, error } = state;
  if (!data) return <section className="npc-daily-summary" role="status">
    {error ? <>Could not load daily activity. <button className="npc-text-link" type="button" onClick={() => { setState({}); setRetry(value => value + 1); }}>Try again</button></> : 'Loading daily activity…'}
  </section>;
  const { daily, leaderboard } = data;
  return <>
    <section className="npc-daily-summary">
      <h2><CalendarClock size={17} />Daily challenge</h2>
      <div className="npc-daily-details"><Countdown deadline={deadline} /> <span>{daily.points} {daily.points === 1 ? 'point' : 'points'}</span></div>
      <ul className="npc-task-list">
        {daily.tasks.map(task => <li key={task.metric}>
          <div>{task.progress === task.target && <CheckCircle2 size={15} aria-label="Completed" />}{task.label}<span>{task.progress}/{task.target}</span></div>
          <progress value={task.progress} max={task.target} aria-label={task.label} />
        </li>)}
      </ul>
      <p className="npc-daily-reward"><Zap size={14} />+{daily.rewardXp} XP · +1 point {daily.completed && 'earned'}</p>
    </section>
    <section className="npc-leaderboard">
      <h2><Trophy size={17} />Leaderboard <span>Labs solved</span></h2>
      <Leaderboard leaderboard={leaderboard} />
    </section>
  </>;
}
