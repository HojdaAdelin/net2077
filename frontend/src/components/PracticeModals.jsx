import { useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { API_URL } from '../config';
import { X, Sparkles, Users } from 'lucide-react';
import '../styles/Grile.css';

export function CategoryLeaderboardModal({ tag, label, color, onClose }) {
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetch(`${API_URL}/leaderboard/category/${tag}`)
      .then(r => r.json())
      .then(data => {
        setLeaderboard(data.leaderboard || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [tag]);

  const initials = (username) => username?.slice(0, 2).toUpperCase() || '??';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="cat-lb-modal" onClick={e => e.stopPropagation()}>
        <div className="cat-lb-header" style={{ '--lb-color': color }}>
          <div className="cat-lb-title">
            <Users size={18} />
            <span>{label} Leaderboard</span>
          </div>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>

        <div className="cat-lb-body">
          {loading ? (
            <div className="cat-lb-loading">Loading...</div>
          ) : leaderboard.length === 0 ? (
            <div className="cat-lb-empty">No data yet. Be the first!</div>
          ) : (
            <div className="cat-lb-list">
              {leaderboard.map((entry) => (
                <div
                  key={entry.username}
                  className="cat-lb-row"
                  onClick={() => { navigate(`/profile/${entry.username}`); onClose(); }}
                >
                  <span className="cat-lb-rank">#{entry.rank}</span>
                  <div className="cat-lb-avatar" style={{ '--lb-color': color }}>
                    {initials(entry.username)}
                  </div>
                  <span className="cat-lb-name">{entry.username}</span>
                  <span className="cat-lb-solved" style={{ color }}>
                    {entry.solved} solved
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function QuizModal({ type, onClose, user, preSelectedCategory = '' }) {
  const [selectedMode, setSelectedMode] = useState('');
  const [selectedTag, setSelectedTag] = useState(preSelectedCategory || (type === 'acadnet' ? 'ACADNET' : '') || ((type === 'basic' || type === 'daily') ? 'LINUX' : ''));
  const [selectedChapters, setSelectedChapters] = useState([]);
  const [includeAcadnet, setIncludeAcadnet] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState('');
  const [modeAttention, setModeAttention] = useState(0);
  const modeSectionRef = useRef(null);
  const navigate = useNavigate();

  const availableTags = [
    { id: 'LINUX', label: 'Linux', color: '#f59e0b', icon: '🐧', desc: 'System administration & commands' },
    { id: 'NETWORK', label: 'Network', color: '#3b82f6', icon: '🌐', desc: 'Networking protocols & security' },
    { id: 'ARDUINO', label: 'Arduino', color: '#ec4899', icon: '💻', desc: 'Arduino & embedded systems' },
    { id: 'ACADNET', label: 'AcadNet', color: '#8b5cf6', desc: 'All AcadNet competition questions' }
  ];

  const chapterTags = [
    { id: 'CHAPTER3', label: 'Chapter 1 - Packages' },
    { id: 'CHAPTER4', label: 'Chapter 2 - Processes' },
    { id: 'CHAPTER5', label: 'Chapter 3 - Users' },
    { id: 'CHAPTER6', label: 'Chapter 4 - Dev' },
    { id: 'CHAPTER7', label: 'Chapter 5 - CLI' },
    { id: 'CHAPTER8', label: 'Chapter 6 - Hardware' },
    { id: 'CHAPTER9', label: 'Chapter 7 - System' },
    { id: 'CHAPTER10', label: 'Chapter 8 - System storage' },
    { id: 'CHAPTER11', label: 'Chapter 9 - Network' },
    { id: 'CHAPTER12', label: 'Chapter 10 - Security' },
    { id: 'CHAPTER14', label: 'Chapter 11 - VM' },
    { id: 'CHAPTER15', label: 'Chapter 12 - Embedded Systems' }
  ];

  const showChapterFilter = type === 'all' && selectedTag === 'LINUX' && ['unsolved', 'all'].includes(selectedMode);

  const toggleChapter = (chapterId) => {
    setSelectedChapters(prev => 
      prev.includes(chapterId) 
        ? prev.filter(id => id !== chapterId)
        : [...prev, chapterId]
    );
  };

  const isAllModeNoFilter = type === 'all' && selectedMode === 'all' && !selectedTag;
  const isTagRequired = type !== 'basic' && !isAllModeNoFilter;
  const needsTagAttention = isTagRequired && !selectedTag;
  const needsAuth = ['unsolved', 'recommended'].includes(selectedMode) && !user;

  const handleStart = () => {
    // Special handling for daily challenge
    if (type === 'daily') {
      if (!selectedTag) return;
      
      if (selectedTag === 'LINUX') {
        navigate(includeAcadnet ? '/practice/daily/challenge?acadnet=1' : '/practice/daily/challenge');
      } else if (selectedTag === 'NETWORK') {
        navigate('/practice/daily/network');
      } else if (selectedTag === 'ARDUINO') {
        navigate(selectedBoard === 'esp32' ? '/practice/daily/arduino?board=esp32' : '/practice/daily/arduino');
      }
      return;
    }

    // Regular quiz handling
    if (!selectedMode) {
      setModeAttention(previous => previous + 1);
      modeSectionRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' });
      modeSectionRef.current?.querySelector('button')?.focus({ preventScroll: true });
      return;
    }
    if (isTagRequired && !selectedTag) return;
    if (needsAuth) return;

    let finalTag = '';
    if (type === 'basic') {
      finalTag = 'LINUX';
    } else if (selectedTag && selectedTag !== 'ACADNET') {
      // If a tag is selected, always use it (even for "all" mode)
      finalTag = selectedTag;
    }

    const params = new URLSearchParams();
    const quizType = selectedTag === 'ACADNET' ? 'acadnet' : type;
    params.set('type', quizType);
    if (finalTag) {
      params.set('tags', finalTag);
    }
    if (selectedTag === 'ARDUINO' && selectedBoard === 'esp32') params.set('board', 'esp32');
    if (showChapterFilter && selectedChapters.length > 0) {
      params.set('chapters', selectedChapters.join(','));
    }

    navigate(`/practice/${quizType}/${selectedMode}?${params.toString()}`);
  };

  const canStart = type === 'daily' ? selectedTag : (selectedMode && (!isTagRequired || selectedTag) && !needsAuth);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-large" onClick={(e) => e.stopPropagation()}>
        <h2>{type === 'daily' ? 'Choose Daily Challenge Category' : 'Choose Quiz Mode'}</h2>
        <p>{type === 'daily' ? 'Select Linux, Network or Arduino for your daily challenge' : 'Select mode and optionally filter by tags'}</p>
        
        {type !== 'daily' && (
          <div className="modal-section quiz-mode-section" ref={modeSectionRef}>
            {!selectedMode && modeAttention > 0 && <span key={modeAttention} className="quiz-mode-shockwave" aria-hidden="true" />}
            <h3 className="section-title">Quiz Mode</h3>
            <div className="mode-options">
              {user && (
                <button 
                  className={`mode-option ${selectedMode === 'unsolved' ? 'selected' : ''}`}
                  onClick={() => setSelectedMode('unsolved')}
                >
                  <div className="mode-title">Unsolved Questions</div>
                  <div className="mode-desc">Practice questions you haven't answered yet</div>
                </button>
              )}
              
              <button 
                className={`mode-option ${selectedMode === 'all' ? 'selected' : ''}`}
                onClick={() => setSelectedMode('all')}
              >
                <div className="mode-title">All Questions</div>
                <div className="mode-desc">Practice all available questions</div>
              </button>
              
              <button 
                className={`mode-option ${selectedMode === 'random' ? 'selected' : ''}`}
                onClick={() => setSelectedMode('random')}
              >
                <div className="mode-title">Simulation Test</div>
                <div className="mode-desc">Random 50 questions in test mode</div>
              </button>
              <button
                className={`mode-option mode-option--recommended ${selectedMode === 'recommended' ? 'selected' : ''}`}
                onClick={() => setSelectedMode('recommended')}
              >
                <div className="mode-title"><Sparkles size={16} />Recommended questions</div>
                <div className="mode-desc">Up to 50 unsolved questions tailored to your weak chapters, past practice and level</div>
              </button>
            </div>
            
            {needsAuth && (
              <p className="auth-required-message">
                Sign in to track your progress and get personalized questions.
              </p>
            )}
          </div>
        )}

        {type !== 'basic' && type !== 'daily' && (
          <div className="modal-section">
            <h3 className="section-title">
              Select Category {isTagRequired ? '*' : <span className="optional-label">(optional)</span>}
            </h3>
            {isTagRequired ? (
              <p className={`tag-helper ${needsTagAttention ? 'error' : ''}`}>
                Choose a category to continue.
              </p>
            ) : (
              <p className="tag-helper">
                Optional: narrow down to Linux or Network questions.
              </p>
            )}
            <div className="tags-grid">
              {availableTags.filter(tag => type !== 'acadnet' || tag.id !== 'ARDUINO').map(tag => (
                <button
                  key={tag.id}
                  className={`tag-option ${selectedTag === tag.id ? 'selected' : ''}`}
                  onClick={() => { setSelectedTag(tag.id); setSelectedChapters([]); }}
                  style={{
                    '--tag-color': tag.color
                  }}
                >
                  {tag.label}
                </button>
              ))}
            </div>
            {selectedTag === 'ACADNET' && (
              <p className="tag-helper">
                Questions from the{' '}
                <a href="https://acadnet.ro/" target="_blank" rel="noopener noreferrer" className="uso-link">
                  AcadNet Official Website
                </a>.
              </p>
            )}
          </div>
        )}

        {showChapterFilter && (
          <div className="modal-section">
            <h3 className="section-title">
              Chapter <span className="optional-label">(optional)</span>
            </h3>
            <div className="chapter-tags-grid">
              {chapterTags.map(chapter => (
                <button
                  key={chapter.id}
                  className={`chapter-tag ${selectedChapters.includes(chapter.id) ? 'selected' : ''}`}
                  onClick={() => toggleChapter(chapter.id)}
                >
                  {chapter.label}
                </button>
              ))}
            </div>
            <p className="tag-helper">
              {selectedChapters.length === 0 
                ? 'Optional: select one or more chapters to filter questions.'
                : `${selectedChapters.length} chapter${selectedChapters.length > 1 ? 's' : ''} selected`
              }
            </p>
          </div>
        )}

        {type === 'basic' && (
          <div className="modal-section">
            <div className="info-box">
              <strong>Category:</strong> Linux (Basic Commands)
            </div>
          </div>
        )}

        {type === 'daily' && (
          <div className="modal-section">
            <h3 className="section-title">Select Category *</h3>
            <div className="tags-grid">
              {availableTags.slice(0, 3).map(tag => (
                <button
                  key={tag.id}
                  className={`tag-option ${selectedTag === tag.id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedTag(tag.id);
                    if (tag.id !== 'LINUX') setIncludeAcadnet(false);
                  }}
                  style={{
                    '--tag-color': tag.color
                  }}
                >
                  {tag.label}
                </button>
              ))}
            </div>
            <p className="tag-helper">
              Choose Linux, Network or Arduino for your daily challenge.
            </p>
            {selectedTag === 'LINUX' && (
              <div className="acadnet-option">
                <label className="acadnet-toggle">
                  <input
                    type="checkbox"
                    checked={includeAcadnet}
                    onChange={(e) => setIncludeAcadnet(e.target.checked)}
                  />
                  <span>Acadnet</span>
                </label>
                <p className="acadnet-note">Acadnet problems are only in Romanian</p>
              </div>
            )}
          </div>
        )}

        {selectedTag === 'ARDUINO' && (
          <div className="modal-section">
            <h3 className="section-title">Board Type <span className="optional-label">(optional)</span></h3>
            <div className="quiz-board-options">
              <button
                type="button"
                className="quiz-board-option"
                aria-pressed={selectedBoard === 'arduino'}
                onClick={() => setSelectedBoard(previous => previous === 'arduino' ? '' : 'arduino')}
              >
                <img src="/arduino.png" alt="Arduino Uno board" width="300" height="200" />
                <span className="quiz-board-caption"><span>Arduino</span><span className="quiz-board-selection" aria-hidden="true" /></span>
              </button>
              <button
                type="button"
                className="quiz-board-option"
                aria-pressed={selectedBoard === 'esp32'}
                onClick={() => setSelectedBoard(previous => previous === 'esp32' ? '' : 'esp32')}
              >
                <img src="/esp32.png" alt="ESP32 development board" width="300" height="200" />
                <span className="quiz-board-caption"><span>ESP32</span><span className="quiz-board-selection" aria-hidden="true" /></span>
              </button>
            </div>
            <p className="tag-helper">No board selected: all Arduino questions are included.</p>
          </div>
        )}

        <div className="modal-footer">
          {showChapterFilter && (
            <div className="modal-footer-note">
              Chapters inspired from <a href="https://github.com/systems-cs-pub-ro/carte-uso" target="_blank" rel="noopener noreferrer" className="uso-link">USO</a>
            </div>
          )}
          <div className="modal-footer-actions">
            <button 
              onClick={onClose}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button 
              onClick={handleStart}
              className="btn btn-primary"
              disabled={!canStart && (type === 'daily' || Boolean(selectedMode))}
            >
              Start Quiz
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
