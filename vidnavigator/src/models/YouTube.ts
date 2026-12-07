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
  channel?: string;
  channel_id?: string;
  channel_url?: string;
  is_short: boolean;
  is_live: boolean;
  is_upcoming: boolean;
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
 * A video as YouTube lists it, in search results (`listYouTubeSearch()`, `listYouTubeLive()`) or on
 * a channel's page (`listYouTubeChannelVideos()`): no AI analysis, no transcript. A field YouTube
 * does not show for a video is absent.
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
   * `'12 minutes ago'`, `'3 days ago'`, `'Streamed 2 hours ago'`. `getTranscript` gives the exact
   * date of a video. Absent for a broadcast found by `listYouTubeLive()`.
   */
  published_text?: string;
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
