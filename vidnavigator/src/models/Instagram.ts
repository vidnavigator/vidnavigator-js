import { UsageBlock } from './Usage';

// --- Instagram, without AI: a profile, its posts and reels, one post, its comments, popular reels ---

/** Add the `usage` block to the result. */
interface InstagramUsageOption {
  include_usage?: boolean;
}

/** Payload of `searchInstagram()`: `query`, or the `cursor` of a previous call. */
export interface InstagramSearchRequest extends InstagramUsageOption {
  /** Words to search, up to 200 characters. Required, except with `cursor`. */
  query?: string;
  /** Default `popular`: the reels Instagram puts forward for these words. */
  mode?: 'popular';
  /** The `next_cursor` of the previous call, for the next reels. The words and the mode travel in it. */
  cursor?: string;
}

export interface InstagramProfileRequest extends InstagramUsageOption {
  /** The username, `@username` or the address of the profile. */
  username: string;
}

/** Payload of `listInstagramPosts()` and `listInstagramReels()`: `username`, or the `cursor` of a previous call. */
export interface InstagramProfileListRequest extends InstagramUsageOption {
  /** The username, `@username` or the address of the profile. Required, except with `cursor`. */
  username?: string;
  /** The `next_cursor` of the previous call, for the next page. The profile travels in it. */
  cursor?: string;
}

export interface InstagramPostRequest extends InstagramUsageOption {
  /** Address of the post or reel (`instagram.com/p/...` or `instagram.com/reel/...`). */
  url: string;
}

/** Payload of `listInstagramComments()`: `url`, or the `cursor` of a previous call. */
export interface InstagramCommentsRequest extends InstagramUsageOption {
  /** Address of the post or reel, as `getInstagramPost()` takes it. Required, except with `cursor`. */
  url?: string;
  /** The `next_cursor` of the previous call, for the next comments. The post travels in it. */
  cursor?: string;
}

/** A link of the bio of an Instagram profile. */
export interface InstagramLink {
  /** Absent when its owner gave it no title. */
  title?: string;
  url: string;
}

/** Stories kept on an Instagram profile. */
export interface InstagramHighlight {
  id: string;
  title?: string;
  url?: string;
  thumbnail?: string;
}

/** An Instagram profile. A field Instagram does not give for a profile is absent. */
export interface InstagramProfile {
  /** Instagram's numeric ID of the profile. It stays the same when the username changes. */
  id?: string;
  username: string;
  url: string;
  display_name?: string;
  bio?: string;
  /** The links of the bio. */
  links?: InstagramLink[];
  followers?: number;
  /** Number of profiles it follows. */
  following?: number;
  /** Instagram shows the verified badge. */
  verified?: boolean;
  /** `true`: its posts and reels cannot be listed. */
  private?: boolean;
  /** It stops working after a while: use it soon after the call. */
  profile_picture?: string;
  /** The stories kept on the profile. Absent when there are none. */
  highlights?: InstagramHighlight[];
}

/** A photo or a video of an Instagram carousel. */
export interface InstagramMedia {
  type: 'photo' | 'video';
  /** The photo, or the cover of the video. It stops working after a while: use it soon after the call. */
  thumbnail?: string;
  /** Address of the video file (MP4). It stops working after a while: use it soon after the call. */
  video_url?: string;
  /** Length of the video in seconds. */
  duration?: number;
  width?: number;
  height?: number;
}

/**
 * A public Instagram post or reel: no AI analysis, no transcription. Instagram's lists do not all
 * hold the same details: a field it does not give for a post is absent.
 */
export interface InstagramPost {
  /** Instagram's numeric ID of the post. */
  id?: string;
  /** The post's ID in its URL. */
  shortcode: string;
  /** For a reel or a video, it works with `transcribe()`, `watch()` and `extractVideo()`. */
  url: string;
  /** `carousel`: several photos or videos in one post. `video`: a video that is not a reel. */
  type: 'reel' | 'video' | 'photo' | 'carousel';
  caption?: string;
  /** Hashtags of the caption, without the `#`. */
  hashtags?: string[];
  /** The picture of the post, or the cover of its video. It stops working after a while: use it soon after the call. */
  thumbnail?: string;
  /** Address of the video file (MP4), for a reel or a video. It stops working after a while: use it soon after the call. */
  video_url?: string;
  /** Length of the video in seconds. */
  duration?: number;
  /** Number of photos and videos of a carousel. */
  media_count?: number;
  /** The photos and videos of a carousel, in order. Only from `getInstagramPost()`. */
  media?: InstagramMedia[];
  /** When the post was published. Not in the lists of a profile, which have `published_at_estimated`. */
  published_at?: Date;
  /**
   * Only in the lists of a profile: an estimate, usually a few minutes before the real date, and
   * hours or days before for a post prepared in advance. `getInstagramPost()` gives the exact one.
   */
  published_at_estimated?: Date;
  /** Number of plays of the video. */
  views?: number;
  /** Absent too when the creator hides it. */
  likes?: number;
  comments?: number;
  shares?: number;
  /** The creator's username. */
  creator?: string;
  /** The creator's display name. */
  creator_name?: string;
  creator_url?: string;
  /** Instagram shows the verified badge next to the creator's name. */
  creator_verified?: boolean;
  width?: number;
  height?: number;
}

export interface InstagramPostJSON extends Omit<InstagramPost, 'published_at' | 'published_at_estimated'> {
  published_at?: string;
  published_at_estimated?: string;
}

/** A comment of an Instagram post. A field Instagram does not give for a comment is absent. */
export interface InstagramComment {
  id: string;
  /** Empty when the comment has no text, or when Instagram does not show it. */
  text: string;
  published_at?: Date;
  likes?: number;
  /** The animated picture of the comment, when it is one. */
  gif_url?: string;
  /** The author's username. */
  author?: string;
  author_url?: string;
  author_verified?: boolean;
}

export interface InstagramCommentJSON extends Omit<InstagramComment, 'published_at'> {
  published_at?: string;
}

/** The post a list of comments belongs to. */
export interface InstagramCommentedPost {
  id?: string;
  shortcode?: string;
  url?: string;
}

export interface InstagramSearchResult {
  query: string;
  mode: string;
  /** Empty when Instagram has no list for these words. */
  posts: InstagramPost[];
  /** Number of reels in this answer. */
  total_found: number;
  /** Send it as `cursor` for the next reels; `null` at the end of the list. */
  next_cursor: string | null;
  /** Present when called with `include_usage: true`. */
  usage?: UsageBlock;
}

export interface InstagramProfileLookupResult {
  profile: InstagramProfile;
  usage?: UsageBlock;
}

export interface InstagramPostsResult {
  username: string;
  /** In the order of the profile: its pinned posts first, then the latest ones. */
  posts: InstagramPost[];
  /** Number of posts in this answer. */
  total_found: number;
  /** Send it as `cursor` for the next posts; `null` at the end of the list. */
  next_cursor: string | null;
  usage?: UsageBlock;
}

export interface InstagramReelsResult {
  username: string;
  /** The latest first. */
  reels: InstagramPost[];
  /** Number of reels in this answer. */
  total_found: number;
  /** Send it as `cursor` for the next reels; `null` at the end of the list. */
  next_cursor: string | null;
  usage?: UsageBlock;
}

export interface InstagramPostResult {
  post: InstagramPost;
  usage?: UsageBlock;
}

export interface InstagramCommentsResult {
  post: InstagramCommentedPost;
  /** In the order Instagram chooses, not by date. */
  comments: InstagramComment[];
  /** Number of comments in this answer. */
  total_found: number;
  /** Send it as `cursor` for the next comments; `null` at the end of the list. */
  next_cursor: string | null;
  usage?: UsageBlock;
}

// --- Parsing: dates become Date, what Instagram does not give stays absent ---

function instagramDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function instagramPostFromJSON(json: InstagramPostJSON): InstagramPost {
  const { published_at, published_at_estimated, ...rest } = json;
  const post: InstagramPost = { ...rest };
  const date = instagramDate(published_at);
  if (date) post.published_at = date;
  const estimate = instagramDate(published_at_estimated);
  if (estimate) post.published_at_estimated = estimate;
  return post;
}

export function instagramPostsFromJSON(list: InstagramPostJSON[] | undefined): InstagramPost[] {
  return (list ?? []).map(instagramPostFromJSON);
}

export function instagramCommentFromJSON(json: InstagramCommentJSON): InstagramComment {
  const { published_at, ...rest } = json;
  const comment: InstagramComment = { ...rest };
  const date = instagramDate(published_at);
  if (date) comment.published_at = date;
  return comment;
}
