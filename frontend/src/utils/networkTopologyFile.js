import { normalizeTopology, validateSubmission } from '../../../backend/network/problemDefinition.js';

const FORMAT = 'net2077-network-topology';
const VERSION = 1;
const MAX_JSON_BYTES = 2 * 1024 * 1024;

export async function readTopologyJson(file, problem) {
  if (file.size > MAX_JSON_BYTES) throw new Error('Choose a JSON file smaller than 2 MB.');
  const contents = await file.text();
  let document;
  try {
    document = JSON.parse(contents);
  } catch {
    throw new Error('This file does not contain valid JSON.');
  }
  if (document?.format !== undefined && (document.format !== FORMAT || document.version !== VERSION)) {
    throw new Error('This topology format or version is unsupported.');
  }
  const topology = document?.topology ?? document;
  return problem ? validateSubmission(problem, topology) : normalizeTopology(topology);
}

export function topologyJson(topology) {
  const { devices, cables } = normalizeTopology(topology);
  const json = JSON.stringify({ format: FORMAT, version: VERSION, topology: { devices, cables } }, null, 2);
  if (new TextEncoder().encode(json).length > MAX_JSON_BYTES) throw new Error('This topology is too large to export as JSON.');
  return json;
}
