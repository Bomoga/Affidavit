import { TrialEvent } from '@affidavit/contracts';
import { readFixtureJson } from '@affidavit/testing';
import { describe, expect, it } from 'vitest';
import { apiUrl } from './apiUrl.js';
import { createTrialStream, SessionEndedError, type StreamSnapshot } from './liveStream.js';
import { createSseTransport, sseMessages } from './sseTransport.js';

const GATE = TrialEvent.array().parse(readFixtureJson('trials/nodegoat-sqli-001.events.json'));
const CASE_ID = GATE[0]?.caseId ?? '';
const enc = new TextEncoder();

async function* bytes(parts: string[]) {
  for (const p of parts) yield await Promise.resolve(enc.encode(p));
}

const sse = (body: string) =>
  new Response(
    new ReadableStream({
      start(c) {
        c.enqueue(enc.encode(body));
        c.close();
      },
    }),
    { status: 200, headers: { 'content-type': 'text/event-stream' } },
  );

describe('session-ended event', () => {
  it('stops the parser with SessionEndedError instead of yielding its data', async () => {
    const out: string[] = [];
    const run = async () => {
      for await (const m of sseMessages(
        bytes([
          'id: 0\ndata: one\n\n',
          'event: session-ended\ndata: {"error":"session-ended"}\n\n',
          'data: after\n\n',
        ]),
      ))
        out.push(m);
    };
    await expect(run()).rejects.toBeInstanceOf(SessionEndedError);
    expect(out).toEqual(['one']);
  });

  it('ends the stream as unauthenticated, without counting an invalid event or reconnecting', async () => {
    const first = GATE.slice(0, 3)
      .map((e) => `id: ${e.seq}\ndata: ${JSON.stringify(e)}\n\n`)
      .join('');
    let calls = 0;
    const transport = createSseTransport({
      baseUrl: 'http://localhost:3000',
      fetch: () => {
        calls += 1;
        return Promise.resolve(
          sse(`${first}event: session-ended\ndata: {"error":"session-ended"}\n\n`),
        );
      },
    });
    const s = createTrialStream({
      caseId: CASE_ID,
      transport,
      sleep: () => Promise.resolve(),
    });
    const final = await new Promise<StreamSnapshot>((resolve) => {
      const unsub = s.subscribe(() => {
        const snap = s.getSnapshot();
        if (snap.status === 'unauthenticated' || snap.status === 'disconnected') {
          unsub();
          resolve(snap);
        }
      });
      s.start();
    });
    expect(final.status).toBe('unauthenticated');
    expect(final.invalidCount).toBe(0);
    expect(final.events).toHaveLength(3);
    expect(calls).toBe(1);
  });
});

describe('apiUrl', () => {
  it('joins paths without a double slash when the base ends in a slash', () => {
    expect(apiUrl('https://api.example.com/', '/auth/csrf').toString()).toBe(
      'https://api.example.com/auth/csrf',
    );
    expect(apiUrl('https://api.example.com', '/auth/csrf').toString()).toBe(
      'https://api.example.com/auth/csrf',
    );
    expect(apiUrl('https://example.com/api/', '/auth/logout').toString()).toBe(
      'https://example.com/api/auth/logout',
    );
    expect(apiUrl('http://localhost:3000/api', 'cases').toString()).toBe(
      'http://localhost:3000/api/cases',
    );
  });
});
