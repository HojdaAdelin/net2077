import { getStpState, stpPortKey } from '../../../backend/network/networkStp';
import '../styles/NetworkStp.css';
import { useCallback, useContext, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { MousePointer2, Cable, Plus, Workflow, ArrowUpRight, Settings2, FlaskConical, CircleHelp, Undo2, Redo2, TableProperties } from 'lucide-react';
import { Activity, Network, Maximize2, Minimize2, ListChecks, Search, ArrowDownUp, ChevronLeft, ChevronRight, LockKeyhole } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import NetworkDeviceArtwork from '../components/NetworkDeviceArtwork';
import NetworkDeviceSettings from '../components/NetworkDeviceSettings';
import NetworkTools from '../components/NetworkTools';
import NetworkInspector from '../components/NetworkInspector';
import NetworkAddressTable from '../components/NetworkAddressTable';
import NetworkProblemPicker from '../components/NetworkProblemPicker';
import NetworkWorkspaceGuide from '../components/NetworkWorkspaceGuide';
import NetworkTopologyFiles from '../components/NetworkTopologyFiles';
import { createNatExample } from '../../../backend/network/networkNatExample';
import { settingsLessonGuide } from '../utils/networkCourseGuide';
import { createNetworkHistory, networkHistoryReducer } from '../utils/networkHistory';
import { usePacketPlayback, PacketControls, PacketMarker } from '../components/PacketPlayback';
import { hasWireless, isBridgeDevice } from '../utils/networkConfig';
import { wirelessConnections } from '../utils/networkSimulation';
import { DEVICE_TYPES, emptyTopology, portPosition, cablePath, connectionError, samePort, fitTopology } from '../utils/networkTopology';
import { arrangeTopology, cableRoute, deviceAddresses, zoomAt } from '../utils/networkCanvas';
import NetworkCanvasDevice from '../components/NetworkCanvasDevice';
import NetworkCanvasControls from '../components/NetworkCanvasControls';
import '../styles/NetworkLab.css';

const DEVICE_GROUPS = [
  { label: 'End devices', types: ['pc', 'laptop', 'smartphone', 'printer'] },
  { label: 'Network devices', types: ['switch', 'router', 'l3switch', 'ap', 'wifiBridge', 'firewall', 'cloud', 'wlc', 'soho', 'hub'] },
  { label: 'Services', types: ['server'] },
];

function PanelHandle({ side, panelId, name, hidden, onToggle }) {
  const Arrow = (side === 'left') !== hidden ? ChevronLeft : ChevronRight;
  const label = `${hidden ? 'Expand' : 'Collapse'} ${name}`;
  return <button type="button" className={`nl-panel-handle nl-panel-${side}`} aria-label={label} title={label}
    aria-controls={panelId} aria-expanded={!hidden} onClick={onToggle}><Arrow size={17} strokeWidth={2.25} /></button>;
}

export function NetworkWorkspace({ initialTopology, problem, onTopologyChange, embedded = false, courseLesson, guideRequest = 0, onGuideComplete, demo = false, objectives, checkButton, result, error, busy = false }) {
  const [history, updateHistory] = useReducer(networkHistoryReducer, initialTopology,
    value => createNetworkHistory(value ? structuredClone(value) : emptyTopology()));
  const topology = history.present;
  // Pointer moves only change coordinates. Recompute protocols and persist once on drop.
  const committed = history.transaction || topology;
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
  const deviceIndex = useMemo(() => new Map(topology.devices.map(device => [device.id, device])), [topology.devices]);
  const addresses = useMemo(() => new Map(topology.devices.map(device => [device.id, deviceAddresses(device)])), [topology.devices]);
  const portPeers = useMemo(() => {
    const peers = new Map();
    const add = (a, b) => {
      if (!peers.has(a.deviceId)) peers.set(a.deviceId, new Map());
      const device = deviceIndex.get(b.deviceId);
      peers.get(a.deviceId).set(a.portId, { device, label: device.name + ' · ' + b.portId });
    };
    for (const { from, to } of topology.cables) { add(from, to); add(to, from); }
    return peers;
  }, [deviceIndex, topology.cables]);
  const labDevices = topology.devices.filter(device => matchesSearch(device.name, device.type,
    DEVICE_TYPES[device.type].label, ...addresses.get(device.id).map(item => item.address)));
  const paletteGroups = !devicesEditable ? [] : DEVICE_GROUPS.map(group => ({
    ...group,
    types: group.types.filter(type => matchesSearch(type, DEVICE_TYPES[type].label, group.label)),
  })).filter(group => group.types.length > 0);
  const playback = usePacketPlayback();
  const dispatch = action => {
    if ((action.type === 'add' && !devicesEditable) || (action.type === 'delete-device' && !removable(action.id)) ||
      (['connect', 'delete-cable'].includes(action.type) && !cablesEditable) || (action.type === 'configure' && !editable(action.id))) return;
    playback.clear(); updateHistory({ type: 'edit', operation: action });
  };
  const spanningTree = useMemo(() => getStpState(committed), [committed]);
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
  const [pickerOpen, setPickerOpen] = useState(false);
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
  const [inspectorTab, selectInspector] = useState('device');
  const [libraryHidden, setLibraryHidden] = useState(false);
  const [inspectorHidden, setInspectorHidden] = useState(false);
  const [leftTab, setLeftTab] = useState(problem ? 'brief' : 'library');
  const [mobileSide, setMobileSide] = useState('left');
  const [labels, setLabels] = useState(true);
  const setInspectorTab = useCallback(tab => {
    selectInspector(tab);
    if (tab === 'simulation') setInspectorHidden(false);
    setMobileSide('right');
  }, []);
  const showLeft = tab => {
    setLeftTab(tab);
    setLibraryHidden(false);
    setMobileSide('left');
  };
  const [simulationSourceId, setSimulationSourceId] = useState('');
  const [highlightedLinks, setHighlightedLinks] = useState([]);
  const currentDevices = useRef(topology.devices);
  useEffect(() => { currentDevices.current = topology.devices; }, [topology.devices]);
  const svgRef = useRef(null);
  const stageRef = useRef(null);
  const widthBeforeToggle = useRef(null);
  const togglePanel = setHidden => {
    widthBeforeToggle.current = size.width;
    setHidden(hidden => !hidden);
  };
  const workspaceRef = useRef(null);
  const briefRef = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);
  const dragRef = useRef(null);
  const libraryRef = useRef(null), toolbarRef = useRef(null), inspectorRef = useRef(null);
  const guideReturnTab = useRef('device');
  const guideButtonRef = useRef(null);
  const gridId = useId().replace(/:/g, '');
  const selectedDevice = selected?.kind === 'device' ? deviceIndex.get(selected.id) : null;
  const selectedCable = selected?.kind === 'cable' ? topology.cables.find(cable => cable.id === selected.id) : null;
  const focusDevice = device => {
    setSelected({ kind: 'device', id: device.id });
    setInspectorTab('device');
    setView(fitTopology([device], size.width, size.height, 1));
  };
  const sourceDevice = deviceIndex.get(source?.deviceId);
  const settingsDevice = deviceIndex.get(settingsDeviceId);
  const wifiLinks = useMemo(() => wirelessConnections(committed), [committed]);
  const activePacketDevice = playback.event?.deviceId;
  const tracedLinks = playback.session ? playback.session.trace.slice(0, playback.index + 1).map(event => event.linkId).filter(Boolean) : highlightedLinks;
  const canUndo = history.past.length > 0 && !history.transaction;
  const canRedo = history.future.length > 0 && !history.transaction;

  useEffect(() => {
    if (!result) return;
    showLeft('brief');
    const frame = requestAnimationFrame(() => {
      const goals = briefRef.current?.querySelector('.nlp-objectives');
      if (goals) {
        briefRef.current.scrollTop = goals.offsetTop;
        if (window.matchMedia('(max-width: 900px)').matches) goals.scrollIntoView({ block: 'nearest' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [result]);

  const restoreHistory = direction => {
    if (dragRef.current || (direction === 'undo' ? !canUndo : !canRedo)) return;
    playback.clear();
    setHighlightedLinks([]);
    setSource(null);
    setSelected(null);
    setSimulationSourceId('');
    setSettingsDeviceId(null);
    const next = direction === 'undo' ? history.past.at(-1) : history.future[0];
    if (next.devices.length && !next.devices.some(device =>
      device.x + 160 > view.x && device.x < view.x + size.width / view.zoom &&
      device.y + 128 > view.y && device.y < view.y + size.height / view.zoom)) {
      setView(fitTopology(next.devices, size.width, size.height));
    }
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

  const fitView = () => setView(fitTopology(topology.devices, size.width, size.height));
  const arrange = () => {
    if (dragRef.current || topology.devices.length < 2) return;
    const arranged = arrangeTopology(topology, wifiLinks);
    if (arranged.devices.some((device, i) => device.x !== topology.devices[i].x || device.y !== topology.devices[i].y)) {
      updateHistory({ type: 'replace', topology: arranged });
      setMessage('Devices arranged. Undo restores the previous layout.');
    }
    setView(fitTopology(arranged.devices, size.width, size.height));
    setSource(null);
    setTool('select');
  };
  useEffect(() => { setHighlightedLinks([]); }, [topology]);
  useEffect(() => { onTopologyChange?.(committed); }, [committed, onTopologyChange]);
  useEffect(() => {
    inspectorRef.current?.querySelector('.nl-inspector-content')?.scrollTo(0, 0);
  }, [selected?.id, inspectorTab]);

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
    const stage = stageRef.current;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width <= 0 || height <= 0) return;
      setSize({ width, height });
      const previousWidth = widthBeforeToggle.current;
      widthBeforeToggle.current = null;
      if (previousWidth === null) setView(fitTopology(currentDevices.current, width, height));
      else setView(view => ({ ...view, x: view.x + (previousWidth - width) / (2 * view.zoom) }));
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    const zoomWithWheel = event => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      if (dragRef.current) return;
      const rect = svg.getBoundingClientRect();
      setView(previous => zoomAt(previous, event.clientX - rect.left, event.clientY - rect.top,
        Math.exp(-Math.sign(event.deltaY) * .12)));
    };
    svg.addEventListener('wheel', zoomWithWheel, { passive: false });
    return () => svg.removeEventListener('wheel', zoomWithWheel);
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

  const addDevice = (type, point) => {
    if (!devicesEditable) return;
    if (problem && topology.devices.length >= 40) { setMessage('This lab allows up to 40 devices.'); return; }
    let x = (point?.x ?? view.x + size.width / view.zoom / 2) - 80;
    let y = (point?.y ?? view.y + size.height / view.zoom / 2) - 65;
    const center = { x, y };
    const adjacent = [[-220, 0], [220, 0], [0, -190], [0, 190]];
    let attempt = 0;
    while (topology.devices.some(device => Math.abs(device.x - x) < 190 && Math.abs(device.y - y) < 180)) {
      // Fill the row around the first device before looking farther away.
      if (attempt < adjacent.length) {
        const [dx, dy] = adjacent[attempt++];
        x = center.x + dx;
        y = center.y + dy;
        continue;
      }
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
    if (x < view.x || x + 160 > view.x + size.width / view.zoom || y - 15 < view.y || y + 155 > view.y + size.height / view.zoom) {
      if (point) setView(previous => ({ ...previous, x: x + 80 - size.width / previous.zoom / 2, y: y + 65 - size.height / previous.zoom / 2 }));
      else setView(fitTopology([...topology.devices, { x, y }], size.width, size.height, view.zoom));
    }
    setMessage(`${DEVICE_TYPES[type].label} added. Drag it to place it on the canvas.`);
  };

  const choosePort = endpoint => {
    const attached = topology.cables.find(link => samePort(link.from, endpoint) || samePort(link.to, endpoint));
    if (attached && !source) {
      setSelected({ kind: 'cable', id: attached.id });
      setInspectorTab('device');
      setTool('select');
      setMessage('Inspecting ' + endpointLabel(attached.from) + ' ↔ ' + endpointLabel(attached.to));
      return;
    }
    if (!cablesEditable) { setMessage('The connections are locked for this problem.'); return; }
    const device = deviceIndex.get(endpoint.deviceId);
    if (source && samePort(source, endpoint)) { setSource(null); setTool('select'); setMessage('Cable cancelled.'); return; }
    if (attached) { setMessage('This port already has a cable. Select the cable to remove it.'); return; }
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
    setInspectorTab('device');
    setSelected({ kind: 'cable', id: `cable-${topology.nextCable}` });
    setSource(null);
    setTool('select');
    setMessage('Cable connected. Drag a device to move it or choose a port to start another cable.');
  };

  const removeSelected = () => {
    if (!selected) return;
    if (selected.kind === 'device' ? !removable(selected.id) : !cablesEditable) {
      setMessage('This item is required by the lab and cannot be removed.');
      return;
    }
    dispatch({ type: selected.kind === 'device' ? 'delete-device' : 'delete-cable', id: selected.id });
    if (source?.deviceId === selected.id) setSource(null);
    setSelected(null);
    if (settingsDeviceId === selected.id) setSettingsDeviceId(null);
    setMessage(selected.kind === 'device' ? 'Device and its attached cables removed.' : 'Cable removed. Both ports are available again.');
  };

  const zoomBy = factor => setView(previous => zoomAt(previous, size.width / 2, size.height / 2, factor));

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
      if (tool === 'cable') { setMessage('Pick a free port on the device or in the inspector.'); return; }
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
    if (busy || filesOpen || pickerOpen || settingsDeviceId || addressTableOpen || guideOpen || configurationGuide || event.defaultPrevented) return;
    if (event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      const key = event.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        restoreHistory(key === 'y' || event.shiftKey ? 'redo' : 'undo');
        return;
      }
    }
    if (event.key === 'Escape') { chooseTool('select'); return; }
    if (event.target.closest('button') || event.metaKey || event.ctrlKey || event.altKey || dragRef.current) return;
    if (event.key.toLowerCase() === 'f') fitView();
    if (event.key.toLowerCase() === 'c') chooseTool('cable');
    if (event.key.toLowerCase() === 'v') chooseTool('select');
    if (event.key === '+' || event.key === '=') zoomBy(1.2);
    if (event.key === '-') zoomBy(1 / 1.2);
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); removeSelected(); }
    if (selectedDevice && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const step = event.shiftKey ? 50 : 10;
      dispatch({ type: 'move', id: selectedDevice.id, x: selectedDevice.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
        y: selectedDevice.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0) });
    }
  };

  const openGuide = () => {
    guideReturnTab.current = inspectorTab;
    setLessonGuide(false);
    setGuideOpen(true);
  };
  const endpointLabel = endpoint => `${deviceIndex.get(endpoint.deviceId)?.name || 'Device'} · ${endpoint.portId}`;

  return (
    <div className={`nl-page${embedded ? ' nl-embedded' : ''}`} onKeyDown={keyDown}>
      {!embedded && <header className="nl-page-header">
        <h1>Network Lab <span>/</span> <strong>Sandbox</strong></h1>
        <Link className="nl-practice-link" to="/network-lab/problems">Practice labs <ArrowUpRight size={15} /></Link>
      </header>}
      {demo && <div className="nl-example-note"><p><strong>NAT / PAT demo.</strong> Select Inside PC &rarr; Simulate &rarr; Ping or HTTP to <strong>198.51.100.10</strong> to see PAT. Select Outside web server &rarr; HTTP to <strong>203.0.113.50</strong> to test static NAT. Edit NAT edge &rarr; NAT / PAT to experiment. This is a simulated network, not a real Internet connection.</p></div>}
      <div className={`nl-workspace-view${guideOpen ? ' is-guiding' : ''}`} ref={workspaceRef}>
      {error && <p className="nlp-error" role="alert">{error}</p>}
      <div className={`nl-workspace${problem ? ' is-problem' : ''}${libraryHidden && !guideOpen ? ' hide-library' : ''}${inspectorHidden && !guideOpen ? ' hide-inspector' : ''} mobile-${mobileSide}`} inert={busy ? '' : undefined} aria-busy={busy}>
        <div ref={toolbarRef} className="nl-toolbar">
          <div className="nl-tools" role="group" aria-label="Canvas tools">
            <button type="button" title="Select (V)" aria-label="Select" aria-pressed={tool === 'select'} onClick={() => chooseTool('select')}><MousePointer2 size={16} /><span>Select</span></button>
            <button type="button" title={cablesEditable ? 'Cable (C)' : 'Connections are preset'} aria-label="Cable" disabled={!cablesEditable} aria-pressed={tool === 'cable'} onClick={() => chooseTool('cable')}>{cablesEditable ? <Cable size={17} /> : <LockKeyhole size={15} />}<span>Cable</span></button>
            <button type="button" title="Arrange connected devices" aria-label="Auto arrange" disabled={topology.devices.length < 2 || isDragging} onClick={arrange}><Workflow size={16} /><span>Arrange</span></button>
            <div className="nl-history-tools" role="group" aria-label="Workspace history">
              <button type="button" className="nl-icon-button" disabled={!canUndo} onClick={() => restoreHistory('undo')} aria-label="Undo last change" title="Undo (Ctrl/⌘ Z)"><Undo2 size={16} /></button>
              <button type="button" className="nl-icon-button" disabled={!canRedo} onClick={() => restoreHistory('redo')} aria-label="Redo last change" title="Redo (Ctrl/⌘ Shift Z or Ctrl Y)"><Redo2 size={16} /></button>
            </div>
          </div>
          <div className="nl-tools" role="group" aria-label="Network tools">
            {!embedded && <button type="button" className="nl-choose-problem" title="Choose a problem" aria-label="Choose a problem" aria-haspopup="dialog" disabled={isDragging} onClick={() => setPickerOpen(true)}><ListChecks size={17} /><span>Problems</span></button>}
            <button type="button" title="Run simulation" aria-label="Simulate" aria-pressed={!inspectorHidden && inspectorTab === 'simulation'} onClick={() => setInspectorTab('simulation')}><FlaskConical size={16} /><span>Simulate</span></button>
            <button type="button" aria-haspopup="dialog" title="Address table" aria-label="Address table" onClick={() => setAddressTableOpen(true)}><TableProperties size={16} /><span>Address table</span></button>
            <button type="button" aria-haspopup="dialog" title="Import / Export" aria-label="Import / Export" disabled={isDragging} onClick={() => setFilesOpen(true)}><ArrowDownUp size={16} /><span>Files</span></button>
            <button type="button" aria-label="Quick Guide" title="Quick Guide" aria-haspopup="dialog" onClick={openGuide}><CircleHelp size={17} /></button>
            <button type="button" aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} aria-pressed={fullscreen} onClick={toggleFullscreen}>{fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
            {fullscreen && checkButton && <div className="nl-fullscreen-check">{checkButton}</div>}
          </div>
        </div>
        <div className="nl-mobile-tabs" role="group" aria-label="Workspace panels">
          {problem && <button type="button" aria-pressed={mobileSide === 'left' && leftTab === 'brief'} onClick={() => showLeft('brief')}>Brief</button>}
          <button type="button" aria-pressed={mobileSide === 'left' && leftTab === 'library'} onClick={() => showLeft('library')}>Devices</button>
          <button type="button" aria-pressed={mobileSide === 'right' && inspectorTab === 'device'} onClick={() => setInspectorTab('device')}>Inspector</button>
          <button type="button" aria-pressed={mobileSide === 'right' && inspectorTab === 'simulation'} onClick={() => setInspectorTab('simulation')}>Simulation</button>
        </div>
        <aside id={`${gridId}-library`} className="nl-sidebar" aria-label="Workspace resources">
          {problem && <div className="nl-side-tabs" role="group" aria-label="Lab resources">
            <button type="button" aria-pressed={leftTab === 'brief'} onClick={() => showLeft('brief')}><ListChecks size={16} />Lab brief</button>
            <button type="button" aria-pressed={leftTab === 'library'} onClick={() => showLeft('library')}><Network size={15} />Devices</button>
          </div>}
          {objectives && <div ref={briefRef} className="nl-brief-scroll" hidden={leftTab !== 'brief' || guideOpen}>{objectives}</div>}
          <div ref={libraryRef} className="nl-library-scroll" hidden={leftTab !== 'library' && !guideOpen}>
          <div className="nl-sidebar-heading"><h2>{problem ? 'Lab devices' : 'Device library'}</h2><span>{topology.devices.length} on canvas</span></div>
          <label className="nl-device-search">
            <Search size={15} aria-hidden="true" />
            <input type="search" aria-label="Search devices" placeholder="Find device or IP" value={deviceSearch} onChange={event => setDeviceSearch(event.target.value)} />
          </label>
          {labDevices.length > 0 && <div className="nl-lab-device-list">
            {!problem && <h3>On canvas</h3>}
            {labDevices.map(device => <button type="button" key={device.id} className={`nl-palette-device${selectedDevice?.id === device.id ? ' is-selected' : ''}`} onClick={() => focusDevice(device)}>
              <NetworkDeviceArtwork type={device.type} className="nl-palette-art" />
              <span className="nl-palette-label"><strong>{device.name}</strong><small>{addresses.get(device.id)[0]?.address || DEVICE_TYPES[device.type].label}</small></span>
              {!editable(device.id) && <LockKeyhole size={13} aria-label="Preset configuration" />}
            </button>)}
          </div>}
          {!labDevices.length && !paletteGroups.length && <p className="nl-library-hint" role="status">{searchTerms.length ? 'No matching devices.' : 'No devices in this lab yet.'}</p>}
          {devicesEditable && <p className="nl-library-hint">Click to add or drag onto the canvas.</p>}
          {devicesEditable && <div className="nl-device-palette">{paletteGroups.map(group => <div className="nl-device-group" key={group.label}>
            <h3>{group.label}</h3>
            <div>{group.types.map(type => {
              const config = DEVICE_TYPES[type];
              return <button key={type} type="button" draggable className="nl-palette-device"
                onDragStart={event => { event.dataTransfer.setData('application/x-network-device', type); event.dataTransfer.effectAllowed = 'copy'; }}
                onClick={() => addDevice(type)}>
                <NetworkDeviceArtwork type={type} className="nl-palette-art" />
                <span className="nl-palette-label"><strong>{config.label}</strong><small>{config.ports.length ? `${config.ports.length} ${config.ports.length === 1 ? 'port' : 'ports'}${hasWireless(type) ? ' + Wi-Fi' : ''}` : 'Wi-Fi only'}</small></span>
              </button>;
            })}</div>
          </div>)}</div>}
          </div>
        </aside>
        <section className="nl-editor" aria-label="Topology editor">
          <header className="nl-editor-heading">
            <h2><Network size={16} aria-hidden="true" />Topology</h2>
            <span className="nl-topology-count">{topology.devices.length} devices<span>·</span>{topology.cables.length} cables</span>
            {stpVlans.length > 0 && <label className="nl-stp-canvas-control">STP VLAN<select aria-label="Canvas spanning-tree VLAN" value={visibleStpVlan} onChange={event => setStpVlan(Number(event.target.value))}>{stpVlans.map(id => <option key={id} value={id}>{id}</option>)}</select></label>}
          </header>
          <div className={`nl-stage${isDragging ? ' is-dragging' : ''}${tool === 'cable' ? ' is-cabling' : ''}`} ref={stageRef}>
            <svg className="nl-canvas" ref={svgRef} tabIndex={0} role="application" onDragOver={event => {
                if (devicesEditable && event.dataTransfer.types.includes('application/x-network-device')) event.preventDefault();
              }}
              onDrop={event => {
                const type = event.dataTransfer.getData('application/x-network-device');
                if (!devicesEditable || !Object.hasOwn(DEVICE_TYPES, type)) return;
                event.preventDefault();
                addDevice(type, worldPoint(event));
              }}
              aria-label="Network topology. Drag devices to move them. Click two ports to connect them. Use arrow keys to move a selected device." viewBox={`${view.x} ${view.y} ${size.width / view.zoom} ${size.height / view.zoom}`} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={finishPointer} onPointerCancel={finishPointer} onLostPointerCapture={finishPointer}>
              <defs><pattern id={gridId} width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.8" className="nl-grid-dot" /></pattern></defs>
              <rect x={view.x} y={view.y} width={size.width / view.zoom} height={size.height / view.zoom} fill={`url(#${gridId})`} />
              {topology.cables.map(cable => {
                const from = deviceIndex.get(cable.from.deviceId), to = deviceIndex.get(cable.to.deviceId);
                const route = cableRoute(from, to, cable.from.portId, cable.to.portId);
                const stpPorts = [cable.from, cable.to].map(point => spanningTree.ports[stpPortKey(point.deviceId, point.portId, visibleStpVlan)]);
                const standby = stpPorts.find(port => port && ['blocking', 'discarding'].includes(port.state));
                const adjacent = selectedDevice && (from.id === selectedDevice.id || to.id === selectedDevice.id);
                return <g key={cable.id} data-cable={cable.id}
                  className={`nl-cable${selectedCable?.id === cable.id ? ' selected' : ''}${tracedLinks.includes(cable.id) ? ' traced' : ''}${standby ? ' is-stp-blocked' : ''}${adjacent ? ' is-adjacent' : ''}`}
                  role="button" tabIndex={0} aria-label={`Cable: ${endpointLabel(cable.from)} to ${endpointLabel(cable.to)}`}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelected({ kind: 'cable', id: cable.id });
                      setInspectorTab('device');
                    }
                  }}>
                  <path d={route.d} className="nl-cable-hit" /><path d={route.d} className="nl-cable-line" />
                  {standby && <g className="nl-stp-cable-label" transform={`translate(${route.x},${route.y})`}>
                    <rect x="-27" y="-9" width="54" height="18" rx="4" /><text textAnchor="middle" y="3">{standby.state === 'blocking' ? 'BLOCK' : 'DISCARD'}</text>
                  </g>}
                  <title>{endpointLabel(cable.from)} → {endpointLabel(cable.to)}</title>
                </g>;
              })}
              {sourceDevice && <path d={cablePath(portPosition(sourceDevice, source.portId), cursor)} className="nl-cable-preview" />}
              {wifiLinks.map(link => {
                const from = deviceIndex.get(link.from.deviceId), to = deviceIndex.get(link.to.deviceId);
                return <path key={link.id} d={`M ${from.x + 80} ${from.y + 40} L ${to.x + 80} ${to.y + 40}`} className={`nl-wifi-link${tracedLinks.includes(link.id) ? ' traced' : ''}`}><title>{from.name} ↔ {to.name}: Wi-Fi</title></path>;
              })}
              {topology.devices.map(device => <NetworkCanvasDevice key={device.id} device={device}
                selected={selectedDevice?.id === device.id} source={source} editable={editable(device.id)}
                labels={labels} addresses={addresses.get(device.id)} ports={portPeers.get(device.id)}
                spanningTree={spanningTree} vlan={visibleStpVlan} signal={activePacketDevice === device.id ? playback.event.status : null}
                onConfigure={() => setSettingsDeviceId(device.id)} onPort={choosePort}
                onSelect={() => { setSelected({ kind: 'device', id: device.id }); setInspectorTab('device'); }} />)}
              <PacketMarker playback={playback} topology={topology} />
            </svg>
            {!guideOpen && <>
              <PanelHandle side="left" panelId={`${gridId}-library`} name={problem ? 'lab resources' : 'device library'} hidden={libraryHidden} onToggle={() => togglePanel(setLibraryHidden)} />
              <PanelHandle side="right" panelId={`${gridId}-inspector`} name="inspector" hidden={inspectorHidden} onToggle={() => togglePanel(setInspectorHidden)} />
            </>}
            {topology.devices.length > 0 && <NetworkCanvasControls topology={topology} wifiLinks={wifiLinks}
              view={view} size={size} onPan={setView} onZoom={zoomBy} onFit={fitView} labels={labels} onLabels={() => setLabels(value => !value)} />}
            {tool === 'cable' && <button className="nl-cancel-link" type="button" onClick={() => chooseTool('select')}>
              <Cable size={15} />{source ? endpointLabel(source) : 'Choose a free port'} <span>Cancel</span>
            </button>}
            {!topology.devices.length && <div className="nl-empty-canvas">
              <div className="nl-empty-art" aria-hidden="true"><NetworkDeviceArtwork type="pc" /><i /><NetworkDeviceArtwork type="switch" /><i /><NetworkDeviceArtwork type="router" /></div>
              <h2>{devicesEditable ? 'Build a topology' : 'Empty topology'}</h2>
              {devicesEditable && <><p>Add devices, connect Ethernet ports or configure Wi-Fi.</p>
                <div className="nl-starters">
                  <button type="button" className="nl-first-device" onClick={() => addDevice('pc')}><Plus size={15} />Add a PC</button>
                  {!embedded && <Link to="/network-lab?example=nat-pat">Open NAT / PAT example <ArrowUpRight size={14} /></Link>}
                </div></>}
            </div>}
          </div>
          <div className={`nl-statusbar${playback.event ? ' is-simulating' : ''}`}>
            {playback.event ? <Activity size={15} /> : tool === 'cable' ? <Cable size={15} /> : <MousePointer2 size={14} />}
            <span role="status">{playback.event ? `${playback.event.phase} \u00b7 ${playback.event.message}` : message}</span>
          </div>
        </section>
        <aside id={`${gridId}-inspector`} ref={inspectorRef} className="nl-right-panel" aria-label="Network inspector">
          <div className="nl-inspector-tabs" role="tablist" aria-label="Inspector views">{[['device', 'Device', Settings2], ['simulation', 'Simulation', FlaskConical]].map(([id, label, Icon]) => <button key={id} type="button" role="tab" id={`${gridId}-${id}-tab`} aria-selected={inspectorTab === id} aria-controls={`${gridId}-${id}-panel`} tabIndex={inspectorTab === id ? 0 : -1} onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 'device' : event.key === 'End' ? 'simulation' : id === 'device' ? 'simulation' : 'device'; setInspectorTab(next); document.getElementById(`${gridId}-${next}-tab`)?.focus(); } }} onClick={() => setInspectorTab(id)}><Icon size={14} />{label}{id === 'simulation' && playback.playing && <span className="nl-tab-running" />}</button>)}</div>
          <div className="nl-inspector-content">
            <div role="tabpanel" id={`${gridId}-device-panel`} aria-labelledby={`${gridId}-device-tab`} hidden={inspectorTab !== 'device'}>
              <NetworkInspector onFocusDevice={focusDevice} peers={portPeers.get(selectedDevice?.id)}
                source={source} onPort={cablesEditable ? choosePort : null}
                stpState={spanningTree} stpVlan={visibleStpVlan} onStpVlanChange={setStpVlan}
                quickGuide={<button ref={guideButtonRef} type="button" className="nl-quick-guide-button" aria-haspopup="dialog" onClick={openGuide}><CircleHelp size={17} />Quick Guide</button>}
                topology={topology} wifiLinks={wifiLinks} device={selectedDevice} cable={selectedCable}
                readOnly={!editable(selectedDevice?.id)} canDelete={selectedCable ? cablesEditable : removable(selectedDevice?.id)}
                onConfigure={() => setSettingsDeviceId(selectedDevice.id)}
                onSimulate={() => { setSimulationSourceId(selectedDevice.id); setInspectorTab('simulation'); }}
                onDelete={removeSelected} onDeselect={() => setSelected(null)} />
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
      {settingsDevice && <NetworkDeviceSettings key={settingsDevice.id} device={settingsDevice} topology={topology} onClose={() => setSettingsDeviceId(null)} onApply={settings => { dispatch({ type: 'configure', id: settingsDevice.id, settings }); setMessage(`${settings.name} configured.`); }} />}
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
      {pickerOpen && <NetworkProblemPicker onClose={() => setPickerOpen(false)} />}
      </div>
    </div>
  );
}

// Keep one in-memory snapshot for Back from a practice lab. Never persist Wi-Fi credentials to storage.
let sandboxDraft;

export default function NetworkLab() {
  const { user } = useContext(AuthContext);
  const { key } = useLocation();
  const [params] = useSearchParams();
  const demo = params.get('example') === 'nat-pat';
  const workspaceKey = `${user?.id || 'guest'}-${key}`;
  const topology = useMemo(() => {
    if (sandboxDraft?.key === workspaceKey) return sandboxDraft.topology;
    return demo ? createNatExample() : undefined;
  }, [demo, workspaceKey]);
  const remember = useCallback(value => { sandboxDraft = { key: workspaceKey, topology: value }; }, [workspaceKey]);
  return <NetworkWorkspace key={workspaceKey} initialTopology={topology} onTopologyChange={remember} demo={demo} />;
}
