import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CircleCheck, CircleX } from 'lucide-react';
import { simulatePing } from '../utils/networkSimulation';
import { demoNetwork, formatDemoPermissions } from '../utils/featureDemoLogic';
import { PacketRoute, PinCircuit } from './FeatureArtwork';
import './FeatureDemos.css';

const BITS = [[4, 'r', 'Read'], [2, 'w', 'Write'], [1, 'x', 'Execute']];

function LinuxDemo() {
  const [values, setValues] = useState([7, 5, 0]);
  const { octal, symbolic } = formatDemoPermissions(values);
  function toggle(index, bit) {
    setValues(previous => previous.map((value, i) => i === index ? value ^ bit : value));
  }
  return <div className="fd-computer">
    <div className="fd-monitor" data-enter="1">
      <div className="fd-glass">
        <div className="fd-shell" data-enter="3">
          <span>student@linux <b>~</b></span>
          <code className="fd-chmod">$ chmod <strong key={octal}>{octal}</strong> project/</code>
          <code>$ ls -ld project/</code>
          <code className="fd-mode" aria-live="polite" aria-atomic="true">d{symbolic} <b>project/</b></code>
          <code aria-hidden="true">$ <i /></code>
        </div>
      </div>
      <div className="fd-chin" aria-hidden="true"><i /><i /><i /></div>
    </div>
    <div className="fd-keyboard" data-enter="4">
      {['Owner', 'Group', 'Others'].map((role, index) => <div key={role} className="fd-keyset"
        data-enter={4 + index} role="group" aria-label={role + ' permissions'}>
        <span>{role}<b>{values[index]}</b></span>
        {BITS.map(([bit, letter, name]) => <button key={bit} type="button" className="fd-key"
          title={`${role} · ${name} (${bit})`} aria-label={`${role}: ${name.toLowerCase()}`}
          aria-pressed={Boolean(values[index] & bit)} onClick={() => toggle(index, bit)}>{letter}</button>)}
      </div>)}
    </div>
  </div>;
}

const SERVER = '192.168.20.80';
const ROUTER = '192.168.10.1';
const GATEWAYS = [ROUTER, '192.168.10.254'];

function NetworkDemo() {
  const [gateway, setGateway] = useState(ROUTER);
  const [ping, setPing] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  function send() {
    if (ping?.pending) return;
    const { ok } = simulatePing(demoNetwork(gateway), 'client', SERVER);
    const duration = ok ? 1600 : 780;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPing({ ok });
      return;
    }
    setPing({ ok, pending: true, duration });
    timer.current = setTimeout(() => setPing({ ok }), duration);
  }
  function choose(address) {
    clearTimeout(timer.current);
    setGateway(address);
    setPing(null);
  }
  return <div className="fd-route">
    <PacketRoute ping={ping} server={SERVER} router={ROUTER} />
    <div className="fd-route-controls" data-enter="5">
      <div className="fd-gateways" role="group" aria-label="PC gateway">
        {GATEWAYS.map(address => <button type="button" aria-pressed={address === gateway} key={address}
          onClick={() => choose(address)}>{address}</button>)}
      </div>
      <button type="button" className="fd-send" aria-disabled={ping?.pending || undefined} onClick={send}>
        {ping?.pending ? 'Pinging' : 'Ping'} <ArrowUpRight size={17} />
      </button>
    </div>
    <div className="fd-trace" data-enter="6" role="status">
      {!ping ? `$ ping ${SERVER}` : ping.pending ? 'Sending ICMP echo request…' : ping.ok
        ? <><CircleCheck size={16} /> Reply from {SERVER}</>
        : <><CircleX size={16} /> Gateway {gateway} is unreachable</>}
    </div>
  </div>;
}

const MODES = ['LOW', 'HIGH', 'Blink'];

function ArduinoDemo() {
  const [mode, setMode] = useState('HIGH');
  const blink = mode === 'Blink';
  return <div className={`fd-uno fd-uno-${mode.toLowerCase()}`}>
    <PinCircuit />
    <div className="fd-pin-controls" data-enter="5">
      <div className="fd-switch" role="group" aria-label="Pin 13 output" style={{ '--selected': MODES.indexOf(mode) }}>
        {MODES.map(level => <button key={level} type="button" aria-pressed={mode === level} onClick={() => setMode(level)}>{level}</button>)}
      </div>
      <svg className="fd-wave" viewBox="0 0 180 38" fill="none" aria-hidden="true">
        <path stroke="currentColor" opacity=".34" strokeDasharray="2 4" d="M0 5H180M0 33H180" />
        <path stroke="currentColor" strokeWidth="2" strokeLinejoin="round" pathLength="1" key={mode}
          d={blink ? 'M0 33H18V5H48V33H78V5H108V33H138V5H168V33H180' : mode === 'HIGH' ? 'M0 33H20V5H180' : 'M0 5H20V33H180'} />
      </svg>
    </div>
    <code className="fd-program" data-enter="6" role="status" aria-atomic="true">
      {blink ? <>digitalWrite(13, <b>!digitalRead(13)</b>); delay(800);</> : <>digitalWrite(13, <b>{mode}</b>);</>}
    </code>
  </div>;
}

export default function FeatureDemo({ kind }) {
  if (kind === 'linux') return <LinuxDemo />;
  if (kind === 'network') return <NetworkDemo />;
  return <ArduinoDemo />;
}
