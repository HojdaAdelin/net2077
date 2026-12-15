import { useState } from 'react';
import { API_URL } from '../config';
import AvatarFrame from './AvatarFrame';
import ProgressAchievements from './ProgressAchievements';

export default function ProgressProfile({ username, progress, onChange }) {
  const [achievementSummary, setAchievementSummary] = useState(null);
  const [frameChanging, setFrameChanging] = useState(false);
  const [effectChanging, setEffectChanging] = useState(false);
  const [error, setError] = useState('');
  const activeFrame = progress.frames?.active;
  const activeNameEffect = progress.nameEffects?.active;

  const handleSetFrame = async (frameKey) => {
    if (frameChanging) return;
    setFrameChanging(true);
    setError('');
    try {
      const resp = await fetch(`${API_URL}/season-box/frame`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ frame: frameKey }),
      });
      const data = await resp.json();
      if (!data.success) throw new Error();
      onChange({ frames: data.frames });
    } catch {
      setError('Could not save your avatar frame. Try again.');
    } finally {
      setFrameChanging(false);
    }
  };

  const handleSetNameEffect = async (effectKey) => {
    if (effectChanging) return;
    setEffectChanging(true);
    setError('');
    try {
      const resp = await fetch(`${API_URL}/season-box/name-effect`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ effect: effectKey }),
      });
      const data = await resp.json();
      if (!data.success) throw new Error();
      onChange({ nameEffects: data.nameEffects });
    } catch {
      setError('Could not save your name effect. Try again.');
    } finally {
      setEffectChanging(false);
    }
  };

  return (
    <section id="progress-profile" aria-label="Profile">
      <div className="report-heading">
        <h2>Profile &amp; achievements</h2>
        {achievementSummary && <span>{achievementSummary.unlocked} / {achievementSummary.total} unlocked</span>}
      </div>
      {error && <p className="report-error" role="alert">{error}</p>}
      <div className="progress-customization">
        <div className="frame-selector-card">
          <div className="frame-selector-header">
            <span className="frame-selector-title">Avatar Frame</span>
            {activeFrame && (
              <button
                className="frame-selector-remove"
                onClick={() => handleSetFrame(null)}
                disabled={frameChanging}
              >
                Remove
              </button>
            )}
          </div>
          <div className="frame-selector-list">
            <button
              className={`frame-selector-item ${!activeFrame ? 'active' : ''}`}
              aria-pressed={!activeFrame}
              onClick={() => handleSetFrame(null)}
              disabled={frameChanging}
              title="No frame"
            >
              <AvatarFrame frame={null} size={56} />
              <span className="frame-selector-label">None</span>
            </button>
            {(progress.frames?.owned || []).map((fk) => (
              <button
                key={fk}
                className={`frame-selector-item ${activeFrame === fk ? 'active' : ''}`}
                aria-pressed={activeFrame === fk}
                onClick={() => handleSetFrame(fk)}
                disabled={frameChanging}
                title={fk}
              >
                <AvatarFrame frame={fk} size={56} />
                <span className="frame-selector-label">
                  {fk.replace('-season', ' S')}
                </span>
              </button>
            ))}
          </div>
          {!progress.frames?.owned?.length && <p className="progress-profile-empty">Your unlocked avatar frames will appear here.</p>}
        </div>
        <div className="frame-selector-card">
          <div className="frame-selector-header">
            <span className="frame-selector-title">Name Effect</span>
            {activeNameEffect && (
              <button
                className="frame-selector-remove"
                onClick={() => handleSetNameEffect(null)}
                disabled={effectChanging}
              >
                Remove
              </button>
            )}
          </div>
          <div className="frame-selector-list">
            <button
              className={`frame-selector-item ${!activeNameEffect ? 'active' : ''}`}
              aria-pressed={!activeNameEffect}
              onClick={() => handleSetNameEffect(null)}
              disabled={effectChanging}
              title="No effect"
            >
              <div className="ne-preview-wrap ne-preview-none">
                <span className="ne-preview-text">Aa</span>
              </div>
              <span className="frame-selector-label">None</span>
            </button>
            {(progress.nameEffects?.owned || []).map((ek) => (
              <button
                key={ek}
                className={`frame-selector-item ${activeNameEffect === ek ? 'active' : ''}`}
                aria-pressed={activeNameEffect === ek}
                onClick={() => handleSetNameEffect(ek)}
                disabled={effectChanging}
                title={ek}
              >
                <div className="ne-preview-wrap">
                  <span className={`ne-preview-text name-effect-${ek}`}>Aa</span>
                </div>
                <span className="frame-selector-label">
                  {ek.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                </span>
              </button>
            ))}
          </div>
          {!progress.nameEffects?.owned?.length && <p className="progress-profile-empty">Your unlocked name effects will appear here.</p>}
        </div>
      </div>
      <ProgressAchievements username={username} onSummaryChange={setAchievementSummary} />
    </section>
  );
}
