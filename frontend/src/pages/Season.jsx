import { memo, useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import { Box, Clock, Trophy } from 'lucide-react';
import MilestoneArtwork from '../components/MilestoneArtwork';
import GoldIcon from '../components/GoldIcon';
import { AuthContext } from '../context/AuthContext';
import { API_URL } from '../config';
import SeasonBoxes from '../components/SeasonBoxes';
import AvatarFrame from '../components/AvatarFrame';
import NameEffectRenderer from '../components/NameEffectRenderer';
import SeasonPassTrack from '../components/SeasonPassTrack';
import SeasonCollectModal from '../components/SeasonCollectModal';
import '../styles/AvatarFrame.css';
import '../styles/NameEffects.css';
import '../styles/TrackHeader.css';
import '../styles/Season.css';

export default function Season() {
  const { user } = useContext(AuthContext);
  const [competitiveData, setCompetitiveData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timeRemaining, setTimeRemaining] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let endDate = null;
    let retryAt = 0;
    let fetching = false;
    let failed = false;

    const updateCountdown = (now) => {
      if (endDate === null) return false;
      const remaining = endDate - now;
      if (remaining <= 0) {
        if (!failed) setTimeRemaining('Resetting...');
        return false;
      }

      const h = Math.floor(remaining / 3600000);
      const m = Math.floor((remaining % 3600000) / 60000);
      const s = Math.floor((remaining % 60000) / 1000);
      setTimeRemaining(`${h}h ${m}m ${s}s`);
      return true;
    };

    const update = async () => {
      const now = Date.now();
      if (updateCountdown(now) || fetching || now < retryAt) return;
      fetching = true;
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
        const res = await fetch(`${API_URL}/competitive/leaderboard`, { signal });
        if (!res.ok) throw new Error('Season status unavailable');
        const data = await res.json();
        if (controller.signal.aborted) return;
        const nextEndDate = Date.parse(data.endDate);
        if (!Number.isFinite(nextEndDate)) throw new Error('Invalid season end date');
        endDate = nextEndDate;
        failed = false;
        updateCountdown(Date.now());
        setCompetitiveData(data);
      } catch {
        if (!controller.signal.aborted) {
          failed = true;
          setTimeRemaining('Season status unavailable. Retrying...');
        }
      } finally {
        fetching = false;
        retryAt = Date.now() + 5000;
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    update();
    const interval = setInterval(update, 1000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  const standings = competitiveData?.leaderboard;
  const myEntry = user && standings?.find(entry => entry.username === user.username);

  return (
    <div className="season-page container">
      <SeasonCollectModal />
      <header className="track-design track-header season-hero">
        <div className="track-copy">
          <div className="track-label">
            <Trophy size={15} aria-hidden="true" />
            Daily rankings{competitiveData && `  /  #${competitiveData.periodNumber}`}
          </div>
          <h1>Competitive Season</h1>
          <div className="season-meta">
            <span className="season-timer" role="timer">
              <Clock size={16} aria-hidden="true" />
              {loading ? 'Loading…' : /^\d/.test(timeRemaining)
                ? <>Resets in <strong>{timeRemaining}</strong></>
                : timeRemaining}
            </span>
            {myEntry && <span className="season-position">Your rank <strong>#{myEntry.rank}</strong></span>}
          </div>
        </div>
        <div className="track-scene"><MilestoneArtwork season /></div>
      </header>

      <div className="season-layout">
        <section className="season-rankings" aria-labelledby="season-rank-title">
          <h2 id="season-rank-title">Rankings</h2>
          <p>Earn XP to climb the leaderboard. The top five win gold at reset.</p>
          {loading ? (
            <div className="season-lb-status" role="status">Loading rankings…</div>
          ) : !standings ? (
            <div className="season-lb-status" role="status">Rankings unavailable. Retrying…</div>
          ) : standings.length ? (
            <Rankings entries={standings} username={user?.username} />
          ) : (
            <div className="season-lb-status"><Trophy size={26} />Earn XP to take first place.</div>
          )}
        </section>

        <SeasonRewards />
      </div>
    </div>
  );
}

// Keep reward dialogs and their pagination independent of countdown ticks.
const SeasonRewards = memo(function SeasonRewards() {
  const { user, updateUser } = useContext(AuthContext);
  const [boxCount, setBoxCount] = useState(1);
  return (
    <aside className="season-rewards" aria-label="Season rewards">
      <section className="season-box-section" aria-labelledby="season-box-title">
        <div className="season-box-heading">
          <h2 id="season-box-title"><Box size={21} aria-hidden="true" />{boxCount > 1 ? 'Season Boxes' : 'Season Box'}</h2>
          {user && (
            <span className="season-balance" title="Your gold balance">
              <GoldIcon size={16} /> {(user.gold ?? 0).toLocaleString()} gold
            </span>
          )}
        </div>
        <SeasonBoxes
          onCountChange={setBoxCount}
          guest={!user}
          userGold={user?.gold ?? 0}
          onGoldChange={(g) => updateUser({ gold: g })}
          onInventoryChange={(inv) => updateUser({ inventory: inv })}
        />
      </section>
      <SeasonPassTrack />
    </aside>
  );
});

function Rankings({ entries, username }) {
  return (
    <table className="season-standings" aria-labelledby="season-rank-title">
      <thead>
        <tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">XP</th><th scope="col">Reward</th></tr>
      </thead>
      <tbody>
        {entries.map(entry => (
          <tr key={entry.rank} className={entry.username === username ? 'season-current' : undefined}>
            <td><span className={`season-place place-${entry.rank}`}>{entry.rank}</span></td>
            <th scope="row">
              <div className="season-player">
                <AvatarFrame frame={entry.activeFrame} size={36} />
                <div className="season-player-info">
                  <NameEffectRenderer effect={entry.activeNameEffect}>
                    <Link to={`/profile/${entry.username}`} className="season-player-name" title={entry.username}>
                      {entry.username}
                    </Link>
                  </NameEffectRenderer>
                  <span className="season-player-level">
                    Level {entry.level}{entry.username === username && ' · You'}
                  </span>
                </div>
              </div>
            </th>
            <td>{entry.xpEarned.toLocaleString()}</td>
            <td><span className="season-prize"><GoldIcon size={15} />{entry.goldReward}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
