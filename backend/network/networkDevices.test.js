import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTopology } from './problemDefinition.js';
import { requestDHCP, simulateHTTP, simulatePing, wirelessConnections } from './networkSimulation.js';

const wire = (a, port, b, peer) => ({ from: { deviceId: a, portId: port }, to: { deviceId: b, portId: peer } });
const host = (id, ip) => ({ id, type: 'pc', config: { interfaces: { eth0: { ip } } } });

test('a managed AP uses reachable controller profiles and isolates client VLANs', () => {
  const topology = normalizeTopology({ devices: [
    { id: 'control', type: 'wlc', config: { wlans: [{ ssid: 'Lab', password: 'pass', vlan: 10 }, { ssid: 'Guest', password: '', vlan: 20 }] } },
    { id: 'ap', type: 'ap', config: { wireless: { controller: 'control' } } },
    { id: 'sw', type: 'switch', config: { vlans: [{ id: 1 }, { id: 10 }, { id: 20 }], switchports: {
      eth1: { mode: 'trunk', allowedVlans: [1,10,20] }, eth2: { mode: 'access', accessVlan: 10 } } } },
    host('wired', '192.168.1.3'),
    { id: 'client', type: 'laptop', config: { wireless: { ssid: 'Lab', password: 'pass' }, interfaces: { wlan0: { ip: '192.168.1.2' } } } },
    { id: 'guest', type: 'laptop', config: { wireless: { ssid: 'Guest' }, interfaces: { wlan0: { ip: '192.168.1.4' } } } },
  ], cables: [wire('control','eth0','sw','eth0'),wire('ap','eth0','sw','eth1'),wire('wired','eth0','sw','eth2')] });
  assert.equal(wirelessConnections(topology).length, 2);
  assert.ok(simulatePing(topology,'client','192.168.1.3').ok);
  assert.equal(simulatePing(topology,'guest','192.168.1.3').ok, false);
  assert.equal(simulatePing(topology,'client','192.168.1.4').ok, false);
  topology.cables.shift();
  assert.equal(wirelessConnections(topology).length, 0);
});

test('SOHO shares wired and wireless LAN, serves DHCP locally and routes to WAN', () => {
  const topology = normalizeTopology({ devices: [
    { id: 'home', type: 'soho', config: { interfaces: { wan: { ip: '203.0.113.1' } } } },
    host('wired', '192.168.1.4'), host('outside', '203.0.113.2'),
    { id: 'mobile', type: 'laptop', config: { wireless: { ssid: 'NET2077' } } }
  ], cables: [wire('wired','eth0','home','lan2'),wire('outside','eth0','home','wan')] });
  const lease = requestDHCP(topology,'mobile','wlan0');
  assert.ok(lease.ok, lease.message);
  topology.devices.find(d => d.id === 'mobile').config = lease.config;
  assert.ok(simulatePing(topology,'mobile','192.168.1.4').ok);
  assert.equal(requestDHCP(topology,'outside').ok,false);
  topology.devices.find(d => d.id === 'outside').config.gateway = '203.0.113.1';
  assert.ok(simulatePing(topology,'mobile','203.0.113.2').ok);
  assert.deepEqual(normalizeTopology(topology).devices,topology.devices);
});

test('a smartphone reaches an Ethernet printer through a Wi-Fi bridge over DHCP and HTTP', () => {
  const topology = normalizeTopology({ devices: [
    { id: 'home', type: 'soho' },
    { id: 'phone', type: 'smartphone', config: { wireless: { ssid: 'NET2077' } } },
    { id: 'bridge', type: 'wifiBridge', config: { wireless: { ssid: 'NET2077' } } },
    { id: 'office', type: 'printer' },
  ], cables: [wire('bridge', 'eth0', 'office', 'eth0')] });
  const [, phone, bridge, printer] = topology.devices;
  for (const client of [phone, printer]) {
    const lease = requestDHCP(topology, client.id);
    assert.ok(lease.ok, lease.message);
    client.config = lease.config;
  }
  const address = printer.config.interfaces.eth0.ip;
  const response = simulateHTTP(normalizeTopology(topology), phone.id, address);
  assert.ok(response.ok, response.message);
  assert.equal(response.page.title, 'Printer status');
  bridge.config.wireless.ssid = 'Offline';
  assert.equal(simulatePing(topology, phone.id, address).ok, false);
});

test('a hub repeats a unicast frame onto the third connected port', () => {
  const topology = normalizeTopology({ devices: [{id:'h',type:'hub'},host('a','10.0.0.1'),host('b','10.0.0.2'),host('c','10.0.0.3')],
    cables: ['a','b','c'].map((id,i) => wire(id,'eth0','h','eth'+i)) });
  const ping = simulatePing(topology,'a','10.0.0.2');
  assert.ok(ping.ok);
  assert.ok(ping.trace.some(event => event.linkId === topology.cables[2].id && event.to.deviceId === 'c'));
});

test('RSTP protects a redundant path through a hub and keeps hosts connected', () => {
  const devices = ['first','second'].map(id => ({ id, type: 'switch', config: { stp: { enabled: true, mode: 'rstp' } } }));
  const topology = normalizeTopology({ devices: [...devices, { id: 'rep', type: 'hub' },host('a','10.0.0.1'),host('b','10.0.0.2')],
    cables: [wire('first','eth0','rep','eth0'),wire('rep','eth1','second','eth0'),wire('first','eth1','second','eth1'),
      wire('a','eth0','first','eth2'),wire('b','eth0','second','eth2')] });
  const result = simulatePing(topology,'a','10.0.0.2');
  assert.ok(result.ok, result.message);
});
