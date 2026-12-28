// --- LIVE watch in real time: what a TikTok LIVE room or a YouTube live shows ---
//
// Both platforms are served the same way, told apart by `platform`: the same sessions, scenes, event
// stream and webhook. Only the way a LIVE is named at the start is a platform's own. What a session's
// `room` holds, and how its scenes are paged, are those of a LIVE transcription.

import type {
  LiveTranscriptionPagination,
  LiveTranscriptionPlatform,
  LiveTranscriptionRoom,
  LiveTranscriptionStreamOptions,
} from './LiveTranscription';

function toNullableDate(value: string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// --- Starting a session ---

/** The options of a LIVE watch session, the same on TikTok and YouTube. */
export interface LiveWatchOptions {
  /** The session stops by itself once this many minutes were watched. 1 to 1440, default 60. */
  max_duration_minutes?: number;
  /**
   * Where to POST the scenes as they come, and the end of the session
   * ({@link LiveWatchWebhookEvent}). Must be a publicly reachable https URL. The account-level
   * default webhook is not used for LIVE watching.
   */
  webhook_url?: string;
}

/** Start watching a TikTok LIVE: exactly one of `room_id`, `username` or `url`. */
export interface TikTokLiveWatchRequest extends LiveWatchOptions {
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

/** Start watching a YouTube live: exactly one of `video_id`, `url` or `channel`. */
export interface YouTubeLiveWatchRequest extends LiveWatchOptions {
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
 * `starting`: accepted, no picture yet (a few seconds). `watching`: the LIVE is being watched.
 * `ended`: over, see `end_reason`. `failed`: could not go on, see `error`.
 */
export type LiveWatchStatus = 'starting' | 'watching' | 'ended' | 'failed';

/** Why an `ended` session ended. */
export type LiveWatchEndReason =
  | 'live_ended'
  | 'stopped'
  | 'max_duration_reached'
  | 'insufficient_credits'
  /** Nobody followed the session for a while: no event stream open on it, no read of it, no webhook delivering. */
  | 'no_reader'
  | (string & {});

/** Why a `failed` session failed. */
export interface LiveWatchError {
  /**
   * `stream_unavailable`: the picture of the LIVE could not be read. `description_unavailable`: the
   * picture could not be described. `no_capacity`: no place was free to watch the LIVE, or to go on
   * watching it. `internal_error`: an unexpected error.
   */
  code: 'stream_unavailable' | 'description_unavailable' | 'no_capacity' | 'internal_error' | (string & {});
  message?: string;
}

export interface LiveWatchSessionJSON {
  id: string;
  platform: LiveTranscriptionPlatform;
  status: LiveWatchStatus;
  end_reason?: LiveWatchEndReason | null;
  error?: LiveWatchError | null;
  room?: LiveTranscriptionRoom;
  max_duration_minutes?: number;
  created_at?: string | null;
  started_at?: string | null;
  ended_at?: string | null;
  duration_seconds?: number;
  billed_seconds?: number;
  scenes_count?: number;
  stop_requested?: boolean;
}

/** A session that watches one LIVE in real time: a TikTok LIVE room or a YouTube live. */
export class LiveWatchSession {
  id: string;
  /** `'tiktok'` or `'youtube'`. */
  platform: LiveTranscriptionPlatform;
  status: LiveWatchStatus;
  /** Why an `ended` session ended. `null` otherwise. */
  end_reason: LiveWatchEndReason | null;
  /** Why a `failed` session failed. `null` otherwise. */
  error: LiveWatchError | null;
  /** The LIVE being watched: the TikTok room and its streamer, or the YouTube live video and its channel. */
  room: LiveTranscriptionRoom;
  max_duration_minutes?: number;
  created_at: Date | null;
  /** When the session started watching. */
  started_at: Date | null;
  ended_at: Date | null;
  /** Seconds of the LIVE watched so far. */
  duration_seconds: number;
  /** Seconds of the LIVE described so far: `duration_seconds` without the passages that were not described. */
  billed_seconds: number;
  /** Scenes so far: the `seq` of the last one. */
  scenes_count: number;
  /** True once a stop was asked and until the session has ended. */
  stop_requested: boolean;

  constructor(data: LiveWatchSessionJSON) {
    this.id = data.id;
    this.platform = data.platform;
    this.status = data.status;
    this.end_reason = data.end_reason ?? null;
    this.error = data.error ?? null;
    // The room is kept as the API sent it: a TikTok room `id` is a string and must stay one.
    this.room = data.room ?? {};
    this.max_duration_minutes = data.max_duration_minutes;
    this.created_at = toNullableDate(data.created_at);
    this.started_at = toNullableDate(data.started_at);
    this.ended_at = toNullableDate(data.ended_at);
    this.duration_seconds = data.duration_seconds ?? 0;
    this.billed_seconds = data.billed_seconds ?? 0;
    this.scenes_count = data.scenes_count ?? 0;
    this.stop_requested = data.stop_requested ?? false;
  }

  /** True while the session is `starting` or `watching`. */
  get isActive(): boolean {
    return this.status === 'starting' || this.status === 'watching';
  }

  static fromJSON(json: LiveWatchSessionJSON): LiveWatchSession {
    return new LiveWatchSession(json);
  }
}

// --- The scenes ---

export interface LiveSceneJSON {
  seq: number;
  start: number;
  end: number;
  description: string;
  on_screen_text?: string;
  timestamp?: string | null;
}

/** What a LIVE shows between `start` and `end`: it will not change. */
export class LiveScene {
  /** Number of the scene in its session, from 1, without gaps. */
  seq: number;
  /** Start of the scene, in seconds of LIVE watched since the start of the session. */
  start: number;
  /**
   * End of the scene, on the same clock. When the next scene starts later, the picture usually did
   * not change in between.
   */
  end: number;
  /** What is visible: people, setting, action, objects. Not what is said. */
  description: string;
  /** The text readable on screen, verbatim. Empty when there is none. */
  on_screen_text: string;
  /** When the scene started on air, to within a few seconds. */
  timestamp: Date | null;

  constructor(data: LiveSceneJSON) {
    this.seq = data.seq;
    this.start = data.start;
    this.end = data.end;
    this.description = data.description;
    this.on_screen_text = data.on_screen_text ?? '';
    this.timestamp = toNullableDate(data.timestamp);
  }

  static fromJSON(json: LiveSceneJSON): LiveScene {
    return new LiveScene(json);
  }
}

// --- Answers ---

export interface LiveWatchStartResultJSON {
  session: LiveWatchSessionJSON;
  events_url?: string;
  check_status_url?: string;
}

/** Answer of `startTikTokLiveWatch` and `startYouTubeLiveWatch`. */
export interface LiveWatchStartResult {
  /** The session started, or the running one when your organization already watches this LIVE. */
  session: LiveWatchSession;
  /** The API path of this session's event stream. */
  events_url?: string;
  /** The API path of the session and its scenes. */
  check_status_url?: string;
}

export interface LiveWatchResultJSON {
  session: LiveWatchSessionJSON;
  scenes?: LiveSceneJSON[];
  pagination: LiveTranscriptionPagination;
}

/** Answer of `getTikTokLiveWatch` and `getYouTubeLiveWatch`: a session and a page of its scenes. */
export interface LiveWatchResult {
  session: LiveWatchSession;
  /** Scenes after `after_seq`, in order. */
  scenes: LiveScene[];
  /** `next_after_seq` is the `after_seq` of the next call; `has_more` says scenes after it already exist. */
  pagination: LiveTranscriptionPagination;
}

export function liveWatchResultFromJSON(json: LiveWatchResultJSON): LiveWatchResult {
  return {
    session: LiveWatchSession.fromJSON(json.session),
    scenes: (json.scenes ?? []).map((scene) => LiveScene.fromJSON(scene)),
    pagination: json.pagination,
  };
}

// --- The event stream ---

/** Options of `streamTikTokLiveWatchEvents` and `streamYouTubeLiveWatchEvents`: those of a transcription's stream. */
export type LiveWatchStreamOptions = LiveTranscriptionStreamOptions;

interface LiveWatchEventBase {
  /**
   * The event's number, growing with each event of your organization (TikTok and YouTube share
   * the numbers, so a stream can skip some).
   */
  id: number | null;
  session_id: string;
  /** The platform of the session: each stream carries the sessions of its own platform. */
  platform: LiveTranscriptionPlatform;
}

/** The session starts watching. */
export interface LiveWatchStartedEvent extends LiveWatchEventBase {
  event: 'started';
  data: { status: LiveWatchStatus; started_at: Date | null };
}

/** A scene is written: it will not change. */
export interface LiveWatchSceneEvent extends LiveWatchEventBase {
  event: 'scene';
  data: LiveScene;
}

/** The session is over. */
export interface LiveWatchEndedEvent extends LiveWatchEventBase {
  event: 'ended';
  data: {
    status: Extract<LiveWatchStatus, 'ended' | 'failed'>;
    end_reason: LiveWatchEndReason | null;
    error: LiveWatchError | null;
    duration_seconds: number;
    billed_seconds: number;
    scenes_count: number;
    ended_at: Date | null;
  };
}

/** An event of the LIVE watch stream. Tell them apart with `event`. */
export type LiveWatchEvent = LiveWatchStartedEvent | LiveWatchSceneEvent | LiveWatchEndedEvent;

/**
 * Build a typed event from one event of a platform's stream: its name, its id and its JSON object.
 * Returns `undefined` for an event name this version does not know, or one without `session_id`.
 */
export function liveWatchEventFromJSON(
  platform: LiveTranscriptionPlatform,
  event: string,
  id: number | null,
  json: any
): LiveWatchEvent | undefined {
  if (!json || typeof json !== 'object' || typeof json.session_id !== 'string') return undefined;
  // Every event says its platform; one read without it is from the stream it came on.
  const { session_id, platform: sent, ...rest } = json;
  const from = { session_id, platform: (sent as LiveTranscriptionPlatform | undefined) ?? platform };
  switch (event) {
    case 'started':
      return { event, id, ...from, data: { status: rest.status, started_at: toNullableDate(rest.started_at) } };
    case 'scene':
      return { event, id, ...from, data: LiveScene.fromJSON(rest) };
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
          billed_seconds: rest.billed_seconds ?? 0,
          scenes_count: rest.scenes_count ?? 0,
          ended_at: toNullableDate(rest.ended_at),
        },
      };
    default:
      return undefined;
  }
}

// --- Webhook ---

interface LiveWatchWebhookEventBase {
  /** Event id, e.g. `evt_9f2c...`. */
  id: string;
  created_at: string;
  api_version?: string;
}

/** The scenes since the previous delivery, in order. `data.scenes` is raw JSON: parse a scene with `LiveScene.fromJSON`. */
export interface LiveWatchScenesWebhookEvent extends LiveWatchWebhookEventBase {
  type: 'tiktok_live_watch.scenes' | 'youtube_live_watch.scenes';
  data: { session_id: string; platform: LiveTranscriptionPlatform; scenes: LiveSceneJSON[] };
}

/** Sent once, when the session is over. */
export interface LiveWatchEndedWebhookEvent extends LiveWatchWebhookEventBase {
  type: 'tiktok_live_watch.ended' | 'youtube_live_watch.ended';
  data: {
    session_id: string;
    platform: LiveTranscriptionPlatform;
    status: Extract<LiveWatchStatus, 'ended' | 'failed'>;
    end_reason?: LiveWatchEndReason | null;
    error?: LiveWatchError | null;
    duration_seconds?: number;
    billed_seconds?: number;
    scenes_count?: number;
    ended_at?: string | null;
  };
}

/**
 * The JSON body POSTed to the `webhook_url` of a LIVE watch session, TikTok or YouTube: tell them
 * apart with `type` (or `data.platform`). Signed like every webhook; the `x-vidnavigator-task-id`
 * header holds the session id. Verify and parse it with
 * `constructWebhookEvent<LiveWatchWebhookEvent>(...)`.
 */
export type LiveWatchWebhookEvent = LiveWatchScenesWebhookEvent | LiveWatchEndedWebhookEvent;
export type LiveWatchWebhookEventType = LiveWatchWebhookEvent['type'];
