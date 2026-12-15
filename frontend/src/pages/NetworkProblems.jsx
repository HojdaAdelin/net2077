import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Network, ArrowLeft, CheckCircle2, Circle, RotateCcw, Zap, Save, Lightbulb, CircleAlert } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import LoginRequired from '../components/LoginRequired';
import NetworkProblemCatalog from '../components/NetworkProblemCatalog';
import NetworkLabLoading from '../components/NetworkLabLoading';
import { NetworkWorkspace } from './NetworkLab';
import { networkRequest } from '../services/networkProblems';
import '../styles/NetworkProblems.css';

export default function NetworkProblems() {
  return <NetworkProblemCatalog />;
}

export function NetworkProblem() {
  const { user, updateUser } = useContext(AuthContext);
  const { problemId } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const catalog = { pathname: '/network-lab/problems', search: state?.catalogSearch || '' };
  const { showConfirm } = useConfirm();
  const [data, setData] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null), [busy, setBusy] = useState(false), [saveStatus, setSaveStatus] = useState('Saved');
  const [resetKey, setResetKey] = useState(0);
  const context = useRef(null), topology = useRef(null), timer = useRef(null), writes = useRef(Promise.resolve()), generation = useRef(0), saved = useRef(''), action = useRef(false);
  const pendingWrites = useRef(0);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    generation.current++; context.current = null; action.current = false; clearTimeout(timer.current); setBusy(false); setLoading(true); setError(''); setResult(null);
    networkRequest(`/${problemId}`, { signal: controller.signal }).then(value => {
      if (controller.signal.aborted) return;
      context.current = { id: problemId, token: value.attempt.token, revision: value.problem.revision };
      topology.current = value.attempt.topology; saved.current = JSON.stringify(value.attempt.topology);
      setData(value); setSaveStatus('Saved');
    }).catch(error => { if (error.name !== 'AbortError') setError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); clearTimeout(timer.current); generation.current++; context.current = null; };
  }, [problemId, user?.id]);

  const save = useCallback(() => {
    const current = context.current, snapshot = topology.current, serial = JSON.stringify(snapshot), version = generation.current;
    if (!current || (saved.current === serial && !pendingWrites.current)) return writes.current.catch(() => {});
    pendingWrites.current++;
    setSaveStatus('Saving…');
    const request = writes.current.catch(() => {}).then(() => networkRequest(`/${current.id}/attempt`, { method: 'PUT', body: { ...current, topology: snapshot } }));
    writes.current = request;
    request.then(() => {
      pendingWrites.current--;
      if (version === generation.current) { saved.current = serial; setSaveStatus(pendingWrites.current ? 'Saving…' : JSON.stringify(topology.current) === serial ? 'Saved' : 'Unsaved changes'); setError(''); }
    }, error => {
      pendingWrites.current--;
      if (version === generation.current) { setSaveStatus('Save failed'); setError(error.message); }
    });
    return request;
  }, []);
  const changed = useCallback(value => {
    topology.current = value;
    clearTimeout(timer.current);
    if (!context.current) return;
    setResult(null);
    if (JSON.stringify(value) === saved.current && !pendingWrites.current) { setSaveStatus('Saved'); return; }
    setSaveStatus('Unsaved changes');
    timer.current = setTimeout(() => { if (!action.current) void save().catch(() => {}); }, 800);
  }, [save]);
  const check = async () => {
    if (!context.current || action.current) return;
    const version = generation.current;
    action.current = true; setBusy(true); setError(''); clearTimeout(timer.current);
    try {
      await writes.current.catch(() => {});
      if (version !== generation.current) return;
      const response = await networkRequest(`/${problemId}/check`, { method: 'POST', body: { ...context.current, topology: topology.current } });
      if (version !== generation.current) return;
      saved.current = JSON.stringify(topology.current); setSaveStatus('Saved'); setResult(response);
      if (response.completed && !response.preview) {
        setData(previous => ({ ...previous, solved: true }));
      }
      if (!response.preview && (response.completed || response.dailyBonusXp > 0)) {
        updateUser({ xp: response.xp, level: response.level, streak: response.streak });
      }
    } catch (error) { if (version === generation.current) setError(error.message); }
    finally { if (version === generation.current) { action.current = false; setBusy(false); } }
  };
  const reset = async () => {
    if (action.current || !await showConfirm({ title: 'Reset this lab?', message: 'Your current configuration will be replaced with the starting topology. Earned XP and completion history will be kept.', confirmText: 'Reset lab' })) return;
    action.current = true; setBusy(true); clearTimeout(timer.current); setError('');
    const version = generation.current;
    try {
      await writes.current.catch(() => {});
      if (version !== generation.current) return;
      const response = await networkRequest(`/${problemId}/reset`, { method: 'POST', body: context.current });
      if (version !== generation.current) return;
      context.current = { ...context.current, token: response.token };
      topology.current = response.topology; saved.current = JSON.stringify(response.topology);
      setData(previous => ({ ...previous, attempt: response })); setResetKey(value => value + 1); setResult(null); setSaveStatus('Saved');
    } catch (error) { if (version === generation.current) setError(error.message); }
    finally { if (version === generation.current) { action.current = false; setBusy(false); } }
  };
  const leave = async () => {
    const version = generation.current;
    clearTimeout(timer.current);
    try { await save(); if (version === generation.current) navigate(catalog); } catch { /* Keep the workspace open so saving can be retried. */ }
  };
  if (!user) return <LoginRequired icon={Network} title="Network Lab problems" description="Sign in to continue this lab and save your progress." />;
  if (loading) return <NetworkLabLoading view="problem" />;
  if (!data || error && !context.current) return <div className="nlp-page"><Link to={catalog} className="nlp-back"><ArrowLeft size={15} />All problems</Link><p className="nlp-error" role="alert">{error || 'Problem not found.'}</p></div>;
  const { problem } = data;
  const passed = result?.objectives.filter(goal => goal.passed).length ?? 0;
  const checkButton = <button type="button" className="nlp-button primary" onClick={check} disabled={busy}>
    <CheckCircle2 size={16} />{busy ? 'Please wait…' : 'Check objectives'}
  </button>;
  const brief = <div className="nlp-mission">
    <div className="nlp-problem-badges">
      <span className={`nlp-difficulty ${problem.difficulty}`}>{problem.difficulty}</span>
      {problem.published ? <span className="nlp-xp"><Zap size={14} />{problem.xp} XP</span> : <span className="nlp-badge">Draft preview · no XP</span>}
      {data.solved && <span className="nlp-completed"><CheckCircle2 size={14} />Completed</span>}
    </div>
    <div className="nlp-instructions">
      <h2>{problem.summary}</h2><p>{problem.description}</p>
      {problem.hints.length > 0 && <details><summary><Lightbulb size={15} />Hints ({problem.hints.length})</summary>
        <ol>{problem.hints.map((hint, index) => <li key={index}>{hint}</li>)}</ol>
      </details>}
    </div>
    <section className="nlp-objectives" aria-label="Objectives">
      <div className="nlp-objectives-heading"><h2>Objectives</h2><span role="status">{result ? `${passed} / ${problem.objectives.length} passed` : problem.objectives.length}</span></div>
      {result?.completed && <div className="nlp-success" role="status"><CheckCircle2 size={20} /><div>
        <strong>{result.preview ? 'Preview completed' : 'Lab completed!'}</strong>
        <p>{result.preview ? 'Publish this problem to enable XP rewards.' : result.alreadySolved ? 'You already earned XP for this lab.' : `+${result.xpGained} XP earned. Season progress updated.`}</p>
      </div></div>}
      {result?.dailyBonusXp > 0 && <div className="nlp-success" role="status"><Zap size={18} /><div><strong>Daily challenge complete</strong><p>+{result.dailyBonusXp} XP and +1 point earned</p></div></div>}
      {problem.objectives.map(goal => {
        const checked = result?.objectives.find(item => item.id === goal.id);
        const Icon = !checked ? Circle : checked.passed ? CheckCircle2 : CircleAlert;
        return <div key={goal.id} className={`nlp-objective${!checked ? '' : checked.passed ? ' is-complete' : ' is-failed'}`}>
          <Icon size={16} aria-label={!checked ? 'Unchecked' : checked.passed ? 'Passed' : 'Needs work'} />
          <div><span>{goal.label}</span>{checked && !checked.passed && <small>{checked.detail}</small>}</div>
        </div>;
      })}
    </section>
  </div>;

  return <div className="nlp-page nlp-problem-page">
    <header className="nlp-lab-header">
      <button className="nlp-back" type="button" onClick={leave} disabled={busy} title="All problems"><ArrowLeft size={17} />All labs</button>
      <h1>{problem.title}</h1>
      <div className="nlp-lab-actions">
        <span className="nlp-save-status"><Save size={14} />{saveStatus}</span>
        {saveStatus === 'Save failed' && <button type="button" className="nlp-button" onClick={() => void save().catch(() => {})} disabled={busy}>Retry save</button>}
        <button type="button" className="nlp-button" onClick={reset} disabled={busy}><RotateCcw size={14} />Reset</button>
        {checkButton}
      </div>
    </header>
    <NetworkWorkspace key={`${problem._id}-${resetKey}`} initialTopology={data.attempt.topology}
      problem={problem} onTopologyChange={changed} embedded busy={busy} objectives={brief}
      checkButton={checkButton} result={result} error={error} />
  </div>;
}
