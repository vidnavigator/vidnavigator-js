# VidNavigator JavaScript SDK

This repository contains the official JavaScript/TypeScript SDK for the [VidNavigator Developer API](https://vidnavigator.com).

## Project Structure

```
vidnavigator-js/
├── vidnavigator/              # The npm package (published to npm)
│   ├── src/                   # TypeScript source
│   ├── dist/                  # Compiled output (after build)
│   ├── package.json
│   └── README.md              # SDK documentation (shown on npm)
├── tests/                     # Test suites
│   ├── helpers.js             # Shared setup and assertions
│   ├── unit.test.js           # Offline model / error / export tests
│   ├── integration.test.js    # Live API endpoint tests
│   ├── files.test.js          # File upload lifecycle tests
│   └── media/                 # Test fixtures (git-ignored)
├── scripts/
│   └── verify-distribution.js # Pack + install + test against tarball
├── openapi.json               # OpenAPI spec (API contract reference)
├── CONTRIBUTING.md            # Dev workflow, testing, and publishing guide
└── README.md                  # This file
```

## Quick Start

```bash
# 1. Build the SDK
cd vidnavigator && npm install && npm run build && cd ..

# 2. Set up your API key
echo "VIDNAVIGATOR_API_KEY=your_key_here" > .env

# 3. Install root dependencies and run tests
npm install
npm test
```

## Using the SDK

Install from npm:

```bash
npm install vidnavigator
```

```js
const { VidNavigatorClient } = require('vidnavigator');

const vn = new VidNavigatorClient({
  apiKey: process.env.VIDNAVIGATOR_API_KEY,
});

const { video_info, transcript } = await vn.getTranscript({
  video_url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
});

// What a video shows, scene by scene, next to what it says
const { scenes } = await vn.watch('https://youtube.com/watch?v=dQw4w9WgXcQ');
for (const scene of scenes) {
  console.log(scene.start, scene.end, scene.description, scene.on_screen_text);
}

// Structured data from what the video shows as well as what it says
const { data, evidence } = await vn.extractVideoData({
  video_url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  what_to_extract: 'A short summary, and the text written on screen',
  include_scenes: true,
});
console.log(data, evidence);

// A TikTok LIVE transcribed in real time, sentence by sentence
const { session } = await vn.startTikTokLiveTranscription({ username: 'tiktok' });
try {
  for await (const event of vn.streamTikTokLiveTranscriptionEvents({ session_id: session.id })) {
    if (event.event === 'final') console.log(event.data.start, event.data.text);
  }
} finally {
  await vn.stopTikTokLiveTranscription(session.id);
}

// A YouTube live the same way: by video_id, url or channel (its live now)
const live = await vn.startYouTubeLiveTranscription({ channel: '@ATNNewsLtd' });
try {
  for await (const event of vn.streamYouTubeLiveTranscriptionEvents({ session_id: live.session.id })) {
    if (event.event === 'final') console.log(event.data.start, event.data.text);
  }
} finally {
  await vn.stopYouTubeLiveTranscription(live.session.id);
}

// What a LIVE shows while it is on air, scene by scene, with the text on screen
const watching = await vn.startTikTokLiveWatch({ username: 'tiktok', max_duration_minutes: 10 }); // or startYouTubeLiveWatch
for await (const event of vn.streamTikTokLiveWatchEvents({ session_id: watching.session.id, after: 0 })) {
  if (event.event === 'scene') console.log(event.data.start, event.data.description, event.data.on_screen_text);
}

// Public Facebook posts by keyword, newest first, then the comments of one post
const { posts } = await vn.searchFacebook({ query: 'example words' });
for (const post of posts) console.log(post.published_at, post.author?.name, post.text, post.url);
const { comments } = await vn.listFacebookComments({ url: 'https://www.facebook.com/example.page/posts/123456789012345' });
for (const comment of comments) console.log(comment.depth, comment.author?.name, comment.text);

// The latest reels of an Instagram profile, with their counts
const { reels } = await vn.listInstagramReels({ username: 'example_user' });
for (const reel of reels) console.log(reel.views, reel.likes, reel.comments, reel.url);
```

For full SDK documentation, see [`vidnavigator/README.md`](./vidnavigator/README.md). What each call costs and the limits that apply are in the [API documentation](https://docs.vidnavigator.com).

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the complete development workflow, including:

- How to build and test
- Test suite breakdown (unit, integration, file lifecycle)
- How to verify the distribution before publishing
- Step-by-step publishing and release process

## License

Apache-2.0
