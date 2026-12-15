import { useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Bookmark, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Circle, CircleDashed, FlaskConical, ListChecks, ListFilter, Rows2, Rows3, Search, Shuffle, X, Zap } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import LoginRequired from './LoginRequired';
import NetworkLabLoading from './NetworkLabLoading';
import NetworkLabDashboard from './NetworkLabDashboard';
import NetworkLabIllustration from './NetworkLabIllustration';
import { StartingTopology } from './NetworkProblemPreview';
import { NetworkCourseLink } from '../pages/NetworkCourse';
import { networkRequest } from '../services/networkProblems';
import { filterNetworkProblems, recommendedNetworkProblem } from '../utils/networkProblemCatalog';
import '../styles/NetworkProblemCatalog.css';

const PAGE_SIZE = 10;
const defaults = { search: '', status: 'all', difficulty: 'all', topic: 'all', sort: 'recommended', page: '1', view: 'detailed' };
const levels = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const statuses = { all: 'All labs', started: 'In progress', unsolved: 'To do', solved: 'Completed', saved: 'Saved' };
const sorts = { recommended: 'Recommended', recent: 'Recently opened', difficulty: 'Difficulty', xp: 'Highest XP' };

function LabLink({ problem, children, ...props }) {
  const { search } = useLocation();
  return <Link {...props} to={`/network-lab/problems/${problem._id}`} state={{ catalogSearch: search }}>{children}</Link>;
}

function FeaturedLab({ lab }) {
  const resume = lab.lastOpenedAt && !lab.solved;
  return <LabLink problem={lab} className="npc-feature">
    <NetworkLabIllustration />
    <div className="npc-feature-copy">
      <span className="npc-kicker">{resume ? 'Pick up where you left off' : lab.solved ? 'Practice again' : 'Recommended next'}</span>
      <h2>{lab.title}</h2>
      <div className="npc-feature-meta">{levels[lab.difficulty]}<i />{lab.objectiveCount} {lab.objectiveCount === 1 ? 'objective' : 'objectives'}<i />{lab.xp} XP</div>
      <span className="npc-feature-action">{resume ? 'Resume lab' : lab.solved ? 'Review lab' : 'Start lab'}<ArrowRight size={16} /></span>
    </div>
  </LabLink>;
}

function Preview({ lab }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    networkRequest(`/${lab._id}/preview`, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setDetail(value);
    }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [lab._id]);

  return <div className="npc-preview">
    <div>
      <p>{lab.summary}</p>
      {detail && <ul>{detail.objectives.map(goal => <li key={goal.id}>{goal.label}</li>)}</ul>}
      {error && <p role="alert">Preview unavailable. {error}</p>}
      <LabLink className="npc-text-link" problem={lab}>Open lab <ArrowRight size={14} /></LabLink>
    </div>
    {detail ? <figure>
      <StartingTopology problem={{ ...detail, title: lab.title }} />
      <figcaption>Starting topology · {detail.permissions.cables ? 'Editable connections' : 'Preset connections'}</figcaption>
    </figure> : !error && <span role="status">Loading topology…</span>}
  </div>;
}

function LabRow({ lab, number, saved, onSave, expanded, onExpand }) {
  const started = !lab.solved && lab.lastOpenedAt;
  const Status = lab.solved ? CheckCircle2 : started ? CircleDashed : Circle;
  const status = lab.solved ? 'Completed' : started ? 'In progress' : 'To do';
  return <li className={expanded ? 'is-open' : ''}>
    <div className="npc-row">
      <LabLink problem={lab} className="npc-lab-link">
        <span className={`npc-status${lab.solved ? ' is-done' : started ? ' is-started' : ''}`} title={status}>
          <Status size={17} aria-label={status} />
          {String(number).padStart(2, '0')}
        </span>
        <div className="npc-lab-name">
          <h3>{!lab.published && <em>Draft</em>}{lab.title}</h3>
          {!!lab.tags?.length && <span className="npc-tags">{lab.tags.join('   /   ')}</span>}
        </div>
        <span className={`npc-level ${lab.difficulty}`}><i /><i /><i />{levels[lab.difficulty]}</span>
        <span className="npc-goals" title={`${lab.objectiveCount} objectives`}><ListChecks size={15} />{lab.objectiveCount}</span>
        <span className="npc-xp">{lab.xp} XP</span>
      </LabLink>
      <button type="button" className="npc-icon npc-bookmark" aria-label={`Save ${lab.title} on this browser`} aria-pressed={saved}
        title={saved ? 'Remove from saved labs' : 'Save on this browser'} onClick={onSave}><Bookmark size={16} fill={saved ? 'currentColor' : 'none'} /></button>
      <button type="button" className="npc-icon" aria-label={`Preview ${lab.title}`} title="Preview objectives and starting topology" aria-expanded={expanded} onClick={onExpand}><ChevronDown size={16} /></button>
    </div>
    {expanded && <Preview lab={lab} />}
  </li>;
}

function LabProgress({ published, selectLevel, selected }) {
  const completed = published.filter(lab => lab.solved).length;
  const xp = published.reduce((total, lab) => total + (lab.solved ? 0 : lab.xp), 0);
  return <section className="npc-progress">
    <h2>Your progress <span>{published.length ? Math.round(completed / published.length * 100) : 0}%</span></h2>
    <div className="npc-total"><strong>{completed}</strong><span>/ {published.length} labs completed</span></div>
    {Object.entries(levels).map(([level, label]) => {
      const labs = published.filter(lab => lab.difficulty === level);
      const solved = labs.filter(lab => lab.solved).length;
      return <button key={level} type="button" className={`npc-breakdown ${level}`} aria-pressed={selected === level} title={`Filter by ${label}`} onClick={() => selectLevel(selected === level ? 'all' : level)}>
        {label}<progress max={labs.length || 1} value={solved} aria-label={label} /><span>{solved} / {labs.length}</span>
      </button>;
    })}
    <p><Zap size={14} />{xp ? `${xp.toLocaleString('en')} XP available` : published.length ? 'All labs completed' : 'No published labs yet'}</p>
  </section>;
}

function SelectFilter({ label, value, options, onChange }) {
  return <label className="npc-select">
    <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
      {Object.entries(options).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
    <ChevronDown size={13} />
  </label>;
}

function readSaved(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) return new Set(saved);
  } catch { /* Storage may be disabled. */ }
  return new Set();
}

export default function NetworkProblemCatalog() {
  const { user } = useContext(AuthContext);
  if (!user) return <LoginRequired icon={FlaskConical} title="Network Lab problems" description="Sign in to solve practical networking problems and save your progress." />;
  const userKey = user.id || user._id || user.username;
  return <Catalog key={userKey} storageKey={`network-lab:saved:${userKey}`} />;
}

function Catalog({ storageKey }) {
  const [data, setData] = useState(null);
  const [retry, setRetry] = useState(0);
  const [saved, setSaved] = useState(() => readSaved(storageKey));
  const [storageError, setStorageError] = useState(false);
  const [preview, setPreview] = useState(null);
  const [params, setParams] = useSearchParams();
  const search = useRef(null), toolbar = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    networkRequest('', { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(error => {
      if (!controller.signal.aborted) setData({ error: error.message });
    });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    const focusSearch = event => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, textarea, select, [contenteditable], dialog') || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      search.current?.focus();
    };
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, []);

  if (!data) return <NetworkLabLoading view="catalog" />;
  if (data.error) return <div className="nlp-page npc-page"><div className="npc-empty" role="alert">
    <h2>Unable to load labs</h2><p>{data.error}</p>
    <button type="button" className="nlp-button" onClick={() => { setData(null); setRetry(value => value + 1); }}>Try again</button>
  </div></div>;

  const { problems } = data;
  const published = problems.filter(lab => lab.published);
  const topics = [...new Set(problems.flatMap(lab => lab.tags || []))].sort((a, b) => a.localeCompare(b));
  const filters = { ...defaults, ...Object.fromEntries(params) };
  const compact = filters.view === 'compact';
  const matches = filterNetworkProblems(problems, { ...filters, status: 'all' });
  const groups = {
    all: matches, started: matches.filter(lab => lab.lastOpenedAt && !lab.solved),
    unsolved: matches.filter(lab => !lab.solved), solved: matches.filter(lab => lab.solved),
    saved: matches.filter(lab => saved.has(lab._id)),
  };
  const visible = Object.hasOwn(groups, filters.status) ? groups[filters.status] : matches;
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const page = Math.max(1, Math.min(Number.parseInt(filters.page, 10) || 1, pageCount));
  const offset = (page - 1) * PAGE_SIZE;
  const pages = [...new Set([1, page - 1, page, page + 1, pageCount])].filter(number => number > 0 && number <= pageCount);
  const last = filterNetworkProblems(published, { status: 'started', sort: 'recent' })[0];
  const featured = last || recommendedNetworkProblem(published) || published[0];
  const numbers = new Map(problems.map((lab, i) => [lab._id, i + 1]));
  const filtered = filters.search || filters.difficulty !== 'all' || filters.topic !== 'all' || filters.status !== 'all' || filters.sort !== 'recommended';

  const update = changes => {
    const next = { ...filters, page: '1', ...changes };
    setParams(Object.keys(defaults).filter(key => next[key] !== defaults[key]).map(key => [key, next[key]]), { replace: true });
    setPreview(null);
  };
  const clear = () => update({ ...defaults, view: filters.view });
  const changePage = value => {
    update({ page: String(value) });
    toolbar.current?.scrollIntoView({ block: 'start' });
  };
  const toggleSave = id => {
    const next = new Set(saved);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSaved(next);
    try { localStorage.setItem(storageKey, JSON.stringify([...next])); setStorageError(false); }
    catch { setStorageError(true); }
  };
  const randomPreview = () => {
    const candidates = visible.filter(lab => lab._id !== preview && lab.published);
    const unsolved = candidates.filter(lab => !lab.solved);
    const pool = unsolved.length ? unsolved : candidates;
    if (!pool.length) return;
    const lab = pool[Math.floor(Math.random() * pool.length)];
    update({ page: String(Math.floor(visible.indexOf(lab) / PAGE_SIZE) + 1) });
    setPreview(lab._id);
    requestAnimationFrame(() => toolbar.current?.querySelector('[aria-expanded="true"]')?.focus());
  };

  return <div className="nlp-page npc-page">
    <header className="npc-header">
      <h1>Network Lab</h1>
      <Link className="npc-sandbox" to="/network-lab"><FlaskConical size={16} />Open sandbox <ArrowUpRight size={15} /></Link>
    </header>
    <div className="npc-layout">
      <main className="npc-main" aria-label="Network practice catalog">
        {featured && <FeaturedLab lab={featured} />}
        <div ref={toolbar} className="npc-browser">
          <div className="npc-tabs" role="group" aria-label="Lab status">
            {Object.entries(statuses).map(([id, label]) => <button key={id} type="button" aria-pressed={filters.status === id} onClick={() => update({ status: id })}>
              {id === 'saved' && <Bookmark size={14} />}{label} <span>{groups[id].length}</span>
            </button>)}
          </div>
          <div className="npc-toolbar">
            <label className="npc-search"><Search size={16} />
              <input ref={search} aria-label="Search labs" aria-keyshortcuts="/" placeholder="Search labs or topics" value={filters.search} onChange={event => update({ search: event.target.value })} />
              {filters.search ? <button type="button" aria-label="Clear search" onClick={() => update({ search: '' })}><X size={14} /></button> : <kbd>/</kbd>}
            </label>
            <SelectFilter label="Difficulty" value={filters.difficulty} options={{ all: 'All levels', ...levels }} onChange={difficulty => update({ difficulty })} />
            <SelectFilter label="Topic" value={filters.topic} options={{ all: 'All topics', ...Object.fromEntries(topics.map(tag => [tag, tag])) }} onChange={topic => update({ topic })} />
            <SelectFilter label="Sort labs" value={filters.sort} options={sorts} onChange={sort => update({ sort })} />
            <button type="button" className="npc-icon" aria-label="Preview a random matching lab" title="Preview a random matching lab" disabled={!visible.some(lab => lab.published && lab._id !== preview)} onClick={randomPreview}><Shuffle size={16} /></button>
            <button type="button" className="npc-icon" aria-label="Compact view" title={compact ? 'Detailed view' : 'Compact view'} aria-pressed={compact} onClick={() => update({ view: compact ? 'detailed' : 'compact', page: String(page) })}>
              {compact ? <Rows2 size={16} /> : <Rows3 size={16} />}
            </button>
          </div>
          {storageError && <p role="status">Browser storage unavailable. Bookmarks will only last until you leave this page.</p>}
          {filtered && <div className="npc-filter-summary"><span role="status"><ListFilter size={14} />{visible.length} matching {visible.length === 1 ? 'lab' : 'labs'}</span><button type="button" onClick={clear}>Clear filters <X size={13} /></button></div>}
          {!visible.length ? <div className="npc-empty">
            <h2>{!problems.length ? 'No labs available yet' : filters.status === 'saved' ? 'No saved labs here' : 'No matching labs'}</h2>
            <p>{!problems.length ? 'Try building a network in the sandbox.' : filters.status === 'saved' ? 'Use the bookmark next to a lab to save it on this browser.' : 'Try a different topic or clear your filters.'}</p>
          </div> : <>
            <ul className={`npc-list${compact ? ' is-compact' : ''}`}>
              {visible.slice(offset, offset + PAGE_SIZE).map(lab => <LabRow key={lab._id} lab={lab} number={numbers.get(lab._id)}
                saved={saved.has(lab._id)} onSave={() => toggleSave(lab._id)} expanded={preview === lab._id} onExpand={() => setPreview(preview === lab._id ? null : lab._id)} />)}
            </ul>
            <div className="nlp-pagination">
              <span className="nlp-pagination-summary" role="status">Showing {offset + 1}–{Math.min(offset + PAGE_SIZE, visible.length)} of {visible.length}</span>
              {pageCount > 1 && <nav aria-label="Network problem pages">
                <button type="button" onClick={() => changePage(page - 1)} disabled={page === 1} aria-label="Previous page"><ChevronLeft size={15} /></button>
                {pages.map((number, index) => <span className="nlp-page-number-group" key={number}>
                  {index > 0 && number - pages[index - 1] > 1 && <span className="nlp-page-ellipsis">…</span>}
                  <button type="button" aria-label={`Page ${number}`} aria-current={page === number ? 'page' : undefined} onClick={() => changePage(number)}>{number}</button>
                </span>)}
                <button type="button" onClick={() => changePage(page + 1)} disabled={page === pageCount} aria-label="Next page"><ChevronRight size={15} /></button>
              </nav>}
            </div>
          </>}
        </div>
      </main>
      <aside className="npc-activity" aria-label="Progress and daily activity">
        <LabProgress published={published} selected={filters.difficulty} selectLevel={difficulty => update({ difficulty })} />
        <NetworkLabDashboard />
        <NetworkCourseLink />
      </aside>
    </div>
  </div>;
}
