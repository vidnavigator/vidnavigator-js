import { UsageBlock } from './Usage';

// --- Facebook, without AI: search, the posts of a page or a group, one post, the comments of a post ---

/**
 * `latest`: newest first. `top`: Facebook's own order. In a search, `top` often finds more for days
 * in the past.
 */
export type FacebookSort = 'latest' | 'top';

/**
 * `broad`: what Facebook finds, near words included. `all_words`: only the posts that hold every
 * word of the query, in their text, in the post they share or in the title of their link (upper
 * case and accents do not count): fewer posts, sometimes none.
 */
export type FacebookMatch = 'broad' | 'all_words';

/** Add the `usage` block to the result. */
interface FacebookUsageOption {
  include_usage?: boolean;
}

/** Payload of `searchFacebook()`: `query`, or the `cursor` of a previous call. */
export interface FacebookSearchRequest extends FacebookUsageOption {
  /** Words to search, up to 200 characters. Required, except with `cursor`. */
  query?: string;
  /** Default `latest`. */
  sort?: FacebookSort;
  /** Default `broad`. */
  match?: FacebookMatch;
  /** Number of posts to return, 1-100 (default 10). */
  max_results?: number;
  /** Only posts published on or after this moment: `YYYY-MM-DD` or an ISO datetime with timezone. */
  after_datetime?: string;
  /** Only posts published on or before this moment: `YYYY-MM-DD` (the whole day is included) or an ISO datetime with timezone. */
  before_datetime?: string;
  /** Country whose Facebook results you get (ISO 3166-1 alpha-2, lowercase or uppercase). Default `FR`. */
  country?: string;
  /** Numeric ID of a Facebook place (a city, a venue), as a string: the posts tagged there come first, then others when there are few. */
  location_id?: string;
  /** The `next_cursor` of the previous call, for the next posts. What you asked travels in it: only `max_results` and `include_usage` are read beside it. */
  cursor?: string;
}

/** Payload of `listFacebookPosts()`: `url`, or the `cursor` of a previous call. */
export interface FacebookPostsRequest extends FacebookUsageOption {
  /** Address of a page, a public profile or a public group. A username (`example.page`) or a numeric ID works for a page. Required, except with `cursor`. */
  url?: string;
  /** Number of posts to return, 1-100 (default 10). */
  max_results?: number;
  /** Only posts published on or after this moment: `YYYY-MM-DD` or an ISO datetime with timezone. */
  after_datetime?: string;
  /** Only posts published on or before this moment: `YYYY-MM-DD` (the whole day is included) or an ISO datetime with timezone. */
  before_datetime?: string;
  /** The `next_cursor` of the previous call, for the next posts. What you asked travels in it: only `max_results` and `include_usage` are read beside it. */
  cursor?: string;
}

export interface FacebookPostRequest extends FacebookUsageOption {
  /** Address of a public post, photo, video, reel or group post, or a share link that leads to one (`fb.watch`, `facebook.com/share/...`). */
  url: string;
}

/** Payload of `listFacebookComments()`: `url`, or the `cursor` of a previous call. */
export interface FacebookCommentsRequest extends FacebookUsageOption {
  /** Address of the post, as `getFacebookPost()` takes it. Required, except with `cursor`. */
  url?: string;
  /** Default `top`. */
  sort?: FacebookSort;
  /** Each comment is followed by its replies, which count in `max_results`. Default `true`. */
  include_replies?: boolean;
  /** Number of comments to return, 1-200 (default 30). */
  max_results?: number;
  /** The `next_cursor` of the previous call, for the next comments. What you asked travels in it: only `max_results` and `include_usage` are read beside it. */
  cursor?: string;
}

/** The page or person who wrote a post or a comment. A field Facebook does not give is `null`. */
export interface FacebookAuthor {
  /** Facebook's ID. For a person it can be an ID that starts with `pfbid` instead of a number. */
  id: string | null;
  name: string | null;
  url: string | null;
  /** Link to the profile picture. It stops working after a while: use it soon after the call. */
  avatar_url: string | null;
}

/** Reactions by type, for the types Facebook details: the most frequent ones. Empty when it details none. */
export interface FacebookReactions {
  like?: number;
  love?: number;
  care?: number;
  haha?: number;
  wow?: number;
  sad?: number;
  angry?: number;
}

/**
 * A photo, a video or a link of a post or a comment. A field that does not apply, or that Facebook
 * does not give, is `null`.
 */
export interface FacebookAttachment {
  type: 'photo' | 'video' | 'link';
  /** Facebook's ID of the photo or video; `null` for a link. */
  id: string | null;
  /**
   * Address of the photo or video on Facebook, or the address a link leads to. The address of a
   * video works with `getTranscript()`, `transcribe()`, `watch()` and `extractVideo()`.
   */
  url: string | null;
  /** Link to the photo, or to the picture of the video. It stops working after a while: use it soon after the call. */
  image_url: string | null;
  /** Link to the video file (MP4). It stops working after a while: use it soon after the call. */
  video_url: string | null;
  /** Length of the video in seconds. */
  duration: number | null;
  /** For a photo, the description Facebook gives of it; for a link, its title. */
  description: string | null;
}

/** The post that a post shares. A field Facebook does not give is `null`. */
export interface FacebookSharedPost {
  id: string | null;
  url: string | null;
  text: string;
  published_at: Date | null;
  /** Who wrote the shared post. */
  author: FacebookAuthor | null;
  attachments: FacebookAttachment[];
}

export interface FacebookSharedPostJSON extends Omit<FacebookSharedPost, 'published_at'> {
  published_at: string | null;
}

/** The group a post was published in. */
export interface FacebookGroup {
  id: string | null;
  name: string | null;
  url: string | null;
}

/**
 * A public Facebook post: no AI analysis, no transcription. A field Facebook does not give is
 * `null`; `text`, `reactions` and `attachments` are always there.
 */
export interface FacebookPost {
  /** Facebook's ID of the post. */
  id: string;
  url: string | null;
  /** Text of the post; empty for a post without text. */
  text: string;
  /** When the post was published. */
  published_at: Date | null;
  /** The page or person who wrote the post. */
  author: FacebookAuthor | null;
  /** The group the post was published in; `null` for a post outside a group. */
  group: FacebookGroup | null;
  /** Number of views, for a video. */
  views: number | null;
  /** Number of reactions of all types, the number Facebook shows. `reactions` gives each type. */
  likes: number | null;
  /** Number of comments. */
  comments: number | null;
  /** Number of shares. */
  shares: number | null;
  reactions: FacebookReactions;
  /** Photos, videos and links of the post. */
  attachments: FacebookAttachment[];
  /** The post this one shares; `null` when it shares none. */
  shared_post: FacebookSharedPost | null;
}

export interface FacebookPostJSON extends Omit<FacebookPost, 'published_at' | 'shared_post'> {
  published_at: string | null;
  shared_post: FacebookSharedPostJSON | null;
}

/** A comment on a public Facebook post, or a reply to one. A field Facebook does not give is `null`. */
export interface FacebookComment {
  /** Facebook's ID of the comment. */
  id: string;
  url: string | null;
  /** Text of the comment; empty for a picture alone. */
  text: string;
  /** When the comment was published. */
  published_at: Date | null;
  /** Language of the text, as Facebook recognizes it (ISO 639-1). */
  language: string | null;
  /** The page or person who wrote the comment. */
  author: FacebookAuthor | null;
  /** Number of reactions of all types, the number Facebook shows. `reactions` gives each type. */
  likes: number;
  reactions: FacebookReactions;
  /** Number of replies to this comment. */
  replies: number;
  /** 0 for a comment, 1 or more for a reply. */
  depth: number;
  /** ID of the comment this reply answers; `null` for a comment. */
  parent_id: string | null;
  /** Pictures and videos of the comment. */
  attachments: FacebookAttachment[];
}

export interface FacebookCommentJSON extends Omit<FacebookComment, 'published_at'> {
  published_at: string | null;
}

/** The page, profile or group a list of posts comes from. */
export interface FacebookSource {
  /** `page`: a page or a profile. `group`: a group. */
  type: 'page' | 'group';
  /** Facebook's numeric ID, as a string. */
  id: string;
  name: string | null;
  url: string;
}

/** The post a list of comments belongs to. */
export interface FacebookCommentedPost {
  id: string;
  url: string | null;
  /**
   * Number of comments Facebook shows on the post, replies included. Facebook counts comments it
   * does not show to everyone: a whole list can hold fewer.
   */
  comments: number | null;
}

export interface FacebookSearchResult {
  query: string;
  sort: FacebookSort;
  match: FacebookMatch;
  /** Country of the results (ISO 3166-1 alpha-2, uppercase). */
  country: string;
  /** Empty when Facebook finds none. */
  posts: FacebookPost[];
  /** Number of posts in this answer. */
  total_found: number;
  /** Send it as `cursor` for the next posts; `null` at the end of the list. */
  next_cursor: string | null;
  /** Present when called with `include_usage: true`. */
  usage?: UsageBlock;
}

export interface FacebookPostsResult {
  source: FacebookSource;
  /** Newest first. */
  posts: FacebookPost[];
  /** Number of posts in this answer. */
  total_found: number;
  /** Send it as `cursor` for the next posts; `null` at the end of the list. */
  next_cursor: string | null;
  usage?: UsageBlock;
}

export interface FacebookPostResult {
  post: FacebookPost;
  usage?: UsageBlock;
}

export interface FacebookCommentsResult {
  post: FacebookCommentedPost;
  sort: FacebookSort;
  /** A flat list: each comment (`depth` 0) is followed by its replies (`depth` 1 or more, with their `parent_id`). */
  comments: FacebookComment[];
  /** Number of comments in this answer, replies included. */
  total_found: number;
  /** Send it as `cursor` for the next comments; `null` at the end of the list. */
  next_cursor: string | null;
  usage?: UsageBlock;
}

// --- Parsing: dates become Date, what Facebook does not give stays null ---

function facebookDate(value: string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function facebookPostFromJSON(json: FacebookPostJSON): FacebookPost {
  const shared = json.shared_post;
  return {
    ...json,
    published_at: facebookDate(json.published_at),
    shared_post: shared ? { ...shared, published_at: facebookDate(shared.published_at) } : null,
  };
}

export function facebookPostsFromJSON(list: FacebookPostJSON[] | undefined): FacebookPost[] {
  return (list ?? []).map(facebookPostFromJSON);
}

export function facebookCommentFromJSON(json: FacebookCommentJSON): FacebookComment {
  return { ...json, published_at: facebookDate(json.published_at) };
}
