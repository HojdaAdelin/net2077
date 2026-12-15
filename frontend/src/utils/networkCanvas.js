import { allDeviceInterfaces, interfaceEnabled, isSwitchport } from './networkConfig.js';
import { portPosition } from './networkTopology.js';

export function deviceAddresses(device) {
  return Object.entries(allDeviceInterfaces(device)).flatMap(([port, iface]) => {
    if (isSwitchport(device, port) || !interfaceEnabled(device, port)) return [];
    return [iface.ip, iface.ipv6].filter(Boolean).map(address => ({ port, address }));
  });
}

// Lay out each connected component in breadth-first layers, with the most
// connected device at the top. Wrap wide layers and pack disconnected islands.
export function arrangeTopology(topology, wireless = []) {
  const { devices, cables } = topology;
  const neighbors = new Map(devices.map(device => [device.id, new Set()]));
  for (const { from, to } of [...cables, ...wireless]) {
    neighbors.get(from.deviceId).add(to.deviceId);
    neighbors.get(to.deviceId).add(from.deviceId);
  }
  const unseen = new Set([...neighbors.keys()].sort((a, b) => neighbors.get(b).size - neighbors.get(a).size));
  const columns = Math.max(2, Math.ceil(Math.sqrt(devices.length * 1.5)));
  const positions = new Map();
  let left = 0, top = 0, rowHeight = 0;
  while (unseen.size) {
    const rows = [];
    let layer = [unseen.values().next().value];
    unseen.delete(layer[0]);
    while (layer.length) {
      for (let i = 0; i < layer.length; i += columns) rows.push(layer.slice(i, i + columns));
      const next = [];
      for (const id of layer) {
        for (const neighbor of neighbors.get(id)) if (unseen.delete(neighbor)) next.push(neighbor);
      }
      layer = next;
    }
    const width = Math.max(...rows.map(row => row.length));
    if (left + width > columns) { top += rowHeight; left = 0; rowHeight = 0; }
    rows.forEach((row, y) => row.forEach((id, x) => {
      positions.set(id, { x: (left + x + (width - row.length) / 2) * 260, y: (top + y) * 250 });
    }));
    left += width;
    rowHeight = Math.max(rowHeight, rows.length);
  }
  return { ...topology, devices: devices.map(device => ({ ...device, ...positions.get(device.id) })) };
}

export function zoomAt(view, x, y, factor) {
  const zoom = Math.max(.15, Math.min(2.5, view.zoom * factor));
  const delta = 1 / view.zoom - 1 / zoom;
  return { x: view.x + x * delta, y: view.y + y * delta, zoom };
}

// Both endpoint sockets face down. Route beside the lower chassis when the
// devices are stacked. The packet animation and the diagram use this same path.
export function cableRoute(from, to, startPort, endPort) {
  const a = portPosition(from, startPort), b = portPosition(to, endPort);
  const below = Math.max(a.y, b.y) + 32;
  const points = [a];
  if (Math.abs(a.y - b.y) > 65) {
    const lower = a.y > b.y ? from : to;
    const higherPort = a.y > b.y ? b : a;
    const side = higherPort.x < lower.x + 80 ? lower.x - 30 : lower.x + 190;
    const viaX = Math.abs(higherPort.x - lower.x - 80) > 120 ? (higherPort.x + side) / 2 : side;
    const turn = Math.min(a.y, b.y) + 32;
    const corners = [{ x: higherPort.x, y: turn }, { x: viaX, y: turn }, { x: viaX, y: below },
      { x: a.y > b.y ? a.x : b.x, y: below }];
    points.push(...(a.y > b.y ? corners.reverse() : corners));
  } else {
    points.push({ x: a.x, y: below }, { x: b.x, y: below });
  }
  points.push(b);
  let d = `M${a.x} ${a.y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const inset = other => {
      const dx = other.x - p.x, dy = other.y - p.y;
      const ratio = Math.min(.5, 14 / (Math.hypot(dx, dy) || 1));
      return `${p.x + dx * ratio} ${p.y + dy * ratio}`;
    };
    d += ` L${inset(points[i - 1])} Q${p.x} ${p.y} ${inset(points[i + 1])}`;
  }
  const left = points[points.length / 2 - 1], right = points[points.length / 2];
  return { d: d + ` L${b.x} ${b.y}`, x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
}
