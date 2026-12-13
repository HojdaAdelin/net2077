import { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import { Zap, Clock } from 'lucide-react';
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
import '../styles/Season.css';

export default function Season() {
  const { user, updateUser } = useContext(AuthContext);
  const [boxCount, setBoxCount] = useState(1);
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

  return (
    <div className="season-page">
      <SeasonCollectModal />
      <div className="container">

        {/* Season header card */}
        <div className="season-header-card">
          <div className="season-header-left">
            <div className="season-header-title">
              <Zap size={20} className="season-header-icon" />
              <span>Competitive Season</span>
            </div>
            
          </div>
          <div className="season-header-right">
            <div className="season-timer">
              <Clock size={15} />
              <span>{loading ? 'Loading...' : timeRemaining}</span>
            </div>
          </div>
        </div>

        {/* Main content: SeasonBox left, Leaderboard right */}
        <div className={`season-main-card${boxCount > 1 ? ' season-main-card--multiple' : ''}`}>
          {/* Season Box */}
          <div className="season-box-section">
            <h3 className="season-section-title">Season Box</h3>
            {user ? (
              <SeasonBoxes
                onCountChange={setBoxCount}
                userGold={user.gold ?? 0}
                onGoldChange={(g) => updateUser({ gold: g })}
                onInventoryChange={(inv) => updateUser({ inventory: inv })}
              />
            ) : (
              <div className="season-login-prompt">
                <p>Log in to open Season Boxes</p>
                <Link to="/login" className="btn btn-primary">Login</Link>
              </div>
            )}
          </div>

          {/* Competitive Leaderboard */}
          <div className="season-leaderboard-section">
            <h3 className="season-section-title">Rankings</h3>
            {loading ? (
              <div className="season-loading">
                <div className="loading-spinner" />
              </div>
            ) : competitiveData ? (
              <div className="season-lb-list">
                {competitiveData.leaderboard.length === 0 ? (
                  <div className="season-lb-empty">
                    <Zap size={40} />
                    <p>No competitors yet. Be the first!</p>
                  </div>
                ) : (
                  competitiveData.leaderboard.map((entry) => (
                    <div key={entry.rank} className={`season-lb-item rank-${entry.rank}`}>
                      <div className="season-lb-rank" aria-label={`Rank ${entry.rank}`}>
                        <span className="season-lb-num">{entry.rank}</span>
                        {entry.rank <= 3 && <span className="season-lb-finish" aria-hidden="true">
                          {Array.from({ length: 4 - entry.rank }, (_, index) => <i key={index} />)}
                        </span>}
                      </div>
                      <AvatarFrame frame={entry.activeFrame} size={32} />
                      <div className="season-lb-user">
                        <span className="season-lb-name-wrap">
                          <NameEffectRenderer effect={entry.activeNameEffect}>
                            <Link to={`/profile/${entry.username}`} className="season-lb-username">
                              {entry.username}
                            </Link>
                          </NameEffectRenderer>
                        </span>
                        <span className="season-lb-level">Lv. {entry.level}</span>
                      </div>
                      <div className="season-lb-stats">
                        <span className="season-lb-xp">
                          {entry.xpEarned.toLocaleString()} <span className="season-lb-unit">XP</span>
                        </span>
                        <span className="season-lb-gold">
                          <GoldIcon size={13} /> {entry.goldReward}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* Season Pass Track */}
        <SeasonPassTrack />

      </div>
    </div>
  );
}
