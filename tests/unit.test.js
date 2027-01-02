/**
 * Unit tests — no network calls, pure model / error / export verification.
 * Run: node tests/unit.test.js
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { sdk, assert, fail, summary } = require('./helpers');

console.log('=== Unit Tests ===\n');

// --- SDK_VERSION ---
assert(typeof sdk.SDK_VERSION === 'string' && sdk.SDK_VERSION.length > 0, 'SDK_VERSION is a non-empty string');
const pkg = require('../vidnavigator/package.json');
assert(sdk.SDK_VERSION === pkg.version, `SDK_VERSION is ${pkg.version} (got ${sdk.SDK_VERSION})`);

// --- VidNavigatorClient constructor ---
assert(typeof sdk.VidNavigatorClient === 'function', 'VidNavigatorClient is exported');
try {
  new sdk.VidNavigatorClient({});
  assert(false, 'Constructor throws without apiKey');
} catch (e) {
  assert(e.message.includes('API key is required'), 'Constructor throws without apiKey');
}

// --- VideoInfo ---
{
  const json = {
    title: 'Test', description: 'Desc', url: 'https://x.com/v',
    channel: 'Ch', duration: 120, views: 100, likes: 10,
    published_date: '2024-01-01', keywords: ['a'], category: 'Test',
    available_languages: ['en'], selected_language: 'en',
    carousel_info: { total_items: 3, video_count: 2, image_count: 1, selected_index: 1 },
  };
  const vi = sdk.VideoInfo.fromJSON(json);
  assert(vi instanceof sdk.VideoInfo, 'VideoInfo.fromJSON returns VideoInfo instance');
  assert(vi.title === 'Test', 'VideoInfo.title');
  assert(vi.carousel_info instanceof sdk.VideoCarouselInfo, 'VideoInfo.carousel_info is VideoCarouselInfo');
  assert(vi.carousel_info.video_count === 2, 'VideoCarouselInfo.video_count');
}

// --- FileInfo ---
{
  const fi = sdk.FileInfo.fromJSON({
    id: 'f1', name: 'audio.mp3', status: 'completed',
    created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z',
    size: 1024, type: 'audio/mpeg', duration: 60, has_transcript: true,
    namespace_ids: ['ns1', 'ns2'],
    namespaces: [{ id: 'ns1', name: 'Work' }, { id: 'ns2', name: 'Archive' }],
  });
  assert(fi instanceof sdk.FileInfo, 'FileInfo instance');
  assert(fi.id === 'f1' && fi.has_transcript === true, 'FileInfo fields');
  assert(Array.isArray(fi.namespace_ids) && fi.namespace_ids.length === 2, 'FileInfo.namespace_ids');
  assert(fi.namespace_ids[0] === 'ns1', 'FileInfo.namespace_ids[0]');
  assert(Array.isArray(fi.namespaces) && fi.namespaces.length === 2, 'FileInfo.namespaces');
  assert(fi.namespaces[0] instanceof sdk.NamespaceRef, 'FileInfo.namespaces[0] is NamespaceRef');
  assert(fi.namespaces[0].id === 'ns1' && fi.namespaces[0].name === 'Work', 'FileInfo.namespaces[0] fields');
  assert(fi.namespaces[1].name === 'Archive', 'FileInfo.namespaces[1].name');
}

// --- FileInfo without namespaces (backward compat) ---
{
  const fi2 = sdk.FileInfo.fromJSON({
    id: 'f2', name: 'old.mp3', status: 'completed',
    created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z',
  });
  assert(fi2.namespace_ids === undefined, 'FileInfo without namespace_ids');
  assert(fi2.namespaces === undefined, 'FileInfo without namespaces');
  assert(fi2.scenes_status === undefined && fi2.scenes_error === undefined, 'FileInfo without scene fields (older server)');
}

// --- FileInfo: where the scene analysis of a file stands ---
{
  const base = {
    id: 'f3', name: 'recipe.mp4', status: 'completed', type: 'video/mp4', has_transcript: true,
    created_at: '2026-11-16T12:38:21.203Z', updated_at: '2026-11-16T12:38:49.307Z',
  };
  const done = sdk.FileInfo.fromJSON({ ...base, scenes_status: 'completed', frames_analyzed: 30 });
  assert(done.scenes_status === 'completed' && done.frames_analyzed === 30, 'FileInfo.scenes_status / frames_analyzed');
  assert(done.scenes_error === undefined, 'FileInfo has no scenes_error when the scenes are there');
  assert(sdk.FileInfo.fromJSON({ ...base, scenes_status: 'none' }).scenes_status === 'none', 'FileInfo.scenes_status none');
  assert(sdk.FileInfo.fromJSON({ ...base, scenes_status: 'processing' }).frames_analyzed === undefined, 'FileInfo.frames_analyzed absent while processing');
  const audio = sdk.FileInfo.fromJSON({
    ...base, name: 'recipe.mp3', type: 'audio/mp3', scenes_status: 'failed',
    scenes_error: { error: 'frames_not_available', message: 'This file has no picture we can read (an audio file, or a video without a video track).' },
  });
  assert(audio.scenes_status === 'failed' && audio.scenes_error.error === 'frames_not_available', 'FileInfo.scenes_error says why the scenes failed');
  assert(done.toJSON().scenes_status === 'completed', 'FileInfo.toJSON keeps scenes_status');
}

// --- TranscriptSegment ---
{
  const seg = sdk.TranscriptSegment.fromJSON({ text: 'hello', start: 0.5, end: 1.5 });
  assert(seg instanceof sdk.TranscriptSegment, 'TranscriptSegment instance');
  assert(seg.text === 'hello' && seg.start === 0.5 && seg.end === 1.5, 'TranscriptSegment fields');
  assert(!('speaker' in seg) && JSON.stringify(seg) === '{"text":"hello","start":0.5,"end":1.5}', 'TranscriptSegment without a speaker: no such key, on the instance or in its JSON');

  const labelled = sdk.TranscriptSegment.fromJSON({ text: 'hello', start: 0.5, end: 1.5, speaker: 'A' });
  assert(labelled.speaker === 'A' && labelled.toJSON().speaker === 'A', 'TranscriptSegment.speaker');
}

// --- transcriptFromJSON ---
{
  const segments = sdk.transcriptFromJSON([
    { text: 'a', start: 0, end: 1 },
    { text: 'b', start: 1, end: 2 },
  ]);
  assert(Array.isArray(segments) && segments.length === 2, 'transcriptFromJSON parses segment array');
  assert(segments[0] instanceof sdk.TranscriptSegment, 'transcriptFromJSON returns TranscriptSegment instances');

  const plain = sdk.transcriptFromJSON('Hello world');
  assert(plain === 'Hello world', 'transcriptFromJSON passes through string');
  assert(sdk.transcriptFromJSON(undefined) === undefined, 'transcriptFromJSON handles undefined');
}

// --- The analysis model is gone with the analysis endpoints (3.0.0) ---
assert(sdk.AnalysisResult === undefined, 'AnalysisResult is not exported (analysis was removed in 3.0.0)');

// --- NamespaceRef ---
{
  assert(typeof sdk.NamespaceRef === 'function', 'NamespaceRef is exported');
  const nr = sdk.NamespaceRef.fromJSON({ id: 'ns1', name: 'My Namespace' });
  assert(nr instanceof sdk.NamespaceRef, 'NamespaceRef instance');
  assert(nr.id === 'ns1' && nr.name === 'My Namespace', 'NamespaceRef fields');
}

// --- Namespace ---
{
  const ns = sdk.Namespace.fromJSON({ id: 'n1', name: 'Test NS', created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z' });
  assert(ns instanceof sdk.Namespace, 'Namespace instance');
  assert(ns.id === 'n1' && ns.name === 'Test NS', 'Namespace fields');
}

// --- CarouselInfo ---
{
  const ci = sdk.CarouselInfo.fromJSON({ total_items: 5, video_count: 3, image_count: 2, transcribed_count: 3, total_duration: 120 });
  assert(ci instanceof sdk.CarouselInfo, 'CarouselInfo instance');
  assert(ci.transcribed_count === 3, 'CarouselInfo.transcribed_count');
}

// --- CarouselVideoResult ---
{
  const cvr = sdk.CarouselVideoResult.fromJSON({
    index: 1, status: 'success',
    video_info: { title: 'V1', url: 'https://x.com' },
    transcript: [{ text: 'hi', start: 0, end: 1 }],
  });
  assert(cvr instanceof sdk.CarouselVideoResult, 'CarouselVideoResult instance');
  assert(cvr.video_info instanceof sdk.VideoInfo, 'CarouselVideoResult.video_info is VideoInfo');
  assert(Array.isArray(cvr.transcript) && cvr.transcript[0] instanceof sdk.TranscriptSegment, 'CarouselVideoResult.transcript parsed');
}

// --- ExtractionTokenUsage: removed in 4.0, an extraction's usage is a UsageBlock ---
assert(sdk.ExtractionTokenUsage === undefined, 'ExtractionTokenUsage is not exported (4.0: the usage of an extraction is a UsageBlock)');

// --- UsageBlock (charges-based, tokens under analysis_request) ---
{
  const ub = sdk.UsageBlock.fromJSON({
    charges: [
      { service_type: 'residential_request', quantity: 1, credits: 1 },
      {
        service_type: 'analysis_request',
        quantity: 2,
        credits: 2,
        tokens: { prompt_tokens: 1200, completion_tokens: 300, total_tokens: 1500 },
      },
    ],
    total_credits: 3,
    credits_remaining_after: 497,
  });
  assert(ub instanceof sdk.UsageBlock, 'UsageBlock instance');
  assert(Array.isArray(ub.charges) && ub.charges.length === 2, 'UsageBlock.charges array');
  assert(ub.charges[0] instanceof sdk.UsageCharge, 'UsageBlock.charges[0] is UsageCharge');
  assert(ub.total_credits === 3, 'UsageBlock.total_credits');
  assert(ub.credits_remaining_after === 497, 'UsageBlock.credits_remaining_after');

  const analysis = ub.charge_for('analysis_request');
  assert(analysis && analysis.service_type === 'analysis_request', 'UsageBlock.charge_for(analysis_request)');
  assert(ub.chargeFor('residential_request').credits === 1, 'UsageBlock.chargeFor alias');
  assert(ub.charge_for('search_request') === undefined, 'UsageBlock.charge_for missing meter');

  const tokens = ub.analysis_tokens;
  assert(tokens && tokens.total_tokens === 1500, 'UsageBlock.analysis_tokens reads analysis_request tokens');
  assert(ub.analysisTokens.prompt_tokens === 1200, 'UsageBlock.analysisTokens alias');
}

// --- UsageBlock (waived; tokens only on the analysis_request charge since 4.0.0) ---
{
  const ub = sdk.UsageBlock.fromJSON({
    charges: [{ service_type: 'transcription_hour', quantity: 0.1, credits: 0, waived: true, credits_saved: 5 }],
    total_credits: 0,
    waived: { credits_saved: 5 },
    prompt_tokens: 10,
    completion_tokens: 5,
    total_tokens: 15,
  });
  assert(ub.waived && ub.waived.credits_saved === 5, 'UsageBlock.waived.credits_saved');
  assert(ub.charges[0].waived === true, 'UsageCharge.waived');
  assert(ub.credits_remaining_after === undefined, 'UsageBlock.credits_remaining_after is undefined when absent (no credit limit)');
  assert(ub.analysis_tokens === undefined, 'UsageBlock.analysis_tokens no longer reads flat token fields (4.0.0)');
  assert(!('total_tokens' in ub), 'UsageBlock has no flat token fields (4.0.0)');
}

// --- TikTok profile models ---
{
  const task = sdk.TikTokProfileTask.fromJSON({
    task_id: 'task-1',
    task_status: 'completed',
    profile_url: 'https://www.tiktok.com/@tiktok',
    filters: {
      max_posts: 10.9,
      after_datetime: '2026-04-01',
      before_datetime: '2026-04-30T23:59:59+00:00',
    },
    stats: { videos_scanned: 2.8, videos_matched: 1.2, pages_consumed: 1.9 },
    videos: [{
      id: 'v1',
      duration: 12.8,
      timestamp: 1776892618.9,
      published_at: '2026-04-22T21:16:58+00:00',
      views: 100.9,
      likes: 50.7,
      reposts: 3.2,
      comments: 4.8,
      url: 'https://www.tiktok.com/@tiktok/video/1',
    }],
    pagination: { limit: 50.7, offset: 0.1, total_items: 1.9, has_next: false, has_prev: false },
  });
  assert(task instanceof sdk.TikTokProfileTask, 'TikTokProfileTask instance');
  assert(task.videos[0] instanceof sdk.TikTokVideo, 'TikTokProfileTask.videos parsed');
  assert(task.videos[0].published_at instanceof Date, 'TikTokVideo.published_at parsed as Date');
  assert(task.videos[0].published_at.toISOString() === '2026-04-22T21:16:58.000Z', 'TikTokVideo.published_at value');
  assert(Number.isInteger(task.videos[0].views) && task.videos[0].views === 100, 'TikTokVideo.views integer');
  assert(Number.isInteger(task.videos[0].likes) && task.videos[0].likes === 50, 'TikTokVideo.likes integer');
  assert(Number.isInteger(task.stats.videos_scanned) && task.stats.videos_scanned === 2, 'TikTokProfileTask.stats integers');
  assert(task.pagination.total_items === 1, 'TikTokProfileTask.pagination');
  assert(task.filters.after_datetime === '2026-04-01', 'TikTokProfileTask filters accept YYYY-MM-DD');
  assert(
    task.filters.before_datetime === '2026-04-30T23:59:59+00:00',
    'TikTokProfileTask filters accept ISO datetime'
  );
}

// --- TikTok search models ---
{
  const submitted = sdk.TikTokSearchSubmission.fromJSON({
    task_id: 'search-1',
    task_status: 'processing',
    query: 'ai tools',
    max_results: 25.9,
    parallel_search_slices: 2.7,
  });
  assert(submitted instanceof sdk.TikTokSearchSubmission, 'TikTokSearchSubmission instance');
  assert(submitted.max_results === 25, 'TikTokSearchSubmission max_results integer');
  assert(submitted.parallel_search_slices === 2, 'TikTokSearchSubmission parallel_search_slices integer');

  const task = sdk.TikTokSearchTask.fromJSON({
    task_id: 'search-1',
    task_status: 'completed',
    query: 'ai tools',
    parallel_search_slices: 2.7,
    filters: {
      after_datetime: '2026-04-01',
      min_likes: 10.9,
      max_views: 1000.7,
    },
    stats: { pages_fetched: 3.8, results_count: 20.2, next_search_cursor: 123.9 },
    results: [{
      id: 'v1',
      item_type: 0.9,
      description: 'demo',
      timestamp: 1776892618.9,
      published_at: '2026-04-22T21:16:58+00:00',
      stats: { views: 100.9, likes: 50.7, comments: 4.8, shares: 3.2, collects: 2.9 },
      music: { id: 'm1', title: 'sound', duration: 12.8 },
      duration: 13.9,
      hashtags: ['ai'],
      url: 'https://www.tiktok.com/@creator/video/1',
    }],
    pagination: { limit: 50.7, offset: 0.1, total_items: 1.9, has_next: false, has_prev: false },
  });
  assert(task instanceof sdk.TikTokSearchTask, 'TikTokSearchTask instance');
  assert(task.results[0] instanceof sdk.TikTokSearchResult, 'TikTokSearchTask.results parsed');
  assert(task.results[0].published_at instanceof Date, 'TikTokSearchResult.published_at parsed as Date');
  assert(task.results[0].published_at.toISOString() === '2026-04-22T21:16:58.000Z', 'TikTokSearchResult.published_at value');
  assert(task.results[0].stats.views === 100, 'TikTokSearchResult stats integers');
  assert(task.results[0].music.duration === 12, 'TikTokSearchResult music duration integer');
  assert(task.filters.min_likes === 10, 'TikTokSearchTask filters integers');
  assert(task.stats.pages_fetched === 3, 'TikTokSearchTask stats integers');
  assert(task.pagination.total_items === 1, 'TikTokSearchTask pagination');
  assert(task.error === null, 'TikTokSearchTask.error defaults to null');
  assert(task.webhook === undefined, 'TikTokSearchTask.webhook undefined when absent');
}

// --- TikTok webhook / sort / error fields ---
{
  const profileSub = sdk.TikTokProfileScrapeSubmission.fromJSON({
    task_id: 't1', task_status: 'processing', profile_url: 'https://www.tiktok.com/@a',
    webhook_url: 'https://example.com/hook',
  });
  assert(profileSub.webhook_url === 'https://example.com/hook', 'TikTokProfileScrapeSubmission.webhook_url');
  const profileSubNull = sdk.TikTokProfileScrapeSubmission.fromJSON({
    task_id: 't1', task_status: 'processing', profile_url: 'https://www.tiktok.com/@a', webhook_url: null,
  });
  assert(profileSubNull.webhook_url === null, 'TikTokProfileScrapeSubmission.webhook_url null');

  const searchSub = sdk.TikTokSearchSubmission.fromJSON({
    task_id: 's1', task_status: 'processing', query: 'q', webhook_url: 'https://example.com/hook',
  });
  assert(searchSub.webhook_url === 'https://example.com/hook', 'TikTokSearchSubmission.webhook_url');

  const searchTask = sdk.TikTokSearchTask.fromJSON({
    task_id: 's1',
    task_status: 'completed',
    filters: { sort_by: 'newest', published_within: 'this_week', min_likes: null },
    stats: { pages_fetched: 2, results_count: 10, sort_by: 'relevance', published_within: 'all' },
    webhook: { status: 'delivered', attempts: 1, response_status: 200, last_error: null, delivered_at: '2026-01-01T00:00:00Z' },
  });
  assert(searchTask.filters.sort_by === 'newest', 'TikTokSearchTask.filters.sort_by');
  assert(searchTask.filters.published_within === 'this_week', 'TikTokSearchTask.filters.published_within');
  assert(searchTask.stats.sort_by === 'relevance', 'TikTokSearchTask.stats.sort_by');
  assert(searchTask.stats.published_within === 'all', 'TikTokSearchTask.stats.published_within');
  assert(searchTask.webhook.status === 'delivered' && searchTask.webhook.attempts === 1, 'TikTokSearchTask.webhook');

  const failedProfile = sdk.TikTokProfileTask.fromJSON({
    task_id: 't1',
    task_status: 'failed',
    error: { error: 'profile_private', message: 'Profile is private', http_status: 400 },
    webhook: null,
  });
  assert(failedProfile.error.error === 'profile_private', 'TikTokProfileTask.error.error');
  assert(failedProfile.error.http_status === 400, 'TikTokProfileTask.error.http_status');
  assert(!('error_message' in failedProfile), 'TikTokProfileTask has no error_message (removed in 4.0.0): the message is in error.message');
  assert(failedProfile.webhook === null, 'TikTokProfileTask.webhook null');
  assert(failedProfile.videos.length === 0, 'TikTokProfileTask failed has empty videos');
}

// --- TikTok keyword search: country and billing stats ---
{
  const sub = sdk.TikTokSearchSubmission.fromJSON({ task_id: 's1', task_status: 'processing', query: 'football', country: 'fr' });
  assert(sub.country === 'fr', 'TikTokSearchSubmission.country');
  const task = sdk.TikTokSearchTask.fromJSON({
    task_id: 's1', task_status: 'completed', query: 'football', country: 'fr',
    stats: { pages_fetched: '2', videos_fetched: '58', results_count: 41, country: 'fr', parallel_search_slices: '2',
             items_examined: 58, items_filtered_out: '17', items_deduplicated: 3 },
  });
  assert(task.country === 'fr' && task.stats.country === 'fr', 'TikTokSearchTask.country and stats.country');
  assert(task.stats.videos_fetched === 58 && task.stats.parallel_search_slices === 2, 'TikTokSearchTask.stats.videos_fetched / parallel_search_slices integers');
  assert(task.stats.items_examined === 58 && task.stats.items_filtered_out === 17 && task.stats.items_deduplicated === 3, 'TikTokSearchTask.stats.items_* integers');
  const bare = sdk.TikTokSearchTask.fromJSON({ task_id: 's2', task_status: 'completed', stats: { pages_fetched: 1, results_count: 0 } });
  assert(!('items_examined' in bare.stats) && !('country' in bare.stats), 'TikTokSearchTask.stats leaves out fields the API did not send');
}

// --- TikTok LIVE search models ---
{
  const sub = sdk.TikTokLiveSearchSubmission.fromJSON({
    task_id: 'l1', task_status: 'processing', query: 'gaming', country: 'us', max_results: '0',
    include_stream_urls: true, check_status_url: '/v1/tiktok/live/search/l1', webhook_url: null,
  });
  assert(sub instanceof sdk.TikTokLiveSearchSubmission, 'TikTokLiveSearchSubmission instance');
  assert(sub.country === 'us' && sub.max_results === 0 && sub.include_stream_urls === true, 'TikTokLiveSearchSubmission fields');

  const room = {
    id: '7704440240265644830',
    title: 'Ranked grind #fortnite #FYP',
    url: 'https://www.tiktok.com/@creator/live',
    started_at: '2026-11-04T22:04:46Z',
    author: { id: '6628548115959152646', unique_id: 'creator', nickname: 'Creator', sec_uid: 'MS4wLjABAAAA', followers: 576168.0, avatar_url: 'https://p16.example/a.webp' },
    stats: { viewers: 1296, total_viewers: 232347, likes: 301154, comments: null, shares: 360 },
    hashtags: ['fortnite', 'FYP'],
    category: 'Gaming',
    game_tags: ['Fortnite'],
    cover_url: 'https://p19.example/cover.webp',
    stream_urls: {
      default_quality: 'hd',
      flv: { hd: 'https://pull-f5.example/stream_hd.flv?expire=1795089584' },
      hls: { hd: 'https://pull-hls.example/stream_hd/index.m3u8?expire=1795089584' },
      audio_only: 'https://pull-f5.example/stream.flv?expire=1795089584&only_audio=1',
      expires_at: '2026-11-19T11:59:44Z',
    },
  };
  const task = sdk.TikTokLiveSearchTask.fromJSON({
    task_id: 'l1', task_status: 'completed', query: 'gaming', country: 'us',
    stats: { pages_fetched: '1', rooms_fetched: '44', results_count: 44, has_more: false, country: 'us' },
    results: [room, { id: '2', title: 'No streams' }],
    pagination: { limit: 50, offset: 0, total_items: 2, has_next: false, has_prev: false },
    webhook: null,
  });
  assert(task instanceof sdk.TikTokLiveSearchTask && task.country === 'us', 'TikTokLiveSearchTask instance');
  assert(task.stats.rooms_fetched === 44 && task.stats.pages_fetched === 1 && task.stats.has_more === false, 'TikTokLiveSearchTask.stats');
  const r = task.results[0];
  assert(r instanceof sdk.TikTokLiveRoom, 'TikTokLiveSearchTask.results parsed as TikTokLiveRoom');
  assert(r.started_at instanceof Date && r.started_at.toISOString() === '2026-11-04T22:04:46.000Z', 'TikTokLiveRoom.started_at Date');
  assert(r.author.sec_uid === 'MS4wLjABAAAA' && r.author.followers === 576168, 'TikTokLiveRoom.author');
  assert(r.stats.viewers === 1296 && r.stats.comments === null, 'TikTokLiveRoom.stats');
  assert(r.hashtags.join(',') === 'fortnite,FYP' && r.category === 'Gaming' && r.game_tags[0] === 'Fortnite', 'TikTokLiveRoom hashtags / category / game_tags');
  assert(r.stream_urls.default_quality === 'hd' && r.stream_urls.flv.hd.includes('_hd.flv'), 'TikTokLiveRoom.stream_urls.flv');
  assert(r.stream_urls.hls.hd.includes('.m3u8') && r.stream_urls.audio_only.includes('only_audio=1'), 'TikTokLiveRoom.stream_urls.hls / audio_only');
  assert(r.stream_urls.expires_at instanceof Date && r.stream_urls.expires_at.toISOString() === '2026-11-19T11:59:44.000Z', 'TikTokLiveRoom.stream_urls.expires_at Date');
  const bare = task.results[1];
  assert(bare.stream_urls === undefined && bare.hashtags.length === 0 && bare.game_tags.length === 0, 'TikTokLiveRoom without stream_urls / tags');
  assert(task.webhook === null && task.error === null, 'TikTokLiveSearchTask webhook / error');
  const noHls = sdk.TikTokLiveRoom.fromJSON({ id: '3', stream_urls: { default_quality: 'hd', flv: { hd: 'https://x/a.flv' } } });
  assert(Object.keys(noHls.stream_urls.hls).length === 0 && noHls.stream_urls.audio_only === null && noHls.stream_urls.expires_at === null, 'TikTokLiveRoom stream_urls defaults');
}

// --- Async job models ---
{
  const accepted = sdk.AsyncJobAccepted.fromJSON({
    task_id: 'job-1',
    task_status: 'processing',
    job_type: 'transcribe',
    expires_at: '2026-01-01T01:00:00Z',
    check_status_url: '/v1/transcribe/job-1',
    webhook_url: null,
    message: 'Job started.',
    docs_url: 'https://docs.vidnavigator.com/guides/async-jobs',
  });
  assert(accepted instanceof sdk.AsyncJobAccepted, 'AsyncJobAccepted instance');
  assert(accepted.task_id === 'job-1' && accepted.job_type === 'transcribe', 'AsyncJobAccepted fields');
  assert(accepted.webhook_url === null, 'AsyncJobAccepted.webhook_url null');
  assert(accepted.docs_url.includes('async-jobs'), 'AsyncJobAccepted.docs_url');

  let parseCalls = 0;
  const parser = (raw) => { parseCalls++; return { parsed: raw.value }; };
  const processing = sdk.AsyncJob.fromJSON({ task_id: 'job-1', task_status: 'processing', result: null, error: null }, parser);
  assert(processing instanceof sdk.AsyncJob, 'AsyncJob instance');
  assert(processing.result === null && processing.error === null, 'AsyncJob processing has null result/error');
  assert(parseCalls === 0, 'AsyncJob does not call parser without result');

  const missing = sdk.AsyncJob.fromJSON({ task_id: 'job-1', task_status: 'processing' }, parser);
  assert(missing.result === null && missing.error === null, 'AsyncJob missing result/error normalized to null');

  const completed = sdk.AsyncJob.fromJSON({
    task_id: 'job-1',
    task_status: 'completed',
    job_type: 'extract_video',
    request: { video_url: 'https://x.com/v' },
    created_at: '2026-01-01T00:00:00Z',
    started_at: '2026-01-01T00:00:01Z',
    completed_at: '2026-01-01T00:00:05Z',
    expires_at: '2026-01-01T01:00:05Z',
    check_status_url: '/v1/extract/job-1',
    webhook: { status: 'pending', attempts: 0 },
    result: { value: 42 },
  }, parser);
  assert(completed.result.parsed === 42, 'AsyncJob parses result with provided parser');
  assert(completed.request.video_url === 'https://x.com/v', 'AsyncJob.request echo');
  assert(completed.webhook.status === 'pending', 'AsyncJob.webhook');
  assert(completed.completed_at === '2026-01-01T00:00:05Z', 'AsyncJob.completed_at');

  const failed = sdk.AsyncJob.fromJSON({
    task_id: 'job-1',
    task_status: 'failed',
    result: null,
    error: { error: 'video_too_long', message: 'Too long', http_status: 400 },
  }, parser);
  assert(failed.error.error === 'video_too_long' && failed.error.http_status === 400, 'AsyncJob.error populated on failure');
  assert(failed.result === null, 'AsyncJob.result null on failure');

  // An extraction job asked with include_scenes carries the scene fields beside its result.
  const withScenes = sdk.AsyncJob.fromJSON({
    task_id: 'job-2', task_status: 'completed', job_type: 'extract_video',
    result: { dish: 'Soup' }, video_info: { title: 'Recipe' },
    frames_analyzed: 30,
    transcript_error: { error: 'transcript_not_available', message: 'No transcript found for this video.' },
  }, (raw) => raw);
  assert(withScenes.frames_analyzed === 30, 'AsyncJob.frames_analyzed');
  assert(withScenes.transcript_error.error === 'transcript_not_available' && withScenes.scenes_error === undefined, 'AsyncJob.transcript_error / scenes_error');
  assert(failed.frames_analyzed === undefined, 'AsyncJob.frames_analyzed absent without include_scenes');
}

// --- TweetStatement ---
{
  const statement = sdk.TweetStatement.fromJSON({
    final_statement: 'The author claims something testable.',
    topics: ['topic'],
    entities: ['Entity'],
    claim_type: 'factual_claim',
    intent: 'inform',
    tone: 'serious',
    emotion: 'curiosity',
    authority: 'data_driven',
    tweet_text: 'A tweet',
  });
  assert(statement instanceof sdk.TweetStatement, 'TweetStatement instance');
  assert(statement.claim_type === 'factual_claim', 'TweetStatement.claim_type');
  assert(statement.topics.length === 1, 'TweetStatement.topics');
  assert(statement.frames_analyzed === undefined && statement.scenes_error === undefined, 'TweetStatement has no scene fields without include_scenes');

  // Asked with include_scenes: the frames read, and why a video's picture could not be read.
  const withScenes = sdk.TweetStatement.fromJSON({
    final_statement: 'The author shows a chart of rising prices.',
    claim_type: 'factual_claim',
    frames_analyzed: 23,
    scenes_error: { error: 'frames_not_available', message: 'This video has no picture we can read.' },
  });
  assert(withScenes.frames_analyzed === 23, 'TweetStatement.frames_analyzed');
  assert(withScenes.scenes_error.error === 'frames_not_available' && withScenes.scenes_error.message.includes('no picture'), 'TweetStatement.scenes_error');
}

// --- Watch models ---
{
  const scene = sdk.VideoScene.fromJSON({
    start: 4.0, end: 12.0,
    description: 'A presenter stands in front of a world map and points at Europe.',
    on_screen_text: 'BREAKING NEWS',
  });
  assert(scene instanceof sdk.VideoScene, 'VideoScene instance');
  assert(scene.start === 4 && scene.end === 12, 'VideoScene start / end');
  assert(scene.description.startsWith('A presenter') && scene.on_screen_text === 'BREAKING NEWS', 'VideoScene description / on_screen_text');
  const bare = sdk.VideoScene.fromJSON({ start: 0, end: 1 });
  assert(bare.description === '' && bare.on_screen_text === '', 'VideoScene text fields default to an empty string');

  const watched = sdk.WatchResult.fromJSON({
    video_info: { title: 'Evening news', duration: 12.5, url: 'https://example.com/v' },
    transcript: [{ text: 'Good evening.', start: 0.4, end: 1.6 }],
    scenes: [
      { start: 0, end: 4, description: 'A presenter stands in front of a world map.', on_screen_text: 'BREAKING NEWS' },
      { start: 4, end: 12.5, description: 'Aerial view of a harbour at dusk.', on_screen_text: '' },
    ],
    frames_analyzed: 9,
  });
  assert(watched instanceof sdk.WatchResult, 'WatchResult instance');
  assert(watched.video_info instanceof sdk.VideoInfo && watched.video_info.title === 'Evening news', 'WatchResult.video_info is VideoInfo');
  assert(watched.transcript[0] instanceof sdk.TranscriptSegment, 'WatchResult.transcript parsed into segments');
  assert(watched.scenes.length === 2 && watched.scenes.every((s) => s instanceof sdk.VideoScene), 'WatchResult.scenes are VideoScene');
  assert(watched.scenes[1].on_screen_text === '', 'WatchResult scene without text on screen');
  assert(watched.frames_analyzed === 9, 'WatchResult.frames_analyzed');
  assert(watched.transcript_error === undefined && watched.usage === undefined, 'WatchResult has no transcript_error / usage by default');

  const silent = sdk.WatchResult.fromJSON({
    video_info: { title: 'Silent clip' },
    transcript: [],
    transcript_error: { error: 'transcript_not_available', message: 'No transcript found for this video.' },
    scenes: [{ start: 0, end: 3, description: 'A beach.', on_screen_text: '' }],
    frames_analyzed: 4,
  });
  assert(Array.isArray(silent.transcript) && silent.transcript.length === 0, 'WatchResult without speech has an empty transcript');
  assert(silent.transcript_error.error === 'transcript_not_available', 'WatchResult.transcript_error says why');
  assert(silent.scenes.length === 1, 'WatchResult without speech keeps the scenes');

  const scenesOnly = sdk.WatchResult.fromJSON({ video_info: { title: 'T' }, scenes: [], frames_analyzed: 4 });
  assert(scenesOnly.transcript === undefined, 'WatchResult.transcript is left out with include_transcript: false');
  const asText = sdk.WatchResult.fromJSON({ video_info: { title: 'T' }, transcript: 'Good evening.', scenes: [] });
  assert(asText.transcript === 'Good evening.', 'WatchResult.transcript as one string');
  const noScenes = sdk.WatchResult.fromJSON({ video_info: { title: 'T' } });
  assert(Array.isArray(noScenes.scenes) && noScenes.scenes.length === 0, 'WatchResult.scenes defaults to an empty list');
}

// --- UsageData (credits model) ---
{
  const ud = sdk.UsageData.fromJSON({
    usage_period: { start: '2024-01-01T00:00:00Z', end: '2024-02-01T00:00:00Z' },
    billing_period: { start: '2024-01-01T00:00:00Z', end: '2024-02-01T00:00:00Z', interval: 'month' },
    subscription: { plan_id: 'p1', plan_name: 'Pro', interval: 'month', status: 'active', cancel_at_period_end: false },
    credits: { monthly_total: 1000, monthly_remaining: 500, purchased: 0 },
    usage: {
      standard_request: { used: 10 },
      residential_request: { used: 5 },
      transcription_hour: { used: 0.5, unit: 'hours' },
      video_transcripts: { used: 10 },
    },
    channels_indexed: { used: 0, limit: 10, remaining: 10, percentage: 0 },
    storage: {
      used_bytes: 0, used_formatted: '0 B',
      limit_bytes: 1073741824, limit_formatted: '1 GB',
      remaining_bytes: 1073741824, remaining_formatted: '1 GB', percentage: 0,
    },
    generated_at: '2024-01-15T12:00:00Z',
  });
  assert(ud instanceof sdk.UsageData, 'UsageData instance');
  assert(ud.credits instanceof sdk.CreditsInfo, 'UsageData.credits is CreditsInfo');
  assert(ud.credits.monthly_total === 1000, 'CreditsInfo.monthly_total');
  assert(ud.usage.residentialRequest instanceof sdk.ActivityCount && ud.usage.residentialRequest.used === 5, 'UsageData.usage.residentialRequest is ActivityCount');
  assert(ud.usage.transcriptionHour.unit === 'hours', 'ActivityCount.unit');
  assert(!('videoTranscripts' in ud.usage) && !('videoUploads' in ud.usage), 'UsageData.usage has no legacy counters (removed in 4.0.0), even when the API sends one');
  assert(ud.channelsIndexed instanceof sdk.CapacityMetric, 'UsageData.channelsIndexed is CapacityMetric');
  assert(ud.channelsIndexed.limit === 10, 'CapacityMetric.limit');
  assert(ud.storage instanceof sdk.StorageUsage, 'UsageData.storage is StorageUsage');
  assert(ud.generatedAt instanceof Date, 'UsageData.generatedAt is Date');
}

// --- UsageData: every counter /usage sends, and an account without a subscription period ---
const USAGE_DATA_JSON = {
  usage_period: { start: '2026-11-01T00:00:00Z', end: '2026-12-01T00:00:00Z' },
  billing_period: { start: '2026-11-01T00:00:00Z', end: '2026-12-01T00:00:00Z', interval: 'month' },
  subscription: { plan_id: 'p1', plan_name: 'Pro', interval: 'month', status: 'active', cancel_at_period_end: false },
  credits: { monthly_total: 1000, monthly_remaining: 500, purchased: 0 },
  usage: {
    standard_request: { used: 3 },
    residential_request: { used: 7 },
    search_request: { used: 2 },
    analysis_request: { used: 1 },
    scene_analysis_hour: { used: 0.25, unit: 'hours' },
    transcription_hour: { used: 0.5, unit: 'hours' },
    watch_hour: { used: 1.25, unit: 'hours' },
    live_transcription_hour: { used: 2.5, unit: 'hours' },
    live_watch_hour: { used: 0.75, unit: 'hours' },
    frame_analysis: { used: 120, unit: 'frames' },
  },
  channels_indexed: { used: 0, limit: 10, remaining: 10, percentage: 0 },
  storage: {
    used_bytes: 0, used_formatted: '0 B',
    limit_bytes: 1073741824, limit_formatted: '1 GB',
    remaining_bytes: 1073741824, remaining_formatted: '1 GB', percentage: 0,
  },
  generated_at: '2026-11-23T12:00:00Z',
};
{
  const ud = sdk.UsageData.fromJSON(USAGE_DATA_JSON);
  assert(ud.usage.watchHour instanceof sdk.ActivityCount && ud.usage.watchHour.used === 1.25 && ud.usage.watchHour.unit === 'hours', 'UsageData.usage.watchHour');
  assert(ud.usage.frameAnalysis instanceof sdk.ActivityCount && ud.usage.frameAnalysis.used === 120 && ud.usage.frameAnalysis.unit === 'frames', 'UsageData.usage.frameAnalysis');
  assert(ud.usage.liveTranscriptionHour instanceof sdk.ActivityCount && ud.usage.liveTranscriptionHour.used === 2.5 && ud.usage.liveTranscriptionHour.unit === 'hours', 'UsageData.usage.liveTranscriptionHour');
  assert(ud.usage.liveWatchHour instanceof sdk.ActivityCount && ud.usage.liveWatchHour.used === 0.75 && ud.usage.liveWatchHour.unit === 'hours', 'UsageData.usage.liveWatchHour');
  const { live_transcription_hour: _noLive, live_watch_hour: _noLiveWatch, ...usageWithoutLive } = USAGE_DATA_JSON.usage;
  const withoutLive = sdk.UsageData.fromJSON({ ...USAGE_DATA_JSON, usage: usageWithoutLive }).usage;
  assert(withoutLive.liveTranscriptionHour === undefined && withoutLive.liveWatchHour === undefined, 'UsageData.usage.liveTranscriptionHour and liveWatchHour absent stay undefined');
  assert(ud.usage.sceneAnalysisHour instanceof sdk.ActivityCount && ud.usage.sceneAnalysisHour.used === 0.25 && ud.usage.sceneAnalysisHour.unit === 'hours', 'UsageData.usage.sceneAnalysisHour');
  assert(ud.usage.transcriptionHour.used === 0.5 && ud.usage.standardRequest.used === 3, 'UsageData.usage keeps the other counters');
  assert(ud.usagePeriod.start instanceof Date && ud.usagePeriod.start.toISOString() === '2026-11-01T00:00:00.000Z', 'UsageData.usagePeriod.start is a Date');
  assert(ud.billingPeriod.end instanceof Date && ud.billingPeriod.interval === 'month', 'UsageData.billingPeriod.end is a Date');

  const noPeriod = sdk.UsageData.fromJSON({
    ...USAGE_DATA_JSON,
    usage_period: { start: null, end: null },
    billing_period: { start: null, end: null, interval: null },
    subscription: { plan_id: 'free', plan_name: 'Explorer', interval: null, status: null, cancel_at_period_end: null },
  });
  assert(noPeriod.usagePeriod.start === undefined && noPeriod.usagePeriod.end === undefined, 'UsageData: null usage_period dates are undefined, not 1970');
  assert(noPeriod.billingPeriod.start === undefined && noPeriod.billingPeriod.end === undefined, 'UsageData: null billing_period dates are undefined, not 1970');
  assert(noPeriod.subscription.planName === 'Explorer', 'UsageData without a subscription period still parses');
}

// --- YouTubeAnalyzedVideo: a video of searchYouTube with analyze: true (5.0.0) ---
{
  const json = {
    id: 'abc123def45', url: 'https://www.youtube.com/watch?v=abc123def45', title: 'How transformers work',
    thumbnail: 'https://i.ytimg.com/vi/abc123def45/hqdefault.jpg', description: 'Attention, step by step',
    duration: 1265, views: 48213, published_text: '3 days ago', published_at: '2026-12-17T21:14:00Z',
    channel: 'Example Channel', channel_id: 'UC0000000000000000000000', channel_url: 'https://www.youtube.com/@example_channel',
    is_short: false, is_live: false, is_upcoming: false,
    likes: 1520, published_date: '2026-12-17', relevance_score: 0.92, transcript_summary: 'Attention explained.',
    people: ['Ada Example'], places: ['Example City'], key_subjects: ['Attention', 'Model pricing'],
    timestamp: 42.5, relevant_text: 'Attention lets each word look at the others.', query_relevance: 'Explains the mechanism.',
  };
  const video = sdk.YouTubeAnalyzedVideo.fromJSON(json);
  assert(video instanceof sdk.YouTubeAnalyzedVideo && video instanceof sdk.YouTubeListedVideo, 'YouTubeAnalyzedVideo extends YouTubeListedVideo');
  assert(!(video instanceof sdk.VideoInfo), 'YouTubeAnalyzedVideo is not a VideoInfo');
  assert(video.id === 'abc123def45' && video.published_text === '3 days ago' && video.published_at === '2026-12-17T21:14:00Z', 'YouTubeAnalyzedVideo: the listed fields, published_at included');
  assert(video.is_short === false && video.is_live === false && video.is_upcoming === false, 'YouTubeAnalyzedVideo: listed flags');
  assert(video.likes === 1520 && video.published_date === '2026-12-17' && video.relevance_score === 0.92, 'YouTubeAnalyzedVideo likes / published_date / relevance_score');
  assert(video.transcript_summary === 'Attention explained.' && video.timestamp === 42.5 && video.relevant_text.startsWith('Attention') && video.query_relevance === 'Explains the mechanism.', 'YouTubeAnalyzedVideo analysis fields');
  assert(video.people[0] === 'Ada Example' && video.places[0] === 'Example City' && video.key_subjects.length === 2 && video.key_subjects[1] === 'Model pricing', 'YouTubeAnalyzedVideo: people / places / key_subjects are names (strings), as the API sends them');
  assert(JSON.stringify(video) === JSON.stringify(json), 'YouTubeAnalyzedVideo serializes as the API sent it, in the same order');

  // A video the analysis did not reach (credits ran out): the listed fields only, the others absent.
  const listedOnly = sdk.YouTubeAnalyzedVideo.fromJSON({ id: 'x', url: 'https://www.youtube.com/watch?v=x', views: 10, is_short: false, is_live: false, is_upcoming: false, likes: null, people: null });
  for (const key of ['likes', 'published_date', 'relevance_score', 'transcript_summary', 'people', 'places', 'key_subjects', 'timestamp', 'relevant_text', 'query_relevance', 'published_at']) {
    assert(!(key in listedOnly), `YouTubeAnalyzedVideo: ${key} absent (never null) when not sent`);
  }
  assert(sdk.VideoSearchResult === undefined, 'VideoSearchResult is removed in 5.0.0, no alias (YouTubeAnalyzedVideo replaces it)');
}

// --- FileSearchResult ---
{
  const fsr = sdk.FileSearchResult.fromJSON({
    id: 'f1', name: 'file.mp4', status: 'completed',
    created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:00:00Z',
    relevance_score: 0.8, file_url: 'https://x.com/f',
    timestamps: [10, 20], query_answer: 'The answer',
    namespace_ids: ['ns1'], namespaces: [{ id: 'ns1', name: 'Meetings' }],
  });
  assert(fsr instanceof sdk.FileSearchResult, 'FileSearchResult instance');
  assert(fsr instanceof sdk.FileInfo, 'FileSearchResult extends FileInfo');
  assert(fsr.timestamps.length === 2, 'FileSearchResult.timestamps');
  assert(fsr.query_answer === 'The answer', 'FileSearchResult.query_answer');
  assert(fsr.namespace_ids.length === 1 && fsr.namespace_ids[0] === 'ns1', 'FileSearchResult.namespace_ids (inherited)');
  assert(fsr.namespaces[0] instanceof sdk.NamespaceRef, 'FileSearchResult.namespaces[0] is NamespaceRef (inherited)');
  assert(fsr.namespaces[0].name === 'Meetings', 'FileSearchResult.namespaces[0].name');
}

// --- people / places / key_subjects of a file result arrive as names: read with `.name` ---
{
  const fsr = sdk.FileSearchResult.fromJSON({
    id: 'f1', name: 'call.mp3', status: 'completed',
    people: ['John Smith', { name: 'Ann', context: 'host' }], key_subjects: ['Pricing'],
  });
  assert(fsr.people[0].name === 'John Smith' && fsr.people[1].context === 'host', 'FileSearchResult.people: names and objects');
  assert(fsr.key_subjects[0].name === 'Pricing', 'FileSearchResult.key_subjects: a name becomes { name }');
  assert(fsr.places === undefined, 'FileSearchResult.places absent stays undefined');
}

// --- YouTube lists without AI: YouTubeListedVideo / YouTubeChannel ---
{
  const video = sdk.YouTubeListedVideo.fromJSON({
    id: 'HINeyiUpecg', title: 'Live news', url: 'https://www.youtube.com/watch?v=HINeyiUpecg',
    thumbnail: 'https://i.ytimg.com/vi/HINeyiUpecg/hqdefault.jpg', description: 'The latest news',
    duration: 313, views: 3800000, published_text: '3 days ago',
    channel: 'FRANCE 24', channel_id: 'UCCCPCZNChQdGa9EkATeye4g', channel_url: 'https://www.youtube.com/@FRANCE24',
    is_short: false, is_live: false, is_upcoming: false,
  });
  assert(video instanceof sdk.YouTubeListedVideo, 'YouTubeListedVideo.fromJSON returns YouTubeListedVideo');
  assert(video.id === 'HINeyiUpecg' && video.url.endsWith('HINeyiUpecg') && video.title === 'Live news', 'YouTubeListedVideo id / url / title');
  assert(video.duration === 313 && video.views === 3800000 && video.published_text === '3 days ago', 'YouTubeListedVideo duration / views / published_text');
  assert(!('published_at' in video), 'YouTubeListedVideo: published_at absent when the API does not send it');
  const dated = sdk.YouTubeListedVideo.fromJSON({ id: 'd1', url: 'https://www.youtube.com/watch?v=d1', published_text: '3 hours ago', published_at: '2026-12-20T09:00:00Z', is_short: false, is_live: false, is_upcoming: false });
  assert(dated.published_at === '2026-12-20T09:00:00Z' && typeof dated.published_at === 'string', 'YouTubeListedVideo.published_at: the API\'s ISO date-time, kept as a string (5.0.0)');
  assert(video.channel === 'FRANCE 24' && video.channel_id.startsWith('UC') && video.channel_url.includes('@FRANCE24'), 'YouTubeListedVideo channel fields');
  assert(video.description === 'The latest news' && video.thumbnail.startsWith('https://'), 'YouTubeListedVideo description / thumbnail');
  assert(video.is_short === false && video.is_live === false && video.is_upcoming === false, 'YouTubeListedVideo flags');

  // A Short found by a search, a live broadcast: what YouTube does not show stays absent.
  const short = sdk.YouTubeListedVideo.fromJSON({ id: 's1', url: 'https://www.youtube.com/shorts/s1', title: 'A Short', views: 1200, is_short: true, is_live: false, is_upcoming: false });
  assert(short.is_short === true && !('duration' in short) && !('channel' in short), 'YouTubeListedVideo: a Short has no duration and no channel');
  const live = sdk.YouTubeListedVideo.fromJSON({ id: 'l1', url: 'https://www.youtube.com/watch?v=l1', live_viewers: 5400, published_text: 'Streamed 2 hours ago', is_short: false, is_live: true, is_upcoming: false });
  assert(live.is_live === true && live.live_viewers === 5400 && !('views' in live) && !('duration' in live), 'YouTubeListedVideo: a live broadcast has live_viewers, no views or duration');
  assert(JSON.stringify(short) === JSON.stringify({ id: 's1', url: 'https://www.youtube.com/shorts/s1', title: 'A Short', views: 1200, is_short: true, is_live: false, is_upcoming: false }), 'YouTubeListedVideo serializes without absent fields');
  const sparse = sdk.YouTubeListedVideo.fromJSON({ id: 'x', url: 'https://www.youtube.com/watch?v=x' });
  assert(sparse.is_short === false && sparse.is_live === false && sparse.is_upcoming === false, 'YouTubeListedVideo flags default to false');

  const channel = sdk.YouTubeChannel.fromJSON({
    id: 'UCCCPCZNChQdGa9EkATeye4g', title: 'FRANCE 24', handle: '@FRANCE24', url: 'https://www.youtube.com/@FRANCE24',
    thumbnail: 'https://yt3.ggpht.com/avatar.jpg', subscriber_count: 8800000, video_count: 151000,
  });
  assert(channel instanceof sdk.YouTubeChannel, 'YouTubeChannel.fromJSON returns YouTubeChannel');
  assert(channel.id === 'UCCCPCZNChQdGa9EkATeye4g' && channel.title === 'FRANCE 24' && channel.handle === '@FRANCE24', 'YouTubeChannel id / title / handle');
  assert(channel.subscriber_count === 8800000 && channel.video_count === 151000 && channel.thumbnail.includes('avatar'), 'YouTubeChannel counters / thumbnail');
  const bare = sdk.YouTubeChannel.fromJSON({ id: 'UC1234567890123456789012' });
  assert(Object.keys(bare).join() === 'id', 'YouTubeChannel: absent fields stay absent');
}

// --- One YouTube live: YouTubeLive / youtubeLiveInfoResultFromJSON ---
// The shape of the API's answers, recorded on 2026-12-08; names, ids and messages are made up.
const YT_LIVE_JSON = {
  id: 'Ab3dEf6hIj0',
  url: 'https://www.youtube.com/watch?v=Ab3dEf6hIj0',
  title: 'LIVE: Evening news',
  description: 'The news of the day, live.\n\nMore: https://example.com',
  thumbnail: 'https://i.ytimg.com/vi/Ab3dEf6hIj0/hqdefault.jpg',
  status: 'live',
  is_live: true,
  viewers: 3189,
  views: null,
  likes: 405,
  date_text: 'Started streaming 8 hours ago',
  channel: 'News Channel',
  channel_id: 'UCnewsChannel0000000000a',
  channel_url: 'https://www.youtube.com/@newschannel',
  channel_subscribers: 12200000,
  channel_verified: true,
  chat_enabled: true,
};
const YT_COMMENTS_JSON = [
  { id: 'ChwKGkNvbW1lbnQx', author: '@viewer_one', author_channel_id: 'UCviewerOne000000000000a', text: 'Hello from Lyon',
    created_at: '2026-12-08T20:00:05.329Z', type: 'text', amount: null, badges: [] },
  { id: 'ChwKGkNvbW1lbnQy', author: '@viewer_two', author_channel_id: 'UCviewerTwo000000000000a', text: 'Thanks for the coverage',
    created_at: '2026-12-08T19:59:58.100Z', type: 'super_chat', amount: '$5.00', badges: ['member'] },
  { id: 'ChwKGkNvbW1lbnQz', author: '@newschannel', author_channel_id: 'UCnewsChannel0000000000a', text: 'Welcome everyone',
    created_at: '2026-12-08T19:59:00.259Z', type: 'text', amount: null, badges: ['owner', 'verified'] },
  { id: 'ChwKGkNvbW1lbnQ0', author: '@viewer_three', author_channel_id: null, text: 'Welcome to Members!',
    created_at: '2026-12-08T19:58:30.000Z', type: 'membership', amount: null, badges: ['member'] },
];
{
  const ended = sdk.YouTubeLive.fromJSON({ ...YT_LIVE_JSON, status: 'ended', is_live: false, viewers: null, views: 38306, date_text: 'Streamed live on Dec 7, 2026', chat_enabled: false });
  assert(ended instanceof sdk.YouTubeLive, 'YouTubeLive.fromJSON returns YouTubeLive');
  assert(ended.status === 'ended' && ended.is_live === false && ended.viewers === null && ended.views === 38306, 'YouTubeLive: an ended live has views, no viewers');
  assert(ended.date_text === 'Streamed live on Dec 7, 2026' && ended.chat_enabled === false, 'YouTubeLive: date_text / chat_enabled of an ended live');
  const sparse = sdk.YouTubeLive.fromJSON({ id: 'Ab3dEf6hIj0', url: 'https://www.youtube.com/watch?v=Ab3dEf6hIj0', status: 'upcoming' });
  assert(sparse.title === null && sparse.likes === null && sparse.channel_subscribers === null && sparse.thumbnail === null, 'YouTubeLive: what YouTube does not show is null');
  assert(sparse.is_live === false && sparse.channel_verified === false && sparse.chat_enabled === false, 'YouTubeLive: flags default to false');

  const plain = sdk.youtubeLiveInfoResultFromJSON({ live: YT_LIVE_JSON });
  assert(plain.live instanceof sdk.YouTubeLive && !('comments' in plain) && !('pinned_comment' in plain), 'youtubeLiveInfoResultFromJSON: no chat fields without include_comments');
  const off = sdk.youtubeLiveInfoResultFromJSON({ live: { ...YT_LIVE_JSON, chat_enabled: false }, comments: [], pinned_comment: null });
  assert(Array.isArray(off.comments) && off.comments.length === 0 && off.pinned_comment === null, 'youtubeLiveInfoResultFromJSON: a chat that is off gives [] and null');
  const odd = sdk.youtubeLiveInfoResultFromJSON({ live: YT_LIVE_JSON, comments: [{ text: 'hi', badges: null, created_at: null }], pinned_comment: { text: 'Pinned' } });
  assert(Array.isArray(odd.comments[0].badges) && odd.comments[0].badges.length === 0 && odd.comments[0].created_at === null, 'YouTubeLiveComment: null badges read as [], null created_at stays null');
  assert(odd.pinned_comment.author === null && odd.pinned_comment.text === 'Pinned', 'YouTubeLivePinnedComment: author null when absent');
}

// --- Error classes ---
{
  const errors = [
    ['VidNavigatorError', sdk.VidNavigatorError],
    ['AuthenticationError', sdk.AuthenticationError],
    ['BadRequestError', sdk.BadRequestError],
    ['AccessDeniedError', sdk.AccessDeniedError],
    ['NotFoundError', sdk.NotFoundError],
    ['RateLimitExceededError', sdk.RateLimitExceededError],
    ['PaymentRequiredError', sdk.PaymentRequiredError],
    ['ServerError', sdk.ServerError],
    ['StorageQuotaExceededError', sdk.StorageQuotaExceededError],
    ['GeoRestrictedError', sdk.GeoRestrictedError],
    ['SystemOverloadError', sdk.SystemOverloadError],
    ['InsufficientCreditsError', sdk.InsufficientCreditsError],
    ['TooManyActiveJobsError', sdk.TooManyActiveJobsError],
    ['ScenesNotAvailableError', sdk.ScenesNotAvailableError],
    ['LiveEndedError', sdk.LiveEndedError],
    ['TooManyActiveSessionsError', sdk.TooManyActiveSessionsError],
    ['TaskTimeoutError', sdk.TaskTimeoutError],
    ['WebhookSignatureError', sdk.WebhookSignatureError],
  ];
  for (const [name, Cls] of errors) {
    const inst = new Cls('test', 400, 'code', 'msg', { d: 1 });
    assert(inst instanceof Error, `${name} extends Error`);
    assert(inst instanceof sdk.VidNavigatorError, `${name} extends VidNavigatorError`);
    assert(inst.name === name, `${name}.name is "${name}"`);
  }
  const soe = new sdk.SystemOverloadError('msg', 503, 'system_overload', 'busy', null, 30);
  assert(soe.retry_after_seconds === 30, 'SystemOverloadError.retry_after_seconds');
  assert(new sdk.InsufficientCreditsError('m') instanceof sdk.PaymentRequiredError, 'InsufficientCreditsError extends PaymentRequiredError');
  assert(new sdk.StorageQuotaExceededError('m') instanceof sdk.PaymentRequiredError, 'StorageQuotaExceededError extends PaymentRequiredError');
  assert(new sdk.TooManyActiveJobsError('m') instanceof sdk.RateLimitExceededError, 'TooManyActiveJobsError extends RateLimitExceededError');
  assert(!(new sdk.TooManyActiveSessionsError('m') instanceof sdk.RateLimitExceededError), 'TooManyActiveSessionsError is not a RateLimitExceededError');
  const sna = new sdk.ScenesNotAvailableError('msg', 409, 'scenes_not_available', 'No scenes yet', null, 'failed', { error: 'frames_not_available', message: 'No picture' });
  assert(sna.scenes_status === 'failed' && sna.scenes_error.error === 'frames_not_available', 'ScenesNotAvailableError.scenes_status / scenes_error');
  const tte = new sdk.TaskTimeoutError('msg', 'task-9');
  assert(tte.task_id === 'task-9', 'TaskTimeoutError.task_id');
  assert(sdk.VideoTooLongError === undefined, 'VideoTooLongError is not exported (sync endpoints are never called)');
}

// --- Method existence on prototype ---
{
  const methods = [
    'getTranscript', 'transcribeVideo', 'watchVideo',
    'getFiles', 'getFile', 'uploadFile', 'deleteFile', 'getFileUrl',
    'retryFileProcessing', 'cancelFileUpload', 'watchFile',
    'getNamespaces', 'createNamespace', 'updateNamespace', 'deleteNamespace', 'updateFileNamespaces',
    'getTweetStatement',
    'extractVideoData', 'extractFileData',
    'submitTikTokProfileScrape', 'getTikTokProfileScrape',
    'submitTikTokSearch', 'getTikTokSearch',
    'submitTikTokLiveSearch', 'getTikTokLiveSearch', 'getTikTokLiveRoom',
    'startTikTokLiveTranscription', 'listTikTokLiveTranscriptions', 'getTikTokLiveTranscription',
    'stopTikTokLiveTranscription', 'streamTikTokLiveTranscriptionEvents',
    'startYouTubeLiveTranscription', 'listYouTubeLiveTranscriptions', 'getYouTubeLiveTranscription',
    'stopYouTubeLiveTranscription', 'streamYouTubeLiveTranscriptionEvents',
    'startTikTokLiveWatch', 'listTikTokLiveWatches', 'getTikTokLiveWatch', 'stopTikTokLiveWatch', 'streamTikTokLiveWatchEvents',
    'startYouTubeLiveWatch', 'listYouTubeLiveWatches', 'getYouTubeLiveWatch', 'stopYouTubeLiveWatch', 'streamYouTubeLiveWatchEvents',
    'getTranscript', 'searchYouTube',
    'listYouTubeSearch', 'listYouTubeLive', 'listYouTubeChannelVideos', 'getYouTubeLiveInfo',
    'searchSnapchat', 'getSnapchatHashtagVideos', 'getSnapchatTopicVideos', 'getSnapchatTrendingVideos',
    'getSnapchatPlaceSnaps', 'getSnapchatProfile', 'getSnapchatVideo',
    'searchFacebook', 'listFacebookPosts', 'getFacebookPost', 'listFacebookComments',
    'searchInstagram', 'getInstagramProfile', 'listInstagramPosts', 'listInstagramReels', 'getInstagramPost', 'listInstagramComments',
    'searchFiles',
    'getUsage', 'healthCheck',
  ];
  for (const m of methods) {
    assert(
      typeof sdk.VidNavigatorClient.prototype[m] === 'function',
      `VidNavigatorClient.prototype.${m} exists`
    );
  }
  const instance = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  for (const op of ['transcribe', 'watch', 'extractVideo', 'tweetStatement', 'tiktokProfile', 'tiktokSearch', 'tiktokLiveSearch']) {
    assert(typeof instance[op] === 'function', `client.${op} is callable (blocking)`);
    assert(typeof instance[op].submit === 'function', `client.${op}.submit exists (non-blocking)`);
    assert(typeof instance[op].resume === 'function', `client.${op}.resume exists`);
  }
  for (const removed of ['transcribeVideoAsync', 'extractVideoDataAsync', 'getTweetStatementAsync', 'waitForTask', 'analyzeVideo', 'analyzeFile', 'analyze', 'getYouTubeTranscript', 'searchVideos', 'analyzeFileScenes']) {
    assert(instance[removed] === undefined, `${removed} is not part of the public API`);
  }
  assert(typeof sdk.Job === 'function', 'Job is exported');
  for (const fn of ['verifyWebhookSignature', 'constructWebhookEvent']) {
    assert(typeof sdk[fn] === 'function', `${fn} is exported`);
  }
  assert(sdk.WEBHOOK_HEADERS && sdk.WEBHOOK_HEADERS.signature === 'x-vidnavigator-signature', 'WEBHOOK_HEADERS exported');
}

// --- Webhook signature verification ---
{
  const secret = 'whsec_test_secret';
  const body = JSON.stringify({
    id: 'evt_1',
    type: 'transcribe.completed',
    created_at: '2026-01-01T00:00:00Z',
    api_version: '1.0.0',
    data: { task_id: 'job-1', task_status: 'completed', job_type: 'transcribe', result: { transcript: 'hi' } },
  });
  const t = 1767225600;
  const sign = (payload, ts = t, key = secret) =>
    crypto.createHmac('sha256', key).update(`${ts}.${payload}`).digest('hex');
  const header = `t=${t},v1=${sign(body)}`;
  const opts = { now: t + 10 };

  assert(sdk.verifyWebhookSignature(body, header, secret, opts) === true, 'verifyWebhookSignature accepts valid signature');
  assert(sdk.verifyWebhookSignature(Buffer.from(body), header, secret, opts) === true, 'verifyWebhookSignature accepts Buffer payload');
  assert(sdk.verifyWebhookSignature(body, [header], secret, opts) === true, 'verifyWebhookSignature accepts header array');
  assert(
    sdk.verifyWebhookSignature(body, `t=${t}, v1=${'0'.repeat(64)}, v1=${sign(body)}`, secret, opts) === true,
    'verifyWebhookSignature accepts any matching v1 (rotation)'
  );
  assert(sdk.verifyWebhookSignature(body, header, 'wrong-secret', opts) === false, 'verifyWebhookSignature rejects wrong secret');
  assert(sdk.verifyWebhookSignature(body + ' ', header, secret, opts) === false, 'verifyWebhookSignature rejects tampered body');
  assert(sdk.verifyWebhookSignature(body, header, secret, { now: t + 301 }) === false, 'verifyWebhookSignature rejects stale timestamp');
  assert(sdk.verifyWebhookSignature(body, header, secret, { now: t - 301 }) === false, 'verifyWebhookSignature rejects future timestamp');
  assert(
    sdk.verifyWebhookSignature(body, header, secret, { now: t + 10000, toleranceSeconds: 0 }) === true,
    'verifyWebhookSignature toleranceSeconds=0 disables age check'
  );
  assert(sdk.verifyWebhookSignature(body, undefined, secret, opts) === false, 'verifyWebhookSignature rejects missing header');
  assert(sdk.verifyWebhookSignature(body, 'garbage', secret, opts) === false, 'verifyWebhookSignature rejects malformed header');
  assert(sdk.verifyWebhookSignature(body, `t=${t},v1=zz`, secret, opts) === false, 'verifyWebhookSignature rejects non-hex signature');
  assert(sdk.verifyWebhookSignature(body, `t=${t},v1=abcd`, secret, opts) === false, 'verifyWebhookSignature rejects short signature');
  assert(sdk.verifyWebhookSignature(body, header, '', opts) === false, 'verifyWebhookSignature rejects empty secret');

  const event = sdk.constructWebhookEvent(body, header, secret, opts);
  assert(event.type === 'transcribe.completed' && event.data.task_id === 'job-1', 'constructWebhookEvent parses event');

  // A watch event parses like the others; its result is the raw watch result.
  const watchBody = JSON.stringify({
    id: 'evt_2',
    type: 'watch.completed',
    created_at: '2026-01-01T00:00:00Z',
    api_version: '1.0.0',
    data: {
      task_id: 'job-2', task_status: 'completed', job_type: 'watch', check_status_url: '/v1/watch/job-2',
      result: { video_info: { title: 'Evening news' }, scenes: [{ start: 0, end: 4, description: 'A presenter.', on_screen_text: 'BREAKING NEWS' }], frames_analyzed: 9 },
    },
  });
  const watchEvent = sdk.constructWebhookEvent(watchBody, `t=${t},v1=${sign(watchBody)}`, secret, opts);
  assert(watchEvent.type === 'watch.completed' && watchEvent.data.job_type === 'watch', 'constructWebhookEvent parses a watch.completed event');
  assert(watchEvent.data.result.scenes[0].on_screen_text === 'BREAKING NEWS', 'watch.completed event carries the raw result');
  assert(sdk.WatchResult.fromJSON(watchEvent.data.result).scenes[0] instanceof sdk.VideoScene, 'a watch event result parses with WatchResult.fromJSON');

  // So does the event of a tweet analysis asked with include_scenes.
  const tweetBody = JSON.stringify({
    id: 'evt_3',
    type: 'tweet_statement.completed',
    created_at: '2026-01-01T00:00:00Z',
    api_version: '1.0.0',
    data: {
      task_id: 'job-3', task_status: 'completed', job_type: 'tweet_statement', check_status_url: '/v1/tweet/statement/job-3',
      result: { final_statement: 'A claim.', claim_type: 'factual_claim', frames_analyzed: 23 },
    },
  });
  const tweetEvent = sdk.constructWebhookEvent(tweetBody, `t=${t},v1=${sign(tweetBody)}`, secret, opts);
  assert(tweetEvent.type === 'tweet_statement.completed' && tweetEvent.data.job_type === 'tweet_statement', 'constructWebhookEvent parses a tweet_statement.completed event');
  assert(sdk.TweetStatement.fromJSON(tweetEvent.data.result).frames_analyzed === 23, 'a tweet event result parses with TweetStatement.fromJSON, frames_analyzed included');
  // The webhook of a LIVE transcription session: two events of their own, signed the same way.
  const segmentsBody = JSON.stringify({
    id: 'evt_4',
    type: 'tiktok_live_transcribe.segments',
    created_at: '2026-12-03T11:20:05.000Z',
    api_version: '1.0.0',
    data: {
      session_id: '3f0c1c1e-7a52-4d0e-9a3b-0d2f8c1b7e55',
      segments: [{ seq: 57, start: 103.29, end: 104.88, text: "I'm from Gambia.", language: 'en', speaker: 'A', timestamp: '2026-12-03T11:20:03.290Z' }],
    },
  });
  const segmentsEvent = sdk.constructWebhookEvent(segmentsBody, `t=${t},v1=${sign(segmentsBody)}`, secret, opts);
  assert(segmentsEvent.type === 'tiktok_live_transcribe.segments' && segmentsEvent.data.session_id === '3f0c1c1e-7a52-4d0e-9a3b-0d2f8c1b7e55', 'constructWebhookEvent parses a tiktok_live_transcribe.segments event');
  const hookSegment = sdk.TikTokLiveTranscriptSegment.fromJSON(segmentsEvent.data.segments[0]);
  assert(hookSegment.seq === 57 && hookSegment.speaker === 'A' && hookSegment.timestamp.toISOString() === '2026-12-03T11:20:03.290Z', 'a LIVE webhook sentence parses with TikTokLiveTranscriptSegment.fromJSON');
  const endedBody = JSON.stringify({
    id: 'evt_5',
    type: 'tiktok_live_transcribe.ended',
    created_at: '2026-12-03T12:00:00.000Z',
    api_version: '1.0.0',
    data: {
      session_id: '3f0c1c1e-7a52-4d0e-9a3b-0d2f8c1b7e55', status: 'ended', end_reason: 'live_ended', error: null,
      duration_seconds: 2401.5, segments_count: 612, ended_at: '2026-12-03T12:00:00.000Z',
    },
  });
  const endedEvent = sdk.constructWebhookEvent(endedBody, `t=${t},v1=${sign(endedBody)}`, secret, opts);
  assert(endedEvent.type === 'tiktok_live_transcribe.ended' && endedEvent.data.end_reason === 'live_ended' && endedEvent.data.segments_count === 612, 'constructWebhookEvent parses a tiktok_live_transcribe.ended event');
  assert(sdk.verifyWebhookSignature(endedBody, `t=${t},v1=${sign(segmentsBody)}`, secret, opts) === false, 'a LIVE webhook event signed for another body is rejected');
  // A YouTube live's webhook: the same deliveries, named youtube_live_transcribe.*, with platform in data.
  const ytSegmentsBody = JSON.stringify({
    id: 'evt_6',
    type: 'youtube_live_transcribe.segments',
    created_at: '2026-12-07T18:00:10.000Z',
    api_version: '1.0.0',
    data: {
      session_id: '5d1e7c2a-8b4f-4a6e-9c3d-1f2e3a4b5c6d',
      platform: 'youtube',
      segments: [{ seq: 1, start: 0.4, end: 2.9, text: 'Good evening.', language: 'en', speaker: null, timestamp: '2026-12-07T18:00:01.400Z' }],
    },
  });
  const ytSegmentsEvent = sdk.constructWebhookEvent(ytSegmentsBody, `t=${t},v1=${sign(ytSegmentsBody)}`, secret, opts);
  assert(ytSegmentsEvent.type === 'youtube_live_transcribe.segments' && ytSegmentsEvent.data.platform === 'youtube', 'constructWebhookEvent parses a youtube_live_transcribe.segments event');
  const ytHookSegment = sdk.LiveTranscriptSegment.fromJSON(ytSegmentsEvent.data.segments[0]);
  assert(ytHookSegment.text === 'Good evening.' && ytHookSegment.speaker === null && ytHookSegment.timestamp instanceof Date, 'a YouTube webhook sentence parses with LiveTranscriptSegment.fromJSON');
  const ytEndedBody = JSON.stringify({
    id: 'evt_7',
    type: 'youtube_live_transcribe.ended',
    created_at: '2026-12-07T19:00:00.000Z',
    api_version: '1.0.0',
    data: {
      session_id: '5d1e7c2a-8b4f-4a6e-9c3d-1f2e3a4b5c6d', platform: 'youtube', status: 'ended', end_reason: 'stopped', error: null,
      duration_seconds: 120.5, segments_count: 31, ended_at: '2026-12-07T19:00:00.000Z',
    },
  });
  const ytEndedEvent = sdk.constructWebhookEvent(ytEndedBody, `t=${t},v1=${sign(ytEndedBody)}`, secret, opts);
  assert(ytEndedEvent.type === 'youtube_live_transcribe.ended' && ytEndedEvent.data.end_reason === 'stopped' && ytEndedEvent.data.segments_count === 31, 'constructWebhookEvent parses a youtube_live_transcribe.ended event');
  // The webhook of a LIVE watch session, on both platforms: scenes, then the end.
  for (const platform of ['tiktok', 'youtube']) {
    const session_id = '7a1d2f3e-4b5c-4d6e-8f70-1a2b3c4d5e6f';
    const signed = (type, data) => {
      const raw = JSON.stringify({ id: 'evt_8', type, created_at: '2026-12-28T18:00:20.000Z', api_version: '1.0.0', data: { session_id, platform, ...data } });
      return sdk.constructWebhookEvent(raw, `t=${t},v1=${sign(raw)}`, secret, opts);
    };
    const scenesEvent = signed(`${platform}_live_watch.scenes`, {
      scenes: [{ seq: 3, start: 24, end: 31, description: 'A presenter at a desk.', on_screen_text: 'BREAKING NEWS', timestamp: '2026-12-28T18:00:05.000Z' }],
    });
    assert(scenesEvent.type === `${platform}_live_watch.scenes` && scenesEvent.data.platform === platform && scenesEvent.data.session_id === session_id, `constructWebhookEvent parses a ${platform}_live_watch.scenes event`);
    const hookScene = sdk.LiveScene.fromJSON(scenesEvent.data.scenes[0]);
    assert(hookScene.seq === 3 && hookScene.on_screen_text === 'BREAKING NEWS' && hookScene.timestamp instanceof Date, `a ${platform} webhook scene parses with LiveScene.fromJSON`);
    const watchEnded = signed(`${platform}_live_watch.ended`, {
      status: 'ended', end_reason: 'no_reader', error: null, duration_seconds: 140.5, billed_seconds: 132, scenes_count: 18, ended_at: '2026-12-28T18:02:20.000Z',
    });
    assert(watchEnded.type === `${platform}_live_watch.ended` && watchEnded.data.end_reason === 'no_reader' && watchEnded.data.billed_seconds === 132 && watchEnded.data.scenes_count === 18, `constructWebhookEvent parses a ${platform}_live_watch.ended event`);
  }

  try {
    sdk.constructWebhookEvent(body, header, 'wrong-secret', opts);
    fail('constructWebhookEvent throws on bad signature');
  } catch (e) {
    assert(e instanceof sdk.WebhookSignatureError, 'constructWebhookEvent throws WebhookSignatureError');
  }
  const notJson = 'not json';
  try {
    sdk.constructWebhookEvent(notJson, `t=${t},v1=${sign(notJson)}`, secret, opts);
    fail('constructWebhookEvent throws on invalid JSON');
  } catch (e) {
    assert(e instanceof sdk.VidNavigatorError && !(e instanceof sdk.WebhookSignatureError), 'constructWebhookEvent invalid JSON throws VidNavigatorError');
  }
}

async function runClientMethodTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const calls = [];
  client.request = async (method, url, data, params, extraHeaders) => {
    calls.push({ method, url, data, params, extraHeaders });
    if (url === '/transcript') {
      return {
        status: 'success',
        data: {
          video_info: { title: 'Any', url: data.video_url },
          transcript: 'hello',
          ...(data.translate_to === 'fr' ? { translation: { language: 'fr', source_language: 'en', transcript: [{ text: 'Salut', start: 0, end: 1 }] } } : {}),
          ...(data.translate_to === 'de' ? { translation_error: { error: 'insufficient_credits', message: 'Not enough credits.' } } : {}),
        },
        usage: data.include_usage
          ? {
              charges: [{ service_type: 'residential_request', quantity: 1, credits: 1 }],
              total_credits: 1,
              credits_remaining_after: 499,
            }
          : undefined,
      };
    }
    if (url === '/youtube/search' && method === 'POST') {
      return {
        status: 'success',
        data: {
          results: [{ id: 'r1', title: 'R1', url: 'https://youtube.com/watch?v=r1', is_short: false, is_live: false, is_upcoming: false, relevance_score: 0.9 }],
          query: data.query,
          total_found: 1,
          next_cursor: 'c-next',
          explanation: 'R1 answers the query.',
        },
        usage: data.include_usage
          ? {
              charges: [
                { service_type: 'residential_request', quantity: 1, credits: 1 },
                {
                  service_type: 'analysis_request',
                  quantity: 1,
                  credits: 1,
                  tokens: { prompt_tokens: 900, completion_tokens: 100, total_tokens: 1000 },
                },
              ],
              total_credits: 2,
            }
          : undefined,
      };
    }
    if (url === '/tiktok/profile' && method === 'POST') {
      return {
        status: 'success',
        data: {
          task_id: 'task-1',
          task_status: 'processing',
          profile_url: data.profile_url,
          check_status_url: '/v1/tiktok/profile/task-1',
        },
      };
    }
    if (url === '/tiktok/profile/task-1' && method === 'GET') {
      return {
        status: 'success',
        data: {
          task_id: 'task-1',
          task_status: 'completed',
          videos: [{ id: 'v1' }],
          pagination: { limit: 1, offset: 0, total_items: 1, has_next: false, has_prev: false },
        },
        usage: params && params.include_usage === 'true'
          ? {
              charges: [{ service_type: 'standard_request', quantity: 2, credits: 2 }],
              total_credits: 2,
            }
          : undefined,
      };
    }
    if (url === '/tiktok/search' && method === 'POST') {
      return {
        status: 'success',
        data: {
          task_id: 'search-1',
          task_status: 'processing',
          query: data.query,
          check_status_url: '/v1/tiktok/search/search-1',
        },
      };
    }
    if (url === '/tiktok/search/search-1' && method === 'GET') {
      return {
        status: 'success',
        data: {
          task_id: 'search-1',
          task_status: 'completed',
          query: 'ai tools',
          results: [{ id: 'v1', published_at: '2026-04-22T21:16:58+00:00' }],
          pagination: { limit: 1, offset: 0, total_items: 1, has_next: false, has_prev: false },
        },
        usage: params && params.include_usage === 'true'
          ? {
              charges: [{ service_type: 'residential_request', quantity: 3, credits: 3 }],
              total_credits: 3,
            }
          : undefined,
      };
    }
    if (url === '/tweet/statement' || url === '/extract' || url === '/extract/video' || url === '/transcribe' || url === '/watch') {
      throw new Error(`SDK must never call the synchronous endpoint ${url}`);
    }
    if (method === 'POST' && url === '/tweet/statement/async') {
      return { status: 'success', data: { task_id: 'tw-legacy', task_status: 'processing', job_type: 'tweet_statement' } };
    }
    if (method === 'GET' && url === '/tweet/statement/tw-legacy') {
      return {
        status: 'success',
        data: {
          task_id: 'tw-legacy',
          task_status: 'completed',
          result: { final_statement: 'A claim', claim_type: 'factual_claim' },
        },
      };
    }
    if (method === 'POST' && url === '/extract/async') {
      return { status: 'success', data: { task_id: 'ex-legacy', task_status: 'processing', job_type: 'extract_video' } };
    }
    if (method === 'GET' && url === '/extract/ex-legacy') {
      return {
        status: 'success',
        data: {
          task_id: 'ex-legacy',
          task_status: 'completed',
          result: { topic: 'testing' },
          video_info: { title: 'Extracted video', url: 'https://example.com/video' },
        },
        usage: params && params.include_usage === 'true'
          ? {
              charges: [
                {
                  service_type: 'analysis_request',
                  quantity: 1,
                  credits: 1,
                  tokens: { prompt_tokens: 1, completion_tokens: 2, total_tokens: 3 },
                },
              ],
              total_credits: 1,
            }
          : undefined,
      };
    }
    if (url === '/extract/file') {
      return {
        status: 'success',
        data: { summary: 'testing' },
        file_info: {
          id: data.file_id,
          name: 'file.mp4',
          status: 'completed',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
        },
      };
    }
    throw new Error(`Unexpected request: ${method} ${url}`);
  };

  // getTranscript hits the single /transcript endpoint and parses usage when requested.
  const tr = await client.getTranscript({ video_url: 'https://twitter.com/u/status/1', include_usage: true });
  assert(tr.video_info instanceof sdk.VideoInfo, 'getTranscript parses VideoInfo');
  assert(calls[calls.length - 1].url === '/transcript', 'getTranscript uses /transcript');
  assert(calls[calls.length - 1].data.include_usage === true, 'getTranscript sends include_usage in body');
  assert(tr.usage instanceof sdk.UsageBlock, 'getTranscript parses usage as UsageBlock');
  assert(tr.usage.total_credits === 1, 'getTranscript usage.total_credits');
  assert(!('translation' in tr) && !('translation_error' in tr), 'getTranscript without translate_to: no translation');
  const inFrench = await client.getTranscript({ video_url: 'https://twitter.com/u/status/1', translate_to: 'fr' });
  assert(calls[calls.length - 1].data.translate_to === 'fr', 'getTranscript sends translate_to');
  assert(inFrench.translation.language === 'fr' && inFrench.translation.transcript[0].text === 'Salut' && inFrench.translation.transcript[0] instanceof sdk.TranscriptSegment, 'getTranscript: translation');
  assert(inFrench.transcript.length > 0 && !('translation_error' in inFrench), 'getTranscript with translate_to: the transcript is still there');
  const notTranslated = await client.getTranscript({ video_url: 'https://twitter.com/u/status/1', translate_to: 'de' });
  assert(notTranslated.translation_error.error === 'insufficient_credits' && !('translation' in notTranslated), 'getTranscript: translation_error');

  const submitted = await client.submitTikTokProfileScrape({ profile_url: 'https://www.tiktok.com/@tiktok' });
  assert(submitted instanceof sdk.TikTokProfileScrapeSubmission, 'submitTikTokProfileScrape parses submission');
  assert(calls[calls.length - 1].url === '/tiktok/profile', 'submitTikTokProfileScrape path');

  const scrape = await client.getTikTokProfileScrape('task-1', { limit: 1, include_usage: true });
  assert(scrape instanceof sdk.TikTokProfileTask, 'getTikTokProfileScrape parses task');
  assert(calls[calls.length - 1].params.limit === 1, 'getTikTokProfileScrape query params');
  assert(calls[calls.length - 1].params.include_usage === 'true', 'getTikTokProfileScrape sends include_usage query param');
  assert(scrape.usage instanceof sdk.UsageBlock, 'getTikTokProfileScrape attaches usage on completed task');
  assert(scrape.usage.charge_for('standard_request').quantity === 2, 'getTikTokProfileScrape usage charge');

  const searchSubmitted = await client.submitTikTokSearch({ query: 'ai tools', parallel_search_slices: 2 });
  assert(searchSubmitted instanceof sdk.TikTokSearchSubmission, 'submitTikTokSearch parses submission');
  assert(calls[calls.length - 1].url === '/tiktok/search', 'submitTikTokSearch path');

  const search = await client.getTikTokSearch('search-1', { limit: 1, include_usage: true });
  assert(search instanceof sdk.TikTokSearchTask, 'getTikTokSearch parses task');
  assert(search.results[0] instanceof sdk.TikTokSearchResult, 'getTikTokSearch parses results');
  assert(calls[calls.length - 1].params.limit === 1, 'getTikTokSearch query params');
  assert(calls[calls.length - 1].params.include_usage === 'true', 'getTikTokSearch sends include_usage query param');
  assert(search.usage instanceof sdk.UsageBlock, 'getTikTokSearch attaches usage on completed task');
  assert(search.usage.charge_for('residential_request').quantity === 3, 'getTikTokSearch usage charge');

  const tweet = await client.getTweetStatement({ tweet_id: '123' });
  assert(tweet instanceof sdk.TweetStatement, 'getTweetStatement parses TweetStatement');
  assert(calls[calls.length - 2].url === '/tweet/statement/async', 'getTweetStatement submits to /tweet/statement/async');
  assert(calls[calls.length - 1].url === '/tweet/statement/tw-legacy', 'getTweetStatement polls /tweet/statement/{task_id}');

  const callsBefore = calls.length;
  const videoExtraction = await client.extractVideoData({
    video_url: 'https://example.com/video',
    schema: { type: 'object', properties: { topic: { type: 'string', description: 'Topic' } } },
    transcribe: false,
    include_usage: true,
  });
  const submitCall = calls[callsBefore];
  assert(submitCall.url === '/extract/async', 'extractVideoData submits to /extract/async');
  assert(calls[calls.length - 1].url === '/extract/ex-legacy', 'extractVideoData polls /extract/{task_id}');
  assert(videoExtraction.data.topic === 'testing', 'extractVideoData returns data from the async result');
  assert(
    videoExtraction.video_info instanceof sdk.VideoInfo && videoExtraction.video_info.title === 'Extracted video',
    'extractVideoData parses video_info from the async job'
  );
  assert(videoExtraction.usage instanceof sdk.UsageBlock, 'extractVideoData parses usage as UsageBlock');
  assert(
    videoExtraction.usage.analysis_tokens && videoExtraction.usage.analysis_tokens.total_tokens === 3,
    'extractVideoData usage.analysis_tokens from analysis_request charge'
  );
  assert(submitCall.data.transcribe === false, 'extractVideoData sends transcribe');
  assert(submitCall.data.include_usage === undefined, 'extractVideoData does not send include_usage on submit');
  assert(calls[calls.length - 1].params.include_usage === 'true', 'extractVideoData sends include_usage on the poll');

  const schemaPath = path.join(__dirname, 'tmp-extraction-schema.json');
  fs.writeFileSync(schemaPath, JSON.stringify({ type: 'object', properties: { topic: { type: 'string', description: 'Topic' } } }));
  try {
    const before = calls.length;
    const multipartExtraction = await client.extractVideoData({
      video_url: 'https://example.com/video',
      schemaFilePath: schemaPath,
      include_usage: true,
    });
    const multipartSubmit = calls[before];
    assert(multipartExtraction.data.topic === 'testing', 'extractVideoData multipart returns data');
    assert(multipartSubmit.url === '/extract/async', 'extractVideoData multipart submits to /extract/async');
    assert(typeof multipartSubmit.data.getHeaders === 'function', 'extractVideoData multipart sends FormData');
    assert(
      multipartSubmit.extraHeaders['content-type'].startsWith('multipart/form-data'),
      'extractVideoData multipart content type'
    );
  } finally {
    fs.unlinkSync(schemaPath);
  }

  const fileExtraction = await client.extractFileData({
    file_id: 'file-1',
    schema: { type: 'object', properties: { summary: { type: 'string', description: 'Summary' } } },
  });
  assert(fileExtraction.file_info instanceof sdk.FileInfo, 'extractFileData parses file_info');

  // searchYouTube with analyze: true hits /youtube/search, sends analyze: true,
  // forwards focus/max_results/include_usage, parses usage.
  const yts = await client.searchYouTube({
    query: 'react hooks',
    analyze: true,
    focus: 'popularity',
    max_results: 2,
    include_usage: true,
  });
  assert(calls[calls.length - 1].url === '/youtube/search', 'searchYouTube uses /youtube/search');
  assert(calls[calls.length - 1].data.analyze === true, 'searchYouTube with analyze: true sends analyze: true');
  assert(calls[calls.length - 1].data.max_results === 2, 'searchYouTube sends max_results');
  assert(calls[calls.length - 1].data.focus === 'popularity', 'searchYouTube sends focus');
  assert(calls[calls.length - 1].data.include_usage === true, 'searchYouTube sends include_usage in body');
  assert(yts.results[0] instanceof sdk.YouTubeAnalyzedVideo, 'searchYouTube parses results as YouTubeAnalyzedVideo');
  assert(yts.next_cursor === 'c-next' && yts.explanation === 'R1 answers the query.', 'searchYouTube with analyze: true: next_cursor and explanation');
  assert(yts.usage instanceof sdk.UsageBlock, 'searchYouTube parses usage as UsageBlock');
  assert(yts.usage.analysis_tokens.total_tokens === 1000, 'searchYouTube usage.analysis_tokens');

  // The filters of the search without analysis reach the API as given, with analyze: true.
  await client.searchYouTube({
    query: 'react hooks',
    analyze: true,
    upload_date: 'month',
    length: 'medium',
    purpose: 'explain',
  });
  {
    const sent = calls[calls.length - 1].data;
    assert(sent.analyze === true, 'searchYouTube with filters sends analyze: true');
    assert(sent.upload_date === 'month' && sent.length === 'medium', 'searchYouTube with analyze: true sends upload_date and length');
    assert(sent.purpose === 'explain', 'searchYouTube with analyze: true sends purpose');
  }

}

function formFieldNames(form) {
  // form-data keeps each part header as a string in _streams; pull out the field names.
  return form._streams
    .filter((part) => typeof part === 'string')
    .map((part) => (part.match(/name="([^"]+)"/) || [])[1])
    .filter(Boolean);
}

function formFieldValue(form, name) {
  // The value of a text field is the part that follows its header.
  const at = form._streams.findIndex((part) => typeof part === 'string' && part.includes(`name="${name}"`));
  return at === -1 ? undefined : form._streams[at + 1];
}

/**
 * Fake of the HTTP layer under the client: each "METHOD url" is answered with the given
 * [status, body] pairs in turn (the last one repeats), the way axios would, a 4xx or 5xx
 * rejecting with the response attached. The client's own request and error handling run for real.
 */
function makeHttpStub(client) {
  const calls = [];
  const answers = {};
  const respond = async (config) => {
    calls.push(config);
    const key = `${config.method} ${config.url}`;
    const queue = answers[key];
    if (!queue) throw new Error(`Unexpected request: ${key}`);
    const [status, body] = queue.length > 1 ? queue.shift() : queue[0];
    if (status >= 400) {
      throw { isAxiosError: true, message: `Request failed with status code ${status}`, response: { status, data: body } };
    }
    return { status, data: body };
  };
  client.client.request = respond;
  client.client.post = (url, data, config) => respond({ method: 'POST', url, data, ...config });
  return {
    calls,
    last: () => calls[calls.length - 1],
    on: (key, ...queue) => { answers[key] = queue; },
  };
}

/**
 * In-memory fake of the async job API. Each submitted task walks through `states`
 * (one entry per poll; the last one repeats). Records every request.
 */
function makeFakeApi(client) {
  const calls = [];
  const plans = {}; // task_id -> array of task snapshots (without task_id)
  let nextPlan = null;
  let seq = 0;
  const usageBlock = { charges: [{ service_type: 'transcription_hour', quantity: 0.5, credits: 5 }], total_credits: 5 };
  const pollCounts = {};

  const syncRoutes = ['/transcribe', '/watch', '/extract', '/extract/video', '/tweet/statement'];
  const submitRoutes = {
    '/transcribe/async': 'transcribe',
    '/watch/async': 'watch',
    '/extract/async': 'extract_video',
    '/tweet/statement/async': 'tweet_statement',
    '/tiktok/profile': 'tiktok_profile',
    '/tiktok/search': 'tiktok_search',
    '/tiktok/live/search': 'tiktok_live_search',
  };

  client.request = async (method, url, data, params, extraHeaders) => {
    calls.push({ method, url, data, params, extraHeaders });
    if (syncRoutes.includes(url)) throw new Error(`SDK must never call the synchronous endpoint ${url}`);
    if (url.startsWith('/analyze/')) throw new Error(`SDK must never call the removed endpoint ${url}`);
    if (url.startsWith('/extract/video') || /^\/file\/[^/]+\/scenes$/.test(url)) throw new Error(`SDK must call the current path, not the former ${url}`);

    if (method === 'POST' && submitRoutes[url]) {
      const job_type = submitRoutes[url];
      const task_id = `${job_type}-${++seq}`;
      plans[task_id] = nextPlan || [{ task_status: 'completed' }];
      nextPlan = null;
      const webhook_url = data && typeof data.webhook_url === 'string' && data.webhook_url ? data.webhook_url : null;
      const base = { task_id, task_status: 'processing', check_status_url: `/v1${url.replace('/async', '')}/${task_id}`, webhook_url };
      if (job_type === 'tiktok_profile') return { status: 'success', data: { ...base, profile_url: data.profile_url } };
      if (job_type === 'tiktok_search') return { status: 'success', data: { ...base, query: data.query, country: data.country || 'gb' } };
      if (job_type === 'tiktok_live_search') {
        return { status: 'success', data: { ...base, query: data.query, country: data.country || 'us', include_stream_urls: data.include_stream_urls !== false } };
      }
      return { status: 'success', data: { ...base, job_type } };
    }

    if (method === 'GET') {
      const task_id = url.split('/').pop();
      const plan = plans[task_id];
      if (!plan) throw new sdk.NotFoundError('Task not found', 404, 'task_not_found', 'Task not found');
      const n = (pollCounts[task_id] = (pollCounts[task_id] || 0) + 1);
      const snapshot = { task_id, ...plan[Math.min(n - 1, plan.length - 1)] };
      const withUsage = params && params.include_usage === 'true' && snapshot.task_status === 'completed';

      // TikTok pollers: paginate `videos` / `results` by cursor.
      if (snapshot.pages) {
        const pageIndex = params && params.cursor ? Number(params.cursor) : 0;
        const key = url.startsWith('/tiktok/profile') ? 'videos' : 'results';
        const page = snapshot.task_status === 'completed' ? snapshot.pages[pageIndex] : [];
        const items = params && params.limit === 1 ? page.slice(0, 1) : page;
        const hasNext = snapshot.task_status === 'completed' && pageIndex + 1 < snapshot.pages.length;
        const { pages, ...rest } = snapshot;
        return {
          status: 'success',
          data: {
            ...rest,
            [key]: items,
            pagination: { limit: params && params.limit, total_items: pages.flat().length, has_next: hasNext, next_cursor: hasNext ? String(pageIndex + 1) : null },
          },
          usage: withUsage ? usageBlock : undefined,
        };
      }
      // A plan state may carry its own `usage` block; it is served beside `data`, like the API does.
      const { usage: ownUsage, ...data } = snapshot;
      return { status: 'success', data, usage: withUsage ? ownUsage || usageBlock : undefined };
    }
    throw new Error(`Unexpected request: ${method} ${url}`);
  };

  return {
    calls,
    last: () => calls[calls.length - 1],
    plan: (states) => { nextPlan = states; },
    addTask: (task_id, states) => { plans[task_id] = states; },
    pollsOf: (task_id) => pollCounts[task_id] || 0,
  };
}

/** Replace timers + clock so poll delays are recorded and "elapse" instantly. */
async function withFakeClock(fn) {
  const realSetTimeout = global.setTimeout;
  const realNow = Date.now;
  let now = 1_000_000;
  const delays = [];
  global.setTimeout = (cb, ms, ...args) => { delays.push(ms); now += ms; return realSetTimeout(cb, 0, ...args); };
  Date.now = () => now;
  try {
    return await fn(delays);
  } finally {
    global.setTimeout = realSetTimeout;
    Date.now = realNow;
  }
}

const FAST = { intervalMs: 1, fastStart: false };

async function runOperationTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const api = makeFakeApi(client);
  const videoResult = {
    video_info: { title: 'Reel', url: 'https://www.instagram.com/reel/x/', duration: 1500 },
    transcript: [{ text: 'hello', start: 0, end: 1 }],
  };

  // ── transcribe: blocking one-liner ──
  api.plan([{ task_status: 'processing' }, { task_status: 'processing' }, { task_status: 'completed', result: videoResult }]);
  const tr = await client.transcribe('https://www.instagram.com/reel/x/', { ...FAST, include_usage: true });
  const trSubmit = api.calls.find((c) => c.url === '/transcribe/async');
  assert(trSubmit && trSubmit.method === 'POST', 'transcribe submits POST /transcribe/async');
  assert(trSubmit.data.video_url === 'https://www.instagram.com/reel/x/', 'transcribe(url) sends video_url');
  assert(trSubmit.data.include_usage === undefined, 'transcribe does not send include_usage on submit');
  assert(api.last().url === '/transcribe/transcribe-1', 'transcribe polls /transcribe/{task_id}');
  assert(api.last().params.include_usage === 'true', 'transcribe sends include_usage on the poll');
  assert(api.pollsOf('transcribe-1') === 3, 'transcribe polls until completed');
  assert(tr.video_info instanceof sdk.VideoInfo, 'transcribe result.video_info is VideoInfo');
  assert(tr.transcript[0] instanceof sdk.TranscriptSegment, 'transcribe result.transcript parsed');
  assert(tr.usage instanceof sdk.UsageBlock && tr.usage.total_credits === 5, 'transcribe result.usage');

  // Object input + webhook pass-through; polling still works.
  api.plan([{ task_status: 'completed', result: { carousel_info: { total_items: 2, video_count: 2 }, videos: [{ index: 1, status: 'success', transcript: 'one' }] } }]);
  const carousel = await client.transcribe(
    { video_url: 'https://www.instagram.com/p/abc/', all_videos: true, transcript_text: true, webhook_url: 'https://example.com/hook' },
    FAST
  );
  const carouselSubmit = api.calls.filter((c) => c.url === '/transcribe/async').pop();
  assert(carouselSubmit.data.webhook_url === 'https://example.com/hook', 'transcribe passes webhook_url through');
  assert(carouselSubmit.data.all_videos === true && carouselSubmit.data.transcript_text === true, 'transcribe passes options through');
  assert(carousel.carousel_info instanceof sdk.CarouselInfo, 'transcribe carousel result parsed (polling works with a webhook set)');
  assert(carousel.videos[0] instanceof sdk.CarouselVideoResult, 'transcribe carousel videos parsed');
  assert(carousel.usage === undefined, 'transcribe result has no usage unless requested');

  // ── transcribe.submit: non-blocking handle ──
  api.plan([{ task_status: 'processing' }, { task_status: 'completed', result: videoResult }]);
  const beforeSubmit = api.calls.length;
  const job = await client.transcribe.submit({ video_url: 'https://x.com/v', webhook_url: 'https://example.com/hook' });
  assert(api.calls.length === beforeSubmit + 1, 'submit makes exactly one request');
  assert(job instanceof sdk.Job, 'submit returns a Job');
  assert(job.task_id === 'transcribe-3' && job.job_type === 'transcribe', 'Job.task_id / job_type');
  assert(job.webhook_url === 'https://example.com/hook', 'Job.webhook_url echoes the submit response');
  assert(job.check_status_url === '/v1/transcribe/transcribe-3', 'Job.check_status_url');
  assert((await job.status()) === 'processing', 'Job.status() polls once and returns task_status');
  assert(job.task.task_status === 'processing', 'Job.task holds the latest snapshot');
  const jobResult = await job.result(FAST);
  assert(jobResult.video_info instanceof sdk.VideoInfo, 'Job.result() resolves to the parsed result');
  assert((await job.status()) === 'completed', 'Job.status() after completion');
  const again = await job.result(FAST);
  assert(again.video_info.title === 'Reel', 'Job.result() can be read again (results are not consumed)');

  // ── many at once ──
  const urls = ['https://x.com/1', 'https://x.com/2', 'https://x.com/3'];
  const jobs = [];
  for (const u of urls) {
    api.plan([{ task_status: 'processing' }, { task_status: 'completed', result: { video_info: { title: u }, transcript: 't' } }]);
    jobs.push(await client.transcribe.submit(u));
  }
  const all = await Promise.all(jobs.map((j) => j.result(FAST)));
  assert(all.map((r) => r.video_info.title).join(',') === urls.join(','), 'several jobs run concurrently via submit() + result()');

  // ── resume by task_id ──
  api.addTask('saved-task', [{ task_status: 'completed', result: videoResult }]);
  const beforeResume = api.calls.length;
  const resumed = client.transcribe.resume('saved-task', { include_usage: true });
  assert(api.calls.length === beforeResume, 'resume() makes no request');
  assert(resumed instanceof sdk.Job && resumed.task_id === 'saved-task', 'resume() returns a Job for the task_id');
  const resumedResult = await resumed.result(FAST);
  assert(resumedResult.video_info instanceof sdk.VideoInfo && resumedResult.usage instanceof sdk.UsageBlock, 'resumed Job.result() with usage');

  // ── wait loop keeps going on any non-terminal status ──
  api.plan([{ task_status: 'queued' }, { task_status: 'starting' }, { task_status: 'completed', result: videoResult }]);
  await client.transcribe('https://x.com/q', FAST);
  assert(api.pollsOf(`transcribe-${urls.length + 4}`) === 3, 'wait loop polls through unknown non-terminal statuses');

  // ── legacy transcribeVideo is async-backed ──
  api.plan([{ task_status: 'completed', result: videoResult }]);
  const legacy = await client.transcribeVideo({ video_url: 'https://x.com/v', include_usage: true }, FAST);
  const legacySubmit = api.calls.filter((c) => c.url === '/transcribe/async').pop();
  assert(legacySubmit.data.video_url === 'https://x.com/v' && legacySubmit.data.include_usage === undefined, 'transcribeVideo submits to /transcribe/async');
  assert(legacy.usage instanceof sdk.UsageBlock, 'transcribeVideo include_usage is read from the poll');

  // ── extractVideo (JSON) ──
  api.plan([{ task_status: 'processing' }, { task_status: 'completed', result: { topic: 'Never Gonna Give You Up' }, video_info: { title: 'Rick Astley', duration: 212 } }]);
  const ex = await client.extractVideo(
    { video_url: 'https://youtu.be/x', schema: { type: 'object', properties: { topic: { type: 'string', description: 'Topic' } } }, transcribe: false, webhook_url: '' },
    { ...FAST, include_usage: true }
  );
  const exSubmit = api.calls.filter((c) => c.url === '/extract/async').pop();
  assert(exSubmit.data.schema.properties.topic.type === 'string', 'extractVideo sends schema');
  assert(exSubmit.data.transcribe === false, 'extractVideo sends transcribe');
  assert(exSubmit.data.webhook_url === '', 'extractVideo passes empty webhook_url (opt-out) through');
  assert(ex.data.topic === 'Never Gonna Give You Up', 'extractVideo result.data is the extracted object');
  assert(ex.usage instanceof sdk.UsageBlock, 'extractVideo result.usage');
  assert(ex.video_info instanceof sdk.VideoInfo && ex.video_info.duration === 212, 'extractVideo result.video_info parsed as VideoInfo');
  assert(ex.schema === undefined, 'extractVideo result has no schema when one was sent');
  const exPolls = api.calls.filter((c) => c.method === 'GET' && c.url.startsWith('/extract/'));
  assert(exPolls.length === 2 && exPolls.every((c) => /^\/extract\/extract_video-\d+$/.test(c.url)), 'extractVideo polls /extract/{task_id}', exPolls.map((c) => c.url).join(','));
  const resumedExtract = client.extractVideo.resume('saved-extract');
  assert(resumedExtract.job_type === 'extract_video', 'extractVideo.resume() job_type is extract_video');
  await resumedExtract.refresh().catch(() => undefined);
  assert(api.last().method === 'GET' && api.last().url === '/extract/saved-extract', 'extractVideo.resume() polls /extract/{task_id}', api.last().url);

  // ── extractVideo with what_to_extract alone: the schema written comes back ──
  const written = { type: 'object', required: ['brand'], properties: { brand: { type: 'string', description: 'Brand shown' } } };
  api.plan([{ task_status: 'completed', result: { brand: 'Nike' }, schema: written }]);
  const fromText = await client.extractVideo({ video_url: 'https://youtu.be/x', what_to_extract: 'the brand shown' }, FAST);
  const textSubmit = api.calls.filter((c) => c.url === '/extract/async').pop();
  assert(textSubmit.data.schema === undefined, 'extractVideo with what_to_extract alone sends no schema');
  assert(textSubmit.data.what_to_extract === 'the brand shown', 'extractVideo sends what_to_extract');
  assert(fromText.data.brand === 'Nike', 'extractVideo with what_to_extract alone returns the data');
  assert(JSON.stringify(fromText.schema) === JSON.stringify(written), 'extractVideo returns the schema written');
  for (const bad of [
    { video_url: 'https://youtu.be/x' },
    { video_url: 'https://youtu.be/x', what_to_extract: '   ' },
    { video_url: 'https://youtu.be/x', schema: written, schemaFilePath: 'x.json' },
  ]) {
    const refused = await client.extractVideo(bad, FAST).catch((err) => err);
    assert(refused instanceof Error && /schema/.test(refused.message), `extractVideo refuses ${JSON.stringify(Object.keys(bad))} before sending`);
  }

  // ── extractVideo (multipart schema file) ──
  const schemaPath = path.join(__dirname, 'tmp-async-extraction-schema.yaml');
  fs.writeFileSync(schemaPath, 'type: object\nproperties:\n  topic:\n    type: string\n    description: Topic\n');
  try {
    api.plan([{ task_status: 'completed', result: { topic: 'x' } }]);
    const exJob = await client.extractVideo.submit({
      video_url: 'https://youtu.be/x',
      schemaFilePath: schemaPath,
      transcribe: false,
      webhook_url: 'https://example.com/hook',
    });
    const form = api.last().data;
    assert(api.last().url === '/extract/async', 'extractVideo multipart submits to /extract/async');
    assert(exJob.job_type === 'extract_video' && exJob.check_status_url === `/v1/extract/${exJob.task_id}`, 'extractVideo Job.check_status_url is /v1/extract/{task_id}', exJob.check_status_url);
    assert(typeof form.getHeaders === 'function', 'extractVideo multipart sends FormData');
    assert(api.last().extraHeaders['content-type'].startsWith('multipart/form-data'), 'extractVideo multipart content type');
    const names = formFieldNames(form);
    for (const field of ['video_url', 'schema', 'transcribe', 'webhook_url']) {
      assert(names.includes(field), `extractVideo multipart has ${field} field`);
    }
    assert(!names.includes('what_to_extract'), 'extractVideo multipart omits undefined fields');
    const exJobResult = await exJob.result(FAST);
    assert(exJobResult.data.topic === 'x', 'extractVideo multipart job result');
    assert(exJobResult.video_info === undefined, 'extractVideo result without video_info (older server) leaves it undefined');
  } finally {
    fs.unlinkSync(schemaPath);
  }

  // ── tweetStatement ──
  api.plan([{ task_status: 'processing' }, { task_status: 'completed', result: { final_statement: 'A claim', claim_type: 'opinion' } }]);
  const tw = await client.tweetStatement('1234567890', { ...FAST, include_usage: true });
  const twSubmit = api.calls.filter((c) => c.url === '/tweet/statement/async').pop();
  assert(twSubmit.data.tweet_id === '1234567890', 'tweetStatement(id) sends tweet_id');
  assert(tw instanceof sdk.TweetStatement && tw.claim_type === 'opinion', 'tweetStatement result is TweetStatement');
  assert(tw.usage instanceof sdk.UsageBlock, 'tweetStatement result.usage');

  api.plan([{ task_status: 'completed', result: { final_statement: 'Legacy' } }]);
  const legacyTweet = await client.getTweetStatement({ tweet_id: '1', webhook_url: 'https://example.com/hook' }, FAST);
  assert(legacyTweet.final_statement === 'Legacy', 'getTweetStatement is async-backed');
  assert(api.calls.filter((c) => c.url === '/tweet/statement/async').pop().data.webhook_url === 'https://example.com/hook', 'getTweetStatement passes webhook_url through');

  // ── extraction from the picture alone, and why a transcript is empty ──
  {
    api.plan([{ task_status: 'completed', result: { topic: 'x' } }]);
    await client.extractVideoData({
      video_url: 'https://x.com/v', what_to_extract: 'the topic', include_scenes: true, include_transcript: false,
    }, FAST);
    const pictureOnly = api.calls.filter((c) => c.url === '/extract/async').pop();
    assert(pictureOnly.data.include_transcript === false && pictureOnly.data.include_scenes === true, 'extractVideoData sends include_transcript: false');

    const why = { error: 'transcript_not_available', message: 'No speech was found in this video.' };
    api.plan([{ task_status: 'completed', result: { video_info: { title: 'T' }, transcript: [], transcript_error: why } }]);
    const silent = await client.transcribe('https://x.com/v', FAST);
    assert(Array.isArray(silent.transcript) && silent.transcript.length === 0 && silent.transcript_error.error === 'transcript_not_available', 'transcribe: transcript_error when the transcript is empty');
    api.plan([{ task_status: 'completed', result: { video_info: { title: 'T' }, transcript: [{ text: 'Hi', start: 0, end: 1 }] } }]);
    const spoken = await client.transcribe('https://x.com/v', FAST);
    assert(!('transcript_error' in spoken), 'transcribe: no transcript_error when there are words');
    const item = sdk.CarouselVideoResult.fromJSON({ index: 1, status: 'success', transcript: [], transcript_error: why });
    assert(item.transcript_error.message === why.message, 'CarouselVideoResult.transcript_error');
    assert(sdk.CarouselVideoResult.fromJSON({ index: 1, transcript: [] }).transcript_error === undefined, 'CarouselVideoResult without transcript_error');
  }

  // ── include_speakers: sent only when given, the labels and speakers_error exposed ──
  {
    const video_url = 'https://x.com/v';
    const video_info = { title: 'Interview' };
    const plain = [{ text: 'Who is with us?', start: 0, end: 1.5 }, { text: 'Hi.', start: 1.6, end: 2 }];
    const labelled = [{ ...plain[0], speaker: 'A' }, { ...plain[1], speaker: 'B' }];
    const speakers_error = {
      error: 'speakers_not_available',
      message: 'The speakers of this video could not be told apart. The transcript is returned without speaker labels.',
    };
    const plan = (result) => api.plan([{ task_status: 'completed', result }]);
    // The body as it leaves: JSON drops an undefined key.
    const sent = () => JSON.stringify(api.calls.filter((c) => c.url === '/transcribe/async').pop().data);
    const ways = {
      'transcribe()': (input) => client.transcribe(input, FAST),
      'transcribe.submit()': async (input) => (await client.transcribe.submit(input)).result(FAST),
      'transcribeVideo()': (input) => client.transcribeVideo(input, FAST),
    };

    for (const [name, run] of Object.entries(ways)) {
      for (const include_speakers of [true, false]) {
        plan({ video_info, transcript: labelled });
        await run({ video_url, include_speakers });
        assert(sent() === JSON.stringify({ video_url, include_speakers }), `${name} sends include_speakers: ${include_speakers}`);
      }
      for (const input of [{ video_url }, { video_url, include_speakers: undefined }]) {
        plan({ video_info, transcript: plain });
        await run(input);
        assert(sent() === JSON.stringify({ video_url }), `${name} does not send include_speakers when it is ${'include_speakers' in input ? 'undefined' : 'left out'}`);
      }

      plan({ video_info, transcript: labelled });
      const told = await run({ video_url, include_speakers: true });
      assert(told.transcript.map((s) => `${s.speaker}: ${s.text}`).join('|') === 'A: Who is with us?|B: Hi.', `${name}: each segment has its speaker`);
      assert(!('speakers_error' in told), `${name}: no speakers_error when the speakers were told apart`);

      plan({ video_info, transcript: plain, speakers_error });
      const untold = await run({ video_url, include_speakers: true });
      assert(untold.speakers_error.error === 'speakers_not_available' && untold.speakers_error.message === speakers_error.message, `${name}: speakers_error`);
      assert(untold.transcript.length === 2 && untold.transcript.every((s) => !('speaker' in s)), `${name}: with speakers_error, the transcript has no labels`);

      plan({ video_info, transcript: plain });
      const without = await run({ video_url });
      assert(!('speakers_error' in without) && JSON.stringify(without.transcript) === JSON.stringify(plain), `${name}: without the option, the result is what it was`);
    }

    plan({ video_info, transcript: 'A: Who is with us?\nB: Hi.' });
    const text = await client.transcribe({ video_url, transcript_text: true, include_speakers: true }, FAST);
    assert(text.transcript === 'A: Who is with us?\nB: Hi.', 'transcribe: with transcript_text, one line per speaker turn');

    plan({
      carousel_info: { video_count: 2 },
      videos: [
        { index: 1, status: 'success', transcript: labelled },
        { index: 2, status: 'success', transcript: plain, speakers_error },
      ],
    });
    const { videos } = await client.transcribe({ video_url, all_videos: true, include_speakers: true }, FAST);
    assert(sent() === JSON.stringify({ video_url, all_videos: true, include_speakers: true }), 'transcribe sends include_speakers with all_videos');
    assert(videos[0].transcript.map((s) => s.speaker).join() === 'A,B' && !('speakers_error' in videos[0]), 'CarouselVideoResult: the labels of a video');
    assert(videos[1].speakers_error.error === 'speakers_not_available' && videos[1].transcript.every((s) => !('speaker' in s)), 'CarouselVideoResult.speakers_error');
  }

  // ── translate_to: sent only when given, translation and translation_error exposed ──
  {
    const video_url = 'https://x.com/v';
    const video_info = { title: 'Interview' };
    const english = [{ text: 'Who is with us?', start: 0, end: 1.5, speaker: 'A' }, { text: 'Hi.', start: 1.6, end: 2, speaker: 'B' }];
    const french = [{ ...english[0], text: 'Qui est avec nous ?' }, { ...english[1], text: 'Salut.' }];
    const translation = { language: 'fr', source_language: 'en', transcript: french };
    const translation_error = {
      error: 'translation_not_available',
      message: 'The transcript could not be translated this time. It is returned in its own language.',
    };
    const plan = (result) => api.plan([{ task_status: 'completed', result }]);
    const sent = () => JSON.stringify(api.calls.filter((c) => c.url === '/transcribe/async').pop().data);
    const ways = {
      'transcribe()': (input) => client.transcribe(input, FAST),
      'transcribe.submit()': async (input) => (await client.transcribe.submit(input)).result(FAST),
      'transcribeVideo()': (input) => client.transcribeVideo(input, FAST),
    };

    for (const [name, run] of Object.entries(ways)) {
      plan({ video_info, transcript: english, translation });
      const told = await run({ video_url, include_speakers: true, translate_to: 'fr' });
      assert(sent() === JSON.stringify({ video_url, include_speakers: true, translate_to: 'fr' }), `${name} sends translate_to`, sent());
      assert(told.transcript[1].text === 'Hi.' && told.translation.transcript[1].text === 'Salut.', `${name}: the translation beside the transcript`);
      assert(told.translation.transcript[0] instanceof sdk.TranscriptSegment && JSON.stringify(told.translation) === JSON.stringify(translation), `${name}: the translation has the times and the speakers`);
      assert(!('translation_error' in told), `${name}: no translation_error when it was translated`);

      plan({ video_info, transcript: english, translation_error });
      const untold = await run({ video_url, translate_to: 'fr' });
      assert(JSON.stringify(untold.translation_error) === JSON.stringify(translation_error) && !('translation' in untold), `${name}: translation_error`);
      assert(untold.transcript.length === 2, `${name}: with translation_error, the transcript is returned`);

      for (const input of [{ video_url }, { video_url, translate_to: undefined }]) {
        plan({ video_info, transcript: english });
        const without = await run(input);
        assert(sent() === JSON.stringify({ video_url }), `${name} does not send translate_to when it is ${'translate_to' in input ? 'undefined' : 'left out'}`);
        assert(!('translation' in without) && !('translation_error' in without), `${name}: without the option, the result is what it was`);
      }
    }

    plan({ video_info, transcript: 'Hi.', translation: { language: 'fr', source_language: null, transcript: 'Salut.' } });
    const text = await client.transcribe({ video_url, transcript_text: true, translate_to: 'fr' }, FAST);
    assert(text.transcript === 'Hi.' && text.translation.transcript === 'Salut.' && text.translation.source_language === null, 'transcribe: with transcript_text, both are one text');

    plan({
      carousel_info: { video_count: 2 },
      videos: [
        { index: 1, status: 'success', transcript: english, translation },
        { index: 2, status: 'success', transcript: english, translation_error },
      ],
    });
    const { videos } = await client.transcribe({ video_url, all_videos: true, translate_to: 'fr' }, FAST);
    assert(videos[0].translation.transcript[1].text === 'Salut.' && !('translation_error' in videos[0]), 'CarouselVideoResult.translation');
    assert(videos[1].translation_error.error === 'translation_not_available' && !('translation' in videos[1]), 'CarouselVideoResult.translation_error');
  }

  // ── tweetStatement with include_scenes: sent only when true ──
  {
    const tweetSubmits = () => api.calls.filter((c) => c.url === '/tweet/statement/async');
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const scenesResult = { final_statement: 'The video shows the price on a label.', claim_type: 'factual_claim', frames_analyzed: 23 };

    assert(!('include_scenes' in tweetSubmits()[0].data), 'tweetStatement(id) leaves include_scenes to the API default');

    // Blocking call, include_scenes: true.
    api.plan([{ task_status: 'processing' }, { task_status: 'completed', result: scenesResult }]);
    const withScenes = await client.tweetStatement({ tweet_id: '42', include_scenes: true }, FAST);
    assert(same(tweetSubmits().pop().data, { tweet_id: '42', include_scenes: true }), 'tweetStatement sends include_scenes: true', JSON.stringify(tweetSubmits().pop().data));
    assert(withScenes instanceof sdk.TweetStatement && withScenes.frames_analyzed === 23, 'tweetStatement with include_scenes: result.frames_analyzed');
    assert(withScenes.scenes_error === undefined, 'tweetStatement with include_scenes: no scenes_error when the picture was read');

    // Blocking call, include_scenes: false is not sent.
    api.plan([{ task_status: 'completed', result: { final_statement: 'A claim' } }]);
    const withoutScenes = await client.tweetStatement({ tweet_id: '43', include_scenes: false }, FAST);
    assert(same(tweetSubmits().pop().data, { tweet_id: '43' }), 'tweetStatement leaves include_scenes: false out of the body', JSON.stringify(tweetSubmits().pop().data));
    assert(withoutScenes.frames_analyzed === undefined, 'tweetStatement without include_scenes: no frames_analyzed');

    // .submit, include_scenes: true, with the other options passed through.
    api.plan([{ task_status: 'completed', result: { ...scenesResult, frames_analyzed: 0, scenes_error: { error: 'frames_not_available', message: 'This video has no picture we can read.' } } }]);
    const tweetJob = await client.tweetStatement.submit({ tweet_id: '44', include_scenes: true, webhook_url: 'https://example.com/hook' });
    assert(
      same(tweetSubmits().pop().data, { tweet_id: '44', webhook_url: 'https://example.com/hook', include_scenes: true }),
      'tweetStatement.submit sends include_scenes: true and webhook_url',
      JSON.stringify(tweetSubmits().pop().data)
    );
    assert(tweetJob instanceof sdk.Job && tweetJob.job_type === 'tweet_statement', 'tweetStatement.submit returns a Job (job_type tweet_statement)');
    const noPicture = await tweetJob.result(FAST);
    assert(noPicture.scenes_error.error === 'frames_not_available' && noPicture.frames_analyzed === 0, 'tweetStatement.submit result: scenes_error when a video\'s picture could not be read');

    // .submit, include_scenes: false is not sent.
    api.plan([{ task_status: 'completed', result: { final_statement: 'A claim' } }]);
    await client.tweetStatement.submit({ tweet_id: '45', include_scenes: false });
    assert(same(tweetSubmits().pop().data, { tweet_id: '45' }), 'tweetStatement.submit leaves include_scenes: false out of the body', JSON.stringify(tweetSubmits().pop().data));

    // getTweetStatement takes include_scenes the same way.
    api.plan([{ task_status: 'completed', result: scenesResult }]);
    const viaPayload = await client.getTweetStatement({ tweet_id: '46', include_scenes: true }, FAST);
    assert(same(tweetSubmits().pop().data, { tweet_id: '46', include_scenes: true }) && viaPayload.frames_analyzed === 23, 'getTweetStatement sends include_scenes: true');
    api.plan([{ task_status: 'completed', result: { final_statement: 'A claim' } }]);
    await client.getTweetStatement({ tweet_id: '47', include_scenes: false }, FAST);
    assert(same(tweetSubmits().pop().data, { tweet_id: '47' }), 'getTweetStatement leaves include_scenes: false out of the body');

    assert(tweetSubmits().every((c) => c.data.include_usage === undefined), 'tweetStatement never sends include_usage on submit');
  }

  // ── tiktokProfile: collects every page ──
  const video = (id) => ({ id, url: `https://www.tiktok.com/@a/video/${id}`, published_at: '2026-01-01T00:00:00Z', views: 10.7 });
  const profilePages = [[video('1'), video('2')], [video('3')], [video('4'), video('5')]];
  api.plan([{ task_status: 'processing', pages: profilePages }, { task_status: 'completed', pages: profilePages, stats: { videos_matched: 5 } }]);
  const profile = await client.tiktokProfile('https://www.tiktok.com/@a', { ...FAST, include_usage: true });
  const profileSubmit = api.calls.filter((c) => c.url === '/tiktok/profile').pop();
  assert(profileSubmit.data.profile_url === 'https://www.tiktok.com/@a', 'tiktokProfile(url) sends profile_url');
  const statusPolls = api.calls.filter((c) => c.method === 'GET' && c.url.startsWith('/tiktok/profile/') && c.params.limit === 1);
  assert(statusPolls.length === 2, 'tiktokProfile status polls request a single item');
  assert(profile instanceof sdk.TikTokProfileTask, 'tiktokProfile result is TikTokProfileTask');
  assert(profile.videos.length === 5 && profile.videos.map((v) => v.id).join('') === '12345', 'tiktokProfile collects videos from every page');
  assert(profile.videos[0] instanceof sdk.TikTokVideo && profile.videos[0].views === 10, 'tiktokProfile videos parsed');
  assert(profile.pagination.has_next === false && profile.pagination.next_cursor === null, 'tiktokProfile pagination reflects the merged result');
  assert(profile.usage instanceof sdk.UsageBlock, 'tiktokProfile result.usage');
  const pageCalls = api.calls.filter((c) => c.method === 'GET' && c.url.startsWith('/tiktok/profile/') && c.params.limit === 500);
  assert(pageCalls.length === 3, 'tiktokProfile fetches each page once');
  assert(pageCalls[0].params.include_usage === 'true' && pageCalls[1].params.include_usage === undefined, 'tiktokProfile asks for usage on the first page only');

  api.plan([{ task_status: 'completed', pages: [[video('9')]] }]);
  const profileJob = await client.tiktokProfile.submit({ profile_url: 'https://www.tiktok.com/@b', max_posts: 1, webhook_url: 'https://example.com/hook' });
  assert(profileJob.job_type === 'tiktok_profile' && profileJob.webhook_url === 'https://example.com/hook', 'tiktokProfile.submit returns a Job with webhook_url');
  assert((await profileJob.status()) === 'completed', 'tiktokProfile Job.status()');
  assert((await profileJob.result(FAST)).videos[0].id === '9', 'tiktokProfile Job.result()');

  // ── tiktokSearch ──
  const result = (id) => ({ id, url: `https://www.tiktok.com/@c/video/${id}` });
  api.plan([{ task_status: 'completed', pages: [[result('a')], [result('b')]] }]);
  const search = await client.tiktokSearch(
    { query: 'ai tools', sort_by: 'newest', published_within: 'this_week', webhook_url: 'https://example.com/hook' },
    FAST
  );
  const searchSubmit = api.calls.filter((c) => c.url === '/tiktok/search').pop();
  assert(searchSubmit.data.sort_by === 'newest' && searchSubmit.data.published_within === 'this_week', 'tiktokSearch passes options through');
  assert(searchSubmit.data.webhook_url === 'https://example.com/hook', 'tiktokSearch passes webhook_url through');
  assert(search instanceof sdk.TikTokSearchTask && search.results.map((r) => r.id).join('') === 'ab', 'tiktokSearch collects results from every page');

  api.plan([{ task_status: 'completed', pages: [[result('z')]] }]);
  const bareSearch = await client.tiktokSearch('cats', FAST);
  assert(api.calls.filter((c) => c.url === '/tiktok/search').pop().data.query === 'cats', 'tiktokSearch(query) sends query');
  assert(bareSearch.results[0] instanceof sdk.TikTokSearchResult, 'tiktokSearch results parsed');

  // ── tiktokLiveSearch ──
  const room = (id) => ({ id, url: `https://www.tiktok.com/@u${id}/live`, stats: { viewers: 10 },
    stream_urls: { default_quality: 'hd', flv: { hd: `https://x/${id}_hd.flv` }, hls: {}, audio_only: null, expires_at: null } });
  api.plan([{ task_status: 'processing', pages: [[room('a')], [room('b')]] }, { task_status: 'completed', pages: [[room('a')], [room('b')]], country: 'gb' }]);
  const live = await client.tiktokLiveSearch({ query: 'music', country: 'gb', max_results: 20 }, { ...FAST, include_usage: true });
  const liveSubmit = api.calls.filter((c) => c.url === '/tiktok/live/search').pop();
  assert(liveSubmit.method === 'POST' && liveSubmit.data.country === 'gb' && liveSubmit.data.max_results === 20, 'tiktokLiveSearch passes options through');
  assert(!('include_stream_urls' in liveSubmit.data), 'tiktokLiveSearch leaves include_stream_urls to the API default');
  assert(live instanceof sdk.TikTokLiveSearchTask && live.results.map((x) => x.id).join('') === 'ab', 'tiktokLiveSearch collects rooms from every page');
  assert(live.results[0] instanceof sdk.TikTokLiveRoom && live.results[0].stream_urls.flv.hd === 'https://x/a_hd.flv', 'tiktokLiveSearch rooms parsed');
  assert(live.usage instanceof sdk.UsageBlock, 'tiktokLiveSearch result.usage');
  const livePolls = api.calls.filter((c) => c.method === 'GET' && c.url.startsWith('/tiktok/live/search/'));
  assert(livePolls.length > 0 && livePolls.every((c) => c.url.startsWith('/tiktok/live/search/tiktok_live_search-')), 'tiktokLiveSearch polls /tiktok/live/search/{task_id}');

  api.plan([{ task_status: 'completed', pages: [[room('z')]] }]);
  const liveJob = await client.tiktokLiveSearch.submit({ query: 'gaming', include_stream_urls: false, webhook_url: 'https://example.com/hook' });
  assert(liveJob.job_type === 'tiktok_live_search' && liveJob.webhook_url === 'https://example.com/hook', 'tiktokLiveSearch.submit returns a Job with webhook_url');
  assert(api.calls.filter((c) => c.url === '/tiktok/live/search').pop().data.include_stream_urls === false, 'tiktokLiveSearch sends include_stream_urls: false');
  assert((await client.tiktokLiveSearch.resume(liveJob.task_id).result(FAST)).results[0].id === 'z', 'tiktokLiveSearch.resume(task_id).result()');

  api.plan([{ task_status: 'completed', pages: [[room('q')]] }]);
  await client.tiktokLiveSearch('cooking', FAST);
  assert(api.calls.filter((c) => c.url === '/tiktok/live/search').pop().data.query === 'cooking', 'tiktokLiveSearch(query) sends query');

  // ── tiktokSearch country ──
  api.plan([{ task_status: 'completed', pages: [[result('fr1')]], country: 'fr' }]);
  const frSearch = await client.tiktokSearch({ query: 'football', country: 'fr' }, FAST);
  assert(api.calls.filter((c) => c.url === '/tiktok/search').pop().data.country === 'fr', 'tiktokSearch passes country through');
  assert(frSearch.country === 'fr', 'tiktokSearch result.country');
}

async function runWatchTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const api = makeFakeApi(client);
  const url = 'https://www.tiktok.com/@nasa/video/7300000000000000000';
  const hook = 'https://example.com/hooks/vidnavigator';
  const scenes = [
    { start: 0, end: 4, description: 'A presenter stands in front of a world map and points at Europe.', on_screen_text: 'BREAKING NEWS' },
    { start: 4, end: 12.5, description: 'Aerial view of a harbour at dusk.', on_screen_text: '' },
  ];
  const watched = {
    video_info: { title: 'Evening news', duration: 12.5, url },
    transcript: [{ text: 'Good evening.', start: 0.4, end: 1.6 }],
    scenes,
    frames_analyzed: 9,
  };
  // The credit amounts are placeholders: the tests read the quantities.
  const usage = {
    charges: [
      { service_type: 'standard_request', quantity: 1, credits: 1 },
      // 12.5 s of video: one started minute, in hours.
      { service_type: 'watch_hour', quantity: 0.0167, credits: 1 },
    ],
    total_credits: 2,
  };
  const submits = () => api.calls.filter((c) => c.url === '/watch/async');
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // ── watch: blocking one-liner ──
  api.plan([{ task_status: 'processing' }, { task_status: 'completed', result: watched, usage }]);
  const res = await client.watch(url, { ...FAST, include_usage: true });
  assert(submits().length === 1 && submits()[0].method === 'POST', 'watch submits POST /watch/async');
  assert(same(submits()[0].data, { video_url: url }), 'watch(url) sends video_url only', JSON.stringify(submits()[0].data));
  assert(api.last().method === 'GET' && api.last().url === '/watch/watch-1', 'watch polls GET /watch/{task_id}');
  assert(api.last().params.include_usage === 'true', 'watch sends include_usage on the poll');
  assert(api.pollsOf('watch-1') === 2, 'watch polls until completed');
  assert(res instanceof sdk.WatchResult, 'watch result is a WatchResult');
  assert(res.video_info instanceof sdk.VideoInfo && res.video_info.title === 'Evening news', 'watch result.video_info is VideoInfo');
  assert(res.transcript[0] instanceof sdk.TranscriptSegment && res.transcript[0].text === 'Good evening.', 'watch result.transcript parsed');
  assert(res.transcript_error === undefined, 'watch result has no transcript_error when there is a transcript');
  assert(res.scenes.length === 2 && res.scenes.every((s) => s instanceof sdk.VideoScene), 'watch result.scenes are VideoScene');
  assert(res.scenes.map((s) => `${s.start}-${s.end}`).join(',') === '0-4,4-12.5', 'watch scenes keep start / end');
  assert(res.scenes[0].on_screen_text === 'BREAKING NEWS' && res.scenes[1].on_screen_text === '', 'watch scenes on_screen_text');
  assert(res.frames_analyzed === 9, 'watch result.frames_analyzed');
  assert(res.usage instanceof sdk.UsageBlock && res.usage.total_credits === 2, 'watch result.usage');
  assert(res.usage.charge_for('watch_hour').quantity === 0.0167, 'watch usage has the watch_hour charge');
  assert(res.usage.charge_for('frame_analysis') === undefined, 'watch usage has no frame_analysis charge');

  // ── every option is passed through; .submit returns a handle ──
  api.plan([{ task_status: 'processing' }, { task_status: 'completed', result: { video_info: { title: 'T' }, scenes, frames_analyzed: 4 } }]);
  const before = api.calls.length;
  const job = await client.watch.submit({
    video_url: url, include_transcript: false, transcript_text: true, webhook_url: hook,
  });
  assert(api.calls.length === before + 1, 'watch.submit makes exactly one request');
  assert(
    same(api.last().data, { video_url: url, include_transcript: false, transcript_text: true, webhook_url: hook }),
    'watch.submit passes include_transcript / transcript_text / webhook_url through',
    JSON.stringify(api.last().data)
  );
  assert(job instanceof sdk.Job && job.job_type === 'watch' && job.task_id === 'watch-2', 'watch.submit returns a Job (job_type watch)');
  assert(job.check_status_url === '/v1/watch/watch-2', 'watch Job.check_status_url');
  assert(job.webhook_url === hook, 'watch Job.webhook_url echoes the submit response');
  const snapshot = await job.refresh();
  assert(snapshot instanceof sdk.AsyncJob && snapshot.task_status === 'processing' && snapshot.result === null, 'watch Job.refresh() returns the task, without a result while processing');
  assert(api.last().params === undefined, 'watch polls send no include_usage unless requested');
  const scenesOnly = await job.result(FAST);
  assert(scenesOnly.transcript === undefined, 'watch with include_transcript: false has no transcript');
  assert(scenesOnly.scenes.length === 2 && scenesOnly.frames_analyzed === 4, 'watch with include_transcript: false returns the scenes');
  assert(scenesOnly.usage === undefined, 'watch result has no usage unless requested');
  const done = await job.wait(FAST);
  assert(done.task_status === 'completed' && done.result instanceof sdk.WatchResult, 'watch Job.wait() returns the completed task with a WatchResult');

  // An empty webhook_url (opt out of the account default) reaches the API.
  api.plan([{ task_status: 'completed', result: watched }]);
  await client.watch.submit({ video_url: url, webhook_url: '' });
  assert(api.last().data.webhook_url === '', 'watch passes an empty webhook_url through');

  // ── resume by task_id ──
  api.addTask('saved-watch', [{ task_status: 'completed', result: watched, usage }]);
  const beforeResume = api.calls.length;
  const resumed = client.watch.resume('saved-watch', { include_usage: true });
  assert(api.calls.length === beforeResume, 'watch.resume() makes no request');
  assert(resumed instanceof sdk.Job && resumed.job_type === 'watch' && resumed.task_id === 'saved-watch', 'watch.resume() returns a Job for the task_id');
  const resumedResult = await resumed.result(FAST);
  assert(resumedResult instanceof sdk.WatchResult && resumedResult.usage.charge_for('watch_hour').quantity === 0.0167, 'resumed watch Job.result() with usage');

  // ── a video without a transcript is not an error ──
  api.plan([{
    task_status: 'completed',
    result: {
      video_info: { title: 'Silent clip' },
      transcript: [],
      transcript_error: { error: 'transcript_not_available', message: 'No transcript found for this video.' },
      scenes,
      frames_analyzed: 4,
    },
  }]);
  const silent = await client.watch(url, FAST);
  assert(Array.isArray(silent.transcript) && silent.transcript.length === 0, 'watch without speech: transcript is empty');
  assert(silent.transcript_error.error === 'transcript_not_available', 'watch without speech: transcript_error says why');
  assert(silent.scenes.length === 2, 'watch without speech: the scenes are returned');

  // ── transcript_text: one string ──
  api.plan([{ task_status: 'completed', result: { ...watched, transcript: 'Good evening.' } }]);
  const asText = await client.watch({ video_url: url, transcript_text: true }, FAST);
  assert(asText.transcript === 'Good evening.', 'watch transcript_text returns one string');

  // ── watchVideo: the blocking method, include_usage in the payload ──
  api.plan([{ task_status: 'processing' }, { task_status: 'completed', result: watched, usage }]);
  const viaMethod = await client.watchVideo({ video_url: url, include_usage: true }, FAST);
  assert(same(submits().pop().data, { video_url: url }), 'watchVideo submits to /watch/async without include_usage', JSON.stringify(submits().pop().data));
  assert(api.last().params.include_usage === 'true', 'watchVideo include_usage is read from the poll');
  assert(viaMethod instanceof sdk.WatchResult && viaMethod.usage instanceof sdk.UsageBlock, 'watchVideo returns a WatchResult with usage');

  api.plan([{ task_status: 'completed', result: watched }]);
  const plain = await client.watchVideo({ video_url: url }, FAST);
  assert(plain.scenes.length === 2 && plain.usage === undefined, 'watchVideo without include_usage has no usage');

  // ── include_speakers: sent only when given, the labels and speakers_error exposed ──
  {
    const segments = [{ text: 'Who is with us?', start: 0, end: 1.5 }, { text: 'Hi.', start: 1.6, end: 2 }];
    const labelled = [{ ...segments[0], speaker: 'A' }, { ...segments[1], speaker: 'B' }];
    const speakers_error = {
      error: 'speakers_not_available',
      message: 'The speakers of this video could not be told apart. The transcript is returned without speaker labels.',
    };
    const plan = (result) => api.plan([{ task_status: 'completed', result: { ...watched, ...result } }]);
    const ways = {
      'watch()': (input) => client.watch(input, FAST),
      'watch.submit()': async (input) => (await client.watch.submit(input)).result(FAST),
      'watchVideo()': (input) => client.watchVideo(input, FAST),
    };

    for (const [name, run] of Object.entries(ways)) {
      for (const include_speakers of [true, false]) {
        plan({ transcript: labelled });
        await run({ video_url: url, include_speakers });
        assert(same(submits().pop().data, { video_url: url, include_speakers }), `${name} sends include_speakers: ${include_speakers}`);
      }
      for (const input of [{ video_url: url }, { video_url: url, include_speakers: undefined }]) {
        plan({ transcript: segments });
        await run(input);
        assert(same(submits().pop().data, { video_url: url }), `${name} does not send include_speakers when it is ${'include_speakers' in input ? 'undefined' : 'left out'}`);
      }

      plan({ transcript: labelled });
      const told = await run({ video_url: url, include_speakers: true });
      assert(told.transcript.map((s) => `${s.speaker}: ${s.text}`).join('|') === 'A: Who is with us?|B: Hi.', `${name}: each segment has its speaker`);
      assert(!('speakers_error' in told), `${name}: no speakers_error when the speakers were told apart`);
      assert(same(told.scenes, scenes), `${name}: with include_speakers, the scenes are what they were`);

      plan({ transcript: segments, speakers_error });
      const untold = await run({ video_url: url, include_speakers: true });
      assert(untold.speakers_error.error === 'speakers_not_available' && untold.speakers_error.message === speakers_error.message, `${name}: speakers_error`);
      assert(untold.transcript.length === 2 && untold.transcript.every((s) => !('speaker' in s)), `${name}: with speakers_error, the transcript has no labels`);
      assert(untold.scenes.length === 2, `${name}: with speakers_error, the scenes are returned`);

      plan({ transcript: segments });
      const without = await run({ video_url: url });
      assert(!('speakers_error' in without) && same(without.transcript, segments), `${name}: without the option, the result is what it was`);
    }

    plan({ transcript: 'A: Who is with us?\nB: Hi.' });
    const text = await client.watch({ video_url: url, transcript_text: true, include_speakers: true }, FAST);
    assert(text.transcript === 'A: Who is with us?\nB: Hi.', 'watch: with transcript_text, one line per speaker turn');
  }

  // ── failures carry the API's error code, class and the task_id ──
  const failures = [
    [{ error: 'frames_not_available', message: 'No picture to read', http_status: 404 }, sdk.NotFoundError],
    [{ error: 'video_too_long', message: 'Too long', http_status: 400 }, sdk.BadRequestError],
    [{ error: 'insufficient_credits', message: 'Out of credits mid-job', http_status: 402 }, sdk.InsufficientCreditsError],
    [{ error: 'storage_quota_exceeded', message: 'Storage full', http_status: 402 }, sdk.StorageQuotaExceededError],
  ];
  for (const [error, Cls] of failures) {
    api.plan([{ task_status: 'processing' }, { task_status: 'failed', result: null, error }]);
    const e = await client.watch(url, FAST).catch((err) => err);
    assert(e instanceof Cls, `failed watch job (${error.http_status} ${error.error}) throws ${Cls.name}`, e && `${e.name}: ${e.message}`);
    assert(e.error_code === error.error && e.status_code === error.http_status, `failed watch job ${error.error} carries error / http_status`);
    assert(typeof e.task_id === 'string' && e.task_id.startsWith('watch-'), `failed watch job ${error.error} error carries task_id`);
  }

  // ── the synchronous endpoint is never called ──
  assert(!api.calls.some((c) => c.url === '/watch'), 'watch never calls the synchronous POST /watch');
  assert(submits().every((c) => c.data.include_usage === undefined), 'watch never sends include_usage on submit');
}

async function runScenesTests() {
  const fx = require('./fixtures/scenes');
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const allScenes = (list) => Array.isArray(list) && list.length > 0 && list.every((s) => s instanceof sdk.VideoScene);
  const sceneKeys = ['scenes', 'frames_analyzed', 'scenes_error', 'transcript_error'];
  const hasNoSceneFields = (result) => sceneKeys.every((key) => !(key in result));

  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const http = makeHttpStub(client);

  // ── extraction of a video with include_scenes, on the generic fake of the job API ──
  {
    const jobs = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
    const api = makeFakeApi(jobs);
    const exSubmits = () => api.calls.filter((c) => c.url === '/extract/async');
    api.plan([{ task_status: 'processing' }, { task_status: 'completed', result: fx.extractedRecipe, video_info: fx.videoInfo, frames_analyzed: 30, usage: fx.extractVideoUsage }]);
    const extracted = await jobs.extractVideoData({ video_url: fx.VIDEO_URL, schema: fx.recipeSchema, include_scenes: true, include_usage: true }, FAST);
    assert(exSubmits().pop().data.include_scenes === true && exSubmits().pop().data.include_usage === undefined, 'extractVideoData sends include_scenes on submit');
    assert(extracted.data.ingredients[0].quantity === '500 g' && extracted.video_info instanceof sdk.VideoInfo, 'extraction with scenes: data and video_info');
    assert(extracted.frames_analyzed === 30, 'extraction with scenes: frames_analyzed beside data');
    assert(!('scenes_error' in extracted) && !('transcript_error' in extracted), 'extraction with scenes: no scenes_error / transcript_error when both were read');
    assert(extracted.usage.charge_for('watch_hour').quantity === 0.0333, 'extraction with scenes: usage has the watch_hour charge');

    api.plan([{ task_status: 'completed', result: fx.extractedRecipe, video_info: fx.videoInfo, frames_analyzed: 0, scenes_error: { error: 'frames_not_available', message: 'This video has no picture we can read.' } }]);
    const fromTranscript = await jobs.extractVideo({ video_url: fx.VIDEO_URL, schema: fx.recipeSchema, include_scenes: true }, FAST);
    assert(fromTranscript.scenes_error.error === 'frames_not_available' && fromTranscript.frames_analyzed === 0, 'extractVideo: scenes_error when the picture could not be read');

    api.plan([{ task_status: 'completed', result: fx.extractedRecipe, video_info: fx.videoInfo, frames_analyzed: 30, transcript_error: { error: 'transcript_not_available', message: 'No transcript found for this video.' } }]);
    const fromScenes = await jobs.extractVideo({ video_url: fx.VIDEO_URL, schema: fx.recipeSchema, include_scenes: true }, FAST);
    assert(fromScenes.transcript_error.error === 'transcript_not_available' && fromScenes.frames_analyzed === 30, 'extractVideo: transcript_error when there is no transcript');

    api.plan([{ task_status: 'completed', result: fx.extractedRecipe, video_info: fx.videoInfo }]);
    const noScenes = await jobs.extractVideo({ video_url: fx.VIDEO_URL, schema: fx.recipeSchema }, FAST);
    assert(!('include_scenes' in exSubmits().pop().data), 'extractVideo leaves include_scenes to the API default');
    assert(sceneKeys.every((key) => !(key in noScenes)), 'extractVideo without include_scenes has no scene fields', Object.keys(noScenes).join(','));

    const schemaPath = path.join(__dirname, 'tmp-scenes-extraction-schema.json');
    fs.writeFileSync(schemaPath, JSON.stringify(fx.recipeSchema));
    try {
      api.plan([{ task_status: 'completed', result: fx.extractedRecipe, frames_analyzed: 30 }]);
      const fromFile = await jobs.extractVideo({ video_url: fx.VIDEO_URL, schemaFilePath: schemaPath, include_scenes: true }, FAST);
      const form = exSubmits().pop().data;
      assert(typeof form.getHeaders === 'function' && formFieldValue(form, 'include_scenes') === 'true', 'extractVideo multipart sends include_scenes as "true"');
      assert(fromFile.frames_analyzed === 30, 'extractVideo multipart result: frames_analyzed');
    } finally {
      fs.unlinkSync(schemaPath);
    }
  }

  // A failed extraction job asked with include_scenes.
  http.on('POST /extract/async', [202, fx.extractAsyncSubmit]);
  http.on(`GET /extract/${fx.EXTRACT_TASK_ID}`, [200, fx.extractAsyncFailed]);
  const tooLarge = await client.extractVideo({ video_url: fx.VIDEO_URL, schema: fx.recipeSchema, include_scenes: true }, FAST).catch((err) => err);
  assert(tooLarge instanceof sdk.BadRequestError && tooLarge.error_code === 'input_too_large', 'failed extraction job with scenes throws BadRequestError (input_too_large)', tooLarge && `${tooLarge.name}: ${tooLarge.message}`);
  assert(tooLarge.task_id === fx.EXTRACT_TASK_ID, 'failed extraction job error carries task_id');

  // ── upload with include_scenes ──
  http.on('POST /upload/file', [201, fx.uploadWithScenes]);
  const uploaded = await client.uploadFile({ filePath: __filename, include_scenes: true });
  assert(http.last().url === '/upload/file' && formFieldValue(http.last().data, 'include_scenes') === 'true', 'uploadFile sends include_scenes as "true"');
  assert(http.last().headers['content-type'].startsWith('multipart/form-data'), 'uploadFile sends multipart form-data');
  assert(uploaded.status === 'success' && uploaded.file_status === 'processing', 'uploadFile with scenes: status / file_status');
  assert(uploaded.file_info instanceof sdk.FileInfo && uploaded.file_info.scenes_status === 'processing', 'uploadFile with scenes: file_info.scenes_status is processing');

  http.on('POST /upload/file', [201, fx.uploadWithoutScenes]);
  const uploadedPlain = await client.uploadFile({ filePath: __filename, wait_for_completion: true });
  assert(!formFieldNames(http.last().data).includes('include_scenes'), 'uploadFile leaves include_scenes to the API default');
  assert(formFieldValue(http.last().data, 'wait_for_completion') === 'true', 'uploadFile still sends wait_for_completion');
  assert(uploadedPlain.file_info.scenes_status === 'none' && uploadedPlain.file_info.scenes_error === undefined, 'uploadFile without scenes: file_info.scenes_status is none');
  await client.uploadFile({ filePath: __filename, include_scenes: false });
  assert(formFieldValue(http.last().data, 'include_scenes') === 'false', 'uploadFile sends include_scenes: false as "false"');

  http.on('POST /upload/file', [201, fx.uploadAudioWithScenes]);
  const uploadedAudio = await client.uploadFile({ filePath: __filename, wait_for_completion: true, include_scenes: true });
  assert(uploadedAudio.file_info.scenes_status === 'failed', 'uploadFile of an audio file with scenes: scenes_status is failed');
  assert(same(uploadedAudio.file_info.scenes_error, fx.NO_PICTURE), 'uploadFile of an audio file with scenes: scenes_error is frames_not_available');

  // ── uploadFile and getFile with include_speakers: sent only when given, the labels and speakers_error exposed ──
  {
    const segments = [{ text: 'Who is with us?', start: 0, end: 1.5 }, { text: 'Hi.', start: 1.6, end: 2 }];
    const labelled = [{ ...segments[0], speaker: 'A' }, { ...segments[1], speaker: 'B' }];
    const speakers_error = {
      error: 'speakers_not_available',
      message: 'The speakers of this file could not be told apart. The transcript is returned without speaker labels.',
    };
    const file_info = { id: 'talk', name: 'interview.mp3', status: 'completed', has_transcript: true };
    const answer = (data) => http.on('GET /file/talk', [200, { status: 'success', data: { file_info, ...data } }]);

    http.on('POST /upload/file', [201, fx.uploadWithoutScenes]);
    for (const include_speakers of [true, false]) {
      await client.uploadFile({ filePath: __filename, include_speakers });
      assert(formFieldValue(http.last().data, 'include_speakers') === String(include_speakers), `uploadFile sends include_speakers as "${include_speakers}"`);
    }
    for (const options of [{}, { include_speakers: undefined }]) {
      await client.uploadFile({ filePath: __filename, ...options });
      assert(same(formFieldNames(http.last().data), ['file']), `uploadFile does not send include_speakers when it is ${'include_speakers' in options ? 'undefined' : 'left out'}`);
    }
    await client.uploadFile({ filePath: __filename, wait_for_completion: true, namespace_ids: ['ns1'], include_scenes: true, include_speakers: true });
    assert(same(formFieldNames(http.last().data), ['file', 'wait_for_completion', 'namespace_ids', 'include_scenes', 'include_speakers']), 'uploadFile sends include_speakers beside the other options', formFieldNames(http.last().data).join(','));

    http.on('POST /upload/file', [400, { status: 'error', error: 'invalid_include_speakers', message: 'include_speakers must be a boolean' }]);
    const invalid = await client.uploadFile({ filePath: __filename, include_speakers: 'maybe' }).catch((err) => err);
    assert(invalid instanceof sdk.BadRequestError && invalid.status_code === 400 && invalid.error_code === 'invalid_include_speakers', 'uploadFile with an include_speakers that is not a boolean: BadRequestError invalid_include_speakers', invalid && `${invalid.name}: ${invalid.error_code}`);

    answer({ transcript: labelled });
    const told = await client.getFile('talk');
    assert(told.transcript.map((s) => `${s.speaker}: ${s.text}`).join('|') === 'A: Who is with us?|B: Hi.', 'getFile: each segment has its speaker');
    assert(told.transcript[0] instanceof sdk.TranscriptSegment && !('speakers_error' in told), 'getFile: no speakers_error when the speakers were told apart');

    answer({ transcript: 'A: Who is with us?\nB: Hi.' });
    const text = await client.getFile('talk', { transcript_text: true });
    assert(text.transcript === 'A: Who is with us?\nB: Hi.', 'getFile: with transcript_text, one line per speaker turn');

    answer({ transcript: segments, speakers_error });
    const untold = await client.getFile('talk');
    assert(same(untold.speakers_error, speakers_error), 'getFile: speakers_error');
    assert(untold.transcript.length === 2 && untold.transcript.every((s) => !('speaker' in s)), 'getFile: with speakers_error, the transcript has no labels');

    answer({ transcript: segments });
    const without = await client.getFile('talk');
    assert(!('speakers_error' in without) && same(without.transcript, segments), 'getFile: without the option, the result is what it was');
  }

  // ── uploadFile with source_url: the link of a file, in place of the file ──
  {
    const source_url = 'https://example.com/recordings/meeting.mp4';
    const file_info = { id: 'linked', name: 'meeting.mp4', status: 'processing', source_url };
    const refused = (error, message = 'Why the link is refused.') => ({ status: 'error', error, error_code: error, message });
    http.on('POST /upload/file', [201, {
      status: 'success', file_id: 'linked', file_name: 'meeting.mp4', file_status: 'processing',
      message: 'File link accepted successfully. Processing in progress...', data: { file_info },
    }]);

    const linked = await client.uploadFile({ source_url });
    assert(http.last().url === '/upload/file' && same(http.last().data, { source_url }), 'uploadFile sends the link as source_url, without a file', JSON.stringify(http.last().data));
    assert(http.last().headers === undefined, 'uploadFile sends a link as JSON, not as a form');
    assert(linked.file_id === 'linked' && linked.file_status === 'processing', 'uploadFile with a link: the same answer as with a file');
    assert(linked.file_info instanceof sdk.FileInfo && linked.file_info.source_url === source_url, 'uploadFile with a link: file_info.source_url');

    const options = { source_url, wait_for_completion: true, namespace_ids: ['ns1', 'ns2'], include_scenes: true, include_speakers: true };
    await client.uploadFile(options);
    assert(same(http.last().data, options), 'uploadFile sends the other options beside the link', JSON.stringify(http.last().data));

    const before = http.calls.length;
    for (const [label, given] of [
      ['a file and a link', { filePath: __filename, source_url }],
      ['neither a file nor a link', { include_speakers: true }],
      ['an empty path and an empty link', { filePath: '', source_url: '' }],
      ['no options', undefined],
    ]) {
      const e = await client.uploadFile(given).then(() => null, (err) => err);
      assert(e instanceof sdk.VidNavigatorError && e.message === 'Pass exactly one of filePath or source_url', `uploadFile with ${label}: refused`, e && `${e.name}: ${e.message}`);
    }
    assert(http.calls.length === before, 'uploadFile with a file and a link, or neither: nothing is sent');

    for (const code of ['invalid_url', 'unsupported_url', 'source_url_unavailable', 'invalid_file_type', 'file_too_large']) {
      http.on('POST /upload/file', [400, refused(code)]);
      const e = await client.uploadFile({ source_url }).catch((err) => err);
      assert(e instanceof sdk.BadRequestError && e.status_code === 400 && e.error_code === code && e.error_message === 'Why the link is refused.', `uploadFile with a link, ${code}: BadRequestError`, e && `${e.name}: ${e.error_code}`);
    }
    http.on('POST /upload/file', [429, refused('too_many_active_jobs')]);
    http.on('POST /file/linked/retry', [429, refused('too_many_active_jobs')]);
    for (const [label, call] of [['uploadFile', () => client.uploadFile({ source_url })], ['retryFileProcessing', () => client.retryFileProcessing('linked')]]) {
      const e = await call().catch((err) => err);
      assert(e instanceof sdk.TooManyActiveJobsError && e.status_code === 429, `${label}, too many links at once: TooManyActiveJobsError`, e && `${e.name}: ${e.error_code}`);
    }

    http.on('GET /file/linked', [200, { status: 'success', data: { file_info: { ...file_info, status: 'failed', error_message: 'Why the file did not arrive.' } } }]);
    const { file_info: late } = await client.getFile('linked');
    assert(late.status === 'failed' && late.error_message === 'Why the file did not arrive.' && late.source_url === source_url, 'getFile: a link that gave no file ends as failed, with its error_message and source_url');
    assert(sdk.FileInfo.fromJSON({ id: 'f', name: 'meeting.mp4', status: 'completed' }).source_url === undefined, 'FileInfo of an uploaded file has no source_url');
  }

  // ── getFile: scenes_status, and the scenes once completed ──
  http.on(`GET /file/${fx.AUDIO_FILE_ID}`, [200, fx.getAudioFile]);
  const audio = await client.getFile(fx.AUDIO_FILE_ID);
  assert(audio.file_info.scenes_status === 'failed' && audio.file_info.scenes_error.error === 'frames_not_available', 'getFile: scenes_status failed with scenes_error');
  assert(!('scenes' in audio) && audio.transcript[0] instanceof sdk.TranscriptSegment, 'getFile: no scenes unless completed, transcript parsed');

  http.on('GET /file/silent', [200, { status: 'success', data: {
    file_info: { id: 'silent', status: 'completed', has_transcript: false }, transcript: [],
    transcript_error: { error: 'transcript_not_available', message: 'No speech was found in this file.' } } }]);
  const silentFile = await client.getFile('silent');
  assert(silentFile.transcript.length === 0 && silentFile.transcript_error.error === 'transcript_not_available', 'getFile: transcript_error when nothing is said');
  assert(!('transcript_error' in audio), 'getFile: no transcript_error when there are words');

  http.on(`GET /file/${fx.FILE_ID}`, [200, fx.getFileWithScenes]);
  const file = await client.getFile(fx.FILE_ID, { transcript_text: false });
  assert(http.last().method === 'GET' && http.last().params.transcript_text === false, 'getFile passes its query through');
  assert(file.file_info.scenes_status === 'completed' && file.file_info.frames_analyzed === 30, 'getFile: scenes_status completed with frames_analyzed');
  assert(allScenes(file.scenes) && file.scenes.length === fx.fileScenes.length, 'getFile: scenes are VideoScene once completed');
  assert(file.scenes[3].on_screen_text === 'FRANGO DESFIADO COZIDO 500 g', 'getFile: scene on_screen_text');

  // ── watchFile: POST /watch/file with { file_id } ──
  http.on('POST /watch/file', [202, fx.fileScenesStarted], [200, fx.fileScenesAlreadyThere]);
  const started = await client.watchFile(fx.FILE_ID);
  assert(http.last().method === 'POST' && http.last().url === '/watch/file', 'watchFile posts /watch/file', `${http.last().method} ${http.last().url}`);
  assert(same(http.last().data, { file_id: fx.FILE_ID }), 'watchFile sends { file_id } as the JSON body', JSON.stringify(http.last().data));
  assert(same(started, { file_id: fx.FILE_ID, scenes_status: 'processing', message: 'Scene analysis started.' }), 'watchFile: started (202)', JSON.stringify(started));
  const already = await client.watchFile(fx.FILE_ID);
  assert(already.scenes_status === 'completed' && already.file_id === fx.FILE_ID, 'watchFile: already there (200)');

  http.on('POST /watch/file', [400, fx.fileScenesNoPicture]);
  const refused = await client.watchFile(fx.AUDIO_FILE_ID).catch((err) => err);
  assert(same(http.last().data, { file_id: fx.AUDIO_FILE_ID }), 'watchFile sends the file_id it is given');
  assert(refused instanceof sdk.BadRequestError && refused.status_code === 400, 'watchFile on an audio file throws BadRequestError', refused && `${refused.name}: ${refused.message}`);
  assert(refused.error_code === 'frames_not_available' && refused.message.includes('no picture'), 'watchFile on an audio file: error_code frames_not_available');

  http.on('POST /watch/file', [400, fx.fileScenesCancelled]);
  const cancelled = await client.watchFile(fx.FILE_ID).catch((err) => err);
  assert(cancelled instanceof sdk.BadRequestError && cancelled.error_code === 'file_cancelled', 'watchFile on a cancelled upload: BadRequestError file_cancelled', cancelled && `${cancelled.name}: ${cancelled.error_code}`);

  http.on('POST /watch/file', [400, fx.watchFileMissingId]);
  const missing = await client.watchFile('').catch((err) => err);
  assert(missing instanceof sdk.BadRequestError && missing.error_code === 'missing_parameter', 'watchFile without a file_id: BadRequestError missing_parameter', missing && `${missing.name}: ${missing.error_code}`);

  http.on('POST /watch/file', [404, fx.watchFileNotFound]);
  const unknown = await client.watchFile('unknown-file').catch((err) => err);
  assert(unknown instanceof sdk.NotFoundError && unknown.error_code === 'file_not_found', 'watchFile on an unknown file: NotFoundError file_not_found', unknown && `${unknown.name}: ${unknown.error_code}`);

  // ── analyzeFileScenes, the former name of watchFile, is removed in 4.0 ──
  assert(client.analyzeFileScenes === undefined, 'analyzeFileScenes is not part of the public API (4.0: use watchFile)');
  assert(!http.calls.some((c) => /^\/file\/[^/]+\/scenes$/.test(c.url)), 'the former POST /file/{file_id}/scenes is never called');

  // ── extractFileData with include_scenes: 409 until the file has its scenes ──
  http.on('POST /extract/file', [409, fx.scenesNotAvailable]);
  const notYet = await client.extractFileData({ file_id: fx.FILE_ID, what_to_extract: fx.WHAT_TO_EXTRACT, include_scenes: true }).catch((err) => err);
  assert(notYet instanceof sdk.ScenesNotAvailableError && notYet instanceof sdk.VidNavigatorError, 'extractFileData with scenes on a file without scenes throws ScenesNotAvailableError', notYet && `${notYet.name}: ${notYet.message}`);
  assert(notYet.name === 'ScenesNotAvailableError' && notYet.status_code === 409 && notYet.error_code === 'scenes_not_available', 'ScenesNotAvailableError carries status_code 409 / error_code');
  assert(notYet.scenes_status === 'none' && notYet.scenes_error === undefined, 'ScenesNotAvailableError.scenes_status is none when the scenes were never asked for');
  assert(notYet.error_message === fx.scenesNotAvailable.message && notYet.message.includes('This file has no scenes yet'), 'ScenesNotAvailableError carries the API message');
  assert(notYet.details.scenes_status === 'none', 'ScenesNotAvailableError.details is the response body');

  http.on('POST /extract/file', [409, fx.scenesStillProcessing]);
  const running = await client.extractFileData({ file_id: fx.FILE_ID, what_to_extract: fx.WHAT_TO_EXTRACT, include_scenes: true }).catch((err) => err);
  assert(running instanceof sdk.ScenesNotAvailableError && running.scenes_status === 'processing', 'ScenesNotAvailableError.scenes_status is processing while the scenes are analyzed');

  http.on('POST /extract/file', [409, fx.scenesFailed]);
  const failedScenes = await client.extractFileData({ file_id: fx.AUDIO_FILE_ID, what_to_extract: fx.WHAT_TO_EXTRACT, include_scenes: true }).catch((err) => err);
  assert(failedScenes instanceof sdk.ScenesNotAvailableError && failedScenes.scenes_status === 'failed', 'ScenesNotAvailableError.scenes_status is failed after a failed scene analysis');
  assert(same(failedScenes.scenes_error, fx.NO_PICTURE), 'ScenesNotAvailableError.scenes_error says why the scene analysis failed');

  http.on('POST /extract/file', [409, { status: 'error', error: 'conflict', message: 'Something else' }]);
  const other409 = await client.extractFileData({ file_id: fx.FILE_ID, what_to_extract: fx.WHAT_TO_EXTRACT }).catch((err) => err);
  assert(other409.constructor === sdk.VidNavigatorError && other409.status_code === 409 && other409.error_code === 'conflict', 'another 409 stays a plain VidNavigatorError');

  // ── extractFileData with include_scenes, once the file has its scenes ──
  http.on('POST /extract/file', [200, fx.extractFileWithScenes]);
  const fileExtraction = await client.extractFileData({ file_id: fx.FILE_ID, schema: fx.recipeSchema, include_scenes: true, include_usage: true });
  assert(http.last().data.include_scenes === true && http.last().data.file_id === fx.FILE_ID, 'extractFileData sends include_scenes in the body');
  assert(fileExtraction.data.dish === 'PATÊ DE FRANGO CREMOSO' && fileExtraction.data.ingredients.length === 3, 'extractFileData with scenes: data');
  assert(fileExtraction.frames_analyzed === 30, 'extractFileData with scenes: frames_analyzed beside data');
  assert(fileExtraction.file_info instanceof sdk.FileInfo && fileExtraction.file_info.scenes_status === 'completed', 'extractFileData with scenes: file_info.scenes_status');
  assert(!('scenes_error' in fileExtraction) && !('transcript_error' in fileExtraction), 'extractFileData with scenes: no scenes_error / transcript_error when both were read');
  assert(fileExtraction.usage.analysis_tokens.total_tokens === 2148 && fileExtraction.usage.charge_for('watch_hour') === undefined, 'extractFileData with scenes: the scenes of a file are not charged by the extraction');

  http.on('POST /extract/file', [200, { status: 'success', data: { dish: 'Soup' }, file_info: fx.fileInfoWithoutScenes }]);
  const exPlain = await client.extractFileData({ file_id: fx.FILE_ID, schema: fx.recipeSchema });
  assert(!('include_scenes' in http.last().data) && hasNoSceneFields(exPlain), 'extractFileData without include_scenes has no scene fields', Object.keys(exPlain).join(','));
  assert(exPlain.file_info instanceof sdk.FileInfo && exPlain.file_info.scenes_status === undefined, 'extractFileData without include_scenes: file_info as before');

  const fileSchemaPath = path.join(__dirname, 'tmp-scenes-file-schema.json');
  fs.writeFileSync(fileSchemaPath, JSON.stringify(fx.recipeSchema));
  try {
    http.on('POST /extract/file', [200, fx.extractFileWithScenes]);
    const viaForm = await client.extractFileData({ file_id: fx.FILE_ID, schemaFilePath: fileSchemaPath, include_scenes: true });
    const form = http.last().data;
    assert(typeof form.getHeaders === 'function' && formFieldValue(form, 'include_scenes') === 'true', 'extractFileData multipart sends include_scenes as "true"');
    assert(http.last().headers['content-type'].startsWith('multipart/form-data'), 'extractFileData multipart content type');
    assert(!formFieldNames(form).includes('include_usage'), 'extractFileData multipart omits undefined fields');
    assert(viaForm.frames_analyzed === 30, 'extractFileData multipart result: frames_analyzed');
  } finally {
    fs.unlinkSync(fileSchemaPath);
  }
}

async function runPollingTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const api = makeFakeApi(client);
  const processing = Array.from({ length: 14 }, () => ({ task_status: 'processing' }));
  const done = { task_status: 'completed', result: { video_info: { title: 'x' }, transcript: 't' } };

  // Default cadence: 1s during the first 10s, then 3s.
  await withFakeClock(async (delays) => {
    api.plan([...processing, done]);
    await client.transcribe('https://x.com/cadence');
    assert(delays.length === 14, 'default cadence sleeps once between polls', delays.join(','));
    assert(delays.slice(0, 10).every((d) => d === 1000), 'polls every 1s during the first 10s', delays.join(','));
    assert(delays.slice(10).every((d) => d === 3000), 'polls every 3s after the first 10s', delays.join(','));
  });

  // fastStart: false → 3s from the start.
  await withFakeClock(async (delays) => {
    api.plan([...processing.slice(0, 3), done]);
    await client.transcribe('https://x.com/slow', { fastStart: false });
    assert(delays.length === 3 && delays.every((d) => d === 3000), 'fastStart:false polls every 3s', delays.join(','));
  });

  // Custom interval.
  await withFakeClock(async (delays) => {
    api.plan([...processing.slice(0, 2), done]);
    await client.transcribe('https://x.com/custom', { intervalMs: 7000, fastStart: false });
    assert(delays.every((d) => d === 7000), 'intervalMs is honoured', delays.join(','));
  });

  // Timeout: error carries task_id, and the job can be resumed with it.
  let timeoutErr;
  await withFakeClock(async () => {
    api.plan([...processing, ...processing, done]);
    timeoutErr = await client.transcribe('https://x.com/long', { timeoutMs: 20000 }).catch((e) => e);
  });
  assert(timeoutErr instanceof sdk.TaskTimeoutError, 'blocking call throws TaskTimeoutError on timeout', timeoutErr && timeoutErr.name);
  assert(typeof timeoutErr.task_id === 'string' && timeoutErr.task_id.startsWith('transcribe-'), 'TaskTimeoutError carries task_id');
  assert(timeoutErr.message.includes(timeoutErr.task_id), 'TaskTimeoutError message includes task_id');
  const recovered = await client.transcribe.resume(timeoutErr.task_id).result(FAST);
  assert(recovered.video_info.title === 'x', 'job resumed from TaskTimeoutError.task_id completes');

  // Default timeout is 30 minutes.
  let defaultTimeout;
  await withFakeClock(async (delays) => {
    api.plan([{ task_status: 'processing' }]);
    defaultTimeout = await client.transcribe('https://x.com/forever').catch((e) => e);
    const waited = delays.reduce((a, b) => a + b, 0);
    assert(waited <= 30 * 60 * 1000 && waited > 29 * 60 * 1000, 'default timeout is 30 minutes', String(waited));
  });
  assert(defaultTimeout instanceof sdk.TaskTimeoutError, 'default timeout throws TaskTimeoutError');

  // timeoutMs: 0 waits forever (bounded here by the plan finishing).
  await withFakeClock(async () => {
    api.plan([...Array.from({ length: 700 }, () => ({ task_status: 'processing' })), done]);
    const r = await client.transcribe('https://x.com/forever2', { timeoutMs: 0, fastStart: false });
    assert(r.video_info.title === 'x', 'timeoutMs:0 waits past 30 minutes');
  });

  // Abort: error carries task_id.
  {
    api.plan([{ task_status: 'processing' }]);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 15);
    const e = await client.transcribe('https://x.com/abort', { signal: controller.signal }).catch((err) => err);
    assert(e instanceof sdk.VidNavigatorError && /aborted/.test(e.message), 'abort stops waiting');
    assert(typeof e.task_id === 'string' && e.task_id.startsWith('transcribe-'), 'abort error carries task_id');
  }

  // onPoll sees every snapshot.
  {
    api.plan([{ task_status: 'processing' }, done]);
    const seen = [];
    await client.transcribe('https://x.com/onpoll', { ...FAST, onPoll: (t) => seen.push(t.task_status) });
    assert(seen.join(',') === 'processing,completed', 'onPoll receives every snapshot');
  }

  // Failures: read the `error` object; typed by http_status; carry task_id.
  const failures = [
    [{ error: 'invalid_parameter', message: 'Bad URL', http_status: 400 }, sdk.BadRequestError],
    [{ error: 'insufficient_credits', message: 'Out of credits mid-job', http_status: 402 }, sdk.InsufficientCreditsError],
    [{ error: 'video_not_found', message: 'Gone', http_status: 404 }, sdk.NotFoundError],
    [{ error: 'geo_restricted', message: 'Blocked', http_status: 451 }, sdk.GeoRestrictedError],
    [{ error: 'internal_error', message: 'Boom', http_status: 500 }, sdk.ServerError],
    [{ error: 'upstream_failed', message: 'X API down', http_status: 502 }, sdk.ServerError],
  ];
  for (const [error, Cls] of failures) {
    api.plan([{ task_status: 'processing' }, { task_status: 'failed', result: null, error }]);
    const e = await client.transcribe('https://x.com/fail', FAST).catch((err) => err);
    assert(e instanceof Cls, `failed job (${error.http_status} ${error.error}) throws ${Cls.name}`, e && `${e.name}: ${e.message}`);
    assert(e.error_code === error.error && e.status_code === error.http_status && e.error_message === error.message, `failed job ${error.error} carries error / http_status / message`);
    assert(typeof e.task_id === 'string' && e.task_id.startsWith('transcribe-'), `failed job ${error.error} error carries task_id`);
  }

  // An error_message string the API may still send is never read: the error comes from `error`.
  {
    api.plan([{ task_status: 'failed', error: null, error_message: 'LEGACY TEXT' }]);
    const e = await client.transcribe('https://x.com/legacy-fail', FAST).catch((err) => err);
    assert(e instanceof sdk.VidNavigatorError && e.constructor === sdk.VidNavigatorError, 'failure without error object throws VidNavigatorError');
    assert(!e.message.includes('LEGACY TEXT'), 'failure handling ignores an error_message string');
    assert(e.task_id, 'failure without error object still carries task_id');

    // Nor on TikTok tasks, which no longer have the field (removed in 4.0.0).
    api.plan([{ task_status: 'failed', pages: [[]], error: null, error_message: 'LEGACY TIKTOK TEXT' }]);
    const t = await client.tiktokSearch('legacy', FAST).catch((err) => err);
    assert(t instanceof sdk.VidNavigatorError && !t.message.includes('LEGACY TIKTOK TEXT'), 'TikTok failure ignores an error_message string');
    assert(t.error_message === undefined, 'TikTok failure error_message not taken from that string');
  }

  // wait() returns the failed snapshot without throwing.
  {
    api.plan([{ task_status: 'failed', error: { error: 'video_not_found', message: 'Gone', http_status: 404 } }]);
    const j = await client.transcribe.submit('https://x.com/w');
    const final = await j.wait(FAST);
    assert(final.task_status === 'failed' && final.error.http_status === 404, 'Job.wait() returns the failed task');
  }

  // A poll error (e.g. expired task) carries task_id.
  {
    const e = await client.transcribe.resume('expired-task').result(FAST).catch((err) => err);
    assert(e instanceof sdk.NotFoundError, 'polling an unknown task throws NotFoundError');
    assert(e.task_id === 'expired-task', 'poll errors carry task_id');
  }

  // TikTok failures use the error object too.
  {
    api.plan([{ task_status: 'failed', pages: [[]], error_message: 'private', error: { error: 'profile_private', message: 'Profile is private', http_status: 400 } }]);
    const e = await client.tiktokProfile('https://www.tiktok.com/@private', FAST).catch((err) => err);
    assert(e instanceof sdk.BadRequestError && e.error_code === 'profile_private', 'tiktokProfile failure throws typed error from error object');
    assert(e.task_id && e.task_id.startsWith('tiktok_profile-'), 'tiktokProfile failure carries task_id');
  }
}

async function runErrorMappingTests() {
  // Exercise the real request() error path by stubbing the underlying axios instance.
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const axiosError = (status, data) => ({ isAxiosError: true, message: `Request failed with status code ${status}`, response: { status, data } });
  let nextError;
  client.client.request = async () => { throw nextError; };
  client.client.post = async () => { throw nextError; };

  const limit402 = { status: 'error', error: 'insufficient_credits', error_code: 'insufficient_credits', message: 'Less than 60 seconds of transcription credit left' };
  // The API's former code: no longer read as out of credits (4.0.0), still a PaymentRequiredError.
  const legacy402 = { status: 'error', error: 'limit_exceeded', error_code: 'limit_exceeded', message: 'Not enough credits (code before November 2026)' };
  const jobs429 = { status: 'error', error: 'too_many_active_jobs', message: 'Too many jobs already running' };
  const cases = [
    ['transcribe submit 402', () => client.transcribe('https://x.com/v'), 402, limit402, sdk.InsufficientCreditsError],
    ['extractVideo submit 402', () => client.extractVideo({ video_url: 'https://x.com/v', schema: {} }), 402, limit402, sdk.InsufficientCreditsError],
    ['tweetStatement submit 402', () => client.tweetStatement('1'), 402, limit402, sdk.InsufficientCreditsError],
    ['tiktokProfile submit 402', () => client.tiktokProfile('https://www.tiktok.com/@a'), 402, limit402, sdk.InsufficientCreditsError],
    ['watch submit 402', () => client.watch('https://x.com/v'), 402, limit402, sdk.InsufficientCreditsError],
    ['transcribe submit 402 (limit_exceeded)', () => client.transcribe('https://x.com/v'), 402, legacy402, sdk.PaymentRequiredError],
    ['getTranscript 402', () => client.getTranscript({ video_url: 'x' }), 402, limit402, sdk.InsufficientCreditsError],
    ['uploadFile 402 (storage full)', () => client.uploadFile({ filePath: __filename }), 402, { status: 'error', error: 'storage_quota_exceeded', message: 'Storage full' }, sdk.StorageQuotaExceededError],
    ['watch.submit 429', () => client.watch.submit('https://x.com/v'), 429, jobs429, sdk.TooManyActiveJobsError],
    ['watch submit 400', () => client.watch('bad'), 400, { status: 'error', error: 'invalid_parameter', message: 'Bad URL' }, sdk.BadRequestError],
    ['transcribe submit 429', () => client.transcribe('https://x.com/v'), 429, jobs429, sdk.TooManyActiveJobsError],
    ['extractVideo.submit 429', () => client.extractVideo.submit({ video_url: 'https://x.com/v', schema: {} }), 429, jobs429, sdk.TooManyActiveJobsError],
    ['tweetStatement.submit 429', () => client.tweetStatement.submit('1'), 429, jobs429, sdk.TooManyActiveJobsError],
    ['getTranscript 429 (plain rate limit)', () => client.getTranscript({ video_url: 'x' }), 429, { status: 'error', error: 'rate_limit_exceeded', message: 'Slow down' }, sdk.RateLimitExceededError],
    ['transcribe submit 400', () => client.transcribe('bad'), 400, { status: 'error', error: 'invalid_parameter', message: 'Bad URL' }, sdk.BadRequestError],
    ['extractVideo submit 400 (invalid schema)', () => client.extractVideo({ video_url: 'https://x.com/v', schema: {} }), 400, { status: 'error', error: 'invalid_schema', message: 'Bad schema' }, sdk.BadRequestError],
    ['transcribe submit 401', () => client.transcribe('https://x.com/v'), 401, { status: 'error', error: 'invalid_api_key', message: 'Bad key' }, sdk.AuthenticationError],
    ['transcribe submit 403', () => client.transcribe('https://x.com/v'), 403, { status: 'error', error: 'access_denied', message: 'No permission' }, sdk.AccessDeniedError],
    ['tiktokSearch submit 503', () => client.tiktokSearch('ai'), 503, { status: 'error', error: 'system_overload', message: 'Busy', retry_after_seconds: 12 }, sdk.SystemOverloadError],
    ['uploadFile 404', () => client.uploadFile({ filePath: __filename }), 404, { status: 'error', error: 'not_found', message: 'Nope' }, sdk.NotFoundError],
    ['uploadFile 429', () => client.uploadFile({ filePath: __filename }), 429, { status: 'error', error: 'rate_limited', message: 'Slow down' }, sdk.RateLimitExceededError],
  ];
  for (const [label, call, status, data, Cls] of cases) {
    nextError = axiosError(status, data);
    const e = await call().then(() => null, (err) => err);
    assert(e instanceof Cls, `${label} throws ${Cls.name}`, e && `${e.name}: ${e.message}`);
    if (e) {
      assert(e.status_code === status && e.error_code === data.error, `${label} error carries status_code / error_code`);
      assert(e.message.includes(data.message), `${label} error message includes API message`);
    }
  }

  nextError = axiosError(429, { status: 'error', error: 'rate_limit_exceeded', message: 'Slow down' });
  const plain429 = await client.getTranscript({ video_url: 'x' }).catch((err) => err);
  assert(!(plain429 instanceof sdk.TooManyActiveJobsError), 'plain 429 is not TooManyActiveJobsError');

  nextError = axiosError(402, legacy402);
  const former402 = await client.transcribe('https://x.com/v').catch((err) => err);
  assert(former402 instanceof sdk.PaymentRequiredError && !(former402 instanceof sdk.InsufficientCreditsError),
    'the former code limit_exceeded is a plain PaymentRequiredError (4.0.0)');

  nextError = axiosError(402, { status: 'partial', error_code: 'insufficient_credits_video_search', data: { results: [], query: 'q', total_found: 0 } });
  const partial = await client.searchYouTube({ query: 'q', analyze: true });
  assert(partial.status === 'partial', 'searchYouTube 402 partial results still surface (not InsufficientCreditsError)');
  assert(partial.error_code === 'insufficient_credits_video_search' && partial.query === 'q', 'searchYouTube partial result carries error_code and query');
  assert(partial.next_cursor === null && partial.results.length === 0, 'searchYouTube partial result: next_cursor null when the API leaves it out');

  // The 5.0 partial answer: the videos found, analysed or not, with next_cursor, explanation and usage.
  nextError = axiosError(402, {
    status: 'partial',
    error_code: 'insufficient_credits_video_search',
    message: 'Credits ran out during video analysis. Returning partial results.',
    data: {
      results: [
        { id: 'a1', url: 'https://www.youtube.com/watch?v=a1', title: 'Analysed', is_short: false, is_live: false, is_upcoming: false, likes: 12, published_date: '2026-12-01', relevance_score: 0.7, people: ['Ada Example'] },
        { id: 'b2', url: 'https://www.youtube.com/watch?v=b2', title: 'Not reached', views: 900, published_at: '2026-12-19T10:00:00Z', is_short: true, is_live: false, is_upcoming: false },
      ],
      query: 'q', total_found: 2, next_cursor: 'c-after', explanation: 'Partial results — credit limit reached during analysis.',
    },
    usage: { charges: [{ service_type: 'search_request', quantity: 1, credits: 0.01 }], total_credits: 0.01, credits_remaining_after: 0 },
  });
  const partialNew = await client.searchYouTube({ query: 'q', analyze: true, include_usage: true });
  assert(partialNew.status === 'partial' && partialNew.error_code === 'insufficient_credits_video_search', 'searchYouTube 5.0 partial answer: status and error_code');
  assert(partialNew.results.length === 2 && partialNew.results.every((v) => v instanceof sdk.YouTubeAnalyzedVideo), 'searchYouTube 5.0 partial answer: results are YouTubeAnalyzedVideo');
  assert(partialNew.results[0].relevance_score === 0.7 && partialNew.results[0].people[0] === 'Ada Example', 'searchYouTube 5.0 partial answer: an analysed video has its analysis');
  assert(!('relevance_score' in partialNew.results[1]) && partialNew.results[1].is_short === true && partialNew.results[1].published_at === '2026-12-19T10:00:00Z', 'searchYouTube 5.0 partial answer: a video not reached has the listed fields only');
  assert(partialNew.next_cursor === 'c-after' && partialNew.total_found === 2 && partialNew.explanation.startsWith('Partial'), 'searchYouTube 5.0 partial answer: next_cursor, total_found, explanation');
  assert(partialNew.usage instanceof sdk.UsageBlock && partialNew.usage.credits_remaining_after === 0, 'searchYouTube 5.0 partial answer: usage');

  nextError = axiosError(402, { status: 'error', error: 'insufficient_credits', error_code: 'insufficient_credits', message: 'Not enough credits.' });
  const noCredits = await client.searchYouTube({ query: 'q', analyze: true }).catch((err) => err);
  assert(noCredits instanceof sdk.InsufficientCreditsError && noCredits instanceof sdk.PaymentRequiredError, 'searchYouTube 402 with status error throws InsufficientCreditsError, a PaymentRequiredError');

  // Without AI (the default) there is no partial result: a 402 throws.
  nextError = axiosError(402, { status: 'partial', error_code: 'insufficient_credits_video_search', data: { results: [], query: 'q', total_found: 0 } });
  const listPartial = await client.searchYouTube({ query: 'q' }).catch((err) => err);
  assert(listPartial instanceof sdk.PaymentRequiredError, 'searchYouTube without AI: a 402 throws PaymentRequiredError, never a partial result');

  nextError = axiosError(503, { status: 'error', error: 'system_overload', message: 'Busy', retry_after_seconds: 12 });
  const overload = await client.tiktokSearch('ai').catch((err) => err);
  assert(overload.retry_after_seconds === 12, 'SystemOverloadError.retry_after_seconds from response');

  nextError = new Error('socket hang up');
  const network = await client.transcribe('https://x.com/v').catch((err) => err);
  assert(network instanceof sdk.VidNavigatorError && network.status_code === undefined, 'network errors surface as VidNavigatorError');
  assert(network.task_id === undefined, 'submit errors have no task_id (no task was created)');
}

async function runLiveRoomTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key', axiosConfig: { timeout: 30000 } });
  const calls = [];
  const roomJSON = {
    id: '7705498471838665494', title: 'Night stream', url: 'https://www.tiktok.com/@streamer/live',
    status: 'live', ended_at: null, share_url: 'https://m.tiktok.com/share/live/7705498471838665494',
    started_at: '2026-11-07T16:00:00Z',
    author: { unique_id: 'streamer', followers: 18867, bio: 'Live every night', following: 9011 },
    stats: { viewers: 936, total_viewers: 4005, new_followers: 12 },
    hashtags: ['fr'], age_restricted: false, subscribers_only: false, chat_enabled: true, products: 2,
  };
  let reply = null;
  client.request = async (method, url, data, params, extraHeaders, minTimeoutMs) => {
    calls.push({ method, url, data, minTimeoutMs });
    return reply;
  };

  reply = {
    status: 'success',
    data: {
      room: roomJSON,
      comments: [{ id: '3', text: 'hello', language: 'fr', created_at: '2026-11-07T16:46:42.500Z',
                   author: { unique_id: 'bob', followers: 5 }, author_is_follower: true,
                   author_is_moderator: false, author_is_subscriber: false }],
      pinned_comment: null,
      intro: 'Welcome',
      top_viewers: [{ rank: 1, score: 300, user: { unique_id: 'bob' } }],
    },
    // The comments cost nothing more: 1 residential_request, as without them.
    usage: { charges: [{ service_type: 'residential_request', quantity: 1, credits: 0.005 }], total_credits: 0.005 },
  };
  const res = await client.getTikTokLiveRoom({ room_id: '7705498471838665494', include_comments: true, comments_limit: 10, include_usage: true });
  const call = calls.pop();
  assert(call.method === 'POST' && call.url === '/tiktok/live/room', 'getTikTokLiveRoom posts /tiktok/live/room');
  assert(call.data.room_id === '7705498471838665494' && call.data.include_comments === true && call.data.comments_limit === 10, 'getTikTokLiveRoom passes the request through');
  assert(call.minTimeoutMs === 120000, 'getTikTokLiveRoom asks for a 120 s minimum timeout');
  assert(res.room instanceof sdk.TikTokLiveRoomDetail && res.room instanceof sdk.TikTokLiveRoom, 'room parsed as TikTokLiveRoomDetail');
  assert(res.room.isLive && res.room.ended_at === null, 'TikTokLiveRoomDetail.isLive / ended_at');
  assert(res.room.stats.viewers === 936 && res.room.stats.total_viewers === 4005 && res.room.stats.new_followers === 12, 'TikTokLiveRoomDetail.stats');
  assert(!('likes' in res.room.stats) && !('shares' in res.room.stats), 'room stats carry no likes / shares');
  assert(res.room.author.bio === 'Live every night' && res.room.author.following === 9011, 'TikTokLiveRoomDetail.author bio / following');
  assert(res.room.chat_enabled === true && res.room.products === 2 && res.room.share_url.includes('/share/live/'), 'TikTokLiveRoomDetail details');
  assert(res.comments[0].created_at instanceof Date && res.comments[0].created_at.toISOString() === '2026-11-07T16:46:42.500Z', 'comment created_at Date');
  assert(res.comments[0].author.unique_id === 'bob' && res.comments[0].author_is_follower === true, 'comment author');
  assert(res.pinned_comment === null && res.intro === 'Welcome' && res.top_viewers[0].user.unique_id === 'bob', 'pinned_comment / intro / top_viewers');
  assert(res.usage instanceof sdk.UsageBlock, 'getTikTokLiveRoom result.usage');

  reply = { status: 'success', data: { room: { ...roomJSON, status: 'ended', ended_at: '2026-11-07T18:51:31Z' } } };
  const ended = await client.getTikTokLiveRoom({ username: '@streamer' });
  assert(!ended.room.isLive && ended.room.ended_at.toISOString() === '2026-11-07T18:51:31.000Z', 'ended room');
  assert(ended.comments === undefined && ended.top_viewers === undefined && ended.usage === undefined, 'no chat fields without include_comments');

  calls.length = 0;
  for (const bad of [{}, { room_id: '1', username: 'a' }, { username: 'a', url: 'https://www.tiktok.com/@a/live' }]) {
    const err = await client.getTikTokLiveRoom(bad).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('exactly one'), `getTikTokLiveRoom refuses ${JSON.stringify(bad)}`);
  }
  const unsafe = await client.getTikTokLiveRoom({ room_id: 7705498471838665494 }).catch((e) => e);
  assert(unsafe instanceof sdk.VidNavigatorError && unsafe.message.includes('string'), 'getTikTokLiveRoom refuses a room_id number past 2^53');
  assert(calls.length === 0, 'refused calls never reach the API');
  await client.getTikTokLiveRoom({ room_id: 123 });
  assert(calls.pop().data.room_id === '123', 'getTikTokLiveRoom sends a small numeric room_id as a string');

  // The timeout is raised for this call only, and never lowered.
  const seen = [];
  const real = new sdk.VidNavigatorClient({ apiKey: 'k', axiosConfig: { timeout: 30000 } });
  real.client.request = async (config) => { seen.push(config.timeout); return { data: reply }; };
  await real.getTikTokLiveRoom({ url: 'https://www.tiktok.com/@streamer/live' });
  real.client.defaults.timeout = 300000;
  await real.getTikTokLiveRoom({ url: 'https://www.tiktok.com/@streamer/live' });
  real.client.defaults.timeout = 0;
  await real.getTikTokLiveRoom({ url: 'https://www.tiktok.com/@streamer/live' });
  assert(seen[0] === 120000 && seen[1] === 300000 && seen[2] === undefined, `LIVE room timeout raised, never lowered (${seen})`);
}

// --- TikTok LIVE transcription ---
const LIVE_SESSION_ID = '3f0c1c1e-7a52-4d0e-9a3b-0d2f8c1b7e55';
const OTHER_LIVE_SESSION_ID = '9b2e4d7a-1c3f-4e5a-8b6d-2f1a0c9e8d7b';
// A real room id: 19 digits, more than a JavaScript number holds.
const LIVE_ROOM_ID = '7705498471838665494';

function liveSessionJSON(overrides = {}) {
  return {
    id: LIVE_SESSION_ID, status: 'listening', end_reason: null, error: null,
    room: { id: LIVE_ROOM_ID, title: 'Night stream', url: 'https://www.tiktok.com/@streamer/live', author: { unique_id: 'streamer', nickname: 'The Streamer' } },
    language: null, include_partials: true, include_speakers: true, max_duration_minutes: 60,
    created_at: '2026-12-03T11:18:20.000Z', started_at: '2026-12-03T11:18:21.500Z', ended_at: null,
    duration_seconds: 103.3, segments_count: 57, stop_requested: false,
    ...overrides,
  };
}

function liveSegmentJSON(seq, text, overrides = {}) {
  return { seq, start: seq * 6 - 4.5, end: seq * 6, text, language: 'en', speaker: 'A', timestamp: '2026-12-03T11:20:03.290Z', ...overrides };
}

async function runLiveTranscriptionTests() {
  assert(String(Number(LIVE_ROOM_ID)) !== LIVE_ROOM_ID, 'the test room id does not survive a JavaScript number');

  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key', axiosConfig: { timeout: 30000 } });
  const calls = [];
  let reply = null;
  client.request = async (method, url, data, params, extraHeaders, minTimeoutMs) => {
    calls.push({ method, url, data, params, minTimeoutMs });
    return reply;
  };

  // Start
  const startData = {
    session: liveSessionJSON({ status: 'starting', started_at: null, duration_seconds: 0, segments_count: 0 }),
    events_url: `/v1/tiktok/live/transcribe/events?session_id=${LIVE_SESSION_ID}`,
    check_status_url: `/v1/tiktok/live/transcribe/${LIVE_SESSION_ID}`,
  };
  reply = { status: 'success', data: startData };
  const request = {
    room_id: LIVE_ROOM_ID, language: 'en', max_duration_minutes: 90, include_partials: true,
    include_speakers: true, webhook_url: 'https://example.com/hooks/vidnavigator',
  };
  const started = await client.startTikTokLiveTranscription(request);
  let call = calls.pop();
  assert(call.method === 'POST' && call.url === '/tiktok/live/transcribe', 'startTikTokLiveTranscription posts /tiktok/live/transcribe');
  assert(JSON.stringify(call.data) === JSON.stringify(request), 'startTikTokLiveTranscription passes the request through');
  assert(call.data.room_id === LIVE_ROOM_ID && typeof call.data.room_id === 'string', 'startTikTokLiveTranscription sends room_id as the string it was given');
  assert(call.minTimeoutMs === 120000, 'startTikTokLiveTranscription asks for a 120 s minimum timeout');
  assert(started.session instanceof sdk.TikTokLiveTranscriptionSession && started.session.id === LIVE_SESSION_ID, 'start result: session parsed');
  assert(started.session.status === 'starting' && started.session.isActive === true, 'session.status / isActive while starting');
  assert(started.session.started_at === null && started.session.ended_at === null && started.session.end_reason === null && started.session.error === null, 'session: nulls of a session that just started');
  assert(started.session.created_at instanceof Date && started.session.created_at.toISOString() === '2026-12-03T11:18:20.000Z', 'session.created_at is a Date');
  assert(typeof started.session.room.id === 'string' && started.session.room.id === LIVE_ROOM_ID, 'session.room.id stays the string the API sent, digit for digit');
  assert(started.session.room.author.unique_id === 'streamer' && started.session.room.url.endsWith('/@streamer/live'), 'session.room author / url');
  assert(started.session.include_partials === true && started.session.include_speakers === true && started.session.max_duration_minutes === 60, 'session options');
  assert(started.events_url === startData.events_url && started.check_status_url === startData.check_status_url, 'start result: events_url / check_status_url');

  await client.startTikTokLiveTranscription({ username: '@streamer' });
  assert(JSON.stringify(calls.pop().data) === '{"username":"@streamer"}', 'startTikTokLiveTranscription by username sends nothing else');
  await client.startTikTokLiveTranscription({ url: 'https://www.tiktok.com/@streamer/live', include_partials: false });
  assert(calls.pop().data.url === 'https://www.tiktok.com/@streamer/live', 'startTikTokLiveTranscription by url');

  for (const bad of [{}, { room_id: '1', username: 'a' }, { username: 'a', url: 'https://www.tiktok.com/@a/live' }, { language: 'en' }]) {
    const err = await client.startTikTokLiveTranscription(bad).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('exactly one'), `startTikTokLiveTranscription refuses ${JSON.stringify(bad)}`);
  }
  const unsafe = await client.startTikTokLiveTranscription({ room_id: 7705498471838665494 }).catch((e) => e);
  assert(unsafe instanceof sdk.VidNavigatorError && unsafe.message.includes('string'), 'startTikTokLiveTranscription refuses a room_id number past 2^53');
  assert(calls.length === 0, 'refused start calls never reach the API');
  await client.startTikTokLiveTranscription({ room_id: 123 });
  assert(calls.pop().data.room_id === '123', 'startTikTokLiveTranscription sends a small numeric room_id as a string');

  // List
  reply = { status: 'success', data: { sessions: [liveSessionJSON(), liveSessionJSON({ id: OTHER_LIVE_SESSION_ID, status: 'ended', end_reason: 'live_ended', ended_at: '2026-12-03T12:00:00.000Z' })] } };
  const active = await client.listTikTokLiveTranscriptions();
  call = calls.pop();
  assert(call.method === 'GET' && call.url === '/tiktok/live/transcribe' && call.params === undefined && call.data === undefined, 'listTikTokLiveTranscriptions gets /tiktok/live/transcribe, no query by default');
  assert(active.sessions.length === 2 && active.sessions.every((s) => s instanceof sdk.TikTokLiveTranscriptionSession), 'listTikTokLiveTranscriptions parses the sessions');
  assert(active.sessions[1].status === 'ended' && !active.sessions[1].isActive && active.sessions[1].end_reason === 'live_ended' && active.sessions[1].ended_at.toISOString() === '2026-12-03T12:00:00.000Z', 'an ended session: end_reason / ended_at / isActive');
  await client.listTikTokLiveTranscriptions({ status: 'all' });
  assert(calls.pop().params.status === 'all', 'listTikTokLiveTranscriptions passes status');
  reply = { status: 'success', data: { sessions: [] } };
  assert((await client.listTikTokLiveTranscriptions({ status: 'active' })).sessions.length === 0 && calls.pop().params.status === 'active', 'listTikTokLiveTranscriptions with no session');

  // Get
  reply = {
    status: 'success',
    data: {
      session: liveSessionJSON(),
      segments: [liveSegmentJSON(56, 'Where are you from?', { speaker: 'B' }), liveSegmentJSON(57, "I'm from Gambia.", { language: null, speaker: undefined, timestamp: null })],
      partial: { text: 'And how', start: 343.1 },
      pagination: { after_seq: 55, next_after_seq: 57, has_more: false },
    },
  };
  const page = await client.getTikTokLiveTranscription(LIVE_SESSION_ID, { after_seq: 55, limit: 2 });
  call = calls.pop();
  assert(call.method === 'GET' && call.url === `/tiktok/live/transcribe/${LIVE_SESSION_ID}`, 'getTikTokLiveTranscription gets /tiktok/live/transcribe/{session_id}');
  assert(call.params.after_seq === 55 && call.params.limit === 2, 'getTikTokLiveTranscription passes after_seq / limit');
  assert(page.session instanceof sdk.TikTokLiveTranscriptionSession && page.session.segments_count === 57 && page.session.duration_seconds === 103.3, 'get result: session');
  assert(page.segments.length === 2 && page.segments.every((s) => s instanceof sdk.TikTokLiveTranscriptSegment), 'get result: segments parsed');
  assert(page.segments[0].seq === 56 && page.segments[0].start === 331.5 && page.segments[0].end === 336 && page.segments[0].text === 'Where are you from?' && page.segments[0].speaker === 'B', 'segment fields');
  assert(page.segments[0].timestamp instanceof Date && page.segments[0].timestamp.toISOString() === '2026-12-03T11:20:03.290Z', 'segment.timestamp is a Date');
  assert(page.segments[1].language === null && page.segments[1].speaker === null && page.segments[1].timestamp === null, 'segment without language / speaker / timestamp');
  assert(page.partial.text === 'And how' && page.partial.start === 343.1, 'get result: partial');
  assert(page.pagination.after_seq === 55 && page.pagination.next_after_seq === 57 && page.pagination.has_more === false, 'get result: pagination');

  reply = { status: 'success', data: { session: liveSessionJSON({ include_partials: false }), segments: [], partial: null, pagination: { after_seq: 57, next_after_seq: 57, has_more: false } } };
  const empty = await client.getTikTokLiveTranscription(LIVE_SESSION_ID, { after_seq: 0 });
  call = calls.pop();
  assert(call.params.after_seq === 0 && !('limit' in call.params), 'getTikTokLiveTranscription sends after_seq 0, and no limit when none is given');
  assert(empty.segments.length === 0 && empty.partial === null, 'get result with nothing new');
  await client.getTikTokLiveTranscription(LIVE_SESSION_ID);
  assert(calls.pop().params === undefined, 'getTikTokLiveTranscription without query');
  await client.getTikTokLiveTranscription('a/b?c');
  assert(calls.pop().url === '/tiktok/live/transcribe/a%2Fb%3Fc', 'getTikTokLiveTranscription encodes the session id in the path');

  // Stop
  reply = { status: 'success', data: { session: liveSessionJSON({ stop_requested: true }) } };
  const stopping = await client.stopTikTokLiveTranscription(LIVE_SESSION_ID);
  call = calls.pop();
  assert(call.method === 'DELETE' && call.url === `/tiktok/live/transcribe/${LIVE_SESSION_ID}` && call.data === undefined, 'stopTikTokLiveTranscription deletes /tiktok/live/transcribe/{session_id}');
  assert(stopping.session instanceof sdk.TikTokLiveTranscriptionSession && stopping.session.stop_requested === true && stopping.session.isActive, 'stop result: stop_requested until the session has ended');
  reply = { status: 'success', data: { session: liveSessionJSON({ status: 'ended', end_reason: 'stopped', ended_at: '2026-12-03T11:20:10.000Z' }) } };
  const stopped = await client.stopTikTokLiveTranscription(LIVE_SESSION_ID);
  assert(stopped.session.status === 'ended' && stopped.session.end_reason === 'stopped' && stopped.session.stop_requested === false, 'stop result of a session already over');

  calls.length = 0;
  for (const [label, attempt] of [
    ['getTikTokLiveTranscription', () => client.getTikTokLiveTranscription('')],
    ['getTikTokLiveTranscription (undefined)', () => client.getTikTokLiveTranscription(undefined)],
    ['stopTikTokLiveTranscription', () => client.stopTikTokLiveTranscription('')],
  ]) {
    const err = await attempt().catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('session_id'), `${label} refuses an empty session id`);
  }
  assert(calls.length === 0, 'calls without a session id never reach the API');

  // A failed session, and the defaults of fields a server would not send.
  const failed = sdk.TikTokLiveTranscriptionSession.fromJSON(liveSessionJSON({ status: 'failed', error: { code: 'stream_unavailable', message: 'The sound of the LIVE could not be read.' } }));
  assert(failed.status === 'failed' && !failed.isActive && failed.error.code === 'stream_unavailable', 'a failed session carries its error');
  const bare = sdk.TikTokLiveTranscriptionSession.fromJSON({ id: 's', status: 'listening' });
  assert(bare.segments_count === 0 && bare.duration_seconds === 0 && bare.stop_requested === false && bare.language === null && bare.created_at === null && JSON.stringify(bare.room) === '{}', 'session defaults');

  // 201 (started) and 200 (already running) are both a success, through the real request path.
  const real = new sdk.VidNavigatorClient({ apiKey: 'k' });
  const http = makeHttpStub(real);
  http.on('POST /tiktok/live/transcribe', [201, { status: 'success', data: startData }], [200, { status: 'success', data: { ...startData, session: liveSessionJSON() } }]);
  const first = await real.startTikTokLiveTranscription({ room_id: LIVE_ROOM_ID });
  const again = await real.startTikTokLiveTranscription({ room_id: LIVE_ROOM_ID });
  assert(first.session.id === LIVE_SESSION_ID && first.session.status === 'starting', 'startTikTokLiveTranscription: a 201 is the session started');
  assert(again.session.id === first.session.id && again.session.status === 'listening', 'startTikTokLiveTranscription: a 200 is the running session, the same id');
  assert(http.calls.length === 2 && http.calls[0].timeout === undefined, 'start without an axios timeout sets none');
  http.on('DELETE /tiktok/live/transcribe/' + LIVE_SESSION_ID, [200, { status: 'success', data: { session: liveSessionJSON({ stop_requested: true }) } }]);
  assert((await real.stopTikTokLiveTranscription(LIVE_SESSION_ID)).session.stop_requested === true && http.last().method === 'DELETE', 'stopTikTokLiveTranscription through the real request path');
}

async function runLiveTranscriptionErrorTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const http = makeHttpStub(client);
  const error = (code, message, extra = {}) => ({ status: 'error', error: code, error_code: code, message, ...extra });
  const START = 'POST /tiktok/live/transcribe';
  const ONE = `/tiktok/live/transcribe/${LIVE_SESSION_ID}`;
  const start = () => client.startTikTokLiveTranscription({ room_id: LIVE_ROOM_ID });
  const cases = [
    ['start 409 live_ended', START, start, 409, error('live_ended', 'This TikTok LIVE is not on air'), sdk.LiveEndedError],
    ['start 429 too_many_active_sessions', START, start, 429, error('too_many_active_sessions', 'Your organization already transcribes 5 LIVE rooms at once'), sdk.TooManyActiveSessionsError],
    ['start 429 rate_limit_exceeded', START, start, 429, error('rate_limit_exceeded', 'Too many requests'), sdk.RateLimitExceededError],
    ['start 503 system_overload', START, start, 503, error('system_overload', 'LIVE transcription is at full capacity right now', { retry_after_seconds: 60 }), sdk.SystemOverloadError],
    ['start 503 service_unavailable', START, start, 503, error('service_unavailable', 'Temporarily unavailable'), sdk.SystemOverloadError],
    ['start 404 live_not_found', START, start, 404, error('live_not_found', 'No TikTok LIVE room found'), sdk.NotFoundError],
    ['start 403 access_denied', START, start, 403, error('access_denied', 'TikTok LIVE transcription is not enabled for your organization'), sdk.AccessDeniedError],
    ['start 502 live_room_unavailable', START, start, 502, error('live_room_unavailable', 'TikTok did not serve this LIVE room'), sdk.ServerError],
    ['start 402 insufficient_credits', START, start, 402, error('insufficient_credits', 'Insufficient credits'), sdk.InsufficientCreditsError],
    ['start 400 invalid_parameter', START, start, 400, error('invalid_parameter', 'Provide exactly one of room_id, username or url'), sdk.BadRequestError],
    ['start 400 request_body_required', START, start, 400, error('request_body_required', 'Please provide room_id, username or url'), sdk.BadRequestError],
    ['start 401', START, start, 401, error('invalid_api_key', 'Invalid API key'), sdk.AuthenticationError],
    ['get 404 session_not_found', `GET ${ONE}`, () => client.getTikTokLiveTranscription(LIVE_SESSION_ID), 404, error('session_not_found', 'No LIVE transcription session with this id'), sdk.NotFoundError],
    ['get 400 invalid_parameter', `GET ${ONE}`, () => client.getTikTokLiveTranscription(LIVE_SESSION_ID, { limit: 9999 }), 400, error('invalid_parameter', 'limit must be an integer from 1 to 500'), sdk.BadRequestError],
    ['get 403 access_denied', `GET ${ONE}`, () => client.getTikTokLiveTranscription(LIVE_SESSION_ID), 403, error('access_denied', 'Not enabled for your organization'), sdk.AccessDeniedError],
    ['stop 404 session_not_found', `DELETE ${ONE}`, () => client.stopTikTokLiveTranscription(LIVE_SESSION_ID), 404, error('session_not_found', 'No LIVE transcription session with this id'), sdk.NotFoundError],
    ['stop 429 rate_limit_exceeded', `DELETE ${ONE}`, () => client.stopTikTokLiveTranscription(LIVE_SESSION_ID), 429, error('rate_limit_exceeded', 'Too many requests'), sdk.RateLimitExceededError],
    ['list 403 access_denied', 'GET /tiktok/live/transcribe', () => client.listTikTokLiveTranscriptions(), 403, error('access_denied', 'Not enabled for your organization'), sdk.AccessDeniedError],
    ['list 400 invalid_parameter', 'GET /tiktok/live/transcribe', () => client.listTikTokLiveTranscriptions({ status: 'nope' }), 400, error('invalid_parameter', 'status must be "active" or "all"'), sdk.BadRequestError],
  ];
  const thrown = {};
  for (const [label, route, call, status, body, Cls] of cases) {
    http.on(route, [status, body]);
    const e = await call().then(() => null, (err) => err);
    thrown[label] = e;
    assert(e instanceof Cls && e.name === Cls.name, `${label} throws ${Cls.name}`, e && `${e.name}: ${e.message}`);
    if (e) {
      assert(e.status_code === status && e.error_code === body.error, `${label} error carries status_code / error_code`);
      assert(e.message.includes(body.message) && e.error_message === body.message, `${label} error message is the API's`);
    }
  }
  const tooMany = thrown['start 429 too_many_active_sessions'];
  assert(!(tooMany instanceof sdk.RateLimitExceededError) && !(tooMany instanceof sdk.TooManyActiveJobsError), 'too_many_active_sessions is not a rate limit: not a RateLimitExceededError');
  assert(!(thrown['start 429 rate_limit_exceeded'] instanceof sdk.TooManyActiveSessionsError), 'a plain 429 on start is not TooManyActiveSessionsError');
  assert(thrown['start 503 system_overload'].retry_after_seconds === 60, 'system_overload on start carries retry_after_seconds');
  assert(thrown['start 503 service_unavailable'].retry_after_seconds === undefined, 'service_unavailable has no retry_after_seconds');
  assert(!(thrown['start 409 live_ended'] instanceof sdk.ScenesNotAvailableError), 'live_ended is not ScenesNotAvailableError');
  assert(thrown['start 404 live_not_found'].error_code === 'live_not_found' && thrown['get 404 session_not_found'].error_code === 'session_not_found', 'the two 404 are told apart by error_code');
}

const sseEncoder = new TextEncoder();

/** One Server-Sent Event as the API writes it: an `id` line when it has one, `event`, one `data` line. */
function sseEvent(event, data, id) {
  return `${id !== undefined ? `id: ${id}\n` : ''}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/**
 * A fake `fetch` for the event stream. Each call takes the next scripted connection:
 * `{ chunks, end }` answers 200 with these chunks (strings or bytes) and then closes (`close`, the
 * default), breaks (`error`) or stays open and silent (`hang`); `{ status, body }` answers an HTTP
 * error; `{ fail }` rejects like a network failure. The responses are real `Response` objects.
 */
function makeStreamFetch(connections) {
  const calls = [];
  const fetchStub = async (url, init) => {
    const plan = connections[calls.length];
    const call = { url, init, headers: init && init.headers, cancelled: false };
    calls.push(call);
    // More connections than the test planned: refuse, so that a reconnection loop cannot spin.
    if (!plan) return new Response(JSON.stringify({ status: 'error', error: 'unplanned_connection', message: 'unplanned' }), { status: 400 });
    if (plan.fail) throw plan.fail;
    if (plan.status === 204) return new Response(null, { status: 204 });
    if (plan.status) return new Response(plan.body === undefined ? 'Bad Gateway' : JSON.stringify(plan.body), { status: plan.status });
    const chunks = plan.chunks || [];
    let next = 0;
    const body = new ReadableStream({
      async pull(controller) {
        if (next < chunks.length) {
          if (plan.delayMs) await new Promise((resolve) => setTimeout(resolve, plan.delayMs));
          const chunk = chunks[next++];
          controller.enqueue(typeof chunk === 'string' ? sseEncoder.encode(chunk) : chunk);
        } else if (plan.end === 'error') {
          controller.error(new TypeError('terminated'));
        } else if (plan.end === 'hang') {
          await new Promise(() => {});
        } else {
          controller.close();
        }
      },
      cancel() { call.cancelled = true; },
    }, { highWaterMark: 0 });
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  };
  return { fetch: fetchStub, calls };
}

async function collectEvents(iterable) {
  const events = [];
  for await (const event of iterable) events.push(event);
  return events;
}

/** A client whose event stream reads the scripted connections. */
function makeStreamClient(connections, config = {}) {
  const stub = makeStreamFetch(connections);
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key', fetch: stub.fetch, ...config });
  return { client, calls: stub.calls };
}

async function runLiveEventStreamTests() {
  const S1 = LIVE_SESSION_ID;
  const S2 = OTHER_LIVE_SESSION_ID;
  const EVENTS_URL = 'https://api.vidnavigator.com/v1/tiktok/live/transcribe/events';
  const startedData = { session_id: S1, status: 'listening', started_at: '2026-12-03T11:18:21.500Z' };
  const endedData = { session_id: S1, status: 'ended', end_reason: 'stopped', error: null, duration_seconds: 18.2, segments_count: 3, ended_at: '2026-12-03T11:18:40.000Z' };
  const finalData = (seq, text, sessionId = S1) => ({ session_id: sessionId, ...liveSegmentJSON(seq, text) });
  const spoken = 'Bonjour à tous, ça va ? 🎤 مرحبا';

  // --- Parsing: everything a stream can hold, read in one piece ---
  const everything =
    'retry: 3000\n\n' +
    ': keep-alive\n\n' +
    sseEvent('started', startedData, 41) +
    sseEvent('final', finalData(1, spoken), 42) +
    sseEvent('partial', { session_id: S1, text: 'And now', start: 7.5 }) +
    // One JSON object over two data lines, with CRLF line ends.
    `id: 43\r\nevent: final\r\ndata: {"session_id":"${S1}","seq":2,"start":7.5,\r\ndata: "end":12,"text":"Two lines.","language":"en","timestamp":null}\r\n\r\n` +
    // CR alone as a line end, and no space after the colons.
    `id:44\revent:final\rdata:${JSON.stringify(finalData(3, 'Third.'))}\r\r` +
    ': keep-alive\n\n' +
    sseEvent('some_future_event', { session_id: S1, anything: true }, 45) +
    'id: 46\nevent: final\ndata: {not json\n\n' +
    `data: ${JSON.stringify({ session_id: S1 })}\n\n` +
    sseEvent('final', { seq: 9, text: 'No session.' }, 47) +
    sseEvent('ended', endedData, 48) +
    // Cut before its blank line: an event that is not complete is never delivered.
    `id: 49\nevent: final\ndata: ${JSON.stringify(finalData(4, 'Cut.'))}\n`;
  const allBytes = sseEncoder.encode(everything);

  const whole = makeStreamClient([{ chunks: [allBytes] }]);
  const events = await collectEvents(whole.client.streamTikTokLiveTranscriptionEvents({ reconnect: false }));
  assert(events.map((e) => e.event).join(',') === 'started,final,partial,final,final,ended', `stream yields the known, complete events in order (${events.map((e) => e.event)})`);
  assert(events.map((e) => e.id).join(',') === '41,42,,43,44,48', 'event ids are numbers; a partial has none');
  assert(events.every((e) => e.session_id === S1), 'every event carries session_id');
  assert(typeof events[0].id === 'number' && events[2].id === null, 'event.id is a number, or null on a partial');
  assert(events[0].data.status === 'listening' && events[0].data.started_at instanceof Date && events[0].data.started_at.toISOString() === '2026-12-03T11:18:21.500Z', 'started event data');
  assert(events[1].data instanceof sdk.TikTokLiveTranscriptSegment && events[1].data.seq === 1 && events[1].data.text === spoken, 'final event carries a TikTokLiveTranscriptSegment, text intact');
  assert(events[1].data.speaker === 'A' && events[1].data.language === 'en' && events[1].data.start === 1.5 && events[1].data.end === 6 && events[1].data.timestamp instanceof Date, 'final segment fields');
  assert(!('session_id' in events[1].data), 'the segment of a final event has no session_id of its own');
  assert(events[2].data.text === 'And now' && events[2].data.start === 7.5, 'partial event data');
  assert(events[3].data.seq === 2 && events[3].data.text === 'Two lines.' && events[3].data.end === 12 && events[3].data.timestamp === null, 'data over several lines is joined (CRLF line ends)');
  assert(events[4].data.seq === 3 && events[4].data.text === 'Third.', 'CR line ends, no space after the colon');
  assert(events[5].data.status === 'ended' && events[5].data.end_reason === 'stopped' && events[5].data.error === null && events[5].data.duration_seconds === 18.2 && events[5].data.segments_count === 3 && events[5].data.ended_at.toISOString() === '2026-12-03T11:18:40.000Z', 'ended event data');
  assert(whole.calls.length === 1, 'reconnect: false reads one connection');

  // The request.
  const sent = whole.calls[0];
  assert(sent.url === EVENTS_URL, `stream connects to the events endpoint, no query by default (${sent.url})`);
  assert(sent.init.method === 'GET' && sent.headers.Accept === 'text/event-stream', 'stream sends GET with Accept: text/event-stream');
  assert(sent.headers['X-API-Key'] === 'test-key' && sent.headers['User-Agent'] === `vidnavigator-js/${sdk.SDK_VERSION}`, 'stream sends the API key and the SDK user agent');
  assert(!('Last-Event-ID' in sent.headers), 'the first connection has no Last-Event-ID');
  assert(sent.init.signal instanceof AbortSignal, 'the connection can be aborted');

  // --- Chunks cut anywhere give the same events ---
  const snapshot = JSON.stringify(events);
  const byteByByte = makeStreamClient([{ chunks: Array.from(allBytes, (byte) => Uint8Array.of(byte)) }]);
  assert(JSON.stringify(await collectEvents(byteByByte.client.streamTikTokLiveTranscriptionEvents({ reconnect: false }))) === snapshot, 'one byte per chunk: the same events');
  const cutAt = (index) => [allBytes.slice(0, index), allBytes.slice(index)];
  const indexOfBytes = (needle) => {
    const bytes = sseEncoder.encode(needle);
    for (let i = 0; i + bytes.length <= allBytes.length; i++) if (bytes.every((b, j) => allBytes[i + j] === b)) return i;
    return -1;
  };
  const cuts = [
    ['inside a 4-byte character', indexOfBytes('🎤') + 2],
    ['inside a 2-byte character', indexOfBytes('ç') + 1],
    ['between CR and LF', indexOfBytes('\r\n') + 1],
    ['between two CR line ends', indexOfBytes('\r\r') + 1],
    ['inside a field name', indexOfBytes('event: final') + 3],
    ['inside the JSON of a data line', indexOfBytes('"text":"Third."') + 9],
    ['before the blank line that ends an event', indexOfBytes(sseEvent('ended', endedData, 48)) - 1],
  ];
  for (const [label, index] of cuts) {
    const cut = makeStreamClient([{ chunks: cutAt(index) }]);
    const got = JSON.stringify(await collectEvents(cut.client.streamTikTokLiveTranscriptionEvents({ reconnect: false })));
    assert(index > 0 && got === snapshot, `a chunk cut ${label}: the same events`);
  }

  // --- session_id: the query, and finishing after that session's `ended` ---
  {
    const { client, calls } = makeStreamClient([{
      chunks: [
        sseEvent('started', startedData, 1) + sseEvent('final', finalData(1, 'One.'), 2),
        sseEvent('ended', { ...endedData, session_id: S2 }, 3) + sseEvent('ended', endedData, 4) + sseEvent('final', finalData(2, 'After the end.'), 5),
      ],
      end: 'hang',
    }]);
    const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ session_id: S1, after: 0 }));
    assert(calls[0].url === `${EVENTS_URL}?session_id=${S1}&after=0`, `session_id and after go in the query (${calls[0].url})`);
    assert(!('Last-Event-ID' in calls[0].headers), 'after is not sent as Last-Event-ID on the first connection');
    assert(got.map((e) => `${e.event}:${e.session_id === S1 ? 1 : 2}`).join(',') === 'started:1,final:1,ended:2,ended:1', 'with session_id the stream finishes by itself after that session\'s ended event');
    assert(calls.length === 1 && calls[0].cancelled && calls[0].init.signal.aborted, 'finishing closes the connection: reader cancelled, request aborted');
  }
  {
    // Without session_id an `ended` event is one event among others.
    const { client } = makeStreamClient([{ chunks: [sseEvent('ended', endedData, 1) + sseEvent('started', { ...startedData, session_id: S2 }, 2)] }]);
    const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ reconnect: false }));
    assert(got.length === 2 && got[1].session_id === S2, 'without session_id the stream goes on after an ended event');
  }

  // --- Reconnection with Last-Event-ID ---
  await withFakeClock(async (delays) => {
    const { client, calls } = makeStreamClient([
      { chunks: ['retry: 3000\n\n', sseEvent('started', startedData, 5) + sseEvent('final', finalData(1, 'One.'), 6), sseEvent('partial', { session_id: S1, text: 'Tw', start: 7 })] },
      { chunks: [sseEvent('final', finalData(2, 'Two.'), 7)], end: 'error' },
      { fail: new TypeError('fetch failed', { cause: new Error('connect ECONNREFUSED 127.0.0.1:443') }) },
      { status: 503, body: { status: 'error', error: 'service_unavailable', message: 'Restarting' } },
      { status: 502 },
      { chunks: [': keep-alive\n\n'], end: 'hang' },
      { chunks: [sseEvent('final', finalData(3, 'Three.'), 8) + sseEvent('ended', endedData, 9)], end: 'hang' },
    ]);
    const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ session_id: S1 }));
    assert(got.map((e) => (e.event === 'final' ? `final${e.data.seq}` : e.event)).join(',') === 'started,final1,partial,final2,final3,ended', 'across reconnections every event arrives once, in order');
    assert(calls.length === 7, `the stream reconnects after a close, a broken read, a failed connection, a 5xx and a silent connection (${calls.length} connections)`);
    assert(calls.map((c) => c.headers['Last-Event-ID']).join(',') === ',6,7,7,7,7,7', `each reconnection sends the last event id as Last-Event-ID (${calls.map((c) => c.headers['Last-Event-ID'])})`);
    assert(calls[0].url === `${EVENTS_URL}?session_id=${S1}` && calls[1].url === `${EVENTS_URL}?session_id=${S1}&after=6` && calls[6].url === `${EVENTS_URL}?session_id=${S1}&after=7`, 'a reconnection also puts the last event id in after');
    assert(calls.slice(0, 6).every((c) => c.init.signal.aborted), 'every connection left behind is aborted');
    assert(calls[5].cancelled, 'the reader of a silent connection is cancelled');
    const waits = delays.filter((ms) => ms !== 60000);
    assert(waits.join(',') === '3000,3000,6000,12000,24000,3000', `the wait is the server's retry, doubled with each attempt in a row that fails (${waits})`);
    assert(delays.includes(60000), 'a connection is watched for 60 s of silence');
  });

  await withFakeClock(async (delays) => {
    const down = { fail: new TypeError('fetch failed') };
    const { client, calls } = makeStreamClient([
      { chunks: [sseEvent('final', finalData(1, 'One.'), 1)] },
      down, down, down, down, down, down, down,
      { chunks: [sseEvent('ended', endedData, 2)] },
    ]);
    const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ session_id: S1, after: 0 }));
    const waits = delays.filter((ms) => ms !== 60000);
    assert(got.length === 2 && calls.length === 9, 'the stream outlasts a long outage');
    assert(waits.join(',') === '1000,2000,4000,8000,16000,30000,30000,30000', `without a retry from the server the wait starts at 1 s and is capped at 30 s (${waits})`);
    assert(calls[1].url.endsWith('&after=1') && calls[1].headers['Last-Event-ID'] === '1', 'the last event id replaces the after given at the start');
  });

  await withFakeClock(async () => {
    // Nothing received yet when the connection drops: the after given at the start is sent again.
    const { client, calls } = makeStreamClient([{ chunks: [': keep-alive\n\n'] }, { chunks: [sseEvent('ended', endedData, 3)] }]);
    await collectEvents(client.streamTikTokLiveTranscriptionEvents({ session_id: S1, after: 2 }));
    assert(calls.length === 2 && calls[1].url === `${EVENTS_URL}?session_id=${S1}&after=2` && !('Last-Event-ID' in calls[1].headers), 'a reconnection before any event repeats the after given at the start');
  });

  // --- reconnect: false ---
  {
    const closed = makeStreamClient([{ chunks: [sseEvent('final', finalData(1, 'One.'), 1)] }]);
    const got = await collectEvents(closed.client.streamTikTokLiveTranscriptionEvents({ session_id: S1, reconnect: false }));
    assert(got.length === 1 && closed.calls.length === 1, 'reconnect: false ends when the server closes the connection');
    const broken = makeStreamClient([{ chunks: [sseEvent('final', finalData(1, 'One.'), 1)], end: 'error' }]);
    const seen = [];
    const err = await (async () => { for await (const e of broken.client.streamTikTokLiveTranscriptionEvents({ reconnect: false })) seen.push(e); })().then(() => null, (e) => e);
    assert(seen.length === 1 && err instanceof sdk.VidNavigatorError && /interrupted/.test(err.message) && broken.calls.length === 1, 'reconnect: false throws when the connection breaks', err && err.message);
  }

  // --- Refusals at connect time are thrown, never retried ---
  const refuse = (code, message) => ({ status: 'error', error: code, error_code: code, message });
  const refusals = [
    [401, refuse('invalid_api_key', 'Invalid API key'), sdk.AuthenticationError],
    [403, refuse('access_denied', 'TikTok LIVE transcription is not enabled for your organization'), sdk.AccessDeniedError],
    [404, refuse('session_not_found', 'No LIVE transcription session with this id in your organization'), sdk.NotFoundError],
    [429, refuse('rate_limit_exceeded', 'Too many requests'), sdk.RateLimitExceededError],
    [400, refuse('invalid_parameter', 'after (or the Last-Event-ID header) must be an event id'), sdk.BadRequestError],
    [503, { ...refuse('system_overload', 'Busy'), retry_after_seconds: 30 }, sdk.SystemOverloadError],
    [500, refuse('internal_server_error', 'An unexpected error occurred'), sdk.ServerError],
  ];
  for (const [status, body, Cls] of refusals) {
    const { client, calls } = makeStreamClient([{ status, body }]);
    const err = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ session_id: S1 })).then(() => null, (e) => e);
    assert(err instanceof Cls && err.status_code === status && err.error_code === body.error && err.message.includes(body.message), `stream ${status} ${body.error} throws ${Cls.name}`, err && `${err.name}: ${err.message}`);
    assert(calls.length === 1, `stream ${status} is not retried`);
  }
  {
    const { client, calls } = makeStreamClient([{ status: 502 }]);
    const err = await collectEvents(client.streamTikTokLiveTranscriptionEvents()).then(() => null, (e) => e);
    assert(err instanceof sdk.ServerError && err.status_code === 502 && calls.length === 1, 'stream: an error answer that is not JSON still throws the class of its status');
  }
  {
    const { client, calls } = makeStreamClient([{ fail: new TypeError('fetch failed', { cause: new Error('getaddrinfo ENOTFOUND api.example.com') }) }]);
    const err = await collectEvents(client.streamTikTokLiveTranscriptionEvents()).then(() => null, (e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.status_code === undefined && err.message.includes('ENOTFOUND') && calls.length === 1, 'stream: a first connection that fails throws at once', err && err.message);
  }
  await withFakeClock(async () => {
    // Refused on a reconnection: thrown as well.
    const { client, calls } = makeStreamClient([{ chunks: [sseEvent('final', finalData(1, 'One.'), 1)] }, { status: 401, body: refuse('invalid_api_key', 'Invalid API key') }]);
    const seen = [];
    const err = await (async () => { for await (const e of client.streamTikTokLiveTranscriptionEvents()) seen.push(e); })().then(() => null, (e) => e);
    assert(seen.length === 1 && err instanceof sdk.AuthenticationError && calls.length === 2, 'stream: a refusal on a reconnection is thrown, not retried');
  });

  // --- Stopping: break, and signal ---
  {
    const { client, calls } = makeStreamClient([{ chunks: [sseEvent('final', finalData(1, 'One.'), 1), sseEvent('final', finalData(2, 'Two.'), 2)], end: 'hang' }]);
    let seen = 0;
    for await (const event of client.streamTikTokLiveTranscriptionEvents()) {
      seen += 1;
      if (event.event === 'final') break;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert(seen === 1 && calls.length === 1, 'break leaves the stream after the first event, without reconnecting');
    assert(calls[0].cancelled && calls[0].init.signal.aborted, 'break closes the connection: reader cancelled, request aborted');
  }
  {
    const aborter = new AbortController();
    aborter.abort();
    const { client, calls } = makeStreamClient([{ chunks: [sseEvent('final', finalData(1, 'One.'), 1)] }]);
    const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ signal: aborter.signal }));
    assert(got.length === 0 && calls.length === 0, 'a signal already aborted: no connection, no event, no error');
  }
  {
    // Aborted while the connection is open and silent.
    const aborter = new AbortController();
    const { client, calls } = makeStreamClient([{ chunks: [sseEvent('final', finalData(1, 'One.'), 1)], end: 'hang' }]);
    setTimeout(() => aborter.abort(), 30);
    const began = Date.now();
    const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ signal: aborter.signal })).catch((e) => e);
    assert(Array.isArray(got) && got.length === 1, 'aborting the signal ends the stream without an error', got && got.message);
    assert(Date.now() - began < 5000 && calls.length === 1 && calls[0].cancelled && calls[0].init.signal.aborted, 'aborting closes the connection at once, without reconnecting');
  }
  {
    // Aborted while waiting to reconnect.
    const aborter = new AbortController();
    const { client, calls } = makeStreamClient([{ chunks: [sseEvent('final', finalData(1, 'One.'), 1)] }, { chunks: [sseEvent('final', finalData(2, 'Two.'), 2)] }]);
    setTimeout(() => aborter.abort(), 30);
    const began = Date.now();
    const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ signal: aborter.signal })).catch((e) => e);
    assert(Array.isArray(got) && got.length === 1 && calls.length === 1 && Date.now() - began < 900, 'aborting during the wait before a reconnection ends the stream');
  }
  {
    // Aborted while connecting.
    const aborter = new AbortController();
    const client = new sdk.VidNavigatorClient({ apiKey: 'k', fetch: () => new Promise(() => {}) });
    setTimeout(() => aborter.abort(), 30);
    const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ signal: aborter.signal })).catch((e) => e);
    assert(Array.isArray(got) && got.length === 0, 'aborting while connecting ends the stream without an error');
  }

  // --- No overall timeout: the axios timeout of the client does not apply ---
  {
    const { client } = makeStreamClient([{ chunks: [sseEvent('final', finalData(1, 'Late.'), 1)], delayMs: 80 }], { axiosConfig: { timeout: 10 } });
    const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ reconnect: false }));
    assert(got.length === 1 && got[0].data.text === 'Late.', 'an event that comes after the axios timeout of the client is still delivered');
  }

  // --- Options and environment ---
  for (const after of [-1, 1.5, '3', NaN]) {
    const { client, calls } = makeStreamClient([{ chunks: [] }]);
    const err = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ after })).then(() => null, (e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('after') && calls.length === 0, `stream refuses after: ${JSON.stringify(after)}`);
  }
  {
    const { client, calls } = makeStreamClient([{ chunks: [] }], { baseURL: 'http://localhost:5001/v1/' });
    await collectEvents(client.streamTikTokLiveTranscriptionEvents({ after: 12, reconnect: false }));
    assert(calls[0].url === 'http://localhost:5001/v1/tiktok/live/transcribe/events?after=12', `stream follows the client's baseURL (${calls[0].url})`);
  }
  {
    const { client, calls } = makeStreamClient([{ status: 204 }]);
    assert((await collectEvents(client.streamTikTokLiveTranscriptionEvents())).length === 0 && calls.length === 1, 'a 204 ends the stream');
  }
  {
    const realFetch = global.fetch;
    try {
      const stub = makeStreamFetch([{ chunks: [sseEvent('ended', endedData, 1)] }]);
      global.fetch = stub.fetch;
      const client = new sdk.VidNavigatorClient({ apiKey: 'global-key' });
      const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ session_id: S1 }));
      assert(got.length === 1 && stub.calls.length === 1 && stub.calls[0].headers['X-API-Key'] === 'global-key', 'without a fetch in the config the stream uses the global fetch');
      global.fetch = undefined;
      const err = await collectEvents(client.streamTikTokLiveTranscriptionEvents()).then(() => null, (e) => e);
      assert(err instanceof sdk.VidNavigatorError && err.message.includes('fetch'), 'without any fetch the stream says what it needs');
    } finally {
      global.fetch = realFetch;
    }
  }

  // --- The typed event, built from a name and a JSON object ---
  assert(sdk.tiktokLiveTranscriptionEventFromJSON('final', 7, finalData(1, 'One.')).data instanceof sdk.TikTokLiveTranscriptSegment, 'tiktokLiveTranscriptionEventFromJSON builds a final event');
  assert(sdk.tiktokLiveTranscriptionEventFromJSON('partial', 7, { session_id: S1, text: 'x', start: 1 }).id === null, 'a partial event never has an id');
  assert(sdk.tiktokLiveTranscriptionEventFromJSON('unknown', 7, { session_id: S1 }) === undefined && sdk.tiktokLiveTranscriptionEventFromJSON('final', 7, null) === undefined, 'tiktokLiveTranscriptionEventFromJSON: unknown name or no object gives undefined');
}

// --- YouTube LIVE transcription: the same calls as TikTok, on /youtube/live/transcribe ---
const YT_SESSION_ID = '5d1e7c2a-8b4f-4a6e-9c3d-1f2e3a4b5c6d';
const YT_VIDEO_ID = 'n6IyJ5RNt9I';
const YT_CHANNEL_ID = 'UCbf0XHGvjAXVnCJHzhVxdNA';

function youtubeSessionJSON(overrides = {}) {
  return liveSessionJSON({
    id: YT_SESSION_ID,
    platform: 'youtube',
    room: { id: YT_VIDEO_ID, title: 'News live', url: `https://www.youtube.com/watch?v=${YT_VIDEO_ID}`, author: { unique_id: YT_CHANNEL_ID, nickname: 'The News Channel' } },
    ...overrides,
  });
}

async function runYouTubeLiveTranscriptionTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key', axiosConfig: { timeout: 30000 } });
  const calls = [];
  let reply = null;
  client.request = async (method, url, data, params, extraHeaders, minTimeoutMs) => {
    calls.push({ method, url, data, params, minTimeoutMs });
    return reply;
  };

  // Start: by video_id, url or channel; the options are passed through.
  const startData = {
    session: youtubeSessionJSON({ status: 'starting', started_at: null, duration_seconds: 0, segments_count: 0 }),
    events_url: `/v1/youtube/live/transcribe/events?session_id=${YT_SESSION_ID}`,
    check_status_url: `/v1/youtube/live/transcribe/${YT_SESSION_ID}`,
  };
  reply = { status: 'success', data: startData };
  const request = {
    video_id: YT_VIDEO_ID, language: 'en', max_duration_minutes: 90, include_partials: true,
    include_speakers: true, webhook_url: 'https://example.com/hooks/vidnavigator',
  };
  const started = await client.startYouTubeLiveTranscription(request);
  let call = calls.pop();
  assert(call.method === 'POST' && call.url === '/youtube/live/transcribe', 'startYouTubeLiveTranscription posts /youtube/live/transcribe');
  assert(JSON.stringify(call.data) === JSON.stringify(request), 'startYouTubeLiveTranscription passes the request through');
  assert(call.minTimeoutMs === 120000, 'startYouTubeLiveTranscription asks for a 120 s minimum timeout');
  const session = started.session;
  assert(session instanceof sdk.YouTubeLiveTranscriptionSession && session instanceof sdk.LiveTranscriptionSession && !(session instanceof sdk.TikTokLiveTranscriptionSession), 'start result: a YouTubeLiveTranscriptionSession, not a TikTok one');
  assert(session.id === YT_SESSION_ID && session.platform === 'youtube' && session.status === 'starting' && session.isActive === true, 'YouTube session: id, platform, status, isActive');
  assert(session.room.id === YT_VIDEO_ID && session.room.url === `https://www.youtube.com/watch?v=${YT_VIDEO_ID}`, 'YouTube session.room: the video id and its watch URL');
  assert(session.room.author.unique_id === YT_CHANNEL_ID && session.room.author.nickname === 'The News Channel', 'YouTube session.room.author: the channel id and its name');
  assert(session.created_at instanceof Date && session.started_at === null && session.end_reason === null, 'YouTube session dates and nulls');
  assert(started.events_url === startData.events_url && started.check_status_url === startData.check_status_url, 'YouTube start result: events_url / check_status_url');

  await client.startYouTubeLiveTranscription({ url: 'https://youtu.be/n6IyJ5RNt9I' });
  assert(JSON.stringify(calls.pop().data) === '{"url":"https://youtu.be/n6IyJ5RNt9I"}', 'startYouTubeLiveTranscription by url sends nothing else');
  await client.startYouTubeLiveTranscription({ channel: '@SomeNewsChannel', include_partials: false });
  assert(JSON.stringify(calls.pop().data) === '{"channel":"@SomeNewsChannel","include_partials":false}', 'startYouTubeLiveTranscription by channel');

  // Exactly one of video_id, url or channel, checked before anything is sent.
  calls.length = 0;
  const bads = [
    {}, { language: 'en' }, { video_id: '', channel: '' },
    { video_id: YT_VIDEO_ID, url: 'https://youtu.be/n6IyJ5RNt9I' },
    { url: 'https://www.youtube.com/@SomeNewsChannel', channel: '@SomeNewsChannel' },
    { video_id: YT_VIDEO_ID, channel: '@SomeNewsChannel' },
    { video_id: YT_VIDEO_ID, url: 'https://youtu.be/n6IyJ5RNt9I', channel: '@SomeNewsChannel' },
    { room_id: '7705498471838665494' }, { username: 'streamer' },
  ];
  for (const bad of bads) {
    const err = await client.startYouTubeLiveTranscription(bad).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message === 'Pass exactly one of video_id, url or channel', `startYouTubeLiveTranscription refuses ${JSON.stringify(bad)}`, err && err.message);
  }
  const noPayload = await client.startYouTubeLiveTranscription(undefined).catch((e) => e);
  assert(noPayload instanceof sdk.VidNavigatorError && noPayload.message.includes('exactly one'), 'startYouTubeLiveTranscription refuses no payload');
  const tiktokRefusal = await client.startTikTokLiveTranscription({ video_id: YT_VIDEO_ID }).catch((e) => e);
  assert(tiktokRefusal instanceof sdk.VidNavigatorError && tiktokRefusal.message === 'Pass exactly one of room_id, username or url', 'the TikTok start keeps its own check and message');
  assert(calls.length === 0, 'refused starts never reach the API');

  // List, get, stop: the YouTube paths, read into the YouTube classes.
  reply = { status: 'success', data: { sessions: [youtubeSessionJSON(), youtubeSessionJSON({ id: OTHER_LIVE_SESSION_ID, status: 'ended', end_reason: 'live_ended' })] } };
  const listed = await client.listYouTubeLiveTranscriptions({ status: 'all' });
  call = calls.pop();
  assert(call.method === 'GET' && call.url === '/youtube/live/transcribe' && call.params.status === 'all' && call.data === undefined, 'listYouTubeLiveTranscriptions gets /youtube/live/transcribe and passes status');
  assert(listed.sessions.length === 2 && listed.sessions.every((s) => s instanceof sdk.YouTubeLiveTranscriptionSession && s.platform === 'youtube'), 'listYouTubeLiveTranscriptions parses YouTube sessions');
  assert(!listed.sessions[1].isActive && listed.sessions[1].end_reason === 'live_ended', 'an ended YouTube session');
  reply = { status: 'success', data: {} };
  assert((await client.listYouTubeLiveTranscriptions()).sessions.length === 0 && calls.pop().params === undefined, 'listYouTubeLiveTranscriptions: no query by default, no session');

  reply = {
    status: 'success',
    data: {
      session: youtubeSessionJSON(),
      segments: [liveSegmentJSON(56, 'Good evening.'), liveSegmentJSON(57, 'Here is the news.')],
      partial: { text: 'Tonight', start: 343.1 },
      pagination: { after_seq: 55, next_after_seq: 57, has_more: false },
    },
  };
  const page = await client.getYouTubeLiveTranscription(YT_SESSION_ID, { after_seq: 55, limit: 2 });
  call = calls.pop();
  assert(call.method === 'GET' && call.url === `/youtube/live/transcribe/${YT_SESSION_ID}` && call.params.after_seq === 55 && call.params.limit === 2, 'getYouTubeLiveTranscription gets /youtube/live/transcribe/{session_id} with after_seq / limit');
  assert(page.session instanceof sdk.YouTubeLiveTranscriptionSession && page.session.platform === 'youtube', 'YouTube get result: a YouTube session');
  assert(page.segments.length === 2 && page.segments.every((s) => s instanceof sdk.LiveTranscriptSegment && !(s instanceof sdk.TikTokLiveTranscriptSegment)), 'YouTube get result: LiveTranscriptSegments');
  assert(page.segments[1].seq === 57 && page.segments[1].text === 'Here is the news.' && page.segments[1].timestamp instanceof Date, 'YouTube get result: segment fields');
  assert(page.partial.text === 'Tonight' && page.pagination.next_after_seq === 57 && page.pagination.has_more === false, 'YouTube get result: partial and pagination');
  await client.getYouTubeLiveTranscription(YT_SESSION_ID);
  assert(calls.pop().params === undefined, 'getYouTubeLiveTranscription without query');
  await client.getYouTubeLiveTranscription('a/b?c');
  assert(calls.pop().url === '/youtube/live/transcribe/a%2Fb%3Fc', 'getYouTubeLiveTranscription encodes the session id in the path');

  reply = { status: 'success', data: { session: youtubeSessionJSON({ stop_requested: true }) } };
  const stopping = await client.stopYouTubeLiveTranscription(YT_SESSION_ID);
  call = calls.pop();
  assert(call.method === 'DELETE' && call.url === `/youtube/live/transcribe/${YT_SESSION_ID}` && call.data === undefined, 'stopYouTubeLiveTranscription deletes /youtube/live/transcribe/{session_id}');
  assert(stopping.session instanceof sdk.YouTubeLiveTranscriptionSession && stopping.session.stop_requested === true, 'YouTube stop result: stop_requested until the session has ended');

  calls.length = 0;
  for (const [label, run] of [
    ['getYouTubeLiveTranscription', () => client.getYouTubeLiveTranscription('')],
    ['stopYouTubeLiveTranscription', () => client.stopYouTubeLiveTranscription(undefined)],
  ]) {
    const err = await run().catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('session_id'), `${label} refuses a missing session id`);
  }
  assert(calls.length === 0, 'YouTube calls without a session id never reach the API');

  // platform: as the API sends it, else the platform of the class.
  assert(sdk.YouTubeLiveTranscriptionSession.fromJSON({ id: 's', status: 'listening' }).platform === 'youtube', 'a YouTube session read without platform says youtube');
  assert(sdk.TikTokLiveTranscriptionSession.fromJSON({ id: 's', status: 'listening' }).platform === 'tiktok', 'a TikTok session read without platform says tiktok');
  assert(sdk.TikTokLiveTranscriptionSession.fromJSON(liveSessionJSON({ platform: 'tiktok' })).platform === 'tiktok', 'a TikTok session keeps the platform the API sends');
  const generic = sdk.LiveTranscriptionSession.fromJSON(youtubeSessionJSON());
  assert(generic.platform === 'youtube' && generic.room.id === YT_VIDEO_ID, 'LiveTranscriptionSession reads a session of either platform');
  const parsed = sdk.youtubeLiveTranscriptionResultFromJSON({ session: youtubeSessionJSON(), pagination: { after_seq: 0, next_after_seq: 0, has_more: false } });
  assert(parsed.session instanceof sdk.YouTubeLiveTranscriptionSession && parsed.segments.length === 0 && parsed.partial === null, 'youtubeLiveTranscriptionResultFromJSON: no segment, no partial');

  // 201 (started) and 200 (already running), through the real request path.
  const real = new sdk.VidNavigatorClient({ apiKey: 'k' });
  const http = makeHttpStub(real);
  http.on('POST /youtube/live/transcribe', [201, { status: 'success', data: startData }], [200, { status: 'success', data: { ...startData, session: youtubeSessionJSON() } }]);
  const first = await real.startYouTubeLiveTranscription({ channel: '@SomeNewsChannel' });
  const again = await real.startYouTubeLiveTranscription({ video_id: YT_VIDEO_ID });
  assert(first.session.status === 'starting' && again.session.id === first.session.id && again.session.status === 'listening', 'startYouTubeLiveTranscription: a 201 is the session started, a 200 the running one');
  http.on(`DELETE /youtube/live/transcribe/${YT_SESSION_ID}`, [200, { status: 'success', data: { session: youtubeSessionJSON({ status: 'ended', end_reason: 'stopped' }) } }]);
  assert((await real.stopYouTubeLiveTranscription(YT_SESSION_ID)).session.end_reason === 'stopped' && http.last().method === 'DELETE', 'stopYouTubeLiveTranscription through the real request path');
}

async function runYouTubeLiveTranscriptionErrorTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const http = makeHttpStub(client);
  const error = (code, message, extra = {}) => ({ status: 'error', error: code, error_code: code, message, ...extra });
  const START = 'POST /youtube/live/transcribe';
  const ONE = `/youtube/live/transcribe/${YT_SESSION_ID}`;
  const start = () => client.startYouTubeLiveTranscription({ channel: '@SomeNewsChannel' });
  const cases = [
    ['start 404 live_not_found', START, start, 404, error('live_not_found', 'This channel is not live now'), sdk.NotFoundError],
    ['start 409 live_ended', START, start, 409, error('live_ended', 'This video is not live now'), sdk.LiveEndedError],
    ['start 502 live_unavailable', START, start, 502, error('live_unavailable', 'YouTube did not serve this live'), sdk.ServerError],
    ['start 400 invalid_video_id', START, start, 400, error('invalid_video_id', 'video_id must be a YouTube video ID'), sdk.BadRequestError],
    ['start 400 invalid_language', START, start, 400, error('invalid_language', 'language must be a two-letter code'), sdk.BadRequestError],
    ['start 400 request_body_required', START, start, 400, error('request_body_required', 'Please provide video_id, url or channel'), sdk.BadRequestError],
    ['start 400 invalid_url', START, start, 400, error('invalid_url', 'url is not a YouTube live or channel URL'), sdk.BadRequestError],
    ['start 400 invalid_channel', START, start, 400, error('invalid_channel', 'channel must be a @handle, a channel URL or a channel ID'), sdk.BadRequestError],
    ['start 402 insufficient_credits', START, start, 402, error('insufficient_credits', 'Insufficient credits'), sdk.InsufficientCreditsError],
    ['start 403 access_denied', START, start, 403, error('access_denied', 'LIVE transcription is not enabled for your organization'), sdk.AccessDeniedError],
    ['start 429 too_many_active_sessions', START, start, 429, error('too_many_active_sessions', 'Your organization already transcribes 5 LIVEs at once'), sdk.TooManyActiveSessionsError],
    ['start 429 rate_limit_exceeded', START, start, 429, error('rate_limit_exceeded', 'Too many requests'), sdk.RateLimitExceededError],
    ['start 503 system_overload', START, start, 503, error('system_overload', 'LIVE transcription is at full capacity right now', { retry_after_seconds: 60 }), sdk.SystemOverloadError],
    ['start 401', START, start, 401, error('invalid_api_key', 'Invalid API key'), sdk.AuthenticationError],
    ['get 404 session_not_found', `GET ${ONE}`, () => client.getYouTubeLiveTranscription(YT_SESSION_ID), 404, error('session_not_found', 'No YouTube LIVE transcription session with this id'), sdk.NotFoundError],
    ['stop 404 session_not_found', `DELETE ${ONE}`, () => client.stopYouTubeLiveTranscription(YT_SESSION_ID), 404, error('session_not_found', 'No YouTube LIVE transcription session with this id'), sdk.NotFoundError],
    ['list 403 access_denied', 'GET /youtube/live/transcribe', () => client.listYouTubeLiveTranscriptions(), 403, error('access_denied', 'Not enabled for your organization'), sdk.AccessDeniedError],
  ];
  const thrown = {};
  for (const [label, route, run, status, body, Cls] of cases) {
    http.on(route, [status, body]);
    const e = await run().then(() => null, (err) => err);
    thrown[label] = e;
    assert(e instanceof Cls && e.name === Cls.name, `YouTube ${label} throws ${Cls.name}`, e && `${e.name}: ${e.message}`);
    if (e) {
      assert(e.status_code === status && e.error_code === body.error && e.error_message === body.message, `YouTube ${label} error carries status_code / error_code / the API's message`);
    }
  }
  assert(!(thrown['start 429 too_many_active_sessions'] instanceof sdk.RateLimitExceededError), 'YouTube too_many_active_sessions is not a RateLimitExceededError');
  assert(thrown['start 503 system_overload'].retry_after_seconds === 60, 'YouTube system_overload carries retry_after_seconds');
}

async function runYouTubeLiveEventStreamTests() {
  const S1 = YT_SESSION_ID;
  const EVENTS_URL = 'https://api.vidnavigator.com/v1/youtube/live/transcribe/events';
  const yt = (data) => ({ ...data, platform: 'youtube' });
  const startedData = yt({ session_id: S1, status: 'listening', started_at: '2026-12-07T18:00:01.000Z' });
  const finalData = (seq, text) => yt({ session_id: S1, ...liveSegmentJSON(seq, text) });
  const endedData = yt({ session_id: S1, status: 'ended', end_reason: 'live_ended', error: null, duration_seconds: 3600.5, segments_count: 2, ended_at: '2026-12-07T19:00:00.000Z' });

  // One connection: every kind of event, and the end of the session.
  {
    const { client, calls } = makeStreamClient([{
      chunks: [
        'retry: 3000\n\n',
        sseEvent('started', startedData, 101) + sseEvent('final', finalData(1, 'Good evening.'), 103),
        sseEvent('partial', yt({ session_id: S1, text: 'Here', start: 7 })) + sseEvent('final', finalData(2, 'Here is the news.'), 107) + sseEvent('ended', endedData, 110),
      ],
      end: 'hang',
    }]);
    const got = await collectEvents(client.streamYouTubeLiveTranscriptionEvents({ session_id: S1, after: 0 }));
    assert(calls.length === 1 && calls[0].url === `${EVENTS_URL}?session_id=${S1}&after=0`, `the YouTube stream reads /youtube/live/transcribe/events (${calls[0] && calls[0].url})`);
    assert(calls[0].headers['X-API-Key'] === 'test-key' && calls[0].headers.Accept === 'text/event-stream', 'the YouTube stream sends the API key and asks for an event stream');
    assert(got.map((e) => e.event).join(',') === 'started,final,partial,final,ended', `YouTube events in order (${got.map((e) => e.event)})`);
    assert(got.map((e) => e.id).join(',') === '101,103,,107,110', 'YouTube event ids: numbers that can skip some, none on a partial');
    assert(got.every((e) => e.platform === 'youtube' && e.session_id === S1), 'every YouTube event says platform youtube');
    assert(got[0].data.status === 'listening' && got[0].data.started_at instanceof Date, 'YouTube started event data');
    assert(got[1].data instanceof sdk.LiveTranscriptSegment && !(got[1].data instanceof sdk.TikTokLiveTranscriptSegment) && got[1].data.text === 'Good evening.', 'a YouTube final event carries a LiveTranscriptSegment');
    assert(!('platform' in got[1].data) && !('session_id' in got[1].data), 'the segment of a final event has neither platform nor session_id of its own');
    assert(got[2].data.text === 'Here' && got[2].data.start === 7, 'YouTube partial event data');
    assert(got[4].data.end_reason === 'live_ended' && got[4].data.duration_seconds === 3600.5 && got[4].data.ended_at instanceof Date, 'YouTube ended event data');
    assert(calls[0].cancelled && calls[0].init.signal.aborted, 'the YouTube stream finishes after its session\'s ended event and closes the connection');
  }

  // A dropped connection: the stream resumes after the last id, on the YouTube path.
  await withFakeClock(async () => {
    const { client, calls } = makeStreamClient([
      { chunks: [sseEvent('final', finalData(1, 'One.'), 12)] },
      { chunks: [sseEvent('ended', endedData, 15)], end: 'hang' },
    ]);
    const got = await collectEvents(client.streamYouTubeLiveTranscriptionEvents({ session_id: S1 }));
    assert(got.length === 2 && calls.length === 2, 'the YouTube stream reconnects after a close');
    assert(calls[1].headers['Last-Event-ID'] === '12' && calls[1].url === `${EVENTS_URL}?session_id=${S1}&after=12`, 'the YouTube stream resumes after the last event id');
  });

  // A refusal is thrown, never retried.
  {
    const { client, calls } = makeStreamClient([{ status: 404, body: { status: 'error', error: 'session_not_found', error_code: 'session_not_found', message: 'No session with this id in your organization' } }]);
    const err = await collectEvents(client.streamYouTubeLiveTranscriptionEvents({ session_id: LIVE_SESSION_ID })).then(() => null, (e) => e);
    assert(err instanceof sdk.NotFoundError && err.error_code === 'session_not_found' && calls.length === 1, 'the YouTube stream throws session_not_found (e.g. a TikTok session id), not retried');
  }
  {
    const { client, calls } = makeStreamClient([{ chunks: [] }]);
    const err = await collectEvents(client.streamYouTubeLiveTranscriptionEvents({ after: -1 })).then(() => null, (e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('after') && calls.length === 0, 'the YouTube stream refuses an after that is not an event id');
  }
  {
    const { client, calls } = makeStreamClient([{ chunks: [] }], { baseURL: 'http://localhost:5001/v1/' });
    await collectEvents(client.streamYouTubeLiveTranscriptionEvents({ reconnect: false }));
    assert(calls[0].url === 'http://localhost:5001/v1/youtube/live/transcribe/events', `the YouTube stream follows the client's baseURL (${calls[0].url})`);
  }

  // The typed event, built from a name and a JSON object: platform from the event, else the stream's.
  const bare = sdk.youtubeLiveTranscriptionEventFromJSON('final', 7, { session_id: S1, ...liveSegmentJSON(1, 'One.') });
  assert(bare.platform === 'youtube' && bare.data instanceof sdk.LiveTranscriptSegment, 'youtubeLiveTranscriptionEventFromJSON: platform youtube when the event does not say it');
  assert(sdk.tiktokLiveTranscriptionEventFromJSON('started', 1, { session_id: S1, status: 'listening' }).platform === 'tiktok', 'tiktokLiveTranscriptionEventFromJSON: platform tiktok when the event does not say it');
  assert(sdk.youtubeLiveTranscriptionEventFromJSON('unknown', 7, { session_id: S1 }) === undefined && sdk.youtubeLiveTranscriptionEventFromJSON('final', 7, null) === undefined, 'youtubeLiveTranscriptionEventFromJSON: unknown name or no object gives undefined');

  // TikTok events say their platform too, and still carry a TikTokLiveTranscriptSegment.
  {
    const { client } = makeStreamClient([{ chunks: [sseEvent('final', { ...liveSegmentJSON(1, 'One.'), session_id: LIVE_SESSION_ID, platform: 'tiktok' }, 1)] }]);
    const got = await collectEvents(client.streamTikTokLiveTranscriptionEvents({ reconnect: false }));
    assert(got.length === 1 && got[0].platform === 'tiktok' && got[0].data instanceof sdk.TikTokLiveTranscriptSegment, 'a TikTok event says platform tiktok and carries a TikTokLiveTranscriptSegment');
  }
}

// --- LIVE watch in real time: the same five methods on TikTok and on YouTube ---

const WATCH_SESSION_ID = '7a1d2f3e-4b5c-4d6e-8f70-1a2b3c4d5e6f';

/** What differs from one platform to the other: the names of the methods, the path, how a LIVE is named. */
const LIVE_WATCH_PLATFORMS = [
  {
    platform: 'tiktok',
    path: '/tiktok/live/watch',
    start: 'startTikTokLiveWatch', list: 'listTikTokLiveWatches', get: 'getTikTokLiveWatch',
    stop: 'stopTikTokLiveWatch', stream: 'streamTikTokLiveWatchEvents',
    room: { id: LIVE_ROOM_ID, title: 'Night stream', url: 'https://www.tiktok.com/@streamer/live', author: { unique_id: 'streamer', nickname: 'The Streamer' } },
    named: [{ room_id: LIVE_ROOM_ID }, { username: '@streamer' }, { url: 'https://www.tiktok.com/@streamer/live' }],
    refused: [{}, { max_duration_minutes: 5 }, { room_id: LIVE_ROOM_ID, username: 'streamer' }, { video_id: YT_VIDEO_ID }, { channel: '@SomeNewsChannel' }],
    refusal: 'Pass exactly one of room_id, username or url',
    platformErrors: [
      ['start 502 live_room_unavailable', 502, 'live_room_unavailable', 'TikTok did not serve this LIVE room', 'ServerError'],
      ['start 404 live_not_found', 404, 'live_not_found', 'No TikTok LIVE room found', 'NotFoundError'],
    ],
  },
  {
    platform: 'youtube',
    path: '/youtube/live/watch',
    start: 'startYouTubeLiveWatch', list: 'listYouTubeLiveWatches', get: 'getYouTubeLiveWatch',
    stop: 'stopYouTubeLiveWatch', stream: 'streamYouTubeLiveWatchEvents',
    room: { id: YT_VIDEO_ID, title: 'News live', url: `https://www.youtube.com/watch?v=${YT_VIDEO_ID}`, author: { unique_id: YT_CHANNEL_ID, nickname: 'The News Channel' } },
    named: [{ video_id: YT_VIDEO_ID }, { channel: '@SomeNewsChannel' }, { url: 'https://youtu.be/n6IyJ5RNt9I' }],
    refused: [{}, { max_duration_minutes: 5 }, { video_id: YT_VIDEO_ID, channel: '@SomeNewsChannel' }, { room_id: LIVE_ROOM_ID }, { username: 'streamer' }],
    refusal: 'Pass exactly one of video_id, url or channel',
    platformErrors: [
      ['start 502 live_unavailable', 502, 'live_unavailable', 'YouTube did not serve this live', 'ServerError'],
      ['start 404 live_not_found', 404, 'live_not_found', 'This channel is not live now', 'NotFoundError'],
      ['start 400 invalid_video_id', 400, 'invalid_video_id', 'video_id must be a YouTube video ID', 'BadRequestError'],
      ['start 400 invalid_channel', 400, 'invalid_channel', 'channel must be a @handle, a channel URL or a channel ID', 'BadRequestError'],
    ],
  },
];

function watchSessionJSON(of, overrides = {}) {
  return {
    id: WATCH_SESSION_ID, platform: of.platform, status: 'watching', end_reason: null, error: null, room: of.room,
    max_duration_minutes: 60, created_at: '2026-12-28T18:00:00.000Z', started_at: '2026-12-28T18:00:02.500Z', ended_at: null,
    duration_seconds: 64.2, billed_seconds: 56, scenes_count: 9, stop_requested: false,
    ...overrides,
  };
}

function liveSceneJSON(seq, description, overrides = {}) {
  return { seq, start: seq * 8 - 8, end: seq * 8, description, on_screen_text: '', timestamp: '2026-12-28T18:00:10.000Z', ...overrides };
}

async function runLiveWatchTests(of) {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key', axiosConfig: { timeout: 30000 } });
  const calls = [];
  let reply = null;
  client.request = async (method, url, data, params, extraHeaders, minTimeoutMs) => {
    calls.push({ method, url, data, params, minTimeoutMs });
    return reply;
  };

  // Start: the LIVE named each way, the options passed through, nothing added.
  const startData = {
    session: watchSessionJSON(of, { status: 'starting', started_at: null, duration_seconds: 0, billed_seconds: 0, scenes_count: 0 }),
    events_url: `/v1${of.path}/events?session_id=${WATCH_SESSION_ID}`,
    check_status_url: `/v1${of.path}/${WATCH_SESSION_ID}`,
  };
  reply = { status: 'success', data: startData };
  const request = { ...of.named[0], max_duration_minutes: 90, webhook_url: 'https://example.com/hooks/vidnavigator' };
  const started = await client[of.start](request);
  let call = calls.pop();
  assert(call.method === 'POST' && call.url === of.path, `${of.start} posts ${of.path}`);
  assert(JSON.stringify(call.data) === JSON.stringify(request), `${of.start} passes the request through`);
  assert(call.minTimeoutMs === 120000, `${of.start} asks for a 120 s minimum timeout`);
  const { session } = started;
  assert(session instanceof sdk.LiveWatchSession && session.id === WATCH_SESSION_ID && session.platform === of.platform, `${of.start}: a LiveWatchSession, its id and platform`);
  assert(session.status === 'starting' && session.isActive === true && session.started_at === null && session.created_at instanceof Date, `${of.start}: a session starting`);
  assert(session.room.id === of.room.id && session.room.author.unique_id === of.room.author.unique_id, `${of.start}: the room watched`);
  assert(session.max_duration_minutes === 60 && session.billed_seconds === 0 && session.scenes_count === 0, `${of.start}: counters`);
  assert(started.events_url === startData.events_url && started.check_status_url === startData.check_status_url, `${of.start}: events_url / check_status_url`);
  for (const named of of.named) {
    await client[of.start](named);
    assert(JSON.stringify(calls.pop().data) === JSON.stringify(named), `${of.start} by ${Object.keys(named)[0]} sends nothing else`);
  }

  // Exactly one way to name the LIVE, that of the platform, checked before anything is sent.
  calls.length = 0;
  for (const bad of [...of.refused, undefined]) {
    const err = await client[of.start](bad).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message === of.refusal, `${of.start} refuses ${JSON.stringify(bad)}`, err && err.message);
  }
  assert(calls.length === 0, `${of.start}: a refused start never reaches the API`);

  // List
  reply = { status: 'success', data: { sessions: [watchSessionJSON(of), watchSessionJSON(of, { id: OTHER_LIVE_SESSION_ID, status: 'ended', end_reason: 'live_ended', ended_at: '2026-12-28T19:00:00.000Z' })] } };
  const listed = await client[of.list]({ status: 'all' });
  call = calls.pop();
  assert(call.method === 'GET' && call.url === of.path && call.params.status === 'all' && call.data === undefined, `${of.list} gets ${of.path} and passes status`);
  assert(listed.sessions.length === 2 && listed.sessions.every((s) => s instanceof sdk.LiveWatchSession), `${of.list} parses the sessions`);
  assert(listed.sessions[0].isActive && !listed.sessions[1].isActive && listed.sessions[1].end_reason === 'live_ended' && listed.sessions[1].ended_at instanceof Date, `${of.list}: a session watching, a session ended`);
  reply = { status: 'success', data: {} };
  assert((await client[of.list]()).sessions.length === 0 && calls.pop().params === undefined, `${of.list}: no query by default, no session`);

  // Get
  reply = {
    status: 'success',
    data: {
      session: watchSessionJSON(of),
      scenes: [liveSceneJSON(8, 'A presenter at a desk.', { on_screen_text: 'BREAKING NEWS' }), liveSceneJSON(9, 'A street at night.', { on_screen_text: undefined, timestamp: null })],
      pagination: { after_seq: 7, next_after_seq: 9, has_more: false },
    },
  };
  const page = await client[of.get](WATCH_SESSION_ID, { after_seq: 7, limit: 2 });
  call = calls.pop();
  assert(call.method === 'GET' && call.url === `${of.path}/${WATCH_SESSION_ID}` && call.params.after_seq === 7 && call.params.limit === 2, `${of.get} gets ${of.path}/{session_id} with after_seq / limit`);
  assert(page.session instanceof sdk.LiveWatchSession && page.session.status === 'watching' && page.session.isActive && page.session.duration_seconds === 64.2 && page.session.billed_seconds === 56 && page.session.scenes_count === 9, `${of.get}: the session and its counters`);
  assert(page.scenes.length === 2 && page.scenes.every((s) => s instanceof sdk.LiveScene), `${of.get}: scenes parsed`);
  assert(page.scenes[0].seq === 8 && page.scenes[0].start === 56 && page.scenes[0].end === 64 && page.scenes[0].description === 'A presenter at a desk.' && page.scenes[0].on_screen_text === 'BREAKING NEWS' && page.scenes[0].timestamp.toISOString() === '2026-12-28T18:00:10.000Z', `${of.get}: scene fields`);
  assert(page.scenes[1].on_screen_text === '' && page.scenes[1].timestamp === null, `${of.get}: a scene without text or timestamp`);
  assert(page.pagination.next_after_seq === 9 && page.pagination.has_more === false && !('partial' in page), `${of.get}: pagination`);
  await client[of.get](WATCH_SESSION_ID, { after_seq: 0 });
  call = calls.pop();
  assert(call.params.after_seq === 0 && !('limit' in call.params), `${of.get} sends after_seq 0, and no limit when none is given`);
  await client[of.get](WATCH_SESSION_ID);
  assert(calls.pop().params === undefined, `${of.get} without query`);
  await client[of.get]('a/b?c');
  assert(calls.pop().url === `${of.path}/a%2Fb%3Fc`, `${of.get} encodes the session id in the path`);

  // Stop
  reply = { status: 'success', data: { session: watchSessionJSON(of, { stop_requested: true }) } };
  const stopping = await client[of.stop](WATCH_SESSION_ID);
  call = calls.pop();
  assert(call.method === 'DELETE' && call.url === `${of.path}/${WATCH_SESSION_ID}` && call.data === undefined, `${of.stop} deletes ${of.path}/{session_id}`);
  assert(stopping.session instanceof sdk.LiveWatchSession && stopping.session.stop_requested === true && stopping.session.isActive, `${of.stop}: stop_requested until the session has ended`);

  calls.length = 0;
  for (const [label, run] of [
    [of.get, () => client[of.get]('')],
    [of.stop, () => client[of.stop](undefined)],
  ]) {
    const err = await run().catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('session_id'), `${label} refuses a missing session id`);
  }
  assert(calls.length === 0, `${of.platform} LIVE watch calls without a session id never reach the API`);

  // A failed session, and the defaults of fields a server would not send.
  const failed = sdk.LiveWatchSession.fromJSON(watchSessionJSON(of, { status: 'failed', error: { code: 'description_unavailable', message: 'The LIVE could not be described.' } }));
  assert(failed.status === 'failed' && !failed.isActive && failed.error.code === 'description_unavailable', `a failed ${of.platform} watch session carries its error`);
  const bare = sdk.LiveWatchSession.fromJSON({ id: 's', platform: of.platform, status: 'watching' });
  assert(bare.scenes_count === 0 && bare.duration_seconds === 0 && bare.billed_seconds === 0 && bare.stop_requested === false && bare.end_reason === null && bare.error === null && JSON.stringify(bare.room) === '{}', `${of.platform} watch session defaults`);

  // 201 (started) and 200 (already watching), then the stop, through the real request path.
  const real = new sdk.VidNavigatorClient({ apiKey: 'k' });
  const http = makeHttpStub(real);
  http.on(`POST ${of.path}`, [201, { status: 'success', data: startData }], [200, { status: 'success', data: { ...startData, session: watchSessionJSON(of) } }]);
  const first = await real[of.start](of.named[0]);
  const again = await real[of.start](of.named[0]);
  assert(first.session.status === 'starting' && again.session.id === first.session.id && again.session.status === 'watching', `${of.start}: a 201 is the session started, a 200 the running one`);
  http.on(`DELETE ${of.path}/${WATCH_SESSION_ID}`, [200, { status: 'success', data: { session: watchSessionJSON(of, { status: 'ended', end_reason: 'stopped' }) } }]);
  assert((await real[of.stop](WATCH_SESSION_ID)).session.end_reason === 'stopped' && http.last().method === 'DELETE', `${of.stop} through the real request path`);
}

async function runLiveWatchErrorTests(of) {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const http = makeHttpStub(client);
  const START = `POST ${of.path}`;
  const ONE = `${of.path}/${WATCH_SESSION_ID}`;
  const start = () => client[of.start](of.named[0]);
  const cases = [
    ...of.platformErrors.map(([label, status, code, message, cls]) => [label, START, start, status, code, message, cls]),
    ['start 409 live_ended', START, start, 409, 'live_ended', 'This LIVE is not on air', 'LiveEndedError'],
    ['start 429 too_many_active_sessions', START, start, 429, 'too_many_active_sessions', 'Your organization already watches as many LIVEs as it can at once', 'TooManyActiveSessionsError'],
    ['start 429 rate_limit_exceeded', START, start, 429, 'rate_limit_exceeded', 'Too many requests', 'RateLimitExceededError'],
    ['start 503 system_overload', START, start, 503, 'system_overload', 'LIVE watching is at full capacity right now', 'SystemOverloadError'],
    ['start 402 insufficient_credits', START, start, 402, 'insufficient_credits', 'Insufficient credits', 'InsufficientCreditsError'],
    ['start 403 access_denied', START, start, 403, 'access_denied', 'Not enabled for your organization', 'AccessDeniedError'],
    ['start 400 invalid_parameter', START, start, 400, 'invalid_parameter', 'max_duration_minutes must be an integer from 1 to 1440', 'BadRequestError'],
    ['start 401', START, start, 401, 'invalid_api_key', 'Invalid API key', 'AuthenticationError'],
    ['get 404 session_not_found', `GET ${ONE}`, () => client[of.get](WATCH_SESSION_ID), 404, 'session_not_found', 'No LIVE watch session with this id', 'NotFoundError'],
    ['stop 404 session_not_found', `DELETE ${ONE}`, () => client[of.stop](WATCH_SESSION_ID), 404, 'session_not_found', 'No LIVE watch session with this id', 'NotFoundError'],
    ['list 400 invalid_parameter', `GET ${of.path}`, () => client[of.list]({ status: 'nope' }), 400, 'invalid_parameter', 'status must be "active" or "all"', 'BadRequestError'],
  ];
  const thrown = {};
  for (const [label, route, run, status, code, message, cls] of cases) {
    const extra = code === 'system_overload' ? { retry_after_seconds: 60 } : {};
    http.on(route, [status, { status: 'error', error: code, error_code: code, message, ...extra }]);
    const e = await run().then(() => null, (err) => err);
    thrown[label] = e;
    assert(e instanceof sdk[cls] && e.name === cls, `${of.platform} watch ${label} throws ${cls}`, e && `${e.name}: ${e.message}`);
    if (e) assert(e.status_code === status && e.error_code === code && e.error_message === message, `${of.platform} watch ${label} carries status_code / error_code / the API's message`);
  }
  assert(!(thrown['start 429 too_many_active_sessions'] instanceof sdk.RateLimitExceededError), `${of.platform} watch: too_many_active_sessions is not a RateLimitExceededError`);
  assert(thrown['start 503 system_overload'].retry_after_seconds === 60, `${of.platform} watch: system_overload carries retry_after_seconds`);
}

async function runLiveWatchEventStreamTests(of) {
  const S1 = WATCH_SESSION_ID;
  const EVENTS_URL = `https://api.vidnavigator.com/v1${of.path}/events`;
  const from = (data) => ({ session_id: S1, platform: of.platform, ...data });
  const startedData = from({ status: 'watching', started_at: '2026-12-28T18:00:02.500Z' });
  const endedData = from({ status: 'ended', end_reason: 'max_duration_reached', error: null, duration_seconds: 600, billed_seconds: 592, scenes_count: 2, ended_at: '2026-12-28T18:10:02.000Z' });

  // One connection: every kind of event, and the end of the session.
  {
    const { client, calls } = makeStreamClient([{
      chunks: [
        'retry: 3000\n\n',
        sseEvent('started', startedData, 201) + sseEvent('scene', from(liveSceneJSON(1, 'A presenter at a desk.', { on_screen_text: 'LIVE' })), 204),
        ': keep-alive\n\n' + sseEvent('scene', from(liveSceneJSON(2, 'A street at night.')), 205) + sseEvent('later_kind', from({}), 206) + sseEvent('ended', endedData, 209),
      ],
      end: 'hang',
    }]);
    const got = await collectEvents(client[of.stream]({ session_id: S1, after: 0 }));
    assert(calls.length === 1 && calls[0].url === `${EVENTS_URL}?session_id=${S1}&after=0`, `${of.stream} reads ${of.path}/events (${calls[0] && calls[0].url})`);
    assert(calls[0].headers['X-API-Key'] === 'test-key' && calls[0].headers.Accept === 'text/event-stream', `${of.stream} sends the API key and asks for an event stream`);
    assert(got.map((e) => `${e.id}:${e.event}`).join(',') === '201:started,204:scene,205:scene,209:ended', `${of.stream}: events in order with their ids, an unknown kind skipped (${got.map((e) => e.event)})`);
    assert(got.every((e) => e.platform === of.platform && e.session_id === S1), `${of.stream}: every event says its session and platform`);
    assert(got[0].data.status === 'watching' && got[0].data.started_at instanceof Date, `${of.stream}: started event data`);
    assert(got[1].data instanceof sdk.LiveScene && got[1].data.seq === 1 && got[1].data.on_screen_text === 'LIVE' && !('session_id' in got[1].data), `${of.stream}: a scene event carries a LiveScene`);
    assert(got[3].data.end_reason === 'max_duration_reached' && got[3].data.billed_seconds === 592 && got[3].data.scenes_count === 2 && got[3].data.ended_at instanceof Date, `${of.stream}: ended event data`);
    assert(calls[0].cancelled && calls[0].init.signal.aborted, `${of.stream} finishes after its session's ended event and closes the connection`);
  }

  // A dropped connection: the stream resumes after the last id.
  await withFakeClock(async () => {
    const { client, calls } = makeStreamClient([
      { chunks: [sseEvent('scene', from(liveSceneJSON(1, 'One.')), 12)] },
      { chunks: [sseEvent('ended', endedData, 15)], end: 'hang' },
    ]);
    const got = await collectEvents(client[of.stream]({ session_id: S1 }));
    assert(got.length === 2 && calls.length === 2, `${of.stream} reconnects after a close`);
    assert(calls[1].headers['Last-Event-ID'] === '12' && calls[1].url === `${EVENTS_URL}?session_id=${S1}&after=12`, `${of.stream} resumes after the last event id`);
  });

  // A refusal is thrown, never retried.
  {
    const { client, calls } = makeStreamClient([{ status: 404, body: { status: 'error', error: 'session_not_found', error_code: 'session_not_found', message: 'No session with this id in your organization' } }]);
    const err = await collectEvents(client[of.stream]({ session_id: LIVE_SESSION_ID })).then(() => null, (e) => e);
    assert(err instanceof sdk.NotFoundError && err.error_code === 'session_not_found' && calls.length === 1, `${of.stream} throws session_not_found, not retried`);
  }
  {
    const { client, calls } = makeStreamClient([{ chunks: [] }]);
    const err = await collectEvents(client[of.stream]({ after: -1 })).then(() => null, (e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('after') && calls.length === 0, `${of.stream} refuses an after that is not an event id`);
  }

  // The typed event, built from a name and a JSON object.
  const bare = sdk.liveWatchEventFromJSON(of.platform, 'scene', 7, { session_id: S1, ...liveSceneJSON(1, 'One.') });
  assert(bare.platform === of.platform && bare.data instanceof sdk.LiveScene, `liveWatchEventFromJSON: platform ${of.platform} when the event does not say it`);
  assert(sdk.liveWatchEventFromJSON(of.platform, 'final', 7, { session_id: S1 }) === undefined && sdk.liveWatchEventFromJSON(of.platform, 'scene', 7, null) === undefined, 'liveWatchEventFromJSON: unknown name or no object gives undefined');
}

async function runAllLiveWatchTests() {
  for (const of of LIVE_WATCH_PLATFORMS) {
    await runLiveWatchTests(of);
    await runLiveWatchErrorTests(of);
    await runLiveWatchEventStreamTests(of);
  }
}

// --- YouTube lists without AI: listYouTubeSearch / listYouTubeLive / listYouTubeChannelVideos ---
async function runYouTubeListTests() {
  // The timeout is raised to 60 s for these calls only, and never lowered.
  {
    const seen = [];
    const reply = { status: 'success', data: { results: [], videos: [], channel: { id: 'UCCCPCZNChQdGa9EkATeye4g' }, query: 'q', total_found: 0, next_cursor: null } };
    const real = new sdk.VidNavigatorClient({ apiKey: 'k', axiosConfig: { timeout: 30000 } });
    real.client.request = async (config) => { seen.push(config.timeout); return { data: reply }; };
    await real.listYouTubeSearch({ query: 'q' });
    await real.listYouTubeChannelVideos({ channel: '@FRANCE24' });
    real.client.defaults.timeout = 300000;
    await real.listYouTubeChannelVideos({ channel: '@FRANCE24' });
    real.client.defaults.timeout = 0;
    await real.listYouTubeSearch({ query: 'q' });
    assert(seen[0] === 60000 && seen[1] === 60000 && seen[2] === 300000 && seen[3] === undefined, `YouTube list timeout raised, never lowered (${seen})`);
  }

  // listYouTubeLive keeps the same 60 s minimum, and never lowers a longer one.
  {
    const seen = [];
    const reply = { status: 'success', data: { results: [], query: 'q', total_found: 0, next_cursor: null } };
    const real = new sdk.VidNavigatorClient({ apiKey: 'k', axiosConfig: { timeout: 30000 } });
    real.client.request = async (config) => { seen.push([config.url, config.timeout]); return { data: reply }; };
    await real.listYouTubeLive({ query: 'q' });
    real.client.defaults.timeout = 300000;
    await real.listYouTubeLive({ query: 'q' });
    real.client.defaults.timeout = 0;
    await real.listYouTubeLive({ cursor: 'live-c' });
    assert(seen.every(([url]) => url === '/youtube/live/search'), `listYouTubeLive posts /youtube/live/search (${seen})`);
    assert(seen[0][1] === 60000 && seen[1][1] === 300000 && seen[2][1] === undefined, `listYouTubeLive timeout raised, never lowered (${seen})`);
  }

  // searchYouTube has the list timeout with and without analyze (5.0.0: the search with analysis
  // lists first): raised to 60 s, never lowered.
  {
    const seen = [];
    const reply = { status: 'success', data: { results: [], query: 'q', total_found: 0, next_cursor: null } };
    const real = new sdk.VidNavigatorClient({ apiKey: 'k', axiosConfig: { timeout: 30000 } });
    real.client.request = async (config) => { seen.push(config.timeout); return { data: reply }; };
    await real.searchYouTube({ query: 'q' });
    await real.searchYouTube({ query: 'q', analyze: true });
    real.client.defaults.timeout = 300000;
    await real.searchYouTube({ query: 'q', analyze: true });
    real.client.defaults.timeout = 0;
    await real.searchYouTube({ query: 'q', analyze: true });
    assert(seen[0] === 60000 && seen[1] === 60000, `searchYouTube timeout: 60 s without and with analyze: true (${seen})`);
    assert(seen[2] === 300000 && seen[3] === undefined, `searchYouTube with analyze: true: a longer timeout is kept, no timeout stays none (${seen})`);
  }

  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const http = makeHttpStub(client);
  const usage = { charges: [], total_credits: 0, credits_remaining_after: 100 };
  const videoJSON = {
    id: 'HINeyiUpecg', title: 'Live news', url: 'https://www.youtube.com/watch?v=HINeyiUpecg',
    duration: 313, views: 3400, published_text: '3 days ago', channel: 'FRANCE 24',
    channel_id: 'UCCCPCZNChQdGa9EkATeye4g', channel_url: 'https://www.youtube.com/@FRANCE24',
    is_short: false, is_live: false, is_upcoming: false,
  };
  const shortJSON = { id: 's1', url: 'https://www.youtube.com/shorts/s1', title: 'A Short', is_short: true, is_live: false, is_upcoming: false };
  const sentBody = () => {
    const data = http.last().data;
    return typeof data === 'string' ? JSON.parse(data) : data;
  };

  // --- listYouTubeSearch: the body, then the parsed answer ---
  http.on('POST /youtube/search', [200, {
    status: 'success',
    data: { results: [videoJSON, shortJSON], query: 'france news', total_found: 2, next_cursor: 'c-page-2' },
    usage,
  }]);
  const page1 = await client.listYouTubeSearch({
    query: 'france news', max_results: 2, upload_date: 'week', focus: 'popularity', include_shorts: false, include_usage: true,
  });
  {
    const call = http.last();
    assert(call.method === 'POST' && call.url === '/youtube/search', 'listYouTubeSearch posts /youtube/search');
    assert(JSON.stringify(sentBody()) === JSON.stringify({
      query: 'france news', max_results: 2, upload_date: 'week', focus: 'popularity', include_shorts: false, include_usage: true, analyze: false,
    }), `listYouTubeSearch sends every given field with analyze: false (${JSON.stringify(sentBody())})`);
  }
  assert(page1.results.length === 2 && page1.results.every((v) => v instanceof sdk.YouTubeListedVideo), 'listYouTubeSearch parses results as YouTubeListedVideo');
  assert(page1.results[0].views === 3400 && page1.results[0].channel === 'FRANCE 24' && page1.results[1].is_short === true, 'listYouTubeSearch result fields');
  assert(page1.query === 'france news' && page1.total_found === 2 && page1.next_cursor === 'c-page-2', 'listYouTubeSearch query / total_found / next_cursor');
  assert(page1.usage instanceof sdk.UsageBlock && page1.usage.credits_remaining_after === 100, 'listYouTubeSearch parses usage as UsageBlock');

  // Only the fields given are sent: no defaults filled in, undefined left out, analyze always false.
  await client.listYouTubeSearch({ query: 'france news', focus: undefined, max_results: undefined });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ query: 'france news', analyze: false }), `listYouTubeSearch sends only the given fields (${JSON.stringify(sentBody())})`);
  await client.listYouTubeSearch({ query: 'france news', analyze: true });
  assert(sentBody().analyze === false, 'listYouTubeSearch always sends analyze: false');

  // The 3.7.0 filters travel as given: type, length, features, country.
  await client.listYouTubeSearch({ query: 'cooking', type: 'shorts', length: 'short', features: ['hd', 'subtitles'], country: 'fr' });
  assert(JSON.stringify(sentBody()) === JSON.stringify({
    query: 'cooking', type: 'shorts', length: 'short', features: ['hd', 'subtitles'], country: 'fr', analyze: false,
  }), `listYouTubeSearch sends type / length / features / country (${JSON.stringify(sentBody())})`);
  await client.listYouTubeSearch({ query: 'cooking', type: 'videos', length: 'long', features: ['4k', 'creative_commons', '360', 'vr180', '3d', 'hdr', 'location', 'purchased'], upload_date: 'month', focus: 'popularity' });
  assert(JSON.stringify(sentBody()) === JSON.stringify({
    query: 'cooking', type: 'videos', length: 'long', features: ['4k', 'creative_commons', '360', 'vr180', '3d', 'hdr', 'location', 'purchased'], upload_date: 'month', focus: 'popularity', analyze: false,
  }), `listYouTubeSearch sends the filters with the 3.6.0 ones (${JSON.stringify(sentBody())})`);
  await client.listYouTubeSearch({ query: 'cooking', country: 'ca', type: undefined, length: undefined, features: undefined });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ query: 'cooking', country: 'ca', analyze: false }), `listYouTubeSearch leaves out the filters not given, no default filled in (${JSON.stringify(sentBody())})`);

  // The next page: the cursor alone, and the end of the list.
  http.on('POST /youtube/search', [200, { status: 'success', data: { results: [videoJSON], query: 'france news', total_found: 1, next_cursor: null } }]);
  const page2 = await client.listYouTubeSearch({ cursor: 'c-page-2' });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ cursor: 'c-page-2', analyze: false }), 'listYouTubeSearch with a cursor sends the cursor alone');
  assert(page2.next_cursor === null && page2.usage === undefined, 'listYouTubeSearch: next_cursor null at the end, no usage when not asked');
  http.on('POST /youtube/search', [200, { status: 'success', data: { results: [], query: 'nothing', total_found: 0 } }]);
  const empty = await client.listYouTubeSearch({ query: 'nothing' });
  assert(empty.results.length === 0 && empty.next_cursor === null, 'listYouTubeSearch: no results, next_cursor null when the API leaves it out');

  // --- searchYouTube without AI, the default: exactly what listYouTubeSearch sends and returns ---
  const listAnswer = {
    status: 'success',
    data: { results: [videoJSON, shortJSON], query: 'france news', total_found: 2, next_cursor: 'c-page-2' },
    usage,
  };
  http.on('POST /youtube/search', [200, listAnswer]);
  const listPayload = {
    query: 'france news', max_results: 2, upload_date: 'week', focus: 'popularity', include_shorts: false,
    type: 'videos', length: 'medium', features: ['hd'], country: 'fr', include_usage: true,
  };
  const viaSearch = await client.searchYouTube(listPayload);
  const searchBody = JSON.stringify(sentBody());
  const viaList = await client.listYouTubeSearch(listPayload);
  const listBody = JSON.stringify(sentBody());
  assert(http.last().url === '/youtube/search' && searchBody === listBody, `searchYouTube without analyze sends the body of listYouTubeSearch (${searchBody})`);
  assert(searchBody === JSON.stringify({ ...listPayload, analyze: false }), `searchYouTube without analyze sends analyze: false explicitly (${searchBody})`);
  assert(JSON.stringify(viaSearch) === JSON.stringify(viaList), 'searchYouTube without analyze returns what listYouTubeSearch returns');
  assert(viaSearch.results.length === 2 && viaSearch.results.every((v) => v instanceof sdk.YouTubeListedVideo), 'searchYouTube without analyze parses results as YouTubeListedVideo');
  assert(viaSearch.next_cursor === 'c-page-2' && viaSearch.query === 'france news' && viaSearch.total_found === 2, 'searchYouTube without analyze: query / total_found / next_cursor');
  assert(viaSearch.usage instanceof sdk.UsageBlock && !('explanation' in viaSearch) && !('status' in viaSearch), 'searchYouTube without analyze: usage, and none of the AI fields');

  await client.searchYouTube({ query: 'france news', analyze: false });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ query: 'france news', analyze: false }), `searchYouTube with analyze: false sends analyze: false once, last (${JSON.stringify(sentBody())})`);
  await client.searchYouTube({ analyze: false, query: 'france news', focus: 'relevance', upload_date: undefined, cursor: null });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ query: 'france news', focus: 'relevance', analyze: false }), `searchYouTube without AI leaves out the fields not given (${JSON.stringify(sentBody())})`);
  await client.searchYouTube({ cursor: 'c-page-2' });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ cursor: 'c-page-2', analyze: false }), 'searchYouTube with a cursor sends the cursor alone, with analyze: false');
  await client.searchYouTube({ query: 'france news', analyze: null });
  assert(sentBody().analyze === false, 'searchYouTube with analyze: null is the default, without AI');

  // --- searchYouTube with analyze: true (5.0.0): the same search and parameters, then the analysis ---
  const aiJSON = {
    ...videoJSON, published_at: '2026-12-17T21:14:00Z',
    likes: 120, published_date: '2026-12-17', relevance_score: 0.92, transcript_summary: 'Attention explained.',
    people: ['Ada Example'], places: ['Example City'], key_subjects: ['Attention'], timestamp: 42, relevant_text: 'Attention is...', query_relevance: 'Explains it.',
  };
  http.on('POST /youtube/search', [200, {
    status: 'success',
    data: { results: [aiJSON, shortJSON], query: 'how transformers work', total_found: 2, next_cursor: 'c-ai-2', explanation: 'One video matches.' },
    usage,
  }]);
  // Every parameter of the search without analysis, and purpose, travel as given, analyze: true last.
  const aiPayload = {
    query: 'how transformers work', max_results: 4, focus: 'popularity', upload_date: 'year', type: 'videos', length: 'medium',
    features: ['hd', 'subtitles'], include_shorts: false, country: 'fr', purpose: 'support', include_usage: true,
  };
  const ranked = await client.searchYouTube({ ...aiPayload, analyze: true });
  assert(http.last().url === '/youtube/search' && JSON.stringify(sentBody()) === JSON.stringify({ ...aiPayload, analyze: true }), `searchYouTube with analyze: true sends the parameters of the search and analyze: true (${JSON.stringify(sentBody())})`);
  assert(ranked.results.length === 2 && ranked.results.every((v) => v instanceof sdk.YouTubeAnalyzedVideo && v instanceof sdk.YouTubeListedVideo), 'searchYouTube with analyze: true parses results as YouTubeAnalyzedVideo');
  {
    const [best, plain] = ranked.results;
    assert(best.id === 'HINeyiUpecg' && best.views === 3400 && best.published_text === '3 days ago' && best.published_at === '2026-12-17T21:14:00Z', 'searchYouTube with analyze: true: the listed fields of each video');
    assert(best.likes === 120 && best.published_date === '2026-12-17' && best.relevance_score === 0.92 && best.people[0] === 'Ada Example' && best.timestamp === 42, 'searchYouTube with analyze: true: the analysis of each video');
    assert(plain.is_short === true && !('relevance_score' in plain) && !('likes' in plain), 'searchYouTube with analyze: true: a field the API leaves out stays absent');
  }
  assert(ranked.next_cursor === 'c-ai-2' && ranked.explanation === 'One video matches.' && ranked.total_found === 2 && ranked.usage instanceof sdk.UsageBlock, 'searchYouTube with analyze: true: next_cursor / explanation / total_found / usage');
  assert(ranked.status === 'success' && ranked.error_code === undefined, 'searchYouTube with analyze: true: status success, no error_code');

  // The next page: the cursor alone, with analyze: true; the end of the list.
  http.on('POST /youtube/search', [200, { status: 'success', data: { results: [aiJSON], query: 'how transformers work', total_found: 1, next_cursor: null, explanation: '' } }]);
  const rankedNext = await client.searchYouTube({ cursor: 'c-ai-2', analyze: true });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ cursor: 'c-ai-2', analyze: true }), `searchYouTube with analyze: true and a cursor sends the cursor alone (${JSON.stringify(sentBody())})`);
  assert(rankedNext.next_cursor === null && rankedNext.usage === undefined, 'searchYouTube with analyze: true: next_cursor null at the end, no usage when not asked');
  http.on('POST /youtube/search', [200, { status: 'success', data: { query: 'nothing', total_found: 0, explanation: 'No videos found matching your search criteria' } }]);
  const rankedNone = await client.searchYouTube({ query: 'nothing', analyze: true });
  assert(Array.isArray(rankedNone.results) && rankedNone.results.length === 0 && rankedNone.next_cursor === null, 'searchYouTube with analyze: true: results and next_cursor default when the API leaves them out');

  // Only the fields given are sent; analyze: true goes last, once.
  await client.searchYouTube({ analyze: true, query: 'q', cursor: undefined, country: undefined, purpose: null });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ query: 'q', analyze: true }), `searchYouTube with analyze: true: undefined fields are not sent, nothing else added (${JSON.stringify(sentBody())})`);

  // analyze from a boolean flag: the same body either way, analyze sent as given.
  for (const flag of [true, false]) {
    await client.searchYouTube({ query: 'q', upload_date: 'week', analyze: flag });
    assert(JSON.stringify(sentBody()) === JSON.stringify({ query: 'q', upload_date: 'week', analyze: flag }), `searchYouTube with analyze: ${flag} from a flag sends the same parameters (${JSON.stringify(sentBody())})`);
  }

  // --- listYouTubeLive: the body, then the parsed answer ---
  const liveJSON = {
    id: 'live1', title: 'Live coverage', url: 'https://www.youtube.com/watch?v=live1', description: 'Live now',
    live_viewers: 5400, channel: 'FRANCE 24', channel_id: 'UCCCPCZNChQdGa9EkATeye4g', channel_url: 'https://www.youtube.com/@FRANCE24',
    is_short: false, is_live: true, is_upcoming: false,
  };
  http.on('POST /youtube/live/search', [200, {
    status: 'success',
    data: { results: [liveJSON], query: 'breaking news', total_found: 1, next_cursor: 'live-page-2' },
    usage,
  }]);
  const livePage = await client.listYouTubeLive({
    query: 'breaking news', max_results: 1, focus: 'popularity', features: ['hd', 'subtitles'], country: 'gb', include_usage: true,
  });
  {
    const call = http.last();
    assert(call.method === 'POST' && call.url === '/youtube/live/search', 'listYouTubeLive posts /youtube/live/search');
    assert(JSON.stringify(sentBody()) === JSON.stringify({
      query: 'breaking news', max_results: 1, focus: 'popularity', features: ['hd', 'subtitles'], country: 'gb', include_usage: true,
    }), `listYouTubeLive sends every given field (${JSON.stringify(sentBody())})`);
    assert(!('analyze' in sentBody()), 'listYouTubeLive sends no analyze field');
  }
  assert(livePage.results.length === 1 && livePage.results[0] instanceof sdk.YouTubeListedVideo, 'listYouTubeLive parses results as YouTubeListedVideo');
  {
    const b = livePage.results[0];
    assert(b.is_live === true && b.live_viewers === 5400 && b.channel === 'FRANCE 24', 'listYouTubeLive result: is_live, live_viewers, channel');
    assert(!('duration' in b) && !('published_text' in b) && !('views' in b), 'listYouTubeLive result: no duration, published_text or views');
  }
  assert(livePage.query === 'breaking news' && livePage.total_found === 1 && livePage.next_cursor === 'live-page-2', 'listYouTubeLive query / total_found / next_cursor');
  assert(livePage.usage instanceof sdk.UsageBlock && livePage.usage.credits_remaining_after === 100, 'listYouTubeLive parses usage as UsageBlock');

  // Only the fields given are sent, with no analyze; the next page is the cursor alone.
  await client.listYouTubeLive({ query: 'breaking news', focus: undefined, country: undefined, features: undefined });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ query: 'breaking news' }), `listYouTubeLive sends only the given fields (${JSON.stringify(sentBody())})`);
  http.on('POST /youtube/live/search', [200, { status: 'success', data: { results: [], query: 'breaking news', total_found: 0, next_cursor: null } }]);
  const liveEnd = await client.listYouTubeLive({ cursor: 'live-page-2' });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ cursor: 'live-page-2' }), 'listYouTubeLive with a cursor sends the cursor alone');
  assert(liveEnd.results.length === 0 && liveEnd.next_cursor === null && liveEnd.usage === undefined, 'listYouTubeLive: no results, next_cursor null at the end, no usage when not asked');
  http.on('POST /youtube/live/search', [200, { status: 'success', data: { query: 'nobody live', total_found: 0 } }]);
  const liveNone = await client.listYouTubeLive({ query: 'nobody live' });
  assert(Array.isArray(liveNone.results) && liveNone.results.length === 0 && liveNone.next_cursor === null, 'listYouTubeLive: results and next_cursor default when the API leaves them out');

  // --- listYouTubeChannelVideos ---
  http.on('POST /youtube/channel', [200, {
    status: 'success',
    data: {
      channel: { id: 'UCCCPCZNChQdGa9EkATeye4g', title: 'FRANCE 24', handle: '@FRANCE24', url: 'https://www.youtube.com/@FRANCE24', subscriber_count: 8800000, video_count: 151000 },
      videos: [videoJSON],
      total_found: 1,
      next_cursor: 'ch-page-2',
    },
    usage,
  }]);
  const channelPage = await client.listYouTubeChannelVideos({ channel: '@FRANCE24', sort: 'popular', max_results: 1, include_usage: true });
  {
    const call = http.last();
    assert(call.method === 'POST' && call.url === '/youtube/channel', 'listYouTubeChannelVideos posts /youtube/channel');
    assert(JSON.stringify(sentBody()) === JSON.stringify({ channel: '@FRANCE24', sort: 'popular', max_results: 1, include_usage: true }), `listYouTubeChannelVideos sends the given fields (${JSON.stringify(sentBody())})`);
    assert(!('analyze' in sentBody()), 'listYouTubeChannelVideos sends no analyze field');
  }
  assert(channelPage.channel instanceof sdk.YouTubeChannel && channelPage.channel.handle === '@FRANCE24' && channelPage.channel.subscriber_count === 8800000, 'listYouTubeChannelVideos parses channel as YouTubeChannel');
  assert(channelPage.videos.length === 1 && channelPage.videos[0] instanceof sdk.YouTubeListedVideo && channelPage.videos[0].duration === 313, 'listYouTubeChannelVideos parses videos as YouTubeListedVideo');
  assert(channelPage.total_found === 1 && channelPage.next_cursor === 'ch-page-2', 'listYouTubeChannelVideos total_found / next_cursor');
  assert(channelPage.usage instanceof sdk.UsageBlock, 'listYouTubeChannelVideos parses usage as UsageBlock');
  await client.listYouTubeChannelVideos({ channel: 'https://www.youtube.com/@FRANCE24', sort: undefined });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ channel: 'https://www.youtube.com/@FRANCE24' }), 'listYouTubeChannelVideos sends only the given fields');
  await client.listYouTubeChannelVideos({ cursor: 'ch-page-2' });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ cursor: 'ch-page-2' }), 'listYouTubeChannelVideos with a cursor sends the cursor alone');

  // --- Local validation: nothing is sent without query / channel or cursor ---
  const before = http.calls.length;
  for (const bad of [undefined, {}, { query: '' }, { query: '   ' }, { cursor: '' }, { max_results: 5, focus: 'popularity' }, { type: 'shorts', length: 'short', features: ['hd'], country: 'fr' }]) {
    const err = await client.listYouTubeSearch(bad).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && !(err instanceof sdk.BadRequestError) && err.message.includes('query') && err.message.includes('cursor'), `listYouTubeSearch refuses ${JSON.stringify(bad)} locally`);
  }
  for (const bad of [undefined, {}, { query: '' }, { query: '   ' }, { cursor: '' }, { query: null, cursor: null }, { focus: 'popularity', features: ['hd'], country: 'gb' }]) {
    const err = await client.listYouTubeLive(bad).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && !(err instanceof sdk.BadRequestError) && err.message.includes('query') && err.message.includes('cursor'), `listYouTubeLive refuses ${JSON.stringify(bad)} locally`);
  }
  for (const bad of [undefined, {}, { channel: '' }, { cursor: '' }, { sort: 'latest' }]) {
    const err = await client.listYouTubeChannelVideos(bad).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('channel') && err.message.includes('cursor'), `listYouTubeChannelVideos refuses ${JSON.stringify(bad)} locally`);
  }
  // searchYouTube needs query or cursor, with or without analyze (5.0.0: the same rule both ways).
  for (const bad of [
    undefined, {}, { query: '' }, { analyze: false }, { query: '   ', analyze: false, country: 'fr' },
    { analyze: true }, { analyze: true, query: '' }, { analyze: true, query: '   ' }, { analyze: true, query: null, cursor: null },
    { analyze: true, cursor: '' }, { analyze: true, max_results: 5, purpose: 'support', upload_date: 'week' },
  ]) {
    const err = await client.searchYouTube(bad).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && !(err instanceof sdk.BadRequestError) && err.message === 'Pass query, or the cursor of a previous call', `searchYouTube refuses ${JSON.stringify(bad)} locally, as listYouTubeSearch (${err && err.message})`);
  }
  for (const analyze of ['true', 1, 'yes']) {
    const err = await client.searchYouTube({ query: 'q', analyze }).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('analyze must be true') && err.message.includes('false'), `searchYouTube refuses analyze: ${JSON.stringify(analyze)} locally`);
  }
  // purpose only changes the analysis: without analyze: true it is refused locally, as in the Python SDK.
  for (const bad of [{ query: 'q', purpose: 'explain' }, { query: 'q', analyze: false, purpose: 'support' }, { query: 'q', analyze: null, purpose: 'oppose' }, { cursor: 'c', purpose: 'standard' }, { purpose: 'example' }]) {
    const err = await client.searchYouTube(bad).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && !(err instanceof sdk.BadRequestError) && err.message === 'purpose needs analyze: true', `searchYouTube refuses ${JSON.stringify(bad)} locally (${err && err.message})`);
  }
  {
    const err = await client.listYouTubeSearch({ query: 'q', purpose: 'explain' }).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message === 'purpose needs analyze: true', `listYouTubeSearch refuses purpose locally (${err && err.message})`);
  }
  assert(http.calls.length === before, 'refused YouTube list calls never reach the API');
  {
    // purpose: undefined or null is not given: the search without analysis goes through.
    http.on('POST /youtube/search', [200, { status: 'success', data: { results: [], query: 'q', total_found: 0, next_cursor: null } }]);
    await client.searchYouTube({ query: 'q', purpose: undefined, analyze: false });
    assert(JSON.stringify(sentBody()) === JSON.stringify({ query: 'q', analyze: false }), `searchYouTube without analyze: purpose undefined is not sent (${JSON.stringify(sentBody())})`);
    await client.searchYouTube({ query: 'q', purpose: null });
    assert(JSON.stringify(sentBody()) === JSON.stringify({ query: 'q', analyze: false }), `searchYouTube without analyze: purpose null is not sent (${JSON.stringify(sentBody())})`);
  }

  // 5.0.0: no refusal by mode left. Every parameter works with and without analyze, and the
  // parameters the API removed (start_year, end_year, duration, use_enhanced_search, focus
  // recency / brevity) are not checked by the SDK: the API refuses them with a 400.
  http.on('POST /youtube/search', [200, { status: 'success', data: { results: [], query: 'q', total_found: 0, next_cursor: null } }]);
  for (const analyze of [true, false]) {
    for (const [name, value] of [['upload_date', 'week'], ['include_shorts', false], ['type', 'shorts'], ['length', 'long'], ['features', ['hd']], ['country', 'fr'], ['cursor', 'c-page-2']]) {
      const res = await client.searchYouTube({ query: 'q', analyze, [name]: value }).catch((e) => e);
      assert(!(res instanceof Error) && JSON.stringify(sentBody()[name]) === JSON.stringify(value) && sentBody().analyze === analyze, `searchYouTube with analyze: ${analyze} sends ${name} (${res instanceof Error ? res.message : 'ok'})`);
    }
  }
  for (const [name, value] of [['start_year', 2021], ['end_year', 2023], ['duration', 300], ['use_enhanced_search', true], ['focus', 'recency'], ['focus', 'brevity']]) {
    http.on('POST /youtube/search', [400, { status: 'error', error: 'invalid_parameter', message: `${name} was removed` }]);
    const err = await client.searchYouTube({ query: 'q', analyze: true, [name]: value }).catch((e) => e);
    assert(err instanceof sdk.BadRequestError && err.error_code === 'invalid_parameter' && sentBody()[name] === value, `searchYouTube passes the removed ${name}: ${JSON.stringify(value)} through, and the API's 400 throws BadRequestError (${err && err.message})`);
  }

  // --- Errors: by HTTP status, with the API's code in error_code ---
  const cases = [
    ['listYouTubeChannelVideos 404 channel_not_found', 'POST /youtube/channel', () => client.listYouTubeChannelVideos({ channel: '@nobody-here' }), 404, { status: 'error', error: 'channel_not_found', message: 'No YouTube channel at this address.' }, sdk.NotFoundError],
    ['listYouTubeChannelVideos 400 invalid_channel', 'POST /youtube/channel', () => client.listYouTubeChannelVideos({ channel: 'https://www.youtube.com/watch?v=HINeyiUpecg' }), 400, { status: 'error', error: 'invalid_channel', message: 'Not a channel address.' }, sdk.BadRequestError],
    ['listYouTubeChannelVideos 400 invalid_cursor', 'POST /youtube/channel', () => client.listYouTubeChannelVideos({ cursor: 'c-page-2' }), 400, { status: 'error', error: 'invalid_cursor', message: 'This cursor does not belong to this endpoint.' }, sdk.BadRequestError],
    ['listYouTubeChannelVideos 502 youtube_unavailable', 'POST /youtube/channel', () => client.listYouTubeChannelVideos({ channel: '@FRANCE24' }), 502, { status: 'error', error: 'youtube_unavailable', message: 'YouTube did not answer. Retry later.' }, sdk.ServerError],
    ['listYouTubeChannelVideos 402 insufficient_credits', 'POST /youtube/channel', () => client.listYouTubeChannelVideos({ channel: '@FRANCE24' }), 402, { status: 'error', error: 'insufficient_credits', message: 'Not enough credits.' }, sdk.InsufficientCreditsError],
    ['listYouTubeSearch 400 invalid_cursor', 'POST /youtube/search', () => client.listYouTubeSearch({ cursor: 'ch-page-2' }), 400, { status: 'error', error: 'invalid_cursor', message: 'This cursor does not belong to this endpoint.' }, sdk.BadRequestError],
    ['listYouTubeSearch 400 invalid_parameter', 'POST /youtube/search', () => client.listYouTubeSearch({ query: 'q', focus: 'recency' }), 400, { status: 'error', error: 'invalid_parameter', message: 'focus must be relevance or popularity.' }, sdk.BadRequestError],
    ['listYouTubeSearch 502 youtube_unavailable', 'POST /youtube/search', () => client.listYouTubeSearch({ query: 'q' }), 502, { status: 'error', error: 'youtube_unavailable', message: 'YouTube did not answer. Retry later.' }, sdk.ServerError],
    ['listYouTubeSearch 402 insufficient_credits', 'POST /youtube/search', () => client.listYouTubeSearch({ query: 'q' }), 402, { status: 'error', error: 'insufficient_credits', message: 'Not enough credits.' }, sdk.InsufficientCreditsError],
    ['listYouTubeSearch 400 unknown country', 'POST /youtube/search', () => client.listYouTubeSearch({ query: 'q', country: 'zz' }), 400, { status: 'error', error: 'invalid_parameter', message: 'country is not a supported country code.' }, sdk.BadRequestError],
    ['listYouTubeSearch 400 shorts without shorts', 'POST /youtube/search', () => client.listYouTubeSearch({ query: 'q', type: 'shorts', include_shorts: false }), 400, { status: 'error', error: 'invalid_parameter', message: 'type shorts cannot be used with include_shorts false.' }, sdk.BadRequestError],
    ['listYouTubeSearch 400 live cursor', 'POST /youtube/search', () => client.listYouTubeSearch({ cursor: 'live-page-2' }), 400, { status: 'error', error: 'invalid_cursor', message: 'This cursor does not belong to this endpoint.' }, sdk.BadRequestError],
    ['listYouTubeLive 400 invalid_cursor', 'POST /youtube/live/search', () => client.listYouTubeLive({ cursor: 'c-page-2' }), 400, { status: 'error', error: 'invalid_cursor', message: 'This cursor does not belong to this endpoint.' }, sdk.BadRequestError],
    ['listYouTubeLive 400 invalid_parameter', 'POST /youtube/live/search', () => client.listYouTubeLive({ query: 'q', type: 'shorts' }), 400, { status: 'error', error: 'invalid_parameter', message: 'type does not apply to live search.' }, sdk.BadRequestError],
    ['listYouTubeLive 502 youtube_unavailable', 'POST /youtube/live/search', () => client.listYouTubeLive({ query: 'q' }), 502, { status: 'error', error: 'youtube_unavailable', message: 'YouTube did not answer. Retry later.' }, sdk.ServerError],
    ['listYouTubeLive 402 insufficient_credits', 'POST /youtube/live/search', () => client.listYouTubeLive({ query: 'q' }), 402, { status: 'error', error: 'insufficient_credits', message: 'Not enough credits.' }, sdk.InsufficientCreditsError],
  ];
  for (const [label, key, call, status, data, Cls] of cases) {
    http.on(key, [status, data]);
    const e = await call().then(() => null, (err) => err);
    assert(e instanceof Cls, `${label} throws ${Cls.name}`, e && `${e.name}: ${e.message}`);
    if (e) {
      assert(e.status_code === status && e.error_code === data.error, `${label} carries status_code / error_code`);
      assert(e.message.includes(data.message) && e.error_message === data.message, `${label} carries the API message`);
    }
  }
  http.on('POST /youtube/search', [402, { status: 'error', error: 'insufficient_credits', message: 'Not enough credits.' }]);
  const noCredits = await client.listYouTubeSearch({ query: 'q' }).catch((e) => e);
  assert(noCredits instanceof sdk.PaymentRequiredError && noCredits.status === undefined, 'listYouTubeSearch 402 throws, never a partial result');
}

// --- One YouTube live: getYouTubeLiveInfo ---
async function runYouTubeLiveInfoTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const http = makeHttpStub(client);
  const usage = { charges: [{ service_type: 'residential_request', quantity: 1, credits: 0.005 }], total_credits: 0.005 };
  const sentBody = () => {
    const data = http.last().data;
    return typeof data === 'string' ? JSON.parse(data) : data;
  };

  // The live alone: the body, then the parsed answer.
  http.on('POST /youtube/live/info', [200, { status: 'success', data: { live: YT_LIVE_JSON }, usage }]);
  const plain = await client.getYouTubeLiveInfo({ video_id: 'Ab3dEf6hIj0', include_usage: true });
  {
    const call = http.last();
    assert(call.method === 'POST' && call.url === '/youtube/live/info', 'getYouTubeLiveInfo posts /youtube/live/info');
    assert(JSON.stringify(sentBody()) === JSON.stringify({ video_id: 'Ab3dEf6hIj0', include_usage: true }), `getYouTubeLiveInfo sends the given fields (${JSON.stringify(sentBody())})`);
  }
  const live = plain.live;
  assert(live instanceof sdk.YouTubeLive, 'getYouTubeLiveInfo: live is a YouTubeLive');
  assert(live.id === 'Ab3dEf6hIj0' && live.url.endsWith('Ab3dEf6hIj0') && live.status === 'live' && live.is_live === true, 'YouTubeLive id / url / status / is_live');
  assert(live.title === 'LIVE: Evening news' && live.description.startsWith('The news of the day') && live.thumbnail.includes('hqdefault'), 'YouTubeLive title / description / thumbnail');
  assert(live.viewers === 3189 && live.views === null && live.likes === 405, 'YouTubeLive viewers / views / likes');
  assert(live.date_text === 'Started streaming 8 hours ago', 'YouTubeLive date_text');
  assert(live.channel === 'News Channel' && live.channel_id === 'UCnewsChannel0000000000a' && live.channel_url === 'https://www.youtube.com/@newschannel', 'YouTubeLive channel / channel_id / channel_url');
  assert(live.channel_subscribers === 12200000 && live.channel_verified === true && live.chat_enabled === true, 'YouTubeLive channel_subscribers / channel_verified / chat_enabled');
  assert(plain.comments === undefined && plain.pinned_comment === undefined, 'getYouTubeLiveInfo: no chat fields without include_comments');
  assert(plain.usage instanceof sdk.UsageBlock && plain.usage.chargeFor('residential_request').quantity === 1, 'getYouTubeLiveInfo usage: 1 residential_request');

  // With the chat.
  http.on('POST /youtube/live/info', [200, {
    status: 'success',
    data: { live: YT_LIVE_JSON, comments: YT_COMMENTS_JSON, pinned_comment: { author: '@newschannel', text: 'Be kind in the chat' } },
  }]);
  const chat = await client.getYouTubeLiveInfo({ channel: '@newschannel', include_comments: true, comments_limit: 20 });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ channel: '@newschannel', include_comments: true, comments_limit: 20 }), `getYouTubeLiveInfo sends include_comments / comments_limit (${JSON.stringify(sentBody())})`);
  assert(chat.comments.length === 4, 'getYouTubeLiveInfo returns the comments');
  const [first, paid, owner, member] = chat.comments;
  assert(first.id === 'ChwKGkNvbW1lbnQx' && first.author === '@viewer_one' && first.author_channel_id === 'UCviewerOne000000000000a' && first.text === 'Hello from Lyon', 'YouTubeLiveComment id / author / author_channel_id / text');
  assert(first.created_at instanceof Date && first.created_at.toISOString() === '2026-12-08T20:00:05.329Z', 'YouTubeLiveComment created_at is a Date');
  assert(first.type === 'text' && first.amount === null && Array.isArray(first.badges) && first.badges.length === 0, 'YouTubeLiveComment type / amount / badges of a text message');
  assert(paid.type === 'super_chat' && paid.amount === '$5.00' && paid.badges.join() === 'member', 'YouTubeLiveComment: a Super Chat has its amount');
  assert(owner.badges.join() === 'owner,verified' && member.type === 'membership' && member.author_channel_id === null, 'YouTubeLiveComment badges / membership');
  assert(chat.comments.every((c, i, all) => i === 0 || all[i - 1].created_at >= c.created_at), 'comments newest first, as sent');
  assert(chat.pinned_comment.author === '@newschannel' && chat.pinned_comment.text === 'Be kind in the chat', 'getYouTubeLiveInfo pinned_comment');
  assert(chat.usage === undefined, 'getYouTubeLiveInfo: no usage when not asked');

  // A url, and include_comments: false is sent (a value, not an absence).
  http.on('POST /youtube/live/info', [200, { status: 'success', data: { live: YT_LIVE_JSON } }]);
  await client.getYouTubeLiveInfo({ url: 'https://www.youtube.com/live/Ab3dEf6hIj0', include_comments: false });
  assert(JSON.stringify(sentBody()) === JSON.stringify({ url: 'https://www.youtube.com/live/Ab3dEf6hIj0', include_comments: false }), `getYouTubeLiveInfo sends url and include_comments: false (${JSON.stringify(sentBody())})`);

  // Exactly one of video_id, url or channel, checked before anything is sent.
  const before = http.calls.length;
  for (const bad of [
    {},
    { video_id: '' },
    { include_comments: true },
    { video_id: 'Ab3dEf6hIj0', url: 'https://youtu.be/Ab3dEf6hIj0' },
    { video_id: 'Ab3dEf6hIj0', channel: '@newschannel' },
    { url: 'https://www.youtube.com/@newschannel', channel: '@newschannel' },
    { video_id: 'Ab3dEf6hIj0', url: 'https://youtu.be/Ab3dEf6hIj0', channel: '@newschannel' },
  ]) {
    const err = await client.getYouTubeLiveInfo(bad).catch((e) => e);
    assert(err instanceof sdk.VidNavigatorError && err.message.includes('exactly one of video_id, url or channel'), `getYouTubeLiveInfo refuses ${JSON.stringify(bad)}`);
  }
  assert(http.calls.length === before, 'refused getYouTubeLiveInfo calls never reach the API');

  // Errors.
  const error = (code, message) => ({ status: 'error', error: code, message });
  for (const [status, code, Cls] of [
    [404, 'live_not_found', sdk.NotFoundError],
    [502, 'youtube_unavailable', sdk.ServerError],
    [400, 'invalid_parameter', sdk.BadRequestError],
    [400, 'invalid_video_id', sdk.BadRequestError],
    [400, 'invalid_url', sdk.BadRequestError],
    [400, 'invalid_channel', sdk.BadRequestError],
    [400, 'invalid_comments_limit', sdk.BadRequestError],
    [402, 'insufficient_credits', sdk.InsufficientCreditsError],
  ]) {
    http.on('POST /youtube/live/info', [status, error(code, 'No.')]);
    const e = await client.getYouTubeLiveInfo({ channel: '@nobody-here' }).then(() => null, (err) => err);
    assert(e instanceof Cls && e.status_code === status && e.error_code === code, `getYouTubeLiveInfo ${status} ${code} throws ${Cls.name}`, e && `${e.name}: ${e.status_code} ${e.error_code}`);
  }

  // The timeout is raised to 60 s for this call only, and never lowered.
  const seen = [];
  const reply = { status: 'success', data: { live: YT_LIVE_JSON } };
  const real = new sdk.VidNavigatorClient({ apiKey: 'k', axiosConfig: { timeout: 30000 } });
  real.client.request = async (config) => { seen.push(config.timeout); return { data: reply }; };
  await real.getYouTubeLiveInfo({ video_id: 'Ab3dEf6hIj0' });
  real.client.defaults.timeout = 300000;
  await real.getYouTubeLiveInfo({ video_id: 'Ab3dEf6hIj0' });
  real.client.defaults.timeout = 0;
  await real.getYouTubeLiveInfo({ video_id: 'Ab3dEf6hIj0' });
  assert(seen[0] === 60000 && seen[1] === 300000 && seen[2] === undefined, `getYouTubeLiveInfo timeout raised, never lowered (${seen})`);
}

// --- Snapchat, without AI ---
async function runSnapchatTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const http = makeHttpStub(client);
  const sentBody = () => {
    const data = http.last().data;
    return typeof data === 'string' ? JSON.parse(data) : data;
  };
  const usage = { charges: [{ service_type: 'snapchat_request', quantity: 1, credits: 0.001 }], total_credits: 0.001 };
  const video = {
    id: 'W7_EDl', url: 'https://www.snapchat.com/@example_user/spotlight/W7_EDl', title: 'A run', duration: 9,
    published_at: '2026-08-29T11:24:58.205Z', views: 635649, likes: 61370, creator: 'example_user', hashtags: ['football'],
  };
  const place = { id: 'pl-1', name: 'London', country: 'GB', latitude: 51.5, longitude: -0.12, url: 'https://www.snapchat.com/place/london/pl-1' };
  const sent = (path, body) => {
    const call = http.last();
    assert(call.method === 'POST' && call.url === path, `${path} is posted`);
    assert(JSON.stringify(sentBody()) === JSON.stringify(body), `${path} sends only the given fields (${JSON.stringify(sentBody())})`);
  };

  // search
  http.on('POST /snapchat/search', [200, { status: 'success', data: {
    query: 'football', country: 'US', videos: [video],
    profiles: [{ username: 'example_user', url: 'https://www.snapchat.com/@example_user', is_official: false }],
    places: [place], related_hashtags: ['soccer'], total_found: 1,
  }, usage }]);
  const found = await client.searchSnapchat({ query: 'football', country: 'us', include_usage: true });
  sent('/snapchat/search', { query: 'football', country: 'us', include_usage: true });
  assert(found.country === 'US' && found.total_found === 1 && found.related_hashtags[0] === 'soccer', 'searchSnapchat query / country / hashtags');
  assert(found.videos[0].published_at instanceof Date && found.videos[0].published_at.toISOString() === '2026-08-29T11:24:58.205Z', 'SnapchatVideo published_at is a Date');
  assert(found.videos[0].views === 635649 && found.videos[0].creator === 'example_user' && found.videos[0].caption === undefined, 'SnapchatVideo fields; absent stays absent');
  assert(found.profiles[0].username === 'example_user' && found.places[0].id === 'pl-1', 'searchSnapchat profiles and places');
  assert(found.usage instanceof sdk.UsageBlock && found.usage.total_credits === 0.001, 'searchSnapchat usage');
  http.on('POST /snapchat/search', [200, { status: 'success', data: { query: 'x', country: 'FR', total_found: 0 } }]);
  const empty = await client.searchSnapchat({ query: 'x' });
  sent('/snapchat/search', { query: 'x' });
  assert(empty.videos.length === 0 && empty.profiles.length === 0 && empty.places.length === 0 && empty.related_hashtags.length === 0 && empty.usage === undefined, 'searchSnapchat: empty lists, no usage when not asked');

  // hashtag, topic
  http.on('POST /snapchat/hashtag', [200, { status: 'success', data: { hashtag: 'football', videos: [video], related_topics: ['real-madrid'], total_found: 1 } }]);
  const tag = await client.getSnapchatHashtagVideos({ hashtag: '#football' });
  sent('/snapchat/hashtag', { hashtag: '#football' });
  assert(tag.hashtag === 'football' && tag.videos.length === 1 && tag.related_topics[0] === 'real-madrid', 'getSnapchatHashtagVideos result');
  http.on('POST /snapchat/topic', [200, { status: 'success', data: { topic: 'real-madrid', videos: [video], related_topics: [], total_found: 1 } }]);
  const topic = await client.getSnapchatTopicVideos({ topic: 'real madrid' });
  sent('/snapchat/topic', { topic: 'real madrid' });
  assert(topic.topic === 'real-madrid' && topic.videos[0].id === 'W7_EDl', 'getSnapchatTopicVideos result');

  // trending
  http.on('POST /snapchat/trending', [200, { status: 'success', data: { country: 'US', videos: [video], total_found: 1, next_cursor: 'cur-2' } }]);
  const trending = await client.getSnapchatTrendingVideos({ country: 'US', max_results: 20 });
  sent('/snapchat/trending', { country: 'US', max_results: 20 });
  assert(trending.next_cursor === 'cur-2' && trending.country === 'US', 'getSnapchatTrendingVideos next_cursor');
  http.on('POST /snapchat/trending', [200, { status: 'success', data: { country: 'US', videos: [], total_found: 0, next_cursor: null } }]);
  const last = await client.getSnapchatTrendingVideos({ cursor: 'cur-2' });
  sent('/snapchat/trending', { cursor: 'cur-2' });
  assert(last.next_cursor === null, 'getSnapchatTrendingVideos: next_cursor is null at the end');
  http.on('POST /snapchat/trending', [200, { status: 'success', data: { country: 'US', videos: [], total_found: 0 } }]);
  await client.getSnapchatTrendingVideos();
  sent('/snapchat/trending', {});

  // place
  http.on('POST /snapchat/geo/search', [200, { status: 'success', data: {
    place, snaps: [{ id: 's1', is_spotlight: true, url: video.url, published_at: '2026-12-13T08:00:00Z', creator: 'a' }, { id: 's2', is_spotlight: false }],
    other_places: [{ id: 'pl-2', name: 'London, Ontario' }], total_found: 2,
  } }]);
  const snaps = await client.getSnapchatPlaceSnaps({ place: 'London' });
  sent('/snapchat/geo/search', { place: 'London' });
  assert(snaps.place.latitude === 51.5 && snaps.snaps.length === 2 && snaps.other_places[0].id === 'pl-2', 'getSnapchatPlaceSnaps result');
  assert(snaps.snaps[0].published_at instanceof Date && snaps.snaps[1].published_at === undefined && snaps.snaps[1].is_spotlight === false, 'SnapchatPlaceSnap dates and is_spotlight');

  // profile
  http.on('POST /snapchat/profile', [200, { status: 'success', data: {
    profile: { username: 'example_user', url: 'https://www.snapchat.com/@example_user', subscriber_count: 10, has_story: true, related_accounts: [{ username: 'b' }] },
    spotlights: [video],
    story: { id: 'st', snap_count: 1, published_at: '2026-12-13T08:00:00Z', snaps: [{ id: 'n1', type: 'video', media_url: 'https://cf-st.sc-cdn.net/a.mp4' }] },
    highlights: [{ id: 'h1', title: 'Trip', snap_count: 3 }],
  } }]);
  const prof = await client.getSnapchatProfile({ username: 'example_user', include_snaps: true });
  sent('/snapchat/profile', { username: 'example_user', include_snaps: true });
  assert(prof.profile.subscriber_count === 10 && prof.spotlights.length === 1 && prof.spotlights[0].published_at instanceof Date, 'getSnapchatProfile profile and spotlights');
  assert(prof.story.snaps[0].media_url.endsWith('a.mp4') && prof.story.published_at instanceof Date && prof.highlights[0].title === 'Trip' && prof.highlights[0].snaps === undefined, 'getSnapchatProfile story and highlights');
  http.on('POST /snapchat/profile', [200, { status: 'success', data: { profile: { username: 'u', url: 'x' }, spotlights: [], story: null, highlights: [] } }]);
  const nostory = await client.getSnapchatProfile({ username: 'u' });
  sent('/snapchat/profile', { username: 'u' });
  assert(nostory.story === null && nostory.highlights.length === 0, 'getSnapchatProfile: story is null when there is none');

  // video
  http.on('POST /snapchat/video', [200, { status: 'success', data: { video }, usage }]);
  const one = await client.getSnapchatVideo({ url: video.url, include_usage: true });
  sent('/snapchat/video', { url: video.url, include_usage: true });
  assert(one.video.id === 'W7_EDl' && one.video.duration === 9 && one.usage instanceof sdk.UsageBlock, 'getSnapchatVideo result and usage');

  // errors
  const error = (code) => ({ status: 'error', error: code, message: 'No.' });
  for (const [path, call, status, code, Cls] of [
    ['/snapchat/hashtag', () => client.getSnapchatHashtagVideos({ hashtag: 'zz' }), 404, 'hashtag_not_found', sdk.NotFoundError],
    ['/snapchat/topic', () => client.getSnapchatTopicVideos({ topic: 'zz' }), 404, 'topic_not_found', sdk.NotFoundError],
    ['/snapchat/geo/search', () => client.getSnapchatPlaceSnaps({ place: 'zz' }), 404, 'place_not_found', sdk.NotFoundError],
    ['/snapchat/profile', () => client.getSnapchatProfile({ username: 'zz' }), 404, 'profile_not_found', sdk.NotFoundError],
    ['/snapchat/video', () => client.getSnapchatVideo({ url: 'https://www.snapchat.com/x' }), 404, 'video_not_found', sdk.NotFoundError],
    ['/snapchat/video', () => client.getSnapchatVideo({ url: 'nope' }), 400, 'invalid_url', sdk.BadRequestError],
    ['/snapchat/search', () => client.searchSnapchat({ query: 'a' }), 502, 'snapchat_unavailable', sdk.ServerError],
    ['/snapchat/trending', () => client.getSnapchatTrendingVideos({}), 402, 'insufficient_credits', sdk.InsufficientCreditsError],
  ]) {
    http.on(`POST ${path}`, [status, error(code)]);
    const e = await call().then(() => null, (err) => err);
    assert(e instanceof Cls && e.status_code === status && e.error_code === code, `${path} ${status} ${code} throws ${Cls.name}`, e && `${e.name}: ${e.status_code} ${e.error_code}`);
  }
}

// --- Facebook, without AI ---
async function runFacebookTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const http = makeHttpStub(client);
  const sent = (path, body) => {
    const call = http.last();
    const data = typeof call.data === 'string' ? JSON.parse(call.data) : call.data;
    assert(call.method === 'POST' && call.url === path, `${path} is posted`);
    assert(JSON.stringify(data) === JSON.stringify(body), `${path} sends only the given fields (${JSON.stringify(data)})`);
  };
  const same = (got, wanted, label) => assert(JSON.stringify(got) === JSON.stringify(wanted), label, JSON.stringify(got));
  const usage = { charges: [{ service_type: 'residential_request', quantity: 1, credits: 0.005 }], total_credits: 0.005 };
  const pageUrl = 'https://www.facebook.com/example.page';
  const postUrl = `${pageUrl}/posts/123456789012345`;
  const author = { id: '100000000000001', name: 'Example Page', url: pageUrl, avatar_url: 'https://cdn.example.com/avatar.jpg' };
  const reel = {
    type: 'video', id: '234567890123456', url: 'https://www.facebook.com/reel/234567890123456/',
    image_url: 'https://cdn.example.com/picture.jpg', video_url: 'https://cdn.example.com/video.mp4', duration: 22.5, description: null,
  };
  const link = {
    type: 'link', id: null, url: 'https://www.example.com/article', image_url: null, video_url: null, duration: null, description: 'Example title',
  };
  // A post with everything, and one with nothing but what is always there.
  const post = {
    id: '123456789012345', url: postUrl, text: 'Example text of a post.', published_at: '2026-12-26T18:30:00Z', author,
    group: { id: '345678901234567', name: 'Example Group', url: 'https://www.facebook.com/groups/345678901234567/' },
    likes: 134, reactions: { like: 120, love: 14 }, comments: 42, shares: 9, views: 1500,
    attachments: [reel, link],
    shared_post: {
      id: '567890123456789', url: `${pageUrl}/posts/567890123456789`, text: 'Example text of a shared post.',
      published_at: '2026-12-25T08:00:00Z', author: { id: null, name: 'Example User', url: null, avatar_url: null }, attachments: [reel],
    },
  };
  const barePost = {
    id: '678901234567890', url: null, text: '', published_at: null, author: null, group: null, likes: null, reactions: {},
    comments: null, shares: null, views: null, attachments: [], shared_post: null,
  };

  // search
  http.on('POST /facebook/search', [200, { status: 'success', data: {
    query: 'example words', sort: 'top', match: 'all_words', country: 'BE', posts: [post, barePost], total_found: 2, next_cursor: 'cur-2',
  }, usage }]);
  const asked = {
    query: 'example words', sort: 'top', match: 'all_words', max_results: 20, after_datetime: '2026-12-20', before_datetime: '2026-12-26T18:30:00Z',
    country: 'be', location_id: '123456789012345', include_usage: true,
  };
  const found = await client.searchFacebook(asked);
  sent('/facebook/search', asked);
  assert(found.query === 'example words' && found.sort === 'top' && found.match === 'all_words' && found.country === 'BE', 'searchFacebook query / sort / match / country');
  assert(found.posts.length === 2 && found.total_found === 2 && found.next_cursor === 'cur-2', 'searchFacebook posts, total_found and next_cursor');
  assert(found.usage instanceof sdk.UsageBlock && found.usage.total_credits === 0.005, 'searchFacebook usage');

  // a whole post, and one whose fields are null
  const [whole, bare] = found.posts;
  assert(whole.published_at instanceof Date && whole.published_at.toISOString() === '2026-12-26T18:30:00.000Z', 'FacebookPost published_at is a Date');
  assert(whole.id === post.id && whole.url === postUrl && whole.text === post.text, 'FacebookPost id / url / text');
  same(whole.author, author, 'FacebookPost author');
  same(whole.group, post.group, 'FacebookPost group');
  same(whole.reactions, { like: 120, love: 14 }, 'FacebookPost reactions by type');
  same([whole.likes, whole.comments, whole.shares, whole.views], [134, 42, 9, 1500], 'FacebookPost counts');
  same(whole.attachments, [reel, link], 'FacebookPost attachments: a video, and a link with its null fields');
  assert(whole.shared_post.published_at instanceof Date && whole.shared_post.published_at.toISOString() === '2026-12-25T08:00:00.000Z', 'FacebookSharedPost published_at is a Date');
  assert(whole.shared_post.author.name === 'Example User' && whole.shared_post.author.id === null && whole.shared_post.attachments[0].duration === 22.5, 'FacebookSharedPost author and attachments');
  same(bare, barePost, 'FacebookPost: what Facebook does not give stays null, text / reactions / attachments stay there');
  assert(post.published_at === '2026-12-26T18:30:00Z', 'the answer of the API is not changed');

  // next pages: the cursor alone, or with max_results
  http.on('POST /facebook/search', [200, { status: 'success', data: { query: 'example words', sort: 'latest', match: 'broad', country: 'FR', posts: [], total_found: 0, next_cursor: 'cur-3' } }]);
  const none = await client.searchFacebook({ cursor: 'cur-2' });
  sent('/facebook/search', { cursor: 'cur-2' });
  assert(none.posts.length === 0 && none.next_cursor === 'cur-3' && none.usage === undefined, 'searchFacebook: no post and still a next_cursor; no usage when not asked');
  http.on('POST /facebook/search', [200, { status: 'success', data: { query: 'example words', sort: 'latest', match: 'broad', country: 'FR', posts: [], total_found: 0, next_cursor: null } }]);
  const last = await client.searchFacebook({ cursor: 'cur-3', max_results: 50, query: undefined, sort: null });
  sent('/facebook/search', { cursor: 'cur-3', max_results: 50 });
  assert(last.next_cursor === null, 'searchFacebook: next_cursor is null at the end');

  // the posts of a page, a group
  http.on('POST /facebook/posts', [200, { status: 'success', data: {
    source: { type: 'page', id: '100000000000001', name: 'Example Page', url: pageUrl }, posts: [post], total_found: 1, next_cursor: 'cur-2',
  }, usage }]);
  const listed = await client.listFacebookPosts({ url: 'example.page', max_results: 1, after_datetime: '2026-12-01', before_datetime: '2026-12-26', include_usage: true });
  sent('/facebook/posts', { url: 'example.page', max_results: 1, after_datetime: '2026-12-01', before_datetime: '2026-12-26', include_usage: true });
  same(listed.source, { type: 'page', id: '100000000000001', name: 'Example Page', url: pageUrl }, 'listFacebookPosts source');
  assert(listed.posts[0].published_at instanceof Date && listed.total_found === 1 && listed.next_cursor === 'cur-2' && listed.usage instanceof sdk.UsageBlock, 'listFacebookPosts result and usage');
  http.on('POST /facebook/posts', [200, { status: 'success', data: {
    source: { type: 'group', id: '345678901234567', name: null, url: 'https://www.facebook.com/groups/345678901234567/' }, posts: [], total_found: 0, next_cursor: null,
  } }]);
  const group = await client.listFacebookPosts({ cursor: 'cur-2' });
  sent('/facebook/posts', { cursor: 'cur-2' });
  assert(group.source.type === 'group' && group.source.name === null && group.posts.length === 0 && group.next_cursor === null && group.usage === undefined, 'listFacebookPosts: a group, a null name, the end of the list');

  // one post
  http.on('POST /facebook/post', [200, { status: 'success', data: { post }, usage }]);
  const one = await client.getFacebookPost({ url: 'https://fb.watch/example/', include_usage: true });
  sent('/facebook/post', { url: 'https://fb.watch/example/', include_usage: true });
  assert(one.post.id === post.id && one.post.published_at instanceof Date && one.post.shared_post.published_at instanceof Date && one.usage instanceof sdk.UsageBlock, 'getFacebookPost result and usage');

  // comments: a comment and its reply
  const comment = {
    id: '456789012345678', url: `${postUrl}?comment_id=456789012345678`, text: 'Example text of a comment.', published_at: '2026-12-26T19:05:00Z', language: 'en',
    author: { id: 'pfbid0Example', name: 'Example User', url: null, avatar_url: null },
    likes: 3, reactions: { like: 3 }, replies: 1, depth: 0, parent_id: null, attachments: [],
  };
  const reply = {
    id: '789012345678901', url: null, text: '', published_at: null, language: null, author: null,
    likes: 0, reactions: {}, replies: 0, depth: 1, parent_id: '456789012345678',
    attachments: [{ type: 'photo', id: '890123456789012', url: null, image_url: 'https://cdn.example.com/photo.jpg', video_url: null, duration: null, description: null }],
  };
  http.on('POST /facebook/comments', [200, { status: 'success', data: {
    post: { id: '123456789012345', url: postUrl, comments: 42 }, sort: 'latest', comments: [comment, reply], total_found: 2, next_cursor: 'cur-2',
  }, usage }]);
  const thread = await client.listFacebookComments({ url: postUrl, sort: 'latest', include_replies: true, max_results: 2, include_usage: true });
  sent('/facebook/comments', { url: postUrl, sort: 'latest', include_replies: true, max_results: 2, include_usage: true });
  same(thread.post, { id: '123456789012345', url: postUrl, comments: 42 }, 'listFacebookComments post');
  assert(thread.sort === 'latest' && thread.total_found === 2 && thread.next_cursor === 'cur-2' && thread.usage instanceof sdk.UsageBlock, 'listFacebookComments sort, total_found, next_cursor and usage');
  const [first, answer] = thread.comments;
  assert(first.published_at instanceof Date && first.published_at.toISOString() === '2026-12-26T19:05:00.000Z', 'FacebookComment published_at is a Date');
  same({ ...first, published_at: comment.published_at }, comment, 'FacebookComment fields');
  assert(first.depth === 0 && first.parent_id === null && answer.depth === 1 && answer.parent_id === first.id, 'FacebookComment: a reply has a depth and the parent_id of its comment');
  same(answer, reply, 'FacebookComment: what Facebook does not give stays null');
  http.on('POST /facebook/comments', [200, { status: 'success', data: { post: { id: '123456789012345', url: null, comments: null }, sort: 'top', comments: [], total_found: 0, next_cursor: null } }]);
  await client.listFacebookComments({ url: postUrl, include_replies: false });
  sent('/facebook/comments', { url: postUrl, include_replies: false });
  const end = await client.listFacebookComments({ cursor: 'cur-2' });
  sent('/facebook/comments', { cursor: 'cur-2' });
  assert(end.comments.length === 0 && end.next_cursor === null && end.post.comments === null && end.usage === undefined, 'listFacebookComments: the end of the list, null count');

  // a list needs its first field or a cursor: checked before anything is sent
  const calls = http.calls.length;
  for (const [name, call, message] of [
    ['searchFacebook({})', () => client.searchFacebook({}), 'Pass query, or the cursor of a previous call'],
    ['searchFacebook({ query: " " })', () => client.searchFacebook({ query: ' ' }), 'Pass query, or the cursor of a previous call'],
    ['listFacebookPosts({ max_results })', () => client.listFacebookPosts({ max_results: 5 }), 'Pass url, or the cursor of a previous call'],
    ['listFacebookComments({ cursor: null })', () => client.listFacebookComments({ cursor: null }), 'Pass url, or the cursor of a previous call'],
  ]) {
    const e = await call().then(() => null, (err) => err);
    assert(e instanceof sdk.VidNavigatorError && e.status_code === undefined && e.message === message, `${name} throws before anything is sent`, e && e.message);
  }
  assert(http.calls.length === calls, 'nothing was sent');

  // errors
  const error = (code) => ({ status: 'error', error: code, error_code: code, message: 'No.' });
  for (const [path, call, status, code, Cls] of [
    ['/facebook/search', () => client.searchFacebook({ query: 'a', max_results: 500 }), 400, 'invalid_parameter', sdk.BadRequestError],
    ['/facebook/search', () => client.searchFacebook({ cursor: 'nope' }), 400, 'invalid_cursor', sdk.BadRequestError],
    ['/facebook/search', () => client.searchFacebook({ query: 'a' }), 402, 'insufficient_credits', sdk.InsufficientCreditsError],
    ['/facebook/search', () => client.searchFacebook({ query: 'a' }), 502, 'facebook_unavailable', sdk.ServerError],
    ['/facebook/posts', () => client.listFacebookPosts({ url: postUrl }), 400, 'invalid_url', sdk.BadRequestError],
    ['/facebook/posts', () => client.listFacebookPosts({ url: pageUrl }), 404, 'source_not_found', sdk.NotFoundError],
    ['/facebook/posts', () => client.listFacebookPosts({ url: pageUrl }), 404, 'source_not_public', sdk.NotFoundError],
    ['/facebook/posts', () => client.listFacebookPosts({ url: pageUrl }), 502, 'facebook_unavailable', sdk.ServerError],
    ['/facebook/post', () => client.getFacebookPost({ url: '' }), 400, 'missing_parameter', sdk.BadRequestError],
    ['/facebook/post', () => client.getFacebookPost({ url: postUrl }), 404, 'post_not_found', sdk.NotFoundError],
    ['/facebook/post', () => client.getFacebookPost({ url: postUrl }), 502, 'facebook_unavailable', sdk.ServerError],
    ['/facebook/comments', () => client.listFacebookComments({ url: postUrl }), 404, 'post_not_found', sdk.NotFoundError],
    ['/facebook/comments', () => client.listFacebookComments({ url: postUrl }), 502, 'facebook_unavailable', sdk.ServerError],
  ]) {
    http.on(`POST ${path}`, [status, error(code)]);
    const e = await call().then(() => null, (err) => err);
    assert(e instanceof Cls && e.status_code === status && e.error_code === code, `${path} ${status} ${code} throws ${Cls.name}`, e && `${e.name}: ${e.status_code} ${e.error_code}`);
  }

  // A call can take about a minute: a shorter timeout is raised to 120 s, never lowered. Snapchat keeps its own.
  {
    const seen = [];
    const real = new sdk.VidNavigatorClient({ apiKey: 'k', axiosConfig: { timeout: 30000 } });
    real.client.request = async (config) => {
      seen.push(config.timeout);
      return { data: { status: 'success', data: { posts: [], comments: [], post: { id: '1', text: '', reactions: {}, attachments: [] }, videos: [], next_cursor: null } } };
    };
    await real.searchFacebook({ query: 'q' });
    await real.listFacebookPosts({ url: pageUrl });
    await real.getFacebookPost({ url: postUrl });
    await real.listFacebookComments({ url: postUrl });
    await real.searchSnapchat({ query: 'q' });
    real.client.defaults.timeout = 300000;
    await real.searchFacebook({ query: 'q' });
    real.client.defaults.timeout = 0;
    await real.searchFacebook({ query: 'q' });
    same(seen.map((value) => value ?? null), [120000, 120000, 120000, 120000, null, 300000, null], 'Facebook timeout raised to 120 s, never lowered');
  }
}

// --- Instagram, without AI ---
async function runInstagramTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  const http = makeHttpStub(client);
  const sent = (path, body) => {
    const call = http.last();
    const data = typeof call.data === 'string' ? JSON.parse(call.data) : call.data;
    assert(call.method === 'POST' && call.url === path, `${path} is posted`);
    assert(JSON.stringify(data) === JSON.stringify(body), `${path} sends the given fields (${JSON.stringify(data)})`);
  };
  const same = (got, wanted, label) => assert(JSON.stringify(got) === JSON.stringify(wanted), label, JSON.stringify(got));
  const usage = { charges: [{ service_type: 'standard_request', quantity: 1, credits: 0.0001 }], total_credits: 0.0001 };
  const userUrl = 'https://www.instagram.com/example_user/';
  const reelUrl = 'https://www.instagram.com/reel/DExample123/';
  const postUrl = 'https://www.instagram.com/p/DExample456/';
  // Instagram's lists do not all hold the same details: what is not given is left out of the answer.
  const popular = {
    id: '3123456789012345678', shortcode: 'DExample123', url: reelUrl, type: 'reel', caption: 'what a run #football', hashtags: ['football'],
    thumbnail: 'https://cdn.example.com/cover.jpg', published_at: '2026-11-20T18:30:00Z', views: 48200, likes: 1530, comments: 42,
    creator: 'example_user', creator_url: userUrl,
  };
  const listed = {
    id: '3123456789012345679', shortcode: 'DExample456', url: postUrl, type: 'carousel', caption: 'two pictures', media_count: 2,
    published_at_estimated: '2026-12-20T08:00:00Z', creator: 'example_user', creator_url: userUrl,
  };
  const listedReel = {
    id: '3123456789012345678', shortcode: 'DExample123', url: reelUrl, type: 'reel', views: 48200, likes: 1530, comments: 42,
    published_at_estimated: '2026-11-20T18:25:00Z',
  };

  // popular reels
  http.on('POST /instagram/search', [200, { status: 'success', data: { query: 'football', mode: 'popular', posts: [popular], total_found: 1, next_cursor: 'cur-2' }, usage }]);
  const found = await client.searchInstagram({ query: 'football', include_usage: true });
  sent('/instagram/search', { query: 'football', include_usage: true, mode: 'popular' });
  assert(found.query === 'football' && found.mode === 'popular' && found.total_found === 1 && found.next_cursor === 'cur-2', 'searchInstagram query / mode / total_found / next_cursor');
  assert(found.usage instanceof sdk.UsageBlock && found.usage.total_credits === 0.0001, 'searchInstagram usage');
  const [reel] = found.posts;
  assert(reel.published_at instanceof Date && reel.published_at.toISOString() === '2026-11-20T18:30:00.000Z', 'InstagramPost published_at is a Date');
  assert(reel.published_at_estimated === undefined && !('published_at_estimated' in reel) && !('video_url' in reel), 'InstagramPost: what Instagram does not give stays absent');
  const { published_at: _date, ...popularRest } = popular;
  const { published_at: _reelDate, ...reelRest } = reel;
  same(reelRest, popularRest, 'InstagramPost fields');
  assert(popular.published_at === '2026-11-20T18:30:00Z', 'the answer of the API is not changed');

  // next pages: the cursor carries the words and the mode
  http.on('POST /instagram/search', [200, { status: 'success', data: { query: 'football', mode: 'popular', posts: [], total_found: 0, next_cursor: null } }]);
  const last = await client.searchInstagram({ cursor: 'cur-2', query: undefined });
  sent('/instagram/search', { cursor: 'cur-2' });
  assert(last.posts.length === 0 && last.next_cursor === null && last.usage === undefined, 'searchInstagram: the end of the list, no usage when not asked');
  await client.searchInstagram({ query: 'football', mode: 'popular' });
  sent('/instagram/search', { query: 'football', mode: 'popular' });

  // a profile, and a private one
  const profile = {
    id: '1234567890', username: 'example_user', url: userUrl, display_name: 'Example User', bio: 'Example bio',
    links: [{ title: 'My website', url: 'https://www.example.com' }, { url: 'https://www.example.com/shop' }],
    followers: 48200, following: 310, verified: true, private: false, profile_picture: 'https://cdn.example.com/picture.jpg',
    highlights: [{ id: '17900000000000000', title: 'Matches', url: 'https://www.instagram.com/stories/highlights/17900000000000000/', thumbnail: 'https://cdn.example.com/highlight.jpg' }],
  };
  http.on('POST /instagram/profile', [200, { status: 'success', data: { profile }, usage }]);
  const who = await client.getInstagramProfile({ username: 'example_user', include_usage: true });
  sent('/instagram/profile', { username: 'example_user', include_usage: true });
  same(who.profile, profile, 'getInstagramProfile profile');
  assert(who.usage instanceof sdk.UsageBlock, 'getInstagramProfile usage');
  http.on('POST /instagram/profile', [200, { status: 'success', data: { profile: { username: 'example_user', url: userUrl, private: true } } }]);
  const hidden = await client.getInstagramProfile({ username: userUrl });
  sent('/instagram/profile', { username: userUrl });
  assert(hidden.profile.private === true && hidden.profile.followers === undefined && hidden.usage === undefined, 'getInstagramProfile: a private profile');

  // the posts of a profile
  http.on('POST /instagram/posts', [200, { status: 'success', data: { username: 'example_user', posts: [listed], total_found: 1, next_cursor: 'cur-2' }, usage }]);
  const posts = await client.listInstagramPosts({ username: '@example_user', include_usage: true });
  sent('/instagram/posts', { username: '@example_user', include_usage: true });
  assert(posts.username === 'example_user' && posts.total_found === 1 && posts.next_cursor === 'cur-2' && posts.usage instanceof sdk.UsageBlock, 'listInstagramPosts result and usage');
  assert(posts.posts[0].published_at_estimated instanceof Date && posts.posts[0].published_at_estimated.toISOString() === '2026-12-20T08:00:00.000Z', 'InstagramPost published_at_estimated is a Date');
  assert(posts.posts[0].type === 'carousel' && posts.posts[0].media_count === 2 && posts.posts[0].published_at === undefined, 'listInstagramPosts post');
  await client.listInstagramPosts({ cursor: 'cur-2' });
  sent('/instagram/posts', { cursor: 'cur-2' });

  // its reels
  http.on('POST /instagram/reels', [200, { status: 'success', data: { username: 'example_user', reels: [listedReel], total_found: 1, next_cursor: null }, usage }]);
  const reels = await client.listInstagramReels({ username: 'example_user', include_usage: true });
  sent('/instagram/reels', { username: 'example_user', include_usage: true });
  assert(reels.username === 'example_user' && reels.total_found === 1 && reels.next_cursor === null && reels.usage instanceof sdk.UsageBlock, 'listInstagramReels result and usage');
  same([reels.reels[0].views, reels.reels[0].likes, reels.reels[0].comments], [48200, 1530, 42], 'listInstagramReels counts');
  assert(reels.reels[0].published_at_estimated instanceof Date && reels.reels[0].caption === undefined, 'listInstagramReels: an estimated date, no caption');
  await client.listInstagramReels({ cursor: 'cur-3' });
  sent('/instagram/reels', { cursor: 'cur-3' });

  // one post: a carousel
  const media = [
    { type: 'photo', thumbnail: 'https://cdn.example.com/1.jpg', width: 1080, height: 1350 },
    { type: 'video', thumbnail: 'https://cdn.example.com/2.jpg', video_url: 'https://cdn.example.com/2.mp4', duration: 12, width: 1080, height: 1350 },
  ];
  http.on('POST /instagram/post', [200, { status: 'success', data: { post: {
    id: listed.id, shortcode: listed.shortcode, url: postUrl, type: 'carousel', published_at: '2026-12-20T08:04:00Z', likes: 77, comments: 3, media_count: 2, media,
  } }, usage }]);
  const one = await client.getInstagramPost({ url: postUrl, include_usage: true });
  sent('/instagram/post', { url: postUrl, include_usage: true });
  assert(one.post.published_at instanceof Date && one.post.likes === 77 && one.post.views === undefined && one.usage instanceof sdk.UsageBlock, 'getInstagramPost result and usage');
  same(one.post.media, media, 'getInstagramPost: the photos and videos of a carousel');

  // comments
  const comment = {
    id: '18000000000000001', text: 'Great run', published_at: '2026-11-20T19:05:00Z', likes: 3, author: 'example_fan',
    author_url: 'https://www.instagram.com/example_fan/', author_verified: false,
  };
  const gif = { id: '18000000000000002', text: '', gif_url: 'https://cdn.example.com/run.gif' };
  const commented = { id: popular.id, shortcode: popular.shortcode, url: reelUrl };
  http.on('POST /instagram/comments', [200, { status: 'success', data: { post: commented, comments: [comment, gif], total_found: 2, next_cursor: 'cur-2' }, usage }]);
  const thread = await client.listInstagramComments({ url: reelUrl, include_usage: true });
  sent('/instagram/comments', { url: reelUrl, include_usage: true });
  same(thread.post, commented, 'listInstagramComments post');
  assert(thread.total_found === 2 && thread.next_cursor === 'cur-2' && thread.usage instanceof sdk.UsageBlock, 'listInstagramComments total_found, next_cursor and usage');
  assert(thread.comments[0].published_at instanceof Date && thread.comments[0].published_at.toISOString() === '2026-11-20T19:05:00.000Z', 'InstagramComment published_at is a Date');
  assert(thread.comments[0].text === 'Great run' && thread.comments[0].likes === 3 && thread.comments[0].author === 'example_fan' && thread.comments[0].author_verified === false, 'InstagramComment fields');
  same(thread.comments[1], gif, 'InstagramComment: what Instagram does not give stays absent');
  await client.listInstagramComments({ cursor: 'cur-2' });
  sent('/instagram/comments', { cursor: 'cur-2' });

  // a list needs its first field or a cursor: checked before anything is sent
  const calls = http.calls.length;
  for (const [name, call, first] of [
    ['searchInstagram({})', () => client.searchInstagram({}), 'query'],
    ['searchInstagram({ query: " " })', () => client.searchInstagram({ query: ' ' }), 'query'],
    ['listInstagramPosts()', () => client.listInstagramPosts(), 'username'],
    ['listInstagramReels({ include_usage })', () => client.listInstagramReels({ include_usage: true }), 'username'],
    ['listInstagramComments({ cursor: null })', () => client.listInstagramComments({ cursor: null }), 'url'],
  ]) {
    const e = await call().then(() => null, (err) => err);
    assert(e instanceof sdk.VidNavigatorError && e.status_code === undefined && e.message === `Pass ${first}, or the cursor of a previous call`, `${name} throws before anything is sent`, e && e.message);
  }
  assert(http.calls.length === calls, 'nothing was sent');

  // errors
  const error = (code) => ({ status: 'error', error: code, error_code: code, message: 'No.' });
  for (const [path, call, status, code, Cls] of [
    ['/instagram/search', () => client.searchInstagram({ query: 'a' }), 400, 'invalid_parameter', sdk.BadRequestError],
    ['/instagram/search', () => client.searchInstagram({ cursor: 'nope' }), 400, 'invalid_cursor', sdk.BadRequestError],
    ['/instagram/search', () => client.searchInstagram({ query: 'a' }), 402, 'insufficient_credits', sdk.InsufficientCreditsError],
    ['/instagram/search', () => client.searchInstagram({ query: 'a' }), 502, 'instagram_unavailable', sdk.ServerError],
    ['/instagram/profile', () => client.getInstagramProfile({ username: 'example_user' }), 404, 'profile_not_found', sdk.NotFoundError],
    ['/instagram/profile', () => client.getInstagramProfile({ username: '' }), 400, 'missing_parameter', sdk.BadRequestError],
    ['/instagram/posts', () => client.listInstagramPosts({ username: 'example_user' }), 403, 'profile_private', sdk.AccessDeniedError],
    ['/instagram/posts', () => client.listInstagramPosts({ username: 'example_user' }), 404, 'profile_not_found', sdk.NotFoundError],
    ['/instagram/reels', () => client.listInstagramReels({ username: 'example_user' }), 403, 'profile_private', sdk.AccessDeniedError],
    ['/instagram/reels', () => client.listInstagramReels({ username: 'example_user' }), 502, 'instagram_unavailable', sdk.ServerError],
    ['/instagram/post', () => client.getInstagramPost({ url: userUrl }), 400, 'invalid_url', sdk.BadRequestError],
    ['/instagram/post', () => client.getInstagramPost({ url: postUrl }), 404, 'post_not_found', sdk.NotFoundError],
    ['/instagram/comments', () => client.listInstagramComments({ url: postUrl }), 404, 'post_not_found', sdk.NotFoundError],
    ['/instagram/comments', () => client.listInstagramComments({ url: postUrl }), 502, 'instagram_unavailable', sdk.ServerError],
  ]) {
    http.on(`POST ${path}`, [status, error(code)]);
    const e = await call().then(() => null, (err) => err);
    assert(e instanceof Cls && e.status_code === status && e.error_code === code, `${path} ${status} ${code} throws ${Cls.name}`, e && `${e.name}: ${e.status_code} ${e.error_code}`);
  }

  // a shorter timeout is raised to 90 s, never lowered
  {
    const seen = [];
    const real = new sdk.VidNavigatorClient({ apiKey: 'k', axiosConfig: { timeout: 30000 } });
    real.client.request = async (config) => {
      seen.push(config.timeout);
      return { data: { status: 'success', data: { profile: {}, post: {}, posts: [], reels: [], comments: [], next_cursor: null } } };
    };
    await real.searchInstagram({ query: 'q' });
    await real.getInstagramProfile({ username: 'example_user' });
    await real.listInstagramPosts({ username: 'example_user' });
    await real.listInstagramReels({ username: 'example_user' });
    await real.getInstagramPost({ url: postUrl });
    await real.listInstagramComments({ url: postUrl });
    real.client.defaults.timeout = 300000;
    await real.searchInstagram({ query: 'q' });
    same(seen, [90000, 90000, 90000, 90000, 90000, 90000, 300000], 'Instagram timeout raised to 90 s, never lowered');
  }
}

async function runUsageTests() {
  const client = new sdk.VidNavigatorClient({ apiKey: 'test-key' });
  client.request = async (method, url) => {
    assert(method === 'GET' && url === '/usage', 'getUsage calls GET /usage');
    return {
      status: 'success',
      data: { ...USAGE_DATA_JSON, usage_period: { start: null, end: null }, billing_period: { start: null, end: null, interval: null } },
    };
  };
  const usage = await client.getUsage();
  assert(usage.usage.sceneAnalysisHour.used === 0.25 && usage.usage.frameAnalysis.used === 120, 'getUsage returns frameAnalysis and sceneAnalysisHour');
  assert(usage.usage.watchHour instanceof sdk.ActivityCount && usage.usage.watchHour.used === 1.25 && usage.usage.watchHour.unit === 'hours', 'getUsage returns watchHour');
  assert(usage.usagePeriod.start === undefined && usage.billingPeriod.end === undefined, 'getUsage: null period dates are undefined');
}

runClientMethodTests()
  .then(runUsageTests)
  .then(runLiveRoomTests)
  .then(runLiveTranscriptionTests)
  .then(runLiveTranscriptionErrorTests)
  .then(runLiveEventStreamTests)
  .then(runYouTubeLiveTranscriptionTests)
  .then(runYouTubeLiveTranscriptionErrorTests)
  .then(runYouTubeLiveEventStreamTests)
  .then(runAllLiveWatchTests)
  .then(runOperationTests)
  .then(runWatchTests)
  .then(runScenesTests)
  .then(runPollingTests)
  .then(runErrorMappingTests)
  .then(runYouTubeListTests)
  .then(runYouTubeLiveInfoTests)
  .then(runSnapchatTests)
  .then(runFacebookTests)
  .then(runInstagramTests)
  .then(() => process.exit(summary()))
  .catch((e) => {
    fail('client method tests', e.stack || e.message);
    process.exit(summary());
  });
