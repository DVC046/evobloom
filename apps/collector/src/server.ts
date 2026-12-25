// The collector's HTTP side (docs/systems/metrics.md#the-collector): a POST of a batch, as plain text from any page,
// kept by store.ts. It logs nothing of the request: not its address, not its headers.
import { createServer, type Server } from 'node:http';
import { keepBatch } from './store';

/** The largest body taken: a full batch is far less. */
export const BODY_MAX = 64 * 1024;

const OPEN = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

export function createCollector(dir: string, now: () => Date = () => new Date()): Server {
  return createServer((request, response) => {
    const answer = (status: number, text = '') => {
      response.writeHead(status, { ...OPEN, 'content-type': 'text/plain' });
      response.end(text);
    };
    if (request.method === 'OPTIONS') return answer(204);
    if (request.method === 'GET') return answer(200, 'EvoBloom playtest collector\n');
    if (request.method !== 'POST') return answer(405);
    const chunks: Buffer[] = [];
    let size = 0;
    let over = false;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > BODY_MAX) over = true;
      else chunks.push(chunk);
    });
    request.on('end', () => {
      if (over) return answer(413);
      const kept = keepBatch(dir, Buffer.concat(chunks).toString('utf8'), now());
      answer(kept ? 204 : 400);
    });
    request.on('error', () => answer(400));
  });
}
