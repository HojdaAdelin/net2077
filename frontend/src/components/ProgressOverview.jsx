import { Link } from 'react-router-dom';
import { ArrowUpRight, Bug, CheckCircle, Cpu, Flame, Gift, Globe, Monitor, Network, Pencil, Terminal } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import DailyActivityChart from './DailyActivityChart';
import '../styles/ProgressOverview.css';

const GOALS = { acadnet: 'Acadnet Prep', linux: 'Linux', networking: 'Networking', all: 'All categories' };
const LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', expert: 'Expert' };
const STREAK_GOLD = { 7: 40, 14: 100, 30: 225 };

function Categories({ progress }) {
  const { t } = useLanguage();
  const categories = [
    { name: 'Linux', Icon: Monitor, count: progress.solvedByTag?.LINUX, color: '#dfa13f', path: '/linux' },
    { name: 'Network', Icon: Globe, count: progress.solvedByTag?.NETWORK, color: '#639ae8', path: '/network' },
    { name: 'Network Lab', Icon: Network, count: progress.networkLabStats?.solved, color: '#22b8a5', path: '/network-lab/problems' },
    { name: 'Terminal', Icon: Terminal, count: progress.terminalStats?.solved, color: '#62b779', path: '/terminal' },
    { name: 'Arduino', Icon: Cpu, count: progress.solvedByTag?.ARDUINO, color: '#ca71a8', path: '/linux' },
    { name: 'IS/Debug', Icon: Bug, count: progress.isStats?.solved, color: '#9986ea', path: '/is' },
  ];

  return (
    <section id="progress-categories" aria-labelledby="breakdown-title">
      <div className="report-heading">
        <h2 id="breakdown-title">{t('progress.progressByCategory')}</h2>
      </div>
      <div className="report-total">
        <strong>{progress.solvedCount.toLocaleString()}</strong> solved in total
      </div>
      <div className="category-distribution" aria-hidden="true">
        {categories.filter(row => row.count > 0).map(({ name, color, count }) => (
          <span key={name} style={{ backgroundColor: color, flex: count }} />
        ))}
      </div>
      <ul className="category-ledger">
        {categories.map(({ name, Icon, count = 0, color, path }) => (
          <li key={name}>
            <Link to={path} style={{ '--category-color': color }}>
              <Icon size={17} aria-hidden="true" />
              <span>{name}</span>
              <strong>{count.toLocaleString()}</strong>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Goals({ progress, onClaim, claiming }) {
  const { onboarding, streak } = progress;
  const current = streak?.current || 0;
  const goal = onboarding?.streakGoal;
  const remaining = goal - current;
  const completed = onboarding?.completed;

  return (
    <section className="report-goals" aria-label="Learning goals">
      <div>
        <h2>{completed ? 'Learning profile' : 'Set your goals'}</h2>
        <p>{completed
          ? `${GOALS[onboarding.goal] || 'No goal set'} · ${LEVELS[onboarding.level] || 'No level set'}`
          : 'Choose your focus, experience level and streak goal.'}</p>
      </div>
      {completed && (
        <div className="report-streak">
          <h3><Flame size={18} aria-hidden="true" /> Streak goal
            {goal > 0 && <span>{current} / {goal} days</span>}
          </h3>
          {goal > 0 ? (
            <>
              <div className="streak-steps" aria-hidden="true">
                {Array.from({ length: goal }, (_, i) => <span key={i} className={i < current ? 'complete' : ''} />)}
              </div>
              <div className="streak-reward">
                {onboarding.streakRewardClaimed
                  ? <span><CheckCircle size={14} /> Reward claimed</span>
                  : remaining > 0
                    ? <>{remaining} {remaining === 1 ? 'day' : 'days'} to go · {STREAK_GOLD[goal]} gold reward</>
                    : <button onClick={onClaim} disabled={claiming}>
                        <Gift size={15} />{claiming ? 'Claiming…' : `Claim ${STREAK_GOLD[goal]} gold`}
                      </button>}
              </div>
            </>
          ) : <p>No streak goal set. <Link to="/onboarding">Set one</Link></p>}
        </div>
      )}
      <Link to="/onboarding" className="report-action">
        <Pencil size={14} /> {completed ? 'Edit profile' : 'Complete profile'}
      </Link>
    </section>
  );
}

export default function ProgressOverview({ progress, ...rewardProps }) {
  return (
    <div id="progress-general">
      <div className="report-columns">
        <section id="progress-activity" aria-labelledby="daily-activity-title">
          <DailyActivityChart data={progress.dailyActivity} />
        </section>
        <Categories progress={progress} />
      </div>
      <Goals progress={progress} {...rewardProps} />
    </div>
  );
}
