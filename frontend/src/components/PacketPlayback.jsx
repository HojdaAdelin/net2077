import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, SkipForward, RotateCcw } from 'lucide-react';
import { portPosition } from '../utils/networkTopology';
import { cableRoute } from '../utils/networkCanvas';

export function usePacketPlayback() {
  const [session, setSession] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState({ index: 0, progress: 0 });
  const clock = useRef(null);
  useEffect(() => {
    if (!playing || !session) return;
    let frame;
    clock.current = null;
    const tick = time => {
      const elapsed = clock.current === null ? 0 : Math.min(time - clock.current, 100);
      clock.current = time;
      setPosition(previous => ({ ...previous, progress: Math.min(1, previous.progress + elapsed / 1100) }));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, session]);
  useEffect(() => {
    if (!playing || !session || position.progress < 1) return;
    if (position.index === session.trace.length - 1) setPlaying(false);
    else setPosition({ index: position.index + 1, progress: 0 });
  }, [playing, session, position]);
  const clear = () => { setSession(null); setPlaying(false); setPosition({ index: 0, progress: 0 }); };
  const start = outcome => {
    setSession(outcome);
    setPosition({ index: 0, progress: 0 });
    setPlaying(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  };
  const replay = () => { setPosition({ index: 0, progress: 0 }); setPlaying(false); };
  const finished = Boolean(session && position.index === session.trace.length - 1 && position.progress === 1);
  return { session, playing, ...position, finished, event: session?.trace[position.index], start, clear, replay,
    toggle: () => { if (finished) setPosition({ index: 0, progress: 0 }); setPlaying(value => !value); },
    seek: index => { setPlaying(false); setPosition({ index, progress: 1 }); },
    next: () => {
      setPlaying(false);
      setPosition(previous => previous.progress < 1 ? { ...previous, progress: 1 } :
        { index: Math.min(previous.index + 1, session.trace.length - 1), progress: 1 });
    } };
}

export function PacketControls({ playback, topology }) {
  const { session, event, index, playing, finished } = playback;
  if (!session || !event) return null;
  const device = topology.devices.find(item => item.id === event.deviceId);
  return <div className={`nl-playback ${event.status === 'blocked' ? 'is-blocked' : ''}`}>
    <div className="nl-playback-heading"><strong>Packet simulation</strong><span>Step {index + 1} / {session.trace.length}</span></div>
    <div className="nl-playback-controls">
      <button type="button" className="nl-secondary-button" onClick={playback.toggle}>{playing ? <Pause size={14} /> : <Play size={14} />}{playing ? 'Pause' : finished ? 'Play again' : 'Play'}</button>
      <button type="button" className="nl-secondary-button" onClick={playback.next} disabled={finished}><SkipForward size={14} />Next step</button>
      <button type="button" className="nl-secondary-button" onClick={playback.replay}><RotateCcw size={14} />Restart</button>
      <span className="nl-packet-phase">{event.protocol?.toUpperCase()} · {event.phase}</span>
    </div>
    <input className="nl-packet-timeline" type="range" min="0" max={session.trace.length - 1} value={index}
      disabled={session.trace.length < 2} aria-label="Simulation step" aria-valuetext={`Step ${index + 1} of ${session.trace.length}, ${event.phase}`}
      onChange={event => playback.seek(Number(event.target.value))} />
    <p role="status">{event.message}</p>
    <details className="nl-packet-detail-disclosure"><summary>Packet details</summary><div className="nl-packet-details"><span>Device <b>{device?.name || 'Source'}</b></span><span>Source IP <b>{event.sourceIP || 'Not assigned'}</b></span><span>Destination IP <b>{event.destinationIP || '—'}</b></span>{event.sourcePort != null && <span>Source port <b>{event.sourcePort}</b></span>}{event.destinationPort != null && <span>Destination port <b>{event.destinationPort}</b></span>}{event.protocol === 'icmp' && event.icmpId != null && <span>ICMP identifier <b>{event.icmpId}</b></span>}</div></details>
    {event.nat && <div className="nl-nat-packet-change"><strong>{event.nat.kind} / {event.nat.direction}</strong><br />Before: {event.nat.before.sourceIP}{event.nat.before.sourcePort != null ? `:${event.nat.before.sourcePort}` : ''} &rarr; {event.nat.before.destinationIP}{event.nat.before.destinationPort != null ? `:${event.nat.before.destinationPort}` : ''}<br />After: {event.nat.after.sourceIP}{event.nat.after.sourcePort != null ? `:${event.nat.after.sourcePort}` : ''} &rarr; {event.nat.after.destinationIP}{event.nat.after.destinationPort != null ? `:${event.nat.after.destinationPort}` : ''}</div>}
    {finished && <p className={session.ok ? 'nl-packet-success' : 'nl-packet-failure'}>{session.ok ? 'Simulation complete. ' : 'Simulation stopped. '}{session.message}</p>}
  </div>;
}

function signalPath(topology, event) {
  if (!event.from || !event.to) return null;
  const from = topology.devices.find(device => device.id === event.from.deviceId);
  const to = topology.devices.find(device => device.id === event.to.deviceId);
  if (!from || !to) return null;
  if (event.linkId?.startsWith('wifi-')) {
    return `M ${from.x + 80} ${from.y + 40} L ${to.x + 80} ${to.y + 40}`;
  }
  const start = portPosition(from, event.from.portId);
  const end = portPosition(to, event.to.portId);
  if (event.linkId) return cableRoute(from, to, event.from.portId, event.to.portId).d;
  return `M ${start.x} ${start.y} Q ${(start.x + end.x) / 2} ${Math.min(start.y, end.y) - 100} ${end.x} ${end.y}`;
}

export function PacketMarker({ playback, topology }) {
  const { event, progress } = playback;
  const path = useMemo(() => event && signalPath(topology, event), [event, topology]);
  if (!event) return null;
  const device = topology.devices.find(item => item.id === event.deviceId);
  if (!device) return null;
  if (path) {
    const head = progress * 100;
    const tail = Math.min(12, head);
    return <g className="nl-signal" aria-hidden="true">
      <path d={path} className="nl-signal-track" />
      <path d={path} pathLength="100" className="nl-signal-tail" strokeDasharray={`${tail} 110`} strokeDashoffset={tail - head} />
      <path d={path} pathLength="100" className="nl-signal-head" strokeDasharray="0 110" strokeDashoffset={-head} />
    </g>;
  }
  return <g className={`nl-node-signal is-${event.status}`} transform={`translate(${device.x + 80} ${device.y + 55})`} aria-hidden="true">
    <circle className="nl-signal-ring" r={12 + progress * 8} opacity={0.65 - progress * 0.4} />
    <circle r="10" className="nl-signal-disc" />
    {event.status === 'blocked' ? <path d="M -3 -3 L 3 3 M 3 -3 L -3 3" /> :
      event.status === 'delivered' ? <path d="M -4 0 L -1 3 L 5 -4" /> : <circle r="3" fill="currentColor" />}
  </g>;
}
