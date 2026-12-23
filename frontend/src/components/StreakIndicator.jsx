import { Flame, Trophy } from 'lucide-react';
import '../styles/StreakIndicator.css';

function days(count) {
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}

export default function StreakIndicator({ streak, isOpen, onToggle }) {
  const { current = 0, max = 0, isActive = false } = streak || {};
  const label = current > 0 && !isActive ? 'Last streak' : 'Current streak';
  const summary = `${label}, ${days(current)}`;

  return (
    <div className="streak-indicator nav-tool">
      <button
        className={`streak-button${isActive ? ' active' : ''}`}
        type="button" onClick={onToggle} aria-expanded={isOpen}
        aria-controls={isOpen ? 'nav-streak' : undefined}
        aria-label={summary} title={summary}
      >
        <Flame size={16} aria-hidden="true" />
        <span className="streak-count">{current}</span>
      </button>

      {isOpen && (
        <div className="nav-panel streak-dropdown" id="nav-streak">
          <div className="streak-card-stat">
            <Flame size={17} className={isActive ? 'streak-card-flame active' : ''} aria-hidden="true" />
            {label}
            <strong>{days(current)}</strong>
          </div>
          <div className="streak-card-stat">
            <Trophy size={17} aria-hidden="true" />
            Personal best
            <strong>{days(max)}</strong>
          </div>
          <p>
            {isActive
              ? 'Solve a new problem each day to keep your streak going.'
              : 'Solve a new problem today to start a streak.'}
          </p>
        </div>
      )}
    </div>
  );
}
