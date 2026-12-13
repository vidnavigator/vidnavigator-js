import { UsageBlock } from './Usage';

// --- Snapchat, without AI: search, hashtag, topic, trending, places, profiles, one video ---

/** Add the `usage` block to the result. */
interface SnapchatUsageOption {
  include_usage?: boolean;
}

export interface SnapchatSearchRequest extends SnapchatUsageOption {
  /** Words to search. */
  query: string;
  /** Country whose Snapchat results you get (ISO 3166-1 alpha-2, lowercase or uppercase). Default `FR`. */
  country?: string;
}

export interface SnapchatHashtagRequest extends SnapchatUsageOption {
  /** One hashtag, with or without its `#`. */
  hashtag: string;
}

export interface SnapchatTopicRequest extends SnapchatUsageOption {
  /** The topic: words (`real madrid`), its slug (`real-madrid`) or its URL (`https://www.snapchat.com/topic/real-madrid`). */
  topic: string;
}

export interface SnapchatTrendingRequest extends SnapchatUsageOption {
  /** The country of the feed (ISO 3166-1 alpha-2). Default `US`. */
  country?: string;
  /** Number of videos to return, 1-100 (default 20). */
  max_results?: number;
  /** The `next_cursor` of the previous call, for the next videos. The country travels in it. */
  cursor?: string;
}

export interface SnapchatPlaceRequest extends SnapchatUsageOption {
  /** The place: its name, its page URL (`https://www.snapchat.com/place/london/...`) or its ID. */
  place: string;
}

export interface SnapchatProfileRequest extends SnapchatUsageOption {
  /** The username, `@username` or the profile's URL (`https://www.snapchat.com/@username`). */
  username: string;
  /** Give the snaps of the story and of each highlight. Default `false`. */
  include_snaps?: boolean;
}

export interface SnapchatVideoRequest extends SnapchatUsageOption {
  /** A Spotlight link (`https://www.snapchat.com/spotlight/...`, `https://www.snapchat.com/@username/spotlight/...`) or a share link that leads to one. */
  url: string;
}

export interface SnapchatVideoJSON {
  id: string;
  url: string;
  title?: string;
  description?: string;
  caption?: string;
  thumbnail?: string;
  video_url?: string;
  duration?: number;
  published_at?: string;
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  creator?: string;
  creator_name?: string;
  creator_url?: string;
  hashtags?: string[];
  keywords?: string[];
  blocked_countries?: string[];
  transcript_url?: string;
  width?: number;
  height?: number;
}

/**
 * A Snapchat Spotlight video as Snapchat lists it: no AI analysis, no transcription. A field
 * Snapchat does not give for a video is absent.
 */
export interface SnapchatVideo {
  /** Spotlight ID. */
  id: string;
  url: string;
  /** The title Snapchat shows for the video. Snapchat writes most titles itself, from what the video shows. */
  title?: string;
  /** Snapchat's description of the video, written from what the video shows. */
  description?: string;
  /** The creator's own caption, when there is one. */
  caption?: string;
  thumbnail?: string;
  /** Address of the video file (MP4). It opens without a cookie or a header; use it soon after the call, as Snapchat may change it. */
  video_url?: string;
  /** Length in seconds. */
  duration?: number;
  /** When the video was posted. */
  published_at?: Date;
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  /** The creator's username. */
  creator?: string;
  /** The creator's display name. */
  creator_name?: string;
  creator_url?: string;
  /** Hashtags of the caption or the title, without the `#`. */
  hashtags?: string[];
  /** Snapchat's keywords for the video: topics and hashtags. */
  keywords?: string[];
  /** Countries where Snapchat does not show the video (ISO 3166-1 alpha-2 codes). */
  blocked_countries?: string[];
  /** Address of the WebVTT transcript Snapchat made of the video, for the few videos that have one. */
  transcript_url?: string;
  width?: number;
  height?: number;
}

/** A public profile found by a Snapchat search. */
export interface SnapchatProfileResult {
  username: string;
  display_name?: string;
  /** The profile's bio. */
  description?: string;
  url: string;
  /** Profile picture. */
  thumbnail?: string;
  subscriber_count?: number;
  /** Snapchat marks the account as official. */
  is_official?: boolean;
  /** The profile has a story to watch now. */
  has_story?: boolean;
}

/** A place on Snapchat: a city, a region, a district, a landmark, a venue. */
export interface SnapchatPlace {
  /** Snapchat's place ID. */
  id: string;
  name?: string;
  category?: string;
  address?: string;
  locality?: string;
  region?: string;
  country?: string;
  /** The place's own position (its center). */
  latitude?: number;
  longitude?: number;
  url?: string;
}

export interface SnapchatPlaceSnapJSON {
  id: string;
  is_spotlight: boolean;
  url?: string;
  thumbnail?: string;
  video_url?: string;
  published_at?: string;
  creator?: string;
  creator_name?: string;
  creator_url?: string;
}

/** A public snap posted at a place. Snapchat gives no position for a snap, only the place's. */
export interface SnapchatPlaceSnap {
  /** Snap ID. */
  id: string;
  /** A Spotlight video: it has a `url`, for `getSnapchatVideo()`. */
  is_spotlight: boolean;
  /** The Spotlight's page. Spotlights only. */
  url?: string;
  thumbnail?: string;
  /** Address of the video file (MP4). */
  video_url?: string;
  /** When the snap was posted. */
  published_at?: Date;
  /** The username of who posted it. */
  creator?: string;
  creator_name?: string;
  creator_url?: string;
}

/** A profile Snapchat shows as related. */
export interface SnapchatRelatedAccount {
  username?: string;
  display_name?: string;
  url?: string;
}

/** A public Snapchat profile, as its page shows it. */
export interface SnapchatProfile {
  username: string;
  display_name?: string;
  bio?: string;
  website?: string;
  /** The location written on the profile by its owner. */
  address?: string;
  profile_picture?: string;
  /** The profile's cover image. */
  hero_image?: string;
  /** `star` for a Snap Star. */
  badge?: string;
  subscriber_count?: number;
  url: string;
  /** The profile has a story to watch now (`story`). */
  has_story?: boolean;
  /** Profiles Snapchat shows as related. */
  related_accounts?: SnapchatRelatedAccount[];
}

/** One snap of a story or a highlight. */
export interface SnapchatSnap {
  /** Snap ID. */
  id: string;
  /** `video` or `image`. */
  type?: 'video' | 'image';
  /** Address of the video file or the image. */
  media_url: string;
  /** How long an image is shown, in milliseconds. */
  duration_ms?: number;
}

export interface SnapchatStoryJSON {
  id: string;
  title?: string;
  url?: string;
  thumbnail?: string;
  published_at?: string;
  snap_count?: number;
  snaps?: SnapchatSnap[];
}

/** A profile's current story, or one of its highlights (a story the creator saved on the profile). */
export interface SnapchatStory {
  id: string;
  /** The highlight's title, when it has one. */
  title?: string;
  url?: string;
  thumbnail?: string;
  /** When its latest snap was posted. */
  published_at?: Date;
  /** Number of snaps. */
  snap_count?: number;
  /** The snaps, oldest first. With `include_snaps` only. */
  snaps?: SnapchatSnap[];
}

export interface SnapchatSearchResult {
  query: string;
  /** Country of the results (ISO 3166-1 alpha-2, uppercase). */
  country: string;
  videos: SnapchatVideo[];
  profiles: SnapchatProfileResult[];
  places: SnapchatPlace[];
  /** Related hashtags, as `getSnapchatHashtagVideos()` takes them. */
  related_hashtags: string[];
  /** Number of videos in this answer. */
  total_found: number;
  /** Present when called with `include_usage: true`. */
  usage?: UsageBlock;
}

export interface SnapchatHashtagResult {
  hashtag: string;
  videos: SnapchatVideo[];
  /** Related topics, as `getSnapchatTopicVideos()` takes them. */
  related_topics: string[];
  total_found: number;
  usage?: UsageBlock;
}

export interface SnapchatTopicResult {
  /** The topic as Snapchat writes it in its address. */
  topic: string;
  videos: SnapchatVideo[];
  related_topics: string[];
  total_found: number;
  usage?: UsageBlock;
}

export interface SnapchatTrendingResult {
  country: string;
  videos: SnapchatVideo[];
  total_found: number;
  /** Send it as `cursor` for the next videos; `null` at the end. */
  next_cursor: string | null;
  usage?: UsageBlock;
}

export interface SnapchatPlaceResult {
  place: SnapchatPlace;
  snaps: SnapchatPlaceSnap[];
  /** Other places the name matches. */
  other_places: SnapchatPlace[];
  /** Number of snaps in this answer. */
  total_found: number;
  usage?: UsageBlock;
}

export interface SnapchatProfileResultData {
  profile: SnapchatProfile;
  spotlights: SnapchatVideo[];
  /** The current story; `null` when there is none. */
  story: SnapchatStory | null;
  /** Stories saved on the profile. */
  highlights: SnapchatStory[];
  usage?: UsageBlock;
}

export interface SnapchatVideoResult {
  video: SnapchatVideo;
  usage?: UsageBlock;
}

// --- Parsing: dates become Date, lists are never undefined ---

function snapchatDate(value: string | null | undefined): Date | undefined {
  if (value === null || value === undefined) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function snapchatVideoFromJSON(json: SnapchatVideoJSON): SnapchatVideo {
  const { published_at, ...rest } = json;
  const video: SnapchatVideo = { ...rest };
  const date = snapchatDate(published_at);
  if (date) video.published_at = date;
  return video;
}

export function snapchatPlaceSnapFromJSON(json: SnapchatPlaceSnapJSON): SnapchatPlaceSnap {
  const { published_at, ...rest } = json;
  const snap: SnapchatPlaceSnap = { ...rest };
  const date = snapchatDate(published_at);
  if (date) snap.published_at = date;
  return snap;
}

export function snapchatStoryFromJSON(json: SnapchatStoryJSON): SnapchatStory {
  const { published_at, ...rest } = json;
  const story: SnapchatStory = { ...rest };
  const date = snapchatDate(published_at);
  if (date) story.published_at = date;
  return story;
}

export function snapchatVideosFromJSON(list: SnapchatVideoJSON[] | undefined): SnapchatVideo[] {
  return (list ?? []).map(snapchatVideoFromJSON);
}
