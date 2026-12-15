import { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, Monitor, Terminal, Network, Cpu, Trophy, FileCheck, GraduationCap, RotateCcw, Check } from 'lucide-react';
import TrackHeader from '../components/TrackHeader';
import { AuthContext } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { API_URL } from '../config';
import { getDailyChallengeStatus } from '../services/api';
import DailyChallengesCard from '../components/DailyChallengesCard';
import { QuizModal, CategoryLeaderboardModal } from '../components/PracticeModals';
import '../styles/PaperGrid.css';
import '../styles/PracticeHub.css';

function Ring({ solved, total }) {
  const percent = total ? Math.round(solved * 100 / total) : 0;
  return <span className="ph-ring" style={{ '--arc': percent + '%' }}><b>{percent}%</b></span>;
}

function QuestCountdown({ resetAt }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((Date.parse(resetAt) - now) / 1000));
  const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
  return <small className="ph-countdown">Time left <strong>{time}</strong></small>;
}

function PracticeSkeleton({ categories, signedIn }) {
  return <div role="status" aria-label="Loading practice">
    <div aria-hidden="true" className="ph-progress ph-placeholder"><i/><div className="ph-meters">
      {categories.map(c => <div key={c.key} className="ph-ghost-meter"><b/><i/></div>)}
    </div></div>
    <div aria-hidden="true" className="ph-columns ph-placeholder"><div><i/><div className="ph-bank">
      {categories.map(c => <div key={c.key} className="ph-row ph-ghost-card"><i/><i/></div>)}
    </div></div><div><i/><div className={signedIn ? "ph-quests ph-ghost-card" : "ph-daily-placeholder ph-ghost-card"}><i/><i/></div></div></div>
  </div>;
}

export default function PracticeHub({ track }) {
  const linux = track === 'linux';
  const title = linux ? 'Linux' : 'Network';
  const TrackIcon = linux ? Terminal : Network;
  const tag = track.toUpperCase();
  const { user, updateUser } = useContext(AuthContext);
  const { showConfirm } = useConfirm();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [quiz, setQuiz] = useState(null);
  const [board, setBoard] = useState(null);
  const [daily, setDaily] = useState(null);
  const [checking, setChecking] = useState(true);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(v => v + 1);
  const endpoint = API_URL + '/questions/practice/' + track;

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    fetch(endpoint, { credentials: 'include', signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('Unable to load practice progress.');
      return response.json();
    }).then(setData).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [endpoint, user?.username, revision]);

  useEffect(() => {
    if (!user || !data) return;
    const timer = setTimeout(refresh, Math.max(1000, Date.parse(data.quests.resetAt) - Date.now() + 250));
    return () => clearTimeout(timer);
  }, [data, user]);

  const refreshDaily = useCallback(async () => {
    setChecking(true);
    try { setDaily(await getDailyChallengeStatus()); } catch { setDaily(null); }
    finally { setChecking(false); }
  }, []);
  useEffect(() => { if (user) refreshDaily(); }, [user?.username, refreshDaily]);

  const categories = [
    { key: 'questions', label: title + ' Questions', desc: linux ? 'Processes, packages and system administration' : 'Protocols, addressing and infrastructure', icon: linux ? Monitor : Network, type: 'all', tag, reset: title, min: linux ? 500 : 50, leaderboard: title },
    ...(linux ? [{ key: 'basic', label: 'Basic Commands', desc: 'Files, permissions and everyday shell commands', icon: Terminal, type: 'basic', tag, reset: 'Basic', min: 50 }] : []),
    { key: 'acadnet', label: 'AcadNet', desc: 'The complete AcadNet competition bank', icon: GraduationCap, type: 'acadnet', tag: 'ACADNET', reset: 'Acadnet', min: 50 },
    ...(linux ? [{ key: 'arduino', label: 'Arduino Questions', desc: 'Microcontrollers, circuits and embedded systems', icon: Cpu, type: 'all', tag: 'ARDUINO', reset: 'Arduino', min: 50, leaderboard: 'Arduino' }] : [])
  ];

  async function action(category) {
    if (category && !await showConfirm({ title: 'Reset ' + category.label + '?', message: category.key === 'acadnet' ? 'Reset your solved questions across the entire shared AcadNet bank for XP?' : 'Exchange your solved questions in this category for XP and start its progress again.', confirmText: 'Reset for XP' })) return;
    setBusy(true); setNotice('');
    try {
      const url = category ? API_URL + '/questions/reset' + category.reset + 'Stats' : endpoint + '/claim';
      const response = await fetch(url, { method: 'POST', credentials: 'include' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'Unable to complete this action.');
      updateUser({ xp: result.newXp ?? result.xp, level: result.newLevel ?? result.level });
      setNotice(category ? result.questionsReset + ' questions reset. +' + result.xpAdded + ' XP' : 'Daily quests complete. +50 XP');
      refresh();
    } catch (err) { setNotice(err.message); } finally { setBusy(false); }
  }

  return <main className={'paper-grid ph-surface ph-' + track}><div className="ph-page">
    <TrackHeader track={track} context="Practice" title={linux ? 'Linux' : 'Networking'}
      description={linux
        ? 'Work with files, permissions and processes, then try the commands in a Linux terminal.'
        : 'Practice addressing and routing, then follow a packet through a network you configure.'}>
      <div className="track-actions">
        <button type="button" onClick={() => setQuiz(categories[0])}>Practice questions <ArrowRight size={15} /></button>
        <Link to={linux ? '/terminal' : '/network-lab/problems'}>{linux ? 'Open terminal' : 'Open Network Lab'} <ArrowUpRight size={15} /></Link>
      </div>
    </TrackHeader>
    {error && <p role="alert">{error} <button onClick={refresh}>Retry</button></p>}
    {notice && <p role="status" className="ph-notice">{notice}</p>}
    {!data && !error && <PracticeSkeleton categories={categories} signedIn={Boolean(user)}/>}
    {data && <>
      <section className="ph-progress"><header><h2>Progress</h2><span><strong>{data.overall.solved} / {data.overall.total}</strong> questions solved</span></header>
        <div className="ph-meters">{categories.map(c => {
          const { solved, total } = data.groups[c.key];
          return <div className="ph-meter" key={c.key}><Ring solved={solved} total={total} /><div><h3>{c.label}</h3><p>{solved} / {total} solved</p>
            {user && <button disabled={busy || solved < c.min} title={'Requires ' + c.min + ' solved questions'} onClick={() => action(c)}><RotateCcw size={12}/> Reset for XP · {c.min}</button>}</div></div>;
        })}
        {!linux && <div className="ph-meter"><Ring {...data.labs}/><div><h3>Network Lab</h3><p>{data.labs.solved} / {data.labs.total} labs solved</p></div></div>}
        </div>
      </section>
      <div className="ph-columns"><section><h2>Question bank</h2><div className="ph-bank">
        {categories.map(c => <article key={c.key} className="ph-row" data-category={c.key}><button className="ph-launch" onClick={() => setQuiz(c)}><span className="ph-icon"><c.icon size={21}/></span><span><strong>{c.label}</strong><small>{c.desc}</small><em>{data.groups[c.key].solved} / {data.groups[c.key].total} solved</em></span><ArrowRight size={17}/></button>
          {c.leaderboard && <button className="ph-board" onClick={() => setBoard(c)} aria-label={c.leaderboard + ' leaderboard'}><Trophy size={14}/> Leaderboard</button>}</article>)}
      </div>
      <section className="ph-exams">
        <Link className="ph-test-link" to={'/exam-selection?filter=' + title}>
          <FileCheck size={26}/><span><strong>Tests</strong><small>{title} tests</small></span>
          <b>{data.tests}</b><ArrowRight size={17}/>
        </Link>
        {linux && <Link className="ph-overview" to="/linux-start-test">Linux Overview Test <ArrowUpRight size={15}/></Link>}
      </section>
      <Link className="ph-workspace" to={linux ? '/terminal' : '/network-lab/problems'}>
        <TrackIcon size={32}/><span><strong>{linux ? 'Terminal' : 'Network Lab'}</strong><small>{linux ? 'Practice commands in an interactive shell.' : 'Build topologies, configure devices and test connectivity.'}</small></span><ArrowUpRight size={20}/>
      </Link>
      </section><aside><h2>Daily practice</h2>{user && <section className="ph-quests"><header><h3>Daily quests</h3><b>+{data.quests.reward} XP</b></header>
        {data.quests.tasks.map(q => <div className="ph-quest" key={q.metric}><div>{q.label}<strong>{q.progress} / {q.target}</strong></div><progress aria-label={q.label} value={q.progress} max={q.target}/></div>)}
        <QuestCountdown resetAt={data.quests.resetAt}/>
        {(data.quests.claimed ? <p><Check size={15}/> Reward claimed</p> : data.quests.tasks.every(q => q.progress === q.target) && <button disabled={busy} onClick={() => action(null)}>Claim 50 XP</button>)}
      </section>}
      {user ? <DailyChallengesCard status={daily} loading={checking} onRefresh={refreshDaily} defaultCategory={tag}/> : <Link className="ph-tool" to="/login"><Trophy size={22}/><span><strong>Daily Challenge</strong><small>Sign in to play the daily challenge.</small></span><ArrowRight size={16}/></Link>}
      </aside></div>
    </>}
    {quiz && <QuizModal type={quiz.type} preSelectedCategory={quiz.tag} user={user} onClose={() => setQuiz(null)}/>}
    {board && <CategoryLeaderboardModal tag={board.tag} label={board.leaderboard} color={board.key === 'arduino' ? '#ec4899' : linux ? '#f59e0b' : '#579ee6'} onClose={() => setBoard(null)}/>}
  </div></main>;
}
