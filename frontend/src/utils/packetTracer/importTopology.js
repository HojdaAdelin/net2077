import { DEVICE_TYPES } from '../../../../backend/network/networkTopology.js';
import { ipv4, maskPrefix } from '../../../../backend/network/networkConfig.js';
import { normalizeTopology } from '../../../../backend/network/problemDefinition.js';
import { decodePacketTracer } from './decode.js';

const TYPES = new Map([
  ['pc', 'pc'], ['laptop', 'laptop'], ['server', 'server'], ['router', 'router'], ['switch', 'switch'],
]);
const ethernetPort = /^(?:(?:Fast|(?:Ten)?Gigabit)?Ethernet\d+(?:\/\d+)*|Port \d+)$/i;
const children = (node, tag) => Array.from(node?.children ?? []).filter(child => child.tagName === tag);
const child = (node, tag) => children(node, tag)[0];
const value = (node, tag) => child(node, tag)?.textContent.trim() || '';
const usableIp = ip => {
  const address = ipv4(ip);
  return address !== null && address !== 0 && address >>> 24 < 224 && address >>> 24 !== 127;
};

function portConfig(ip, mask, enabled) {
  const config = { enabled };
  if (usableIp(ip) && maskPrefix(mask) !== null) Object.assign(config, { ip, mask });
  return config;
}

function iosInterfaces(engine) {
  const ports = new Map();
  let current;
  for (const node of children(child(engine, 'RUNNINGCONFIG'), 'LINE')) {
    const line = node.textContent.trim();
    const declaration = /^interface (\S+)$/i.exec(line);
    if (declaration) {
      const name = declaration[1].toLowerCase();
      current = ethernetPort.test(name) ? { ip: '', mask: '', enabled: true } : undefined;
      if (current) ports.set(name, current);
    } else if (line === '!' || line === 'end') {
      current = undefined;
    } else if (current) {
      const address = /^ip address (\S+) (\S+)$/i.exec(line);
      if (address) [current.ip, current.mask] = address.slice(1);
      if (line === 'shutdown' || line === 'no shutdown') current.enabled = line === 'no shutdown';
    }
  }
  return ports;
}

function mapDevice(node, type, id, connectedPorts) {
  const engine = child(node, 'ENGINE');
  const logical = child(child(node, 'WORKSPACE'), 'LOGICAL');
  const device = {
    id, type, name: (value(engine, 'NAME') || id).slice(0, 40),
    x: Number(value(logical, 'X')) * 2, y: Number(value(logical, 'Y')) * 2,
    config: { interfaces: {} },
  };
  const powered = value(engine, 'POWER') !== 'false';
  const ports = new Map();
  const definitions = DEVICE_TYPES[type].ports;
  const ios = iosInterfaces(engine);
  const connectable = [...connectedPorts].filter(name => ethernetPort.test(name));
  const names = [...new Set([...connectable, ...ios.keys()])].slice(0, definitions.length);
  for (const [index, name] of names.entries()) {
    const port = definitions[index];
    const iosPort = ios.get(name);
    ports.set(name, port);
    device.config.interfaces[port] = portConfig(type === 'switch' ? '' : iosPort?.ip, iosPort?.mask, powered && (iosPort?.enabled ?? true));
  }

  if (definitions.length === 1) {
    const port = Array.from(engine.getElementsByTagName('PORT')).find(item => /Ethernet$/i.test(value(item, 'TYPE')));
    const gateway = value(port, 'PORT_GATEWAY') || value(engine, 'GATEWAY');
    const dns = value(port, 'PORT_DNS');
    device.config.interfaces.eth0 = portConfig(value(port, 'IP'), value(port, 'SUBNET'), powered && value(port, 'POWER') !== 'false');
    if (usableIp(gateway)) device.config.gateway = gateway;
    if (usableIp(dns)) device.config.dns = dns;
  }
  return { device, ports };
}

export async function readPacketTracerTopology(file) {
  const xml = await decodePacketTracer(file);
  if (/<!DOCTYPE/i.test(xml)) throw new Error('Unsupported Packet Tracer XML.');
  const root = new DOMParser().parseFromString(xml.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ''), 'application/xml').documentElement;
  const network = child(root, 'NETWORK');
  if (root.tagName !== 'PACKETTRACER5' || !network) throw new Error('Choose a Packet Tracer topology (.pkt).');
  const rawDevices = children(child(network, 'DEVICES'), 'DEVICE');
  const rawLinks = children(child(network, 'LINKS'), 'LINK');
  const portsByDevice = new Map();
  const recordPort = (id, name) => {
    if (!portsByDevice.has(id)) portsByDevice.set(id, new Set());
    portsByDevice.get(id).add(name);
  };
  const copper = rawLinks.flatMap(node => {
    const cable = child(node, 'CABLE');
    const [fromPort, toPort] = children(cable, 'PORT').map(port => port.textContent.trim().toLowerCase());
    const from = value(cable, 'FROM'), to = value(cable, 'TO');
    if (value(node, 'TYPE') !== 'eCopper' || value(cable, 'FUNCTIONAL') === 'false' || !fromPort || !toPort) return [];
    recordPort(from, fromPort);
    recordPort(to, toPort);
    return [{ from, to, fromPort, toPort }];
  });
  const devices = new Map();
  let omittedDevices = 0;
  for (const [index, node] of rawDevices.entries()) {
    const engine = child(node, 'ENGINE');
    const packetTracerType = value(engine, 'TYPE').toLowerCase();
    if (packetTracerType === 'power distribution device') continue;
    const type = TYPES.get(packetTracerType);
    if (!type) {
      omittedDevices++;
      continue;
    }
    const ref = value(engine, 'SAVE_REF_ID') || String(index);
    if (devices.has(ref)) throw new Error('Duplicate device reference in the Packet Tracer file.');
    devices.set(ref, mapDevice(node, type, `${type}-${index + 1}`, portsByDevice.get(ref) ?? []));
  }
  if (!devices.size) throw new Error('This file has no supported PCs, laptops, servers, routers or switches.');
  const cables = copper.flatMap(({ from, to, fromPort, toPort }) => {
    const source = devices.get(from), target = devices.get(to);
    const sourcePort = source?.ports.get(fromPort), targetPort = target?.ports.get(toPort);
    if (!sourcePort || !targetPort) return [];
    return [{ from: { deviceId: source.device.id, portId: sourcePort }, to: { deviceId: target.device.id, portId: targetPort } }];
  });
  const topology = normalizeTopology({ devices: Array.from(devices.values(), item => item.device), cables });
  return { topology, omittedDevices, omittedLinks: rawLinks.length - cables.length };
}
