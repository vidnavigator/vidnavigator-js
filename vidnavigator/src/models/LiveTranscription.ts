// --- LIVE transcription in real time: TikTok LIVE rooms and YouTube lives ---
//
// Both platforms are served the same way: the same sessions, sentences, event stream and webhook,
// told apart by `platform`. The shapes they share carry the API's own names
// (`LiveTranscriptionSession`, `LiveTranscriptSegment`, ...). Each platform adds what is its own:
// how a LIVE is named at the start, what its `room` holds, and the names of its webhook events.
// The TikTok names, public since 3.5.0, are unchanged.

function toNullableDate(value: string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The platform of a LIVE: `'tiktok'` (a TikTok LIVE room) or `'youtube'` (a YouTube live). */
export type LiveTranscriptionPlatform = 'tiktok' | 'youtube';

// --- Starting a session ---

/** The options of a LIVE transcription session, the same on TikTok and YouTube. */
export interface LiveTranscriptionOptions {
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
   * ({@link LiveTranscriptionWebhookEvent}). Must be a publicly reachable https URL. The
   * account-level default webhook is not used for LIVE transcription.
   */
  webhook_url?: string;
}

/** Start a TikTok LIVE transcription session: exactly one of `room_id`, `username` or `url`. */
export interface TikTokLiveTranscriptionRequest extends LiveTranscriptionOptions {
  /**
   * A LIVE room ID, e.g. the `id` of a LIVE search room. Pass it as a string: room IDs have more
   * digits than a JavaScript number holds.
   */
  room_id?: string;
  /** The streamer, with or without `@`: their current LIVE. */
  username?: string;
  /** `https://www.tiktok.com/@username/live`, the profile URL, or a room's `share_url`. */
  url?: string;
}

/** Start a YouTube LIVE transcription session: exactly one of `video_id`, `url` or `channel`. */
export interface YouTubeLiveTranscriptionRequest extends LiveTranscriptionOptions {
  /** The ID of a YouTube video that is live now, e.g. the `id` of a `listYouTubeLive` result. */
  video_id?: string;
  /**
   * The live's URL (`https://www.youtube.com/watch?v=<id>`, `https://youtu.be/<id>`,
   * `https://www.youtube.com/live/<id>`), or a channel URL (`https://www.youtube.com/@handle`,
   * `https://www.youtube.com/@handle/live`, `https://www.youtube.com/channel/UC...`): its live now.
   */
  url?: string;
  /** A YouTube channel, by `@handle`, channel URL or channel ID (`UC...`): the live it broadcasts now. */
  channel?: string;
}

// --- The session ---

/**
 * `starting`: accepted, not listening yet (a second or two). `listening`: the LIVE is being
 * transcribed. `ended`: over, see `end_reason`. `failed`: could not go on, see `error`.
 */
export type LiveTranscriptionStatus = 'starting' | 'listening' | 'ended' | 'failed';

/** Why an `ended` session ended. */
export type LiveTranscriptionEndReason =
  | 'live_ended'
  | 'stopped'
  | 'max_duration_reached'
  | 'insufficient_credits'
  /** Nobody followed the session for a while: no event stream open on it, no read of it, no webhook delivering. */
  | 'no_reader'
  | (string & {});

/** Why a `failed` session failed. */
export interface LiveTranscriptionError {
  /**
   * `transcription_unavailable`: the transcription could not go on. `stream_unavailable`: the
   * sound of the LIVE could not be read. `internal_error`: an unexpected error.
   */
  code: 'transcription_unavailable' | 'stream_unavailable' | 'internal_error' | (string & {});
  message?: string;
}

/** The status of a TikTok LIVE transcription session: {@link LiveTranscriptionStatus}. */
export type TikTokLiveTranscriptionStatus = LiveTranscriptionStatus;
/** Why an `ended` TikTok session ended: {@link LiveTranscriptionEndReason}. */
export type TikTokLiveTranscriptionEndReason = LiveTranscriptionEndReason;
/** Why a `failed` TikTok session failed: {@link LiveTranscriptionError}. */
export type TikTokLiveTranscriptionError = LiveTranscriptionError;

/**
 * The LIVE a session transcribes. TikTok: the room ({@link TikTokLiveTranscriptionRoom}).
 * YouTube: the live video ({@link YouTubeLiveTranscriptionRoom}).
 */
export interface LiveTranscriptionRoom {
  /** TikTok: the room ID, as a string (it has more digits than a JavaScript number holds). YouTube: the video ID. */
  id?: string;
  title?: string | null;
  /** The LIVE's page: `https://www.tiktok.com/@username/live` or `https://www.youtube.com/watch?v=<id>`. */
  url?: string | null;
  /** Who is live: the TikTok streamer, or the YouTube channel. */
  author?: {
    /** TikTok: the username, without @. YouTube: the channel ID (`UC...`). */
    unique_id?: string | null;
    /** The streamer's display name, or the YouTube channel's name. */
    nickname?: string | null;
  };
}

/** The room a TikTok session transcribes. */
export interface TikTokLiveTranscriptionRoom extends LiveTranscriptionRoom {
  /** The room ID, as a string: it has more digits than a JavaScript number holds. */
  id?: string;
  /** `https://www.tiktok.com/@username/live` */
  url?: string | null;
  author?: {
    /** Username, without @. */
    unique_id?: string | null;
    nickname?: string | null;
  };
}

/** The live video a YouTube session transcribes. */
export interface YouTubeLiveTranscriptionRoom extends LiveTranscriptionRoom {
  /** The video ID. */
  id?: string;
  /** The live's title. */
  title?: string | null;
  /** `https://www.youtube.com/watch?v=<id>` */
  url?: string | null;
  /** The channel. */
  author?: {
    /** The channel ID (`UC...`). */
    unique_id?: string | null;
    /** The channel's name. */
    nickname?: string | null;
  };
}

export interface LiveTranscriptionSessionJSON {
  id: string;
  platform?: LiveTranscriptionPlatform;
  status: LiveTranscriptionStatus;
  end_reason?: LiveTranscriptionEndReason | null;
  error?: LiveTranscriptionError | null;
  room?: LiveTranscriptionRoom;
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

/** The JSON of a TikTok session: {@link LiveTranscriptionSessionJSON}. */
export type TikTokLiveTranscriptionSessionJSON = LiveTranscriptionSessionJSON;

/**
 * A real-time transcription session on one LIVE, TikTok or YouTube. The SDK returns the class of
 * the platform: {@link TikTokLiveTranscriptionSession} or {@link YouTubeLiveTranscriptionSession}.
 */
export class LiveTranscriptionSession {
  id: string;
  /**
   * `'tiktok'` or `'youtube'`. The API sends it with every session; a session read without it is a
   * TikTok one, the only platform before YouTube.
   */
  platform: LiveTranscriptionPlatform;
  status: LiveTranscriptionStatus;
  /** Why an `ended` session ended. `null` otherwise. */
  end_reason: LiveTranscriptionEndReason | null;
  /** Why a `failed` session failed. `null` otherwise. */
  error: LiveTranscriptionError | null;
  room: LiveTranscriptionRoom;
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

  constructor(data: LiveTranscriptionSessionJSON) {
    this.id = data.id;
    this.platform = data.platform ?? 'tiktok';
    this.status = data.status;
    this.end_reason = data.end_reason ?? null;
    this.error = data.error ?? null;
    // The room is kept as the API sent it: a TikTok room `id` is a string and must stay one.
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

  static fromJSON(json: LiveTranscriptionSessionJSON): LiveTranscriptionSession {
    return new LiveTranscriptionSession(json);
  }
}

/** A real-time transcription session on one TikTok LIVE room. */
export class TikTokLiveTranscriptionSession extends LiveTranscriptionSession {
  declare room: TikTokLiveTranscriptionRoom;

  static fromJSON(json: LiveTranscriptionSessionJSON): TikTokLiveTranscriptionSession {
    return new TikTokLiveTranscriptionSession(json);
  }
}

/**
 * A real-time transcription session on one YouTube live. Its `room` is the live video: `id` the
 * video ID, `url` its watch URL, `author.unique_id` the channel ID and `author.nickname` the
 * channel's name.
 */
export class YouTubeLiveTranscriptionSession extends LiveTranscriptionSession {
  declare room: YouTubeLiveTranscriptionRoom;

  constructor(data: LiveTranscriptionSessionJSON) {
    super({ ...data, platform: data.platform ?? 'youtube' });
  }

  static fromJSON(json: LiveTranscriptionSessionJSON): YouTubeLiveTranscriptionSession {
    return new YouTubeLiveTranscriptionSession(json);
  }
}

// --- The sentences ---

export interface LiveTranscriptSegmentJSON {
  seq: number;
  start: number;
  end: number;
  text: string;
  language?: string | null;
  speaker?: string | null;
  timestamp?: string | null;
}

/** The JSON of a TikTok sentence: {@link LiveTranscriptSegmentJSON}. */
export type TikTokLiveTranscriptSegmentJSON = LiveTranscriptSegmentJSON;

/** A final sentence of a LIVE transcription, TikTok or YouTube: it will not change. */
export class LiveTranscriptSegment {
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

  constructor(data: LiveTranscriptSegmentJSON) {
    this.seq = data.seq;
    this.start = data.start;
    this.end = data.end;
    this.text = data.text;
    this.language = data.language ?? null;
    this.speaker = data.speaker ?? null;
    this.timestamp = toNullableDate(data.timestamp);
  }

  static fromJSON(json: LiveTranscriptSegmentJSON): LiveTranscriptSegment {
    return new LiveTranscriptSegment(json);
  }
}

/** A final sentence of a TikTok LIVE transcription: it will not change. */
export class TikTokLiveTranscriptSegment extends LiveTranscriptSegment {
  static fromJSON(json: LiveTranscriptSegmentJSON): TikTokLiveTranscriptSegment {
    return new TikTokLiveTranscriptSegment(json);
  }
}

/** The sentence being said, in a session started with `include_partials`. It can still change. */
export interface LiveTranscriptionPartial {
  text: string;
  /** Seconds from the start of the session. */
  start: number;
}

/** The sentence being said in a TikTok session: {@link LiveTranscriptionPartial}. */
export type TikTokLiveTranscriptionPartial = LiveTranscriptionPartial;

// --- Answers ---

export interface LiveTranscriptionStartResultJSON {
  session: LiveTranscriptionSessionJSON;
  events_url?: string;
  check_status_url?: string;
}

/** The JSON of a TikTok start answer: {@link LiveTranscriptionStartResultJSON}. */
export type TikTokLiveTranscriptionStartResultJSON = LiveTranscriptionStartResultJSON;

/** Answer of a start: `startTikTokLiveTranscription` or `startYouTubeLiveTranscription`. */
export interface LiveTranscriptionStartResult<S extends LiveTranscriptionSession = LiveTranscriptionSession> {
  /** The session started, or the running one when your organization already transcribes this LIVE. */
  session: S;
  /** The API path of this session's event stream. */
  events_url?: string;
  /** The API path of the session and its final sentences. */
  check_status_url?: string;
}

/** Answer of `startTikTokLiveTranscription`. */
export type TikTokLiveTranscriptionStartResult = LiveTranscriptionStartResult<TikTokLiveTranscriptionSession>;
/** Answer of `startYouTubeLiveTranscription`. */
export type YouTubeLiveTranscriptionStartResult = LiveTranscriptionStartResult<YouTubeLiveTranscriptionSession>;

export interface LiveTranscriptionPagination {
  after_seq: number;
  /** The `seq` of the last sentence returned: the `after_seq` of the next call. */
  next_after_seq: number;
  /** True when sentences after `next_after_seq` already exist. */
  has_more: boolean;
}

/** The pagination of a TikTok session's sentences: {@link LiveTranscriptionPagination}. */
export type TikTokLiveTranscriptionPagination = LiveTranscriptionPagination;

export interface LiveTranscriptionResultJSON {
  session: LiveTranscriptionSessionJSON;
  segments?: LiveTranscriptSegmentJSON[];
  partial?: LiveTranscriptionPartial | null;
  pagination: LiveTranscriptionPagination;
}

/** The JSON of a TikTok session and its sentences: {@link LiveTranscriptionResultJSON}. */
export type TikTokLiveTranscriptionResultJSON = LiveTranscriptionResultJSON;

/** A session and a page of its final sentences: `getTikTokLiveTranscription` or `getYouTubeLiveTranscription`. */
export interface LiveTranscriptionResult<
  S extends LiveTranscriptionSession = LiveTranscriptionSession,
  G extends LiveTranscriptSegment = LiveTranscriptSegment
> {
  session: S;
  /** Final sentences after `after_seq`, in order. */
  segments: G[];
  /** The sentence being said, for a session started with `include_partials`; `null` between two sentences. */
  partial: LiveTranscriptionPartial | null;
  pagination: LiveTranscriptionPagination;
}

/** Answer of `getTikTokLiveTranscription`: a session and a page of its final sentences. */
export type TikTokLiveTranscriptionResult = LiveTranscriptionResult<TikTokLiveTranscriptionSession, TikTokLiveTranscriptSegment>;
/** Answer of `getYouTubeLiveTranscription`: a session and a page of its final sentences. */
export type YouTubeLiveTranscriptionResult = LiveTranscriptionResult<YouTubeLiveTranscriptionSession>;

function liveTranscriptionResultFromJSON<S extends LiveTranscriptionSession, G extends LiveTranscriptSegment>(
  json: LiveTranscriptionResultJSON,
  session: (json: LiveTranscriptionSessionJSON) => S,
  segment: (json: LiveTranscriptSegmentJSON) => G
): LiveTranscriptionResult<S, G> {
  return {
    session: session(json.session),
    segments: (json.segments ?? []).map((item) => segment(item)),
    partial: json.partial ?? null,
    pagination: json.pagination,
  };
}

export function tiktokLiveTranscriptionResultFromJSON(json: LiveTranscriptionResultJSON): TikTokLiveTranscriptionResult {
  return liveTranscriptionResultFromJSON(json, TikTokLiveTranscriptionSession.fromJSON, TikTokLiveTranscriptSegment.fromJSON);
}

export function youtubeLiveTranscriptionResultFromJSON(json: LiveTranscriptionResultJSON): YouTubeLiveTranscriptionResult {
  return liveTranscriptionResultFromJSON(json, YouTubeLiveTranscriptionSession.fromJSON, LiveTranscriptSegment.fromJSON);
}

// --- The event stream ---

/** Options of `streamTikTokLiveTranscriptionEvents` and `streamYouTubeLiveTranscriptionEvents`. */
export interface LiveTranscriptionStreamOptions {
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

/** Options of `streamTikTokLiveTranscriptionEvents`: {@link LiveTranscriptionStreamOptions}. */
export type TikTokLiveTranscriptionStreamOptions = LiveTranscriptionStreamOptions;

interface LiveEventBase {
  /**
   * The event's number, growing with each event of your organization (TikTok and YouTube share
   * the numbers, so a stream can skip some). `null` on a `partial`, which is not kept and not
   * replayed.
   */
  id: number | null;
  session_id: string;
  /** The platform of the session: each stream carries the sessions of its own platform. */
  platform: LiveTranscriptionPlatform;
}

/** The session starts listening. */
export interface LiveTranscriptionStartedEvent extends LiveEventBase {
  event: 'started';
  data: { status: LiveTranscriptionStatus; started_at: Date | null };
}

/** A sentence is complete: it will not change. */
export interface LiveTranscriptionFinalEvent<G extends LiveTranscriptSegment = LiveTranscriptSegment> extends LiveEventBase {
  event: 'final';
  data: G;
}

/** The sentence being said changed (sessions started with `include_partials`). */
export interface LiveTranscriptionPartialEvent extends LiveEventBase {
  event: 'partial';
  id: null;
  data: LiveTranscriptionPartial;
}

/** The session is over. */
export interface LiveTranscriptionEndedEvent extends LiveEventBase {
  event: 'ended';
  data: {
    status: Extract<LiveTranscriptionStatus, 'ended' | 'failed'>;
    end_reason: LiveTranscriptionEndReason | null;
    error: LiveTranscriptionError | null;
    duration_seconds: number;
    segments_count: number;
    ended_at: Date | null;
  };
}

/**
 * An event of the LIVE transcription stream. Tell them apart with `event`. A YouTube stream
 * (`streamYouTubeLiveTranscriptionEvents`) yields these; a TikTok one yields
 * {@link TikTokLiveTranscriptionEvent}, the same with a `TikTokLiveTranscriptSegment` in `final`.
 */
export type LiveTranscriptionEvent<G extends LiveTranscriptSegment = LiveTranscriptSegment> =
  | LiveTranscriptionStartedEvent
  | LiveTranscriptionFinalEvent<G>
  | LiveTranscriptionPartialEvent
  | LiveTranscriptionEndedEvent;

/** The session starts listening (TikTok). */
export type TikTokLiveTranscriptionStartedEvent = LiveTranscriptionStartedEvent;
/** A sentence is complete: it will not change (TikTok). */
export type TikTokLiveTranscriptionFinalEvent = LiveTranscriptionFinalEvent<TikTokLiveTranscriptSegment>;
/** The sentence being said changed (TikTok, sessions started with `include_partials`). */
export type TikTokLiveTranscriptionPartialEvent = LiveTranscriptionPartialEvent;
/** The session is over (TikTok). */
export type TikTokLiveTranscriptionEndedEvent = LiveTranscriptionEndedEvent;
/** An event of `streamTikTokLiveTranscriptionEvents`. Tell them apart with `event`. */
export type TikTokLiveTranscriptionEvent = LiveTranscriptionEvent<TikTokLiveTranscriptSegment>;

function liveTranscriptionEventFromJSON<G extends LiveTranscriptSegment>(
  platform: LiveTranscriptionPlatform,
  segment: (json: LiveTranscriptSegmentJSON) => G,
  event: string,
  id: number | null,
  json: any
): LiveTranscriptionEvent<G> | undefined {
  if (!json || typeof json !== 'object' || typeof json.session_id !== 'string') return undefined;
  // Every event says its platform; one read without it is from the stream it came on.
  const { session_id, platform: sent, ...rest } = json;
  const from = { session_id, platform: (sent as LiveTranscriptionPlatform | undefined) ?? platform };
  switch (event) {
    case 'started':
      return { event, id, ...from, data: { status: rest.status, started_at: toNullableDate(rest.started_at) } };
    case 'final':
      return { event, id, ...from, data: segment(rest) };
    case 'partial':
      return { event, id: null, ...from, data: { text: rest.text, start: rest.start } };
    case 'ended':
      return {
        event,
        id,
        ...from,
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

/**
 * Build a typed event from one event of a TikTok stream: its name, its id and its JSON object.
 * Returns `undefined` for an event name this version does not know, or one without `session_id`.
 */
export function tiktokLiveTranscriptionEventFromJSON(
  event: string,
  id: number | null,
  json: any
): TikTokLiveTranscriptionEvent | undefined {
  return liveTranscriptionEventFromJSON('tiktok', TikTokLiveTranscriptSegment.fromJSON, event, id, json);
}

/**
 * Build a typed event from one event of a YouTube stream: its name, its id and its JSON object.
 * Returns `undefined` for an event name this version does not know, or one without `session_id`.
 */
export function youtubeLiveTranscriptionEventFromJSON(
  event: string,
  id: number | null,
  json: any
): LiveTranscriptionEvent | undefined {
  return liveTranscriptionEventFromJSON('youtube', LiveTranscriptSegment.fromJSON, event, id, json);
}

// --- Webhook ---

interface LiveWebhookEventBase {
  /** Event id, e.g. `evt_9f2c...`. */
  id: string;
  created_at: string;
  api_version?: string;
}

/** `data` of a `*_live_transcribe.segments` event. `segments` is raw JSON. */
interface LiveSegmentsWebhookData<P extends LiveTranscriptionPlatform> {
  session_id: string;
  platform: P;
  segments: LiveTranscriptSegmentJSON[];
}

/** `data` of a `*_live_transcribe.ended` event. */
interface LiveEndedWebhookData<P extends LiveTranscriptionPlatform> {
  session_id: string;
  platform: P;
  status: Extract<LiveTranscriptionStatus, 'ended' | 'failed'>;
  end_reason?: LiveTranscriptionEndReason | null;
  error?: LiveTranscriptionError | null;
  duration_seconds?: number;
  segments_count?: number;
  ended_at?: string | null;
}

export type TikTokLiveTranscriptionWebhookEventType =
  | 'tiktok_live_transcribe.segments'
  | 'tiktok_live_transcribe.ended';

/**
 * The final sentences since the previous delivery, in order. `data.segments` is raw JSON: parse
 * a sentence with `TikTokLiveTranscriptSegment.fromJSON`.
 */
export interface TikTokLiveTranscriptionSegmentsWebhookEvent extends LiveWebhookEventBase {
  type: 'tiktok_live_transcribe.segments';
  data: LiveSegmentsWebhookData<'tiktok'>;
}

/** Sent once, when the session is over. */
export interface TikTokLiveTranscriptionEndedWebhookEvent extends LiveWebhookEventBase {
  type: 'tiktok_live_transcribe.ended';
  data: LiveEndedWebhookData<'tiktok'>;
}

/**
 * The JSON body POSTed to the `webhook_url` of a TikTok LIVE transcription session. Signed like
 * every webhook; the `x-vidnavigator-task-id` header holds the session id. Verify and parse it
 * with `constructWebhookEvent<TikTokLiveTranscriptionWebhookEvent>(...)`.
 */
export type TikTokLiveTranscriptionWebhookEvent =
  | TikTokLiveTranscriptionSegmentsWebhookEvent
  | TikTokLiveTranscriptionEndedWebhookEvent;

export type YouTubeLiveTranscriptionWebhookEventType =
  | 'youtube_live_transcribe.segments'
  | 'youtube_live_transcribe.ended';

/**
 * The final sentences since the previous delivery, in order. `data.segments` is raw JSON: parse
 * a sentence with `LiveTranscriptSegment.fromJSON`.
 */
export interface YouTubeLiveTranscriptionSegmentsWebhookEvent extends LiveWebhookEventBase {
  type: 'youtube_live_transcribe.segments';
  data: LiveSegmentsWebhookData<'youtube'>;
}

/** Sent once, when the session is over. */
export interface YouTubeLiveTranscriptionEndedWebhookEvent extends LiveWebhookEventBase {
  type: 'youtube_live_transcribe.ended';
  data: LiveEndedWebhookData<'youtube'>;
}

/**
 * The JSON body POSTed to the `webhook_url` of a YouTube LIVE transcription session. Signed like
 * every webhook; the `x-vidnavigator-task-id` header holds the session id. Verify and parse it
 * with `constructWebhookEvent<YouTubeLiveTranscriptionWebhookEvent>(...)`.
 */
export type YouTubeLiveTranscriptionWebhookEvent =
  | YouTubeLiveTranscriptionSegmentsWebhookEvent
  | YouTubeLiveTranscriptionEndedWebhookEvent;

/**
 * The JSON body POSTed to the `webhook_url` of a LIVE transcription session, TikTok or YouTube:
 * tell them apart with `type` (or `data.platform`).
 */
export type LiveTranscriptionWebhookEvent = TikTokLiveTranscriptionWebhookEvent | YouTubeLiveTranscriptionWebhookEvent;
