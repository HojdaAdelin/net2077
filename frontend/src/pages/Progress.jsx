import { useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Coins, Flame, Gift, Info, TrendingUp, X } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { getUserProgress, checkPendingRewards, claimLevelRewards } from '../services/api';
import { API_URL } from '../config';
import { useLanguage } from '../context/LanguageContext';
import { xpProgressInLevel } from '../utils/xpUtils.js';
import LevelXpDialog from '../components/LevelXpDialog';
import LoginRequired from '../components/LoginRequired';
import MilestoneArtwork from '../components/MilestoneArtwork';
import ProgressNavigation from '../components/ProgressNavigation';
import ProgressOverview from '../components/ProgressOverview';
import ProgressProfile from '../components/ProgressProfile';
import { LinuxResults, SimulationResults } from '../components/ProgressResults';
import '../styles/AvatarFrame.css';
import '../styles/NameEffects.css';
import '../styles/TrackHeader.css';
import '../styles/Progress.css';

export default function Progress() {
  const { user, updateUser } = useContext(AuthContext);

  if (!user) {
    return (
      <LoginRequired
        icon={TrendingUp}
        title="Progress Tracking Required"
        description="Please login to track your learning progress, view statistics and earn badges."
      />
    );
  }

  return <LearningReport key={user.username} username={user.username} updateUser={updateUser} />;
}

function LearningReport({ username, updateUser }) {
  const { t } = useLanguage();
  const { hash } = useLocation();
  const [progress, setProgress] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [pendingRewards, setPendingRewards] = useState(null);
  const [claiming, setClaiming] = useState(null);
  const [rewardError, setRewardError] = useState('');
  const [rewardDialog, setRewardDialog] = useState(null);
  const [showXpInfo, setShowXpInfo] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadError(false);
    getUserProgress().then(data => {
      if (cancelled) return;
      if (!Number.isFinite(data?.xp) || !Number.isFinite(data?.solvedCount)) setLoadError(true);
      else setProgress(data);
    }).catch(() => { if (!cancelled) setLoadError(true); });
    checkPendingRewards().then(data => {
      if (!cancelled) setPendingRewards(data);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [retry]);

  if (!progress) {
    return (
      <div className="container progress-page">
        {loadError ? (
          <div className="report-error" role="alert">
            Could not load your progress.
            <button type="button" className="report-action" onClick={() => setRetry(value => value + 1)}>Try again</button>
          </div>
        ) : (
          <div className="report-skeleton" role="status" aria-label={t('progress.loading')}>
            <div /><div /><div />
          </div>
        )}
      </div>
    );
  }

  const { currentLevelXp, xpForNextLevel, progressPercent } = xpProgressInLevel(progress.xp);
  const xpToNextLevel = xpForNextLevel - currentLevelXp;
  const hasLinuxOverview = Object.keys(progress.linuxChapterStats?.chapters || {}).length > 0;
  const simulations = progress.simulations || [];
  const streak = progress.streak?.current || 0;
  const sections = ['progress-profile', 'progress-simulations'];
  if (hasLinuxOverview) sections.push('progress-linux');
  const active = sections.includes(hash.slice(1)) ? hash.slice(1) : 'progress-general';

  const claim = async (type) => {
    if (claiming) return;
    setClaiming(type);
    setRewardError('');
    try {
      const result = type === 'level'
        ? await claimLevelRewards()
        : await fetch(`${API_URL}/progress/claim-streak-reward`, {
            method: 'POST', credentials: 'include'
          }).then(response => response.json());
      if (!result.success) {
        setRewardError(result.message || 'Could not claim this reward.');
        return;
      }
      updateUser({ gold: result.newGoldTotal });
      if (type === 'level') {
        setPendingRewards(null);
        setRewardDialog(result);
      } else {
        setProgress(prev => ({ ...prev, onboarding: { ...prev.onboarding, streakRewardClaimed: true } }));
      }
    } catch {
      setRewardError('Could not confirm your reward. Refresh to check your balance.');
    } finally {
      setClaiming(null);
    }
  };

  return (
    <div className="container progress-page">
      <header className="track-design track-header progress-hero">
        <div className="track-copy">
          <div className="track-label"><TrendingUp size={16} aria-hidden="true" /> {t('progress.title')}</div>
          <div className="report-level">
            <h1>Level {progress.level}</h1>
            <button type="button" className="xp-info-btn" aria-label="View level XP requirements"
              aria-haspopup="dialog" aria-expanded={showXpInfo} aria-controls={showXpInfo ? 'level-xp-dialog' : undefined}
              onClick={() => setShowXpInfo(true)} title="How levels work">
              <Info size={18} />
            </button>
          </div>
          <div className="report-highlights">
            <span>{progress.xp.toLocaleString()} total XP</span>
            <span><Flame size={16} aria-hidden="true" />{streak}-day streak</span>
            {pendingRewards?.hasPendingRewards && (
              <button type="button" disabled={!!claiming} onClick={() => claim('level')}>
                <Gift size={15} />
                {claiming === 'level' ? 'Claiming…' : `Claim rewards · ${pendingRewards.pendingLevels} ${pendingRewards.pendingLevels === 1 ? 'level' : 'levels'}`}
              </button>
            )}
          </div>
          <div className="report-xp" role="progressbar" aria-label={`${t('progress.progressToLevel')} ${progress.level + 1}`}
            aria-valuenow={currentLevelXp} aria-valuemax={xpForNextLevel}>
            <span style={{ width: `${progressPercent}%` }} />
          </div>
          <div className="report-level-target">
            <span>{currentLevelXp} / {xpForNextLevel} XP</span>
            <span>{xpToNextLevel} XP to level {progress.level + 1}</span>
          </div>
        </div>
        <div className="track-scene"><MilestoneArtwork /></div>
      </header>

      {showXpInfo && <LevelXpDialog level={progress.level} onClose={() => setShowXpInfo(false)} />}
      <ProgressNavigation active={active} hasLinuxOverview={hasLinuxOverview} simulations={simulations.length} />
      {rewardError && <p className="report-error" role="alert">{rewardError}</p>}
      {active === 'progress-general' && (
        <ProgressOverview progress={progress} onClaim={() => claim('streak')} claiming={!!claiming} />
      )}
      {active === 'progress-linux' && <LinuxResults stats={progress.linuxChapterStats} />}
      {active === 'progress-simulations' && <SimulationResults simulations={simulations} />}
      {active === 'progress-profile' && (
        <ProgressProfile username={username} progress={progress}
          onChange={values => setProgress(prev => ({ ...prev, ...values }))} />
      )}

      {rewardDialog && (
        <div className="reward-dialog-overlay" onClick={() => setRewardDialog(null)}>
          <div className="reward-dialog" role="dialog" aria-label="Level rewards" onClick={(e) => e.stopPropagation()}>
            <button className="reward-dialog-close" aria-label="Close" onClick={() => setRewardDialog(null)}>
              <X size={20} />
            </button>
            <div className="reward-dialog-content">
              <div className="reward-dialog-icon">
                <Gift size={48} />
              </div>
              <h3>Level Rewards Claimed!</h3>
              <div className="reward-dialog-info">
                <div className="reward-amount">
                  <Coins size={32} className="gold-icon" />
                  <span className="gold-value">+{rewardDialog.goldEarned}</span>
                </div>
                <p className="reward-description">
                  Rewards for {rewardDialog.levelsRewarded} level{rewardDialog.levelsRewarded > 1 ? 's' : ''}
                </p>
                <div className="reward-total">
                  Total Gold: <span>{rewardDialog.newGoldTotal}</span>
                </div>
              </div>
              <button className="reward-dialog-btn" onClick={() => setRewardDialog(null)}>
                Got it!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
