import { decryptTwofishEax } from './eax.js';

const KEY = new Uint8Array(16).fill(0x89);
const NONCE = new Uint8Array(16).fill(0x10);
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_XML_BYTES = 12 * 1024 * 1024;

export async function decodePacketTracer(file) {
  if (file.size > MAX_FILE_BYTES) throw new Error('Choose a Packet Tracer file up to 2 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const length = bytes.length;
  const wrapped = Uint8Array.from(bytes, (_, i) => bytes[length - 1 - i] ^ (Math.imul(length, 1 - i) & 0xff));
  let inner;
  try {
    inner = decryptTwofishEax(wrapped, KEY, NONCE);
  } catch {
    throw new Error('Unable to read this .pkt file. Save it again in a recent version of Packet Tracer.');
  }
  for (let i = 0; i < inner.length; i++) inner[i] ^= (inner.length - i) & 0xff;
  if (inner.length < 5) throw new Error('Truncated Packet Tracer data.');
  const expected = new DataView(inner.buffer, inner.byteOffset, inner.byteLength).getUint32(0);
  if (expected > MAX_XML_BYTES) throw new Error('The Packet Tracer topology is too large to import.');

  const reader = new Blob([inner.subarray(4)]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const xml = new Uint8Array(expected);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > expected) throw new Error('Unexpected XML length.');
      xml.set(value, offset);
      offset += value.length;
    }
    if (offset !== expected) throw new Error('Unexpected XML length.');
  } catch {
    await reader.cancel().catch(() => {});
    throw new Error('Unable to decompress this Packet Tracer file.');
  } finally {
    reader.releaseLock();
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(xml);
  } catch {
    return new TextDecoder('windows-1252').decode(xml);
  }
}
