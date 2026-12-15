import { useState } from 'react';
import { Map as MapIcon, Minus, Plus, Scan } from 'lucide-react';
import { DEVICE_TYPES } from '../utils/networkTopology';

function Overview({ devices, links, view, size, onPan }) {
  const width = size.width / view.zoom, height = size.height / view.zoom;
  const x = Math.min(view.x, ...devices.map(device => device.x - 30));
  const y = Math.min(view.y, ...devices.map(device => device.y - 30));
  const right = Math.max(view.x + width, ...devices.map(device => device.x + 190));
  const bottom = Math.max(view.y + height, ...devices.map(device => device.y + 170));
  const nodes = new Map(devices.map(device => [device.id, device]));
  const pan = event => {
    const svg = event.currentTarget;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    onPan({ ...view, x: point.x - width / 2, y: point.y - height / 2 });
  };
  return <svg className="nl-overview" viewBox={`${x} ${y} ${right - x} ${bottom - y}`} role="img"
    aria-label="Topology overview. Click to center the canvas." onClick={pan}>
    {links.map(link => {
      const a = nodes.get(link.from.deviceId), b = nodes.get(link.to.deviceId);
      return <line key={link.id} x1={a.x + 80} y1={a.y + 55} x2={b.x + 80} y2={b.y + 55} />;
    })}
    {devices.map(device => <rect key={device.id} x={device.x} y={device.y} width="160" height="110" rx="18" fill={DEVICE_TYPES[device.type].color} />)}
    <rect className="nl-overview-window" x={view.x} y={view.y} width={width} height={height} />
  </svg>;
}

export default function NetworkCanvasControls({ topology, wifiLinks, view, size, onZoom, onFit, onPan, labels, onLabels }) {
  const [map, setMap] = useState(false);
  return <div className="nl-canvas-controls">
    {map && topology.devices.length > 0 && <Overview devices={topology.devices} links={[...topology.cables, ...wifiLinks]} view={view} size={size} onPan={onPan} />}
    <div className="nl-zoom-dock" role="group" aria-label="Canvas view">
      <button type="button" className="nl-icon-button" aria-label="Show IP addresses" title="Show IP addresses" aria-pressed={labels} onClick={onLabels}>IP</button>
      <button type="button" className="nl-icon-button" aria-label="Show minimap" title="Minimap" aria-pressed={map} onClick={() => setMap(value => !value)}><MapIcon size={16} /></button>
      <span className="nl-toolbar-separator" />
      <button type="button" className="nl-icon-button" aria-label="Zoom out" disabled={view.zoom <= .15} onClick={() => onZoom(1 / 1.2)}><Minus size={16} /></button>
      <button type="button" className="nl-scale" aria-label="Reset zoom to 100%" title="Reset zoom" onClick={() => onZoom(1 / view.zoom)}>{Math.round(view.zoom * 100)}%</button>
      <button type="button" className="nl-icon-button" aria-label="Zoom in" disabled={view.zoom >= 2.5} onClick={() => onZoom(1.2)}><Plus size={16} /></button>
      <button type="button" className="nl-icon-button" aria-label="Fit view" title="Fit view (F)" onClick={onFit}><Scan size={16} /></button>
    </div>
  </div>;
}
