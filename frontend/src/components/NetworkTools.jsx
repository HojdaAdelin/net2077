import { useEffect, useMemo, useState } from 'react';
import { deviceAddresses } from '../utils/networkCanvas';
import { Play, CheckCircle2, CircleAlert, Radio, Globe, Search, Network } from 'lucide-react';
import NetworkNatTranslations from './NetworkNatTranslations';
import '../styles/NetworkNat.css';
import { isBridgeDevice, isRoutingDevice } from '../utils/networkConfig';
import { testConnectivity, simulatePing, resolveHostname, simulateHTTP, requestDHCP } from '../utils/networkSimulation';

const TOOLS = [
  { id: 'traffic', label: 'TCP / UDP', icon: Network, help: 'Test a destination port, including the return path through stateless ACLs.' },
  { id: 'ping', label: 'Ping', icon: Radio, help: 'Check IPv4 / IPv6 connectivity or resolve a hostname before pinging.' },
  { id: 'dns', label: 'DNS', icon: Search, help: 'Resolve a hostname using the source device’s DNS server.' },
  { id: 'http', label: 'HTTP', icon: Globe, help: 'Request a page from a simulated web server.' },
  { id: 'dhcp', label: 'DHCP', icon: Network, help: 'Request an IP address, gateway and DNS server on an interface.' },
];

export default function NetworkTools({ topology, sourceId, sourceEditable = true, onSourceChange, activeResult, onDHCP, onResult, onReset }) {
  const [mode, setMode] = useState('ping');
  const [target, setTarget] = useState('');
  const [transport, setTransport] = useState('tcp');
  const [destinationPort, setDestinationPort] = useState(80);
  const [selectedPort, setPort] = useState('');
  const [result, setResult] = useState(null);
  const sources = topology.devices.filter(device => !isBridgeDevice(device.type));
  const source = sources.find(device => device.id === sourceId);
  const interfaces = Object.keys(source?.config.interfaces || {});
  const port = interfaces.includes(selectedPort) ? selectedPort : interfaces[0] || '';
  const destinations = useMemo(() => topology.devices
    .filter(device => device.id !== sourceId)
    .flatMap(device => deviceAddresses(device).map(item => ({ ...item, name: device.name })))
    .filter(item => mode !== 'http' || !item.address.includes(':')), [topology.devices, sourceId, mode]);
  useEffect(() => {
    setPort('');
  }, [sourceId]);
  const reset = () => { setResult(null); onReset(); };
  const run = event => {
    event.preventDefault();
    const outcome = mode === 'traffic' ? testConnectivity(topology, sourceId, target.trim(), transport, { destinationPort }) : mode === 'dhcp' ? requestDHCP(topology, sourceId, port) : mode === 'dns' ? resolveHostname(topology, sourceId, target) : mode === 'http' ? simulateHTTP(topology, sourceId, target) : simulatePing(topology, sourceId, target);
    if (!outcome.trace?.length) outcome.trace = [{ deviceId: sourceId, protocol: mode === 'ping' ? 'icmp' : mode,
      phase: 'Validation', sourceIP: source?.config.interfaces[port]?.ip || '', destinationIP: target,
      message: outcome.message, status: outcome.ok ? 'delivered' : 'blocked' }];
    if (mode === 'dhcp' && outcome.ok) onDHCP(sourceId, outcome.config);
    setResult(outcome);
    onResult(outcome);
  };
  return (
    <div className="nl-network-tools">
      <div className="nl-tools-heading"><div><h2>Test your network</h2><p>Choose a source and a tool, then follow the packet on the map.</p></div></div>
      <form className="nl-test-form" onSubmit={run}>
        <div className="nl-tool-picker" role="group" aria-label="Network tool">{TOOLS.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => { setMode(id); reset(); }}><Icon size={16} />{label}</button>)}</div>
        <p className="nl-tool-help">{TOOLS.find(item => item.id === mode).help}</p>
        <label className="nl-config-field"><span>Source device</span><select value={source?.id || ''} onChange={event => { onSourceChange(event.target.value); reset(); }} required><option value="">Choose a device</option>{sources.map(device => <option value={device.id} key={device.id}>{device.name}</option>)}</select></label>
        {mode === 'dhcp' ? <label className="nl-config-field"><span>Client interface</span><select value={port} onChange={event => { setPort(event.target.value); reset(); }}>{interfaces.map(name => <option key={name}>{name}</option>)}</select></label> : <label className="nl-config-field"><span>{mode === 'dns' ? 'Hostname' : mode === 'http' ? 'Address / URL' : mode === 'traffic' ? 'Destination IPv4 / IPv6' : 'Destination IP / hostname'}</span><input required value={target} onChange={event => { setTarget(event.target.value); reset(); }} placeholder={mode === 'dns' ? 'site.local' : mode === 'http' ? 'http://site.local' : '192.168.1.10'} /></label>}
        {mode === 'traffic' && <div className="nl-config-grid"><label className="nl-config-field"><span>Protocol</span><select value={transport} onChange={e => { setTransport(e.target.value); reset(); }}><option value="tcp">TCP</option><option value="udp">UDP</option></select></label><label className="nl-config-field"><span>Destination port</span><input required type="number" min="0" max="65535" value={destinationPort} onChange={e => { setDestinationPort(Number(e.target.value)); reset(); }} /></label></div>}
        {['ping', 'traffic', 'http'].includes(mode) && destinations.length > 0 && <select className="nl-destinations"
          aria-label="Fill destination from device" value="" onChange={event => { setTarget(event.target.value); reset(); }}>
          <option value="" disabled>Use a device address…</option>
          {destinations.map(({ name, port, address }, index) => <option key={index} value={address}>{name} · {port} · {address}</option>)}
        </select>}
        <button type="submit" className="nl-primary-button" disabled={!source || mode === 'dhcp' && (isRoutingDevice(source.type) || !sourceEditable)}><Play size={13} />Run {TOOLS.find(item => item.id === mode).label} simulation</button>
      </form>
      <NetworkNatTranslations result={activeResult} />
      {mode === 'dhcp' && source && isRoutingDevice(source.type) && <p className="nl-config-help">Select an end device as the DHCP client.</p>}
      {mode === 'dhcp' && source && !sourceEditable && <p className="nl-config-help">This device has a preset configuration. Choose an editable client.</p>}
      {!sources.length && <p className="nl-tool-empty">Add an end device or router to start a simulation.</p>}
      {result && result === activeResult && <details className={`nl-test-result ${result.ok ? 'success' : 'failure'}`}><summary>{result.ok ? <CheckCircle2 size={15} /> : <CircleAlert size={15} />}Result &amp; full trace</summary><strong>{result.message}</strong>{result.steps.length > 0 && <ol>{result.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>}{result.page && <div className="nl-http-page"><span>HTTP response · text preview</span><h3>{result.page.title}</h3><p>{result.page.body}</p></div>}</details>}
    </div>
  );
}
