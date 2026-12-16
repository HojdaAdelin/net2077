import { useContext, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, CircleDashed, ListChecks, Search, X } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { networkRequest } from '../services/networkProblems';
import { isDialogBackdropClick } from '../utils/dialogBackdrop';
import { lockModalScroll } from '../utils/modalScrollLock';
import { filterNetworkProblems } from '../utils/networkProblemCatalog';
import '../styles/NetworkProblemPicker.css';

export default function NetworkProblemPicker({ onClose }) {
  const { user } = useContext(AuthContext);
  const dialogRef = useRef(null);
  const titleId = useId();
  const [problems, setProblems] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  useEffect(() => {
    const dialog = dialogRef.current;
    const releaseScroll = lockModalScroll();
    dialog.showModal();
    dialog.querySelector('input')?.focus();
    return () => { dialog.close(); releaseScroll(); };
  }, []);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const { signal } = controller;
    networkRequest('', { signal })
      .then(data => { if (!signal.aborted) setProblems(data.problems.filter(lab => lab.published)); })
      .catch(reason => { if (!signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [user, attempt]);

  const labs = filterNetworkProblems(problems || [], { search, status });
  return <dialog ref={dialogRef} className="nl-picker" aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (isDialogBackdropClick(event)) onClose(); }}>
    <header>
      <h2 id={titleId}><ListChecks size={21} />Choose a problem</h2>
      <button type="button" className="nl-icon-button" aria-label="Close problem list" onClick={onClose}><X size={19} /></button>
    </header>
    {!user ? <p>Sign in to open practice labs and save your progress. <Link to="/login">Sign in</Link></p> : <>
      <div className="nl-picker-filters">
        <label className="nl-device-search"><Search size={16} /><input type="search" aria-label="Search problems" value={search}
          placeholder="Search title or topic…" onChange={event => setSearch(event.target.value)} /></label>
        <select value={status} aria-label="Problem status" onChange={event => setStatus(event.target.value)}>
          <option value="all">All problems</option><option value="unsolved">To do</option>
          <option value="started">In progress</option><option value="solved">Completed</option>
        </select>
      </div>
      {error ? <p role="alert">{error} <button type="button" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Retry</button></p>
        : !problems ? <p role="status">Loading problems…</p>
        : !labs.length ? <p role="status">{problems.length ? 'No matching problems. Try another search or filter.' : 'No practice labs have been published yet.'}</p>
        : <ul className="nl-picker-list">{labs.map(lab => {
          const Status = lab.solved ? CheckCircle2 : lab.lastOpenedAt ? CircleDashed : Circle;
          const state = lab.solved ? 'Completed' : lab.lastOpenedAt ? 'In progress' : 'To do';
          return <li key={lab._id}><Link to={`/network-lab/problems/${lab._id}`}>
            <Status size={18} aria-label={state} className={lab.solved ? 'is-solved' : ''} />
            <span><strong>{lab.title}</strong><small>{[lab.difficulty, ...(lab.tags || []).slice(0, 3)].join(' · ')}</small></span>
            <span>{lab.xp} XP</span><ArrowRight size={16} />
          </Link></li>;
        })}</ul>}
      <footer><span role="status">{problems && `${labs.length} of ${problems.length} problems`}</span><Link to="/network-lab/problems">Full catalog <ArrowRight size={14} /></Link></footer>
    </>}
  </dialog>;
}
