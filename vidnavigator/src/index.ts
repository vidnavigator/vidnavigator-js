import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import {
  VideoInfo,
  VideoInfoJSON,
  TranscriptSegmentJSON,
  TranscriptOutput,
  SpeakersError,
  TranscriptTranslation,
  TranslationError,
  TranslationJSON,
  translationFromJSON,
  transcriptFromJSON,
  FileInfo,
  FileInfoJSON,
  FileSearchResult,
  FileSearchResultJSON,
  UsageData,
  UsageDataJSON,
  Namespace,
  NamespaceJSON,
  NamespaceRef,
  NamespaceRefJSON,
  ExtractionEvidence,
  ExtractionSchema,
  UsageBlock,
  UsageBlockJSON,
  CarouselInfo,
  CarouselInfoJSON,
  CarouselVideoResult,
  CarouselVideoResultJSON,
  TikTokProfileScrapeRequest,
  TikTokProfileScrapeSubmission,
  TikTokProfileScrapeSubmissionJSON,
  TikTokProfileTask,
  TikTokProfileTaskJSON,
  TikTokSearchRequest,
  TikTokSearchSubmission,
  TikTokSearchSubmissionJSON,
  TikTokSearchTask,
  TikTokSearchTaskJSON,
  TikTokLiveSearchRequest,
  TikTokLiveSearchSubmission,
  TikTokLiveSearchSubmissionJSON,
  TikTokLiveSearchTask,
  TikTokLiveSearchTaskJSON,
  TikTokLiveRoomRequest,
  TikTokLiveRoomResult,
  TikTokLiveRoomResultJSON,
  tiktokLiveRoomResultFromJSON,
  LiveTranscriptionSession,
  LiveTranscriptionSessionJSON,
  LiveTranscriptSegment,
  LiveTranscriptionResult,
  LiveTranscriptionResultJSON,
  LiveTranscriptionStreamOptions,
  LiveTranscriptionEvent,
  TikTokLiveTranscriptionRequest,
  TikTokLiveTranscriptionSession,
  TikTokLiveTranscriptSegment,
  TikTokLiveTranscriptionStartResult,
  TikTokLiveTranscriptionResult,
  tiktokLiveTranscriptionResultFromJSON,
  TikTokLiveTranscriptionStreamOptions,
  TikTokLiveTranscriptionEvent,
  tiktokLiveTranscriptionEventFromJSON,
  YouTubeLiveTranscriptionRequest,
  YouTubeLiveTranscriptionSession,
  YouTubeLiveTranscriptionStartResult,
  YouTubeLiveTranscriptionResult,
  youtubeLiveTranscriptionResultFromJSON,
  youtubeLiveTranscriptionEventFromJSON,
  TikTokLiveWatchRequest,
  YouTubeLiveWatchRequest,
  LiveWatchSession,
  LiveWatchSessionJSON,
  LiveWatchStartResult,
  LiveWatchResult,
  LiveWatchResultJSON,
  liveWatchResultFromJSON,
  LiveWatchStreamOptions,
  LiveWatchEvent,
  liveWatchEventFromJSON,
  TweetStatement,
  WatchResult,
  WatchResultJSON,
  WatchTranscriptError,
  VideoScene,
  VideoSceneJSON,
  ScenesError,
  FileScenesStatus,
  AsyncJob,
  AsyncJobJSON,
  AsyncJobAccepted,
  AsyncJobAcceptedJSON,
  TikTokProfilePagination,
  YouTubeListedVideo,
  YouTubeListedVideoJSON,
  YouTubeAnalyzedVideo,
  YouTubeAnalyzedVideoJSON,
  YouTubeChannel,
  YouTubeChannelJSON,
  YouTubeLiveInfoRequest,
  YouTubeLiveInfoResult,
  YouTubeLiveInfoResultJSON,
  youtubeLiveInfoResultFromJSON,
  SnapchatSearchRequest,
  SnapchatSearchResult,
  SnapchatHashtagRequest,
  SnapchatHashtagResult,
  SnapchatTopicRequest,
  SnapchatTopicResult,
  SnapchatTrendingRequest,
  SnapchatTrendingResult,
  SnapchatPlaceRequest,
  SnapchatPlaceResult,
  SnapchatProfileRequest,
  SnapchatProfileResultData,
  SnapchatVideoRequest,
  SnapchatVideoResult,
  SnapchatVideoJSON,
  SnapchatProfileResult,
  SnapchatPlace,
  SnapchatPlaceSnapJSON,
  SnapchatProfile,
  SnapchatStoryJSON,
  snapchatVideoFromJSON,
  snapchatVideosFromJSON,
  snapchatPlaceSnapFromJSON,
  snapchatStoryFromJSON,
  FacebookSearchRequest,
  FacebookSearchResult,
  FacebookPostsRequest,
  FacebookPostsResult,
  FacebookPostRequest,
  FacebookPostResult,
  FacebookCommentsRequest,
  FacebookCommentsResult,
  FacebookPostJSON,
  FacebookCommentJSON,
  facebookPostFromJSON,
  facebookPostsFromJSON,
  facebookCommentFromJSON,
  InstagramSearchRequest,
  InstagramSearchResult,
  InstagramProfileRequest,
  InstagramProfileLookupResult,
  InstagramProfile,
  InstagramProfileListRequest,
  InstagramPostsResult,
  InstagramReelsResult,
  InstagramPostRequest,
  InstagramPostResult,
  InstagramCommentsRequest,
  InstagramCommentsResult,
  InstagramPostJSON,
  InstagramCommentJSON,
  instagramPostFromJSON,
  instagramPostsFromJSON,
  instagramCommentFromJSON,
} from './models';
import { VidNavigatorError, PaymentRequiredError } from './errors';
import { buildApiError } from './http';
import { FetchLike, streamServerSentEvents } from './sse';
import { Job, JobInfo, JobOperation, PollableTask, PollOptions, RunOptions, SubmitOptions } from './jobs';

export * from './models';
export * from './errors';
export * from './webhooks';
export { Job } from './jobs';
export type { FetchLike, FetchLikeResponse, FetchLikeReader } from './sse';
export type { TaskStatus, PollableTask, PollOptions, JobOperation, SubmitOptions, RunOptions, JobInfo } from './jobs';

/** SDK version (keep in sync with package.json) */
export const SDK_VERSION = '5.7.0';

/**
 * A LIVE room, and the start of a LIVE transcription or watch (TikTok or YouTube), usually answer in 1-5 s,
 * up to ~30 s when the API has to open a TikTok or YouTube page, and two minutes at worst. A
 * shorter configured axios timeout is raised to this for those calls only.
 */
const LIVE_ROOM_TIMEOUT_MS = 120_000;

/**
 * A YouTube list (a search, a live search, or up to 300 videos of a channel) reads several YouTube
 * pages, and the API answers within a minute at worst. A shorter configured axios timeout is raised
 * to this for those calls only, and for the search with analysis, which lists first.
 */
const YOUTUBE_LIST_TIMEOUT_MS = 60_000;

/**
 * A Facebook call answers in one request: a few seconds for one post, up to about a minute for 100
 * posts. A shorter configured axios timeout is raised to this for those calls only.
 */
const FACEBOOK_TIMEOUT_MS = 120_000;

/** An Instagram call answers in one request. A shorter configured axios timeout is raised to this for those calls only. */
const INSTAGRAM_TIMEOUT_MS = 90_000;

//region --- Interfaces ---
export interface SDKConfig {
  apiKey: string;
  baseURL?: string;
  axiosConfig?: AxiosRequestConfig;
  /**
   * The `fetch` that reads the LIVE transcription and LIVE watch event streams, the only calls that
   * do not go through axios. Default: the global `fetch` (Node.js 18+, browsers). Pass your own to route the
   * stream through a proxy, or on a runtime without a global `fetch`.
   */
  fetch?: FetchLike;
}

interface ApiSuccessResponse<T> {
  status: 'success';
  data: T;
  usage?: UsageBlockJSON;
}

export type TranscriptRequestPayload = {
  video_url: string;
  language?: string;
  metadata_only?: boolean;
  fallback_to_metadata?: boolean;
  transcript_text?: boolean;
  /**
   * Also return the transcript in this language, in `translation`: a 2-letter code, such as `'fr'`.
   * `transcript` stays in the language of the video. Ignored with `metadata_only: true`.
   */
  translate_to?: string;
  include_usage?: boolean;
};

export type TranscribeVideoPayload = {
  video_url: string;
  transcript_text?: boolean;
  all_videos?: boolean;
  /**
   * Add a `speaker` label (`'A'`, `'B'`, ...) to each segment. The labels tell the voices of the
   * video apart; they do not identify people. With `transcript_text`, the text has one line per
   * speaker turn, each starting with its label (`A: ...`). Default `false`.
   */
  include_speakers?: boolean;
  /**
   * Also return the transcript in this language, in `translation`: a 2-letter code, such as `'fr'`.
   * `transcript` stays in the language of the video.
   */
  translate_to?: string;
  include_usage?: boolean;
} & WebhookOption;

/**
 * Where to POST a notification when an async job finishes. Overrides the account-level default
 * configured in Studio → API; pass an empty string to opt this job out of that default.
 * Must be a publicly reachable https URL. This is a pass-through: polling always works either way.
 */
export type WebhookOption = { webhook_url?: string };

/** Input for {@link VidNavigatorClient.transcribe}. A plain string is treated as `video_url`. */
export type TranscribeInput = {
  video_url: string;
  transcript_text?: boolean;
  /** Instagram carousel posts only: transcribe every video in the post. */
  all_videos?: boolean;
  /**
   * Add a `speaker` label (`'A'`, `'B'`, ...) to each segment. The labels tell the voices of the
   * video apart; they do not identify people. With `transcript_text`, the text has one line per
   * speaker turn, each starting with its label (`A: ...`). Default `false`.
   */
  include_speakers?: boolean;
  /**
   * Also return the transcript in this language, in `translation`: a 2-letter code, such as `'fr'`.
   * `transcript` stays in the language of the video.
   */
  translate_to?: string;
} & WebhookOption;

/** Input for {@link VidNavigatorClient.watch}. A plain string is treated as `video_url`. */
export type WatchInput = {
  /** `?img_index=N` selects one video of an Instagram carousel or a Snapchat highlight. */
  video_url: string;
  /** Default true. `false` returns the scenes only: the result has no `transcript`. */
  include_transcript?: boolean;
  /** Return the transcript as a single string instead of segments. */
  transcript_text?: boolean;
  /**
   * Add a `speaker` label (`'A'`, `'B'`, ...) to each segment of the transcript. The labels tell the
   * voices of the video apart; they do not identify people. The transcript then always comes from
   * speech-to-text, even when the video has captions. With `transcript_text`, the text has one line
   * per speaker turn, each starting with its label (`A: ...`). Ignored with
   * `include_transcript: false`. Default `false`.
   */
  include_speakers?: boolean;
} & WebhookOption;

/** Payload of {@link VidNavigatorClient.watchVideo}: a {@link WatchInput} with `include_usage`. */
export type WatchVideoPayload = WatchInput & { include_usage?: boolean };

/**
 * Input for {@link VidNavigatorClient.extractVideo}: a JSON Schema `schema`, or a JSON/YAML
 * `schemaFilePath`, or neither with `what_to_extract`: the schema is then written from that text
 * and comes back as `schema` on the result.
 */
export type ExtractVideoInput =
  | ({
      video_url: string;
      /** The fields to extract, as a standard JSON Schema. Optional when `what_to_extract` is given. */
      schema?: ExtractionSchema;
      /** What to extract, in plain words. Guides the extraction, or alone, writes the schema. */
      what_to_extract?: string;
      /** Speech-to-text the audio when no platform transcript exists. Default true. */
      transcribe?: boolean;
      /**
       * Default false. `true` also reads what the video shows: the fields are extracted from the
       * transcript and the scenes together, and the result has `frames_analyzed`.
       */
      include_scenes?: boolean;
      /**
       * Default true. `false`, with `include_scenes: true`, extracts from what is shown alone: what is
       * said is neither fetched nor transcribed.
       */
      include_transcript?: boolean;
    } & WebhookOption)
  | ({
      video_url: string;
      /** Path to a JSON or YAML schema file (sent as multipart form-data). */
      schemaFilePath: string;
      what_to_extract?: string;
      transcribe?: boolean;
      include_scenes?: boolean;
      include_transcript?: boolean;
    } & WebhookOption);

/** Input for {@link VidNavigatorClient.tweetStatement}. A plain string is treated as `tweet_id`. */
export type TweetStatementInput = {
  tweet_id: string;
  /**
   * Default false. `true` also reads what the post's video and the quoted post's video show (their
   * scenes, with the text readable on screen) and uses it with their transcripts. The result then
   * has `frames_analyzed`, and `scenes_error` when a video's picture could not be read.
   */
  include_scenes?: boolean;
} & WebhookOption;

export type TranscriptResult = {
  video_info: VideoInfo;
  transcript: TranscriptOutput;
  /**
   * Present only with `translate_to`, when something is said in the video: the transcript in that
   * language. Absent when it could not be translated: see `translation_error`.
   */
  translation?: TranscriptTranslation;
  /** Present only with `translate_to`, when the transcript could not be translated: why. */
  translation_error?: TranslationError;
  usage?: UsageBlock;
};

export type TranscribeVideoSingleResult = {
  video_info: VideoInfo;
  transcript: TranscriptOutput;
  /** Present when `transcript` is empty: the video has no sound, or nothing is said in it. */
  transcript_error?: WatchTranscriptError;
  /**
   * Present only with `include_speakers`, when the speakers of the video could not be told apart:
   * `transcript` then comes without `speaker` labels.
   */
  speakers_error?: SpeakersError;
  /**
   * Present only with `translate_to`, when something is said in the video: the transcript in that
   * language. Absent when it could not be translated: see `translation_error`.
   */
  translation?: TranscriptTranslation;
  /** Present only with `translate_to`, when the transcript could not be translated: why. */
  translation_error?: TranslationError;
  usage?: UsageBlock;
};

export type TranscribeVideoCarouselResult = {
  carousel_info: CarouselInfo;
  videos: CarouselVideoResult[];
  usage?: UsageBlock;
};

export type TranscribeVideoResult = TranscribeVideoSingleResult | TranscribeVideoCarouselResult;

/** Snapshot of a transcription task. `result` has the same shape as {@link VidNavigatorClient.transcribe}'s return value. */
export type TranscribeAsyncJob = AsyncJob<TranscribeVideoResult>;

/** Snapshot of a watch task. `result` is a {@link WatchResult}. */
export type WatchAsyncJob = AsyncJob<WatchResult>;

/** Snapshot of an extraction task. `result` is the extracted object, shaped like your schema. */
export type ExtractVideoAsyncJob = AsyncJob<Record<string, unknown>>;

/** Snapshot of a tweet claim analysis task. `result` is a {@link TweetStatement}. */
export type TweetStatementAsyncJob = AsyncJob<TweetStatement>;

export type TranscribeJob = Job<TranscribeAsyncJob, TranscribeVideoResult>;

/** Input that always yields a single-video result (the carousel shape needs `all_videos: true`). */
type SingleTranscribeInput = string | (TranscribeInput & { all_videos?: false });

/**
 * {@link JobOperation} for transcription, typed so that a plain URL (or `all_videos` left off)
 * resolves to {@link TranscribeVideoSingleResult}.
 */
export interface TranscribeOperation extends JobOperation<string | TranscribeInput, TranscribeAsyncJob, TranscribeVideoResult> {
  (input: SingleTranscribeInput, options?: RunOptions<TranscribeAsyncJob>): Promise<TranscribeVideoSingleResult>;
  (input: string | TranscribeInput, options?: RunOptions<TranscribeAsyncJob>): Promise<TranscribeVideoResult>;
  submit(input: SingleTranscribeInput, options?: SubmitOptions): Promise<Job<TranscribeAsyncJob, TranscribeVideoSingleResult>>;
  submit(input: string | TranscribeInput, options?: SubmitOptions): Promise<Job<TranscribeAsyncJob, TranscribeVideoResult>>;
}
export type WatchJob = Job<WatchAsyncJob, WatchResult>;
export type ExtractVideoJob = Job<ExtractVideoAsyncJob, ExtractDataResult>;
export type TweetStatementJob = Job<TweetStatementAsyncJob, TweetStatement>;
/** `result()` resolves to the completed task with **all** pages of `videos` collected. */
export type TikTokProfileJob = Job<TikTokProfileTask, TikTokProfileTask>;
/** `result()` resolves to the completed task with **all** pages of `results` collected. */
export type TikTokSearchJob = Job<TikTokSearchTask, TikTokSearchTask>;
/** `result()` resolves to the completed task with **all** pages of rooms collected. */
export type TikTokLiveSearchJob = Job<TikTokLiveSearchTask, TikTokLiveSearchTask>;

export type UploadFileSuccessResult = {
  status: 'success';
  file_id: string;
  file_name: string;
  /** When it is `failed`, `file_info.error_message` says why. */
  file_status: 'processing' | 'completed' | 'failed' | 'cancelled';
  message: string;
  file_info: FileInfo;
};

export type UploadFileAcceptedResult = {
  status: 'accepted';
  file_id: string;
  file_name: string;
  file_status: 'processing';
  message: string;
  note?: string;
  file_info?: FileInfo;
};

export type UploadFileResult = UploadFileSuccessResult | UploadFileAcceptedResult;

/** Answer of {@link VidNavigatorClient.watchFile}. */
export type WatchFileResult = {
  file_id: string;
  /** `processing`: the analysis was started, or is already running. `completed`: the scenes are already there. */
  scenes_status: Extract<FileScenesStatus, 'processing' | 'completed'>;
  message: string;
};

/** Answer of {@link VidNavigatorClient.getFile}. */
export type GetFileResult = {
  file_info: FileInfo;
  /** Present once the file is `completed`; empty when it has no sound, or nothing is said in it. */
  transcript?: TranscriptOutput;
  /** Present when the file is `completed` and `transcript` is empty: why. */
  transcript_error?: WatchTranscriptError;
  /**
   * Present only on a file uploaded with `include_speakers`, or from the web app, when its speakers
   * could not be told apart: `transcript` then comes without `speaker` labels.
   */
  speakers_error?: SpeakersError;
  /** What the file shows, in chronological order. Present once `file_info.scenes_status` is `completed`. */
  scenes?: VideoScene[];
};

export interface ExtractDataResult {
  data: Record<string, unknown>;
  /** When the request had no schema: the schema written from `what_to_extract`, to pass as `schema` next time. */
  schema?: ExtractionSchema;
  /** For each field of `data` that has a value, the moments of the video it comes from. */
  evidence?: ExtractionEvidence;
  video_info?: VideoInfo;
  file_info?: FileInfo;
  /** With `include_scenes: true`: number of frames that were analyzed to produce the scenes. */
  frames_analyzed?: number;
  /** With `include_scenes: true`, when the picture could not be read: the fields were extracted from the transcript alone. */
  scenes_error?: ScenesError;
  /** With `include_scenes: true`, when there is no transcript: the fields were extracted from the scenes alone. */
  transcript_error?: WatchTranscriptError;
  usage?: UsageBlock;
}

/**
 * Order of YouTube's search results: YouTube's order (`relevance`) or most viewed first
 * (`popularity`). With {@link VidNavigatorClient.searchYouTube} and `analyze: true`: the best
 * matches first (`relevance`), or the videos that answer the query, most viewed first
 * (`popularity`).
 */
export type YouTubeListFocus = 'relevance' | 'popularity';

/**
 * What the analysis looks for in each video, with `analyze: true`: `standard` (the default) the
 * moment that best answers the query; `support` or `oppose` a moment that backs or contradicts
 * the query read as a statement; `example`, `explain` or `illustrate` a moment that gives an
 * example of it, explains it or illustrates it.
 */
export type YouTubeSearchPurpose = 'standard' | 'support' | 'oppose' | 'illustrate' | 'example' | 'explain';

/**
 * The parameters of {@link VidNavigatorClient.searchYouTube} with `analyze: true`
 * ({@link SearchYouTubeAIPayload}): exactly those of the search without analysis
 * ({@link ListYouTubeSearchPayload}: `query` or `cursor`, `max_results`, `focus`, `upload_date`,
 * `type`, `length`, `features`, `include_shorts`, `country`, `include_usage`), and `purpose`.
 * `max_results` is then also capped by your plan's limit.
 */
export type SearchYouTubePayload = ListYouTubeSearchPayload & {
  /** Default `standard`. See {@link YouTubeSearchPurpose}. Without `analyze: true`, it throws. */
  purpose?: YouTubeSearchPurpose;
};

/** Answer of {@link VidNavigatorClient.searchYouTube} with `analyze: true`. */
export type SearchYouTubeResult = {
  /**
   * The videos found, each read and analysed against the query: the best matches first or, with
   * `focus: 'popularity'`, the videos that answer the query, most viewed first.
   */
  results: YouTubeAnalyzedVideo[];
  query: string;
  /** Number of results in this answer. */
  total_found: number;
  /**
   * Pass it as `cursor`, with `analyze: true`, to analyse the next results; `null` when YouTube
   * has no more.
   */
  next_cursor: string | null;
  /** Why the first video is the best match. Empty with `focus: 'popularity'`. */
  explanation?: string;
  usage?: UsageBlock;
  /** `'partial'` when credits ran out mid-analysis (HTTP 402): the videos found are in `results`. */
  status?: 'success' | 'partial';
  /** Present on partial results: `insufficient_credits_video_search`. */
  error_code?: string;
};

/** Only videos uploaded in the last hour, today, this week, this month or this year. */
export type YouTubeUploadDate = 'hour' | 'today' | 'week' | 'month' | 'year';

/** Order of a channel's videos: newest first (`latest`), most viewed first (`popular`) or oldest first (`oldest`). */
export type YouTubeChannelSort = 'latest' | 'popular' | 'oldest';

/** Which search results: Shorts mixed in as YouTube shows them (`all`), no Shorts (`videos`) or Shorts only (`shorts`). */
export type YouTubeSearchType = 'all' | 'videos' | 'shorts';

/** Length of the videos: under 3 minutes (`short`), 3 to 20 minutes (`medium`) or over 20 minutes (`long`). */
export type YouTubeLength = 'short' | 'medium' | 'long';

/**
 * A feature a video must have: `hd`, `4k`, `subtitles` (subtitles or closed captions),
 * `creative_commons`, `360`, `vr180`, `3d`, `hdr`, `location` or `purchased`.
 */
export type YouTubeFeature =
  | 'hd'
  | '4k'
  | 'subtitles'
  | 'creative_commons'
  | '360'
  | 'vr180'
  | '3d'
  | 'hdr'
  | 'location'
  | 'purchased';

/**
 * Payload of {@link VidNavigatorClient.listYouTubeSearch} and of
 * {@link VidNavigatorClient.searchYouTube}, with or without `analyze`: `query`, or the `cursor` of
 * a previous call.
 */
export type ListYouTubeSearchPayload = {
  /** What to search for. Required, except with `cursor`. */
  query?: string;
  /** 1 to 100, default 20. */
  max_results?: number;
  upload_date?: YouTubeUploadDate;
  /** Default `relevance`. */
  focus?: YouTubeListFocus;
  /** Default true. `false` leaves Shorts out of the results. */
  include_shorts?: boolean;
  /**
   * Default `all`: Shorts mixed in, as YouTube shows them. `videos` leaves Shorts out, `shorts`
   * searches Shorts only (refused with `include_shorts: false`).
   */
  type?: YouTubeSearchType;
  /** `short` under 3 minutes, `medium` 3 to 20 minutes, `long` over 20 minutes. */
  length?: YouTubeLength;
  /** Only videos that have all these features, e.g. `['hd', 'subtitles']`. */
  features?: YouTubeFeature[];
  /**
   * The country the search is made from, as a lowercase two-letter code (ISO 3166-1 alpha-2:
   * `'ca'`, `'fr'`, `'jp'`, ...): YouTube ranks its results for that country. Default `'us'`.
   * A code the API does not accept throws `BadRequestError`.
   */
  country?: string;
  /** The `next_cursor` of the previous call, for the next results. The query and the filters travel in it. */
  cursor?: string;
  include_usage?: boolean;
};

/** Payload of {@link VidNavigatorClient.listYouTubeLive}: `query`, or the `cursor` of a previous call. */
export type ListYouTubeLivePayload = {
  /** What to search for. Required, except with `cursor`. */
  query?: string;
  /** 1 to 100, default 20. */
  max_results?: number;
  /** Default `relevance` (YouTube's order); `popularity` puts the most viewed first. */
  focus?: YouTubeListFocus;
  /** Only broadcasts that have all these features, e.g. `['hd']`. */
  features?: YouTubeFeature[];
  /** The country the search is made from (lowercase two-letter code, as in `listYouTubeSearch`). Default `'us'`. */
  country?: string;
  /** The `next_cursor` of the previous call, for the next broadcasts. The query and the filters travel in it. */
  cursor?: string;
  include_usage?: boolean;
};

/**
 * Payload of {@link VidNavigatorClient.searchYouTube} with analysis: `analyze: true` and the
 * parameters of the search without analysis, plus `purpose`. The answer is a
 * {@link SearchYouTubeResult}.
 */
export type SearchYouTubeAIPayload = SearchYouTubePayload & {
  /** `true`: the same search, each video found read, analysed against the query and ranked. */
  analyze: true;
};

/**
 * Payload of {@link VidNavigatorClient.searchYouTube} without analysis, the default: YouTube's own
 * results, with the parameters of {@link VidNavigatorClient.listYouTubeSearch}. The answer is a
 * {@link ListYouTubeSearchResult}.
 */
export type SearchYouTubeListPayload = ListYouTubeSearchPayload & {
  /** `false` or left out: YouTube's own results, without AI. Pass `true` to analyse them. */
  analyze?: false;
};

/**
 * Payload of {@link VidNavigatorClient.searchYouTube} when `analyze` is a `boolean` known only at
 * run time: the same parameters either way, except `purpose`, which throws when `analyze` is
 * `false`. The answer is a {@link SearchYouTubeResult} when it is `true`, a
 * {@link ListYouTubeSearchResult} when it is `false`.
 */
export type SearchYouTubeFlagPayload = SearchYouTubePayload & { analyze: boolean };

/**
 * Answer of {@link VidNavigatorClient.searchYouTube} without AI (the default),
 * {@link VidNavigatorClient.listYouTubeSearch} and {@link VidNavigatorClient.listYouTubeLive}.
 */
export type ListYouTubeSearchResult = {
  /** In YouTube's order, or most viewed first with `focus: 'popularity'`. */
  results: YouTubeListedVideo[];
  query: string;
  /** Number of results in this answer. */
  total_found: number;
  /** Pass it as `cursor` for the next results; `null` when YouTube has no more. */
  next_cursor: string | null;
  usage?: UsageBlock;
};

/** Payload of {@link VidNavigatorClient.listYouTubeChannelVideos}: `channel`, or the `cursor` of a previous call. */
export type ListYouTubeChannelVideosPayload = {
  /**
   * The channel: its URL (`https://www.youtube.com/@FRANCE24`, `/channel/UC...`, `/c/...`,
   * `/user/...`), its handle (`@FRANCE24`) or its channel ID (`UC...`). Required, except with `cursor`.
   */
  channel?: string;
  /** Default `latest`. */
  sort?: YouTubeChannelSort;
  /** 1 to 300, default 30. */
  max_results?: number;
  /** The `next_cursor` of the previous call, for the next videos. The channel and the sort travel in it. */
  cursor?: string;
  include_usage?: boolean;
};

/** Answer of {@link VidNavigatorClient.listYouTubeChannelVideos}. */
export type ListYouTubeChannelVideosResult = {
  channel: YouTubeChannel;
  videos: YouTubeListedVideo[];
  /** Number of videos in this answer. */
  total_found: number;
  /** Pass it as `cursor` for the next videos; `null` at the end of the list. */
  next_cursor: string | null;
  usage?: UsageBlock;
};

export type SearchFilesPayload = {
  query: string;
  namespace_ids?: string[];
  include_usage?: boolean;
};

export type SearchFilesResult = {
  results: FileSearchResult[];
  query: string;
  total_found: number;
  explanation?: string;
  usage?: UsageBlock;
};

export type ExtractVideoDataPayload = {
  video_url: string;
  /** A standard JSON Schema. Optional when `what_to_extract` is given. */
  schema?: ExtractionSchema;
  what_to_extract?: string;
  transcribe?: boolean;
  /**
   * Default false. `true` also reads what the video shows: the fields are extracted from the
   * transcript and the scenes together, and the result has `frames_analyzed`.
   */
  include_scenes?: boolean;
  /**
   * Default true. `false`, with `include_scenes: true`, extracts from what is shown alone: what is
   * said is neither fetched nor transcribed.
   */
  include_transcript?: boolean;
  include_usage?: boolean;
} & WebhookOption;

export type ExtractVideoDataMultipartPayload = {
  video_url: string;
  /** Path to a JSON or YAML schema file. The API accepts either a raw schema or a full extraction request object. */
  schemaFilePath: string;
  what_to_extract?: string;
  transcribe?: boolean;
  include_scenes?: boolean;
  include_transcript?: boolean;
  include_usage?: boolean;
} & WebhookOption;

/** Payload of {@link VidNavigatorClient.getTweetStatement}: the same fields as {@link TweetStatementInput}. */
export type TweetStatementPayload = TweetStatementInput;

export type ExtractFileDataPayload = {
  file_id: string;
  /** A standard JSON Schema. Optional when `what_to_extract` is given. */
  schema?: ExtractionSchema;
  what_to_extract?: string;
  /**
   * Default false. `true` extracts from the transcript of the file and its scenes together. The
   * scenes are the ones kept with the file: ask for them at the upload (`include_scenes`) or with
   * {@link VidNavigatorClient.watchFile}. A file that has none is refused with
   * `ScenesNotAvailableError`.
   */
  include_scenes?: boolean;
  /** Default true. `false`, with `include_scenes: true`, extracts from the scenes of the file alone. */
  include_transcript?: boolean;
  include_usage?: boolean;
};

export type ExtractFileDataMultipartPayload = {
  file_id: string;
  /** Path to a JSON or YAML schema file. The API accepts either a raw schema or a full extraction request object. */
  schemaFilePath: string;
  what_to_extract?: string;
  include_scenes?: boolean;
  include_transcript?: boolean;
  include_usage?: boolean;
};
//endregion

function parseTranscribeData(
  inner:
    | ({
        video_info: VideoInfoJSON;
        transcript: TranscriptSegmentJSON[] | string;
        transcript_error?: WatchTranscriptError;
        speakers_error?: SpeakersError;
      } & TranslationJSON)
    | { carousel_info: CarouselInfoJSON; videos: CarouselVideoResultJSON[] },
  usage?: UsageBlock
): TranscribeVideoResult {
  if ('videos' in inner && 'carousel_info' in inner) {
    return {
      carousel_info: CarouselInfo.fromJSON(inner.carousel_info),
      videos: inner.videos.map((v) => CarouselVideoResult.fromJSON(v)),
      usage,
    };
  }
  const single = inner as {
    video_info: VideoInfoJSON;
    transcript: TranscriptSegmentJSON[] | string;
    transcript_error?: WatchTranscriptError;
    speakers_error?: SpeakersError;
  } & TranslationJSON;
  return {
    video_info: VideoInfo.fromJSON(single.video_info),
    transcript: transcriptFromJSON(single.transcript)!,
    ...(single.transcript_error ? { transcript_error: single.transcript_error } : {}),
    ...(single.speakers_error ? { speakers_error: single.speakers_error } : {}),
    ...translationFromJSON(single),
    usage,
  };
}

/**
 * An extraction needs a schema (`schema` or `schemaFilePath`) or, without one, `what_to_extract`,
 * from which the API writes the schema. Checked before anything is sent.
 */
function checkSchemaInput(input: { schema?: unknown; schemaFilePath?: string; what_to_extract?: string }): void {
  if (input.schema !== undefined && input.schemaFilePath !== undefined) {
    throw new Error('Pass at most one of schema or schemaFilePath.');
  }
  if (input.schema === undefined && input.schemaFilePath === undefined && !input.what_to_extract?.trim()) {
    throw new Error('Pass schema, schemaFilePath or what_to_extract.');
  }
}

/** What `include_scenes` adds beside the scenes themselves. */
interface SceneNotes {
  frames_analyzed?: number;
  scenes_error?: ScenesError;
  transcript_error?: WatchTranscriptError;
}

// The scene fields are set only when the response carries them, so a result asked without
// `include_scenes` keeps the shape it always had.
function pickSceneNotes(raw: SceneNotes): SceneNotes {
  const notes: SceneNotes = {};
  if (raw.frames_analyzed != null) notes.frames_analyzed = raw.frames_analyzed;
  if (raw.scenes_error) notes.scenes_error = raw.scenes_error;
  if (raw.transcript_error) notes.transcript_error = raw.transcript_error;
  return notes;
}

function parseScenes(raw: VideoSceneJSON[] | undefined): { scenes?: VideoScene[] } {
  return raw ? { scenes: raw.map((scene) => VideoScene.fromJSON(scene)) } : {};
}

/** The body of a tweet analysis. `include_scenes` is sent only when true: left out, the API default (false) applies. */
function tweetStatementBody(input: string | TweetStatementInput): Record<string, unknown> {
  if (typeof input === 'string') return { tweet_id: input };
  const { include_scenes, ...rest } = input;
  return include_scenes === true ? { ...rest, include_scenes: true } : rest;
}

/**
 * A LIVE, or a file to upload, is given by exactly one of `keys`: throws before anything is sent
 * when none is given (an empty value counts as none) or when several are.
 */
function requireExactlyOne(payload: object | undefined, keys: readonly string[]): void {
  const given = keys.filter((key) => (payload as Record<string, unknown> | undefined)?.[key]);
  if (given.length !== 1) {
    throw new VidNavigatorError(`Pass exactly one of ${keys.slice(0, -1).join(', ')} or ${keys[keys.length - 1]}`);
  }
}

/**
 * A LIVE room is named by exactly one of `room_id`, `username` or `url`. Returns the body to send:
 * a `room_id` given as a number is sent as a string, and refused when it is past what a JavaScript
 * number holds (its last digits are already lost).
 */
function liveRoomBody<T extends { room_id?: string; username?: string; url?: string }>(payload: T): T {
  requireExactlyOne(payload, ['room_id', 'username', 'url']);
  const roomId: unknown = payload.room_id;
  if (typeof roomId !== 'number') return payload;
  if (!Number.isSafeInteger(roomId)) {
    throw new VidNavigatorError('room_id has more digits than a JavaScript number holds: pass it as a string');
  }
  return { ...payload, room_id: String(roomId) };
}

/**
 * The body of a YouTube, Facebook or Instagram list call: the fields that were given, nothing else,
 * so the API's defaults apply to the others. A first page needs `first` (`query`, `channel`, `url` or
 * `username`), a next page the `cursor` of the previous one. Checked before anything is sent.
 */
function cursorListBody(
  payload: object | undefined,
  first: 'query' | 'channel' | 'url' | 'username'
): Record<string, unknown> {
  const given = Object.fromEntries(
    Object.entries(payload ?? {}).filter(([, value]) => value !== undefined && value !== null)
  );
  const start = given[first];
  const cursor = given.cursor;
  if (!(typeof start === 'string' && start.trim()) && !(typeof cursor === 'string' && cursor)) {
    throw new VidNavigatorError(`Pass ${first}, or the cursor of a previous call`);
  }
  return given;
}

/** `purpose` only changes the analysis: without `analyze: true` it throws before anything is sent. */
function refusePurposeWithoutAnalyze(fields: Record<string, unknown>): void {
  if (fields.purpose !== undefined && fields.purpose !== null) {
    throw new VidNavigatorError('purpose needs analyze: true');
  }
}

/**
 * The body of `searchYouTube`: the fields that were given, as {@link cursorListBody} keeps them
 * (`query` or `cursor` needed), with `analyze` always sent, last, as `true` or `false`: an API
 * that predates `analyze: false` as the default would otherwise analyse. `analyze` left out (or
 * `null`) is `false`; a value that is not a boolean, or `purpose` without `analyze: true`, throws
 * before anything is sent.
 */
function youtubeSearchBody(payload: object | undefined): { body: Record<string, unknown>; analyze: boolean } {
  const { analyze, ...rest } = (payload ?? {}) as Record<string, unknown>;
  if (analyze !== undefined && analyze !== null && typeof analyze !== 'boolean') {
    throw new VidNavigatorError('analyze must be true (the search, then each video analysed) or false (the search alone, the default)');
  }
  const flag = analyze === true;
  if (!flag) refusePurposeWithoutAnalyze(rest);
  return { body: { ...cursorListBody(rest, 'query'), analyze: flag }, analyze: flag };
}

function requireSessionId(session_id: string): string {
  if (!session_id || typeof session_id !== 'string') {
    throw new VidNavigatorError('session_id is required: the id of a LIVE transcription or LIVE watch session');
  }
  return encodeURIComponent(session_id);
}

/**
 * What the calls on LIVE sessions do not share, for a transcription or a watch on one platform: the
 * API path and what its answers are read into. Everything else is the same call.
 */
interface LiveSessions<SJ, S, RJ, R, E extends { event: string; session_id: string }> {
  path: string;
  session: (json: SJ) => S;
  result: (json: RJ) => R;
  event: (event: string, id: number | null, json: unknown) => E | undefined;
}

type TranscriptionSessions<S extends LiveTranscriptionSession, G extends LiveTranscriptSegment> = LiveSessions<
  LiveTranscriptionSessionJSON,
  S,
  LiveTranscriptionResultJSON,
  LiveTranscriptionResult<S, G>,
  LiveTranscriptionEvent<G>
>;

type WatchSessions = LiveSessions<LiveWatchSessionJSON, LiveWatchSession, LiveWatchResultJSON, LiveWatchResult, LiveWatchEvent>;

const TIKTOK_LIVE: TranscriptionSessions<TikTokLiveTranscriptionSession, TikTokLiveTranscriptSegment> = {
  path: '/tiktok/live/transcribe',
  session: TikTokLiveTranscriptionSession.fromJSON,
  result: tiktokLiveTranscriptionResultFromJSON,
  event: tiktokLiveTranscriptionEventFromJSON,
};

const YOUTUBE_LIVE: TranscriptionSessions<YouTubeLiveTranscriptionSession, LiveTranscriptSegment> = {
  path: '/youtube/live/transcribe',
  session: YouTubeLiveTranscriptionSession.fromJSON,
  result: youtubeLiveTranscriptionResultFromJSON,
  event: youtubeLiveTranscriptionEventFromJSON,
};

const TIKTOK_LIVE_WATCH: WatchSessions = {
  path: '/tiktok/live/watch',
  session: LiveWatchSession.fromJSON,
  result: liveWatchResultFromJSON,
  event: (event, id, json) => liveWatchEventFromJSON('tiktok', event, id, json),
};

const YOUTUBE_LIVE_WATCH: WatchSessions = {
  path: '/youtube/live/watch',
  session: LiveWatchSession.fromJSON,
  result: liveWatchResultFromJSON,
  event: (event, id, json) => liveWatchEventFromJSON('youtube', event, id, json),
};

/** The body of a watch job: a plain string is the `video_url`. */
function watchBody(input: string | WatchInput): Record<string, unknown> {
  return typeof input === 'string' ? { video_url: input } : input;
}

function buildAsyncJobParams(options?: SubmitOptions): Record<string, string> | undefined {
  // Like the TikTok pollers, the async job pollers take include_usage as a query string value.
  return options?.include_usage ? { include_usage: 'true' } : undefined;
}

function requireResult<T>(task: AsyncJob<T>): T {
  if (task.result === null) {
    const err = new VidNavigatorError(`Task ${task.task_id} completed without a result`);
    err.task_id = task.task_id;
    throw err;
  }
  return task.result;
}

/** TikTok results are paginated; fetch every page of a completed task and merge the items. */
async function collectAllPages<TTask extends { pagination?: TikTokProfilePagination }, TItem>(
  fetchPage: (query: { cursor?: string; limit: number; include_usage?: boolean }) => Promise<TTask>,
  items: (task: TTask) => TItem[],
  setItems: (task: TTask, all: TItem[]) => void,
  include_usage?: boolean
): Promise<TTask> {
  const first = await fetchPage({ limit: TIKTOK_PAGE_SIZE, include_usage });
  const all = [...items(first)];
  let cursor = first.pagination?.next_cursor ?? undefined;
  while (cursor) {
    const page = await fetchPage({ limit: TIKTOK_PAGE_SIZE, cursor });
    all.push(...items(page));
    cursor = page.pagination?.next_cursor ?? undefined;
  }
  setItems(first, all);
  if (first.pagination) {
    first.pagination = { ...first.pagination, limit: all.length, has_next: false, next_cursor: null };
  }
  return first;
}

const TIKTOK_PAGE_SIZE = 500;

interface OperationSpec<TInput, TTask extends PollableTask, TResult> {
  jobType: string;
  submit: (input: TInput) => Promise<JobInfo>;
  fetchTask: (task_id: string, options: SubmitOptions) => Promise<TTask>;
  toResult: (task: TTask, options: SubmitOptions) => Promise<TResult>;
}

function appendOptionalFormField(form: FormData, name: string, value: string | number | boolean | undefined): void {
  if (value !== undefined) {
    form.append(name, String(value));
  }
}

function buildTikTokPollParams(query?: {
  cursor?: string;
  limit?: number;
  include_usage?: boolean;
}): Record<string, string | number> | undefined {
  if (!query) return undefined;
  const params: Record<string, string | number> = {};
  if (query.cursor !== undefined) params.cursor = query.cursor;
  if (query.limit !== undefined) params.limit = query.limit;
  // The TikTok pollers expect include_usage as a query string value.
  if (query.include_usage) params.include_usage = 'true';
  return params;
}

export class VidNavigatorClient {
  private client: AxiosInstance;
  private readonly apiKey: string;
  private readonly streamFetch?: FetchLike;

  /**
   * Speech-to-text transcription of any length (Instagram, TikTok, X, Facebook, Vimeo, ...),
   * built on `POST /transcribe/async`.
   *
   * - `await vn.transcribe(url)` submits, polls, and returns the result.
   * - `await vn.transcribe.submit(url)` returns a {@link Job} handle right away.
   * - `vn.transcribe.resume(task_id)` reattaches to a job you already submitted.
   */
  readonly transcribe: TranscribeOperation;

  /**
   * What a video shows, scene by scene, next to what it says, built on `POST /watch/async`. The
   * result is a {@link WatchResult}: `scenes` (for each one its `start` and `end` in seconds, a
   * `description` of the picture and the `on_screen_text`), the `transcript` and `frames_analyzed`.
   * Works with every platform `getTranscript` and `transcribe` support.
   *
   * A video without a transcript is not an error: `transcript` is empty and `transcript_error`
   * says why. Same shapes as {@link VidNavigatorClient.transcribe}.
   */
  readonly watch: JobOperation<string | WatchInput, WatchAsyncJob, WatchResult>;

  /**
   * Structured-data extraction from a video of any length, built on `POST /extract/async`.
   * The schema is validated when you submit. With `include_scenes: true` the fields are extracted
   * from the transcript and from what the video shows. Same shapes as
   * {@link VidNavigatorClient.transcribe}.
   */
  readonly extractVideo: JobOperation<ExtractVideoInput, ExtractVideoAsyncJob, ExtractDataResult>;

  /**
   * Structured claim analysis of an X/Twitter tweet (attached media of any length), built on
   * `POST /tweet/statement/async`. With `include_scenes: true`, what the post's video and the quoted
   * post's video show is read as well. Same shapes as {@link VidNavigatorClient.transcribe}.
   */
  readonly tweetStatement: JobOperation<string | TweetStatementInput, TweetStatementAsyncJob, TweetStatement>;

  /**
   * The videos of a TikTok profile, built on `POST /tiktok/profile`. The result is the completed task with
   * every page of `videos` collected. Same shapes as {@link VidNavigatorClient.transcribe}.
   */
  readonly tiktokProfile: JobOperation<string | TikTokProfileScrapeRequest, TikTokProfileTask, TikTokProfileTask>;

  /**
   * TikTok keyword search, built on `POST /tiktok/search`. The result is the completed task with
   * every page of `results` collected. Same shapes as {@link VidNavigatorClient.transcribe}.
   */
  readonly tiktokSearch: JobOperation<string | TikTokSearchRequest, TikTokSearchTask, TikTokSearchTask>;

  /**
   * TikTok LIVE search, built on `POST /tiktok/live/search`: rooms broadcasting now for a keyword,
   * with their FLV / HLS / audio-only stream URLs. The result is the completed task with every
   * page of `results` collected. Same shapes as {@link VidNavigatorClient.transcribe}.
   */
  readonly tiktokLiveSearch: JobOperation<string | TikTokLiveSearchRequest, TikTokLiveSearchTask, TikTokLiveSearchTask>;

  constructor(config: SDKConfig) {
    if (!config?.apiKey) {
      throw new Error('An API key is required to use the VidNavigator SDK.');
    }
    this.apiKey = config.apiKey;
    this.streamFetch = config.fetch;

    this.client = axios.create({
      baseURL: config.baseURL ?? 'https://api.vidnavigator.com/v1',
      headers: {
        'X-API-Key': config.apiKey,
        'User-Agent': `vidnavigator-js/${SDK_VERSION}`,
      },
      ...config.axiosConfig,
    });

    this.transcribe = this.defineOperation({
      jobType: 'transcribe',
      submit: (input: string | TranscribeInput) =>
        this.submitAsyncJob('/transcribe/async', typeof input === 'string' ? { video_url: input } : input),
      fetchTask: (task_id, options) =>
        this.getAsyncJob(`/transcribe/${encodeURIComponent(task_id)}`, options, (raw) => parseTranscribeData(raw)),
      toResult: async (task) => ({ ...requireResult(task), usage: task.usage }),
    }) as TranscribeOperation;

    this.watch = this.defineOperation({
      jobType: 'watch',
      submit: (input: string | WatchInput) => this.submitAsyncJob('/watch/async', watchBody(input)),
      fetchTask: (task_id, options) =>
        this.getAsyncJob(`/watch/${encodeURIComponent(task_id)}`, options, (raw: WatchResultJSON) =>
          WatchResult.fromJSON(raw)
        ),
      toResult: async (task) => {
        const watched = requireResult(task);
        watched.usage = task.usage;
        return watched;
      },
    });

    this.extractVideo = this.defineOperation({
      jobType: 'extract_video',
      submit: (input: ExtractVideoInput) => this.submitExtractVideo(input),
      fetchTask: (task_id, options) =>
        this.getAsyncJob(
          `/extract/${encodeURIComponent(task_id)}`,
          options,
          (raw) => raw as Record<string, unknown>
        ),
      toResult: async (task) => ({
        data: requireResult(task),
        video_info: task.video_info,
        ...pickSceneNotes(task),
        ...(task.schema ? { schema: task.schema } : {}),
        ...(task.evidence ? { evidence: task.evidence } : {}),
        usage: task.usage,
      }),
    });

    this.tweetStatement = this.defineOperation({
      jobType: 'tweet_statement',
      submit: (input: string | TweetStatementInput) =>
        this.submitAsyncJob('/tweet/statement/async', tweetStatementBody(input)),
      fetchTask: (task_id, options) =>
        this.getAsyncJob(`/tweet/statement/${encodeURIComponent(task_id)}`, options, (raw) =>
          TweetStatement.fromJSON(raw)
        ),
      toResult: async (task) => {
        const statement = requireResult(task);
        statement.usage = task.usage;
        return statement;
      },
    });

    this.tiktokProfile = this.defineOperation({
      jobType: 'tiktok_profile',
      submit: async (input: string | TikTokProfileScrapeRequest) => {
        const sub = await this.submitTikTokProfileScrape(typeof input === 'string' ? { profile_url: input } : input);
        return { ...sub, job_type: 'tiktok_profile' };
      },
      // Status polls ask for one video only; the full result is paged in once the task completes.
      fetchTask: (task_id) => this.getTikTokProfileScrape(task_id, { limit: 1 }),
      toResult: (task, options) =>
        collectAllPages(
          (query) => this.getTikTokProfileScrape(task.task_id, query),
          (page) => page.videos,
          (page, all) => { page.videos = all; },
          options.include_usage
        ),
    });

    this.tiktokSearch = this.defineOperation({
      jobType: 'tiktok_search',
      submit: async (input: string | TikTokSearchRequest) => {
        const sub = await this.submitTikTokSearch(typeof input === 'string' ? { query: input } : input);
        return { ...sub, job_type: 'tiktok_search' };
      },
      fetchTask: (task_id) => this.getTikTokSearch(task_id, { limit: 1 }),
      toResult: (task, options) =>
        collectAllPages(
          (query) => this.getTikTokSearch(task.task_id, query),
          (page) => page.results,
          (page, all) => { page.results = all; },
          options.include_usage
        ),
    });

    this.tiktokLiveSearch = this.defineOperation({
      jobType: 'tiktok_live_search',
      submit: async (input: string | TikTokLiveSearchRequest) => {
        const sub = await this.submitTikTokLiveSearch(typeof input === 'string' ? { query: input } : input);
        return { ...sub, job_type: 'tiktok_live_search' };
      },
      fetchTask: (task_id) => this.getTikTokLiveSearch(task_id, { limit: 1 }),
      toResult: (task, options) =>
        collectAllPages(
          (query) => this.getTikTokLiveSearch(task.task_id, query),
          (page) => page.results,
          (page, all) => { page.results = all; },
          options.include_usage
        ),
    });
  }

  private defineOperation<TInput, TTask extends PollableTask, TResult>(
    spec: OperationSpec<TInput, TTask, TResult>
  ): JobOperation<TInput, TTask, TResult> {
    const makeJob = (info: JobInfo, options: SubmitOptions = {}) =>
      new Job<TTask, TResult>(
        info,
        () => spec.fetchTask(info.task_id, options),
        (task) => spec.toResult(task, options)
      );
    const submit = async (input: TInput, options?: SubmitOptions) => makeJob(await spec.submit(input), options);
    const run = async (input: TInput, options: RunOptions<TTask> = {}) => {
      const { include_usage, ...pollOptions } = options;
      const job = await submit(input, { include_usage });
      return job.result(pollOptions);
    };
    return Object.assign(run, {
      submit,
      resume: (task_id: string, options?: SubmitOptions) =>
        makeJob({ task_id, job_type: spec.jobType }, options),
    });
  }

  private async submitAsyncJob(url: string, body: unknown, headers?: Record<string, string>): Promise<JobInfo> {
    const response = await this.request<ApiSuccessResponse<AsyncJobAcceptedJSON>>('POST', url, body, undefined, headers);
    const accepted = AsyncJobAccepted.fromJSON(response.data);
    return { ...accepted, job_type: accepted.job_type ?? url.split('/')[1] };
  }

  private submitExtractVideo(input: ExtractVideoInput): Promise<JobInfo> {
    checkSchemaInput(input);
    if ('schemaFilePath' in input) {
      const form = new FormData();
      form.append('video_url', input.video_url);
      form.append('schema', fs.createReadStream(input.schemaFilePath));
      appendOptionalFormField(form, 'what_to_extract', input.what_to_extract);
      appendOptionalFormField(form, 'transcribe', input.transcribe);
      appendOptionalFormField(form, 'include_scenes', input.include_scenes);
      appendOptionalFormField(form, 'include_transcript', input.include_transcript);
      appendOptionalFormField(form, 'webhook_url', input.webhook_url);
      return this.submitAsyncJob('/extract/async', form, form.getHeaders());
    }
    return this.submitAsyncJob('/extract/async', input);
  }

  private async getAsyncJob<T>(
    url: string,
    options: SubmitOptions | undefined,
    parseResult: (raw: any) => T
  ): Promise<AsyncJob<T>> {
    const response = await this.request<ApiSuccessResponse<AsyncJobJSON>>(
      'GET',
      url,
      undefined,
      buildAsyncJobParams(options)
    );
    const job = AsyncJob.fromJSON(response.data, parseResult);
    if (response.usage) job.usage = UsageBlock.fromJSON(response.usage);
    return job;
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'DELETE' | 'PUT',
    url: string,
    data?: any,
    params?: any,
    extraHeaders?: any,
    minTimeoutMs?: number
  ): Promise<T> {
    // A call known to run long raises a configured timeout, never lowers it
    // (0 / unset means no timeout at all).
    const configured = this.client.defaults.timeout;
    const timeout = minTimeoutMs && configured ? Math.max(configured, minTimeoutMs) : undefined;
    try {
      const response = await this.client.request<T>({
        method,
        url,
        data,
        params,
        headers: extraHeaders,
        ...(timeout !== undefined ? { timeout } : {}),
      });
      return response.data;
    } catch (error: any) {
      if (axios.isAxiosError(error) && error.response) {
        throw buildApiError(error.response.status, error.response.data, error.message);
      }
      throw new VidNavigatorError(error.message);
    }
  }

  //region --- Transcripts ---
  /**
   * Get a transcript for any supported video. The endpoint auto-detects the
   * platform (YouTube, Vimeo, X/Twitter, TikTok, Facebook, Dailymotion, Loom, Snapchat, etc.)
   * from `video_url`. For Instagram, use {@link VidNavigatorClient.transcribeVideo}.
   */
  async getTranscript(payload: TranscriptRequestPayload): Promise<TranscriptResult> {
    const response = await this.request<
      ApiSuccessResponse<{
        video_info: VideoInfoJSON;
        transcript: TranscriptSegmentJSON[] | string;
      } & TranslationJSON>
    >('POST', '/transcript', payload);

    return {
      video_info: VideoInfo.fromJSON(response.data.video_info),
      transcript: transcriptFromJSON(response.data.transcript)!,
      ...translationFromJSON(response.data),
      usage: response.usage ? UsageBlock.fromJSON(response.usage) : undefined,
    };
  }

  /**
   * Speech-to-text transcription. Blocking convenience wrapper around {@link VidNavigatorClient.transcribe}:
   * submits to `POST /transcribe/async` and polls until the job finishes, so media of any length works.
   */
  async transcribeVideo(
    payload: TranscribeVideoPayload,
    options?: PollOptions<TranscribeAsyncJob>
  ): Promise<TranscribeVideoResult> {
    const { include_usage, ...input } = payload;
    return this.transcribe(input, { ...options, include_usage });
  }
  //endregion

  //region --- Watch ---
  /**
   * What a video shows, scene by scene, next to what it says. Blocking convenience wrapper around
   * {@link VidNavigatorClient.watch}: submits to `POST /watch/async` and polls until the job
   * finishes, so media of any length works.
   */
  async watchVideo(payload: WatchVideoPayload, options?: PollOptions<WatchAsyncJob>): Promise<WatchResult> {
    const { include_usage, ...input } = payload;
    return this.watch(input, { ...options, include_usage });
  }
  //endregion

  //region --- TikTok ---
  async submitTikTokProfileScrape(
    payload: TikTokProfileScrapeRequest
  ): Promise<TikTokProfileScrapeSubmission> {
    const response = await this.request<ApiSuccessResponse<TikTokProfileScrapeSubmissionJSON>>(
      'POST',
      '/tiktok/profile',
      payload
    );
    return TikTokProfileScrapeSubmission.fromJSON(response.data);
  }

  async getTikTokProfileScrape(
    task_id: string,
    query?: { cursor?: string; limit?: number; include_usage?: boolean }
  ): Promise<TikTokProfileTask> {
    const response = await this.request<ApiSuccessResponse<TikTokProfileTaskJSON>>(
      'GET',
      `/tiktok/profile/${task_id}`,
      undefined,
      buildTikTokPollParams(query)
    );
    const task = TikTokProfileTask.fromJSON(response.data);
    if (response.usage) task.usage = UsageBlock.fromJSON(response.usage);
    return task;
  }

  async submitTikTokSearch(payload: TikTokSearchRequest): Promise<TikTokSearchSubmission> {
    const response = await this.request<ApiSuccessResponse<TikTokSearchSubmissionJSON>>(
      'POST',
      '/tiktok/search',
      payload
    );
    return TikTokSearchSubmission.fromJSON(response.data);
  }

  async getTikTokSearch(
    task_id: string,
    query?: { cursor?: string; limit?: number; include_usage?: boolean }
  ): Promise<TikTokSearchTask> {
    const response = await this.request<ApiSuccessResponse<TikTokSearchTaskJSON>>(
      'GET',
      `/tiktok/search/${task_id}`,
      undefined,
      buildTikTokPollParams(query)
    );
    const task = TikTokSearchTask.fromJSON(response.data);
    if (response.usage) task.usage = UsageBlock.fromJSON(response.usage);
    return task;
  }

  async submitTikTokLiveSearch(payload: TikTokLiveSearchRequest): Promise<TikTokLiveSearchSubmission> {
    const response = await this.request<ApiSuccessResponse<TikTokLiveSearchSubmissionJSON>>(
      'POST',
      '/tiktok/live/search',
      payload
    );
    return TikTokLiveSearchSubmission.fromJSON(response.data);
  }

  async getTikTokLiveSearch(
    task_id: string,
    query?: { cursor?: string; limit?: number; include_usage?: boolean }
  ): Promise<TikTokLiveSearchTask> {
    const response = await this.request<ApiSuccessResponse<TikTokLiveSearchTaskJSON>>(
      'GET',
      `/tiktok/live/search/${task_id}`,
      undefined,
      buildTikTokPollParams(query)
    );
    const task = TikTokLiveSearchTask.fromJSON(response.data);
    if (response.usage) task.usage = UsageBlock.fromJSON(response.usage);
    return task;
  }

  /**
   * One TikTok LIVE room, right away (`POST /tiktok/live/room`, no job): by `room_id`, `username`
   * or `url`, exactly one. The room says whether it is live or ended (and when), its viewers and new
   * followers, the streamer's bio, and more. With `include_comments: true` the result also has the
   * latest comments (up to 50), the pinned comment, the intro and the top viewers.
   *
   * The room has no likes, comment count or share count: TikTok gives those to LIVE search only.
   * A room or account that does not exist throws `NotFoundError` (`error_code` `live_not_found`)
   * and is not billed. Billing: 1 `residential_request`, with or without `include_comments`.
   */
  async getTikTokLiveRoom(payload: TikTokLiveRoomRequest): Promise<TikTokLiveRoomResult> {
    const response = await this.request<ApiSuccessResponse<TikTokLiveRoomResultJSON>>(
      'POST',
      '/tiktok/live/room',
      liveRoomBody(payload),
      undefined,
      undefined,
      LIVE_ROOM_TIMEOUT_MS
    );
    const result = tiktokLiveRoomResultFromJSON(response.data);
    if (response.usage) result.usage = UsageBlock.fromJSON(response.usage);
    return result;
  }
  //endregion

  //region --- LIVE transcription: TikTok and YouTube ---
  /**
   * Start transcribing what is said in a TikTok LIVE room, as it is said
   * (`POST /tiktok/live/transcribe`). Name the room by `room_id`, `username` or `url`, exactly one;
   * it must be on air.
   *
   * The call answers at once with a session. From then on the room is transcribed until the LIVE
   * ends, you stop the session ({@link VidNavigatorClient.stopTikTokLiveTranscription}) or
   * `max_duration_minutes` is reached. Read the sentences as they come with
   * {@link VidNavigatorClient.streamTikTokLiveTranscriptionEvents}, in pages with
   * {@link VidNavigatorClient.getTikTokLiveTranscription}, or have them POSTed to a `webhook_url`.
   *
   * One session per room: when your organization already transcribes this room, the running
   * session is returned and no second one is started.
   *
   * Throws `LiveEndedError` when the LIVE is not on air, `NotFoundError` (`live_not_found`) when
   * there is no such room, `AccessDeniedError` when LIVE transcription is not enabled for your
   * organization, `TooManyActiveSessionsError` when your plan's number of LIVEs at once is reached
   * (TikTok and YouTube together), and `SystemOverloadError` when the service cannot take one more
   * room right now (nothing was started: retry after `retry_after_seconds`).
   */
  async startTikTokLiveTranscription(
    payload: TikTokLiveTranscriptionRequest
  ): Promise<TikTokLiveTranscriptionStartResult> {
    return this.startLive(TIKTOK_LIVE, liveRoomBody(payload));
  }

  /**
   * The TikTok LIVE transcription sessions of your organization, newest first (up to 100): the
   * ones in progress, or with `status: 'all'` the ended and failed ones too.
   */
  async listTikTokLiveTranscriptions(query?: {
    status?: 'active' | 'all';
  }): Promise<{ sessions: TikTokLiveTranscriptionSession[] }> {
    return this.listLive(TIKTOK_LIVE, query);
  }

  /**
   * A TikTok session and its final sentences, in order. Read the transcript in pages: pass
   * `pagination.next_after_seq` of an answer as `after_seq` of the next call to receive only what
   * was said since. `limit` is 1 to 500, 200 by default.
   *
   * A session that does not exist in your organization, or is not a TikTok one, throws
   * `NotFoundError` (`session_not_found`).
   */
  async getTikTokLiveTranscription(
    session_id: string,
    query?: { after_seq?: number; limit?: number }
  ): Promise<TikTokLiveTranscriptionResult> {
    return this.getLive(TIKTOK_LIVE, session_id, query);
  }

  /**
   * Stop transcribing a room. The session ends within a few seconds (`status` `'ended'`,
   * `end_reason` `'stopped'`); until then the answer shows `stop_requested: true`. What was
   * transcribed stays readable. Stopping a session that is already over changes nothing and
   * answers its final state.
   */
  async stopTikTokLiveTranscription(session_id: string): Promise<{ session: TikTokLiveTranscriptionSession }> {
    return this.stopLive(TIKTOK_LIVE, session_id);
  }

  /**
   * The events of your organization's TikTok LIVE transcription sessions, as they happen
   * (`GET /tiktok/live/transcribe/events`, Server-Sent Events). Read them with `for await`:
   *
   * ```ts
   * for await (const event of vn.streamTikTokLiveTranscriptionEvents({ session_id })) {
   *   if (event.event === 'final') console.log(event.data.start, event.data.text);
   * }
   * ```
   *
   * - `started`: the session starts listening.
   * - `final`: a sentence is complete; `data` is a `TikTokLiveTranscriptSegment`.
   * - `partial`: the sentence being said changed (sessions started with `include_partials`).
   * - `ended`: the session is over; `data` has its `status`, `end_reason` and `error`.
   *
   * One stream carries every TikTok session of the organization (the YouTube ones have their own,
   * {@link VidNavigatorClient.streamYouTubeLiveTranscriptionEvents}). With `session_id` it keeps
   * the events of one, and finishes by itself after that session's `ended` event. Without `after`
   * the stream starts with the events to come (for a session that is already over: with its
   * `ended` event, so the loop finishes at once). Pass `after: 0` to also receive what was kept
   * from before.
   *
   * The stream has no time limit. When the connection drops, or the server closes it, the SDK
   * connects again and resumes after the last event received, so no final sentence is lost
   * (`reconnect: false` turns this off). Leave the loop with `break`, or abort `signal`, to close
   * the connection. A refusal by the API is thrown by the loop: `AuthenticationError`,
   * `AccessDeniedError`, `NotFoundError` (`session_not_found`), `RateLimitExceededError`.
   */
  streamTikTokLiveTranscriptionEvents(
    options: TikTokLiveTranscriptionStreamOptions = {}
  ): AsyncGenerator<TikTokLiveTranscriptionEvent, void, undefined> {
    return this.streamLiveEvents(TIKTOK_LIVE, options);
  }

  /**
   * Start transcribing what is said in a YouTube live, as it is said
   * (`POST /youtube/live/transcribe`). Name the live by `video_id`, `url` or `channel` (a
   * `@handle`, a channel URL or a `UC...` ID: the live it broadcasts now), exactly one; it must be
   * live now. The SDK throws before sending anything when none or several are given.
   *
   * The call answers at once with a session, the same as a TikTok one: its `room` is the live
   * video (`id` the video ID, `url` its watch URL, `author.unique_id` the channel ID,
   * `author.nickname` the channel's name). From then on the live is transcribed until it ends,
   * you stop the session ({@link VidNavigatorClient.stopYouTubeLiveTranscription}) or
   * `max_duration_minutes` is reached. Read the sentences as they come with
   * {@link VidNavigatorClient.streamYouTubeLiveTranscriptionEvents}, in pages with
   * {@link VidNavigatorClient.getYouTubeLiveTranscription}, or have them POSTed to a `webhook_url`.
   * YouTube sends a live's sound in pieces of a few seconds: a final sentence typically arrives
   * five to ten seconds after it was said.
   *
   * One session per live: when your organization already transcribes this live, the running
   * session is returned and no second one is started.
   *
   * Throws `LiveEndedError` when the video is not live now (ended, not started yet, or not a
   * live), `NotFoundError` (`live_not_found`) when there is no such video, or the channel does not
   * exist or is not live now, `ServerError` (`live_unavailable`, 502) when YouTube did not serve
   * the live or its sound (a live for members only, or restricted by age, cannot be transcribed),
   * `BadRequestError` (`invalid_video_id`, `invalid_url`, `invalid_channel`, or an option that is
   * not valid, e.g. `invalid_language`), `AccessDeniedError`,
   * `TooManyActiveSessionsError` when your plan's number of LIVEs at once is reached (TikTok and
   * YouTube together), and `SystemOverloadError` when the service cannot take one more live right
   * now (nothing was started: retry after `retry_after_seconds`).
   */
  async startYouTubeLiveTranscription(
    payload: YouTubeLiveTranscriptionRequest
  ): Promise<YouTubeLiveTranscriptionStartResult> {
    requireExactlyOne(payload, ['video_id', 'url', 'channel']);
    return this.startLive(YOUTUBE_LIVE, payload);
  }

  /**
   * The YouTube LIVE transcription sessions of your organization, newest first (up to 100): the
   * ones in progress, or with `status: 'all'` the ended and failed ones too.
   */
  async listYouTubeLiveTranscriptions(query?: {
    status?: 'active' | 'all';
  }): Promise<{ sessions: YouTubeLiveTranscriptionSession[] }> {
    return this.listLive(YOUTUBE_LIVE, query);
  }

  /**
   * A YouTube session and its final sentences, in order. Read the transcript in pages: pass
   * `pagination.next_after_seq` of an answer as `after_seq` of the next call to receive only what
   * was said since. `limit` is 1 to 500, 200 by default.
   *
   * A session that does not exist in your organization, or is not a YouTube one, throws
   * `NotFoundError` (`session_not_found`).
   */
  async getYouTubeLiveTranscription(
    session_id: string,
    query?: { after_seq?: number; limit?: number }
  ): Promise<YouTubeLiveTranscriptionResult> {
    return this.getLive(YOUTUBE_LIVE, session_id, query);
  }

  /**
   * Stop transcribing a YouTube live. The session ends within a few seconds (`status` `'ended'`,
   * `end_reason` `'stopped'`); until then the answer shows `stop_requested: true`. What was
   * transcribed stays readable. Stopping a session that is already over changes nothing and
   * answers its final state.
   */
  async stopYouTubeLiveTranscription(session_id: string): Promise<{ session: YouTubeLiveTranscriptionSession }> {
    return this.stopLive(YOUTUBE_LIVE, session_id);
  }

  /**
   * The events of your organization's YouTube LIVE transcription sessions, as they happen
   * (`GET /youtube/live/transcribe/events`, Server-Sent Events), for `for await`: the same events
   * and the same options as {@link VidNavigatorClient.streamTikTokLiveTranscriptionEvents}, with a
   * `LiveTranscriptSegment` in `final`. One stream carries every YouTube session of the
   * organization; with `session_id` it keeps one, and finishes by itself after its `ended` event.
   * It reconnects by itself and resumes after the last event received.
   */
  streamYouTubeLiveTranscriptionEvents(
    options: LiveTranscriptionStreamOptions = {}
  ): AsyncGenerator<LiveTranscriptionEvent, void, undefined> {
    return this.streamLiveEvents(YOUTUBE_LIVE, options);
  }

  //endregion

  //region --- LIVE watch: TikTok and YouTube ---
  /**
   * Start watching a TikTok LIVE room (`POST /tiktok/live/watch`): what its picture shows and the
   * text readable on screen, written scene by scene while it is on air. Name the room by `room_id`,
   * `username` or `url`, exactly one; it must be on air. What is said is not in the scenes: for the
   * words, use {@link VidNavigatorClient.startTikTokLiveTranscription} (a LIVE can be watched and
   * transcribed at the same time, in two sessions).
   *
   * The call answers at once with a session. From then on the room is watched until the LIVE ends,
   * you stop the session ({@link VidNavigatorClient.stopTikTokLiveWatch}) or `max_duration_minutes`
   * is reached. Read the scenes as they come with
   * {@link VidNavigatorClient.streamTikTokLiveWatchEvents}, in pages with
   * {@link VidNavigatorClient.getTikTokLiveWatch}, or have them POSTed to a `webhook_url`. A scene
   * typically arrives five to fifteen seconds after it was on air.
   *
   * One session per room: when your organization already watches this room, the running session is
   * returned and no second one is started.
   *
   * Throws `LiveEndedError` when the LIVE is not on air, `NotFoundError` (`live_not_found`) when
   * there is no such room, `AccessDeniedError` when your plan does not include it,
   * `TooManyActiveSessionsError` when your plan's number of LIVEs watched at once is reached (TikTok
   * and YouTube together, counted apart from the LIVEs you transcribe), and `SystemOverloadError`
   * when the service cannot take one more LIVE right now (nothing was started: retry after
   * `retry_after_seconds`).
   */
  async startTikTokLiveWatch(payload: TikTokLiveWatchRequest): Promise<LiveWatchStartResult> {
    return this.startLive(TIKTOK_LIVE_WATCH, liveRoomBody(payload));
  }

  /**
   * The TikTok LIVE watch sessions of your organization, newest first (up to 100): the ones in
   * progress, or with `status: 'all'` the ended and failed ones too.
   */
  async listTikTokLiveWatches(query?: { status?: 'active' | 'all' }): Promise<{ sessions: LiveWatchSession[] }> {
    return this.listLive(TIKTOK_LIVE_WATCH, query);
  }

  /**
   * A TikTok watch session and its scenes, in order. Read them in pages: pass
   * `pagination.next_after_seq` of an answer as `after_seq` of the next call to receive only what
   * came since. `limit` is 1 to 500, 200 by default.
   *
   * A session that does not exist in your organization, or is not a TikTok one, throws
   * `NotFoundError` (`session_not_found`).
   */
  async getTikTokLiveWatch(
    session_id: string,
    query?: { after_seq?: number; limit?: number }
  ): Promise<LiveWatchResult> {
    return this.getLive(TIKTOK_LIVE_WATCH, session_id, query);
  }

  /**
   * Stop watching a room. The answer shows `stop_requested: true` until the session has ended
   * (`status` `'ended'`, `end_reason` `'stopped'`): the scene being written is finished first. The
   * scenes stay readable. Stopping a session that is already over changes nothing and answers its
   * final state.
   */
  async stopTikTokLiveWatch(session_id: string): Promise<{ session: LiveWatchSession }> {
    return this.stopLive(TIKTOK_LIVE_WATCH, session_id);
  }

  /**
   * The events of your organization's TikTok LIVE watch sessions, as they happen
   * (`GET /tiktok/live/watch/events`, Server-Sent Events). Read them with `for await`:
   *
   * ```ts
   * for await (const event of vn.streamTikTokLiveWatchEvents({ session_id })) {
   *   if (event.event === 'scene') console.log(event.data.start, event.data.description);
   * }
   * ```
   *
   * - `started`: the session starts watching.
   * - `scene`: a scene is written and will not change; `data` is a `LiveScene`.
   * - `ended`: the session is over; `data` has its `status`, `end_reason` and `error`.
   *
   * The options, the reconnection (no scene is lost), closing the stream and what it throws are
   * those of {@link VidNavigatorClient.streamTikTokLiveTranscriptionEvents}: one stream carries every
   * TikTok watch session of the organization, `session_id` keeps one and finishes by itself after its
   * `ended` event, and `after: 0` also gives what was kept from before.
   */
  streamTikTokLiveWatchEvents(options: LiveWatchStreamOptions = {}): AsyncGenerator<LiveWatchEvent, void, undefined> {
    return this.streamLiveEvents(TIKTOK_LIVE_WATCH, options);
  }

  /**
   * Start watching a YouTube live (`POST /youtube/live/watch`): what its picture shows and the text
   * readable on screen, written scene by scene while it is on air. Name the live by `video_id`, `url`
   * or `channel` (a `@handle`, a channel URL or a `UC...` ID: the live it broadcasts now), exactly
   * one; it must be live now. The SDK throws before sending anything when none or several are given.
   *
   * The session is the same as a TikTok one ({@link VidNavigatorClient.startTikTokLiveWatch}); its
   * `room` is the live video (`id` the video ID, `url` its watch URL, `author.unique_id` the channel
   * ID, `author.nickname` the channel's name). Read the scenes with
   * {@link VidNavigatorClient.streamYouTubeLiveWatchEvents},
   * {@link VidNavigatorClient.getYouTubeLiveWatch} or a `webhook_url`. YouTube sends a live in pieces
   * of a few seconds: a scene typically arrives ten to twenty seconds after it was on air.
   *
   * Throws `LiveEndedError` when the video is not live now (ended, not started yet, or not a live),
   * `NotFoundError` (`live_not_found`) when there is no such video, or the channel does not exist or
   * is not live now, `ServerError` (`live_unavailable`, 502) when YouTube did not serve the live or
   * its picture (a live for members only, or restricted by age, cannot be watched), `BadRequestError`
   * (`invalid_video_id`, `invalid_url`, `invalid_channel`, or an option that is not valid),
   * `AccessDeniedError`, `TooManyActiveSessionsError` and `SystemOverloadError` as for TikTok.
   */
  async startYouTubeLiveWatch(payload: YouTubeLiveWatchRequest): Promise<LiveWatchStartResult> {
    requireExactlyOne(payload, ['video_id', 'url', 'channel']);
    return this.startLive(YOUTUBE_LIVE_WATCH, payload);
  }

  /**
   * The YouTube LIVE watch sessions of your organization, newest first (up to 100): the ones in
   * progress, or with `status: 'all'` the ended and failed ones too.
   */
  async listYouTubeLiveWatches(query?: { status?: 'active' | 'all' }): Promise<{ sessions: LiveWatchSession[] }> {
    return this.listLive(YOUTUBE_LIVE_WATCH, query);
  }

  /**
   * A YouTube watch session and its scenes, in order, paged as
   * {@link VidNavigatorClient.getTikTokLiveWatch}. A session that does not exist in your
   * organization, or is not a YouTube one, throws `NotFoundError` (`session_not_found`).
   */
  async getYouTubeLiveWatch(
    session_id: string,
    query?: { after_seq?: number; limit?: number }
  ): Promise<LiveWatchResult> {
    return this.getLive(YOUTUBE_LIVE_WATCH, session_id, query);
  }

  /** Stop watching a YouTube live, as {@link VidNavigatorClient.stopTikTokLiveWatch} stops a TikTok one. */
  async stopYouTubeLiveWatch(session_id: string): Promise<{ session: LiveWatchSession }> {
    return this.stopLive(YOUTUBE_LIVE_WATCH, session_id);
  }

  /**
   * The events of your organization's YouTube LIVE watch sessions, as they happen
   * (`GET /youtube/live/watch/events`, Server-Sent Events), for `for await`: the same events and the
   * same options as {@link VidNavigatorClient.streamTikTokLiveWatchEvents}, for the YouTube sessions.
   */
  streamYouTubeLiveWatchEvents(options: LiveWatchStreamOptions = {}): AsyncGenerator<LiveWatchEvent, void, undefined> {
    return this.streamLiveEvents(YOUTUBE_LIVE_WATCH, options);
  }
  //endregion

  //region --- LIVE sessions: the calls behind the methods above, on the path of each kind and platform ---

  private async startLive<SJ, S>(
    live: { path: string; session: (json: SJ) => S },
    body: object
  ): Promise<{ session: S; events_url?: string; check_status_url?: string }> {
    const response = await this.request<
      ApiSuccessResponse<{ session: SJ; events_url?: string; check_status_url?: string }>
    >(
      'POST',
      live.path,
      body,
      undefined,
      undefined,
      LIVE_ROOM_TIMEOUT_MS
    );
    return {
      session: live.session(response.data.session),
      events_url: response.data.events_url,
      check_status_url: response.data.check_status_url,
    };
  }

  private async listLive<SJ, S>(
    live: { path: string; session: (json: SJ) => S },
    query?: { status?: 'active' | 'all' }
  ): Promise<{ sessions: S[] }> {
    const response = await this.request<ApiSuccessResponse<{ sessions?: SJ[] }>>(
      'GET',
      live.path,
      undefined,
      query?.status !== undefined ? { status: query.status } : undefined
    );
    return { sessions: (response.data.sessions ?? []).map((session) => live.session(session)) };
  }

  private async getLive<RJ, R>(
    live: { path: string; result: (json: RJ) => R },
    session_id: string,
    query?: { after_seq?: number; limit?: number }
  ): Promise<R> {
    const params: Record<string, number> = {};
    if (query?.after_seq !== undefined) params.after_seq = query.after_seq;
    if (query?.limit !== undefined) params.limit = query.limit;
    const response = await this.request<ApiSuccessResponse<RJ>>(
      'GET',
      `${live.path}/${requireSessionId(session_id)}`,
      undefined,
      Object.keys(params).length ? params : undefined
    );
    return live.result(response.data);
  }

  private async stopLive<SJ, S>(
    live: { path: string; session: (json: SJ) => S },
    session_id: string
  ): Promise<{ session: S }> {
    const response = await this.request<ApiSuccessResponse<{ session: SJ }>>(
      'DELETE',
      `${live.path}/${requireSessionId(session_id)}`
    );
    return { session: live.session(response.data.session) };
  }

  private async *streamLiveEvents<E extends { event: string; session_id: string }>(
    live: { path: string; event: (event: string, id: number | null, json: unknown) => E | undefined },
    options: LiveTranscriptionStreamOptions
  ): AsyncGenerator<E, void, undefined> {
    const { session_id, after } = options;
    if (after !== undefined && (!Number.isSafeInteger(after) || after < 0)) {
      throw new VidNavigatorError('after must be an event id: an integer, 0 or more');
    }
    const globalFetch = (globalThis as { fetch?: unknown }).fetch;
    const fetchImpl: FetchLike | undefined =
      this.streamFetch ??
      (typeof globalFetch === 'function' ? (url, init) => (globalFetch as FetchLike)(url, init) : undefined);
    if (!fetchImpl) {
      throw new VidNavigatorError(
        'The event stream needs fetch: use Node.js 18 or later, or pass `fetch` in the client configuration'
      );
    }

    const base = String(this.client.defaults.baseURL ?? '').replace(/\/+$/, '');
    const url = (lastEventId: string | undefined): string => {
      const query: string[] = [];
      if (session_id) query.push(`session_id=${encodeURIComponent(session_id)}`);
      // On a reconnection the last id received goes in the query as well as in `Last-Event-ID`.
      const resumeAfter = lastEventId ?? (after !== undefined ? String(after) : undefined);
      if (resumeAfter !== undefined) query.push(`after=${encodeURIComponent(resumeAfter)}`);
      return `${base}${live.path}/events${query.length ? `?${query.join('&')}` : ''}`;
    };

    const events = streamServerSentEvents({
      fetch: fetchImpl,
      url,
      headers: { 'X-API-Key': this.apiKey, 'User-Agent': `vidnavigator-js/${SDK_VERSION}` },
      reconnect: options.reconnect !== false,
      signal: options.signal,
    });
    for await (const sent of events) {
      let json: unknown;
      try {
        json = JSON.parse(sent.data);
      } catch {
        continue;
      }
      const id = sent.id !== null && /^\d+$/.test(sent.id) ? Number(sent.id) : null;
      const event = live.event(sent.event, id, json);
      if (!event) continue;
      yield event;
      if (session_id && event.event === 'ended' && event.session_id === session_id) return;
    }
  }
  //endregion

  //region --- Files ---
  async getFiles(query?: {
    limit?: number;
    offset?: number;
    status?: 'processing' | 'completed' | 'failed' | 'cancelled';
    namespace_id?: string;
  }): Promise<{
    files: FileInfo[];
    total_count: number;
    limit: number;
    offset: number;
    has_more: boolean;
  }> {
    const response = await this.request<
      ApiSuccessResponse<{
        files: FileInfoJSON[];
        total_count: number;
        limit: number;
        offset: number;
        has_more: boolean;
      }>
    >('GET', '/files', undefined, query);

    return {
      files: response.data.files.map(FileInfo.fromJSON),
      total_count: response.data.total_count,
      limit: response.data.limit,
      offset: response.data.offset,
      has_more: response.data.has_more,
    };
  }

  /**
   * A file's metadata, its transcript once it has one, and its scenes once they are analyzed.
   * `file_info.scenes_status` says where the scene analysis stands; when it is `completed`, the
   * result has `scenes`, as {@link VidNavigatorClient.watch} returns them for an online video.
   */
  async getFile(file_id: string, query?: { transcript_text?: boolean }): Promise<GetFileResult> {
    const response = await this.request<
      ApiSuccessResponse<{
        file_info: FileInfoJSON;
        transcript?: TranscriptSegmentJSON[] | string;
        transcript_error?: WatchTranscriptError;
        speakers_error?: SpeakersError;
        scenes?: VideoSceneJSON[];
      }>
    >('GET', `/file/${file_id}`, undefined, query);

    return {
      file_info: FileInfo.fromJSON(response.data.file_info),
      transcript: transcriptFromJSON(response.data.transcript),
      ...(response.data.transcript_error ? { transcript_error: response.data.transcript_error } : {}),
      ...(response.data.speakers_error ? { speakers_error: response.data.speakers_error } : {}),
      ...parseScenes(response.data.scenes),
    };
  }

  /**
   * Upload an audio or video file: a local file (`filePath`), or the link to one (`source_url`),
   * exactly one (checked before anything is sent). With `include_scenes: true` the picture of a video file is
   * analyzed as well, next to its transcription: follow `file_info.scenes_status` with
   * {@link VidNavigatorClient.getFile}, which returns the scenes once it is `completed`. An audio
   * file has no picture: its `scenes_status` is `failed`, with `frames_not_available`.
   *
   * With `include_speakers: true`, each segment of the transcript that `getFile` returns has a
   * `speaker` label. The choice is made at the upload, and `retryFileProcessing` keeps it.
   *
   * A link that clearly gives no file throws `BadRequestError` (`source_url_unavailable`,
   * `unsupported_url`, ...). When that is only found out later, the file ends as `failed`, and its
   * `file_info.error_message` says why; `retryFileProcessing` tries the link again.
   */
  async uploadFile(options: {
    /** Path of the local file. */
    filePath?: string;
    /**
     * The link of a public audio or video file, in place of `filePath`. It must lead to the file
     * itself, without a sign-in, and stay valid while the file is `processing`. For the page of a
     * video on a platform, use `transcribe` or `watch`.
     */
    source_url?: string;
    wait_for_completion?: boolean;
    namespace_ids?: string[];
    /** Default false. `true` also analyzes the scenes of the file (video files only). */
    include_scenes?: boolean;
    /**
     * Add a `speaker` label (`'A'`, `'B'`, ...) to each segment of the transcript that `getFile`
     * returns. The labels tell the voices of the file apart; they do not identify people. With the
     * `transcript_text` of `getFile`, the text has one line per speaker turn, each starting with
     * its label (`A: ...`). Default `false`.
     */
    include_speakers?: boolean;
  }): Promise<UploadFileResult> {
    requireExactlyOne(options, ['filePath', 'source_url']);
    const { filePath, ...fields } = options;
    let payload: FormData | typeof fields = fields; // a link goes as JSON, a file as a form
    let headers: Record<string, string> | undefined;
    if (filePath) {
      const form = new FormData();
      form.append('file', fs.createReadStream(filePath));
      if (options.wait_for_completion) {
        form.append('wait_for_completion', 'true');
      }
      if (options.namespace_ids?.length) {
        form.append('namespace_ids', JSON.stringify(options.namespace_ids));
      }
      appendOptionalFormField(form, 'include_scenes', options.include_scenes);
      appendOptionalFormField(form, 'include_speakers', options.include_speakers);
      payload = form;
      headers = form.getHeaders();
    }

    try {
      const response = await this.client.post<{
        file_id: string;
        file_name: string;
        message: string;
        note?: string;
        data?: { file_info: FileInfoJSON };
      } & (
        | Pick<UploadFileSuccessResult, 'status' | 'file_status'>
        | Pick<UploadFileAcceptedResult, 'status' | 'file_status'>
      )>('/upload/file', payload, { headers });

      const body = response.data;
      const fileInfo = body.data?.file_info ? FileInfo.fromJSON(body.data.file_info) : undefined;
      if (body.status === 'accepted') {
        return {
          status: 'accepted',
          file_id: body.file_id,
          file_name: body.file_name,
          file_status: body.file_status,
          message: body.message,
          note: body.note,
          file_info: fileInfo,
        };
      }
      return {
        status: 'success',
        file_id: body.file_id,
        file_name: body.file_name,
        file_status: body.file_status,
        message: body.message,
        file_info: fileInfo!,
      };
    } catch (error: any) {
      if (axios.isAxiosError(error) && error.response) {
        throw buildApiError(error.response.status, error.response.data, error.message);
      }
      throw new VidNavigatorError(error.message);
    }
  }

  async deleteFile(file_id: string): Promise<{ file_id: string; file_name: string; message: string }> {
    const response = await this.request<
      ApiSuccessResponse<{ file_id: string; file_name: string; message: string }>
    >('DELETE', `/file/${file_id}/delete`);
    return response.data;
  }

  async getFileUrl(file_id: string): Promise<{ file_id: string; file_url: string }> {
    const response = await this.request<
      ApiSuccessResponse<{ file_id: string; file_url: string }>
    >('GET', `/file/${file_id}/url`);
    return response.data;
  }

  async retryFileProcessing(
    file_id: string
  ): Promise<{ file_id: string; file_name: string; file_status: string; message: string }> {
    const response = await this.request<
      ApiSuccessResponse<{
        file_id: string;
        file_name: string;
        file_status: string;
        message: string;
      }>
    >('POST', `/file/${file_id}/retry`);
    return response.data;
  }

  /**
   * Start the scene analysis of a file already uploaded: what its picture shows, scene by scene,
   * with the text readable on screen. The scenes of a file are analyzed once and kept with it.
   *
   * The answer has `scenes_status` `processing` when the analysis was started or is already
   * running, and `completed` when the scenes are already there (nothing new is started). Follow
   * `file_info.scenes_status` with {@link VidNavigatorClient.getFile}, which returns the scenes
   * once it is `completed`; `extractFileData` reads them with `include_scenes: true`.
   *
   * Calls `POST /watch/file` with `{ file_id }`. An audio file has no picture: the call throws
   * `BadRequestError` with `error_code` `frames_not_available`.
   */
  async watchFile(file_id: string): Promise<WatchFileResult> {
    const response = await this.request<ApiSuccessResponse<WatchFileResult>>('POST', '/watch/file', { file_id });
    return response.data;
  }

  async cancelFileUpload(
    file_id: string
  ): Promise<{ file_id: string; file_name: string; message: string }> {
    const response = await this.request<
      ApiSuccessResponse<{ file_id: string; file_name: string; message: string }>
    >('POST', `/file/${file_id}/cancel`);
    return response.data;
  }
  //endregion

  //region --- Namespaces ---
  async getNamespaces(): Promise<Namespace[]> {
    const response = await this.request<ApiSuccessResponse<NamespaceJSON[]>>('GET', '/namespaces');
    return response.data.map((n) => Namespace.fromJSON(n));
  }

  async createNamespace(payload: { name: string }): Promise<Namespace> {
    const response = await this.request<ApiSuccessResponse<NamespaceJSON>>('POST', '/namespaces', payload);
    return Namespace.fromJSON(response.data);
  }

  async updateNamespace(namespace_id: string, payload: { name: string }): Promise<{ message: string }> {
    const body = await this.request<{ status: string; message: string }>(
      'PUT',
      `/namespaces/${namespace_id}`,
      payload
    );
    return { message: body.message };
  }

  async deleteNamespace(namespace_id: string): Promise<{ message: string }> {
    const body = await this.request<{ status: string; message: string }>(
      'DELETE',
      `/namespaces/${namespace_id}`
    );
    return { message: body.message };
  }

  async updateFileNamespaces(
    file_id: string,
    payload: { namespace_ids: string[] }
  ): Promise<{ message: string; namespace_ids: string[]; namespaces: NamespaceRef[] }> {
    const body = await this.request<{
      status: string;
      message: string;
      data: { namespace_ids: string[]; namespaces: NamespaceRefJSON[] };
    }>('PUT', `/file/${file_id}/namespaces`, payload);
    return {
      message: body.message,
      namespace_ids: body.data.namespace_ids,
      namespaces: body.data.namespaces.map(NamespaceRef.fromJSON),
    };
  }
  //endregion

  //region --- X posts ---
  /**
   * Structured claim analysis of an X/Twitter tweet. Blocking convenience wrapper around
   * {@link VidNavigatorClient.tweetStatement}: submits to `POST /tweet/statement/async` and polls.
   * With `include_scenes: true`, what the post's video and the quoted post's video show is read
   * as well, and the result has `frames_analyzed`.
   */
  async getTweetStatement(
    payload: TweetStatementPayload,
    options?: RunOptions<TweetStatementAsyncJob>
  ): Promise<TweetStatement> {
    return this.tweetStatement(payload, options);
  }
  //endregion

  //region --- Extraction ---
  /**
   * Structured-data extraction from an online video. Blocking convenience wrapper around
   * {@link VidNavigatorClient.extractVideo}: submits to `POST /extract/async` and polls, so
   * media of any length works. The result carries the extracted `data` and the video's `video_info`.
   * With `include_scenes: true` the fields are extracted from the transcript and from what the video
   * shows, and the result also has `frames_analyzed`. Add `include_transcript: false` to extract from
   * what it shows alone.
   */
  async extractVideoData(
    payload: ExtractVideoDataPayload | ExtractVideoDataMultipartPayload,
    options?: PollOptions<ExtractVideoAsyncJob>
  ): Promise<ExtractDataResult> {
    const { include_usage, ...input } = payload;
    return this.extractVideo(input as ExtractVideoInput, { ...options, include_usage });
  }

  /**
   * Structured-data extraction from an uploaded file. With `include_scenes: true` the fields are
   * extracted from the transcript of the file and its scenes together, and the result has
   * `frames_analyzed`. The scenes are the ones kept with the file: ask for them at the upload
   * (`include_scenes`) or with {@link VidNavigatorClient.watchFile}. A file that has none
   * is refused with `ScenesNotAvailableError` (HTTP 409).
   */
  async extractFileData(
    payload: ExtractFileDataPayload | ExtractFileDataMultipartPayload
  ): Promise<ExtractDataResult> {
    checkSchemaInput(payload);
    type ExtractFileBody = {
      status: 'success';
      data: Record<string, unknown>;
      file_info?: FileInfoJSON;
      schema?: ExtractionSchema;
      evidence?: ExtractionEvidence;
      usage?: UsageBlockJSON;
    } & SceneNotes;
    let body: ExtractFileBody;

    if ('schemaFilePath' in payload) {
      const form = new FormData();
      form.append('file_id', payload.file_id);
      form.append('schema', fs.createReadStream(payload.schemaFilePath));
      appendOptionalFormField(form, 'what_to_extract', payload.what_to_extract);
      appendOptionalFormField(form, 'include_scenes', payload.include_scenes);
      appendOptionalFormField(form, 'include_transcript', payload.include_transcript);
      appendOptionalFormField(form, 'include_usage', payload.include_usage);
      body = await this.request<ExtractFileBody>('POST', '/extract/file', form, undefined, form.getHeaders());
    } else {
      body = await this.request<ExtractFileBody>('POST', '/extract/file', payload);
    }

    return {
      data: body.data,
      file_info: body.file_info ? FileInfo.fromJSON(body.file_info) : undefined,
      ...pickSceneNotes(body),
      ...(body.schema ? { schema: body.schema } : {}),
      ...(body.evidence ? { evidence: body.evidence } : {}),
      usage: body.usage ? UsageBlock.fromJSON(body.usage) : undefined,
    };
  }
  //endregion

  //region --- Search ---
  /**
   * Search YouTube, then analyse each video found (`analyze: true`): the same search as without
   * `analyze`, with the same parameters (`query` or `cursor`, `max_results`, `focus`,
   * `upload_date`, `type`, `length`, `features`, `include_shorts`, `country`, `include_usage`) and
   * the same pages, then each video read and analysed against the query
   * (`POST /youtube/search` with `analyze: true`). `purpose` sets what the analysis looks for.
   *
   * Each result is a {@link YouTubeAnalyzedVideo}: the listed video with its likes, the exact day
   * it was published, a summary, the people, places and subjects it mentions, its best moment for
   * the query and a relevance score. The best matches come first or, with
   * `focus: 'popularity'`, the videos that answer the query, most viewed first. `max_results` is
   * also capped by your plan's limit. Pass `next_cursor` back as `cursor`, with `analyze: true`,
   * to analyse the next results.
   *
   * If credits run out mid-analysis, the API answers HTTP 402 with `status: "partial"` and the
   * videos found (with their analysis when it was done). The SDK returns that partial answer
   * (`status: 'partial'`, `error_code`, `results`, `next_cursor`, and `usage` when asked) instead
   * of throwing.
   *
   * Needs `query` or `cursor`: without one it throws `VidNavigatorError` before anything is sent.
   * A shorter configured timeout is raised to 60 s for this call, as for the lists, never lowered.
   */
  searchYouTube(payload: SearchYouTubeAIPayload): Promise<SearchYouTubeResult>;
  /**
   * Search YouTube without analysis, the default (`analyze` false or left out): YouTube's own
   * results, exactly as {@link VidNavigatorClient.listYouTubeSearch} returns them
   * (`POST /youtube/search` with `analyze: false`), with the same parameters, a `cursor` for the
   * next page and the same errors. Pass `analyze: true` to analyse the videos found; `purpose`
   * without it throws `VidNavigatorError` before anything is sent.
   */
  searchYouTube(payload: SearchYouTubeListPayload): Promise<ListYouTubeSearchResult>;
  /**
   * Search YouTube with `analyze` given as a `boolean` that is not known in advance (a flag of
   * yours): the same parameters either way; the videos analysed when it is `true`, YouTube's own
   * results when it is `false` (then `purpose` throws). The answer is either result; with
   * `analyze: true` or no `analyze` written out, TypeScript knows which.
   */
  searchYouTube(payload: SearchYouTubeFlagPayload): Promise<SearchYouTubeResult | ListYouTubeSearchResult>;
  async searchYouTube(
    payload: SearchYouTubeFlagPayload | SearchYouTubeListPayload
  ): Promise<SearchYouTubeResult | ListYouTubeSearchResult> {
    const { body, analyze } = youtubeSearchBody(payload);
    return analyze ? this.analyzeYouTubeSearch(body) : this.listYouTubeResults('/youtube/search', body);
  }

  /** `searchYouTube` with `analyze: true`: posts the body and parses the answer, a 402 partial one included. */
  private async analyzeYouTubeSearch(body: Record<string, unknown>): Promise<SearchYouTubeResult> {
    let response: {
      status?: 'success' | 'partial';
      error_code?: string;
      data: {
        results?: YouTubeAnalyzedVideoJSON[];
        query: string;
        total_found: number;
        next_cursor?: string | null;
        explanation?: string;
      };
      usage?: UsageBlockJSON;
    };

    try {
      // The list first, then the analysis: at least the lists' timeout, never a shorter one.
      response = await this.request('POST', '/youtube/search', body, undefined, undefined, YOUTUBE_LIST_TIMEOUT_MS);
    } catch (error: any) {
      const details = error?.details;
      if (error instanceof PaymentRequiredError && details?.status === 'partial' && details?.data) {
        response = details;
      } else {
        throw error;
      }
    }

    return {
      results: (response.data.results ?? []).map(YouTubeAnalyzedVideo.fromJSON),
      query: response.data.query,
      total_found: response.data.total_found,
      next_cursor: response.data.next_cursor ?? null,
      explanation: response.data.explanation,
      usage: response.usage ? UsageBlock.fromJSON(response.usage) : undefined,
      status: response.status,
      error_code: response.error_code,
    };
  }

  /**
   * YouTube's own search results, without AI (`POST /youtube/search` with `analyze: false`): each
   * video as YouTube lists it, with its title, length, views, age (`published_text`, and
   * `published_at` worked out from it) and channel, and Shorts and live broadcasts flagged. Up to
   * 100 results per call (`max_results`, default 20). The same as
   * {@link VidNavigatorClient.searchYouTube} without `analyze`.
   *
   * Filters: `upload_date`, `type` (`'all'`, `'videos'` without Shorts, `'shorts'` Shorts only),
   * `length` (`'short'`, `'medium'`, `'long'`), `features` (all must match) and `include_shorts`.
   * `country` sets the country the search is made from (default `'us'`).
   *
   * For the next results, pass `next_cursor` back as `cursor` (the query and the filters
   * travel in it). `next_cursor` is `null` when YouTube has no more; a page can hold fewer
   * results than `max_results` while it is set. A video can occasionally come back on a later page.
   *
   * Needs `query` or `cursor`. Only the fields you give are sent. A value the API does not accept
   * (an unknown `country`, `type: 'shorts'` with `include_shorts: false`...) throws `BadRequestError`
   * (`error_code` `invalid_parameter`); a cursor from another call or altered throws `BadRequestError`
   * (`error_code` `invalid_cursor`); `ServerError` with `error_code` `youtube_unavailable` (HTTP 502)
   * means YouTube did not answer: retry later.
   */
  async listYouTubeSearch(payload: ListYouTubeSearchPayload): Promise<ListYouTubeSearchResult> {
    refusePurposeWithoutAnalyze((payload ?? {}) as Record<string, unknown>);
    const body = { ...cursorListBody(payload, 'query'), analyze: false };
    return this.listYouTubeResults('/youtube/search', body);
  }

  /**
   * YouTube broadcasts live now for a query, without AI (`POST /youtube/live/search`): each one as
   * YouTube lists it, with `is_live: true` and `live_viewers` (the people watching now), and no
   * `duration` or `published_text`. Up to 100 per call (`max_results`, default 20), in YouTube's
   * order or most viewed first (`focus: 'popularity'`). `features` and `country` work as in
   * {@link VidNavigatorClient.listYouTubeSearch}.
   *
   * For the next broadcasts, pass `next_cursor` back as `cursor` (the query and the filters travel
   * in it). `next_cursor` is `null` when YouTube has no more.
   *
   * Needs `query` or `cursor`. Only the fields you give are sent: `type`, `length`, `upload_date`
   * and `include_shorts` do not apply to live broadcasts and the API refuses them with
   * `BadRequestError`. A cursor from `listYouTubeSearch` or altered throws `BadRequestError`
   * (`error_code` `invalid_cursor`); `ServerError` with `error_code` `youtube_unavailable`
   * (HTTP 502) means YouTube did not answer: retry later.
   */
  async listYouTubeLive(payload: ListYouTubeLivePayload): Promise<ListYouTubeSearchResult> {
    return this.listYouTubeResults('/youtube/live/search', cursorListBody(payload, 'query'));
  }

  /** Posts a YouTube search body and parses the answer shared by `listYouTubeSearch` and `listYouTubeLive`. */
  private async listYouTubeResults(url: string, body: Record<string, unknown>): Promise<ListYouTubeSearchResult> {
    const response = await this.request<
      ApiSuccessResponse<{
        results?: YouTubeListedVideoJSON[];
        query: string;
        total_found: number;
        next_cursor?: string | null;
      }>
    >('POST', url, body, undefined, undefined, YOUTUBE_LIST_TIMEOUT_MS);

    return {
      results: (response.data.results ?? []).map(YouTubeListedVideo.fromJSON),
      query: response.data.query,
      total_found: response.data.total_found,
      next_cursor: response.data.next_cursor ?? null,
      usage: response.usage ? UsageBlock.fromJSON(response.usage) : undefined,
    };
  }

  /**
   * The videos of a YouTube channel, without AI (`POST /youtube/channel`): its Videos tab, newest
   * first by default (`sort`: `'latest'`, `'popular'` or `'oldest'`), each video as YouTube lists
   * it, and the channel's details in `channel`. The channel's Shorts and the recordings of its Live
   * tab are not listed. Up to 300 videos per call (`max_results`, default 30).
   *
   * `channel` takes the channel's URL, its handle (`@FRANCE24`) or its channel ID (`UC...`). For
   * the next videos, pass `next_cursor` back as `cursor` (the channel and the sort travel
   * in it). `next_cursor` is `null` at the end of the list; a page can hold fewer videos than
   * `max_results` while it is set.
   *
   * Needs `channel` or `cursor`. Only the fields you give are sent. Throws `NotFoundError`
   * (`error_code` `channel_not_found`) when there is no channel at this address, `BadRequestError`
   * with `error_code` `invalid_channel` when `channel` is not a channel address (a video URL, free
   * text...) or `invalid_cursor` when the cursor is from another call or altered, and `ServerError`
   * with `error_code` `youtube_unavailable` (HTTP 502) when YouTube did not answer: retry later.
   */
  async listYouTubeChannelVideos(payload: ListYouTubeChannelVideosPayload): Promise<ListYouTubeChannelVideosResult> {
    const response = await this.request<
      ApiSuccessResponse<{
        channel: YouTubeChannelJSON;
        videos?: YouTubeListedVideoJSON[];
        total_found: number;
        next_cursor?: string | null;
      }>
    >('POST', '/youtube/channel', cursorListBody(payload, 'channel'), undefined, undefined, YOUTUBE_LIST_TIMEOUT_MS);

    return {
      channel: YouTubeChannel.fromJSON(response.data.channel),
      videos: (response.data.videos ?? []).map(YouTubeListedVideo.fromJSON),
      total_found: response.data.total_found,
      next_cursor: response.data.next_cursor ?? null,
      usage: response.usage ? UsageBlock.fromJSON(response.usage) : undefined,
    };
  }

  /**
   * One YouTube live, right away (`POST /youtube/live/info`, no job): by `video_id`, `url` or
   * `channel`, exactly one (checked before anything is sent). A channel gives the live it
   * broadcasts now, or the one it has scheduled.
   *
   * `live` is the live as its watch page shows it: `status` (`'live'`, `'upcoming'` or `'ended'`),
   * `is_live`, `viewers` (watching now), `views` (once it has ended), `likes`, `date_text`
   * (YouTube's own date line), the description, the channel with its subscribers, and
   * `chat_enabled`. With `include_comments: true` the result also has `comments`, the latest chat
   * messages (newest first, up to `comments_limit`, max 100; YouTube keeps only about the last 70
   * available here), Super Chats and Super Stickers with their `amount`, and `pinned_comment`. A
   * live that has ended, or whose chat is off, has no comments (`[]`).
   *
   * Throws `NotFoundError` (`error_code` `live_not_found`) when the video does not exist, is
   * private or was never a live (a premiere included), or the channel does not exist or has no
   * live; `BadRequestError` (`invalid_video_id`, `invalid_url`, `invalid_channel`, or a
   * `comments_limit` outside 1-100); `ServerError` with `error_code` `youtube_unavailable`
   * (HTTP 502) when YouTube did not answer: retry later. Billing: 1 `residential_request`, with or
   * without `include_comments`; not billed when there is no such live, nor when YouTube does not
   * answer.
   */
  async getYouTubeLiveInfo(payload: YouTubeLiveInfoRequest): Promise<YouTubeLiveInfoResult> {
    requireExactlyOne(payload, ['video_id', 'url', 'channel']);
    // It usually answers in 1-2 s, and the API asks for a client timeout of 60 s: the lists' minimum.
    const response = await this.request<ApiSuccessResponse<YouTubeLiveInfoResultJSON>>(
      'POST',
      '/youtube/live/info',
      payload,
      undefined,
      undefined,
      YOUTUBE_LIST_TIMEOUT_MS
    );
    const result = youtubeLiveInfoResultFromJSON(response.data);
    if (response.usage) result.usage = UsageBlock.fromJSON(response.usage);
    return result;
  }

  // --- Snapchat, without AI: every call answers at once ---

  /** Posts one Snapchat, Facebook or Instagram body and returns the `data` of the answer with its `usage`, when asked. */
  private async postForData<D extends object>(
    path: string,
    payload: object,
    minTimeoutMs?: number
  ): Promise<{ data: D; usage?: UsageBlock }> {
    const response = await this.request<ApiSuccessResponse<D>>('POST', path, payload, undefined, undefined, minTimeoutMs);
    return { data: response.data, usage: response.usage ? UsageBlock.fromJSON(response.usage) : undefined };
  }

  /**
   * Search Snapchat by keyword, as snapchat.com's search shows it to a visitor from `country`
   * (ISO 3166-1 alpha-2, lowercase or uppercase, default `FR`), without AI: Spotlight videos
   * (about 20), public profiles, places and related hashtags. One page per search: there is no
   * next page. A place found here goes to `getSnapchatPlaceSnaps()`, a profile to
   * `getSnapchatProfile()`, a hashtag to `getSnapchatHashtagVideos()`.
   *
   * Throws `BadRequestError` for an invalid parameter; `ServerError` with `error_code`
   * `snapchat_unavailable` (HTTP 502) when Snapchat did not answer: retry later.
   */
  async searchSnapchat(payload: SnapchatSearchRequest): Promise<SnapchatSearchResult> {
    const { data, usage } = await this.postForData<{
      query: string;
      country: string;
      videos?: SnapchatVideoJSON[];
      profiles?: SnapchatProfileResult[];
      places?: SnapchatPlace[];
      related_hashtags?: string[];
      total_found?: number;
    }>('/snapchat/search', payload);
    const result: SnapchatSearchResult = {
      query: data.query,
      country: data.country,
      videos: snapchatVideosFromJSON(data.videos),
      profiles: data.profiles ?? [],
      places: data.places ?? [],
      related_hashtags: data.related_hashtags ?? [],
      total_found: data.total_found ?? 0,
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * The Spotlight videos on a Snapchat hashtag's page (about 30), without AI. `hashtag` is one
   * hashtag, with or without its `#`.
   *
   * Snapchat makes a page for some hashtags only: for the others it throws `NotFoundError`
   * (`error_code` `hashtag_not_found`), and `searchSnapchat()` with the same word finds their
   * videos. `ServerError` with `error_code` `snapchat_unavailable` (HTTP 502): retry later.
   */
  async getSnapchatHashtagVideos(payload: SnapchatHashtagRequest): Promise<SnapchatHashtagResult> {
    const { data, usage } = await this.postForData<{
      hashtag: string;
      videos?: SnapchatVideoJSON[];
      related_topics?: string[];
      total_found?: number;
    }>('/snapchat/hashtag', payload);
    const result: SnapchatHashtagResult = {
      hashtag: data.hashtag,
      videos: snapchatVideosFromJSON(data.videos),
      related_topics: data.related_topics ?? [],
      total_found: data.total_found ?? 0,
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * The Spotlight videos on a Snapchat topic's page (about 20 to 25) and the topics Snapchat
   * relates to it, without AI. `topic` takes words (`real madrid`), the topic as written in its
   * address (`real-madrid`) or its URL (`https://www.snapchat.com/topic/real-madrid`).
   *
   * Throws `NotFoundError` (`error_code` `topic_not_found`) when there is no such topic;
   * `ServerError` with `error_code` `snapchat_unavailable` (HTTP 502): retry later.
   */
  async getSnapchatTopicVideos(payload: SnapchatTopicRequest): Promise<SnapchatTopicResult> {
    const { data, usage } = await this.postForData<{
      topic: string;
      videos?: SnapchatVideoJSON[];
      related_topics?: string[];
      total_found?: number;
    }>('/snapchat/topic', payload);
    const result: SnapchatTopicResult = {
      topic: data.topic,
      videos: snapchatVideosFromJSON(data.videos),
      related_topics: data.related_topics ?? [],
      total_found: data.total_found ?? 0,
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * Snapchat's Spotlight feed for a country (`country`, default `US`): the videos Snapchat
   * recommends there now, without AI. Up to 100 videos per call (`max_results`, default 20).
   * `next_cursor` gets the next videos: send it back as `cursor`; it is `null` at the end of the
   * feed, or after about 1,000 videos. The feed gives no duration, keywords or blocked countries:
   * `getSnapchatVideo()` gives them for one video.
   *
   * Throws `BadRequestError` for an invalid parameter; `ServerError` with `error_code`
   * `snapchat_unavailable` (HTTP 502): retry later.
   */
  async getSnapchatTrendingVideos(payload: SnapchatTrendingRequest = {}): Promise<SnapchatTrendingResult> {
    const { data, usage } = await this.postForData<{
      country: string;
      videos?: SnapchatVideoJSON[];
      total_found?: number;
      next_cursor?: string | null;
    }>('/snapchat/trending', payload);
    const result: SnapchatTrendingResult = {
      country: data.country,
      videos: snapchatVideosFromJSON(data.videos),
      total_found: data.total_found ?? 0,
      next_cursor: data.next_cursor ?? null,
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * The latest public snaps posted at a place (a city, a district, a landmark), as the place's
   * page on Snapchat shows them, without AI: usually 20 to 30 snaps of the last hours for a big
   * city, older ones for a quieter place, none for some regions. Snapchat refreshes a place's page
   * about once an hour. `place` takes the place's name (the first place Snapchat finds for it; the
   * others are in `other_places`), its page URL or its ID; `searchSnapchat()` finds places too.
   * Snapchat gives the place's position, not the snaps'.
   *
   * Throws `NotFoundError` (`error_code` `place_not_found`) when there is no such place;
   * `ServerError` with `error_code` `snapchat_unavailable` (HTTP 502): retry later.
   */
  async getSnapchatPlaceSnaps(payload: SnapchatPlaceRequest): Promise<SnapchatPlaceResult> {
    const { data, usage } = await this.postForData<{
      place: SnapchatPlace;
      snaps?: SnapchatPlaceSnapJSON[];
      other_places?: SnapchatPlace[];
      total_found?: number;
    }>('/snapchat/geo/search', payload);
    const result: SnapchatPlaceResult = {
      place: data.place,
      snaps: (data.snaps ?? []).map(snapchatPlaceSnapFromJSON),
      other_places: data.other_places ?? [],
      total_found: data.total_found ?? 0,
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * A public Snapchat profile (a creator, a public figure, a business), without AI: its details,
   * its Spotlight videos, its current story and its highlights (stories saved on the profile).
   * `username` takes the username, `@username` or the profile's URL. With `include_snaps: true`,
   * the story and each highlight come with their snaps: the address of each image and video.
   *
   * Throws `NotFoundError` (`error_code` `profile_not_found`) when there is no such profile;
   * `ServerError` with `error_code` `snapchat_unavailable` (HTTP 502): retry later.
   */
  async getSnapchatProfile(payload: SnapchatProfileRequest): Promise<SnapchatProfileResultData> {
    const { data, usage } = await this.postForData<{
      profile: SnapchatProfile;
      spotlights?: SnapchatVideoJSON[];
      story?: SnapchatStoryJSON | null;
      highlights?: SnapchatStoryJSON[];
    }>('/snapchat/profile', payload);
    const result: SnapchatProfileResultData = {
      profile: data.profile,
      spotlights: snapchatVideosFromJSON(data.spotlights),
      story: data.story ? snapchatStoryFromJSON(data.story) : null,
      highlights: (data.highlights ?? []).map(snapchatStoryFromJSON),
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * One Spotlight video's details, without AI: title, the creator's caption, Snapchat's
   * description, date, length, counts, creator, the address of the video file and, when Snapchat
   * made one, of its transcript. `url` takes a Spotlight link or a share link that leads to one.
   *
   * Throws `NotFoundError` (`error_code` `video_not_found`) when the video does not exist,
   * `BadRequestError` (`invalid_url`) when the link is not a Spotlight link; `ServerError` with
   * `error_code` `snapchat_unavailable` (HTTP 502): retry later.
   */
  async getSnapchatVideo(payload: SnapchatVideoRequest): Promise<SnapchatVideoResult> {
    const { data, usage } = await this.postForData<{ video: SnapchatVideoJSON }>('/snapchat/video', payload);
    const result: SnapchatVideoResult = { video: snapchatVideoFromJSON(data.video) };
    if (usage) result.usage = usage;
    return result;
  }

  // --- Facebook, without AI: every call answers at once ---

  /**
   * Search Facebook's public posts by keyword, without AI: the text, author, date, counts, photos,
   * videos and links of each post. Up to 100 posts per call (`max_results`, default 10).
   *
   * `sort: 'latest'` (default) gives the newest posts first. For days in the past, `'top'`,
   * Facebook's own order, often finds more. Facebook widens a search with near words, more so with
   * `'latest'`: `match: 'all_words'` keeps only the posts that hold every word of `query`, so fewer
   * posts, sometimes none. `country` is whose Facebook results you get (default `FR`);
   * `location_id` puts the posts tagged at a Facebook place first. `after_datetime` and
   * `before_datetime` keep the posts of a period.
   *
   * `next_cursor` gets the next posts: send it back as `cursor`, alone or with `max_results` and
   * `include_usage` (the rest travels in it). It is `null` at the end; an answer can hold fewer
   * posts than `max_results`, or none, while it is set.
   *
   * Needs `query` or `cursor`: without one it throws `VidNavigatorError` before anything is sent.
   * Throws `BadRequestError` for an invalid parameter (`error_code` `invalid_parameter`) or a cursor
   * from another call or altered (`invalid_cursor`); `ServerError` with `error_code`
   * `facebook_unavailable` (HTTP 502) when Facebook did not answer: retry in a moment.
   */
  async searchFacebook(payload: FacebookSearchRequest): Promise<FacebookSearchResult> {
    const { data, usage } = await this.postForData<{
      query: string;
      sort: FacebookSearchResult['sort'];
      match: FacebookSearchResult['match'];
      country: string;
      posts?: FacebookPostJSON[];
      total_found?: number;
      next_cursor?: string | null;
    }>('/facebook/search', cursorListBody(payload, 'query'), FACEBOOK_TIMEOUT_MS);
    const result: FacebookSearchResult = {
      query: data.query,
      sort: data.sort,
      match: data.match,
      country: data.country,
      posts: facebookPostsFromJSON(data.posts),
      total_found: data.total_found ?? 0,
      next_cursor: data.next_cursor ?? null,
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * The posts of a Facebook page, public profile or public group, newest first, without AI, and
   * where they come from in `source`. Up to 100 posts per call (`max_results`, default 10). `url`
   * takes the address; for a page, its username (`example.page`) or its numeric ID works too.
   * `after_datetime` and `before_datetime` keep the posts of a period.
   *
   * `next_cursor` gets the next posts: send it back as `cursor`, alone or with `max_results` and
   * `include_usage` (the rest travels in it). It is `null` at the end; an answer can hold fewer
   * posts than `max_results`, or none, while it is set: the posts of a group between two past dates
   * come after all its newer ones.
   *
   * Needs `url` or `cursor`: without one it throws `VidNavigatorError` before anything is sent.
   * Throws `NotFoundError` when there is no public page, profile or group at this address
   * (`error_code` `source_not_found`) or when its posts are not public (`source_not_public`);
   * `BadRequestError` when `url` is not the address of one (`invalid_url`), for an invalid parameter
   * (`invalid_parameter`) or a cursor from another call or altered (`invalid_cursor`);
   * `ServerError` with `error_code` `facebook_unavailable` (HTTP 502): retry in a moment.
   */
  async listFacebookPosts(payload: FacebookPostsRequest): Promise<FacebookPostsResult> {
    const { data, usage } = await this.postForData<{
      source: FacebookPostsResult['source'];
      posts?: FacebookPostJSON[];
      total_found?: number;
      next_cursor?: string | null;
    }>('/facebook/posts', cursorListBody(payload, 'url'), FACEBOOK_TIMEOUT_MS);
    const result: FacebookPostsResult = {
      source: data.source,
      posts: facebookPostsFromJSON(data.posts),
      total_found: data.total_found ?? 0,
      next_cursor: data.next_cursor ?? null,
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * One public Facebook post, with its counts at the time of the call, without AI. `url` takes the
   * address of a post, a photo, a video, a reel or a group post, or a share link that leads to one
   * (`fb.watch`, `facebook.com/share/...`). For its comments, use
   * {@link VidNavigatorClient.listFacebookComments}.
   *
   * Throws `NotFoundError` (`error_code` `post_not_found`) when there is no public post at this
   * address, `BadRequestError` (`invalid_url`) when `url` is not the address of a post;
   * `ServerError` with `error_code` `facebook_unavailable` (HTTP 502): retry in a moment.
   */
  async getFacebookPost(payload: FacebookPostRequest): Promise<FacebookPostResult> {
    const { data, usage } = await this.postForData<{ post: FacebookPostJSON }>('/facebook/post', payload, FACEBOOK_TIMEOUT_MS);
    const result: FacebookPostResult = { post: facebookPostFromJSON(data.post) };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * The comments of a public Facebook post, each followed by its replies, without AI. Up to 200 per
   * call (`max_results`, default 30), replies included; `include_replies: false` leaves the replies
   * out. `url` takes the same addresses as {@link VidNavigatorClient.getFacebookPost}.
   * `sort: 'top'` (default) is Facebook's own order, `'latest'` newest first.
   *
   * The list is flat: `depth` is 0 for a comment and 1 or more for a reply, whose `parent_id` is the
   * ID of what it answers. Facebook counts comments it does not show to everyone: a whole list can
   * hold fewer comments than `post.comments`.
   *
   * `next_cursor` gets the next comments: send it back as `cursor`, alone or with `max_results` and
   * `include_usage` (the rest travels in it). It is `null` at the end; an answer can hold fewer
   * comments than `max_results`, or none, while it is set.
   *
   * Needs `url` or `cursor`: without one it throws `VidNavigatorError` before anything is sent.
   * Throws `NotFoundError` (`error_code` `post_not_found`) when there is no public post at this
   * address; `BadRequestError` when `url` is not the address of a post (`invalid_url`), for an
   * invalid parameter (`invalid_parameter`) or a cursor from another call or altered
   * (`invalid_cursor`); `ServerError` with `error_code` `facebook_unavailable` (HTTP 502): retry in
   * a moment.
   */
  async listFacebookComments(payload: FacebookCommentsRequest): Promise<FacebookCommentsResult> {
    const { data, usage } = await this.postForData<{
      post: FacebookCommentsResult['post'];
      sort: FacebookCommentsResult['sort'];
      comments?: FacebookCommentJSON[];
      total_found?: number;
      next_cursor?: string | null;
    }>('/facebook/comments', cursorListBody(payload, 'url'), FACEBOOK_TIMEOUT_MS);
    const result: FacebookCommentsResult = {
      post: data.post,
      sort: data.sort,
      comments: (data.comments ?? []).map(facebookCommentFromJSON),
      total_found: data.total_found ?? 0,
      next_cursor: data.next_cursor ?? null,
    };
    if (usage) result.usage = usage;
    return result;
  }

  // --- Instagram, without AI: every call answers at once ---

  /**
   * The popular Instagram reels of a keyword, without AI: caption, date, views, likes, comments and
   * creator, up to 24 per call. It is a short list, usually fewer than 100 reels in all, rarely
   * recent, and empty for many keywords: try a shorter or more common word. To follow what is
   * published now, list the reels of a creator with {@link VidNavigatorClient.listInstagramReels}.
   *
   * `next_cursor` gets the next reels: send it back as `cursor` (the words travel in it). It is
   * `null` at the end of the list.
   *
   * Needs `query` or `cursor`: without one it throws `VidNavigatorError` before anything is sent.
   * Throws `BadRequestError` for an invalid parameter (`error_code` `invalid_parameter`) or a cursor
   * from another call or altered (`invalid_cursor`); `ServerError` with `error_code`
   * `instagram_unavailable` (HTTP 502) when Instagram did not answer: retry in a few minutes.
   */
  async searchInstagram(payload: InstagramSearchRequest): Promise<InstagramSearchResult> {
    const body = cursorListBody(payload, 'query');
    // The cursor already carries the mode.
    if (!body.cursor && !body.mode) body.mode = 'popular';
    const { data, usage } = await this.postForData<{
      query: string;
      mode: string;
      posts?: InstagramPostJSON[];
      total_found?: number;
      next_cursor?: string | null;
    }>('/instagram/search', body, INSTAGRAM_TIMEOUT_MS);
    const result: InstagramSearchResult = {
      query: data.query,
      mode: data.mode,
      posts: instagramPostsFromJSON(data.posts),
      total_found: data.total_found ?? 0,
      next_cursor: data.next_cursor ?? null,
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * One Instagram profile, without AI: name, bio, links, number of followers, picture and highlights
   * (the stories kept on the profile). `username` takes the username, `@username` or the address of
   * the profile. A private profile is given too, with `private: true`: its posts and reels cannot be
   * listed. The number of posts of a profile is not available.
   *
   * Throws `NotFoundError` (`error_code` `profile_not_found`) when there is no profile at this
   * username, `BadRequestError` (`invalid_parameter`) when `username` is not one; `ServerError` with
   * `error_code` `instagram_unavailable` (HTTP 502): retry in a few minutes.
   */
  async getInstagramProfile(payload: InstagramProfileRequest): Promise<InstagramProfileLookupResult> {
    const { data, usage } = await this.postForData<{ profile: InstagramProfile }>('/instagram/profile', payload, INSTAGRAM_TIMEOUT_MS);
    const result: InstagramProfileLookupResult = { profile: data.profile };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * The posts of a public Instagram profile, without AI: photos, carousels, videos and reels, its
   * pinned posts first, then the latest ones, 12 per call. Each has its `caption`, `hashtags` and
   * `published_at_estimated`. This list has no views, likes, comments or exact date:
   * {@link VidNavigatorClient.listInstagramReels} gives the counts of the reels,
   * {@link VidNavigatorClient.getInstagramPost} the likes, the number of comments and the date of one post.
   *
   * `next_cursor` gets the next posts: send it back as `cursor` (the profile travels in it). It is
   * `null` at the end of the list.
   *
   * Needs `username` or `cursor`: without one it throws `VidNavigatorError` before anything is sent.
   * Throws `AccessDeniedError` (`error_code` `profile_private`) for a private profile,
   * `NotFoundError` (`profile_not_found`) when there is no profile at this username,
   * `BadRequestError` for an invalid parameter (`invalid_parameter`) or a cursor from another call or
   * altered (`invalid_cursor`); `ServerError` with `error_code` `instagram_unavailable` (HTTP 502):
   * retry in a few minutes.
   */
  async listInstagramPosts(payload: InstagramProfileListRequest): Promise<InstagramPostsResult> {
    const { data, usage } = await this.postForData<{
      username: string;
      posts?: InstagramPostJSON[];
      total_found?: number;
      next_cursor?: string | null;
    }>('/instagram/posts', cursorListBody(payload, 'username'), INSTAGRAM_TIMEOUT_MS);
    const result: InstagramPostsResult = {
      username: data.username,
      posts: instagramPostsFromJSON(data.posts),
      total_found: data.total_found ?? 0,
      next_cursor: data.next_cursor ?? null,
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * The reels of a public Instagram profile, without AI, the latest first, 12 per call, with their
   * `views`, `likes`, `comments` and `published_at_estimated`. This list has no caption, length or
   * exact date: {@link VidNavigatorClient.getInstagramPost} gives them for one reel. The `url` of a
   * reel works with `transcribe()`, `watch()` and `extractVideo()`.
   *
   * `next_cursor` gets the next reels: send it back as `cursor` (the profile travels in it). It is
   * `null` at the end of the list.
   *
   * Needs `username` or `cursor`: without one it throws `VidNavigatorError` before anything is sent.
   * It throws the same errors as {@link VidNavigatorClient.listInstagramPosts}.
   */
  async listInstagramReels(payload: InstagramProfileListRequest): Promise<InstagramReelsResult> {
    const { data, usage } = await this.postForData<{
      username: string;
      reels?: InstagramPostJSON[];
      total_found?: number;
      next_cursor?: string | null;
    }>('/instagram/reels', cursorListBody(payload, 'username'), INSTAGRAM_TIMEOUT_MS);
    const result: InstagramReelsResult = {
      username: data.username,
      reels: instagramPostsFromJSON(data.reels),
      total_found: data.total_found ?? 0,
      next_cursor: data.next_cursor ?? null,
    };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * One public Instagram post or reel, without AI: its caption, exact date, likes, number of comments
   * and creator, the address of its video file and, for a carousel, each photo and video in `media`.
   * The number of views is not available here: {@link VidNavigatorClient.listInstagramReels} gives it
   * for the reels of a profile.
   *
   * Throws `NotFoundError` (`error_code` `post_not_found`) when there is no public post at this
   * address, `BadRequestError` (`invalid_url`) when `url` is not the address of a post or reel;
   * `ServerError` with `error_code` `instagram_unavailable` (HTTP 502): retry in a few minutes.
   */
  async getInstagramPost(payload: InstagramPostRequest): Promise<InstagramPostResult> {
    const { data, usage } = await this.postForData<{ post: InstagramPostJSON }>('/instagram/post', payload, INSTAGRAM_TIMEOUT_MS);
    const result: InstagramPostResult = { post: instagramPostFromJSON(data.post) };
    if (usage) result.usage = usage;
    return result;
  }

  /**
   * The comments of a public Instagram post or reel, without AI, in the order Instagram chooses (not
   * by date), up to 24 per call. `url` takes the same addresses as
   * {@link VidNavigatorClient.getInstagramPost}. The replies to a comment are not available.
   * Instagram counts them, and the comments it hides, in the number of comments of a post: a whole
   * list can hold fewer.
   *
   * `next_cursor` gets the next comments: send it back as `cursor` (the post travels in it). It is
   * `null` at the end of the list.
   *
   * Needs `url` or `cursor`: without one it throws `VidNavigatorError` before anything is sent.
   * Throws `NotFoundError` (`error_code` `post_not_found`) when there is no public post at this
   * address, `BadRequestError` when `url` is not the address of a post or reel (`invalid_url`) or for
   * a cursor from another call or altered (`invalid_cursor`); `ServerError` with `error_code`
   * `instagram_unavailable` (HTTP 502): retry in a few minutes.
   */
  async listInstagramComments(payload: InstagramCommentsRequest): Promise<InstagramCommentsResult> {
    const { data, usage } = await this.postForData<{
      post: InstagramCommentsResult['post'];
      comments?: InstagramCommentJSON[];
      total_found?: number;
      next_cursor?: string | null;
    }>('/instagram/comments', cursorListBody(payload, 'url'), INSTAGRAM_TIMEOUT_MS);
    const result: InstagramCommentsResult = {
      post: data.post,
      comments: (data.comments ?? []).map(instagramCommentFromJSON),
      total_found: data.total_found ?? 0,
      next_cursor: data.next_cursor ?? null,
    };
    if (usage) result.usage = usage;
    return result;
  }

  async searchFiles(payload: SearchFilesPayload): Promise<SearchFilesResult> {
    const response = await this.request<
      ApiSuccessResponse<{
        results: FileSearchResultJSON[];
        query: string;
        total_found: number;
        explanation?: string;
      }>
    >('POST', '/search/file', payload);

    return {
      results: response.data.results.map(FileSearchResult.fromJSON),
      query: response.data.query,
      total_found: response.data.total_found,
      explanation: response.data.explanation,
      usage: response.usage ? UsageBlock.fromJSON(response.usage) : undefined,
    };
  }
  //endregion

  //region --- System ---
  async getUsage(): Promise<UsageData> {
    const response = await this.request<ApiSuccessResponse<UsageDataJSON>>('GET', '/usage');
    return UsageData.fromJSON(response.data);
  }

  async healthCheck(): Promise<{
    status?: string;
    message?: string;
    version?: string;
    endpoints?: Array<{
      path?: string;
      method?: string;
      description?: string;
      auth_required?: boolean;
    }>;
  }> {
    const response = await this.client.get('/health');
    return response.data;
  }
  //endregion
}
