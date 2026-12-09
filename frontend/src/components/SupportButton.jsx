import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, CircleHelp, Inbox, LockKeyhole, MessageSquare, Plus, X } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { isDialogBackdropClick } from '../utils/dialogBackdrop';
import { lockModalScroll } from '../utils/modalScrollLock';
import { SUPPORT_STATUS, SUPPORT_TYPES, supportRequest, useSupportResource } from '../utils/supportRequests';
import SupportConversation from './SupportConversation';
import './SupportButton.css';

const EMPTY_DRAFT = { title: '', description: '', type: 'bug' };

function NewRequest({ onCreate, onBack }) {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = event => {
    const { name, value } = event.target;
    setDraft(previous => ({ ...previous, [name]: value }));
  };

  const submit = async event => {
    event.preventDefault();
    if (saving || !draft.title.trim() || !draft.description.trim()) return;
    setSaving(true);
    setError('');
    try {
      const { supportRequest: created } = await supportRequest('', { method: 'POST', body: draft });
      onCreate(created._id);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  };

  return <section className="support-detail support-new">
    <button className="support-back" type="button" onClick={onBack}><ArrowLeft size={16} />Requests</button>
    <h3>New request</h3>
    <form className="support-form" onSubmit={submit}>
      <label>Category<select name="type" value={draft.type} onChange={update}>
        {Object.entries(SUPPORT_TYPES).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
      </select></label>
      <label>Title<input name="title" value={draft.title} onChange={update} placeholder="Summarize your request" maxLength={100} required /></label>
      <label>Description<textarea name="description" rows={6} value={draft.description} onChange={update}
        placeholder="What happened, or what would you like to see?" maxLength={1000} required /></label>
      {error && <p className="support-error" role="alert">{error}</p>}
      <button className="support-primary" type="submit" disabled={saving || !draft.title.trim() || !draft.description.trim()}>
        {saving ? 'Sending…' : 'Send request'}
      </button>
    </form>
  </section>;
}

function RequestList({ queue, rows, selected, status, onStatus, onSelect, onNew, page, lastPage, onPage, error, refresh }) {
  return <aside className="support-list" aria-label="Support requests">
    <div className="support-list-controls">
      <label className="support-filter">Status<select value={status} onChange={event => onStatus(event.target.value)}>
        <option value="all">All requests</option>
        {Object.entries(SUPPORT_STATUS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </select></label>
      {!queue && <button className="support-primary" type="button" onClick={onNew}><Plus size={16} />New</button>}
    </div>
    <div className="support-list-scroll">
      {error && <div className="support-list-state" role="alert">{error} <button type="button" className="support-back" onClick={refresh}>Retry</button></div>}
      {!rows && !error && <p className="support-list-state" role="status">Loading requests…</p>}
      {rows?.length === 0 && <p className="support-list-state">{status === 'all' ? 'No requests yet.' : 'No requests with this status.'}</p>}
      {rows?.map(ticket => <button key={ticket._id} type="button" className="support-ticket"
        aria-current={selected === ticket._id ? 'true' : undefined} onClick={() => onSelect(ticket._id)}>
        <span className="support-ticket-title"><strong>{ticket.title}</strong>{ticket.unread && <span className="support-dot"><span className="support-sr-only">Unread</span></span>}</span>
        <span className="support-ticket-meta"><span>{queue ? ticket.username : SUPPORT_TYPES[ticket.type]}</span>
          <time dateTime={ticket.lastMessageAt}>{new Date(ticket.lastMessageAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></span>
        <span className="support-status" data-status={ticket.status}>{SUPPORT_STATUS[ticket.status]}</span>
      </button>)}
    </div>
    {lastPage > 1 && <nav className="support-pagination" aria-label="Request pages">
      <button className="support-icon" type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft size={18} /></button>
      <span>{page} / {lastPage}</span>
      <button className="support-icon" type="button" onClick={() => onPage(page + 1)} disabled={page >= lastPage} aria-label="Next page"><ChevronRight size={18} /></button>
    </nav>}
  </aside>;
}

function SupportCenter({ user, unread, refreshUnread, onClose }) {
  const dialog = useRef(null);
  const admin = user?.role === 'root';
  const [queue, setQueue] = useState(admin);
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const listPath = user ? (queue ? '/all' : '') + `?page=${page}&status=${status}` : null;
  const { data: list, error, refresh } = useSupportResource(listPath, 15000);
  const closeThread = () => { setSelected(null); setCreating(false); };
  const changed = useCallback(() => { refresh(); refreshUnread(); }, [refresh, refreshUnread]);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    const releaseScroll = lockModalScroll();
    return () => { element.close(); releaseScroll(); };
  }, []);

  const setScope = value => {
    closeThread();
    setQueue(value);
    setStatus('all');
    setPage(1);
  };

  return <dialog ref={dialog} className="support-modal" aria-labelledby="support-title"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (isDialogBackdropClick(event)) onClose(); }}>
    <header className="support-header">
      <span className="support-heading-icon"><CircleHelp size={22} aria-hidden="true" /></span>
      <h2 id="support-title">Support</h2>
      <button className="support-icon support-close" type="button" onClick={onClose} aria-label="Close support"><X size={21} /></button>
    </header>
    {!user ? <div className="support-empty"><LockKeyhole size={28} aria-hidden="true" /><h3>Sign in to contact support</h3>
      <Link to="/login" className="support-primary" onClick={onClose}>Log in</Link></div> : <>
      {admin && <div className="support-scope" role="group" aria-label="Support views">
        <button type="button" aria-pressed={queue} onClick={() => setScope(true)}><Inbox size={16} />Request queue{unread.queue > 0 && <span className="support-dot"><span className="support-sr-only">Unread requests</span></span>}</button>
        <button type="button" aria-pressed={!queue} onClick={() => setScope(false)}><MessageSquare size={16} />My requests{unread.personal > 0 && <span className="support-dot"><span className="support-sr-only">Unread messages</span></span>}</button>
      </div>}
      <div className={`support-workspace${(selected || creating) ? ' has-detail' : ''}`}>
        <RequestList queue={queue} rows={list?.requests} selected={selected} status={status}
          onStatus={value => { setStatus(value); setPage(1); }} onPage={setPage} page={list?.page ?? page}
          lastPage={list?.lastPage ?? 1} error={error} refresh={refresh}
          onSelect={id => { setCreating(false); setSelected(id); }}
          onNew={() => { setSelected(null); setCreating(true); }} />
        {creating && <NewRequest onBack={closeThread} onCreate={id => {
          setCreating(false); setStatus('all'); setPage(1); setSelected(id); changed();
        }} />}
        {selected && <SupportConversation key={`${queue}:${selected}`} id={selected} queue={queue} onBack={closeThread} onChanged={changed} />}
        {!selected && !creating && <div className="support-empty support-select">
          <MessageSquare size={26} aria-hidden="true" />
          <h3>{queue ? 'Select a request from the queue' : 'Select a request to see the conversation'}</h3>
        </div>}
      </div>
    </>}
  </dialog>;
}

function SupportLauncher({ user }) {
  const [open, setOpen] = useState(false);
  const { data, refresh } = useSupportResource(user ? '/unread' : null, 30000);
  const unread = data ?? { personal: 0, queue: 0 };
  const hasUnread = unread.personal > 0 || unread.queue > 0;
  const [position, setPosition] = useState(null);
  const drag = useRef(null);
  const didDrag = useRef(false);

  const pointerDown = event => {
    didDrag.current = false;
    if (event.pointerType !== 'mouse' || event.button !== 0 || window.innerWidth < 1024) return;
    const rect = event.currentTarget.getBoundingClientRect();
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const pointerMove = event => {
    const start = drag.current;
    if (start?.id !== event.pointerId) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (!didDrag.current && Math.hypot(dx, dy) < 6) return;
    didDrag.current = true;
    setPosition({
      left: Math.max(8, Math.min(start.left + dx, window.innerWidth - event.currentTarget.offsetWidth - 8)),
      top: Math.max(8, Math.min(start.top + dy, window.innerHeight - event.currentTarget.offsetHeight - 8)),
      bottom: 'auto', right: 'auto'
    });
  };

  useEffect(() => {
    const reset = () => setPosition(null);
    window.addEventListener('resize', reset);
    return () => window.removeEventListener('resize', reset);
  }, []);

  return <>
    <button className="support-button" type="button" aria-haspopup="dialog" aria-expanded={open}
      aria-label={hasUnread ? 'Support, unread activity' : 'Support'} title="Support" style={position ?? undefined}
      onPointerDown={pointerDown} onPointerMove={pointerMove} onLostPointerCapture={() => { drag.current = null; }}
      onClick={event => { if (!didDrag.current || event.detail === 0) { setOpen(true); refresh(); } }}>
      <CircleHelp size={23} aria-hidden="true" /><span>Support</span>
      {hasUnread && <span className="support-dot" aria-hidden="true" />}
    </button>
    {open && <SupportCenter user={user} unread={unread} refreshUnread={refresh} onClose={() => setOpen(false)} />}
  </>;
}

export default function SupportButton() {
  const { user } = useContext(AuthContext);
  return <SupportLauncher key={`${user?.id ?? 'guest'}:${user?.role ?? ''}`} user={user} />;
}
