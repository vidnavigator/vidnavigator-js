// --- TikTok LIVE transcription in real time ---

function toNullableDate(value: string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Start a LIVE transcription session: exactly one of `room_id`, `username` or `url`. */
export interface TikTokLiveTranscriptionRequest {
  /**
   * A LIVE room ID, e.g. the `id` of a LIVE search room. Pass it as a string: room IDs have more
   * digits than a JavaScript number holds.
   */
  room_id?: string;
  /** The streamer, with or without `@`: their current LIVE. */
  username?: string;
  /** `https://www.tiktok.com/@username/live`, the profile URL, or a room's `share_url`. */
  url?: string;
  /**
   * The language spoken, as a two-letter code (`'en'`, `'fr'`, `'ar'`, ...), when you know it.
   * Leave it out for a LIVE in several languages or in an unknown one: the language is then
   * detected sentence by sentence.
   */
  language?: string;
  /** The session stops by itself once this many minutes were transcribed. 1 to 1440, default 60. */
  max_duration_minutes?: number;
  /** Also deliver the sentence being said, as `partial` events. Default `false`. */
  include_partials?: boolean;
  /**
   * Add a `speaker` label (`'A'`, `'B'`, ...) to each final sentence. The labels tell the voices
   * of the LIVE apart; they do not identify people. Default `false`.
   */
  include_speakers?: boolean;
  /**
   * Where to POST the final sentences as they come, and the end of the session
   * ({@link TikTokLiveTranscriptionWebhookEvent}). Must be a publicly reachable https URL. The
   * account-level default webhook is not used for LIVE transcription.
   */
  webhook_url?: string;
}

/**
 * `starting`: accepted, not listening yet (a second or two). `listening`: the room is being
 * transcribed. `ended`: over, see `end_reason`. `failed`: could not go on, see `error`.
 */
export type TikTokLiveTranscriptionStatus = 'starting' | 'listening' | 'ended' | 'failed';

/** Why an `ended` session ended. */
export type TikTokLiveTranscriptionEndReason =
  | 'live_ended'
  | 'stopped'
  | 'max_duration_reached'
  | 'insufficient_credits'
  /** Nobody followed the session for a while: no event stream open on it, no read of it, no webhook delivering. */
  | 'no_reader'
  | (string & {});

/** Why a `failed` session failed. */
export interface TikTokLiveTranscriptionError {
  /**
   * `transcription_unavailable`: the transcription could not go on. `stream_unavailable`: the
   * sound of the LIVE could not be read. `internal_error`: an unexpected error.
   */
  code: 'transcription_unavailable' | 'stream_unavailable' | 'internal_error' | (string & {});
  message?: string;
}

/** The room a session transcribes. */
export interface TikTokLiveTranscriptionRoom {
  /** The room ID, as a string: it has more digits than a JavaScript number holds. */
  id?: string;
  title?: string | null;
  /** `https://www.tiktok.com/@username/live` */
  url?: string | null;
  author?: {
    /** Username, without @. */
    unique_id?: string | null;
    nickname?: string | null;
  };
}

export interface TikTokLiveTranscriptionSessionJSON {
  id: string;
  status: TikTokLiveTranscriptionStatus;
  end_reason?: TikTokLiveTranscriptionEndReason | null;
  error?: TikTokLiveTranscriptionError | null;
  room?: TikTokLiveTranscriptionRoom;
  language?: string | null;
  include_partials?: boolean;
  include_speakers?: boolean;
  max_duration_minutes?: number;
  created_at?: string | null;
  started_at?: string | null;
  ended_at?: string | null;
  duration_seconds?: number;
  segments_count?: number;
  stop_requested?: boolean;
}

/** A real-time transcription session on one TikTok LIVE room. */
export class TikTokLiveTranscriptionSession {
  id: string;
  status: TikTokLiveTranscriptionStatus;
  /** Why an `ended` session ended. `null` otherwise. */
  end_reason: TikTokLiveTranscriptionEndReason | null;
  /** Why a `failed` session failed. `null` otherwise. */
  error: TikTokLiveTranscriptionError | null;
  room: TikTokLiveTranscriptionRoom;
  /** The `language` given when the session was started, if any. */
  language: string | null;
  include_partials: boolean;
  include_speakers: boolean;
  max_duration_minutes?: number;
  created_at: Date | null;
  /** When the session started listening. */
  started_at: Date | null;
  ended_at: Date | null;
  /** Seconds of the LIVE transcribed so far. */
  duration_seconds: number;
  /** Final sentences so far: the `seq` of the last one. */
  segments_count: number;
  /** True once a stop was asked and until the session has ended. */
  stop_requested: boolean;

  constructor(data: TikTokLiveTranscriptionSessionJSON) {
    this.id = data.id;
    this.status = data.status;
    this.end_reason = data.end_reason ?? null;
    this.error = data.error ?? null;
    // The room is kept as the API sent it: its `id` is a string and must stay one.
    this.room = data.room ?? {};
    this.language = data.language ?? null;
    this.include_partials = data.include_partials ?? false;
    this.include_speakers = data.include_speakers ?? false;
    this.max_duration_minutes = data.max_duration_minutes;
    this.created_at = toNullableDate(data.created_at);
    this.started_at = toNullableDate(data.started_at);
    this.ended_at = toNullableDate(data.ended_at);
    this.duration_seconds = data.duration_seconds ?? 0;
    this.segments_count = data.segments_count ?? 0;
    this.stop_requested = data.stop_requested ?? false;
  }

  /** True while the session is `starting` or `listening`. */
  get isActive(): boolean {
    return this.status === 'starting' || this.status === 'listening';
  }

  static fromJSON(json: TikTokLiveTranscriptionSessionJSON): TikTokLiveTranscriptionSession {
    return new TikTokLiveTranscriptionSession(json);
  }
}

export interface TikTokLiveTranscriptSegmentJSON {
  seq: number;
  start: number;
  end: number;
  text: string;
  language?: string | null;
  speaker?: string | null;
  timestamp?: string | null;
}

/** A final sentence of a LIVE transcription: it will not change. */
export class TikTokLiveTranscriptSegment {
  /** Number of the sentence in its session, from 1, without gaps. */
  seq: number;
  /** Seconds from the start of the session to the start of the sentence. */
  start: number;
  /** Seconds from the start of the session to the end of the sentence. */
  end: number;
  text: string;
  /** The language detected for this sentence, as a two-letter code. */
  language: string | null;
  /**
   * Only with `include_speakers`: a label (`'A'`, `'B'`, ...) that tells the voices of the session
   * apart. It does not identify a person.
   */
  speaker: string | null;
  /** When the sentence started, to within a few seconds. */
  timestamp: Date | null;

  constructor(data: TikTokLiveTranscriptSegmentJSON) {
    this.seq = data.seq;
    this.start = data.start;
    this.end = data.end;
    this.text = data.text;
    this.language = data.language ?? null;
    this.speaker = data.speaker ?? null;
    this.timestamp = toNullableDate(data.timestamp);
  }

  static fromJSON(json: TikTokLiveTranscriptSegmentJSON): TikTokLiveTranscriptSegment {
    return new TikTokLiveTranscriptSegment(json);
  }
}

/** The sentence being said, in a session started with `include_partials`. It can still change. */
export interface TikTokLiveTranscriptionPartial {
  text: string;
  /** Seconds from the start of the session. */
  start: number;
}

export interface TikTokLiveTranscriptionStartResultJSON {
  session: TikTokLiveTranscriptionSessionJSON;
  events_url?: string;
  check_status_url?: string;
}

/** Answer of `startTikTokLiveTranscription`. */
export interface TikTokLiveTranscriptionStartResult {
  /** The session started, or the running one when your organization already transcribes this room. */
  session: TikTokLiveTranscriptionSession;
  /** The API path of this session's event stream. */
  events_url?: string;
  /** The API path of the session and its final sentences. */
  check_status_url?: string;
}

export interface TikTokLiveTranscriptionPagination {
  after_seq: number;
  /** The `seq` of the last sentence returned: the `after_seq` of the next call. */
  next_after_seq: number;
  /** True when sentences after `next_after_seq` already exist. */
  has_more: boolean;
}

export interface TikTokLiveTranscriptionResultJSON {
  session: TikTokLiveTranscriptionSessionJSON;
  segments?: TikTokLiveTranscriptSegmentJSON[];
  partial?: TikTokLiveTranscriptionPartial | null;
  pagination: TikTokLiveTranscriptionPagination;
}

/** Answer of `getTikTokLiveTranscription`: a session and a page of its final sentences. */
export interface TikTokLiveTranscriptionResult {
  session: TikTokLiveTranscriptionSession;
  /** Final sentences after `after_seq`, in order. */
  segments: TikTokLiveTranscriptSegment[];
  /** The sentence being said, for a session started with `include_partials`; `null` between two sentences. */
  partial: TikTokLiveTranscriptionPartial | null;
  pagination: TikTokLiveTranscriptionPagination;
}

export function tiktokLiveTranscriptionResultFromJSON(json: TikTokLiveTranscriptionResultJSON): TikTokLiveTranscriptionResult {
  return {
    session: TikTokLiveTranscriptionSession.fromJSON(json.session),
    segments: (json.segments ?? []).map(TikTokLiveTranscriptSegment.fromJSON),
    partial: json.partial ?? null,
    pagination: json.pagination,
  };
}

// --- The event stream ---

/** Options of `streamTikTokLiveTranscriptionEvents`. */
export interface TikTokLiveTranscriptionStreamOptions {
  /**
   * Keep the events of this session only. The stream then finishes by itself after the session's
   * `ended` event.
   */
  session_id?: string;
  /**
   * Resume after this event id. `0` replays every event still kept. Left out, the stream starts
   * with the events to come.
   */
  after?: number;
  /**
   * Default `true`: when the connection drops or the server closes it, connect again and resume
   * after the last event received. `false` reads one connection only.
   */
  reconnect?: boolean;
  /** Abort to stop the stream. */
  signal?: AbortSignal;
}

interface LiveEventBase {
  /**
   * The event's number, growing by one with each event of your organization. `null` on a
   * `partial`, which is not kept and not replayed.
   */
  id: number | null;
  session_id: string;
}

/** The session starts listening. */
export interface TikTokLiveTranscriptionStartedEvent extends LiveEventBase {
  event: 'started';
  data: { status: TikTokLiveTranscriptionStatus; started_at: Date | null };
}

/** A sentence is complete: it will not change. */
export interface TikTokLiveTranscriptionFinalEvent extends LiveEventBase {
  event: 'final';
  data: TikTokLiveTranscriptSegment;
}

/** The sentence being said changed (sessions started with `include_partials`). */
export interface TikTokLiveTranscriptionPartialEvent extends LiveEventBase {
  event: 'partial';
  id: null;
  data: TikTokLiveTranscriptionPartial;
}

/** The session is over. */
export interface TikTokLiveTranscriptionEndedEvent extends LiveEventBase {
  event: 'ended';
  data: {
    status: Extract<TikTokLiveTranscriptionStatus, 'ended' | 'failed'>;
    end_reason: TikTokLiveTranscriptionEndReason | null;
    error: TikTokLiveTranscriptionError | null;
    duration_seconds: number;
    segments_count: number;
    ended_at: Date | null;
  };
}

/** An event of `streamTikTokLiveTranscriptionEvents`. Tell them apart with `event`. */
export type TikTokLiveTranscriptionEvent =
  | TikTokLiveTranscriptionStartedEvent
  | TikTokLiveTranscriptionFinalEvent
  | TikTokLiveTranscriptionPartialEvent
  | TikTokLiveTranscriptionEndedEvent;

/**
 * Build a typed event from one event of the stream: its name, its id and its JSON object.
 * Returns `undefined` for an event name this version does not know, or one without `session_id`.
 */
export function tiktokLiveTranscriptionEventFromJSON(
  event: string,
  id: number | null,
  json: any
): TikTokLiveTranscriptionEvent | undefined {
  if (!json || typeof json !== 'object' || typeof json.session_id !== 'string') return undefined;
  const { session_id, ...rest } = json;
  switch (event) {
    case 'started':
      return { event, id, session_id, data: { status: rest.status, started_at: toNullableDate(rest.started_at) } };
    case 'final':
      return { event, id, session_id, data: TikTokLiveTranscriptSegment.fromJSON(rest) };
    case 'partial':
      return { event, id: null, session_id, data: { text: rest.text, start: rest.start } };
    case 'ended':
      return {
        event,
        id,
        session_id,
        data: {
          status: rest.status,
          end_reason: rest.end_reason ?? null,
          error: rest.error ?? null,
          duration_seconds: rest.duration_seconds ?? 0,
          segments_count: rest.segments_count ?? 0,
          ended_at: toNullableDate(rest.ended_at),
        },
      };
    default:
      return undefined;
  }
}

// --- Webhook ---

export type TikTokLiveTranscriptionWebhookEventType =
  | 'tiktok_live_transcribe.segments'
  | 'tiktok_live_transcribe.ended';

interface LiveWebhookEventBase {
  /** Event id, e.g. `evt_9f2c...`. */
  id: string;
  created_at: string;
  api_version?: string;
}

/**
 * The final sentences since the previous delivery, in order. `data.segments` is raw JSON: parse
 * a sentence with `TikTokLiveTranscriptSegment.fromJSON`.
 */
export interface TikTokLiveTranscriptionSegmentsWebhookEvent extends LiveWebhookEventBase {
  type: 'tiktok_live_transcribe.segments';
  data: { session_id: string; segments: TikTokLiveTranscriptSegmentJSON[] };
}

/** Sent once, when the session is over. */
export interface TikTokLiveTranscriptionEndedWebhookEvent extends LiveWebhookEventBase {
  type: 'tiktok_live_transcribe.ended';
  data: {
    session_id: string;
    status: Extract<TikTokLiveTranscriptionStatus, 'ended' | 'failed'>;
    end_reason?: TikTokLiveTranscriptionEndReason | null;
    error?: TikTokLiveTranscriptionError | null;
    duration_seconds?: number;
    segments_count?: number;
    ended_at?: string | null;
  };
}

/**
 * The JSON body POSTed to the `webhook_url` of a LIVE transcription session. Signed like every
 * webhook; the `x-vidnavigator-task-id` header holds the session id. Verify and parse it with
 * `constructWebhookEvent<TikTokLiveTranscriptionWebhookEvent>(...)`.
 */
export type TikTokLiveTranscriptionWebhookEvent =
  | TikTokLiveTranscriptionSegmentsWebhookEvent
  | TikTokLiveTranscriptionEndedWebhookEvent;
