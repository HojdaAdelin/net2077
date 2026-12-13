import { getStpState, stpPortKey } from '../../../backend/network/networkStp';
import '../styles/NetworkStp.css';
import { useContext, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MousePointer2, Cable, Plus, Minus, Scan, ArrowUpRight, Settings2, FlaskConical, CircleHelp, Undo2, Redo2, TableProperties } from 'lucide-react';
import { Activity, Network, Maximize2, Minimize2, ListChecks, Search, ArrowDownUp, X } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import NetworkDeviceArtwork from '../components/NetworkDeviceArtwork';
import NetworkDeviceSettings from '../components/NetworkDeviceSettings';
import NetworkTools from '../components/NetworkTools';
import NetworkInspector from '../components/NetworkInspector';
import NetworkAddressTable from '../components/NetworkAddressTable';
import NetworkWorkspaceGuide from '../components/NetworkWorkspaceGuide';
import NetworkTopologyFiles from '../components/NetworkTopologyFiles';
import { createNatExample } from '../../../backend/network/networkNatExample';
import { settingsLessonGuide } from '../utils/networkCourseGuide';
import { createNetworkHistory, networkHistoryReducer } from '../utils/networkHistory';
import { usePacketPlayback, PacketControls, PacketMarker } from '../components/PacketPlayback';
import { hasWireless, isBridgeDevice } from '../utils/networkConfig';
import { wirelessConnections } from '../utils/networkSimulation';
import { DEVICE_TYPES, emptyTopology, portPosition, cablePath, connectionError, portInUse, samePort, fitTopology } from '../utils/networkTopology';
import { isDialogBackdropClick } from '../utils/dialogBackdrop';
import '../styles/NetworkLab.css';

const DEVICE_GROUPS = [
  { label: 'End devices', types: ['pc', 'laptop'] },
  { label: 'Network devices', types: ['switch', 'router', 'l3switch', 'ap', 'firewall', 'cloud', 'wlc', 'soho', 'hub'] },
  { label: 'Services', types: ['server'] },
];

export function NetworkWorkspace({ initialTopology, problem, onTopologyChange, embedded = false, courseLesson, guideRequest = 0, onGuideComplete, demo = false, objectives, busy = false }) {
  const [history, updateHistory] = useReducer(networkHistoryReducer, initialTopology,
    value => createNetworkHistory(value ? structuredClone(value) : emptyTopology()));
  const topology = history.present;
  const editable = id => !problem || problem.permissions.configure.includes(id) || (problem.permissions.devices && !problem.topology.devices.some(device => device.id === id));
  const removable = id => !problem || (problem.permissions.devices && !problem.topology.devices.some(device => device.id === id));
  const cablesEditable = !problem || problem.permissions.cables;
  const devicesEditable = !problem || problem.permissions.devices;
  const [deviceSearch, setDeviceSearch] = useState('');
  const searchTerms = deviceSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matchesSearch = (...labels) => {
    const text = labels.join(' ').toLowerCase();
    return searchTerms.every(term => text.includes(term));
  };
  const labDevices = problem ? topology.devices.filter(device => matchesSearch(device.name, device.type, DEVICE_TYPES[device.type].label)) : [];
  const paletteGroups = !devicesEditable ? [] : DEVICE_GROUPS.map(group => ({
    ...group,
    types: problem ? group.types : group.types.filter(type => matchesSearch(type, DEVICE_TYPES[type].label, group.label)),
  })).filter(group => group.types.length > 0);
  const playback = usePacketPlayback();
  const dispatch = action => {
    if ((action.type === 'add' && !devicesEditable) || (action.type === 'delete-device' && !removable(action.id)) ||
      (['connect', 'delete-cable'].includes(action.type) && !cablesEditable) || (action.type === 'configure' && !editable(action.id))) return;
    playback.clear(); updateHistory({ type: 'edit', operation: action });
  };
  const spanningTree = useMemo(() => getStpState(topology), [topology]);
  const [stpVlan, setStpVlan] = useState(1);
  const stpVlans = [...new Set(Object.values(spanningTree.devices).flatMap(device => Object.keys(device.vlans).map(Number)))].sort((a, b) => a - b);
  const visibleStpVlan = stpVlans.includes(stpVlan) ? stpVlan : stpVlans[0] || 1;
  const [tool, setTool] = useState('select');
  const [selected, setSelected] = useState(null);
  const [source, setSource] = useState(null);
  const [cursor, setCursor] = useState({ x: 0, y: 0 });
  const [message, setMessage] = useState(initialTopology?.devices.length ? 'Select a device to inspect its interfaces.' : 'Add a device to begin.');
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
  const [size, setSize] = useState({ width: 1000, height: 650 });
  const [isDragging, setIsDragging] = useState(false);
  const [settingsDeviceId, setSettingsDeviceId] = useState(null);
  const [addressTableOpen, setAddressTableOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [lessonGuide, setLessonGuide] = useState(false);
  const [configurationGuide, setConfigurationGuide] = useState(null);
  useEffect(() => {
    if (!guideRequest || !courseLesson) return;
    const configuration = settingsLessonGuide(courseLesson);
    if (configuration) {
      setGuideOpen(false);
      setConfigurationGuide({ ...configuration, lesson: courseLesson });
    } else { setLessonGuide(true); setGuideOpen(true); }
  }, [guideRequest, courseLesson]);
  const [inspectorTab, setInspectorTab] = useState('device');
  const [simulationSourceId, setSimulationSourceId] = useState('');
  const [highlightedLinks, setHighlightedLinks] = useState([]);
  const svgRef = useRef(null);
  const stageRef = useRef(null);
  const workspaceRef = useRef(null);
  const objectivesDialog = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);
  const dragRef = useRef(null);
  const libraryRef = useRef(null), toolbarRef = useRef(null), inspectorRef = useRef(null);
  const guideReturnTab = useRef('device');
  const guideButtonRef = useRef(null);
  const gridId = useId().replace(/:/g, '');
  const selectedDevice = selected?.kind === 'device' ? topology.devices.find(device => device.id === selected.id) : null;
  const selectedCable = selected?.kind === 'cable' ? topology.cables.find(cable => cable.id === selected.id) : null;
  const focusDevice = device => {
    setSelected({ kind: 'device', id: device.id });
    setInspectorTab('device');
    setView(fitTopology([device], size.width, size.height, 1));
  };
  const sourceDevice = topology.devices.find(device => device.id === source?.deviceId);
  const settingsDevice = topology.devices.find(device => device.id === settingsDeviceId);
  const wifiLinks = wirelessConnections(topology);
  const activePacketDevice = playback.event?.deviceId;
  const tracedLinks = playback.session ? playback.session.trace.slice(0, playback.index + 1).map(event => event.linkId).filter(Boolean) : highlightedLinks;
  const canUndo = history.past.length > 0 && !history.transaction;
  const canRedo = history.future.length > 0 && !history.transaction;

  const restoreHistory = direction => {
    if (dragRef.current || (direction === 'undo' ? !canUndo : !canRedo)) return;
    playback.clear();
    setHighlightedLinks([]);
    setSource(null);
    setSelected(null);
    setSimulationSourceId('');
    setSettingsDeviceId(null);
    updateHistory({ type: direction });
    setMessage(direction === 'undo' ? 'Last workspace change undone.' : 'Workspace change restored.');
  };

  const importTopology = imported => {
    playback.clear();
    setHighlightedLinks([]);
    setSelected(null);
    setSource(null);
    setSimulationSourceId('');
    setSettingsDeviceId(null);
    setTool('select');
    setInspectorTab('device');
    updateHistory({ type: 'replace', topology: imported });
    setView(fitTopology(imported.devices, size.width, size.height));
    setMessage('Topology imported. Use Undo to restore the previous topology.');
  };

  useEffect(() => { setHighlightedLinks([]); }, [topology]);
  useEffect(() => { onTopologyChange?.(topology); }, [topology, onTopologyChange]);

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(document.fullscreenElement === workspaceRef.current);
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === workspaceRef.current) await document.exitFullscreen();
      else await workspaceRef.current.requestFullscreen();
    } catch {
      setMessage('Fullscreen is unavailable in this browser or window.');
    }
  };

  useEffect(() => {
    if (selectedDevice && !isBridgeDevice(selectedDevice.type)) setSimulationSourceId(selectedDevice.id);
  }, [selectedDevice?.id]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: Math.max(1, entry.contentRect.width), height: Math.max(1, entry.contentRect.height) }));
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (initialTopology?.devices.length) setView(fitTopology(initialTopology.devices, stageRef.current.clientWidth, stageRef.current.clientHeight));
  }, []);

  const worldPoint = event => {
    const matrix = svgRef.current.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    const point = svgRef.current.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    return point.matrixTransform(matrix.inverse());
  };

  const chooseTool = value => {
    if (value === 'cable' && !cablesEditable) { setMessage('Connections are preset for this problem. Configure the editable devices instead.'); return; }
    setTool(value);
    setSource(null);
    setMessage(value === 'cable' ? 'Choose a free port on the first device, then a port on another device.' : 'Drag devices to arrange them. Drag the background to move around.');
  };

  const addDevice = type => {
    let x = view.x + size.width / view.zoom / 2 - 80;
    let y = view.y + size.height / view.zoom / 2 - 65;
    const center = { x, y };
    let attempt = 0;
    while (topology.devices.some(device => Math.abs(device.x - x) < 190 && Math.abs(device.y - y) < 180)) {
      attempt++;
      const angle = attempt * 2.4;
      const distance = 190 * Math.sqrt(attempt);
      x = center.x + Math.cos(angle) * distance;
      y = center.y + Math.sin(angle) * distance;
    }
    const number = (topology.counts[type] || 0) + 1;
    dispatch({ type: 'add', deviceType: type, x, y });
    setSelected({ kind: 'device', id: `${type}-${number}` });
    setInspectorTab('device');
    setSource(null);
    setTool('select');
    if (x < view.x || x + 160 > view.x + size.width / view.zoom || y < view.y || y + 155 > view.y + size.height / view.zoom) {
      setView(previous => ({ ...previous, x: x + 80 - size.width / previous.zoom / 2, y: y + 65 - size.height / previous.zoom / 2 }));
    }
    setMessage(`${DEVICE_TYPES[type].label} added. Drag it to place it on the canvas.`);
  };

  const choosePort = endpoint => {
    if (!cablesEditable) { setMessage('The connections are locked for this problem.'); return; }
    const device = topology.devices.find(item => item.id === endpoint.deviceId);
    if (source && samePort(source, endpoint)) { setSource(null); setTool('select'); setMessage('Cable cancelled.'); return; }
    if (portInUse(topology, endpoint)) { setMessage('This port already has a cable. Select the cable to remove it.'); return; }
    if (!source) {
      setTool('cable');
      setSource(endpoint);
      setCursor(portPosition(device, endpoint.portId));
      setMessage(`${device.name} / ${endpoint.portId} selected. Choose a port on another device.`);
      return;
    }
    const error = connectionError(topology, source, endpoint);
    if (error) { setMessage(error); return; }
    dispatch({ type: 'connect', from: source, to: endpoint });
    setSelected({ kind: 'cable', id: `cable-${topology.nextCable}` });
    setSource(null);
    setTool('select');
    setMessage('Cable connected. Drag a device to move it or choose a port to start another cable.');
  };

  const removeSelected = () => {
    if (!selected) return;
    dispatch({ type: selected.kind === 'device' ? 'delete-device' : 'delete-cable', id: selected.id });
    if (source?.deviceId === selected.id) setSource(null);
    setSelected(null);
    if (settingsDeviceId === selected.id) setSettingsDeviceId(null);
    setMessage(selected.kind === 'device' ? 'Device and its attached cables removed.' : 'Cable removed. Both ports are available again.');
  };

  const zoomTo = nextZoom => setView(previous => {
    const zoom = Math.max(0.2, Math.min(2, nextZoom));
    return { x: previous.x + size.width / previous.zoom / 2 - size.width / zoom / 2,
      y: previous.y + size.height / previous.zoom / 2 - size.height / zoom / 2, zoom };
  });

  const pointerDown = event => {
    if (event.button !== 0 || dragRef.current || event.target.closest('[data-port]')) return;
    const deviceElement = event.target.closest('[data-device]');
    const cableElement = event.target.closest('[data-cable]');
    svgRef.current.focus({ preventScroll: true });
    if (cableElement) { setSelected({ kind: 'cable', id: cableElement.dataset.cable }); setInspectorTab('device'); return; }
    if (deviceElement) {
      const device = topology.devices.find(item => item.id === deviceElement.dataset.device);
      setSelected({ kind: 'device', id: device.id });
      if (!playback.playing) setInspectorTab('device');
      if (tool === 'cable') { setMessage('Click one of the small ports below the device to connect a cable.'); return; }
      updateHistory({ type: 'begin' });
      dragRef.current = { kind: 'device', id: device.id, start: worldPoint(event), x: device.x, y: device.y, pointerId: event.pointerId };
    } else {
      setSelected(null);
      dragRef.current = { kind: 'pan', clientX: event.clientX, clientY: event.clientY, x: view.x, y: view.y, pointerId: event.pointerId };
    }
    svgRef.current.setPointerCapture(event.pointerId);
    setIsDragging(true);
    event.preventDefault();
  };

  const pointerMove = event => {
    const point = worldPoint(event);
    if (source) setCursor(point);
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.kind === 'device') dispatch({ type: 'move', id: drag.id, x: drag.x + point.x - drag.start.x, y: drag.y + point.y - drag.start.y });
    else setView(previous => ({ ...previous, x: drag.x - (event.clientX - drag.clientX) / previous.zoom, y: drag.y - (event.clientY - drag.clientY) / previous.zoom }));
  };
  const finishPointer = event => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    if (dragRef.current.kind === 'device') updateHistory({ type: 'commit' });
    dragRef.current = null;
    setIsDragging(false);
    if (svgRef.current.hasPointerCapture(event.pointerId)) svgRef.current.releasePointerCapture(event.pointerId);
  };

  const keyDown = event => {
    if (settingsDeviceId || addressTableOpen || guideOpen || configurationGuide || event.defaultPrevented) return;
    if (event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      const key = event.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        restoreHistory(key === 'y' || event.shiftKey ? 'redo' : 'undo');
        return;
      }
    }
    if (event.target.closest('button')) return;
    if (event.key === 'Escape') { setSource(null); setTool('select'); setMessage('Selection mode.'); }
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); removeSelected(); }
    if (selectedDevice && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const step = event.shiftKey ? 50 : 10;
      dispatch({ type: 'move', id: selectedDevice.id, x: selectedDevice.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
        y: selectedDevice.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0) });
    }
  };

  const endpointLabel = endpoint => `${topology.devices.find(device => device.id === endpoint.deviceId)?.name || 'Device'} · ${endpoint.portId}`;

  return (
    <div className={`nl-page${embedded ? ' nl-embedded' : ''}`} onKeyDown={keyDown}>
      {!embedded && <div className="nl-page-header">
        <div className="nl-title-lockup">
          <svg className="nl-title-circuit" viewBox="0 0 480 96" fill="none" aria-hidden="true">
            <path className="nl-title-trace" d="M12 48H58L78 24H130M350 24H402L422 48H468M58 48L82 72H130M350 72H398L422 48" />
            <path className="nl-title-signal nl-title-signal-left" pathLength="100" d="M12 48H58L78 24H130" />
            <path className="nl-title-signal nl-title-signal-right" pathLength="100" d="M350 72H398L422 48H468" />
            <g className="nl-title-nodes"><circle cx="12" cy="48" r="3" /><circle cx="58" cy="48" r="3" /><circle cx="130" cy="24" r="2" /><circle cx="130" cy="72" r="2" /><circle cx="350" cy="24" r="2" /><circle cx="350" cy="72" r="2" /><circle cx="422" cy="48" r="3" /><circle cx="468" cy="48" r="3" /></g>
          </svg>
          <h1>Network Lab</h1>
        </div>
        <div className="nl-example-actions"><Link className="nl-practice-link" to="/network-lab/problems">Practice problems <ArrowUpRight size={15} /></Link></div>
      </div>}
      {demo && <div className="nl-example-note"><p><strong>NAT / PAT demo.</strong> Select Inside PC &rarr; Simulate &rarr; Ping or HTTP to <strong>198.51.100.10</strong> to see PAT. Select Outside web server &rarr; HTTP to <strong>203.0.113.50</strong> to test static NAT. Edit NAT edge &rarr; NAT / PAT to experiment. This is a simulated network, not a real Internet connection.</p></div>}
      <div className="nl-workspace-view" ref={workspaceRef}>
      <div className="nl-workspace" inert={busy ? '' : undefined} aria-busy={busy}>
        <div ref={toolbarRef} className="nl-toolbar">
          <div className="nl-tools" role="group" aria-label="Canvas tools">
            <button type="button" aria-pressed={tool === 'select'} onClick={() => chooseTool('select')}><MousePointer2 size={15} />Select</button>
            <button type="button" aria-pressed={tool === 'cable'} onClick={() => chooseTool('cable')}><Cable size={16} />Cable</button>
            <button type="button" aria-pressed={inspectorTab === 'simulation'} onClick={() => setInspectorTab('simulation')}><FlaskConical size={15} />Simulate</button>
            <button type="button" aria-haspopup="dialog" onClick={() => setAddressTableOpen(true)}><TableProperties size={15} />Address table</button>
            <button type="button" aria-haspopup="dialog" disabled={isDragging} onClick={() => setFilesOpen(true)}><ArrowDownUp size={15} />Import / Export</button>
            {objectives && <button type="button" className="nl-objectives-button" aria-haspopup="dialog" onClick={() => objectivesDialog.current.showModal()}><ListChecks size={16} />Objectives</button>}
            <div className="nl-history-tools" role="group" aria-label="Workspace history">
              <button type="button" className="nl-icon-button" disabled={!canUndo} onClick={() => restoreHistory('undo')} aria-label="Undo last change" title="Undo (Ctrl/⌘ Z)"><Undo2 size={16} /></button>
              <button type="button" className="nl-icon-button" disabled={!canRedo} onClick={() => restoreHistory('redo')} aria-label="Redo last change" title="Redo (Ctrl/⌘ Shift Z or Ctrl Y)"><Redo2 size={16} /></button>
            </div>
          </div>
          <div className="nl-view-tools">{stpVlans.length > 0 && <label className="nl-stp-canvas-control">STP VLAN<select aria-label="Canvas spanning-tree VLAN" value={visibleStpVlan} onChange={e => setStpVlan(Number(e.target.value))}>{stpVlans.map(id => <option key={id} value={id}>{id}</option>)}</select></label>}<button type="button" className="nl-icon-button" aria-label="Zoom out" onClick={() => zoomTo(view.zoom / 1.2)}><Minus size={15} /></button><span>{Math.round(view.zoom * 100)}%</span><button type="button" className="nl-icon-button" aria-label="Zoom in" onClick={() => zoomTo(view.zoom * 1.2)}><Plus size={15} /></button><span className="nl-toolbar-separator" /><button type="button" className="nl-fit-button" onClick={() => setView(fitTopology(topology.devices, size.width, size.height))}><Scan size={15} />Fit view</button><button type="button" className="nl-fit-button" aria-pressed={fullscreen} onClick={toggleFullscreen}>{fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}{fullscreen ? 'Exit fullscreen' : 'Fullscreen'}</button></div>
        </div>
        <aside ref={libraryRef} className="nl-sidebar">
          <div className="nl-sidebar-heading"><h2>{problem ? 'Lab devices' : 'Device library'}</h2><span>{topology.devices.length} devices</span></div>
          <label className="nl-device-search">
            <Search size={14} aria-hidden="true" />
            <input type="search" aria-label={problem ? 'Search lab devices' : 'Search device library'} placeholder="Search devices" value={deviceSearch} onChange={event => setDeviceSearch(event.target.value)} />
          </label>
          <p className="nl-library-hint">{problem ? 'Select a device to locate it on the canvas.' : 'Choose a device to add it to your network.'}</p>
          {problem && <div className="nl-lab-device-list">{labDevices.map(device => <button type="button" key={device.id} className={`nl-palette-device${selectedDevice?.id === device.id ? ' is-selected' : ''}`} onClick={() => focusDevice(device)}><NetworkDeviceArtwork type={device.type} className="nl-palette-art" /><span className="nl-palette-label"><strong>{device.name}</strong><small>{editable(device.id) ? 'Editable' : 'Preset configuration'}</small></span></button>)}</div>}
          {!(problem ? labDevices.length : paletteGroups.length) && <p className="nl-library-hint" role="status">{searchTerms.length ? 'No matching devices.' : 'No devices in this lab yet.'}</p>}
          {problem && devicesEditable && <h3 className="nl-add-device-heading">Add devices</h3>}
          {devicesEditable && <div className="nl-device-palette">{paletteGroups.map(group => <div className="nl-device-group" key={group.label}><h3>{group.label}</h3><div>{group.types.map(type => {
            const config = DEVICE_TYPES[type];
            return (
            <button key={type} type="button" className="nl-palette-device" onClick={() => addDevice(type)}>
              <NetworkDeviceArtwork type={type} className="nl-palette-art" />
              <span className="nl-palette-label"><strong>{config.label}</strong><small>{config.ports.length} {config.ports.length === 1 ? 'port' : 'ports'}{hasWireless(type) ? ' + Wi-Fi' : ''}</small></span><Plus size={15} aria-hidden="true" />
            </button>
          ); })}</div></div>)}</div>}
        </aside>
        <section className="nl-editor" aria-label="Topology editor">
          <header className="nl-editor-heading">
            <h2><Network size={15} aria-hidden="true" />Topology</h2>
            <span className="nl-topology-count">{topology.devices.length} devices<span>&middot;</span>{topology.cables.length} cables</span>
          </header>
          <div className={`nl-stage${isDragging ? ' is-dragging' : ''}${tool === 'cable' ? ' is-cabling' : ''}`} ref={stageRef}>
            <svg className="nl-canvas" ref={svgRef} tabIndex={0} role="application" aria-label="Network topology. Drag devices to move them. Click two ports to connect them. Use arrow keys to move a selected device." viewBox={`${view.x} ${view.y} ${size.width / view.zoom} ${size.height / view.zoom}`} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={finishPointer} onPointerCancel={finishPointer} onLostPointerCapture={finishPointer}>
              <defs><pattern id={gridId} width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.8" className="nl-grid-dot" /></pattern></defs>
              <rect x={view.x} y={view.y} width={size.width / view.zoom} height={size.height / view.zoom} fill={`url(#${gridId})`} />
              {topology.cables.map(cable => {
                const from = topology.devices.find(device => device.id === cable.from.deviceId);
                const to = topology.devices.find(device => device.id === cable.to.deviceId);
                const start = portPosition(from, cable.from.portId), end = portPosition(to, cable.to.portId);
                const d = cablePath(start, end);
                const stpPorts = [cable.from, cable.to].map(point => spanningTree.ports[stpPortKey(point.deviceId, point.portId, visibleStpVlan)]).filter(Boolean);
                const standby = stpPorts.find(port => ['blocking', 'discarding'].includes(port.state));
                const bend = Math.max(55, Math.abs(start.x - end.x) * .3, Math.abs(start.y - end.y) * .4);
                return <g key={cable.id} data-cable={cable.id} className={`nl-cable${selectedCable?.id === cable.id ? ' selected' : ''}${tracedLinks.includes(cable.id) ? ' traced' : ''}${standby ? ' is-stp-blocked' : ''}`} role="button" tabIndex={0} aria-label={`Cable: ${endpointLabel(cable.from)} to ${endpointLabel(cable.to)}`} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected({ kind: 'cable', id: cable.id }); } }}><path d={d} className="nl-cable-hit" /><path d={d} className="nl-cable-line" />{standby && <g className="nl-stp-cable-label" transform={`translate(${(start.x + end.x) / 2},${(start.y + end.y) / 2 + bend * .75})`}><rect x="-27" y="-9" width="54" height="18" rx="4" /><text textAnchor="middle" y="3">{standby.state === 'blocking' ? 'BLOCK' : 'DISCARD'}</text></g>}<title>{endpointLabel(cable.from)} → {endpointLabel(cable.to)}</title></g>;
              })}
              {sourceDevice && <path d={cablePath(portPosition(sourceDevice, source.portId), cursor)} className="nl-cable-preview" />}
              {wifiLinks.map(link => {
                const from = topology.devices.find(device => device.id === link.from.deviceId);
                const to = topology.devices.find(device => device.id === link.to.deviceId);
                return <path key={link.id} d={`M ${from.x + 80} ${from.y + 40} L ${to.x + 80} ${to.y + 40}`} className={`nl-wifi-link${tracedLinks.includes(link.id) ? ' traced' : ''}`}><title>{from.name} ↔ {to.name}: Wi-Fi</title></path>;
              })}
              {topology.devices.map(device => {
                const config = DEVICE_TYPES[device.type];
                return <g key={device.id} data-device={device.id} transform={`translate(${device.x} ${device.y})`} className={`nl-device${selectedDevice?.id === device.id ? ' selected' : ''}${activePacketDevice === device.id ? playback.event.status === 'blocked' ? ' packet-blocked' : ' packet-active' : ''}`} style={{ '--device-color': config.color }} role="button" tabIndex={0} aria-label={`${device.name}, ${config.label}. ${editable(device.id) ? 'Double-click to configure.' : 'Preset configuration.'} Select and use arrow keys to move.`} onDoubleClick={event => { if (!event.target.closest('[data-port]') && editable(device.id)) setSettingsDeviceId(device.id); }} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); setSelected({ kind: 'device', id: device.id }); setInspectorTab('device'); if (event.key === 'Enter' && editable(device.id)) setSettingsDeviceId(device.id); } }}>
                  <rect x="-10" y="-26" width="180" height="177" rx="12" className="nl-device-outline" />
                  <text x="80" y="-9" textAnchor="middle" className="nl-device-name">{device.name}</text>
                  {spanningTree.devices[device.id]?.vlans[visibleStpVlan]?.isRoot && <g className="nl-stp-root-marker" transform="translate(80,-41)"><rect x="-47" y="-10" width="94" height="19" rx="4" /><text textAnchor="middle" y="3">ROOT / VLAN {visibleStpVlan}</text></g>}
                  <NetworkDeviceArtwork type={device.type} width="160" height="112" />
                  {config.ports.map(portId => {
                    const point = portPosition(device, portId);
                    const endpoint = { deviceId: device.id, portId };
                    const occupied = portInUse(topology, endpoint);
                    const stpPort = spanningTree.ports[stpPortKey(device.id, portId, visibleStpVlan)];
                    return <g key={portId} data-port={portId} className={`nl-port${occupied ? ' occupied' : ''}${source && samePort(source, endpoint) ? ' pending' : ''}${stpPort && ['blocking', 'discarding'].includes(stpPort.state) ? ' is-stp-blocked' : ''}`} role="button" tabIndex={0} aria-label={`${device.name} ${portId}: ${occupied ? 'connected' : 'available'}`} onPointerDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); choosePort(endpoint); }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); choosePort(endpoint); } }}>
                      <path d={`M ${point.x - device.x} 110 V 123`} className="nl-port-stem" /><circle cx={point.x - device.x} cy="128" r="11" className="nl-port-hit" /><rect x={point.x - device.x - 4} y="124" width="8" height="8" rx="2" className="nl-port-mark" /><title>{device.name} · {portId} · {occupied ? 'Connected' : 'Click to connect'}</title>
                    </g>;
                  })}
                </g>;
              })}
              <PacketMarker playback={playback} topology={topology} />
            </svg>
            {!topology.devices.length && <div className="nl-empty-canvas">
              <div className="nl-empty-art" aria-hidden="true"><NetworkDeviceArtwork type="pc" /><i /><NetworkDeviceArtwork type="switch" /><i /><NetworkDeviceArtwork type="router" /></div>
              <h2>{devicesEditable ? 'Build a topology' : 'Empty topology'}</h2>
              {devicesEditable && <><p>Choose devices from the library and connect their Ethernet ports.</p>
                <button type="button" className="nl-first-device" onClick={() => addDevice('pc')}><Plus size={15} />Add a PC</button></>}
            </div>}
          </div>
          <div className={`nl-statusbar${playback.event ? ' is-simulating' : ''}`}>
            {playback.event ? <Activity size={15} /> : tool === 'cable' ? <Cable size={15} /> : <MousePointer2 size={14} />}
            <span role="status">{playback.event ? `${playback.event.phase} \u00b7 ${playback.event.message}` : message}</span>
          </div>
        </section>
        <aside ref={inspectorRef} className="nl-right-panel" aria-label="Network inspector">
          <div className="nl-inspector-tabs" role="tablist" aria-label="Inspector views">{[['device', 'Device', Settings2], ['simulation', 'Simulation', FlaskConical]].map(([id, label, Icon]) => <button key={id} type="button" role="tab" id={`${gridId}-${id}-tab`} aria-selected={inspectorTab === id} aria-controls={`${gridId}-${id}-panel`} tabIndex={inspectorTab === id ? 0 : -1} onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 'device' : event.key === 'End' ? 'simulation' : id === 'device' ? 'simulation' : 'device'; setInspectorTab(next); document.getElementById(`${gridId}-${next}-tab`)?.focus(); } }} onClick={() => setInspectorTab(id)}><Icon size={14} />{label}{id === 'simulation' && playback.playing && <span className="nl-tab-running" />}</button>)}</div>
          <div className="nl-inspector-content">
            <div role="tabpanel" id={`${gridId}-device-panel`} aria-labelledby={`${gridId}-device-tab`} hidden={inspectorTab !== 'device'}>
              <NetworkInspector stpState={spanningTree} stpVlan={visibleStpVlan} onStpVlanChange={setStpVlan} quickGuide={<button ref={guideButtonRef} type="button" className="nl-quick-guide-button" aria-haspopup="dialog" onClick={() => { guideReturnTab.current = inspectorTab; setLessonGuide(false); setGuideOpen(true); }}><CircleHelp size={17} />Quick Guide</button>} topology={topology} wifiLinks={wifiLinks} device={selectedDevice} cable={selectedCable} readOnly={!editable(selectedDevice?.id)} canDelete={selectedCable ? cablesEditable : removable(selectedDevice?.id)} onConfigure={() => setSettingsDeviceId(selectedDevice.id)} onSimulate={() => { setSimulationSourceId(selectedDevice.id); setInspectorTab('simulation'); }} onDelete={removeSelected} onDeselect={() => setSelected(null)} />
            </div>
            <div role="tabpanel" id={`${gridId}-simulation-panel`} aria-labelledby={`${gridId}-simulation-tab`} hidden={inspectorTab !== 'simulation'}>
              <NetworkTools topology={topology} sourceId={simulationSourceId} sourceEditable={editable(simulationSourceId)} onSourceChange={setSimulationSourceId} activeResult={playback.session} onReset={() => { playback.clear(); setHighlightedLinks([]); }} onResult={result => { setHighlightedLinks(result.links); setMessage(result.message); playback.start(result); }} onDHCP={(id, config) => { const device = topology.devices.find(item => item.id === id); dispatch({ type: 'configure', id, settings: { name: device.name, config } }); }} />
              <PacketControls playback={playback} topology={topology} />
              <div className="nl-simulation-legend"><span><i className="nl-legend-route" />Traced route</span><span><i className="nl-legend-delivered" />Delivered</span><span><i className="nl-legend-blocked" />Blocked</span></div>
            </div>
          </div>
        </aside>
      </div>
      {configurationGuide && <NetworkDeviceSettings key={`course-${courseLesson.id}-${guideRequest}`} device={configurationGuide.device} lessonGuide={configurationGuide} onClose={() => setConfigurationGuide(null)} />}
      {settingsDevice && <NetworkDeviceSettings key={settingsDevice.id} device={settingsDevice} topology={topology} onClose={() => setSettingsDeviceId(null)} onApply={settings => { dispatch({ type: 'configure', id: settingsDevice.id, settings }); setMessage(`${settings.name} configured for this session.`); }} />}
      {addressTableOpen && <NetworkAddressTable topology={topology} editable={editable} onClose={() => setAddressTableOpen(false)} onSelect={id => {
        const device = topology.devices.find(item => item.id === id);
        if (!device) return;
        focusDevice(device);
        setAddressTableOpen(false);
        requestAnimationFrame(() => svgRef.current?.focus({ preventScroll: true }));
      }} />}
      {guideOpen && <NetworkWorkspaceGuide libraryRef={libraryRef} toolbarRef={toolbarRef} canvasRef={stageRef} inspectorRef={inspectorRef}
        devicesEditable={devicesEditable} cablesEditable={cablesEditable} lesson={lessonGuide ? courseLesson : undefined} onComplete={() => { if (!lessonGuide) onGuideComplete?.(); }} onTabChange={setInspectorTab} onClose={() => {
          setGuideOpen(false);
          setInspectorTab(guideReturnTab.current);
          requestAnimationFrame(() => guideButtonRef.current?.focus({ preventScroll: true }));
        }} />}
      {filesOpen && <NetworkTopologyFiles topology={topology} problem={problem} canImport={!courseLesson} onImport={importTopology} onClose={() => setFilesOpen(false)} />}
      {objectives && <dialog ref={objectivesDialog} className="nl-objectives-dialog" onClick={event => { if (isDialogBackdropClick(event)) event.currentTarget.close(); }} aria-labelledby={`${gridId}-objectives-title`} onKeyDown={event => event.stopPropagation()}>
        <header>
          <h2 id={`${gridId}-objectives-title`}>Objectives</h2>
          <button type="button" className="nl-icon-button" aria-label="Close objectives" onClick={() => objectivesDialog.current.close()}><X size={18} /></button>
        </header>
        {objectives}
      </dialog>}
      </div>
    </div>
  );
}

export default function NetworkLab() {
  const { user } = useContext(AuthContext);
  const [params] = useSearchParams();
  const demo = params.get('example') === 'nat-pat';
  const topology = useMemo(() => demo ? createNatExample() : undefined, [demo]);
  return <NetworkWorkspace key={`${user?.id || 'guest'}-${demo ? 'nat' : 'empty'}`} initialTopology={topology} demo={demo} />;
}
