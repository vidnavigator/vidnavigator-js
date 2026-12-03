/**
 * Internal: Server-Sent Events read over `fetch`, with reconnection. Only the `FetchLike` types
 * are re-exported from the package.
 */
import { VidNavigatorError } from './errors';
import { buildApiError } from './http';

/** The reader of a response body: what `response.body.getReader()` returns. */
export interface FetchLikeReader {
  read(): Promise<{ done: boolean; value?: Uint8Array }>;
  cancel(reason?: unknown): Promise<unknown>;
}

/** The part of a `fetch` response the event stream reads. */
export interface FetchLikeResponse {
  status: number;
  /** The body as a stream of bytes (a WHATWG `ReadableStream`). */
  body: { getReader(): FetchLikeReader } | null;
  text(): Promise<string>;
}

/**
 * The part of the Fetch API the event stream uses. The global `fetch` of Node.js 18+ and of
 * browsers fits.
 */
export type FetchLike = (
  url: string,
  init: { method: 'GET'; headers: Record<string, string>; signal: AbortSignal }
) => Promise<FetchLikeResponse>;

/** One event of a stream, as it was sent. */
export interface ServerSentEvent {
  /** The `event` field; `message` when the event had none. */
  event: string;
  /** The `data` lines, joined with a line break. */
  data: string;
  /** The `id` field of this very event, or `null` when it had none. */
  id: string | null;
}

/**
 * Turns the bytes of a `text/event-stream` into events. The bytes can be cut anywhere, inside a
 * line or inside a character; lines can end with LF, CRLF or CR.
 */
export class ServerSentEventParser {
  private readonly decoder = new TextDecoder('utf-8');
  private buffer = '';
  /** The last chunk ended on a CR: a LF that opens the next one belongs to the same line break. */
  private skipLineFeed = false;
  private event = '';
  private data: string[] = [];
  private id: string | null = null;
  /** The last `id` received, as the server sent it. */
  lastEventId: string | undefined;
  /** The reconnection delay the server asked for (`retry:`), in ms. */
  retryMs: number | undefined;

  feed(chunk: Uint8Array): ServerSentEvent[] {
    let text = this.decoder.decode(chunk, { stream: true });
    if (this.skipLineFeed && text) {
      if (text.charCodeAt(0) === 10) text = text.slice(1);
      this.skipLineFeed = false;
    }
    const buffer = this.buffer + text;
    const events: ServerSentEvent[] = [];
    let start = 0;
    for (let i = this.buffer.length; i < buffer.length; i++) {
      const code = buffer.charCodeAt(i);
      if (code !== 10 && code !== 13) continue;
      const line = buffer.slice(start, i);
      if (code === 13) {
        if (i + 1 === buffer.length) this.skipLineFeed = true;
        else if (buffer.charCodeAt(i + 1) === 10) i++;
      }
      start = i + 1;
      const event = this.readLine(line);
      if (event) events.push(event);
    }
    this.buffer = buffer.slice(start);
    return events;
  }

  private readLine(line: string): ServerSentEvent | undefined {
    if (line === '') return this.endOfEvent();
    if (line.charCodeAt(0) === 58) return undefined; // ":" opens a comment, e.g. the keep-alive
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.charCodeAt(0) === 32) value = value.slice(1);
    if (field === 'data') this.data.push(value);
    else if (field === 'event') this.event = value;
    else if (field === 'id') {
      if (!value.includes('\0')) this.id = value;
    } else if (field === 'retry' && /^\d+$/.test(value)) this.retryMs = Number(value);
    return undefined;
  }

  private endOfEvent(): ServerSentEvent | undefined {
    const { event, data, id } = this;
    this.event = '';
    this.data = [];
    this.id = null;
    if (id !== null) this.lastEventId = id;
    if (data.length === 0) return undefined;
    return { event: event || 'message', data: data.join('\n'), id };
  }
}

/** Without a byte for this long the connection is considered lost (the API sends a comment line every 15 s). */
const IDLE_TIMEOUT_MS = 60_000;
/** Wait before connecting again, until the server asks for another one with `retry:`. */
const RECONNECT_DELAY_MS = 1000;
/** The wait doubles with each attempt in a row that fails, up to this. */
const MAX_RECONNECT_DELAY_MS = 30_000;

class Interrupted extends Error {
  constructor(readonly reason: 'aborted' | 'idle') {
    super(reason);
    Object.setPrototypeOf(this, Interrupted.prototype);
  }
}

/** `promise`, unless `signal` aborts or `idleMs` pass first: then it rejects with `Interrupted`. */
function guarded<T>(promise: Promise<T>, idleMs: number, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = (finish: () => void) => {
      if (timer !== undefined) clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      finish();
    };
    const onAbort = () => settle(() => reject(new Interrupted('aborted')));
    promise.then(
      (value) => settle(() => resolve(value)),
      (error) => settle(() => reject(error))
    );
    if (signal?.aborted) return onAbort();
    signal?.addEventListener('abort', onAbort, { once: true });
    if (idleMs > 0) timer = setTimeout(() => settle(() => reject(new Interrupted('idle'))), idleMs);
  });
}

/** Resolves after `ms`, or at once when `signal` aborts. */
function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
  });
}

function connectionError(error: unknown, idleMs: number): VidNavigatorError {
  if (error instanceof VidNavigatorError) return error;
  if (error instanceof Interrupted) {
    return new VidNavigatorError(`The event stream sent nothing for ${Math.round(idleMs / 1000)} s: the connection is lost`);
  }
  const cause = (error as { cause?: { message?: string } } | null)?.cause?.message;
  const message = (error as { message?: string } | null)?.message ?? String(error);
  return new VidNavigatorError(`The event stream was interrupted: ${message}${cause ? ` (${cause})` : ''}`);
}

/** The SDK's usual error for a connection the API refused. */
async function refusal(response: FetchLikeResponse, idleMs: number, signal?: AbortSignal): Promise<VidNavigatorError> {
  let body: unknown;
  try {
    body = JSON.parse(await guarded(response.text(), idleMs, signal));
  } catch {
    body = undefined;
  }
  return buildApiError(response.status, body, `Request failed with status code ${response.status}`);
}

export interface EventStreamOptions {
  fetch: FetchLike;
  /** The URL to connect to, given the last event id received (`undefined` until there is one). */
  url: (lastEventId: string | undefined) => string;
  headers: Record<string, string>;
  /** Connect again when the connection drops or the server closes it. */
  reconnect: boolean;
  signal?: AbortSignal;
  /** Override of the 60 s without a byte after which a connection is considered lost. `0`: never. */
  idleTimeoutMs?: number;
}

/**
 * The events of a `text/event-stream` endpoint, for as long as the caller reads them.
 *
 * No overall timeout applies. A connection that drops, that the server closes, or that stays
 * silent too long is opened again after a short wait, with the `Last-Event-ID` header set to the
 * last id received, so the stream resumes where it stopped. A refusal by the API (a 4xx) is thrown
 * as the SDK's usual error and never retried; so is any failure of the very first connection.
 * Ends without an error when `signal` aborts.
 */
export async function* streamServerSentEvents(
  options: EventStreamOptions
): AsyncGenerator<ServerSentEvent, void, undefined> {
  const { signal, reconnect } = options;
  const doFetch = options.fetch;
  const idleMs = options.idleTimeoutMs ?? IDLE_TIMEOUT_MS;
  let lastEventId: string | undefined;
  let retryMs = RECONNECT_DELAY_MS;
  let connectedOnce = false;
  let attempts = 0;

  while (!signal?.aborted) {
    const connection = new AbortController();
    let reader: FetchLikeReader | undefined;
    // Why this connection is over, when it is not the server closing it properly.
    let failure: VidNavigatorError | undefined;
    try {
      let response: FetchLikeResponse | undefined;
      try {
        const headers: Record<string, string> = { ...options.headers, Accept: 'text/event-stream', 'Cache-Control': 'no-cache' };
        if (lastEventId !== undefined) headers['Last-Event-ID'] = lastEventId;
        const request = doFetch(options.url(lastEventId), { method: 'GET', headers, signal: connection.signal });
        response = await guarded(request, idleMs, signal);
      } catch (error) {
        if (error instanceof Interrupted && error.reason === 'aborted') return;
        failure = connectionError(error, idleMs);
      }

      if (response && response.status === 204) return; // the server has nothing more to send, ever
      if (response && response.status !== 200) {
        const refused = await refusal(response, idleMs, signal);
        // A 4xx will not change by asking again. A 5xx is a server restarting, once we were connected.
        if (response.status < 500) throw refused;
        failure = refused;
      } else if (response) {
        if (!response.body) {
          throw new VidNavigatorError('The event stream needs a fetch whose response body is a stream of bytes');
        }
        connectedOnce = true;
        attempts = 0;
        reader = response.body.getReader();
        const parser = new ServerSentEventParser();
        while (true) {
          let chunk: { done: boolean; value?: Uint8Array };
          try {
            chunk = await guarded(reader.read(), idleMs, signal);
          } catch (error) {
            if (error instanceof Interrupted && error.reason === 'aborted') return;
            failure = connectionError(error, idleMs);
            break;
          }
          if (chunk.done) break;
          if (!chunk.value) continue;
          const events = parser.feed(chunk.value);
          if (parser.lastEventId !== undefined) lastEventId = parser.lastEventId;
          if (parser.retryMs !== undefined) retryMs = parser.retryMs;
          for (const event of events) yield event;
        }
      }
    } finally {
      // Also reached when the caller leaves its `for await`: the connection is closed with it.
      connection.abort();
      reader?.cancel().catch(() => undefined);
    }

    if (failure && (!reconnect || !connectedOnce)) throw failure;
    if (!reconnect) return;
    attempts += 1;
    await pause(Math.min(retryMs * 2 ** (attempts - 1), MAX_RECONNECT_DELAY_MS), signal);
  }
}
