import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Coins, Send, Settings2, ShieldCheck, Trash2 } from 'lucide-react';
import { SUPPORT_STATUS, SUPPORT_TYPES, supportRequest, supportRole, useSupportResource } from '../utils/supportRequests';

function Message({ name, role, time, body, mine }) {
  const date = new Date(time);
  return <li className={`support-message${mine ? ' is-mine' : ''}`}>
    <span className="support-avatar" aria-hidden="true">{role ? <ShieldCheck size={18} /> : name.charAt(0).toUpperCase()}</span>
    <div className="support-message-content">
      <div className="support-message-byline">
        <strong>{name}</strong>
        {role && <span className="support-rank">{supportRole(role)}</span>}
        <time dateTime={time}>{date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
      </div>
      <p>{body}</p>
    </div>
  </li>;
}

function TicketActions({ ticket, busy, onStatus, onGold, onDelete }) {
  const [amount, setAmount] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const gold = Number(amount);

  return <details className="support-ticket-actions">
    <summary><Settings2 size={16} />Manage request</summary>
    <div className="support-management">
      <label>Status<select value={ticket.status} onChange={event => onStatus(event.target.value)} disabled={busy}>
        {Object.entries(SUPPORT_STATUS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </select></label>
      <form className="support-gold" onSubmit={async event => { event.preventDefault(); if (await onGold(gold)) setAmount(''); }}>
        <label>Gold amount<input type="number" min={1} max={10000} step={1} required value={amount} onChange={event => setAmount(event.target.value)} /></label>
        <button type="submit" className="support-secondary" disabled={busy || !Number.isInteger(gold) || gold < 1 || gold > 10000}><Coins size={15} />Award</button>
      </form>
      {confirmDelete ? <div className="support-delete-confirm">
        <p>Delete this request and its conversation?</p>
        <button type="button" className="support-secondary" onClick={() => setConfirmDelete(false)} disabled={busy}>Cancel</button>
        <button type="button" className="support-danger" onClick={onDelete} disabled={busy}>Delete request</button>
      </div> : <button type="button" className="support-danger" onClick={() => setConfirmDelete(true)} disabled={busy}><Trash2 size={15} />Delete request</button>}
    </div>
  </details>;
}

export default function SupportConversation({ id, queue, onBack, onChanged }) {
  const path = `/${id}`;
  const scope = queue ? '?queue=1' : '';
  const { data, error: loadError, refresh } = useSupportResource(path + scope, 10000);
  const ticket = data?.request;
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const log = useRef(null);
  const backButton = useRef(null);
  const followLatest = useRef(true);
  const messageCount = ticket?.messages?.length;

  useLayoutEffect(() => {
    backButton.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    if (log.current && followLatest.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messageCount]);

  useEffect(() => {
    if (!ticket?.unread || document.hidden) return;
    const request = new AbortController();
    supportRequest(path + '/read' + scope, { method: 'POST', body: { version: ticket.readVersion }, signal: request.signal })
      .then(() => { if (!request.signal.aborted) { refresh(); onChanged(); } })
      .catch(() => { /* The next thread refresh retries the read acknowledgement. */ });
    return () => request.abort();
  }, [ticket, path, scope, refresh, onChanged]);

  const run = async action => {
    if (busy) return false;
    setBusy(true);
    setNotice(null);
    try {
      await action();
      refresh();
      onChanged();
      return true;
    } catch (error) {
      setNotice({ error: true, text: error.message });
      return false;
    } finally { setBusy(false); }
  };

  const send = async event => {
    event.preventDefault();
    const description = reply.trim();
    if (!description || !ticket || ticket.status === 'closed') return;
    await run(async () => {
      await supportRequest(path + (queue ? '/reply' : '/messages'), { method: 'POST', body: { description } });
      followLatest.current = true;
      setReply('');
    });
  };

  const award = amount => run(async () => {
    const data = await supportRequest(path + '/gold', { method: 'POST', body: { amount } });
    const line = `We awarded you ${data.goldAwarded} gold.`;
    setReply(previous => {
      const withAward = previous ? previous + '\n' + line : line;
      return withAward.length <= 2000 ? withAward : previous;
    });
    setNotice({ text: `${data.goldAwarded} gold awarded.` });
  });

  return <section className="support-detail support-conversation" aria-label="Conversation">
    <header className="support-thread-header">
      <button ref={backButton} className="support-back" type="button" onClick={onBack}><ArrowLeft size={16} />Requests</button>
      {ticket && <>
        <h3>{ticket.title}</h3>
        <div className="support-thread-meta"><span>{SUPPORT_TYPES[ticket.type]}</span>
          <span className="support-status" data-status={ticket.status}>{SUPPORT_STATUS[ticket.status]}</span></div>
      </>}
    </header>
    {loadError && <p className="support-error" role="alert">{loadError} <button type="button" className="support-back" onClick={refresh}>Retry</button></p>}
    {!ticket && !loadError && <p className="support-list-state" role="status">Loading conversation…</p>}
    {ticket && <>
      {queue && <TicketActions ticket={ticket} busy={busy} onGold={award}
        onStatus={status => run(() => supportRequest(path + '/status', { method: 'PATCH', body: { status } }))}
        onDelete={() => run(async () => { await supportRequest(path, { method: 'DELETE' }); onBack(); })} />}
      <ol className="support-messages" role="log" aria-label="Messages" ref={log}
        onScroll={event => {
          const element = event.currentTarget;
          followLatest.current = element.scrollHeight - element.clientHeight - element.scrollTop < 50;
        }}>
        <Message name={ticket.username} time={ticket.createdAt} body={ticket.description} mine={!queue} />
        {ticket.messages?.map(message => <Message key={message._id} name={message.authorName}
          role={message.fromStaff ? message.authorRole || 'support' : undefined} time={message.createdAt}
          body={message.body} mine={queue === message.fromStaff} />)}
      </ol>
      {notice && <p className={notice.error ? 'support-error' : 'support-notice'} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
      {ticket.status === 'closed' ? <p className="support-closed">This request is closed.</p> :
        <form className="support-compose" onSubmit={send}>
          <textarea aria-label="Reply" rows={2} placeholder="Write a reply…" value={reply} maxLength={2000}
            onChange={event => setReply(event.target.value)} disabled={busy} />
          <button type="submit" className="support-primary" disabled={busy || !reply.trim()}><Send size={16} />Send</button>
        </form>}
    </>}
  </section>;
}
