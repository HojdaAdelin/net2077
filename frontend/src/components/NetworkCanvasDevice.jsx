import { LockKeyhole } from 'lucide-react';
import { stpPortKey } from '../../../backend/network/networkStp';
import { DEVICE_TYPES, portPosition, samePort } from '../utils/networkTopology';
import NetworkDeviceArtwork from './NetworkDeviceArtwork';

const truncate = (text, length) => text.length > length ? text.slice(0, length - 1) + '…' : text;

export default function NetworkCanvasDevice({ device, selected, source, editable, labels, addresses, ports, spanningTree, vlan, signal, onConfigure, onSelect, onPort }) {
  const config = DEVICE_TYPES[device.type];
  const root = spanningTree.devices[device.id]?.vlans[vlan]?.isRoot;
  const subtitle = labels && addresses.length
    ? truncate(addresses[0].address, 16) + (addresses.length > 1 ? ` +${addresses.length - 1}` : '')
    : config.label;
  const detail = addresses.map(({ port, address }) => `${port} · ${address}`).join('\n');
  return <g data-device={device.id} transform={`translate(${device.x} ${device.y})`}
    className={`nl-device${selected ? ' selected' : ''}${signal ? signal === 'blocked' ? ' packet-blocked' : ' packet-active' : ''}`}
    style={{ '--device-color': config.color }} role="button" tabIndex={0}
    aria-label={`${device.name}, ${config.label}. ${editable ? 'Double-click to configure.' : 'Preset configuration.'} Select and use arrow keys to move.`}
    onDoubleClick={event => { if (!event.target.closest('[data-port]') && editable) onConfigure(); }}
    onKeyDown={event => {
      if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      onSelect();
      if (event.key === 'Enter' && editable) onConfigure();
    }}>
    <title>{[device.name, detail].filter(Boolean).join('\n')}</title>
    <rect x="0" y="-15" width="160" height="143" rx="14" className="nl-device-outline" />
    <path d="M66 -14h28" className="nl-node-accent" />
    {!editable && <LockKeyhole className="nl-node-lock" x="133" y="-2" size={14} />}
    {root && <g className="nl-stp-root-marker" transform="translate(80,-31)">
      <rect x="-47" y="-10" width="94" height="19" rx="4" /><text textAnchor="middle" y="3">ROOT / VLAN {vlan}</text>
    </g>}
    <NetworkDeviceArtwork type={device.type} x="27" y="-1" width="106" height="74" />
    <text x="80" y="87" textAnchor="middle" className="nl-device-name">{truncate(device.name, 18)}</text>
    <text x="80" y="106" textAnchor="middle" className="nl-node-detail">{subtitle}</text>
    {config.ports.map(portId => {
      const x = portPosition(device, portId).x - device.x;
      const endpoint = { deviceId: device.id, portId };
      const peer = ports?.get(portId);
      const pending = source && samePort(source, endpoint);
      const stpPort = spanningTree.ports[stpPortKey(device.id, portId, vlan)];
      const blocked = stpPort && ['blocking', 'discarding'].includes(stpPort.state);
      const name = `${device.name} · ${portId} · ${peer ? 'Connected to ' + peer.label : 'Available'}`;
      return <g key={portId} data-port={portId} transform={`translate(${x} 128)`}
        className={`nl-port${peer ? ' occupied' : ''}${pending ? ' pending' : ''}${blocked ? ' is-stp-blocked' : ''}`}
        role="button" tabIndex={0} aria-label={name}
        onPointerDown={event => event.stopPropagation()}
        onClick={event => { event.stopPropagation(); onPort(endpoint); }}
        onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); onPort(endpoint); } }}>
        <title>{name}</title>
        <circle r={config.ports.length > 5 ? 9 : 14} className="nl-port-hit" />
        <rect x="-5.5" y="-5.5" width="11" height="11" rx="3" className="nl-port-mark" />
        <g className="nl-socket-label"><rect x="-24" y="11" width="48" height="20" rx="5" /><text textAnchor="middle" y="25">{portId}</text></g>
      </g>;
    })}
  </g>;
}
