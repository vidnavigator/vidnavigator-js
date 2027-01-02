# VidNavigator SDK for JavaScript

The official JavaScript/TypeScript SDK for the [VidNavigator Developer API](https://vidnavigator.com). Transcribe, watch, search, and extract structured data from video and audio — YouTube, Instagram, TikTok, X/Twitter, Vimeo, Facebook, Dailymotion, Loom, Snapchat, and your own uploaded files.

[![npm version](https://img.shields.io/npm/v/vidnavigator.svg)](https://www.npmjs.com/package/vidnavigator)
[![License](https://img.shields.io/npm/l/vidnavigator.svg)](https://github.com/vidnavigator/vidnavigator-js/blob/main/LICENSE)

---

## Why VidNavigator?

- **Multi-platform transcription** — YouTube, Instagram Reels & carousel posts, TikTok, X/Twitter, Vimeo, Facebook, Dailymotion, Loom, Snapchat, and more.
- **Any video length** — transcription, extraction, and tweet analysis run as background jobs, so there is no duration limit. Get the result with one `await`, or submit many jobs and collect them as they finish.
- **Watch a video** — what it shows, scene by scene, with the text readable on screen, next to its transcript, in one result.
- **Scenes in extraction and tweet analysis** — with `include_scenes`, an extraction reads what the video shows as well as what it says, for online videos and for uploaded files, and a tweet analysis reads what the post's videos show.
- **TikTok profile videos, keyword search and LIVE search (async)** — collect public TikTok videos, or LIVE rooms with their stream URLs, in the background, then read results via cursor pagination or a signed `download_url`, optionally notified by webhook.
- **TikTok LIVE room** — check one room or streamer right away, with its latest comments, pinned comment and top viewers.
- **YouTube live info** — check one YouTube live or channel right away: live, scheduled or ended, its viewers and likes, and the latest messages of its chat.
- **Snapchat, without AI** — search Snapchat by keyword and country, read a hashtag's or a topic's Spotlight videos, a country's trending feed, the latest snaps at a place, a public profile with its story and highlights, or one Spotlight video.
- **Facebook, without AI**: search public posts by keyword, list the posts of a page, a public profile or a public group, get one post with its counts, or read a post's comments and their replies.
- **Instagram, without AI**: get a profile, list its posts or its reels with their views, get one post, read its comments, or find the popular reels of a keyword.
- **TikTok and YouTube LIVE transcription in real time**: what is said in a TikTok LIVE room or a YouTube live, sentence by sentence as it is said, over one event stream, by polling or by webhook.
- **TikTok and YouTube LIVE watch in real time**: what a TikTok LIVE room or a YouTube live shows, scene by scene while it is on air, with the text readable on screen.
- **Instagram carousel support** — select a specific video by index, or transcribe every video in a carousel post with one call.
- **Structured data extraction** — say in plain words what to extract (`what_to_extract`), or define a JSON Schema, and receive typed fields from what a video or a file says and shows, with the moments each value comes from (`evidence`).
- **YouTube search, with or without analysis** — YouTube's own search results with filters and pagination; with `analyze: true`, the same search, with each video found analysed and ranked against your query; file search with AI ranking/reranking and rich result metadata.
- **File management with namespaces** — upload audio/video files, organize them into namespaces, and scope searches by folder.
- **Full TypeScript support** — rich types, autocompletion, and compile-time safety out of the box.
- **Comprehensive error handling** — dedicated error classes for every API error code (`AuthenticationError`, `RateLimitExceededError`, `GeoRestrictedError`, and more).
- **Lightweight** — only two runtime dependencies: `axios` and `form-data`.

## Supported Platforms

| Platform | Transcript | Transcribe (speech-to-text) | Watch (scenes) | Carousel |
|----------|:----------:|:---------------------------:|:--------------:|:--------:|
| YouTube | Yes | Yes | Yes | - |
| Instagram Reels | - | Yes | Yes | Yes |
| Instagram Posts | - | Yes | Yes | Yes (`all_videos`) |
| TikTok | Yes | Yes | Yes | - |
| X / Twitter | Yes | Yes | Yes | - |
| Vimeo | Yes | Yes | Yes | - |
| Facebook | Yes | Yes | Yes | - |
| Dailymotion | Yes | Yes | Yes | - |
| Loom | Yes | Yes | Yes | - |
| Snapchat | Yes, when Snapchat has a transcript | Yes | Yes | Yes (highlights: `img_index`, `all_videos`) |
| Rumble | Yes | Yes | Yes | - |
| Uploaded files | Yes | Yes | Yes (`include_scenes` at upload, or `watchFile()`) | - |
| Direct link to a public audio or video file | - | Yes | Yes, for a video file | - |

A direct link to a file, such as `https://example.com/recordings/meeting.mp4`, is passed like the URL of any other video. `extractVideo` takes it too. To have the file among [your own files](#8d-upload-from-a-link), give its link to `uploadFile` instead.

> **Transcript** = fast caption/subtitle extraction. **Transcribe** = speech-to-text via AI models (works when captions are unavailable). **Watch** = what the video shows, scene by scene, next to its transcript, via `vn.watch()`. The same scenes can feed an extraction with `include_scenes: true`.

## Installation

```bash
npm install vidnavigator
```

```bash
yarn add vidnavigator
```

```bash
pnpm add vidnavigator
```

**Requirements:** Node.js 16+ (18+ for the event streams of LIVE transcription and LIVE watch, and for the examples that use the global `fetch`) and a [VidNavigator API key](https://vidnavigator.com).

The SDK is for server-side use: it reads local files for uploads and schema files, and your API key should never be shipped to a browser.

## Quick Start

```ts
import { VidNavigatorClient } from 'vidnavigator';

const vn = new VidNavigatorClient({
  apiKey: process.env.VIDNAVIGATOR_API_KEY!,
});
```

CommonJS works too: `const { VidNavigatorClient } = require('vidnavigator');`

### Configuration

| Option | Default | |
|---|---|---|
| `apiKey` | (required) | Your VidNavigator API key |
| `baseURL` | `https://api.vidnavigator.com/v1` | API base URL |
| `axiosConfig` | | Passed to the underlying [axios](https://axios-http.com/docs/req_config) instance: HTTP timeout, proxy, extra headers, ... |
| `fetch` | the global `fetch` | Reads the event streams of [LIVE transcription](#6d-tiktok-live-transcription-in-real-time) and [LIVE watch](#6e-tiktok-live-watch-in-real-time), the calls that do not go through axios. Pass your own to route the streams through a proxy |

```ts
const vn = new VidNavigatorClient({
  apiKey: process.env.VIDNAVIGATOR_API_KEY!,
  axiosConfig: {
    timeout: 120_000, // per HTTP request, in ms (separate from how long background jobs may run)
    proxy: { protocol: 'http', host: 'proxy.internal', port: 3128 },
  },
});
```

`axiosConfig.timeout` limits each HTTP request. How long the SDK waits for a background job to finish is set per call with `timeoutMs` (see [Background jobs](#3-background-jobs-one-call-or-many-at-once)).

### Upgrading to 5.0

`searchYouTube({ analyze: true })` is now the same search as without `analyze`, with the same parameters, then each video found analysed against the query. `start_year` / `end_year` become `upload_date` (`'hour'`, `'today'`, `'week'`, `'month'` or `'year'`), `duration` becomes `length` (`'short'`, `'medium'` or `'long'`), `focus` is `'relevance'` or `'popularity'`, and `use_enhanced_search` goes away. Each result is a `YouTubeAnalyzedVideo` (it replaces `VideoSearchResult`; `YouTubeSearchFocus` becomes `YouTubeListFocus`, with no alias left), `people`, `places` and `key_subjects` are lists of names, and the answer has a `next_cursor`. Calls without `analyze` do not change. [What's new in 5.0.0](#whats-new-in-500) shows each change.

### Upgrading to 4.0

`searchYouTube()` now returns YouTube's own search results, without AI, unless you pass `analyze: true`. Code that used it for the AI search adds `analyze: true`, and keeps the same options and the same result. 4.0 also removes what 3.x marked deprecated: `searchVideos()` (use `searchYouTube()` with `analyze: true`), `getYouTubeTranscript()` (use `getTranscript()`), `analyzeFileScenes()` (use `watchFile()`), `ExtractionTokenUsage` (the `usage` of an extraction is a `UsageBlock`), `detail` on watch, `error_message` on TikTok tasks (use `error.message`), `statement_query` on `TweetStatement` and the legacy `getUsage()` counters. [What's new in 4.0.0](#whats-new-in-400) lists each one with its replacement. 4.0 also adds [YouTube LIVE transcription](#10d-youtube-live-transcription-in-real-time).

### Upgrading to 3.0

3.0 removes the analysis methods, together with the API endpoints they called. Ask the same questions with an extraction: say in plain words what you want (`what_to_extract`), give a JSON Schema, or both. [What's new in 3.0.0](#whats-new-in-300) shows how each call moves.

### Upgrading from 1.x

Transcription, structured extraction, and tweet analysis now always run as background jobs, so they work on videos of any length. Your existing calls keep working with the same arguments, with one difference:

- `getTweetStatement()` no longer returns `statement_query`, which was never part of the documented API.

New in 2.0: `vn.transcribe`, `vn.extractVideo`, `vn.tweetStatement`, `vn.tiktokProfile`, and `vn.tiktokSearch`, each with `.submit()` for running many jobs at once (see [Background jobs](#3-background-jobs-one-call-or-many-at-once)), plus webhook signature helpers.

---

## Examples

### 1. Get a transcript (any platform)

There is a single `getTranscript` method that auto-detects the platform (YouTube, Vimeo, X/Twitter, TikTok, Facebook, Dailymotion, Loom, Snapchat, and more) from the URL.

```ts
const { video_info, transcript } = await vn.getTranscript({
  video_url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  language: 'en',
});

console.log(video_info.title);    // "Rick Astley - Never Gonna Give You Up"
console.log(video_info.channel);  // "Rick Astley"
console.log(video_info.duration); // 212

// Timed segments by default (a single string when transcript_text: true)
if (Array.isArray(transcript)) {
  for (const seg of transcript.slice(0, 3)) {
    console.log(`[${seg.start.toFixed(1)}s] ${seg.text}`);
  }
}
// [0.0s] We're no strangers to love
// [3.4s] You know the rules and so do I
// [6.8s] A full commitment's what I'm thinking of
```

Pass `transcript_text: true` to get the full transcript as a single plain-text string instead of segments.

### 2. Instagram Reel / TikTok / X / Vimeo

For most non-Instagram platforms, you can use either `getTranscript` (fast, caption-based) or `transcribe` (speech-to-text, any length). **Note:** Instagram only supports `transcribe`.

```ts
// Instagram Reel (speech-to-text only)
const { video_info, transcript } = await vn.transcribe('https://www.instagram.com/reel/C86ZvEaqRmo/');
console.log(video_info.title);
console.log(transcript);

// TikTok (can use getTranscript or transcribe)
const tiktok = await vn.getTranscript({
  video_url: 'https://www.tiktok.com/@user/video/1234567890',
});

// X / Twitter
const tweet = await vn.getTranscript({
  video_url: 'https://twitter.com/user/status/1234567890',
});
```

To know which voice says what, pass `include_speakers: true` to `transcribe`: each segment then has a `speaker` label.

```ts
const interview = await vn.transcribe({
  video_url: 'https://www.tiktok.com/@example_user/video/7300000000000000000',
  include_speakers: true,
});

if (Array.isArray(interview.transcript)) {
  for (const seg of interview.transcript) console.log(`${seg.speaker}: ${seg.text}`);
}
// A: Welcome back. Who is with us today?
// B: Hi, thanks for having me.
```

The label tells voices apart, it does not identify people. When the speakers could not be told apart, the transcript comes without labels and `speakers_error` is set (`speakers_not_available`). With `transcript_text: true`, the text has one line per speaker turn, each starting with its label (`A: ...`).

### 2a. Translate a transcript

Pass `translate_to` to `getTranscript` or `transcribe` to also get the transcript in another language. `transcript` stays in the language of the video, and `translation` holds the other one:

```ts
const { translation, translation_error } = await vn.getTranscript({
  video_url: 'https://www.youtube.com/watch?v=VIDEO_ID',
  translate_to: 'fr',
});

if (translation && Array.isArray(translation.transcript)) {
  for (const seg of translation.transcript) console.log(`[${seg.start.toFixed(1)}s] ${seg.text}`);
  // [0.0s] Bonjour à tous.
} else if (translation_error) {
  console.log(translation_error.error); // e.g. 'translation_not_available'
}
```

- **One segment for each segment:** the translation has the times and the `speaker` of the original, so it can be used as subtitles. With `transcript_text: true`, both are one text.
- **`translation.source_language`** is the main language of the video, `null` when it could not be told. When it is the language you ask for, `translation` holds the words of the video as they are.
- **A translation never costs you the transcript.** When it could not be made, the call succeeds without `translation`, and `translation_error` says why: `translation_not_available` (try again later) or `insufficient_credits`.
- **All the videos of a post:** with `all_videos: true`, each video has its own `translation`.
- **Languages:** `ar`, `bg`, `bn`, `ca`, `cs`, `da`, `de`, `el`, `en`, `es`, `fa`, `fi`, `fr`, `gu`, `he`, `hi`, `hr`, `hu`, `id`, `it`, `ja`, `kn`, `ko`, `ml`, `mr`, `ms`, `nl`, `no`, `pa`, `pl`, `pt`, `ro`, `ru`, `sk`, `sv`, `sw`, `ta`, `te`, `th`, `tl`, `tr`, `uk`, `ur`, `vi`, `zh`. Another code throws `BadRequestError` with `error_code` `'invalid_translate_to'`, and nothing is billed.

What a translation is billed: see the [documentation](https://docs.vidnavigator.com/api-reference/usage-costs).

### 2b. Watch a video: scenes next to the transcript

`vn.watch()` reads what a video **shows**, next to what it says. The result holds the transcript and a list of scenes: for each one, when it starts and ends, a description of the picture, and the text readable on screen. It works with every platform `getTranscript` and `transcribe` support, and runs as a [background job](#3-background-jobs-one-call-or-many-at-once).

```ts
const watched = await vn.watch('https://www.tiktok.com/@nasa/video/7300000000000000000');

for (const scene of watched.scenes) {
  console.log(`[${scene.start.toFixed(0)}s - ${scene.end.toFixed(0)}s] ${scene.description}`);
  if (scene.on_screen_text) console.log(`    on screen: ${scene.on_screen_text}`);
}
// [4s - 12s] A presenter stands in front of a world map and points at Europe.
//     on screen: BREAKING NEWS

if (Array.isArray(watched.transcript)) {
  for (const seg of watched.transcript) console.log(`[${seg.start.toFixed(1)}s] ${seg.text}`);
}

console.log(watched.frames_analyzed); // number of frames that were analyzed
```

The transcript comes from the platform's captions when it has them, and from speech-to-text otherwise. A YouTube video without captions is transcribed from its audio, like the others. A video without speech is not an error: `transcript` is empty, `transcript_error` says why, and the scenes are returned.

```ts
const watched = await vn.watch(url);
if (watched.transcript_error) {
  console.log(watched.transcript_error.error); // e.g. "transcript_not_available"
}
console.log(watched.scenes.length, 'scenes');
```

To know which voice says what, pass `include_speakers: true`: each segment of the transcript then has a `speaker` label. The scenes are not changed.

```ts
const interview = await vn.watch({
  video_url: 'https://www.tiktok.com/@example_user/video/7300000000000000000',
  include_speakers: true,
});

if (Array.isArray(interview.transcript)) {
  for (const seg of interview.transcript) console.log(`${seg.speaker}: ${seg.text}`);
}
// A: Welcome back. Who is with us today?
// B: Hi, thanks for having me.
```

The transcript then always comes from speech-to-text, even when the video has captions. When the speakers could not be told apart, the transcript comes without labels and `speakers_error` is set (`speakers_not_available`).

Pass an object instead of a URL for more options:

| Option | Type | Description |
|---|---|---|
| `video_url` | `string` | URL of the video (`?img_index=N` selects one video of an Instagram carousel or a Snapchat highlight) |
| `include_transcript` | `boolean` | Default `true`. `false` returns the scenes only (the result has no `transcript`). |
| `transcript_text` | `boolean` | Return the transcript as a single string instead of segments |
| `include_speakers` | `boolean` | Add a `speaker` label (`'A'`, `'B'`, ...) to each segment of the transcript. It tells voices apart, it does not identify people. The transcript then always comes from speech-to-text. With `transcript_text`, the text has one line per speaker turn, each starting with its label (`A: ...`). Ignored with `include_transcript: false`. |
| `webhook_url` | `string` | Optional; see [Webhooks](#4-webhooks) |

The waiting options (`timeoutMs`, `include_usage`, ...) go in the second argument, as for every background job. With `include_usage: true` the result has a `usage` block; the hours of video watched are its `watch_hour` charge. Prices: see the [documentation](https://docs.vidnavigator.com/api-reference/usage-costs).

To start it without waiting, use the handle, as for any background job:

```ts
const job = await vn.watch.submit({ video_url: url }, { include_usage: true });
console.log(job.task_id);

const watched = await job.result();                                  // waits if needed
console.log(watched.usage?.charge_for('watch_hour')?.quantity);      // hours of video charged

const later = vn.watch.resume(savedTaskId);                          // the same handle, later
```

`vn.watchVideo({ video_url, include_usage: true })` is the same call with `include_usage` in the payload, like `transcribeVideo()`.

Errors worth handling: `NotFoundError` with `error_code` `'frames_not_available'` (a live stream, or a clip of a few seconds, has no picture to read; for a LIVE that is on air, see [TikTok](#6e-tiktok-live-watch-in-real-time) and [YouTube](#10g-youtube-live-watch-in-real-time) LIVE watch) and `BadRequestError` with `error_code` `'video_too_long'` (videos longer than 2 hours are not accepted, except on YouTube).

### 3. Background jobs: one call, or many at once

Transcription, watch, structured extraction, tweet analysis, and the TikTok lists run as background jobs on VidNavigator. The SDK always uses the async API endpoints, so **video length is never a problem**. You never deal with the request-response limits of long transcriptions.

Each of these operations comes in two shapes:

| Operation | Wait for the result | Start it and come back later |
|---|---|---|
| Transcription | `await vn.transcribe(url)` | `await vn.transcribe.submit(url)` |
| Watch (scenes and transcript) | `await vn.watch(url)` | `await vn.watch.submit(url)` |
| Structured extraction | `await vn.extractVideo({ video_url, schema })` | `await vn.extractVideo.submit({ ... })` |
| Tweet claim analysis | `await vn.tweetStatement(tweetId)` | `await vn.tweetStatement.submit(tweetId)` |
| TikTok profile videos | `await vn.tiktokProfile(profileUrl)` | `await vn.tiktokProfile.submit(profileUrl)` |
| TikTok keyword search | `await vn.tiktokSearch(query)` | `await vn.tiktokSearch.submit(query)` |
| TikTok LIVE search | `await vn.tiktokLiveSearch(query)` | `await vn.tiktokLiveSearch.submit(query)` |

**Wait for the result.** The one-liner submits the job, checks on it until it finishes, and returns the result:

```ts
const { video_info, transcript, usage } = await vn.transcribe(
  'https://www.tiktok.com/@user/video/1234567890',
  { include_usage: true }
);
console.log(video_info.title, transcript, usage?.total_credits);
```

Pass an object instead of a URL for more options, e.g. `vn.transcribe({ video_url, transcript_text: true, all_videos: true })`.

**Start many at once.** `.submit()` returns a `Job` right away. Each job has a `task_id`, `status()` (checks once), `result()` (waits, then returns the result), and `wait()` (waits, then returns the final task without throwing on failure):

```ts
const urls = ['https://www.instagram.com/reel/A/', 'https://www.instagram.com/reel/B/', 'https://vimeo.com/123'];

const jobs = await Promise.all(urls.map((url) => vn.transcribe.submit(url)));
console.log(jobs.map((job) => job.task_id)); // store these if you may need to come back later

const results = await Promise.allSettled(jobs.map((job) => job.result()));
results.forEach((r, i) => console.log(urls[i], r.status === 'fulfilled' ? r.value : r.reason.message));
```

```ts
const job = await vn.extractVideo.submit({
  video_url: 'https://www.facebook.com/watch/?v=1234567890',
  schema: {
    type: 'object',
    properties: {
      speakers: { type: 'array',  description: 'Names of everyone who speaks', items: { type: 'string' } },
      verdict:  { type: 'string', description: 'The final conclusion of the video' },
    },
  },
});

console.log(await job.status()); // 'processing' | 'completed' | 'failed'
const { data } = await job.result();
console.log(data); // { speakers: [...], verdict: "..." }, shaped like your schema
```

**Come back later.** A job keeps running on VidNavigator even if your process stops waiting, and its result stays available for **1 hour after it finishes**. Keep the `task_id` and reattach with `.resume()`:

```ts
const job = vn.transcribe.resume(savedTaskId);
const result = await job.result();
```

**Timeouts.** The one-liners and `result()` wait up to 30 minutes by default. If that runs out, they throw a `TaskTimeoutError` that **carries the `task_id`**. The job is not lost, so resume it:

```ts
import { TaskTimeoutError } from 'vidnavigator';

try {
  const result = await vn.transcribe(url, { timeoutMs: 5 * 60 * 1000 });
} catch (err) {
  if (err instanceof TaskTimeoutError) {
    saveForLater(err.task_id); // later: await vn.transcribe.resume(err.task_id).result()
  } else {
    throw err;
  }
}
```

**Waiting options.** Pass these to the one-liner or to `result()` / `wait()`:

| Option | Default | |
|---|---|---|
| `timeoutMs` | 30 minutes | Stop waiting and throw `TaskTimeoutError` (with `task_id`). `0` waits forever |
| `intervalMs` | `3000` | Time between checks. Checking costs no credits. Rate limits: see the [documentation](https://docs.vidnavigator.com/api-reference/rate-limiting) |
| `fastStart` | `true` | Check every second for the first 10 seconds, so short clips return quickly |
| `signal` | | An `AbortSignal` to stop waiting early (the job keeps running) |
| `onPoll` | | Called with each task snapshot, e.g. for progress logs |
| `include_usage` | `false` | Attach a `usage` block to the result (one-liner, `.submit()` and `.resume()` options) |

**When a job fails**, `result()` and the one-liners throw an error built from the job's `error` details (`error`, `message`, `http_status`), using the same error class as any other API error, for example `NotFoundError` for a missing video. The error also carries the `task_id`. `wait()` returns the failed task instead, with `task.error` set.

**When a job can't start**, submitting throws right away and no job is created:
- `InsufficientCreditsError` (402, `insufficient_credits`): not enough credits (for transcription, less than 60 seconds left). A job can also be accepted and then run out of credits while it runs; `result()` then throws the same `InsufficientCreditsError`, so handle it in both places.
- `TooManyActiveJobsError` (429): too many of your jobs are already running. Wait for some to finish and retry.

**Large batches.** Your account can only have a limited number of jobs running at once, so `Promise.all` over hundreds of URLs will hit `TooManyActiveJobsError`. Keep a fixed number in flight and retry when the limit is reached:

```ts
import { TooManyActiveJobsError } from 'vidnavigator';

async function transcribeAll(urls: string[], concurrency = 10) {
  const results = new Map<string, unknown>();
  const queue = [...urls];

  async function worker() {
    for (let url = queue.shift(); url; url = queue.shift()) {
      for (;;) {
        try {
          results.set(url, await vn.transcribe(url));
          break;
        } catch (err) {
          if (err instanceof TooManyActiveJobsError) {
            await new Promise((r) => setTimeout(r, 10_000)); // wait for running jobs to finish
            continue;
          }
          results.set(url, err); // record the failure and move on
          break;
        }
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}
```

**Progress.** `onPoll` receives every task snapshot while you wait:

```ts
const started = Date.now();
const result = await vn.transcribe(url, {
  onPoll: (task) => console.log(`${task.task_id}: ${task.task_status} after ${Math.round((Date.now() - started) / 1000)}s`),
});
```

**Surviving restarts.** Save each `task_id` as soon as you submit, so a crash or deploy doesn't lose the work. Results stay available for 1 hour after a job finishes:

```ts
import { writeFileSync, readFileSync, existsSync } from 'fs';

// Submit and persist
const job = await vn.transcribe.submit(url);
writeFileSync('pending-jobs.json', JSON.stringify([...pending(), job.task_id]));

// After a restart: pick every job back up
for (const taskId of pending()) {
  const result = await vn.transcribe.resume(taskId).result();
  // ... store the result, then drop taskId from pending-jobs.json
}

function pending(): string[] {
  return existsSync('pending-jobs.json') ? JSON.parse(readFileSync('pending-jobs.json', 'utf8')) : [];
}
```

> The older methods `transcribeVideo()`, `extractVideoData()`, and `getTweetStatement()` still work with the same arguments. They now run as background jobs too, so they handle videos of any length.

### 4. Webhooks

You can also have VidNavigator call your server when a job finishes. Pass `webhook_url` to any of the operations above (transcription, watch, extraction, tweet analysis, TikTok profile and search), or set an account-wide default in **Studio → API**. A per-job `webhook_url` overrides the default, and `webhook_url: ''` turns the default off for that one job. The URL must be a public `https` endpoint; private and loopback hosts are rejected with a `BadRequestError`.

Webhooks are optional. Waiting with `result()` or the one-liners works exactly the same whether or not a webhook is set, and it remains the source of truth.

```ts
const job = await vn.transcribe.submit({
  video_url: 'https://www.instagram.com/reel/C86ZvEaqRmo/',
  webhook_url: 'https://example.com/hooks/vidnavigator',
});
console.log(job.webhook_url); // where the notification will be sent, or null
```

Each delivery is signed with your signing secret (from Studio → API). Verify it with `constructWebhookEvent()`, passing the **raw** request body:

```ts
import express from 'express';
import { VidNavigatorClient, constructWebhookEvent, WebhookSignatureError, WEBHOOK_HEADERS } from 'vidnavigator';

const vn = new VidNavigatorClient({ apiKey: process.env.VIDNAVIGATOR_API_KEY! });
const app = express();

app.post('/hooks/vidnavigator', express.raw({ type: 'application/json' }), async (req, res) => {
  let event;
  try {
    event = constructWebhookEvent(
      req.body,                                  // raw Buffer, not parsed JSON
      req.headers[WEBHOOK_HEADERS.signature],    // "t=<unix_ts>,v1=<hex>"
      process.env.VIDNAVIGATOR_WEBHOOK_SECRET!
    );
  } catch (err) {
    if (err instanceof WebhookSignatureError) return res.status(400).send('Invalid signature');
    throw err;
  }
  res.sendStatus(200); // acknowledge quickly; any 2xx counts

  // Deliveries can repeat: dedupe on req.headers[WEBHOOK_HEADERS.delivery].
  // The simplest handler reattaches to the job and reads the parsed result:
  if (event.type === 'transcribe.completed') {
    const result = await vn.transcribe.resume(event.data.task_id).result();
    console.log(result);
  } else if (event.type === 'tiktok_profile.completed') {
    const task = await vn.tiktokProfile.resume(event.data.task_id).result(); // every video, all pages
    console.log(task.videos.length);
  } else if (event.type.endsWith('.failed')) {
    console.error(event.data.task_id, event.data.error); // { error, message, http_status }
  }
});
```

- `event.data.result` holds the raw result for transcription, watch, extraction, and tweet events, unless it was over 256 KB (`result_truncated: true`). For TikTok events it is only a summary, `{ stats, download_url_available }`, since a profile can hold thousands of videos. In every case, `resume(task_id).result()` gets the full parsed result.
- `verifyWebhookSignature(rawBody, signatureHeader, secret)` returns `true` or `false` instead of throwing.
- Deliveries older than 5 minutes are rejected by default. Change this with `{ toleranceSeconds }`; `0` turns the check off.
- Failed deliveries (5xx, 429, network errors) are retried 5 times over about 13 minutes. Other 4xx responses are not retried.
- To see a job's delivery status, check it: `(await job.refresh()).webhook` → `{ status: 'pending' | 'delivered' | 'failed', attempts, response_status, last_error, delivered_at }`.

### 5. TikTok profile videos (async)

`vn.tiktokProfile()` reads a public profile in the background and returns the finished task with **every** matching video (the SDK fetches all result pages for you):

```ts
const task = await vn.tiktokProfile({
  profile_url: 'https://www.tiktok.com/@tiktok',
  max_posts: 250,
  after_datetime: '2024-01-01',
});

console.log(`Matched ${task.videos.length} videos`, task.stats);
const videos = task.videos; // TikTokVideo[], published_at parsed as Date
```

Pass just the URL for the defaults: `await vn.tiktokProfile('https://www.tiktok.com/@tiktok')`. As with every operation, `vn.tiktokProfile.submit(...)` returns a `Job` instead, and `webhook_url` is accepted.

If you'd rather read the results one page at a time, or grab them as a single JSON file, submit the job and use the page-level method with its `task_id`:

```ts
const job = await vn.tiktokProfile.submit('https://www.tiktok.com/@tiktok');
await job.wait();

// Page by page
let cursor: string | undefined;
do {
  const page = await vn.getTikTokProfileScrape(job.task_id, { limit: 100, cursor });
  handle(page.videos);
  cursor = page.pagination?.next_cursor ?? undefined;
} while (cursor);

// Or the whole result as one JSON file (short-lived signed URL, any HTTP client works)
const { download_url } = await vn.getTikTokProfileScrape(job.task_id, { limit: 1 });
if (download_url) {
  const fullProfile = await (await fetch(download_url)).json();
  console.log(fullProfile.videos.length);
}
```

After you have the final video list, loop through each TikTok video URL and use the normal transcript or extraction APIs:

```ts
for (const video of videos) {
  if (!video.url) continue;

  console.log(video.published_at?.toISOString()); // Date parsed from API `published_at`

  const { transcript } = await vn.getTranscript({
    video_url: video.url,
    transcript_text: true,
    fallback_to_metadata: true,
  });

  console.log(video.title, transcript);
}
```

```ts
for (const video of videos) {
  if (!video.url) continue;

  const { data } = await vn.extractVideoData({
    video_url: video.url,
    schema: {
      type: 'object',
      properties: {
        hook: { type: 'string', description: 'The opening hook or premise' },
        products: { type: 'array', description: 'Products or brands mentioned', items: { type: 'string' } },
        sentiment: {
          type: 'string',
          description: 'Overall sentiment',
          enum: ['positive', 'negative', 'neutral', 'mixed'],
        },
      },
    },
    what_to_extract: 'Extract creator messaging and product mentions.',
    transcribe: true,
  });

  console.log(video.url, data);
}
```

For large profiles, process videos sequentially or with a small concurrency limit so you do not exhaust credits or hit rate limits.

### 6. TikTok keyword search (async)

`vn.tiktokSearch()` works the same way and returns the finished task with every result:

```ts
const task = await vn.tiktokSearch({
  query: 'ai tools',
  max_results: 100,
  sort_by: 'most_liked',          // 'relevance' | 'most_liked' | 'newest'
  published_within: 'this_month', // 'all' | 'past_24_hours' | 'this_week' | 'this_month' | 'last_3_months' | 'last_6_months'
  min_views: 10000,
});

console.log(task.stats?.sort_by, task.stats?.published_within); // what the search actually ran with
for (const result of task.results) {
  console.log(result.published_at?.toISOString(), result.url, result.stats?.views);
}
```

- `sort_by` and `published_within` are applied by TikTok itself. If you leave out `sort_by`, results come back newest first. If you leave out `published_within` and set an `after_datetime` more than 24 hours ago, the smallest window that covers it is picked for you.
- `parallel_search_slices` (`2` to `4`) runs several search chains in parallel to collect more results than TikTok's single-chain limit (about 115 to 140 items). Billing grows with the number of slices, so keep it at `1` unless you need the extra results, and especially when `published_within` is set, since every slice searches the same window.

- `country` picks whose TikTok results you get (`'fr'`, `'de'`, `'jp'`, ..., default `'ca'`). `'us'` is refused: TikTok asks US visitors to log in.
- Billing: 1 `residential_request` per 30 results returned (`task.stats.results_count`), minimum 1 per search and 1 per 5 TikTok pages read (`task.stats.pages_fetched`).

### 6b. TikTok LIVE search (async)

`vn.tiktokLiveSearch()` finds TikTok LIVE rooms broadcasting right now for a keyword, with their stream URLs:

```ts
const task = await vn.tiktokLiveSearch({ query: 'gaming', country: 'us' });

for (const room of task.results) {
  console.log(room.title, room.author?.unique_id, room.stats?.viewers, room.category, room.hashtags);
  const urls = room.stream_urls;
  if (urls) {
    const q = urls.default_quality ?? 'hd';
    console.log('FLV:', urls.flv[q], 'HLS:', urls.hls[q], 'audio only:', urls.audio_only);
  }
}
```

- Each room has the same `id`, `url`, `author` and `stats` fields as a keyword search result, plus `started_at` (a `Date`), `stats.viewers` / `stats.total_viewers`, `hashtags` (the `#tags` of the title), `category` (the LIVE's category on TikTok, e.g. `'Gaming'`) and `game_tags`.
- `stream_urls` holds `flv` and `hls` URLs keyed by quality (`origin`, `uhd`, `hd`, `sd`, `ld`), `default_quality`, an `audio_only` stream and `expires_at`. The URLs play while the LIVE is on. They are returned by default; pass `include_stream_urls: false` to leave them out. Not every LIVE offers HLS, so `hls` can be empty.
- `country` defaults to `'us'`. Results keep TikTok's ranking; a keyword with no LIVE room in that country at that moment completes with zero results.
- Billing: 1 `residential_request` per 30 rooms returned (`task.stats.results_count`), minimum 1 per search and 1 per 5 TikTok pages read (`task.stats.pages_fetched`).

### 6c. TikTok LIVE room (sync)

`vn.getTikTokLiveRoom()` returns one LIVE room right away, no job: by `room_id`, `username` or `url` (exactly one). Use it to check whether someone is live, to follow a room found by LIVE search, or to read its latest comments:

```ts
const { room, comments } = await vn.getTikTokLiveRoom({ username: 'tiktok', include_comments: true });

console.log(room.status, room.title, room.stats?.viewers, room.stats?.new_followers);
if (room.isLive) {
  for (const c of comments ?? []) console.log(c.created_at, c.author?.unique_id, c.text);
} else {
  console.log('ended at', room.ended_at);
}
```

- `room_id`: a LIVE room id, as a string (room ids have more digits than a JavaScript number holds). `username`: the streamer, with or without `@`: their current LIVE, or their last one when they are offline. `url`: `https://www.tiktok.com/@username/live`, the profile URL, or a room's `share_url`.
- The room (`TikTokLiveRoomDetail`) has the LIVE search room fields plus `status` (`'live'` / `'ended'`, also `room.isLive`), `ended_at`, `stats.new_followers`, `author.bio`, `author.following`, `share_url`, `chat_enabled`, `subscribers_only`, `age_restricted` and `products` (items on sale). It has no likes, comment count or share count: LIVE search returns those.
- `include_comments: true` adds `comments` (newest first, up to `comments_limit`, max 50; TikTok keeps only about the last 50 of a LIVE), `pinned_comment`, `intro` and `top_viewers`. An ended room has no comments.
- A room or account that does not exist throws `NotFoundError` (`error_code` `'live_not_found'`). The call usually takes a few seconds; a shorter `axiosConfig.timeout` is raised to two minutes for it.
- Billing: 1 `residential_request` per room, with or without `include_comments`. Not billed when the room is not found.

### 6d. TikTok LIVE transcription in real time

`vn.startTikTokLiveTranscription()` transcribes what is said in a TikTok LIVE room, as it is said. Name the room by `room_id`, `username` or `url` (exactly one); it must be on air. The call answers at once with a session, and `vn.streamTikTokLiveTranscriptionEvents()` delivers each sentence as it comes. How many rooms can be transcribed at once depends on the plan: see the [limits](https://docs.vidnavigator.com/api-reference/rate-limiting).

```ts
const { session } = await vn.startTikTokLiveTranscription({
  username: 'tiktok',
  include_partials: true, // also stream the sentence being said
  include_speakers: true, // a speaker label on each sentence
});

try {
  for await (const event of vn.streamTikTokLiveTranscriptionEvents({ session_id: session.id })) {
    if (event.event === 'final') {
      const sentence = event.data; // a TikTokLiveTranscriptSegment: it will not change
      console.log(`#${sentence.seq} ${sentence.start.toFixed(1)}s ${sentence.speaker ?? ''} ${sentence.text}`);
    } else if (event.event === 'partial') {
      console.log('...', event.data.text); // the sentence being said: it can still change
    } else if (event.event === 'ended') {
      console.log('over:', event.data.end_reason ?? event.data.error?.code);
    }
  }
} finally {
  await vn.stopTikTokLiveTranscription(session.id); // changes nothing when the session is already over
}
```

- A `final` sentence is delivered once, typically one to two seconds after it was said, and never changes. It has its number in the session (`seq`, from 1, without gaps), its `start` and `end` in seconds from the start of the session, its `text`, its `language` and a `timestamp` (a `Date`). The language is detected sentence by sentence, so a LIVE can mix languages; pass `language` when you know it. With `include_speakers`, `speaker` is a label (`'A'`, `'B'`, ...) that tells the voices apart; it does not identify people.
- The session runs until the LIVE ends, you stop it, or `max_duration_minutes` is reached: `end_reason` says which. One session per room: starting a room your organization already transcribes returns the running session.
- Three ways to read the sentences, which can be combined: the event stream above, polling with `vn.getTikTokLiveTranscription(session.id, { after_seq })` (pass `pagination.next_after_seq` of an answer as the next `after_seq`), or a `webhook_url` given at the start.
- One stream carries every TikTok session of your organization (the YouTube ones have their own). With `session_id` it keeps one, and the loop finishes by itself after that session's `ended` event. The stream has no time limit: when the connection drops, the SDK connects again and resumes after the last event received, so no final sentence is lost. Leave the loop with `break`, or abort a `signal`, to close the connection. Closing the connection does not stop the session: stop it with `stopTikTokLiveTranscription()`; a session nobody follows any more stops by itself after a short time (`end_reason: 'no_reader'`).
- Without `after`, the stream starts with the events to come (for a session that is already over: with its `ended` event, so the loop finishes at once). Pass `after: 0` to also receive what is still kept from before; pass the `id` of the last event you handled to resume after it.
- The webhook of a session receives `tiktok_live_transcribe.segments` (the final sentences since the previous delivery) and `tiktok_live_transcribe.ended`, signed like every webhook: `constructWebhookEvent<TikTokLiveTranscriptionWebhookEvent>(rawBody, signature, secret)`. The account-wide default webhook is not used: give `webhook_url` at the start.
- `vn.listTikTokLiveTranscriptions()` lists the sessions in progress, and the ended ones too with `{ status: 'all' }`.
- Errors at the start: `LiveEndedError` (the LIVE is not on air), `NotFoundError` (`error_code` `'live_not_found'`), `AccessDeniedError` (the plan does not include LIVE transcription), `TooManyActiveSessionsError` (your organization's own limit of LIVEs at once, TikTok and YouTube together, is reached) and `SystemOverloadError` (the service cannot take one more room right now: nothing was started, retry after `retry_after_seconds`).
- The event stream needs Node.js 18 or later (it reads with the global `fetch`), or a `fetch` passed in the client configuration.
- Limits, how long a session stays readable and what LIVE transcription costs: see the [documentation](https://docs.vidnavigator.com).
- A YouTube live is transcribed the same way: see [YouTube LIVE transcription](#10d-youtube-live-transcription-in-real-time).

### 6e. TikTok LIVE watch in real time

`vn.startTikTokLiveWatch()` watches a TikTok LIVE room while it is on air: it writes what the picture shows, scene by scene, with the text readable on screen. Name the room by `room_id`, `username` or `url` (exactly one); it must be on air. The call answers at once with a session, and `vn.streamTikTokLiveWatchEvents()` delivers each scene as it is written. How many LIVEs can be watched at once depends on the plan: see the [limits](https://docs.vidnavigator.com/api-reference/rate-limiting).

What is said is not in the scenes: for the words, use [LIVE transcription](#6d-tiktok-live-transcription-in-real-time). A LIVE can be watched and transcribed at the same time, in two sessions. For a recorded video, use [`vn.watch()`](#2b-watch-a-video-scenes-next-to-the-transcript).

```ts
const { session } = await vn.startTikTokLiveWatch({ username: 'tiktok', max_duration_minutes: 10 });

try {
  for await (const event of vn.streamTikTokLiveWatchEvents({ session_id: session.id, after: 0 })) {
    if (event.event === 'scene') {
      const scene = event.data; // a LiveScene: it will not change
      console.log(`#${scene.seq} ${scene.start.toFixed(1)}s - ${scene.end.toFixed(1)}s ${scene.description}`);
      if (scene.on_screen_text) console.log('  on screen:', scene.on_screen_text);
    } else if (event.event === 'ended') {
      console.log('over:', event.data.end_reason ?? event.data.error?.code);
    }
  }
} finally {
  await vn.stopTikTokLiveWatch(session.id); // changes nothing when the session is already over
}
```

- A scene (`LiveScene`) has its number in the session (`seq`, from 1, without gaps), its `start` and `end` in seconds of LIVE watched since the start of the session, a `description` of the picture, the `on_screen_text` (empty when there is none) and a `timestamp` (a `Date`). It typically comes five to fifteen seconds after it was on air, and never changes. A person, a place or an object already seen is referred to as such ("the same woman").
- The options are `max_duration_minutes` and `webhook_url`. The session runs until the LIVE ends, you stop it, or `max_duration_minutes` is reached: `end_reason` says which. Starting a LIVE your organization already watches returns the running session.
- Three ways to read the scenes, which can be combined: the event stream above, polling with `vn.getTikTokLiveWatch(session.id, { after_seq })` (pass `pagination.next_after_seq` of an answer as the next `after_seq`), or a `webhook_url` given at the start.
- The stream works as the [transcription one](#6d-tiktok-live-transcription-in-real-time): the same `session_id`, `after`, `reconnect` and `signal`, the same reconnection after the last event received. Its events are `started`, `scene` and `ended`. Closing it does not stop the session; a session nobody follows any more stops by itself after a short time (`end_reason: 'no_reader'`).
- The webhook of a session receives `tiktok_live_watch.scenes` (the scenes since the previous delivery) and `tiktok_live_watch.ended`: `constructWebhookEvent<LiveWatchWebhookEvent>(rawBody, signature, secret)`. The account-wide default webhook is not used: give `webhook_url` at the start.
- `vn.listTikTokLiveWatches()` lists the sessions in progress, and the ended ones too with `{ status: 'all' }`.
- Errors at the start: those of LIVE transcription. `TooManyActiveSessionsError` means your organization already watches as many LIVEs at once as it may, TikTok and YouTube together and counted apart from the LIVEs it transcribes.
- Limits, how long a session stays readable and what LIVE watch costs: see the [documentation](https://docs.vidnavigator.com).
- A YouTube live is watched the same way: see [YouTube LIVE watch](#10g-youtube-live-watch-in-real-time).

### 7. Instagram carousel posts (multiple videos)

Instagram carousel posts can contain multiple videos. You can select a specific video by index, or transcribe them all at once:

```ts
// Transcribe the 2nd video in a carousel
const single = await vn.transcribe('https://www.instagram.com/p/ABC123/?img_index=2');
console.log(single.video_info.title);
console.log(single.video_info.carousel_info);
// { total_items: 5, video_count: 3, image_count: 2, selected_index: 2 }

// Transcribe ALL videos in a carousel at once
const all = await vn.transcribe({
  video_url: 'https://www.instagram.com/p/ABC123/',
  all_videos: true,
});

if ('carousel_info' in all) {
  console.log(`${all.carousel_info.transcribed_count} of ${all.carousel_info.video_count} videos transcribed`);

  for (const video of all.videos) {
    if (video.status === 'success') {
      console.log(`Video #${video.index}: ${video.video_info?.title}`);
      console.log('  Transcript:', video.transcript);
    } else {
      console.log(`Video #${video.index}: failed — ${video.message}`);
    }
  }
}
```

### 8. Upload a local file

Upload audio or video files for transcription, extraction, and search. Supported formats: mp4, webm, mov, avi, wmv, flv, mkv, m4a, mp3, mpeg, mpga, wav. A file that is already online can be given by [its link](#8d-upload-from-a-link).

```ts
const upload = await vn.uploadFile({
  filePath: './meeting-recording.mp4',
  wait_for_completion: true,
  namespace_ids: ['ns_meetings'],  // optional: file goes into a namespace
});

console.log(upload.file_id);       // "64a1b2c3d4e5f6789..."
console.log(upload.file_name);     // "meeting-recording.mp4"
console.log(upload.file_info?.namespace_ids); // ["ns_meetings"]

// Ask about it in plain words (see Extract structured data below)
const { data } = await vn.extractFileData({
  file_id: upload.file_id,
  what_to_extract: 'A short summary, the people who speak with their role, and every action item',
});

console.log(data);
// {
//   summary: "The meeting covered Q3 targets, hiring plans, and a product launch timeline...",
//   people: [{ name: "Sarah", role: "VP of Engineering" }, ...],
//   action_items: ["Finalize the hiring plan", ...]
// }
```

With `wait_for_completion`, `file_status` says how the file ended: `'completed'`, or `'failed'`, for example when a link gave no file in the end. `status` is `'success'`, or `'accepted'` when the wait ran out and the file is still being processed.

Without it, the upload returns right away (`status: 'success'`, `file_status: 'processing'`) while the file is processed. Check on it with `getFile()`, then work with it:

```ts
const { file_id } = await vn.uploadFile({ filePath: './interview.mp3' });

let { file_info } = await vn.getFile(file_id);
while (file_info.status === 'processing') {
  await new Promise((r) => setTimeout(r, 5000));
  ({ file_info } = await vn.getFile(file_id));
}

if (file_info.status === 'failed') {
  await vn.retryFileProcessing(file_id); // or: await vn.cancelFileUpload(file_id) while it is still processing
}

const { transcript } = await vn.getFile(file_id, { transcript_text: true }); // full text
const { file_url } = await vn.getFileUrl(file_id);                            // signed download URL
const { files, has_more } = await vn.getFiles({ status: 'completed', limit: 20, offset: 0 });
await vn.deleteFile(file_id);
```

### 8b. Scenes of an uploaded file

Pass `include_scenes: true` at the upload to have the picture of a video file analyzed as well: what it shows, scene by scene, with the text readable on screen, as `vn.watch()` does for an online video. The scenes of a file are analyzed once and kept with it. `file_info.scenes_status` says where that stands (`'none'`, `'processing'`, `'completed'` or `'failed'`), and `getFile()` returns the scenes once it is `'completed'`:

```ts
const { file_id } = await vn.uploadFile({ filePath: './recipe.mp4', include_scenes: true });

let file = await vn.getFile(file_id);
while (file.file_info.status === 'processing' || file.file_info.scenes_status === 'processing') {
  await new Promise((r) => setTimeout(r, 5000));
  file = await vn.getFile(file_id);
}

console.log(file.file_info.scenes_status, file.file_info.frames_analyzed); // 'completed', and the number of frames analyzed
for (const scene of file.scenes ?? []) {
  console.log(`[${scene.start}s - ${scene.end}s] ${scene.description}`);
  if (scene.on_screen_text) console.log(`    on screen: ${scene.on_screen_text}`);
}
```

For a file that is already uploaded, start the same analysis with `watchFile()`, which calls `POST /v1/watch/file` with `{ file_id }` in the body, then follow `scenes_status` in the same way:

```ts
const { scenes_status } = await vn.watchFile(file_id);
// 'processing': started, or already running. 'completed': the scenes are already there.
```

`extractFileData()` then reads the scenes with `include_scenes: true`. The fields are extracted from the transcript of the file and its scenes together, and the result also has `frames_analyzed`:

```ts
const { data, frames_analyzed } = await vn.extractFileData({
  file_id,
  what_to_extract: 'Every ingredient with its quantity',
  include_scenes: true,
});
```

A file that has no scenes to read is refused with `ScenesNotAvailableError` (HTTP 409). Its `scenes_status` says why: `'none'` (never asked for), `'processing'` (call again once `getFile()` reports `'completed'`) or `'failed'` (see `scenes_error`):

```ts
import { ScenesNotAvailableError } from 'vidnavigator';

try {
  await vn.extractFileData({ file_id, what_to_extract: 'Every ingredient with its quantity', include_scenes: true });
} catch (err) {
  if (err instanceof ScenesNotAvailableError && err.scenes_status === 'none') {
    await vn.watchFile(file_id); // then wait for scenes_status 'completed' and call again
  } else {
    throw err;
  }
}
```

An audio file has no picture. `watchFile()` throws `BadRequestError` with `error_code` `'frames_not_available'` for it, and an audio file uploaded with `include_scenes` gets `scenes_status` `'failed'` with the same code in `file_info.scenes_error`. A file without speech is extracted from its scenes alone, and the result has a `transcript_error`.

### 8c. Speakers of an uploaded file

To know which voice says what in a file, pass `include_speakers: true` at the upload: each segment of its transcript then has a `speaker` label.

```ts
const { file_id } = await vn.uploadFile({ filePath: './interview.mp3', include_speakers: true });

let file = await vn.getFile(file_id);
while (file.file_info.status === 'processing') {
  await new Promise((r) => setTimeout(r, 5000));
  file = await vn.getFile(file_id);
}

if (Array.isArray(file.transcript)) {
  for (const seg of file.transcript) console.log(`${seg.speaker}: ${seg.text}`);
}
// A: Welcome back. Who is with us today?
// B: Hi, thanks for having me.
```

The label tells voices apart, it does not identify people. When the speakers could not be told apart, the transcript comes without labels and `speakers_error` is set (`speakers_not_available`). With `getFile(file_id, { transcript_text: true })`, the text has one line per speaker turn, each starting with its label (`A: ...`).

The choice is made at the upload, and `retryFileProcessing()` keeps it. To get the labels of a file uploaded without the option, upload it again.

### 8d. Upload from a link

When the file is already online, give its link in place of the file:

```ts
const { file_id } = await vn.uploadFile({ source_url: 'https://example.com/recordings/meeting.mp4' });
```

It becomes one of your files, processed like one sent from your computer, and the other options of `uploadFile()` work the same. Pass `filePath` or `source_url`, not both.

The link must lead to the file itself, without a sign-in, and stay valid while the file is `'processing'`. The page of a video on YouTube, TikTok or another platform is not a file: use `transcribe()` or `watch()` for it.

A link that clearly gives no file throws `BadRequestError`, and its `error_code` says why: `invalid_url`, `unsupported_url`, `source_url_unavailable`, `invalid_file_type` or `file_too_large`. When that is only found out later, the file ends as `'failed'` and `file_info.error_message` says why; `retryFileProcessing(file_id)` tries the link again.

### 9. Extract structured data

Define a schema, as a standard JSON Schema, and get back clean, structured data extracted from what any video or file says and, with `include_scenes`, what it shows. Or skip the schema and say what you want in plain words with `what_to_extract`: a summary, the people and places mentioned, the answer to a question, anything you would have asked of an analysis. Per-call usage tracking included (see [Per-call usage](#per-call-usage)).

```ts
const { data, usage } = await vn.extractVideoData({
  video_url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  schema: {
    type: 'object',
    properties: {
      topic:      { type: 'string', description: 'Main topic of the video' },
      language:   { type: 'string', description: 'Primary spoken language (ISO 639-1)' },
      tone:       { type: 'string', description: 'Overall tone', enum: ['positive', 'negative', 'neutral', 'mixed'] },
      key_quotes: { type: 'array',  description: 'Top 3 memorable quotes', items: { type: 'string' } },
    },
  },
  what_to_extract: 'Determine the topic, language, tone, and notable quotes.',
  include_usage: true,
});

console.log(data);
// {
//   topic: "A classic pop love song",
//   language: "en",
//   tone: "positive",
//   key_quotes: ["Never gonna give you up", "Never gonna let you down", ...]
// }

// LLM token counts live under the analysis_request charge:
console.log(usage?.analysis_tokens?.total_tokens); // 847
console.log(usage?.total_credits);                 // 2
```

Also works on uploaded files:

```ts
const { data } = await vn.extractFileData({
  file_id: 'your-file-id',
  schema: {
    type: 'object',
    properties: {
      action_items: { type: 'array',  description: 'List of action items from the meeting', items: { type: 'string' } },
      next_meeting: { type: 'string', description: 'When is the next meeting scheduled?' },
      sentiment:    { type: 'string', description: 'Overall meeting mood', enum: ['productive', 'tense', 'casual', 'urgent'] },
    },
  },
});
```

For larger schemas, pass a JSON or YAML schema file with multipart form-data:

```ts
const { data } = await vn.extractVideoData({
  video_url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  schemaFilePath: './schemas/video-extraction.yaml',
  include_usage: true,
});
```

Pass `include_scenes: true` to extract from what the video shows as well as what it says: a value shown or written on screen counts as much as one that is said. The result then has `frames_analyzed`:

```ts
const { data, frames_analyzed } = await vn.extractVideoData({
  video_url: 'https://www.tiktok.com/@user/video/1234567890',
  schema: {
    type: 'object',
    properties: {
      dish:        { type: 'string', description: 'Name of the dish' },
      ingredients: { type: 'array',  description: 'Every ingredient with its quantity', items: { type: 'string' } },
    },
  },
  include_scenes: true,
});

console.log(data, frames_analyzed); // quantities that are only written on screen are found too
```

Add `include_transcript: false` when only what is shown matters: the fields are then extracted from the scenes alone, and what is said is neither fetched nor transcribed. A picture that cannot be read then throws the error `vn.watch()` throws.

When the picture cannot be read, the fields are extracted from the transcript alone and the result has a `scenes_error`; a video without a transcript is extracted from its scenes, with a `transcript_error`. The same option works on an uploaded file, `vn.extractFileData({ file_id, schema, include_scenes: true })`, once the file has its scenes (see [Scenes of an uploaded file](#8b-scenes-of-an-uploaded-file)). With `include_usage: true`, the scenes are the `watch_hour` charge of the `usage` block. What the scenes are billed, on a video and on an uploaded file: see the [documentation](https://docs.vidnavigator.com/api-reference/usage-costs).

**Schema format:** a standard JSON Schema whose root is an object, `{ type: 'object', properties: { ... } }`. Property types: `string`, `number`, `integer`, `boolean`, `array` (with `items`, the schema of one element) and `object` (with its own `properties`); `enum` restricts a property to a list of values. Give each property a `description`: it tells what to put in it. At most 10 fields per level and 3 levels of nesting. A Zod schema converted with `zod-to-json-schema` works as it is. `required` and `additionalProperties` change nothing: a field the video does not give comes back as `null`. An invalid schema is rejected with a `BadRequestError` before anything runs.

**Without a schema:** pass `what_to_extract` alone. The schema is written for you and comes back as `schema` on the result; pass it as `schema` next time to get the same fields.

```ts
const { data, schema } = await vn.extractVideoData({
  video_url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  what_to_extract: 'The mood of the song and every topic it touches on',
});

console.log(data);   // { mood: "upbeat", topics: ["love", "commitment"] }
console.log(schema); // { type: "object", properties: { mood: {...}, topics: {...} }, ... }
```

> `extractVideoData()` runs as a background job, so videos of any length work. For many extractions at once, use `vn.extractVideo.submit()` (see [Background jobs](#3-background-jobs-one-call-or-many-at-once)). The result has `data` (the extracted fields), `video_info` (the video's metadata), `frames_analyzed` with `include_scenes`, `schema` when it was written from `what_to_extract`, and `usage` when requested.

### 9b. Claims in an X post

`vn.tweetStatement()` reads an X/Twitter post, the post it quotes and their media, and returns its core claim, topics, entities and classification (`claim_type`, `intent`, `tone`, `emotion`, `authority`). Pass `include_scenes: true` to also read what the post's video and the quoted post's video show, with the text readable on screen:

```ts
const statement = await vn.tweetStatement({ tweet_id: '1585841080431321088', include_scenes: true });

console.log(statement.final_statement);
console.log(statement.frames_analyzed); // frames read to follow the videos' picture
if (statement.scenes_error) console.log(statement.scenes_error.error); // a video's picture could not be read
```

When a video's picture cannot be read, the analysis still succeeds: that video is summarized from its transcript alone, and `scenes_error` says why.

### 10. Search YouTube and your files

`vn.searchYouTube()` returns YouTube's own results for a query, without AI: each video as YouTube lists it, with a `cursor` for the next page (see [10b](#10b-youtube-search-results-and-a-channels-videos-without-ai) for the filters). Pass `analyze: true` for the same search, with the same parameters and the same pages, then each video found read and analysed against the query, and ranked. `vn.searchFiles()` searches your uploaded files with AI ranking.

```ts
// YouTube's own results, the default: no AI
const page = await vn.searchYouTube({ query: 'how to deploy a Node.js app', max_results: 20 });
for (const video of page.results) {
  console.log(video.title, video.url, video.views, video.channel);
}

// The same search, each video analysed: analyze: true
const videoResults = await vn.searchYouTube({
  query: 'how to deploy a Node.js app',
  analyze: true,         // read and analyse each video found, rank them against the query
  focus: 'relevance',    // 'relevance' (default: the best matches first) | 'popularity' (most viewed first)
  upload_date: 'year',   // the filters of the search without analysis all work: upload_date, type, length, features, include_shorts, country
  length: 'medium',      // 3 to 20 minutes
  max_results: 5,        // how many videos are analysed (and the cost); also capped by your plan
  include_usage: true,   // attach a per-call usage block
});

console.log(`Found ${videoResults.total_found} results`);
for (const r of videoResults.results) {
  console.log(`${r.title} (${r.published_date}) — score: ${r.relevance_score}`);
  console.log(`  ${r.transcript_summary}`);
  console.log(`  Best moment at ${r.timestamp}s: ${r.relevant_text}`);
  console.log(`  People: ${r.people?.join(', ')}`); // names, as strings
}

// If credits run out mid-analysis, a partial result is returned instead of throwing:
if (videoResults.status === 'partial') {
  console.log('Partial results:', videoResults.error_code); // "insufficient_credits_video_search"
}

// The next videos, analysed: the query and the filters travel in the cursor
if (videoResults.next_cursor) {
  const more = await vn.searchYouTube({ cursor: videoResults.next_cursor, analyze: true, max_results: 5 });
}

// Search uploaded files — optionally scoped to a namespace
const fileResults = await vn.searchFiles({
  query: 'quarterly revenue discussion',
  namespace_ids: ['ns_finance'],
});

for (const r of fileResults.results) {
  console.log(`${r.name} (score: ${r.relevance_score})`);
  console.log(`  Answer: ${r.query_answer}`);
  console.log(`  Namespaces: ${r.namespaces?.map(n => n.name).join(', ')}`);
}
```

- With `analyze: true`, TypeScript types the answer as a `SearchYouTubeResult` (its `results` are `YouTubeAnalyzedVideo`s); without it, as a `ListYouTubeSearchResult` (`YouTubeListedVideo`s). With `analyze` set from a `boolean` variable, the answer is either one.
- The parameters are the same with or without `analyze`. With `analyze: true`, `purpose` also sets what the analysis looks for: `'standard'` (default), `'support'` or `'oppose'` (a moment that backs or contradicts the query read as a statement), `'example'`, `'explain'` or `'illustrate'`. Without `analyze: true`, `purpose` throws `VidNavigatorError` before anything is sent.
- A `YouTubeAnalyzedVideo` has every field of the listed video (`id`, `title`, `duration`, `views`, `published_text`, `published_at`, `channel`, `is_short`, ...) and `likes`, `published_date` (the exact day, `'2026-12-17'`), `relevance_score` (0 to 1), `transcript_summary`, `people`, `places` and `key_subjects` (lists of names), `timestamp` (seconds), `relevant_text` and `query_relevance`. With `focus: 'popularity'`, the videos that answer the query come most viewed first, and `explanation` is empty.
- `searchYouTube` always sends `analyze`, `true` or `false`. Without `query` and without `cursor`, it throws `VidNavigatorError` before anything is sent.
- The search with analysis lists the videos first, then analyses them: like the lists, it raises a configured `axiosConfig.timeout` shorter than 60 s to 60 s for this call, and never lowers a longer one.

### 10b. YouTube search results and a channel's videos, without AI

`vn.searchYouTube()` returns YouTube's own results for a query (without `analyze`, the default; `vn.listYouTubeSearch()` is the same call), and `vn.listYouTubeChannelVideos()` the videos of a channel. No AI analysis and no transcript: each video comes as YouTube lists it (a `YouTubeListedVideo`), with its title, length, views, age and channel, and Shorts and live broadcasts flagged. Read the next page with the cursor of the previous one.

```ts
// YouTube's results for a query: the most viewed of the week, without Shorts
const page = await vn.searchYouTube({
  query: 'electric cars',
  focus: 'popularity',  // 'relevance' (default, YouTube's order) | 'popularity' (most viewed first)
  upload_date: 'week',  // 'hour' | 'today' | 'week' | 'month' | 'year'
  include_shorts: false,
  max_results: 50,      // 1 to 100, default 20
});

for (const video of page.results) {
  console.log(video.title, video.url, video.duration, video.views, video.published_text, video.channel);
}

// The next results: the query and the filters travel in the cursor
if (page.next_cursor) {
  const more = await vn.searchYouTube({ cursor: page.next_cursor, max_results: 50 });
}

// Shorts only, in HD with subtitles
const shorts = await vn.searchYouTube({
  query: 'street food',
  type: 'shorts',                // 'all' (default, Shorts mixed in) | 'videos' (no Shorts) | 'shorts' (Shorts only)
  features: ['hd', 'subtitles'], // all must match
});

// Long videos, searched from Canada: YouTube ranks its results for that country
const fromCanada = await vn.searchYouTube({
  query: 'hockey highlights',
  country: 'ca',  // lowercase two-letter country code, default 'us'
  length: 'long', // 'short' (under 3 min) | 'medium' (3 to 20 min) | 'long' (over 20 min)
});

// A channel's latest videos, 100 at a time, until 300 are read
let channelPage = await vn.listYouTubeChannelVideos({
  channel: '@FRANCE24', // a channel URL, a handle or a channel ID (UC...)
  sort: 'latest',       // 'latest' (default) | 'popular' | 'oldest'
  max_results: 100,     // 1 to 300, default 30
});
console.log(channelPage.channel.title, channelPage.channel.subscriber_count, channelPage.channel.video_count);

const videos = [...channelPage.videos];
while (channelPage.next_cursor && videos.length < 300) {
  channelPage = await vn.listYouTubeChannelVideos({ cursor: channelPage.next_cursor, max_results: 100 });
  videos.push(...channelPage.videos);
}
```

- `next_cursor` is `null` when there is nothing more. A page can hold fewer videos than `max_results` while `next_cursor` is set, so keep reading while it is. In search results, a video can occasionally come back on a later page.
- A field YouTube does not show for a video is absent, never `null`: no `duration` for a Short found by a search, a live broadcast or an upcoming one; no `views` for a live or upcoming broadcast, which has `live_viewers` when live. `views`, `subscriber_count` and `video_count` are the numbers YouTube displays: exact below 1,000, rounded above. `published_text` is relative and in English (`'3 days ago'`, `'Streamed 2 hours ago'`); `published_at` is the same age as an ISO date-time in UTC (`'2026-12-17T21:14:00Z'`), worked out from it at the time of the answer, so off by up to one unit of that text (an hour for `'3 hours ago'`, a year for `'2 years ago'`), and absent when YouTube writes no age (a live or upcoming broadcast). `getTranscript`, or `searchYouTube` with `analyze: true` (`published_date`), gives the exact day of a video.
- `listYouTubeChannelVideos` lists the channel's Videos tab: its Shorts and the recordings of its Live tab are not listed. `channel` takes `https://www.youtube.com/@FRANCE24`, `/channel/UC...`, `/c/...` and `/user/...` URLs, a handle (`@FRANCE24`) or a channel ID.
- `cursor`, `upload_date`, `include_shorts`, `type`, `length`, `features` and `country` work the same with `searchYouTube` and `analyze: true` ([10](#10-search-youtube-and-your-files)). `type: 'shorts'` with `include_shorts: false` is refused. `country` is the country the search is made from, as a lowercase ISO 3166-1 alpha-2 code (`'ca'`, `'gb'`, `'fr'`, `'jp'`, ...): a code the API does not accept throws `BadRequestError`.
- Each method needs its `query` / `channel`, or a `cursor`: without one it throws before anything is sent. Only the fields you give are sent; the others take the API's defaults.
- Errors: `NotFoundError` (`error_code` `'channel_not_found'`) when there is no channel at that address; `BadRequestError` with `'invalid_parameter'` (a value the API does not accept), `'invalid_channel'` (not a channel address: a video URL, free text...) or `'invalid_cursor'` (a cursor from another method, or altered); `ServerError` with `'youtube_unavailable'` (HTTP 502) when YouTube did not answer: retry later.

### 10c. YouTube broadcasts live now

`vn.listYouTubeLive()` returns the YouTube broadcasts that are live now for a query, without AI, as YouTube lists them: the same `YouTubeListedVideo`s and the same answer as `listYouTubeSearch()`, each with `is_live: true` and `live_viewers` (the people watching now).

```ts
// The most watched live broadcasts about a topic, as seen from the UK
const live = await vn.listYouTubeLive({
  query: 'breaking news',
  focus: 'popularity', // 'relevance' (default, YouTube's order) | 'popularity' (most viewed first)
  country: 'gb',       // default 'us'
  features: ['hd'],    // optional, all must match
  max_results: 50,     // 1 to 100, default 20
});

for (const broadcast of live.results) {
  console.log(broadcast.title, broadcast.url, broadcast.live_viewers, broadcast.channel);
}

// The next broadcasts: the query and the filters travel in the cursor
if (live.next_cursor) {
  const more = await vn.listYouTubeLive({ cursor: live.next_cursor });
}
```

- A live broadcast has no `duration` and no `published_text`.
- `type`, `length`, `upload_date` and `include_shorts` do not apply to live broadcasts: the API refuses them with `BadRequestError`. A cursor works only with the method that gave it: a `searchYouTube` / `listYouTubeSearch` cursor passed to `listYouTubeLive`, or the other way round, throws `BadRequestError` (`'invalid_cursor'`).
- Needs `query` or `cursor`, like `listYouTubeSearch`; errors are the same.

### 10d. YouTube LIVE transcription in real time

`vn.startYouTubeLiveTranscription()` transcribes what is said in a YouTube live, as it is said. Name the live by `video_id`, `url` or `channel`, exactly one (the SDK throws before sending anything otherwise); a `channel` (`@handle`, channel URL or `UC...` ID) means the live it broadcasts now. The video must be live now. The rest works as for [TikTok LIVE transcription](#6d-tiktok-live-transcription-in-real-time): the same options, sessions, sentences, event stream, polling and webhook, and one limit of LIVEs at once for TikTok and YouTube together.

```ts
// A live found with listYouTubeLive(), or a channel's live now
const { session } = await vn.startYouTubeLiveTranscription({
  channel: '@ATNNewsLtd', // or video_id: 'n6IyJ5RNt9I', or url: 'https://www.youtube.com/watch?v=n6IyJ5RNt9I'
  language: 'en',         // optional: detected sentence by sentence when left out
});
console.log(session.room.title, session.room.url, session.room.author?.nickname); // the live video and its channel

try {
  for await (const event of vn.streamYouTubeLiveTranscriptionEvents({ session_id: session.id })) {
    if (event.event === 'final') console.log(event.data.start.toFixed(1), event.data.text);
    else if (event.event === 'ended') console.log('over:', event.data.end_reason ?? event.data.error?.code);
  }
} finally {
  await vn.stopYouTubeLiveTranscription(session.id); // changes nothing when the session is already over
}
```

- `session` is a `YouTubeLiveTranscriptionSession` (`session.platform` is `'youtube'`). Its `room` is the live video: `id` the video ID, `url` its watch URL, `title`; `room.author` is the channel: `unique_id` its ID (`UC...`), `nickname` its name.
- YouTube sends a live's sound in pieces of a few seconds: a `final` sentence typically arrives five to ten seconds after it was said. The sentences are `LiveTranscriptSegment`s, with the same fields as on TikTok.
- `vn.getYouTubeLiveTranscription(session.id, { after_seq })`, `vn.listYouTubeLiveTranscriptions()` and `vn.stopYouTubeLiveTranscription(session.id)` work like their TikTok counterparts. Each platform has its own calls: a TikTok session is not found by the YouTube ones (`NotFoundError`, `'session_not_found'`), and the other way round.
- `vn.streamYouTubeLiveTranscriptionEvents()` carries the YouTube sessions of your organization only, and every event says `platform`. Event ids are shared with TikTok, so a stream can skip some numbers; resuming after the last id received still loses nothing.
- The webhook of a YouTube session receives `youtube_live_transcribe.segments` and `youtube_live_transcribe.ended`, with `platform: 'youtube'` in `data`: `constructWebhookEvent<YouTubeLiveTranscriptionWebhookEvent>(rawBody, signature, secret)`.
- Errors at the start: `NotFoundError` (`'live_not_found'`: no such video, a private one, or a channel that does not exist or is not live now), `LiveEndedError` (the video is not live now: ended, not started yet, or not a live), `ServerError` (`'live_unavailable'`, 502: YouTube did not serve the live or its sound; a live for members only or restricted by age cannot be transcribed), `BadRequestError` (`'invalid_video_id'`, `'invalid_url'`, `'invalid_channel'`, or an option that is not valid: `'invalid_language'`, `'invalid_max_duration_minutes'`, `'invalid_include_partials'`, `'invalid_include_speakers'`), and the same `AccessDeniedError`, `TooManyActiveSessionsError` and `SystemOverloadError` as on TikTok.

### 10e. One YouTube live and its chat (sync)

`vn.getYouTubeLiveInfo()` returns one YouTube live right away, no job: by `video_id`, `url` or `channel` (exactly one; the SDK throws before sending anything otherwise). A `channel` (`@handle`, channel URL or `UC...` ID) gives the live it broadcasts now, or the one it has scheduled. Use it to check whether a channel is live and how many people watch it, to follow a broadcast found by `listYouTubeLive()`, or to read the latest messages of its chat:

```ts
const { live, comments, pinned_comment } = await vn.getYouTubeLiveInfo({
  channel: '@newschannel', // or video_id: 'Ab3dEf6hIj0', or url: 'https://www.youtube.com/watch?v=Ab3dEf6hIj0'
  include_comments: true,  // optional: the latest chat messages and the pinned message
  comments_limit: 20,      // 1 to 100, default 100
});

console.log(live.status, live.title, live.viewers, live.likes, live.date_text); // 'live' 'LIVE: Evening news' 3189 405 'Started streaming 8 hours ago'
console.log(live.channel, live.channel_subscribers, live.channel_verified);      // 'News Channel' 12200000 true
for (const comment of comments ?? []) {
  console.log(comment.created_at, comment.author, comment.type, comment.amount, comment.text);
}
if (pinned_comment) console.log('pinned:', pinned_comment.text);
```

- `live` is a `YouTubeLive`, as its watch page shows it: `id`, `url`, `title`, `description` (in full), `thumbnail`, `status` (`'live'`, `'upcoming'` or `'ended'`) and `is_live`, `viewers` (watching now, only while it is on air), `views` (once it has ended), `likes` (`null` when the channel hides them), `date_text` (YouTube's own line, in English: `'Started streaming 5 hours ago'`, `'Scheduled for Dec 10, 2026'`, `'Streamed live on Dec 7, 2026'`; the exact start time is not given), `channel`, `channel_id`, `channel_url`, `channel_subscribers` (rounded as YouTube displays it), `channel_verified` and `chat_enabled`. What YouTube does not show is `null`.
- `include_comments: true` adds `comments`, newest first (`YouTubeLiveComment`: `id`, `author`, `author_channel_id`, `text`, `created_at` as a `Date`, `type`, `amount`, `badges`), and `pinned_comment` (`{ author, text }` or `null`). YouTube keeps only about the last 70 messages available here: earlier ones cannot be retrieved. `type` is `'text'`, `'super_chat'`, `'super_sticker'` or `'membership'`; `amount` is what a Super Chat or Super Sticker paid, with its currency (`'$5.00'`); `badges` lists `'owner'`, `'moderator'`, `'member'` and `'verified'`. A live that has ended, or whose chat is off, has no comments (`[]`). Without `include_comments`, both fields are absent.
- Errors: `NotFoundError` (`'live_not_found'`: a video that does not exist, is private or was never a live, a premiere included, or a channel that does not exist or has no live), `BadRequestError` (`'invalid_video_id'`, `'invalid_url'`, `'invalid_channel'`, or a `comments_limit` outside 1-100), `ServerError` (`'youtube_unavailable'`, 502: YouTube did not answer, retry later).
- It usually answers in 1-2 s; a shorter configured axios timeout is raised to 60 s for this call only.
- Billing: 1 `residential_request` per call, with or without `include_comments`. Not billed when there is no such live, nor when YouTube does not answer.

### 10f. Snapchat: search, hashtags, topics, trending, places, profiles, one video (sync)

Seven calls read Snapchat right away, no job and no AI. Each takes one object, sends only the fields you give, and accepts `include_usage`.

```ts
// Search by keyword, as a visitor from a country sees it (default 'FR')
const found = await vn.searchSnapchat({ query: 'football', country: 'US' });
console.log(found.country, found.total_found, found.related_hashtags);
for (const video of found.videos) console.log(video.title, video.views, video.creator, video.video_url);
console.log(found.profiles[0]?.username, found.places[0]?.name);

// A hashtag's page, a topic's page
const tag = await vn.getSnapchatHashtagVideos({ hashtag: 'football' });          // or '#football'
const topic = await vn.getSnapchatTopicVideos({ topic: 'real madrid' });         // or 'real-madrid', or its URL

// A country's trending feed, page by page
let page = await vn.getSnapchatTrendingVideos({ country: 'US', max_results: 50 });
while (page.next_cursor) {
  page = await vn.getSnapchatTrendingVideos({ cursor: page.next_cursor });
}

// The latest public snaps at a place (name, page URL or ID)
const london = await vn.getSnapchatPlaceSnaps({ place: 'London' });
console.log(london.place.name, london.snaps.length, london.other_places.map((p) => p.name));

// A public profile: details, Spotlight videos, story and highlights
const { profile, spotlights, story, highlights } = await vn.getSnapchatProfile({
  username: 'example_user', // or '@example_user', or its URL
  include_snaps: true,     // the address of each snap of the story and the highlights
});

// One Spotlight video
const { video } = await vn.getSnapchatVideo({ url: 'https://www.snapchat.com/@example_user/spotlight/W7_EDlXWTBiXAEEniNoMPwAAYZXhhbXBsZQGaAAAAAAGaAAAAAAAAAAAAAQ' });
console.log(video.title, video.duration, video.published_at, video.transcript_url);
```

- `searchSnapchat({ query, country? })` returns `{ query, country, videos, profiles, places, related_hashtags, total_found }`: about 20 Spotlight videos, public profiles, places and related hashtags, as snapchat.com's search shows them to a visitor from `country` (ISO 3166-1 alpha-2, lowercase or uppercase, default `FR`). One page per search: there is no next page. A place goes to `getSnapchatPlaceSnaps()`, a profile to `getSnapchatProfile()`, a hashtag to `getSnapchatHashtagVideos()`.
- `getSnapchatHashtagVideos({ hashtag })` returns `{ hashtag, videos, related_topics, total_found }` (about 30 videos). Snapchat makes a page for some hashtags only: for the others it throws `NotFoundError` (`'hashtag_not_found'`), and `searchSnapchat()` with the same word finds their videos.
- `getSnapchatTopicVideos({ topic })` returns `{ topic, videos, related_topics, total_found }` (about 20 to 25 videos). `topic` takes words, the slug or the topic's URL. No such topic: `NotFoundError` (`'topic_not_found'`).
- `getSnapchatTrendingVideos({ country?, max_results?, cursor? })` returns `{ country, videos, total_found, next_cursor }`: the videos Snapchat recommends in a country now (default `US`), 1 to 100 per call (default 20). Send `next_cursor` back as `cursor` for the next videos; it is `null` at the end of the feed, or after about 1,000 videos. The feed gives no duration, keywords or blocked countries: `getSnapchatVideo()` gives them for one video.
- `getSnapchatPlaceSnaps({ place })` returns `{ place, snaps, other_places, total_found }`: the latest public snaps posted at a place, usually 20 to 30 of the last hours for a big city, older ones for a quieter place, none for some regions. Snapchat refreshes a place's page about once an hour. A `SnapchatPlaceSnap` has `is_spotlight`; a Spotlight has a `url` for `getSnapchatVideo()`. Snapchat gives the place's position, not the snaps'. No such place: `NotFoundError` (`'place_not_found'`).
- `getSnapchatProfile({ username, include_snaps? })` returns `{ profile, spotlights, story, highlights }`. `story` is the current story or `null`; each story or highlight has `snap_count`, and its `snaps` (`id`, `type`, `media_url`, `duration_ms`) with `include_snaps: true`. No such profile: `NotFoundError` (`'profile_not_found'`).
- `getSnapchatVideo({ url })` returns `{ video }` for a Spotlight link or a share link that leads to one. No such video: `NotFoundError` (`'video_not_found'`); a link that is not a Spotlight link: `BadRequestError` (`'invalid_url'`).
- A `SnapchatVideo` has `id`, `url`, `title`, `description`, `caption`, `thumbnail`, `video_url` (the MP4: use it soon after the call, as Snapchat may change it), `duration`, `published_at` as a `Date`, `views`, `likes`, `comments`, `shares`, `creator`, `creator_name`, `creator_url`, `hashtags`, `keywords`, `blocked_countries`, `transcript_url`, `width` and `height`. A field Snapchat does not give is absent.
- When Snapchat does not answer, the call throws `ServerError` (`'snapchat_unavailable'`, 502): retry later.

### 10g. YouTube LIVE watch in real time

`vn.startYouTubeLiveWatch()` watches a YouTube live while it is on air: what the picture shows, scene by scene, with the text readable on screen. Name the live by `video_id`, `url` or `channel`, exactly one (the SDK throws before sending anything otherwise); a `channel` (`@handle`, channel URL or `UC...` ID) means the live it broadcasts now. The rest works as for [TikTok LIVE watch](#6e-tiktok-live-watch-in-real-time): the same options, sessions, scenes, event stream, polling and webhook.

```ts
const { session } = await vn.startYouTubeLiveWatch({ channel: '@newschannel', max_duration_minutes: 10 });
console.log(session.room.title, session.room.url, session.room.author?.nickname); // the live video and its channel

try {
  for await (const event of vn.streamYouTubeLiveWatchEvents({ session_id: session.id, after: 0 })) {
    if (event.event === 'scene') console.log(event.data.start.toFixed(1), event.data.description, event.data.on_screen_text);
    else if (event.event === 'ended') console.log('over:', event.data.end_reason ?? event.data.error?.code);
  }
} finally {
  await vn.stopYouTubeLiveWatch(session.id); // changes nothing when the session is already over
}
```

- YouTube sends a live in pieces of a few seconds: a scene typically comes ten to twenty seconds after it was on air.
- `session` is the same `LiveWatchSession`, with `platform` `'youtube'`; its `room` is the live video and its channel, as for [YouTube LIVE transcription](#10d-youtube-live-transcription-in-real-time).
- `vn.getYouTubeLiveWatch(session.id, { after_seq })`, `vn.listYouTubeLiveWatches()` and `vn.stopYouTubeLiveWatch(session.id)` work like their TikTok counterparts. Each platform has its own calls: a TikTok session is not found by the YouTube ones (`NotFoundError`, `'session_not_found'`), and the other way round.
- The webhook of a YouTube session receives `youtube_live_watch.scenes` and `youtube_live_watch.ended`, with `platform: 'youtube'` in `data`.
- Errors at the start: those of [YouTube LIVE transcription](#10d-youtube-live-transcription-in-real-time). `ServerError` (`'live_unavailable'`, 502) means YouTube does not serve the live or its picture.

### 10h. Facebook: search, posts of a page or group, one post, comments (sync)

Four calls read public Facebook posts and comments in one request, no job and no AI. Each takes one object, sends only the fields you give, and accepts `include_usage`.

```ts
// Search public posts by keyword, newest first
const found = await vn.searchFacebook({ query: 'example words', max_results: 20 });
for (const post of found.posts) {
  console.log(post.published_at, post.author?.name, post.text, post.likes, post.url);
}

// The posts of a page over a period, page by page
let page = await vn.listFacebookPosts({
  url: 'https://www.facebook.com/example.page', // or a public profile, or a public group
  after_datetime: '2026-12-01',
  before_datetime: '2026-12-26', // the whole day is included
  max_results: 50,
});
const posts = [...page.posts];
while (page.next_cursor) {
  page = await vn.listFacebookPosts({ cursor: page.next_cursor, max_results: 50 });
  posts.push(...page.posts);
}
console.log(page.source.type, page.source.name, posts.length);

// One post, with its counts at the time of the call
const { post } = await vn.getFacebookPost({ url: 'https://www.facebook.com/example.page/posts/123456789012345' });
console.log(post.text, post.views, post.likes, post.comments, post.shares, post.reactions);

// The comments of a post, each followed by its replies
const thread = await vn.listFacebookComments({
  url: 'https://www.facebook.com/example.page/posts/123456789012345',
  sort: 'latest',
  max_results: 100,
});
for (const comment of thread.comments) {
  console.log(`${'  '.repeat(comment.depth)}${comment.author?.name}: ${comment.text}`);
}

// What the video of a post says
const video = post.attachments.find((attachment) => attachment.type === 'video');
if (video?.url) {
  const { transcript } = await vn.transcribe(video.url);
  console.log(transcript);
}
```

- `searchFacebook({ query, sort?, match?, max_results?, after_datetime?, before_datetime?, country?, location_id?, cursor? })` returns `{ query, sort, match, country, posts, total_found, next_cursor }`, 1 to 100 posts per call (default 10). `sort: 'latest'` (default) gives the newest posts first; `'top'`, Facebook's own order, is better for days in the past. Facebook widens a search with near words, more so with `'latest'`: `match: 'all_words'` keeps only the posts that hold every word of the query (in their text, the post they share or the title of their link; upper case and accents do not count), so fewer posts, sometimes none. `country` is whose Facebook results you get (ISO 3166-1 alpha-2, lowercase or uppercase, default `FR`). `location_id` is the numeric ID of a Facebook place, as a string: the posts tagged there come first.
- `listFacebookPosts({ url, max_results?, after_datetime?, before_datetime?, cursor? })` returns `{ source, posts, total_found, next_cursor }`, newest first, 1 to 100 posts per call (default 10). `url` is the address of a page, a public profile or a public group; a username (`example.page`) or a numeric ID works for a page. `source` has `type` (`'page'`, also for a profile, or `'group'`), `id`, `name` and `url`. Nothing public at this address: `NotFoundError` (`'source_not_found'`); its posts are not public: `NotFoundError` (`'source_not_public'`).
- `getFacebookPost({ url })` returns `{ post }` for a post, a photo, a video, a reel, a group post or a share link that leads to one (`fb.watch`, `facebook.com/share/...`). No public post at this address: `NotFoundError` (`'post_not_found'`).
- `listFacebookComments({ url, sort?, include_replies?, max_results?, cursor? })` returns `{ post, sort, comments, total_found, next_cursor }`, 1 to 200 comments per call (default 30), replies included. `sort` is `'top'` (default, Facebook's own order) or `'latest'`. The list is flat: `depth` is 0 for a comment and 1 or more for a reply, whose `parent_id` is the `id` of what it answers; `include_replies: false` leaves the replies out. Facebook counts comments it does not show to everyone, so a whole list can be shorter than `post.comments`.
- **Duration:** a call for 100 posts can take about a minute. A shorter `axiosConfig.timeout` is raised to 2 minutes for these calls, never lowered.
- **Dates:** `after_datetime` and `before_datetime` take `YYYY-MM-DD` or an ISO datetime with timezone. A day alone in `before_datetime` is included whole.
- **Next page:** send `next_cursor` back as `cursor`. What you asked travels in it: only `max_results` and `include_usage` are read beside it. An answer can hold fewer results than `max_results`, even none, and still have a `next_cursor`; `null` is the end. A list without its `query` or `url` and without `cursor` throws before anything is sent.
- A `FacebookPost` has `id`, `url`, `text`, `published_at` as a `Date`, `author`, `group`, `views` (for a video), `likes` (the reactions of all types, the number Facebook shows), `comments`, `shares`, `reactions` (by type), `attachments` and `shared_post`. A `FacebookComment` has `id`, `url`, `text`, `published_at`, `language`, `author`, `likes`, `reactions`, `replies` (their number), `depth`, `parent_id` and `attachments`. A field Facebook does not give is `null`; `text`, `reactions` and `attachments` are always there. For a person, `author.id` can start with `pfbid` instead of being a number.
- An attachment is a `'photo'`, a `'video'` or a `'link'`. The address of a video (`url`, or the post's own `url`) works with `getTranscript()`, `transcribe()`, `watch()` and `extractVideo()`. `image_url`, `video_url` and `author.avatar_url` stop working after a while: use them soon after the call.
- Other errors: `BadRequestError` (`'invalid_url'`, `'invalid_cursor'`, `'invalid_parameter'`, `'missing_parameter'`); `ServerError` (`'facebook_unavailable'`, 502) when Facebook does not answer: retry in a moment.
- Billing of `searchFacebook` and `listFacebookPosts`: 1 `residential_request` per 10 posts returned, at least 1 per call. A call that reads a lot and finds little (narrow dates, `match: 'all_words'`) costs at least 1 per 3 pages of results read for a search, and per 5 for a page or a group.
- Billing of `getFacebookPost` and `listFacebookComments`: 1 `standard_request` per post, and 1 per 30 comments returned, at least 1 per call and per 10 pages read (the replies of one comment are a page). Some of these calls are billed in `residential_request` instead, with the same count; `include_usage` shows which.
- Each page read with `next_cursor` is a call of its own, billed the same way. A call that fails is not charged, a 404 or a 502 included.

### 10i. Instagram: profile, posts, reels, one post, comments, popular reels (sync)

Six calls read Instagram's public content in one request, no job and no AI. Each takes one object and accepts `include_usage`. `username` is the username, `@username` or the address of the profile.

```ts
// A profile: name, bio, links, followers
const { profile } = await vn.getInstagramProfile({ username: 'example_user' });
console.log(profile.display_name, profile.followers, profile.private);

// Its reels, the latest first, 12 per call, page by page
let page = await vn.listInstagramReels({ username: 'example_user' });
const reels = [...page.reels];
while (page.next_cursor && reels.length < 50) {
  page = await vn.listInstagramReels({ cursor: page.next_cursor }); // the profile travels in the cursor
  reels.push(...page.reels);
}
for (const reel of reels) console.log(reel.published_at_estimated, reel.views, reel.likes, reel.url);

// Its photos, carousels, videos and reels, with their captions
const { posts } = await vn.listInstagramPosts({ username: 'example_user' });

// One post: exact date, likes, and each photo and video of a carousel
const { post } = await vn.getInstagramPost({ url: 'https://www.instagram.com/p/DExample123/' });
console.log(post.published_at, post.likes, post.caption, post.media);

// Its comments
const { comments } = await vn.listInstagramComments({ url: post.url });
for (const comment of comments) console.log(comment.author, comment.likes, comment.text);

// What a reel says
const { transcript } = await vn.transcribe(reels[0].url);

// The popular reels of a keyword
const popular = await vn.searchInstagram({ query: 'football' });
for (const reel of popular.posts) console.log(reel.views, reel.creator, reel.caption);
```

- `getInstagramProfile({ username })` returns `{ profile }`. A private profile is given too, with `private: true`. The number of posts of a profile is not available. No profile at this username: `NotFoundError` (`'profile_not_found'`).
- `listInstagramReels({ username, cursor? })` returns `{ username, reels, total_found, next_cursor }`, with the `views`, `likes` and `comments` of each reel, but not its caption or its length.
- `listInstagramPosts({ username, cursor? })` returns `{ username, posts, total_found, next_cursor }`, the pinned posts first, then the latest ones, with their `caption` and `hashtags`, but no views, likes or comments.
- `getInstagramPost({ url })` returns `{ post }` with its caption, exact date, likes and number of comments, the address of its video file and the `media` of a carousel, but not its views. No public post at this address: `NotFoundError` (`'post_not_found'`).
- `listInstagramComments({ url, cursor? })` returns `{ post, comments, total_found, next_cursor }`, up to 24 comments per call, in Instagram's order. The replies to a comment are not available. Instagram counts them, and the comments it hides, in the number of comments of a post: a whole list can hold fewer.
- `searchInstagram({ query, cursor? })` returns `{ query, mode, posts, total_found, next_cursor }`, up to 24 reels per call. It is a short list, usually fewer than 100 reels in all, rarely recent, and empty for many keywords. To follow what is published now, list the reels of the creators you follow.
- **Dates:** `published_at` is exact. `published_at_estimated`, in the two lists of a profile, is an estimate: usually a few minutes before the real date, and hours or days before for a post prepared in advance. Both are a `Date`.
- **Next page:** send `next_cursor` back as `cursor`; `null` is the end. A list without its `query`, `username` or `url` and without `cursor` throws before anything is sent.
- A field Instagram does not give is absent. `thumbnail`, `video_url` and `profile_picture` stop working after a while: use them soon after the call, and keep the `url` of the post.
- **Duration:** a shorter `axiosConfig.timeout` is raised to 90 seconds for these calls, never lowered.
- Other errors: `AccessDeniedError` (`'profile_private'`) for the posts or the reels of a private profile; `BadRequestError` (`'invalid_parameter'`, `'invalid_url'`, `'invalid_cursor'`); `ServerError` (`'instagram_unavailable'`, 502) when Instagram does not answer: retry in a few minutes.
- **Billing:** one request per call. `listInstagramComments` is billed 1 `residential_request`; the five others 1 `standard_request`, or 1 `residential_request` for some calls: `include_usage` shows which. A call that fails is not charged, except the posts or the reels of a private profile, billed one request.

### 11. Organize files with namespaces

```ts
// Create a namespace
const ns = await vn.createNamespace({ name: 'Client Calls' });

// Assign a file to namespaces
const updated = await vn.updateFileNamespaces(fileId, {
  namespace_ids: [ns.id!],
});
console.log(updated.namespaces);
// [{ id: "...", name: "Client Calls" }]

// List files filtered by namespace
const files = await vn.getFiles({ namespace_id: ns.id! });

// List all namespaces
const all = await vn.getNamespaces();
```

### 12. Usage and credits

```ts
const usage = await vn.getUsage();

console.log(`Credits remaining: ${usage.credits.monthly_remaining}`);
console.log(`Transcription hours used: ${usage.usage.transcriptionHour?.used}`);
console.log(`Standard requests used: ${usage.usage.standardRequest?.used}`);
console.log(`Hours of video watched: ${usage.usage.watchHour?.used}`);
console.log(`Scene analysis hours: ${usage.usage.sceneAnalysisHour?.used}`);
console.log(`Storage: ${usage.storage.usedFormatted} / ${usage.storage.limitFormatted}`);
console.log(`Channels indexed: ${usage.channelsIndexed.used} / ${usage.channelsIndexed.limit}`);
console.log(`Period ends: ${usage.billingPeriod.end?.toISOString() ?? 'no subscription period'}`);
```

`usage.usage` has one counter per meter: `standardRequest`, `residentialRequest`, `searchRequest`, `analysisRequest`, `sceneAnalysisHour`, `transcriptionHour`, `watchHour`, `liveTranscriptionHour` (hours of TikTok and YouTube LIVE transcribed in real time), `liveWatchHour` (hours of TikTok and YouTube LIVE watched in real time) and `frameAnalysis`. `frameAnalysis` (unit `'frames'`) counts the scenes charged in the former unit, before `watchHour`. `usagePeriod` and `billingPeriod` have `start` and `end` as `Date`s, or `undefined` when the account has no subscription period.

### Per-call usage

Pass `include_usage: true` to most endpoints (`getTranscript`, `transcribeVideo`, `watchVideo`, `extractVideoData`, `extractFileData`, `searchYouTube`, `listYouTubeSearch`, `listYouTubeLive`, `listYouTubeChannelVideos`, `searchFiles`) to receive a `usage` block describing exactly what the request cost. For background jobs (`vn.transcribe`, `vn.watch`, `vn.extractVideo`, ...), pass it in the options: `vn.transcribe(url, { include_usage: true })`, `vn.transcribe.submit(url, { include_usage: true })`, or `vn.transcribe.resume(taskId, { include_usage: true })`. The result's `usage` is filled in once the job completes. A failed job has all its charges reverted, so it has no usage.

The `usage` field is a `UsageBlock`:

```ts
const { usage } = await vn.getTranscript({
  video_url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  include_usage: true,
});

if (usage) {
  console.log(usage.total_credits);            // net credits deducted by this request
  console.log(usage.credits_remaining_after);  // credits left after the request (undefined without a credit limit)

  // Every meter that fired, consolidated to one entry per service_type:
  for (const charge of usage.charges) {
    console.log(charge.service_type, charge.quantity, charge.credits, charge.waived);
  }

  // Convenience accessors:
  const residential = usage.charge_for('residential_request'); // matching charge entry or undefined
  const tokens = usage.analysis_tokens;                         // { prompt_tokens, completion_tokens, total_tokens }
  console.log(tokens?.total_tokens);
}
```

`credits_remaining_after` is the number of credits left on the account (monthly + purchased) after this request's charges. It is `undefined` on plans without a credit limit, where the API leaves it out.

`service_type` is one of: `standard_request`, `residential_request`, `transcription_hour`, `live_transcription_hour`, `watch_hour`, `live_watch_hour`, `analysis_request`, `search_request`, `scene_analysis_hour`. `watch_hour` replaces `frame_analysis`, the former meter of the scenes. What each meter costs: see the [documentation](https://docs.vidnavigator.com/api-reference/usage-costs). LLM token counts (for `/extract/*` and `/youtube/search`) are nested inside the `analysis_request` charge — read them via the `analysis_tokens` accessor rather than expecting flat `total_tokens`. When a charge is waived, the entry carries `waived: true` + `credits_saved`, and the block carries a top-level `waived.credits_saved`.

---

## API Reference

All methods return a `Promise`. Responses are automatically parsed into typed model classes.

### Transcripts

| Method | Description |
|--------|-------------|
| `getTranscript(payload)` | Get a transcript for any supported video; auto-detects the platform from the URL (note: Instagram uses `transcribeVideo`). `translate_to` also returns it in another language |
| `transcribe(urlOrInput, options?)` | Speech-to-text of any length. Input: `video_url`, `transcript_text`, `all_videos` (Instagram carousels), `include_speakers` (a `speaker` label on each segment), `translate_to` (the transcript in another language, in `translation`), `webhook_url`. See [Background jobs](#background-jobs) |
| `transcribeVideo(payload, options?)` | Same as `transcribe()`, with the original payload shape (`include_usage` in the payload) |

**Common options:** `video_url`, `language`, `metadata_only`, `fallback_to_metadata`, `transcript_text`, `include_usage`

### Watch

| Method | Description |
|--------|-------------|
| `watch(urlOrInput, options?)` | What a video shows, scene by scene, next to its transcript. Input: `video_url`, `include_transcript`, `transcript_text`, `include_speakers` (a `speaker` label on each segment), `webhook_url`. Returns a `WatchResult`. See [Background jobs](#background-jobs) |
| `watchVideo(payload, options?)` | Same as `watch()`, with `include_usage` in the payload |

### Background jobs

| Member | Description |
|--------|-------------|
| `vn.transcribe`, `vn.watch`, `vn.extractVideo`, `vn.tweetStatement`, `vn.tiktokProfile`, `vn.tiktokSearch`, `vn.tiktokLiveSearch` | Call directly to submit and wait for the result. Options: `include_usage`, `timeoutMs`, `intervalMs`, `fastStart`, `signal`, `onPoll` |
| `.submit(input, { include_usage? })` | Start the job and return a `Job` immediately |
| `.resume(task_id, { include_usage? })` | Get a `Job` for a job you already started (no request is made) |
| `job.task_id`, `job.job_type`, `job.check_status_url`, `job.webhook_url` | Job details from the submit response |
| `job.status()` | Check once; returns `'processing'`, `'completed'` or `'failed'` |
| `job.refresh()` | Check once; returns the full task (`error`, `webhook`, timestamps, ...) |
| `job.result(options?)` | Wait until finished and return the result. Throws on failure or timeout; every error carries `task_id` |
| `job.wait(options?)` | Wait until finished and return the final task, without throwing on failure |

Results: `transcribe` → same shape as `transcribeVideo()`; `watch` → `WatchResult` (`video_info`, `transcript`, `scenes`, `frames_analyzed`, `usage?`); `extractVideo` → `{ data, video_info, frames_analyzed?, schema?, evidence?, usage? }`; `tweetStatement` → `TweetStatement`; `tiktokProfile` / `tiktokSearch` / `tiktokLiveSearch` → the completed task with every page of `videos` / `results`.

### Webhooks

| Function | Description |
|----------|-------------|
| `constructWebhookEvent(rawBody, signatureHeader, secret, options?)` | Verify a delivery and return the parsed `WebhookEvent`. Throws `WebhookSignatureError` if the signature is invalid |
| `verifyWebhookSignature(rawBody, signatureHeader, secret, options?)` | Same check, returning `true` / `false` |
| `WEBHOOK_HEADERS` | Header names: `signature`, `delivery`, `event`, `taskId` |

`options`: `toleranceSeconds` (default `300`, `0` turns the check off). Event types: `transcribe.*`, `watch.*`, `extract_video.*`, `tweet_statement.*`, `tiktok_profile.*`, `tiktok_search.*`, `tiktok_live_search.*`, each with `.completed` or `.failed`. The webhook of a LIVE transcription session has two events of its own, `tiktok_live_transcribe.segments` and `tiktok_live_transcribe.ended`, typed `TikTokLiveTranscriptionWebhookEvent`: pass it as the type argument, `constructWebhookEvent<TikTokLiveTranscriptionWebhookEvent>(...)`. A YouTube session's are `youtube_live_transcribe.segments` and `youtube_live_transcribe.ended`, typed `YouTubeLiveTranscriptionWebhookEvent`; `LiveTranscriptionWebhookEvent` is either platform's. The webhook of a LIVE watch session sends `tiktok_live_watch.scenes` and `tiktok_live_watch.ended`, or `youtube_live_watch.scenes` and `youtube_live_watch.ended`, typed `LiveWatchWebhookEvent`.

### TikTok

| Method | Description |
|--------|-------------|
| `tiktokProfile(urlOrInput, options?)` | List the videos of a public profile: the completed task with every video. See [Background jobs](#background-jobs) |
| `tiktokSearch(queryOrInput, options?)` | Keyword search returning the completed task with every result |
| `tiktokLiveSearch(queryOrInput, options?)` | LIVE search returning the completed task with every room and its stream URLs |
| `submitTikTokProfileScrape(payload)` | Lower-level: start the list of a public TikTok profile's videos. Returns a `task_id` immediately. Options: `max_posts`, `after_datetime`, `before_datetime`, `min_likes`, `max_likes`, `webhook_url` |
| `getTikTokProfileScrape(task_id, query?)` | Poll task status and retrieve a page of videos. Options: `cursor`, `limit`, `include_usage` |
| `submitTikTokSearch(payload)` | Start an async TikTok keyword search. Returns a `task_id` immediately. Options: `max_results`, `parallel_search_slices`, `sort_by`, `published_within`, `after_datetime`, `before_datetime`, `min_likes`, `max_likes`, `min_views`, `max_views`, `country`, `webhook_url` |
| `getTikTokSearch(task_id, query?)` | Poll search status and retrieve a page of results. Options: `cursor`, `limit`, `include_usage` |
| `submitTikTokLiveSearch(payload)` | Start an async TikTok LIVE search. Returns a `task_id` immediately. Options: `max_results`, `country`, `include_stream_urls`, `webhook_url` |
| `getTikTokLiveSearch(task_id, query?)` | Poll LIVE search status and retrieve a page of rooms. Options: `cursor`, `limit`, `include_usage` |
| `getTikTokLiveRoom(payload)` | One LIVE room right away, by `room_id`, `username` or `url`. Options: `include_comments`, `comments_limit`, `include_stream_urls`, `include_usage` |
| `startTikTokLiveTranscription(payload)` | Start transcribing a LIVE room in real time, by `room_id`, `username` or `url`. Options: `language`, `max_duration_minutes`, `include_partials`, `include_speakers`, `webhook_url`. Returns `{ session, events_url, check_status_url }`; the running session when the room is already transcribed |
| `streamTikTokLiveTranscriptionEvents(options?)` | The events of your TikTok sessions as they happen, for `for await`: `started`, `final`, `partial`, `ended`. Options: `session_id`, `after`, `reconnect`, `signal` |
| `getTikTokLiveTranscription(session_id, query?)` | A session and a page of its final sentences. Options: `after_seq`, `limit`. Returns `{ session, segments, partial, pagination }` |
| `listTikTokLiveTranscriptions(query?)` | The TikTok sessions in progress, or all of them with `status: 'all'`. Returns `{ sessions }` |
| `stopTikTokLiveTranscription(session_id)` | Stop a session. Returns `{ session }` |
| `startTikTokLiveWatch(payload)` | Start watching a LIVE room in real time, by `room_id`, `username` or `url`. Options: `max_duration_minutes`, `webhook_url`. Returns `{ session, events_url, check_status_url }`; the running session when the room is already watched |
| `streamTikTokLiveWatchEvents(options?)` | The events of your TikTok watch sessions as they happen, for `for await`: `started`, `scene`, `ended`. Options: `session_id`, `after`, `reconnect`, `signal` |
| `getTikTokLiveWatch(session_id, query?)` | A session and a page of its scenes. Options: `after_seq`, `limit`. Returns `{ session, scenes, pagination }` |
| `listTikTokLiveWatches(query?)` | The TikTok watch sessions in progress, or all of them with `status: 'all'`. Returns `{ sessions }` |
| `stopTikTokLiveWatch(session_id)` | Stop a session. Returns `{ session }` |

Completed profile tasks include `videos`; completed search tasks include `results`. Both include `pagination`, optional `stats`, and an optional short-lived `download_url` for retrieving the whole result as JSON. Failed tasks include `error` (`{ error, message, http_status }`). Datetime filters use `after_datetime` and `before_datetime`, each accepting either `YYYY-MM-DD` or full ISO datetime strings with timezone; TikTok `published_at` values are parsed into JavaScript `Date` objects, and numeric counters such as `views` and `likes` are normalized to integers.

### YouTube LIVE transcription

| Method | Description |
|--------|-------------|
| `startYouTubeLiveTranscription(payload)` | Start transcribing a YouTube live in real time, by `video_id`, `url` or `channel` (its live now), exactly one. Options: `language`, `max_duration_minutes`, `include_partials`, `include_speakers`, `webhook_url`. Returns `{ session, events_url, check_status_url }` with a `YouTubeLiveTranscriptionSession`; the running session when the live is already transcribed |
| `streamYouTubeLiveTranscriptionEvents(options?)` | The events of your YouTube sessions as they happen, for `for await`: `started`, `final`, `partial`, `ended`. Options: `session_id`, `after`, `reconnect`, `signal` |
| `getYouTubeLiveTranscription(session_id, query?)` | A session and a page of its final sentences. Options: `after_seq`, `limit`. Returns `{ session, segments, partial, pagination }` |
| `listYouTubeLiveTranscriptions(query?)` | The YouTube sessions in progress, or all of them with `status: 'all'`. Returns `{ sessions }` |
| `stopYouTubeLiveTranscription(session_id)` | Stop a session. Returns `{ session }` |

See [YouTube LIVE transcription in real time](#10d-youtube-live-transcription-in-real-time).

### YouTube LIVE watch

| Method | Description |
|--------|-------------|
| `startYouTubeLiveWatch(payload)` | Start watching a YouTube live in real time, by `video_id`, `url` or `channel` (its live now), exactly one. Options: `max_duration_minutes`, `webhook_url`. Returns `{ session, events_url, check_status_url }`; the running session when the live is already watched |
| `streamYouTubeLiveWatchEvents(options?)` | The events of your YouTube watch sessions as they happen, for `for await`: `started`, `scene`, `ended`. Options: `session_id`, `after`, `reconnect`, `signal` |
| `getYouTubeLiveWatch(session_id, query?)` | A session and a page of its scenes. Options: `after_seq`, `limit`. Returns `{ session, scenes, pagination }` |
| `listYouTubeLiveWatches(query?)` | The YouTube watch sessions in progress, or all of them with `status: 'all'`. Returns `{ sessions }` |
| `stopYouTubeLiveWatch(session_id)` | Stop a session. Returns `{ session }` |

See [YouTube LIVE watch in real time](#10g-youtube-live-watch-in-real-time).

### Files

| Method | Description |
|--------|-------------|
| `getFiles(query?)` | List uploaded files (paginated). Filter by `status` or `namespace_id` |
| `getFile(file_id, query?)` | Get file info and transcript, and the `scenes` of the file once `file_info.scenes_status` is `'completed'`. Pass `transcript_text: true` for plain text |
| `uploadFile(options)` | Upload audio/video. Options: `filePath` or `source_url` (the link of a public file), exactly one; `wait_for_completion`, `namespace_ids`, `include_scenes` (also analyze the scenes of a video file), `include_speakers` (a `speaker` label on each segment of the transcript) |
| `watchFile(file_id)` | Start the scene analysis of a file already uploaded (`POST /v1/watch/file` with `{ file_id }`). Returns `{ file_id, scenes_status, message }`, with `scenes_status` `'processing'` or `'completed'` |
| `deleteFile(file_id)` | Delete a file |
| `getFileUrl(file_id)` | Get a signed download URL |
| `retryFileProcessing(file_id)` | Retry a failed processing job |
| `cancelFileUpload(file_id)` | Cancel an in-progress upload |

**Supported formats:** mp4, webm, mov, avi, wmv, flv, mkv, m4a, mp3, mpeg, mpga, wav

### Namespaces

| Method | Description |
|--------|-------------|
| `getNamespaces()` | List all namespaces |
| `createNamespace({ name })` | Create a new namespace |
| `updateNamespace(id, { name })` | Rename a namespace |
| `deleteNamespace(id)` | Delete a namespace |
| `updateFileNamespaces(file_id, { namespace_ids })` | Assign a file to namespaces. Returns updated `namespace_ids` and `namespaces` |

### Extraction

| Method | Description |
|--------|-------------|
| `extractVideo(input, options?)` | Structured data from an online video of any length, with `POST /v1/extract/async` then `GET /v1/extract/{task_id}`. Input: `video_url`, `schema` or `schemaFilePath`, `what_to_extract`, `transcribe`, `include_scenes`, `include_transcript`, `webhook_url`. Returns `{ data, video_info, frames_analyzed?, schema?, evidence?, usage? }` |
| `extractVideoData(payload, options?)` | Same as `extractVideo()`, with the original payload shape (`include_usage` in the payload) |
| `extractFileData(payload)` | Extract structured data from an uploaded file transcript, and from its scenes with `include_scenes`. Returns `{ data, file_info, frames_analyzed?, schema?, evidence?, usage? }`. A file that has no scenes throws `ScenesNotAvailableError` with `include_scenes` |

**Options:** `schema` (a standard JSON Schema; optional when `what_to_extract` is given), `schemaFilePath` (JSON/YAML schema file via multipart form-data), `what_to_extract` (what to extract, in plain words: guides the extraction, or alone, writes the schema), `include_scenes` (also extract from what the video or the file shows; the result then has `frames_analyzed`, plus `scenes_error` or `transcript_error` when one of the two could not be had), `include_transcript` (`false`, with `include_scenes: true`: from what is shown alone), `include_usage` (attach a per-call `UsageBlock`; read LLM tokens via `usage.analysis_tokens`)

**Schema property types:** `string`, `number`, `integer`, `boolean`, `array`, `object`, and `enum` to restrict a property to a list of values

### X posts

| Method | Description |
|--------|-------------|
| `tweetStatement(tweetIdOrInput, options?)` | Structured claim analysis of an X/Twitter tweet, including attached media of any length. Input: `tweet_id`, `include_scenes` (also read what the post's video and the quoted post's video show), `webhook_url`. Returns a `TweetStatement`. See [Background jobs](#background-jobs) |
| `getTweetStatement(payload, options?)` | Same as `tweetStatement()`, with the original payload shape |

With `include_scenes: true`, the `TweetStatement` also has `frames_analyzed`, and `scenes_error` (`{ error, message }`) when a video's picture could not be read: that video is then summarized from its transcript alone.

### Search

| Method | Description |
|--------|-------------|
| `searchYouTube(payload)` | YouTube's own search results, without AI, by default (`POST /v1/youtube/search` with `analyze: false`): returns `{ results, query, total_found, next_cursor, usage? }` (`ListYouTubeSearchResult`), like `listYouTubeSearch`. With `analyze: true`, the same search, then each video analysed and ranked against the query (`POST /v1/youtube/search` with `analyze: true`): returns `{ results, query, total_found, next_cursor, explanation?, usage?, status?, error_code? }` (`SearchYouTubeResult`) |
| `listYouTubeSearch(payload)` | YouTube's own search results, without AI (`POST /v1/youtube/search` with `analyze: false`): the same as `searchYouTube` without `analyze`. Returns `{ results, query, total_found, next_cursor, usage? }` |
| `listYouTubeLive(payload)` | YouTube broadcasts live now for a query, without AI (`POST /v1/youtube/live/search`). Returns `{ results, query, total_found, next_cursor, usage? }`, like `listYouTubeSearch` |
| `listYouTubeChannelVideos(payload)` | The videos of a YouTube channel, without AI (`POST /v1/youtube/channel`). Returns `{ channel, videos, total_found, next_cursor, usage? }` |
| `getYouTubeLiveInfo(payload)` | One YouTube live right away (`POST /v1/youtube/live/info`), by `video_id`, `url` or `channel`. Options: `include_comments`, `comments_limit`, `include_usage`. Returns `{ live, comments?, pinned_comment?, usage? }`. See [One YouTube live and its chat](#10e-one-youtube-live-and-its-chat-sync) |
| `searchSnapchat(payload)` | Search Snapchat by keyword and `country` (default `FR`), without AI (`POST /v1/snapchat/search`). Returns `{ query, country, videos, profiles, places, related_hashtags, total_found, usage? }`. See [Snapchat](#10f-snapchat-search-hashtags-topics-trending-places-profiles-one-video-sync) |
| `getSnapchatHashtagVideos(payload)` | The Spotlight videos of a hashtag (`POST /v1/snapchat/hashtag`). Returns `{ hashtag, videos, related_topics, total_found, usage? }` |
| `getSnapchatTopicVideos(payload)` | The Spotlight videos of a topic (`POST /v1/snapchat/topic`). Returns `{ topic, videos, related_topics, total_found, usage? }` |
| `getSnapchatTrendingVideos(payload)` | A country's Spotlight feed (`POST /v1/snapchat/trending`). Options: `country`, `max_results`, `cursor`. Returns `{ country, videos, total_found, next_cursor, usage? }` |
| `getSnapchatPlaceSnaps(payload)` | The latest snaps at a place (`POST /v1/snapchat/geo/search`). Returns `{ place, snaps, other_places, total_found, usage? }` |
| `getSnapchatProfile(payload)` | A public profile (`POST /v1/snapchat/profile`). Options: `include_snaps`. Returns `{ profile, spotlights, story, highlights, usage? }` |
| `getSnapchatVideo(payload)` | One Spotlight video (`POST /v1/snapchat/video`). Returns `{ video, usage? }` |
| `searchFacebook(payload)` | Search public Facebook posts by keyword, without AI (`POST /v1/facebook/search`). Options: `sort`, `match`, `max_results`, `after_datetime`, `before_datetime`, `country` (default `FR`), `location_id`, `cursor`. Returns `{ query, sort, match, country, posts, total_found, next_cursor, usage? }`. See [Facebook](#10h-facebook-search-posts-of-a-page-or-group-one-post-comments-sync) |
| `listFacebookPosts(payload)` | The posts of a page, a public profile or a public group, newest first (`POST /v1/facebook/posts`). Options: `max_results`, `after_datetime`, `before_datetime`, `cursor`. Returns `{ source, posts, total_found, next_cursor, usage? }` |
| `getFacebookPost(payload)` | One public post, with its counts (`POST /v1/facebook/post`). Returns `{ post, usage? }` |
| `listFacebookComments(payload)` | The comments of a post and their replies (`POST /v1/facebook/comments`). Options: `sort`, `include_replies`, `max_results`, `cursor`. Returns `{ post, sort, comments, total_found, next_cursor, usage? }` |
| `getInstagramProfile(payload)` | An Instagram profile, without AI (`POST /v1/instagram/profile`). Returns `{ profile, usage? }` |
| `listInstagramPosts(payload)` | The posts of a public profile, its pinned ones first, 12 per call (`POST /v1/instagram/posts`). Option: `cursor`. Returns `{ username, posts, total_found, next_cursor, usage? }` |
| `listInstagramReels(payload)` | The reels of a public profile, the latest first, 12 per call, with their counts (`POST /v1/instagram/reels`). Option: `cursor`. Returns `{ username, reels, total_found, next_cursor, usage? }` |
| `getInstagramPost(payload)` | One public post or reel (`POST /v1/instagram/post`). Returns `{ post, usage? }` |
| `listInstagramComments(payload)` | The comments of a post or a reel (`POST /v1/instagram/comments`). Option: `cursor`. Returns `{ post, comments, total_found, next_cursor, usage? }` |
| `searchInstagram(payload)` | The popular reels of a keyword (`POST /v1/instagram/search`). Option: `cursor`. Returns `{ query, mode, posts, total_found, next_cursor, usage? }` |
| `searchFiles(payload)` | Semantic search across uploaded files, with optional `namespace_ids` scope |

**`searchYouTube` options:** `analyze` (`false` or left out: YouTube's own results; `true`: each video found also analysed), and the `listYouTubeSearch` options below, the same with or without `analyze`. With `analyze: true`, `max_results` is also capped by your plan's limit, `focus: 'relevance'` puts the best matches first and `focus: 'popularity'` the videos that answer the query, most viewed first, and `purpose` sets what the analysis looks for (`'standard'` (default) \| `'support'` \| `'oppose'` \| `'example'` \| `'explain'` \| `'illustrate'`; without `analyze: true`, it throws before anything is sent).

Results with `analyze: true` are `YouTubeAnalyzedVideo`s: the listed video, with `likes`, `published_date`, `relevance_score`, `transcript_summary`, `people`, `places`, `key_subjects`, `timestamp`, `relevant_text` and `query_relevance`. If credits run out mid-analysis the API returns a partial result: `searchYouTube` with `analyze: true` surfaces it as `{ status: 'partial', error_code: 'insufficient_credits_video_search', results, next_cursor, usage? }` instead of throwing.

**`listYouTubeSearch` options:** `query` (required unless `cursor` is given), `max_results` (1 to 100, default 20), `upload_date` (`'hour'` \| `'today'` \| `'week'` \| `'month'` \| `'year'`), `focus` (`'relevance'` (default, YouTube's order) \| `'popularity'` (most viewed first)), `include_shorts` (default `true`), `type` (`'all'` (default, Shorts mixed in) \| `'videos'` (no Shorts) \| `'shorts'` (Shorts only)), `length` (`'short'` (under 3 minutes) \| `'medium'` (3 to 20 minutes) \| `'long'` (over 20 minutes)), `features` (only videos with all of them: `'hd'`, `'4k'`, `'subtitles'`, `'creative_commons'`, `'360'`, `'vr180'`, `'3d'`, `'hdr'`, `'location'`, `'purchased'`), `country` (the country the search is made from, a lowercase two-letter code; default `'us'`), `cursor` (the `next_cursor` of the previous call: the query and the filters travel in it), `include_usage`.

**`listYouTubeLive` options:** `query` (required unless `cursor` is given), `max_results` (1 to 100, default 20), `focus` (`'relevance'` (default, YouTube's order) \| `'popularity'` (most viewed first)), `features` and `country` (as for `listYouTubeSearch`), `cursor` (the `next_cursor` of the previous call), `include_usage`.

**`listYouTubeChannelVideos` options:** `channel` (a channel URL, a handle or a channel ID; required unless `cursor` is given), `sort` (`'latest'` (default) \| `'popular'` \| `'oldest'`), `max_results` (1 to 300, default 30), `cursor` (the `next_cursor` of the previous call: the channel and the sort travel in it), `include_usage`.

All three return `YouTubeListedVideo`s, with `next_cursor` `null` when there is nothing more. See [YouTube search results and a channel's videos](#10b-youtube-search-results-and-a-channels-videos-without-ai) and [YouTube broadcasts live now](#10c-youtube-broadcasts-live-now).

### System

| Method | Description |
|--------|-------------|
| `getUsage()` | Credits, activity counters, storage, channels indexed, subscription info |
| `healthCheck()` | API health status (no auth required) |

## Error Handling

Every API error is mapped to a specific exception class, all extending `VidNavigatorError`:

```ts
import {
  VidNavigatorClient,
  AuthenticationError,
  NotFoundError,
  RateLimitExceededError,
} from 'vidnavigator';

try {
  await vn.getFile('nonexistent-id');
} catch (error) {
  if (error instanceof NotFoundError) {
    console.log(error.status_code);    // 404
    console.log(error.error_message);  // "File not found"
  } else if (error instanceof RateLimitExceededError) {
    console.log('Slow down! Rate limited.');
  }
}
```

| Error Class | HTTP | When |
|-------------|:----:|------|
| `BadRequestError` | 400 | Invalid parameters (`invalid_parameter`, `missing_parameter`, `invalid_url`, `invalid_cursor`, ...), or a [link](#8d-upload-from-a-link) that gives no file (`source_url_unavailable`, `unsupported_url`, `file_too_large`, ...) |
| `AuthenticationError` | 401 | Invalid or missing API key |
| `PaymentRequiredError` | 402 | Any 402. Its two subclasses, `InsufficientCreditsError` and `StorageQuotaExceededError`, say which one |
| `InsufficientCreditsError` | 402 | Not enough credits (`insufficient_credits`), at job submit or while a job runs. Extends `PaymentRequiredError` |
| `AccessDeniedError` | 403 | Insufficient permissions, or the posts and reels of a private Instagram profile (`profile_private`) |
| `NotFoundError` | 404 | Resource does not exist, a job's `task_id` is unknown or expired (`task_not_found`), or there is no YouTube channel at that address (`channel_not_found`), or no such YouTube live or TikTok LIVE room (`live_not_found`), or no such Snapchat hashtag, topic, place, profile or video (`hashtag_not_found`, `topic_not_found`, `place_not_found`, `profile_not_found`, `video_not_found`), or no public Facebook page, profile, group or post at that address (`source_not_found`, `post_not_found`), or a Facebook page, profile or group whose posts are not public (`source_not_public`), or no Instagram profile or post there (`profile_not_found`, `post_not_found`) |
| `ScenesNotAvailableError` | 409 | `include_scenes` was asked on an uploaded file that has no scenes to read (`scenes_not_available`). Has `scenes_status` (`'none'`, `'processing'` or `'failed'`) and, when failed, `scenes_error` |
| `StorageQuotaExceededError` | 402 | The storage of the plan is full (`storage_quota_exceeded`, on upload). A `PaymentRequiredError`, from 3.0.2 |
| `RateLimitExceededError` | 429 | Too many requests (`rate_limit_exceeded`): see the [rate limits](https://docs.vidnavigator.com/api-reference/rate-limiting) |
| `TooManyActiveJobsError` | 429 | A job could not start: too many of your jobs are already running, or too many files given as [links](#8d-upload-from-a-link) are still on their way (`too_many_active_jobs`): call again once one is finished. Extends `RateLimitExceededError` |
| `TooManyActiveSessionsError` | 429 | A LIVE transcription or a LIVE watch could not start: your organization's limit of LIVEs transcribed, or watched, at once, TikTok and YouTube together, is reached (`too_many_active_sessions`). Not a `RateLimitExceededError`: stop a session or wait for one to end |
| `LiveEndedError` | 409 | A LIVE transcription or a LIVE watch could not start: the LIVE is not on air, or the YouTube video is not live now (`live_ended`) |
| `GeoRestrictedError` | 451 | Content unavailable in your region |
| `ServerError` | 5xx | Unexpected server error, or YouTube did not answer a YouTube list or `getYouTubeLiveInfo` call (`youtube_unavailable`, 502), or did not serve a live, its sound or its picture (`live_unavailable`, 502), or Snapchat did not answer a Snapchat call (`snapchat_unavailable`, 502), or Facebook did not answer a Facebook call (`facebook_unavailable`, 502), or Instagram did not answer an Instagram call (`instagram_unavailable`, 502): retry later |
| `SystemOverloadError` | 503 | Temporary overload (has `retry_after_seconds`) |
| `TaskTimeoutError` | - | Waiting for a job took longer than `timeoutMs`. Has `task_id`; the job keeps running, so `resume(task_id)` it |
| `WebhookSignatureError` | - | `constructWebhookEvent()` got a missing, invalid, or expired signature |

A failed job throws the class matching its `error.http_status`, with `error_code` and `error_message` taken from its `error` details. Every error raised while waiting for a job has a `task_id` property.

## TypeScript Models

All API responses are parsed into typed classes with static `fromJSON()` constructors:

| Class | Description |
|-------|-------------|
| `VideoInfo` | Video metadata: title, channel, duration, views, likes, published date, keywords, carousel info |
| `FileInfo` | Uploaded file: name, size, type, duration, status, `source_url` (the link it was given as), `namespace_ids`, `namespaces`, and where its scene analysis stands: `scenes_status`, `frames_analyzed`, `scenes_error` |
| `TranscriptSegment` | Timed segment: `text`, `start`, `end` (seconds), and `speaker` on transcripts asked with `include_speakers` |
| `TranscriptTranslation` | A transcript in the language asked with `translate_to`: `language`, `source_language`, `transcript` |
| `Namespace` | Full namespace: id, name, created/updated timestamps |
| `NamespaceRef` | Lightweight `{ id, name }` reference embedded in file and search responses |
| `YouTubeListedVideo` | A video as YouTube lists it, from `searchYouTube` (without AI), `listYouTubeSearch`, `listYouTubeLive` and `listYouTubeChannelVideos`: `id`, `url`, `title`, `thumbnail`, `description` (search only), `duration`, `views`, `live_viewers`, `published_text`, `published_at` (ISO date-time worked out from `published_text`), `channel`, `channel_id`, `channel_url`, `is_short`, `is_live`, `is_upcoming`. Fields YouTube does not show are absent |
| `YouTubeAnalyzedVideo` | A video of `searchYouTube` with `analyze: true`: extends `YouTubeListedVideo` with `likes`, `published_date`, `relevance_score`, `transcript_summary`, `people`, `places`, `key_subjects` (names, as strings), `timestamp`, `relevant_text`, `query_relevance`. Fields that could not be read are absent |
| `YouTubeChannel` | A channel, from `listYouTubeChannelVideos`: `id`, `title`, `handle`, `url`, `thumbnail` (avatar), `subscriber_count`, `video_count` |
| `YouTubeLive` | A live, from `getYouTubeLiveInfo`: `id`, `url`, `title`, `description`, `thumbnail`, `status` (`'live'`, `'upcoming'`, `'ended'`), `is_live`, `viewers`, `views`, `likes`, `date_text`, `channel`, `channel_id`, `channel_url`, `channel_subscribers`, `channel_verified`, `chat_enabled`. Fields YouTube does not show are `null` |
| `YouTubeLiveComment` | A message of a live's chat, from `getYouTubeLiveInfo` with `include_comments`: `id`, `author`, `author_channel_id`, `text`, `created_at` as a `Date`, `type` (`'text'`, `'super_chat'`, `'super_sticker'`, `'membership'`), `amount`, `badges` |
| `SnapchatVideo` | A Spotlight video, from the Snapchat calls: `id`, `url`, `title`, `description`, `caption`, `thumbnail`, `video_url`, `duration`, `published_at` as a `Date`, `views`, `likes`, `comments`, `shares`, `creator`, `creator_name`, `creator_url`, `hashtags`, `keywords`, `blocked_countries`, `transcript_url`, `width`, `height`. Fields Snapchat does not give are absent |
| `SnapchatProfile`, `SnapchatProfileResult`, `SnapchatPlace`, `SnapchatPlaceSnap`, `SnapchatStory`, `SnapchatSnap` | The profile, the profile found by a search, the place, a snap at a place, a story or highlight and one of its snaps, as described in [Snapchat](#10f-snapchat-search-hashtags-topics-trending-places-profiles-one-video-sync) |
| `FacebookPost` | A public Facebook post, from the Facebook calls: `id`, `url`, `text`, `published_at` as a `Date`, `author`, `group`, `views`, `likes`, `comments`, `shares`, `reactions`, `attachments`, `shared_post`. Fields Facebook does not give are `null` |
| `FacebookComment` | A comment or a reply, from `listFacebookComments`: `id`, `url`, `text`, `published_at` as a `Date`, `language`, `author`, `likes`, `reactions`, `replies`, `depth`, `parent_id`, `attachments`. Fields Facebook does not give are `null` |
| `FacebookAuthor`, `FacebookReactions`, `FacebookAttachment`, `FacebookSharedPost`, `FacebookGroup`, `FacebookSource` | Who wrote a post or a comment, its reactions by type, a photo, video or link, the post it shares, its group, and the page, profile or group of a list, as described in [Facebook](#10h-facebook-search-posts-of-a-page-or-group-one-post-comments-sync) |
| `InstagramPost` | A public Instagram post or reel: `shortcode`, `url`, `type` (`'reel'`, `'video'`, `'photo'` or `'carousel'`), and, when Instagram gives them, `id`, `caption`, `hashtags`, `thumbnail`, `video_url`, `duration`, `media_count`, `media`, `published_at` or `published_at_estimated` as a `Date`, `views`, `likes`, `comments`, `shares`, `creator` and its details, `width`, `height` |
| `InstagramProfile`, `InstagramComment`, `InstagramMedia`, `InstagramLink`, `InstagramHighlight` | A profile, a comment, a photo or video of a carousel, a link of a bio, and stories kept on a profile |
| `FileSearchResult` | Extends `FileInfo` with `relevance_score`, `query_answer`, timestamps, signed URL |
| `UsageData` | Account-level usage from `getUsage()`: credits info, per-service activity counts, storage metrics, subscription details |
| `UsageBlock` | Per-call usage returned when `include_usage: true`: `charges[]`, `total_credits`, `credits_remaining_after`, `waived`, plus `charge_for(service_type)` and `analysis_tokens` accessors |
| `UsageCharge` | A single consolidated meter charge: `service_type`, `quantity`, `credits`, `waived`, `credits_saved`, and (on `analysis_request`) `tokens` |
| `CarouselInfo` | Carousel summary: total items, video/image count, transcribed count, total duration |
| `CarouselVideoResult` | Per-video result in a carousel: index, status, video info, transcript |
| `Job` | Handle returned by `.submit()` / `.resume()`: `task_id`, `status()`, `refresh()`, `result()`, `wait()` |
| `AsyncJob<T>` | Task snapshot of a transcription, watch, extraction, or tweet job (from `job.refresh()` / `job.wait()`): `task_status`, `result`, `error`, `webhook`, `request`, timestamps |
| `WatchResult` | A watched video, from `watch()`: `video_info`, `transcript` (left out with `include_transcript: false`), `transcript_error`, `speakers_error`, `scenes`, `frames_analyzed`, `usage` |
| `VideoScene` | What a video or an uploaded file shows between `start` and `end` (seconds): `description`, `on_screen_text`. Returned by `watch()` and by `getFile()` |
| `TikTokProfileScrapeSubmission` | Submitted TikTok profile task: `task_id`, status, profile URL, expiry, `webhook_url` |
| `TikTokProfileTask` | TikTok profile task with status, profile metadata, videos, pagination, `download_url`, `error`, `webhook` |
| `TikTokVideo` | Public TikTok video metadata, from a profile, including `published_at` as a `Date` and integer counters |
| `TikTokSearchSubmission` | Async TikTok keyword search submission: `task_id`, query, slice count, expiry, `webhook_url` |
| `TikTokSearchTask` | TikTok keyword search task with status, results, pagination, `download_url`, `error`, `webhook`; `stats` shows the `sort_by` / `published_within` the search ran with |
| `TikTokSearchResult` | Normalized TikTok keyword result, including `published_at` as a `Date` and integer counters |
| `TikTokLiveSearchSubmission` | Async TikTok LIVE search submission: `task_id`, query, country, `include_stream_urls`, expiry, `webhook_url` |
| `TikTokLiveSearchTask` | TikTok LIVE search task with status, rooms, pagination, `download_url`, `error`, `webhook`; billing follows `stats.results_count` and `stats.pages_fetched` |
| `TikTokLiveRoom` | A LIVE room: author, `stats.viewers`, `hashtags`, `category`, `game_tags`, `started_at` as a `Date`, and `stream_urls` (FLV / HLS by quality, audio only) |
| `TikTokLiveRoomDetail` | A `TikTokLiveRoom` from `getTikTokLiveRoom`: `status` / `isLive`, `ended_at`, `stats.new_followers`, `author.bio`, `share_url`, `chat_enabled`, `subscribers_only`, `products` |
| `LiveTranscriptionSession` | A real-time transcription session on a LIVE, TikTok or YouTube: `id`, `platform` (`'tiktok'` or `'youtube'`), `status` / `isActive`, `end_reason`, `error`, `room`, `duration_seconds`, `segments_count`, `stop_requested`, dates as `Date`. The calls return the class of their platform, below |
| `TikTokLiveTranscriptionSession` | A `LiveTranscriptionSession` on a TikTok LIVE room: `room.id` is the room ID (a string), `room.author` the streamer |
| `YouTubeLiveTranscriptionSession` | A `LiveTranscriptionSession` on a YouTube live: `room.id` is the video ID, `room.url` its watch URL, `room.author` the channel (`unique_id` its ID, `nickname` its name) |
| `LiveTranscriptSegment` | A final sentence of a LIVE transcription: `seq`, `start`, `end`, `text`, `language`, `speaker`, `timestamp` as a `Date`. The sentences of a YouTube session |
| `TikTokLiveTranscriptSegment` | A `LiveTranscriptSegment` of a TikTok session |
| `LiveWatchSession` | A real-time watch session on a LIVE, TikTok or YouTube: `id`, `platform` (`'tiktok'` or `'youtube'`), `status` / `isActive`, `end_reason`, `error`, `room`, `max_duration_minutes`, `duration_seconds`, `billed_seconds`, `scenes_count`, `stop_requested`, dates as `Date` |
| `LiveScene` | What a LIVE shows between `start` and `end`: `seq`, `description`, `on_screen_text`, `timestamp` as a `Date` |
| `TweetStatement` | Structured X/Twitter claim analysis, topics, entities, tone, intent, and source text; with `include_scenes`, `frames_analyzed` and `scenes_error` |

## What's new in 5.7.0

*2027-01-02*

- **[Upload from a link](#8d-upload-from-a-link):** `uploadFile({ source_url: 'https://example.com/recordings/meeting.mp4' })` takes the link of a public audio or video file in place of the file. It becomes one of your files, with the same options and the same result as a file sent from your computer. `filePath` is now optional: pass exactly one of the two, or a `VidNavigatorError` is thrown before anything is sent.
- **`source_url`** on `FileInfo`: the link the file was given as, absent for a file that was uploaded.
- `BadRequestError` also covers a link that gives no file (`source_url_unavailable`, `unsupported_url`, `invalid_url`, `invalid_file_type`, `file_too_large`), and `TooManyActiveJobsError` too many files given as links still on their way.
- **TypeScript:** the `file_status` returned by `uploadFile()` can also be `'failed'` or `'cancelled'`, as the API sends it.
- `openapi.json`: this option added.

## What's new in 5.6.0

*2027-01-02*

- **[Transcripts in another language](#2a-translate-a-transcript):** `getTranscript({ video_url, translate_to: 'fr' })` and `transcribe({ video_url, translate_to: 'fr' })` also return the transcript in the language you choose, among 45, in `translation`: one segment for each segment, with the same times and `speaker`. `transcript` does not change. Also on `transcribe.submit()`, on `transcribeVideo()`, and on each video of a carousel.
- **`translation_error`** (`error`, `message`), when the transcript could not be translated: the rest of the result is complete. New types: `TranscriptTranslation`, `TranslationError`.
- **[Instagram](#10i-instagram-profile-posts-reels-one-post-comments-popular-reels-sync):** six calls, without a job and without AI: `getInstagramProfile()`, `listInstagramReels()` (with views, likes and comments), `listInstagramPosts()`, `getInstagramPost()`, `listInstagramComments()` and `searchInstagram()` (the popular reels of a keyword). The `url` of a reel goes to `transcribe()`, `watch()` or `extractVideo()`.
- `AccessDeniedError` also covers `profile_private`, `NotFoundError` covers `profile_not_found` and `post_not_found` for Instagram, and `ServerError` `instagram_unavailable` (502).
- **Direct links to files:** `video_url` also takes a direct link to a public audio or video file, such as `https://example.com/recordings/meeting.mp4`, in `transcribe` and `extractVideo`, and to a video file in `watch`. This comes from the API: earlier versions of the SDK can use it too.
- `openapi.json`: the current one.

## What's new in 5.5.0

*2027-01-01*

- **[Speaker labels](#8c-speakers-of-an-uploaded-file) on uploaded files:** `uploadFile({ filePath, include_speakers: true })` adds a `speaker` label (`'A'`, `'B'`, ...) to each segment of the transcript that `getFile()` returns, to tell the voices of the file apart. It does not identify a person, and labels belong to one transcription: the same person can get another letter in another file. Designed for up to 8 speakers. The choice is made at the upload, and `retryFileProcessing()` keeps it. The price of a transcription does not change.
- **`speakers_error`** (`error`, `message`) on the `GetFileResult`, when the speakers could not be told apart: the transcript then comes without labels.
- `openapi.json`: this option added.

## What's new in 5.4.1

*2026-12-28*

- **[Facebook](#10h-facebook-search-posts-of-a-page-or-group-one-post-comments-sync) counts have the names used everywhere else:** `views`, `likes`, `comments` and `shares` on a post, `likes` and `replies` on a comment. In 5.4.0 they were `views_count`, `reactions_count`, `comments_count`, `shares_count` and `replies_count`, which the API no longer sends. `likes` is the number of reactions of all types; `reactions` still gives each type.
- `openapi.json` copied from the API.

## What's new in 5.4.0

*2026-12-28*

- **[Facebook](#10h-facebook-search-posts-of-a-page-or-group-one-post-comments-sync):** four calls, without a job and without AI. `searchFacebook({ query, sort?, match?, ... })` (public posts by keyword), `listFacebookPosts({ url, ... })` (the posts of a page, a public profile or a public group), `getFacebookPost({ url })` (one post with its counts) and `listFacebookComments({ url, sort?, include_replies?, ... })` (the comments of a post and their replies). The three lists have a `next_cursor`: send it back as `cursor`, nothing else is needed. All accept `include_usage`. New types: `FacebookPost`, `FacebookComment`, `FacebookAuthor`, `FacebookReactions`, `FacebookAttachment`, `FacebookSharedPost`, `FacebookGroup`, `FacebookSource` and one request and result type per call.
- `NotFoundError` now also covers `source_not_found`, `source_not_public` and `post_not_found`; `ServerError` covers `facebook_unavailable` (502).
- `openapi.json` copied from the API.

## What's new in 5.3.0

*2026-12-28*

- **[TikTok](#6e-tiktok-live-watch-in-real-time) and [YouTube](#10g-youtube-live-watch-in-real-time) LIVE watch in real time:** `startTikTokLiveWatch()` and `startYouTubeLiveWatch()` start a session on a LIVE that is on air and write what its picture shows, scene by scene, with the text on screen. `stream...LiveWatchEvents()` delivers each scene as it is written; `get...`, `list...` and `stop...` manage the sessions. New types: `LiveWatchSession`, `LiveScene`, `LiveWatchEvent`, `LiveWatchWebhookEvent`.
- **Webhooks:** the events `tiktok_live_watch.scenes`, `tiktok_live_watch.ended`, `youtube_live_watch.scenes` and `youtube_live_watch.ended`.
- **`getUsage()`** reports `usage.liveWatchHour`.
- `openapi.json` copied from the API.

## What's new in 5.2.0

*2026-12-26*

- **[Speaker labels](#2b-watch-a-video-scenes-next-to-the-transcript) on watched videos:** `watch({ video_url, include_speakers: true })` adds a `speaker` label (`'A'`, `'B'`, ...) to each segment of the transcript, to tell the voices of the video apart. It does not identify a person, and labels belong to one transcription: the same person can get another letter in another video. Designed for up to 8 speakers. The transcript then always comes from speech-to-text, even when the video has captions. The scenes are not changed. Also on `watch.submit()` and `watchVideo()`.
- **`speakers_error`** (`error`, `message`) on the `WatchResult`, when the speakers could not be told apart: the transcript then comes without labels.
- `openapi.json` copied from the API.

## What's new in 5.1.0

*2026-12-25*

- **[Speaker labels](#2-instagram-reel--tiktok--x--vimeo) on transcriptions:** `transcribe({ video_url, include_speakers: true })` adds a `speaker` label (`'A'`, `'B'`, ...) to each segment of the transcript, to tell the voices of the video apart. It does not identify a person, and labels belong to one transcription: the same person can get another letter in another video. Designed for up to 8 speakers. Also on `transcribe.submit()` and `transcribeVideo()`. The price of a transcription does not change.
- **`speakers_error`** (`error`, `message`) on the result, and on each video of a carousel, when the speakers could not be told apart: the transcript then comes without labels. New type: `SpeakersError`.
- `openapi.json` copied from the API.

## What's new in 5.0.0

*2026-12-20*

**Breaking, for `searchYouTube({ analyze: true })` only:** the search with analysis is now the same search as without `analyze`, with the same parameters and the same pages, then each video found read, analysed against the query and ranked. Calls without `analyze` (or with `analyze: false`), `listYouTubeSearch()`, `listYouTubeLive()` and `listYouTubeChannelVideos()` do not change, except for the new `published_at` field.

**Migration:**

| 4.x, with `analyze: true` | 5.0 |
|---|---|
| `start_year` / `end_year` | `upload_date`: `'hour'`, `'today'`, `'week'`, `'month'` or `'year'` (the videos uploaded in the last hour, today, this week, this month or this year) |
| `duration` (a maximum in seconds) | `length`: `'short'` (under 3 minutes), `'medium'` (3 to 20 minutes) or `'long'` (over 20 minutes) |
| `focus: 'recency'` | `upload_date` to keep recent videos only |
| `focus: 'brevity'` | `length: 'short'` |
| `use_enhanced_search` | Nothing: leave it out |
| `VideoSearchResult` (extends `VideoInfo`) | `YouTubeAnalyzedVideo` (extends `YouTubeListedVideo`): `id`, `published_text`, `published_at`, `is_short`, `is_live`, `is_upcoming`, ... with `likes`, `published_date` and the analysis fields |
| `result.people[0].name` (also `places`, `key_subjects`) | `result.people[0]`: lists of names, as strings, as the API sends them |

```ts
// 4.x
const ranked = await vn.searchYouTube({ query: 'how to deploy a Node.js app', analyze: true, start_year: 2025, duration: 300 });

// 5.0
const ranked = await vn.searchYouTube({ query: 'how to deploy a Node.js app', analyze: true, upload_date: 'year', length: 'short' });
```

- **The same parameters with or without `analyze`:** `query` or `cursor`, `max_results`, `focus` (`'relevance'` or `'popularity'`), `upload_date`, `type`, `length`, `features`, `include_shorts`, `country` and `include_usage`, plus `purpose` with `analyze: true` (without it, `purpose` throws `VidNavigatorError` before anything is sent). `max_results` is then also capped by your plan's limit.
- **Timeout:** the search with analysis lists first, so it now gets the lists' minimum: a configured `axiosConfig.timeout` shorter than 60 s is raised to 60 s for this call, a longer one is kept (4.x kept the configured one).
- **Pages with `analyze: true`:** the answer has `next_cursor`; pass it back as `cursor`, with `analyze: true`, to analyse the next results. The partial answer of a 402 (credits ran out mid-analysis) has it too.
- **No refusal by mode:** the 4.x refusals before sending (`'start_year needs analyze: true (the AI search)'`, `'cursor needs analyze: false (the search without AI)'`) are gone, and so is `analyze: true` without `query` (a `cursor` is enough). Without `query` and without `cursor`, `searchYouTube` still throws before anything is sent. The removed parameters are no longer in the types; the API refuses them with `BadRequestError` (`invalid_parameter`).
- **`analyze` always sent:** `searchYouTube` sends `analyze: true` or `analyze: false` explicitly, whatever the API's default.
- **`published_at` on `YouTubeListedVideo`:** when the video was published, as an ISO date-time in UTC worked out from `published_text`, so off by up to one unit of that text. In search results and a channel's videos.
- **Types:** `SearchYouTubePayload` is now `ListYouTubeSearchPayload` with `purpose`; `SearchYouTubeFlagPayload` is that with `analyze: boolean`. New: `YouTubeAnalyzedVideo`, `YouTubeAnalyzedVideoJSON`, `YouTubeSearchPurpose`. Removed, with no alias left behind (renames below).

| Removed in 5.0 | Use instead |
|---|---|
| `VideoSearchResult` | `YouTubeAnalyzedVideo` |
| `VideoSearchResultJSON` | `YouTubeAnalyzedVideoJSON` |
| `YouTubeSearchFocus` | `YouTubeListFocus` (`'relevance'` or `'popularity'`), the `focus` of every YouTube search |
- `openapi.json` copied from the API.

## What's new in 4.2.0

*2026-12-13*

- **[Snapchat](#10f-snapchat-search-hashtags-topics-trending-places-profiles-one-video-sync):** seven calls, right away and without AI. `searchSnapchat({ query, country? })` (Spotlight videos, profiles, places and related hashtags), `getSnapchatHashtagVideos({ hashtag })`, `getSnapchatTopicVideos({ topic })`, `getSnapchatTrendingVideos({ country?, max_results?, cursor? })` (a country's feed, page by page), `getSnapchatPlaceSnaps({ place })`, `getSnapchatProfile({ username, include_snaps? })` and `getSnapchatVideo({ url })`. All accept `include_usage`. New types: `SnapchatVideo`, `SnapchatProfile`, `SnapchatProfileResult`, `SnapchatPlace`, `SnapchatPlaceSnap`, `SnapchatStory`, `SnapchatSnap` and one request and result type per call.
- `NotFoundError` now also covers `hashtag_not_found`, `topic_not_found`, `place_not_found`, `profile_not_found` and `video_not_found`; `ServerError` covers `snapchat_unavailable` (502).
- `openapi.json` copied from the API.

## What's new in 4.1.0

*2026-12-08*

- **[One YouTube live and its chat](#10e-one-youtube-live-and-its-chat-sync):** `getYouTubeLiveInfo({ video_id | url | channel, include_comments?, comments_limit?, include_usage? })` returns one YouTube live right away: live, scheduled or ended, its viewers, likes, date line, description and channel; with `include_comments: true`, the latest messages of its chat (Super Chats and Super Stickers with their amount) and the pinned message. Exactly one of `video_id`, `url` or `channel`, checked before anything is sent. New types: `YouTubeLive`, `YouTubeLiveComment`, `YouTubeLivePinnedComment`, `YouTubeLiveInfoRequest`, `YouTubeLiveInfoResult`. 1 `residential_request` per call, with or without the comments.
- **[TikTok LIVE room](#6c-tiktok-live-room-sync):** `getTikTokLiveRoom({ ..., include_comments: true })` now costs 1 `residential_request`, as without the comments (it was 2). The method does not change.
- `openapi.json` copied from the API.

## What's new in 4.0.0

**Breaking:** `searchYouTube()` returns YouTube's own search results by default, without AI: the same request and the same `ListYouTubeSearchResult` as [`listYouTubeSearch()`](#10b-youtube-search-results-and-a-channels-videos-without-ai), with its filters and a `cursor` for the next page. The AI search, with the videos analysed and ranked against the query, now needs `analyze: true`. The API does not change: `POST /v1/youtube/search` still runs the AI search when `analyze` is left out, and the SDK now sends `analyze` explicitly, `true` or `false`.

**Migration:** code that used `searchYouTube()` for the AI search passes `analyze: true`. The call keeps the same options and the same `SearchYouTubeResult`, partial results included.

```ts
// 3.x
const ranked = await vn.searchYouTube({ query: 'how to deploy a Node.js app', focus: 'recency' });

// 4.0
const ranked = await vn.searchYouTube({ query: 'how to deploy a Node.js app', focus: 'recency', analyze: true });
```

- **Typed by `analyze`:** with `analyze: true`, TypeScript types the answer as a `SearchYouTubeResult`; without it, or with `analyze: false`, as a `ListYouTubeSearchResult`; with `analyze` set from a `boolean` variable, as either one. New payload types `SearchYouTubeAIPayload`, `SearchYouTubeListPayload` and `SearchYouTubeFlagPayload`. A 3.x call that uses AI parameters without `analyze: true` no longer compiles.
- **Checked before anything is sent:** a parameter of the other search (one that is neither `undefined` nor `null`, so `use_enhanced_search: false` counts) throws `VidNavigatorError`, with one message naming every such parameter and the `analyze` they need, e.g. `'start_year, duration need analyze: true (the AI search)'` or `'cursor needs analyze: false (the search without AI)'`. `use_enhanced_search`, `start_year`, `end_year`, `duration` and `focus: 'recency'` / `'brevity'` need `analyze: true`; `upload_date`, `include_shorts`, `type`, `length`, `features`, `country` and `cursor` work without AI only. `analyze: true` without `query` throws as well.
- **Unchanged:** `listYouTubeSearch()`, `listYouTubeLive()` and `listYouTubeChannelVideos()`.

**New: YouTube LIVE transcription in real time.** [`startYouTubeLiveTranscription()`](#10d-youtube-live-transcription-in-real-time) transcribes a YouTube live, named by `video_id`, `url` or `channel` (its live now), exactly one. `streamYouTubeLiveTranscriptionEvents()`, `getYouTubeLiveTranscription()`, `listYouTubeLiveTranscriptions()` and `stopYouTubeLiveTranscription()` work like their TikTok counterparts, on `/v1/youtube/live/transcribe`.

- **Shared with TikTok, under the API's names:** `LiveTranscriptionSession` (the class of each platform's sessions: `TikTokLiveTranscriptionSession`, `YouTubeLiveTranscriptionSession`), `LiveTranscriptSegment`, `LiveTranscriptionEvent`, `LiveTranscriptionStreamOptions`, `LiveTranscriptionWebhookEvent`. New types `YouTubeLiveTranscriptionRequest`, `YouTubeLiveTranscriptionStartResult`, `YouTubeLiveTranscriptionResult` and `YouTubeLiveTranscriptionWebhookEvent`; new helpers `youtubeLiveTranscriptionResultFromJSON()` and `youtubeLiveTranscriptionEventFromJSON()`.
- **`platform` everywhere:** every session (`session.platform`), every event of a stream (`event.platform`) and every LIVE webhook event (`data.platform`) says `'tiktok'` or `'youtube'`. Each platform's stream carries its own sessions; event ids are shared by both, so a stream can skip some numbers.
- **YouTube webhook events:** `youtube_live_transcribe.segments` and `youtube_live_transcribe.ended`.
- **TikTok LIVE transcription is unchanged:** the same methods, types and answers. `TikTokLiveTranscriptionSession` and `TikTokLiveTranscriptSegment` now extend `LiveTranscriptionSession` and `LiveTranscriptSegment`, and the limit of LIVEs at once (`TooManyActiveSessionsError`) counts TikTok and YouTube together.

**Removed:** everything 3.x marked deprecated, so 4.0 starts clean. There are no deprecation warnings left.

| Removed in 4.0 | Use instead |
|---|---|
| `searchVideos(payload)` | `searchYouTube({ ...payload, analyze: true })` |
| `getYouTubeTranscript(payload)` | `getTranscript(payload)` |
| `detail` in the input of `watch()`, `watch.submit()` and `watchVideo()`, and the `WatchDetail` type | Nothing: the API ignores it, leave it out |
| `error_message` on `TikTokProfileTask`, `TikTokSearchTask` and `TikTokLiveSearchTask` | `error.message`, next to `error.error` (the code) and `error.http_status` |
| `statement_query` on `TweetStatement` | Nothing: it was never part of the API and was always `undefined` |
| `usage.videoTranscripts`, `youtubeTranscripts`, `videoSearches`, `videoAnalyses`, `videoSceneAnalyses` and `videoUploads` in `getUsage()` | The counters the API sends: `standardRequest`, `residentialRequest`, `searchRequest`, `analysisRequest`, `sceneAnalysisHour`, `transcriptionHour`, `watchHour`, `liveTranscriptionHour`, `frameAnalysis` |
| `analyzeFileScenes(file_id)` and its answer type `AnalyzeFileScenesResult` | `watchFile(file_id)`, typed `WatchFileResult`: the same call and the same answer |
| `ExtractionTokenUsage` and `ExtractionTokenUsageJSON`, the former token count of an extraction | `UsageBlock` (`UsageBlockJSON`): the `usage` of an extraction, with its token counts in `usage.analysis_tokens` (`analysisTokens`). `ExtractionResponseJSON.usage` is a `UsageBlockJSON` |
| `prompt_tokens`, `completion_tokens` and `total_tokens` directly on the `UsageBlock` | `usage.analysis_tokens` (`analysisTokens`): the same counts, read from the `analysis_request` charge. The API no longer sent the flat copies |
| The 402 code `limit_exceeded` thrown as `InsufficientCreditsError` | Nothing: the API sends `insufficient_credits` since November 2026 (another 402 still throws `PaymentRequiredError`) |

## What's new in 3.7.0

- **More filters for YouTube search results:** [`listYouTubeSearch()`](#10b-youtube-search-results-and-a-channels-videos-without-ai) takes `type` (`'all'`, `'videos'` without Shorts, `'shorts'` Shorts only), `length` (`'short'`, `'medium'`, `'long'`), `features` (`'hd'`, `'4k'`, `'subtitles'`, `'creative_commons'`, `'360'`, `'vr180'`, `'3d'`, `'hdr'`, `'location'`, `'purchased'`; all must match) and `country`, the country the search is made from (a lowercase two-letter code, default `'us'`). They travel in the `cursor` like the other filters.
- **YouTube broadcasts live now:** [`listYouTubeLive()`](#10c-youtube-broadcasts-live-now) lists the YouTube broadcasts live now for a query (`POST /v1/youtube/live/search`), up to 100 per call, in YouTube's order or most viewed first, with `features`, `country` and a `cursor` for the next page. It returns the same `ListYouTubeSearchResult` as `listYouTubeSearch()`, each broadcast with `is_live: true` and `live_viewers`.
- **New types** `ListYouTubeLivePayload`, `YouTubeSearchType`, `YouTubeLength` and `YouTubeFeature`.

## What's new in 3.6.0

- **YouTube search results without AI:** [`listYouTubeSearch()`](#10b-youtube-search-results-and-a-channels-videos-without-ai) returns YouTube's own results for a query (`POST /v1/youtube/search` with `analyze: false`), up to 100 per call, with `upload_date`, `include_shorts` and `focus` (`'relevance'` or `'popularity'`), and a `cursor` for the next page. `searchYouTube()` is unchanged.
- **A channel's videos:** `listYouTubeChannelVideos()` lists the videos of a YouTube channel (`POST /v1/youtube/channel`), newest, most viewed or oldest first, up to 300 per call, with the channel's details and a `cursor` for the next page.
- **New models** `YouTubeListedVideo` and `YouTubeChannel`, and the types `ListYouTubeSearchPayload`, `ListYouTubeSearchResult`, `ListYouTubeChannelVideosPayload`, `ListYouTubeChannelVideosResult`, `YouTubeListFocus`, `YouTubeUploadDate` and `YouTubeChannelSort`.
- **Errors:** `NotFoundError` with `error_code` `'channel_not_found'`, `BadRequestError` with `'invalid_channel'` or `'invalid_cursor'`, and `ServerError` with `'youtube_unavailable'` (HTTP 502, retry later).

## What's new in 3.5.1

- TikTok LIVE transcription: `end_reason` can be `'no_reader'`. Closing the event stream (`break`, an aborted `signal`, Ctrl+C) does not stop a session; a session nobody follows any more (no stream open on it, no read, no webhook) stops by itself after a short time, see the [guide](https://docs.vidnavigator.com/guides/tiktok-live-transcription). Call `stopTikTokLiveTranscription()` to stop one at once.

## What's new in 3.5.0

- **TikTok LIVE transcription in real time**: [`startTikTokLiveTranscription()`](#6d-tiktok-live-transcription-in-real-time) starts a session on a LIVE room, `streamTikTokLiveTranscriptionEvents()` delivers each sentence as it is said in a `for await` loop that reconnects by itself, `getTikTokLiveTranscription()` reads the sentences in pages, `listTikTokLiveTranscriptions()` lists the sessions and `stopTikTokLiveTranscription()` stops one. New models `TikTokLiveTranscriptionSession` and `TikTokLiveTranscriptSegment`.
- **Two errors of its own:** `LiveEndedError` (HTTP 409, the LIVE is not on air) and `TooManyActiveSessionsError` (HTTP 429, your organization's limit of rooms at once is reached; not a `RateLimitExceededError`).
- **Its webhook events,** `tiktok_live_transcribe.segments` and `tiktok_live_transcribe.ended`, are typed `TikTokLiveTranscriptionWebhookEvent`; `constructWebhookEvent()` takes the event type as a type argument and returns `WebhookEvent` as before without one.
- **Usage:** `'live_transcription_hour'` is added to `UsageServiceType`, and `getUsage()` has `usage.liveTranscriptionHour` (unit `'hours'`).
- **`fetch` in the client configuration:** the event stream reads with the global `fetch` (Node.js 18+); pass your own to route it through a proxy.

## What's new in 3.4.0

- **Extraction from the picture alone:** `include_transcript: false` with `include_scenes: true`, on `vn.extractVideo()`, `extractVideoData()` and `extractFileData()`. What is said is neither fetched nor transcribed.
- **Why a transcript is empty:** a video or a file without speech is a success, with an empty `transcript`. `transcript_error` says why on `vn.transcribe()`, on each video of a carousel and on `getFile()`.

## What's new in 3.3.0

- **Extraction from an online video uses the API's new paths:** `POST /v1/extract/async` and `GET /v1/extract/{task_id}` (formerly `/v1/extract/video/async` and `/v1/extract/video/{task_id}`), and a job's `check_status_url` reads `/v1/extract/{task_id}`. `vn.extractVideo()`, `extractVideoData()`, the `extract_video` job type and its webhook events are unchanged.
- **`watchFile(file_id)`** starts the scene analysis of an uploaded file with `POST /v1/watch/file` and `{ file_id }` in the body (formerly `POST /v1/file/{file_id}/scenes`). Same answer, `{ file_id, scenes_status, message }`, typed `WatchFileResult`, and the same errors. `analyzeFileScenes()` remained as an alias of `watchFile()` until 4.0.0.

## What's new in 3.2.0

- **Watching is counted in hours of video.** The scenes (`watch`, and `include_scenes` on extraction, tweet analysis and uploaded files) are charged on the new `watch_hour` meter, in hours, instead of `frame_analysis`: read `usage.charge_for('watch_hour')` on a call, and `(await vn.getUsage()).usage.watchHour` (unit `'hours'`) for the period. `'watch_hour'` is added to `UsageServiceType`. Prices: see the [documentation](https://docs.vidnavigator.com/api-reference/usage-costs).
- **`usage.frameAnalysis` stays** in `getUsage()`: it counts the scenes charged in frames earlier in the period. `frames_analyzed` is unchanged.
- **`detail` on watch is deprecated:** the API no longer uses it and the SDK no longer sends it.

## What's new in 3.1.0

- **The API's code for "not enough credits" is now `insufficient_credits`** (it was `limit_exceeded`). Both codes threw `InsufficientCreditsError`, a `PaymentRequiredError`, until 4.0.0, which reads `insufficient_credits` only; `error_code` carries the code the API sent.
- **The same error classes as the Python SDK** (3.1.0): `PaymentRequiredError`, `InsufficientCreditsError`, `StorageQuotaExceededError`, `RateLimitExceededError`, `TooManyActiveJobsError`, `TaskTimeoutError`.

## What's new in 3.0.2

- **`getUsage()` keeps every counter:** `usage.frameAnalysis` and `usage.sceneAnalysisHour` were dropped; they are now there with the other counters. The legacy `videoTranscripts`, `youtubeTranscripts`, `videoSearches`, `videoAnalyses`, `videoSceneAnalyses` and `videoUploads` counters, which the API no longer sends, are marked deprecated.
- **`getUsage()` on an account without a subscription period:** the API sends `null` dates then, which became January 1, 1970. `usagePeriod.start`, `usagePeriod.end`, `billingPeriod.start` and `billingPeriod.end` are now `undefined` instead.

## What's new in 3.0.1

- **`people`, `places` and `key_subjects` of search results can be read with `.name`.** The API sends them as lists of names (`["Sam Altman"]`), while the types promised objects, so `result.people[0].name` was `undefined`. `VideoSearchResult` and `FileSearchResult` now turn each name into `{ name }`, as the Python SDK does.

## What's new in 3.0.0

**Breaking:** the analysis methods are removed, with the API endpoints they called. Ask the same questions with extraction, `extractVideoData()` / `vn.extractVideo()` for an online video and `extractFileData()` for an uploaded file, with `what_to_extract` in plain words and/or a JSON Schema. `include_scenes` works there too, and each value comes with the moments of the video it was taken from (`evidence`).

| 2.x | 3.0 |
|---|---|
| `analyzeVideo({ video_url, query })` | `extractVideoData({ video_url, what_to_extract })` |
| `vn.analyze(...)`, `vn.analyze.submit(...)`, `vn.analyze.resume(...)` | `vn.extractVideo(...)`, `vn.extractVideo.submit(...)`, `vn.extractVideo.resume(...)` |
| `analyzeFile({ file_id, query })` | `extractFileData({ file_id, what_to_extract })` |
| `transcript_analysis` (`AnalysisResult`) | `data`: the fields you asked for |
| `analyze_video.completed` / `analyze_video.failed` webhook events | `extract_video.completed` / `extract_video.failed` |

```ts
// 2.x
const { transcript_analysis } = await vn.analyzeVideo({ video_url, query: 'What are the ingredients?', include_scenes: true });

// 3.0
const { data, evidence } = await vn.extractVideoData({
  video_url,
  what_to_extract: 'A short summary, and every ingredient with its quantity',
  include_scenes: true,
});
```

An extraction result has no transcript: get it with `getTranscript()`, or next to the scenes with `vn.watch()`.

- **Removed:** `analyzeVideo()`, `analyzeFile()`, `vn.analyze()` with `vn.analyze.submit()` and `vn.analyze.resume()`, the `analyze_video.completed` / `analyze_video.failed` webhook events and the `analyze_video` job type, and the types that only they used: `AnalysisResult`, `AnalysisResultJSON`, `KeySubject`, `QueryAnswer`, `AnalyzeVideoPayload`, `AnalyzeFilePayload`, `AnalyzeVideoInput`, `AnalyzeVideoResult`, `AnalyzeFileResult`, `AnalyzeVideoAsyncJob`, `AnalyzeVideoJob`. `analyzeFileScenes()`, which starts the scene analysis of an uploaded file, stayed (now `watchFile()`).
- **Scenes in tweet analysis:** `include_scenes: true` on `vn.tweetStatement()`, `vn.tweetStatement.submit()` and `getTweetStatement()` also reads what the post's video and the quoted post's video show. The `TweetStatement` then has `frames_analyzed`, and `scenes_error` when a video's picture could not be read.

## What's new in 2.7.0

- **Where each value comes from:** extraction results carry `evidence`: for each field of `data` that has a value, the moments of the video it was taken from (`FieldEvidence`: `start` and `end` in seconds, and `in`: `'speech'`, `'picture'` with `include_scenes`, or `'post'` for the post's own text, without times). On `extractVideoData`, `vn.extractVideo`, `extractFileData`, the async job and the `extract_video.completed` webhook event.
- **YouTube speech-to-text:** `transcribe` takes YouTube videos, and a YouTube video without captions is transcribed by `watch` and by extraction (`transcribe: true`).

```ts
const { data, evidence } = await vn.extractVideoData({ video_url, schema });
for (const moment of evidence?.people ?? []) console.log(moment.in, moment.start, moment.end);
```

## What's new in 2.6.0

- **Extraction takes a standard JSON Schema**, the only schema format the API accepts now: `{ type: 'object', properties: { ... } }`, with lowercase types. A Zod schema converted with `zod-to-json-schema` can be passed as it is. The former format (`{ field: { type: 'String', ... } }`) is refused with `invalid_schema`. The `ExtractionSchema` and `ExtractionField` types describe the new format.
- **Extraction without a schema:** `extractVideoData`, `vn.extractVideo` and `extractFileData` take `what_to_extract` alone; the schema written for it comes back as `schema` on the result (and on the `extract_video.completed` webhook event).

## What's new in 2.5.0

- **Scenes in analysis and extraction:** `include_scenes: true` on `analyzeVideo()`, `analyzeFile()`, `extractVideo()` / `extractVideoData()` and `extractFileData()` makes the analysis or the extraction from what the video shows as well as what it says. Analysis results gain `scenes` and `frames_analyzed`, extraction results gain `frames_analyzed`; `scenes_error` and `transcript_error` say when one of the two could not be had.
- **Video analysis as a background job:** `vn.analyze()` runs the analysis of `analyzeVideo()` as a background job, for long videos with `include_scenes`, with `vn.analyze.submit()`, `vn.analyze.resume(task_id)` and the `analyze_video.completed` / `analyze_video.failed` webhook events. `analyzeVideo()` itself still makes a direct call. (Analysis was removed in 3.0.0.)
- **Scenes of an uploaded file:** [`uploadFile({ include_scenes: true })`](#8b-scenes-of-an-uploaded-file) analyzes the scenes of a video file at the upload, and `analyzeFileScenes(file_id)` (now `watchFile`) does it for a file already uploaded. `file_info` gains `scenes_status`, `frames_analyzed` and `scenes_error`, and `getFile()` returns the `scenes` once they are there.
- **`ScenesNotAvailableError`** (HTTP 409): thrown by `analyzeFile()` and `extractFileData()` when `include_scenes` is asked on a file that has no scenes to read. Its `scenes_status` says where their analysis stands.

## What's new in 2.4.0

- **Watch:** [`vn.watch()`](#2b-watch-a-video-scenes-next-to-the-transcript) reads what a video shows, next to what it says: a list of scenes (`start`, `end`, `description`, `on_screen_text`) and the transcript, in one result. `detail` sets how closely the picture is followed, `include_transcript: false` returns the scenes only. Runs as a background job like `vn.transcribe()`, with `vn.watch.submit()`, `vn.watch.resume(task_id)`, `watchVideo()` and the `watch.completed` / `watch.failed` webhook events.

## Links

- [VidNavigator Website](https://vidnavigator.com)
- [API Documentation](https://docs.vidnavigator.com)
- [GitHub Repository](https://github.com/vidnavigator/vidnavigator-js)

## License

[Apache-2.0](./LICENSE)
