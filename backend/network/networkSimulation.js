import { createNatSession, natInbound, natOutbound, natProxyAddress, mergeNatTranslations } from './networkNat.js';
import { parseAddress, sameAddress, addressInNetwork, networkFor, parseNetwork } from './networkAddressing.js';
import { interfaceAcl } from './networkAcl.js';
import { buildOspfState } from './networkOspf.js';
import { ipv4, formatIPv4, sameSubnet, maskPrefix, prefixMask, isBridgeDevice, isRoutingDevice, isWirelessClient, supportsHTTP, allDeviceInterfaces, interfaceEnabled, isSwitchport } from './networkConfig.js';
import { vlanLayer2Domain, sviOperational } from './networkLayer2.js';
import { getStpState } from './networkStp.js';
export { sviOperational } from './networkLayer2.js';
export { getStpState } from './networkStp.js';

const splitKey = key => { const [deviceId, portId] = key.split('/'); return { deviceId, portId }; };
const enabled = interfaceEnabled;
const addressInterfaces = (device, topology, family = 4, stp) => Object.entries(allDeviceInterfaces(device)).filter(([port, iface]) =>
  enabled(device, port) && !isSwitchport(device, port) &&
  (iface.kind !== 'svi' || sviOperational(topology, device, iface.vlan, stp)) &&
  (family === 6 ? parseAddress(iface.ipv6)?.family === 6 : ipv4(iface.ip) !== null && maskPrefix(iface.mask) !== null));

export function wirelessConnections(topology) {
  const links = [];
  const radios = [];
  for (const ap of topology.devices.filter(d => ['ap', 'soho'].includes(d.type) && enabled(d, 'wlan0'))) {
    let profiles = [ap.config.wireless];
    if (ap.type === 'ap' && ap.config.wireless.controller) {
      const controller = topology.devices.find(d => d.type === 'wlc' && d.id === ap.config.wireless.controller);
      if (!controller || !vlanLayer2Domain(topology, { deviceId: ap.id, portId: 'eth0' }).has(controller.id + '/eth0')) continue;
      profiles = controller.config.wlans;
    }
    for (const profile of profiles) radios.push({ ap, profile });
  }
  for (const client of topology.devices.filter(d => isWirelessClient(d.type) && enabled(d, 'wlan0') && d.config.wireless.ssid)) {
    const distance = ap => Math.hypot(ap.x - client.x, ap.y - client.y);
    const match = radios.filter(({ profile }) => profile.ssid === client.config.wireless.ssid && profile.password === client.config.wireless.password)
      .sort((a,b) => distance(a.ap) - distance(b.ap))[0];
    if (match) links.push({ id: 'wifi-' + client.id, from: { deviceId: client.id, portId: 'wlan0' },
      to: { deviceId: match.ap.id, portId: 'wlan0' }, ...(match.profile.vlan && { vlan: match.profile.vlan }) });
  }
  return links;
}

export function layer2Domain(topology, origin, stp = getStpState(topology)) {
  return vlanLayer2Domain(topology, origin, wirelessConnections(topology), stp);
}

export const getOspfState = (topology, stp = getStpState(topology)) => buildOspfState(topology, (t, origin) => layer2Domain(t, origin, stp), (device, t, family) => addressInterfaces(device, t, family, stp));
function routeFor(device, destination, topology, ospf, stp) {
  const family = parseAddress(destination).family;
  const candidates = [];
  for (const [port, iface] of addressInterfaces(device, topology, family, stp)) {
    const network = family === 6 ? `${iface.ipv6}/${iface.prefix6}` : networkFor(iface.ip, maskPrefix(iface.mask));
    if (addressInNetwork(destination, network)) candidates.push({ port, iface, nextHop: destination, prefix: parseNetwork(network, false).prefix, connected: true, distance: 0 });
  }
  const routes = [...(family === 6 ? device.config.routes6 || [] : device.config.routes || []).map(r => ({ ...r, distance: 1 })), ...(family === 4 ? ospf.devices[device.id]?.routes || [] : []).map(r => ({ ...r, distance: 110 }))];
  const gateway = family === 6 ? device.config.gateway6 : device.config.gateway;
  if (gateway) for (const [port, iface] of addressInterfaces(device, topology, family, stp)) {
    const network = family === 6 ? `${iface.ipv6}/${iface.prefix6}` : networkFor(iface.ip, maskPrefix(iface.mask));
    if (addressInNetwork(gateway, network)) routes.push({ destination: family === 6 ? '::/0' : '0.0.0.0/0', nextHop: gateway, port, distance: 1 });
  }
  for (const route of routes) {
    const iface = addressInterfaces(device, topology, family, stp).find(([port]) => port === route.port)?.[1];
    if (!iface || !addressInNetwork(destination, route.destination)) continue;
    const network = family === 6 ? `${iface.ipv6}/${iface.prefix6}` : networkFor(iface.ip, maskPrefix(iface.mask));
    if (!addressInNetwork(route.nextHop, network)) continue;
    candidates.push({ ...route, iface, prefix: parseNetwork(route.destination).prefix });
  }
  return candidates.sort((a, b) => b.prefix - a.prefix || a.distance - b.distance || (a.cost || 0) - (b.cost || 0))[0];
}

function deliver(topology, sourceId, destination, protocol, options, ospf, natSession, stp) {
  const family = parseAddress(destination)?.family;
  const address = iface => family === 6 ? iface.ipv6 : iface.ip;
  const actualProtocol = protocol === 'http' ? 'tcp' : protocol === 'dns' ? 'udp' : protocol === 'icmp' && family === 6 ? 'icmpv6' : protocol;
  const packet = { ...options, family, protocol: actualProtocol, destinationIP: destination, sourceIP: options.sourceIP || '' };
  const numbered = device => addressInterfaces(device, topology, family, stp);
  const steps = [], links = [], trace = [];
  let current = topology.devices.find(device => device.id === sourceId);
  let incomingPort = null, originalSourceIP = packet.sourceIP;
  const record = (message, extra = {}) => trace.push({ deviceId: current?.id, protocol: actualProtocol, sourcePort: packet.sourcePort, destinationPort: packet.destinationPort, icmpId: packet.icmpId,
    sourceIP: packet.sourceIP || (current ? address(numbered(current)[0]?.[1] || {}) || '' : ''), destinationIP: packet.destinationIP, message, status: 'active', ...extra });
  const result = extra => ({ steps, links, trace, natTranslations: natSession.entries.map(e => ({ ...e })), ...extra });
  const fail = message => { record(message, { status: 'blocked' }); return result({ ok: false, message }); };
  const translated = change => {
    if (!change) return;
    const tuple = p => `${p.sourceIP}${p.sourcePort != null ? `:${p.sourcePort}` : ''} → ${p.destinationIP}${p.destinationPort != null ? `:${p.destinationPort}` : ''}${p.icmpId != null && actualProtocol === 'icmp' ? ` (ICMP ID ${p.icmpId})` : ''}`;
    const message = `${current.name}: ${change.kind} ${change.direction}: ${tuple(change.before)} becomes ${tuple(change.after)}.`;
    steps.push(message); record(message, { nat: change });
  };
  if (!current || isBridgeDevice(current.type)) return fail('Select an end device or routing device as the source.');
  if (!family) return fail('Enter a valid IPv4 or IPv6 destination address.');
  record('Packet created. Select an outgoing route.');
  const visited = new Set();
  for (let ttl = 32; ttl > 0; ttl--) {
    if (current.type === 'firewall' && current.config.firewall[actualProtocol === 'icmpv6' ? 'icmpv6' : protocol] === false) return fail(`${current.name}: ${protocol.toUpperCase()} traffic is blocked by the firewall.`);
    // Outside-to-inside destination translation precedes routing. The ingress
    // ACL was already evaluated against the on-wire public tuple below.
    translated(natInbound(current, incomingPort, packet, natSession));
    const local = numbered(current).find(([, iface]) => sameAddress(address(iface), packet.destinationIP));
    if (local) {
      record('Packet reached its destination.', { status: 'delivered', sourceIP: packet.sourceIP || packet.destinationIP });
      return result({ ok: true, message: 'Packet delivered.', originalSourceIP: originalSourceIP || packet.destinationIP,
        sourceIP: packet.sourceIP || packet.destinationIP, destinationIP: packet.destinationIP, sourcePort: packet.sourcePort, destinationPort: packet.destinationPort, icmpId: packet.icmpId, targetId: current.id, targetPort: local[0] });
    }
    if (incomingPort && (!isRoutingDevice(current.type) || (family === 6 ? current.config.ipv6Routing === false : current.type === 'l3switch' && current.config.ipRouting === false))) return fail(`${current.name} cannot forward packets to another network. Check IPv${family} routing.`);
    if (visited.has(current.id)) return fail(`Routing loop detected at ${current.name}.`);
    visited.add(current.id);
    const route = routeFor(current, packet.destinationIP, topology, ospf, stp);
    if (!route) return fail(`${current.name}: no route to ${packet.destinationIP}. Check addressing, prefix, gateway, static routes and OSPF advertisements.`);
    if (!packet.sourceIP) { packet.sourceIP = address(route.iface); originalSourceIP = packet.sourceIP; }
    // Inside-to-outside source translation follows route selection and precedes
    // the output ACL, which therefore sees the translated source tuple.
    translated(natOutbound(current, incomingPort, route.port, packet, natSession));
    const outgoing = interfaceAcl(current, route.port, 'out', packet);
    if (!outgoing.allowed) return fail(`${current.name}: ${outgoing.message}`);
    steps.push(`${current.name} → ${route.port}: ${route.connected ? 'directly connected network' : `next hop ${route.nextHop}`}`);
    record(`${current.name}: ${route.connected ? 'destination is on a connected network' : `forward via ${route.nextHop}`}. Outgoing interface: ${route.port}.`);
    const domain = layer2Domain(topology, { deviceId: current.id, portId: route.port }, stp);
    if (domain.loopDetected) return fail(`${current.name}: ${domain.loopMessage}`);
    const responders = [], ownAddress = [];
    for (const [key, path] of domain) {
      const endpoint = splitKey(key);
      const device = topology.devices.find(item => item.id === endpoint.deviceId);
      const iface = device ? allDeviceInterfaces(device)[endpoint.portId] : null;
      if (!device || isBridgeDevice(device.type) || isSwitchport(device, endpoint.portId) || !iface || !enabled(device, endpoint.portId)) continue;
      if (sameAddress(address(iface), address(route.iface))) ownAddress.push(key);
      // Static inside-global addresses can answer proxy ARP on an outside LAN.
      if (device.id !== current.id && (sameAddress(address(iface), route.nextHop) || family === 4 && natProxyAddress(device, endpoint.portId, route.nextHop, iface))) responders.push({ device, endpoint, path });
    }
    if (ownAddress.length > 1) return fail(`Duplicate IP address ${address(route.iface)} on the local network.`);
    if (responders.length > 1) return fail(`Duplicate IP address ${route.nextHop} on the local network.`);
    if (!responders.length) return fail(`${current.name}: cannot resolve ${route.nextHop} on ${route.port}. Check cables, VLAN membership, allowed trunk VLANs, interface state, Wi-Fi association, and addressing.`);
    const responder = responders[0];
    for (const edge of responder.path) {
      if (edge.linkId) links.push(edge.linkId);
      const from = splitKey(edge.from), to = splitKey(edge.to);
      const device = topology.devices.find(item => item.id === to.deviceId);
      if (!edge.linkId && device.type === 'hub') {
        for (const cable of topology.cables) {
          const local = cable.from.deviceId === device.id ? cable.from : cable.to.deviceId === device.id ? cable.to : null;
          if (!local || local.portId === from.portId || local.portId === to.portId || !enabled(device, local.portId)) continue;
          const peer = local === cable.from ? cable.to : cable.from;
          links.push(cable.id);
          record(device.name + ': frame repeated on ' + local.portId, { from: local, to: peer, linkId: cable.id, deviceId: device.id });
        }
      }
      record(edge.linkId ? `${device.name}: packet arrives on ${to.portId}${edge.tag ? ` (802.1Q VLAN ${edge.tag})` : ' (untagged)'}.` : `${device.name}: VLAN ${edge.vlan} forwards from ${from.portId} to ${to.portId}.`,
        { from, to, linkId: edge.linkId, deviceId: to.deviceId, vlan: edge.vlan, ...(edge.linkId ? { vlanTag: edge.tag } : {}) });
    }
    const hopDevices = [...new Set(responder.path.map(edge => splitKey(edge.to).deviceId))];
    steps.push(`Local delivery: ${[current.id, ...hopDevices].map(id => topology.devices.find(device => device.id === id)?.name).join(' → ')}`);
    current = responder.device; incomingPort = responder.endpoint.portId;
    const incoming = interfaceAcl(current, incomingPort, 'in', packet);
    if (!incoming.allowed) return fail(`${current.name}: ${incoming.message}`);

  }
  return fail('Packet TTL expired. Check for a routing loop.');
}

export function testConnectivity(topology, sourceId, destination, protocol = 'icmp', options = {}) {
  const stp = getStpState(topology), ospf = getOspfState(topology, stp), natSession = createNatSession();
  const transport = ['http', 'dns', 'tcp', 'udp'].includes(protocol);
  const ports = { sourcePort: transport ? 49152 : null, destinationPort: protocol === 'http' ? 80 : protocol === 'dns' ? 53 : null, icmpId: !transport ? 49152 : null, ...options };
  const outward = deliver(topology, sourceId, destination, protocol, ports, ospf, natSession, stp);
  outward.trace = outward.trace.map(event => ({ ...event, phase: 'Request' }));
  if (!outward.ok) return outward;
  const reply = deliver(topology, outward.targetId, outward.sourceIP, protocol, { sourceIP: outward.destinationIP, sourcePort: outward.destinationPort, destinationPort: outward.sourcePort, icmpId: outward.icmpId }, ospf, natSession, stp);
  const trace = [...outward.trace, ...reply.trace.map(event => ({ ...event, phase: 'Reply' }))];
  const natTranslations = natSession.entries.map(e => ({ ...e }));
  if (!reply.ok) return { ...reply, message: `Request reached the destination, but the reply failed: ${reply.message}`,
    steps: [...outward.steps, 'Reply path:', ...reply.steps], links: [...outward.links, ...reply.links], trace, natTranslations };
  if (reply.targetId !== sourceId || !sameAddress(reply.destinationIP, outward.originalSourceIP) || !sameAddress(reply.sourceIP, destination) || (transport && (reply.destinationPort !== ports.sourcePort || reply.sourcePort !== ports.destinationPort)) || (!transport && reply.icmpId !== ports.icmpId)) {
    return { ...outward, ok: false, message: 'The reply did not return to the original source tuple. Check NAT roles, mappings and the return route.', trace, natTranslations };
  }
  return { ...outward, message: protocol === 'icmp' ? `Reply from ${destination}. Both request and reply paths are reachable.` : `Connection to ${destination} established.`,
    steps: [...outward.steps, 'Reply path:', ...reply.steps], links: [...new Set([...outward.links, ...reply.links])], trace, natTranslations };
}

const serviceEvent = (connection, message, status) => ({ deviceId: connection.targetId,
  protocol: connection.trace?.[0]?.protocol, phase: 'Service', sourceIP: connection.sourceIP,
  destinationIP: connection.destinationIP || connection.trace?.[0]?.destinationIP, message, status });

export function resolveHostname(topology, sourceId, hostname) {
  const source = topology.devices.find(device => device.id === sourceId);
  const dnsIP = source?.config.dns;
  if (!dnsIP) return { ok: false, message: 'Configure a DNS server address on the source device first.', steps: [], links: [] };
  const connection = testConnectivity(topology, sourceId, dnsIP, 'dns');
  if (!connection.ok) return connection;
  const server = topology.devices.find(device => device.id === connection.targetId);
  if (server.type !== 'server' || !server.config.services.dns.enabled) {
    const message = `${dnsIP}: DNS service is not enabled.`;
    return { ...connection, ok: false, message, trace: [...connection.trace, serviceEvent(connection, message, 'blocked')] };
  }
  const name = hostname.trim().toLowerCase().replace(/\.$/, '');
  const record = server.config.services.dns.records.find(item => item.name.toLowerCase().replace(/\.$/, '') === name);
  const message = record ? `${name} → ${record.ip}` : `${server.name}: no DNS A record for ${name}.`;
  return { ...connection, ok: Boolean(record), ...(record ? { ip: record.ip } : {}), message,
    trace: [...connection.trace, serviceEvent(connection, message, record ? 'delivered' : 'blocked')] };
}

export function simulatePing(topology, sourceId, target) {
  if (parseAddress(target.trim())) return testConnectivity(topology, sourceId, target.trim());
  const dns = resolveHostname(topology, sourceId, target);
  if (!dns.ok) return dns;
  const result = testConnectivity(topology, sourceId, dns.ip);
  return { ...result, natTranslations: mergeNatTranslations(dns, result), steps: [dns.message, ...dns.steps, ...result.steps], links: [...new Set([...dns.links, ...result.links])], trace: [...(dns.trace || []), ...(result.trace || [])] };
}

export function simulateHTTP(topology, sourceId, target) {
  let url;
  try { url = new URL(target.includes('://') ? target : `http://${target}`); }
  catch { return { ok: false, message: 'Enter an IPv4 address or an HTTP URL (use brackets around IPv6 literals).', steps: [], links: [] }; }
  if (url.protocol !== 'http:' || (url.port && url.port !== '80') || url.username || url.password) return { ok: false, message: 'This lab supports HTTP on port 80. Use http:// with no credentials.', steps: [], links: [] };
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const dns = !parseAddress(host) ? resolveHostname(topology, sourceId, host) : null;
  if (dns && !dns.ok) return dns;
  const result = testConnectivity(topology, sourceId, dns ? dns.ip : host, 'http');
  if (!result.ok) return { ...result, natTranslations: mergeNatTranslations(dns, result), trace: [...(dns?.trace || []), ...(result.trace || [])] };
  const server = topology.devices.find(device => device.id === result.targetId);
  if (!supportsHTTP(server.type) || !server.config.services.http.enabled) {
    const message = 'The destination is reachable, but HTTP service is not enabled.';
    return { ...result, ok: false, message, trace: [...(dns?.trace || []), ...result.trace, serviceEvent(result, message, 'blocked')] };
  }
  return { ...result, natTranslations: mergeNatTranslations(dns, result), message: 'HTTP 200 OK', page: { title: server.config.services.http.title, body: server.config.services.http.body },
    steps: [...(dns ? [dns.message, ...dns.steps] : []), ...result.steps], links: [...new Set([...(dns?.links || []), ...result.links])],
    trace: [...(dns?.trace || []), ...result.trace, serviceEvent(result, 'HTTP 200 OK: the server returned its configured page.', 'delivered')] };
}

export function requestDHCP(topology, sourceId, port) {
  const source = topology.devices.find(device => device.id === sourceId);
  if (port === undefined) port = source?.type === 'smartphone' ? 'wlan0' : 'eth0';
  const fail = message => ({ ok: false, message, steps: [], links: [] });
  if (!source || isBridgeDevice(source.type) || isRoutingDevice(source.type) || !source.config.interfaces[port] || !enabled(source, port)) return fail('Choose an enabled interface on an end device.');
  const domain = layer2Domain(topology, { deviceId: sourceId, portId: port });
  if (domain.loopDetected) return fail(domain.loopMessage);
  const servers = [];
  const occupied = new Set();
  for (const [key, path] of domain) {
    const endpoint = splitKey(key);
    const device = topology.devices.find(item => item.id === endpoint.deviceId);
    const iface = allDeviceInterfaces(device)[endpoint.portId];
    if (iface?.ip && !(device.id === sourceId && endpoint.portId === port)) occupied.add(ipv4(iface.ip));
    if (device.id !== sourceId && (device.type === 'server' || device.type === 'soho' && endpoint.portId === 'lan') && device.config.services.dhcp.enabled && iface?.ip) servers.push({ device, iface, path });
  }
  if (!servers.length) return fail('No DHCP server in this broadcast domain. Connect an enabled DHCP server to the same LAN. Routers do not relay DHCP in this lab.');
  const { device: server, iface, path } = servers[0];
  const pool = server.config.services.dhcp;
  const start = ipv4(pool.start), end = ipv4(pool.end), prefix = maskPrefix(pool.mask);
  if (start === null || end === null || prefix === null || end < start || end - start > 4095 || !sameSubnet(pool.start, pool.end, pool.mask) || !sameSubnet(iface.ip, pool.start, pool.mask)) return fail(`${server.name}: the DHCP pool and server address must be in the same subnet.`);
  if (pool.gateway) occupied.add(ipv4(pool.gateway));
  if (pool.dns) occupied.add(ipv4(pool.dns));
  const usable = value => !occupied.has(value) && (prefix > 30 || ((value & ~prefixMask(prefix)) >>> 0) !== 0 && ((value & ~prefixMask(prefix)) >>> 0) !== (~prefixMask(prefix) >>> 0));
  const current = ipv4(source.config.interfaces[port].ip);
  let lease = current !== null && current >= start && current <= end && usable(current) ? current : null;
  if (lease === null) for (let candidate = start; candidate <= end; candidate++) if (usable(candidate)) { lease = candidate; break; }
  if (lease === null) return fail(`${server.name}: no available addresses in the DHCP pool.`);
  const config = structuredClone(source.config);
  config.interfaces[port] = { ...config.interfaces[port], ip: formatIPv4(lease), mask: pool.mask };
  config.gateway = pool.gateway; config.dns = pool.dns;
  // Show the selected server's exchange, rather than inventing paths to other hosts.
  const trace = [];
  for (const [phase, reverse] of [['DHCP Discover', false], ['DHCP Offer', true], ['DHCP Request', false], ['DHCP ACK', true]]) {
    const sourceIP = reverse ? iface.ip : '0.0.0.0';
    const destinationIP = '255.255.255.255';
    const origin = reverse ? server.id : source.id;
    trace.push({ deviceId: origin, protocol: 'dhcp', phase, sourceIP, destinationIP,
      message: `${phase}: ${reverse ? server.name : source.name} sends a ${reverse ? 'server response' : 'client broadcast'}.`, status: 'active' });
    const edges = reverse ? [...path].reverse().map(edge => ({ from: edge.to, to: edge.from, linkId: edge.linkId })) : path;
    for (const edge of edges) {
      const from = splitKey(edge.from), to = splitKey(edge.to);
      const device = topology.devices.find(item => item.id === to.deviceId);
      trace.push({ from, to, linkId: edge.linkId, deviceId: to.deviceId, protocol: 'dhcp', phase, sourceIP, destinationIP,
        message: `${phase}: ${device.name} ${edge.linkId ? `receives on ${to.portId}` : `bridges to ${to.portId}`}.`, status: 'active' });
    }
  }
  trace.push({ deviceId: source.id, protocol: 'dhcp', phase: 'DHCP lease', sourceIP: formatIPv4(lease), destinationIP: iface.ip,
    message: `${source.name} applies ${formatIPv4(lease)} with gateway ${pool.gateway || 'none'} and DNS ${pool.dns || 'none'}.`, status: 'delivered' });
  return { ok: true, config, message: `${source.name} received ${formatIPv4(lease)} from ${server.name}.`,
    steps: [`DHCP Discover → ${server.name}`, `DHCP Offer: ${formatIPv4(lease)}`, 'DHCP Request → DHCP ACK', `Gateway: ${pool.gateway || 'none'} · DNS: ${pool.dns || 'none'}`], links: path.map(edge => edge.linkId).filter(Boolean), trace };
}
