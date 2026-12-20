import { UsageBlock } from './Usage';

// --- YouTube lists without AI: search results and a channel's videos ---

export interface YouTubeListedVideoJSON {
  id: string;
  title?: string;
  url: string;
  thumbnail?: string;
  description?: string;
  duration?: number;
  views?: number;
  live_viewers?: number;
  published_text?: string;
  published_at?: string;
  channel?: string;
  channel_id?: string;
  channel_url?: string;
  is_short: boolean;
  is_live: boolean;
  is_upcoming: boolean;
}

export interface YouTubeAnalyzedVideoJSON extends YouTubeListedVideoJSON {
  likes?: number;
  published_date?: string;
  relevance_score?: number;
  transcript_summary?: string;
  people?: string[];
  places?: string[];
  key_subjects?: string[];
  timestamp?: number;
  relevant_text?: string;
  query_relevance?: string;
}

export interface YouTubeChannelJSON {
  id: string;
  title?: string;
  handle?: string;
  url?: string;
  thumbnail?: string;
  subscriber_count?: number;
  video_count?: number;
}

/** Copy the fields the API sent: a field it left out stays absent on the model, never `null`. */
function copyPresent<T extends object>(target: T, source: object, keys: ReadonlyArray<keyof T & string>): void {
  const from = source as Record<string, unknown>;
  for (const key of keys) {
    if (from[key] !== undefined && from[key] !== null) {
      (target as Record<string, unknown>)[key] = from[key];
    }
  }
}

/**
 * A video as YouTube lists it, in search results (`searchYouTube()` without `analyze`,
 * `listYouTubeSearch()`, `listYouTubeLive()`) or on a channel's page (`listYouTubeChannelVideos()`):
 * no AI analysis, no transcript. A field YouTube does not show for a video is absent.
 */
export class YouTubeListedVideo {
  /** YouTube video ID. */
  id: string;
  title?: string;
  /** `https://www.youtube.com/watch?v=...` */
  url: string;
  thumbnail?: string;
  /** The excerpt of the description that YouTube shows in search results. Search results only. */
  description?: string;
  /** Length in seconds. Absent for a Short found by a search, a live broadcast and an upcoming one. */
  duration?: number;
  /**
   * View count as YouTube displays it: exact below 1,000, rounded above (`3.8M views` gives
   * `3800000`). Absent for a live broadcast and an upcoming one.
   */
  views?: number;
  /** For a live broadcast: the people watching now. */
  live_viewers?: number;
  /**
   * When the video was published, as YouTube writes it, in English and relative to now:
   * `'12 minutes ago'`, `'3 days ago'`, `'Streamed 2 hours ago'`. `getTranscript`, or
   * `searchYouTube()` with `analyze: true` (`published_date`), gives the exact day of a video.
   * Absent for a broadcast found by `listYouTubeLive()`.
   */
  published_text?: string;
  /**
   * When the video was published, as an ISO 8601 date-time in UTC (`'2026-12-17T21:14:00Z'`),
   * worked out from `published_text` at the time of the answer: off by up to one unit of that text
   * (an hour for `'3 hours ago'`, a year for `'2 years ago'`). Absent when YouTube writes no age
   * (a live broadcast, an upcoming one).
   */
  published_at?: string;
  /** Channel name. Absent for a Short found by a search. */
  channel?: string;
  channel_id?: string;
  channel_url?: string;
  /** A Short (vertical video of at most 3 minutes). */
  is_short: boolean;
  /** Broadcasting live now. */
  is_live: boolean;
  /** A scheduled live broadcast or premiere that has not started. */
  is_upcoming: boolean;

  constructor(data: YouTubeListedVideoJSON) {
    this.id = data.id;
    this.url = data.url;
    copyPresent<YouTubeListedVideo>(this, data, [
      'title',
      'thumbnail',
      'description',
      'duration',
      'views',
      'live_viewers',
      'published_text',
      'published_at',
      'channel',
      'channel_id',
      'channel_url',
    ]);
    this.is_short = data.is_short === true;
    this.is_live = data.is_live === true;
    this.is_upcoming = data.is_upcoming === true;
  }

  static fromJSON(json: YouTubeListedVideoJSON): YouTubeListedVideo {
    return new YouTubeListedVideo(json);
  }
}

/**
 * A video of `searchYouTube()` with `analyze: true`: the {@link YouTubeListedVideo} the search
 * found, with what the video's own page gives (`likes`, `published_date`) and the analysis of what
 * it says against the query. A field that could not be read is absent, never `null`; a video the
 * analysis did not reach (credits ran out mid-analysis) has the listed fields only.
 */
export class YouTubeAnalyzedVideo extends YouTubeListedVideo {
  /** Like count. */
  likes?: number;
  /** The day the video was published, as its page gives it: `'2026-12-17'`. */
  published_date?: string;
  /** How well the video answers the query, from 0 to 1. */
  relevance_score?: number;
  /** What the video says, in a few sentences. */
  transcript_summary?: string;
  /** The people mentioned, by name: `['Sam Altman']`. */
  people?: string[];
  /** The places mentioned, by name: `['San Francisco']`. */
  places?: string[];
  /** The main subjects, in a few words each: `['AI regulation', 'Model pricing']`. */
  key_subjects?: string[];
  /** Where the best moment for the query starts, in seconds. */
  timestamp?: number;
  /** What is said at that moment. */
  relevant_text?: string;
  /** How the video answers the query. */
  query_relevance?: string;

  constructor(data: YouTubeAnalyzedVideoJSON) {
    super(data);
    copyPresent<YouTubeAnalyzedVideo>(this, data, [
      'likes',
      'published_date',
      'relevance_score',
      'transcript_summary',
      'people',
      'places',
      'key_subjects',
      'timestamp',
      'relevant_text',
      'query_relevance',
    ]);
  }

  static fromJSON(json: YouTubeAnalyzedVideoJSON): YouTubeAnalyzedVideo {
    return new YouTubeAnalyzedVideo(json);
  }
}

/** A YouTube channel, as its page shows it. A field the page does not show is absent. */
export class YouTubeChannel {
  /** Channel ID (`UC...`). */
  id: string;
  title?: string;
  /** `'@FRANCE24'` */
  handle?: string;
  url?: string;
  /** The channel's avatar. */
  thumbnail?: string;
  /** As YouTube displays it, rounded above 1,000 (`8.8M subscribers` gives `8800000`). */
  subscriber_count?: number;
  /** As YouTube displays it, rounded above 1,000. */
  video_count?: number;

  constructor(data: YouTubeChannelJSON) {
    this.id = data.id;
    copyPresent<YouTubeChannel>(this, data, ['title', 'handle', 'url', 'thumbnail', 'subscriber_count', 'video_count']);
  }

  static fromJSON(json: YouTubeChannelJSON): YouTubeChannel {
    return new YouTubeChannel(json);
  }
}

// --- One YouTube live: getYouTubeLiveInfo() ---

/** Exactly one of `video_id`, `url` or `channel`. */
export interface YouTubeLiveInfoRequest {
  /** The ID of a YouTube live, e.g. the `id` of a `listYouTubeLive()` result. */
  video_id?: string;
  /**
   * The live's URL (`https://www.youtube.com/watch?v=<id>`, `https://youtu.be/<id>`,
   * `https://www.youtube.com/live/<id>`), or a channel URL (`https://www.youtube.com/@handle`,
   * `https://www.youtube.com/@handle/live`, `https://www.youtube.com/channel/UC...`): its live.
   */
  url?: string;
  /**
   * A YouTube channel, by `@handle`, channel URL or channel ID (`UC...`): the live it broadcasts
   * now, or the one it has scheduled.
   */
  channel?: string;
  /**
   * Also return the latest chat messages (newest first) and the pinned message. The call costs the
   * same with or without them. Default `false`.
   */
  include_comments?: boolean;
  /** At most this many messages with `include_comments`, 1-100 (default 100). */
  comments_limit?: number;
  /** Add the `usage` block to the result. */
  include_usage?: boolean;
}

/**
 * `live`: on air now. `upcoming`: scheduled, not started yet. `ended`: the broadcast is over (its
 * video stays online).
 */
export type YouTubeLiveStatus = 'live' | 'upcoming' | 'ended';

/**
 * `text`: a chat message. `super_chat` and `super_sticker`: paid messages. `membership`: a new
 * member or a membership milestone.
 */
export type YouTubeLiveCommentType = 'text' | 'super_chat' | 'super_sticker' | 'membership';

/** The author's badges in a live's chat: the channel's owner, a moderator, a paying member, a verified channel. */
export type YouTubeLiveCommentBadge = 'owner' | 'moderator' | 'member' | 'verified';

export interface YouTubeLiveJSON {
  id: string;
  url: string;
  title?: string | null;
  description?: string | null;
  thumbnail?: string | null;
  status: YouTubeLiveStatus;
  is_live: boolean;
  viewers?: number | null;
  views?: number | null;
  likes?: number | null;
  date_text?: string | null;
  channel?: string | null;
  channel_id?: string | null;
  channel_url?: string | null;
  channel_subscribers?: number | null;
  channel_verified: boolean;
  chat_enabled: boolean;
}

/** A YouTube live, as its watch page shows it (`getYouTubeLiveInfo()`). What YouTube does not show is `null`. */
export class YouTubeLive {
  /** YouTube video ID of the live. */
  id: string;
  /** `https://www.youtube.com/watch?v=...` */
  url: string;
  title: string | null;
  /** The live's description, in full. */
  description: string | null;
  thumbnail: string | null;
  /** `'live'`, `'upcoming'` or `'ended'`. */
  status: YouTubeLiveStatus;
  /** On air now (`status` is `'live'`). */
  is_live: boolean;
  /** People watching now, as YouTube counts them. Only while the live is on air; `null` otherwise. */
  viewers: number | null;
  /** Total views of a live that has ended. `null` while it is on air or scheduled. */
  views: number | null;
  /** `null` when the channel hides its likes. */
  likes: number | null;
  /**
   * YouTube's own date line, in English: `'Started streaming 5 hours ago'`,
   * `'Scheduled for Dec 10, 2026'`, `'Streamed live on Dec 7, 2026'`. The exact start time is not given.
   */
  date_text: string | null;
  /** Channel name. */
  channel: string | null;
  channel_id: string | null;
  channel_url: string | null;
  /** As YouTube displays it, rounded above 1,000 (`59.1K subscribers` gives `59100`). `null` when the channel hides it. */
  channel_subscribers: number | null;
  /** The channel has YouTube's verified badge. */
  channel_verified: boolean;
  /** The live chat is open. `false` when the channel turned it off, and for a live that has ended. */
  chat_enabled: boolean;

  constructor(data: YouTubeLiveJSON) {
    this.id = data.id;
    this.url = data.url;
    this.title = data.title ?? null;
    this.description = data.description ?? null;
    this.thumbnail = data.thumbnail ?? null;
    this.status = data.status;
    this.is_live = data.is_live === true;
    this.viewers = data.viewers ?? null;
    this.views = data.views ?? null;
    this.likes = data.likes ?? null;
    this.date_text = data.date_text ?? null;
    this.channel = data.channel ?? null;
    this.channel_id = data.channel_id ?? null;
    this.channel_url = data.channel_url ?? null;
    this.channel_subscribers = data.channel_subscribers ?? null;
    this.channel_verified = data.channel_verified === true;
    this.chat_enabled = data.chat_enabled === true;
  }

  static fromJSON(json: YouTubeLiveJSON): YouTubeLive {
    return new YouTubeLive(json);
  }
}

export interface YouTubeLiveCommentJSON {
  id?: string;
  author?: string | null;
  author_channel_id?: string | null;
  text?: string;
  created_at?: string | null;
  type?: YouTubeLiveCommentType;
  amount?: string | null;
  badges?: YouTubeLiveCommentBadge[] | null;
}

/** A message posted in a YouTube live's chat. */
export interface YouTubeLiveComment {
  id?: string;
  /** The author's name as the chat shows it, usually their @handle. */
  author?: string | null;
  /** The author's channel ID. */
  author_channel_id?: string | null;
  /**
   * The message. Emoji are written as themselves, a channel's own emoji as its shortcut
   * (`:_name:`). For a Super Sticker, the sticker's description; for a membership message, the
   * member's message, or YouTube's welcome line.
   */
  text?: string;
  /** When the message was posted. */
  created_at: Date | null;
  type?: YouTubeLiveCommentType;
  /**
   * What a Super Chat or Super Sticker paid, as YouTube writes it, with its currency (`'$5.00'`).
   * `null` for the other messages.
   */
  amount?: string | null;
  /** The author's badges in this chat; empty when there is none. */
  badges: YouTubeLiveCommentBadge[];
}

/** The message pinned at the top of a YouTube live's chat. */
export interface YouTubeLivePinnedComment {
  author?: string | null;
  text?: string;
}

export interface YouTubeLiveInfoResultJSON {
  live: YouTubeLiveJSON;
  comments?: YouTubeLiveCommentJSON[];
  pinned_comment?: YouTubeLivePinnedComment | null;
}

export interface YouTubeLiveInfoResult {
  live: YouTubeLive;
  /**
   * Latest chat messages, newest first (YouTube keeps only about the last 70 available here).
   * Only with `include_comments`; empty for a live that has ended or whose chat is off.
   */
  comments?: YouTubeLiveComment[];
  /** The pinned message, or `null`. Only with `include_comments`. */
  pinned_comment?: YouTubeLivePinnedComment | null;
  /** Present when called with `include_usage: true`. */
  usage?: UsageBlock;
}

function liveCommentDate(value: string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function youtubeLiveInfoResultFromJSON(json: YouTubeLiveInfoResultJSON): YouTubeLiveInfoResult {
  const result: YouTubeLiveInfoResult = { live: YouTubeLive.fromJSON(json.live) };
  if (json.comments !== undefined) {
    result.comments = (json.comments ?? []).map((comment) => ({
      ...comment,
      created_at: liveCommentDate(comment.created_at),
      badges: comment.badges ?? [],
    }));
  }
  if (json.pinned_comment !== undefined) {
    result.pinned_comment = json.pinned_comment
      ? { author: json.pinned_comment.author ?? null, text: json.pinned_comment.text }
      : null;
  }
  return result;
}
