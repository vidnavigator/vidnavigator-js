# Contributing to VidNavigator JS SDK

This guide covers the development workflow: building, testing, and publishing a new version.

## Prerequisites

- Node.js 18+ (the unit tests of the LIVE transcription event stream use the global `Response` and `ReadableStream`)
- npm
- A VidNavigator API key (for integration tests)

## Setup

```bash
# Install SDK dependencies
cd vidnavigator
npm install
cd ..

# Install root dev dependencies (dotenv for tests)
npm install

# Create your .env file
echo "VIDNAVIGATOR_API_KEY=your_key_here" > .env
```

## Building

The SDK source is TypeScript in `vidnavigator/src/`. Build to JavaScript with:

```bash
cd vidnavigator
npm run build        # compiles to vidnavigator/dist/
```

Build runs automatically before `npm publish` via the `prepublishOnly` hook.

## Testing

Tests live in `tests/` and are plain Node.js scripts (no test framework required).

| Command | Scope | Network? | Duration |
|---|---|---|---|
| `npm run test:unit` | Models, errors, exports, mocked client calls (background jobs: blocking + `submit()` + `resume()`, poll cadence, timeouts, failures, error mapping), the LIVE transcription and LIVE watch calls and their event streams (parsing, reconnection, stopping), the Snapchat, Facebook and Instagram calls (body sent, parsing, errors), webhook signatures. Fails if the SDK ever calls a synchronous speech-to-text endpoint | No | ~20s |
| `npm run test:integration` | Every live API endpoint (health, usage, transcripts, transcribe jobs, namespaces, extraction jobs, search, errors) | Yes | ~90-120s |
| `npm run test:files` | Full file lifecycle: upload `tests/media/video-test.mp4`, poll, get, extract, delete | Yes | ~3-5 min |
| `npm test` | Unit + integration | Yes | ~90-120s |
| `npm run test:all` | Unit + integration + files | Yes | ~5 min |

### Running against a local backend

Set `VIDNAVIGATOR_TEST_TARGET=local` to run any suite against a local API. It uses `LOCAL_VIDNAVIGATOR_API_KEY` from `.env` and `LOCAL_VIDNAVIGATOR_BASE_URL` (default `http://localhost:5001/v1`):

```bash
VIDNAVIGATOR_TEST_TARGET=local npm run test:all
```

### Optional integration tests

Some live tests are slow or cost extra credits, so they only run when their variable is set (in `.env` or inline):

| Variable | Enables |
|---|---|
| `TEST_TIKTOK_PROFILE_URL` | TikTok profile task: submit / poll / pagination (e.g. `https://www.tiktok.com/@tiktok`) |
| `TEST_TIKTOK_SEARCH_QUERY` | TikTok keyword search with `sort_by` / `published_within`, and with `country: 'fr'` (e.g. `ai tools`) |
| `TEST_TIKTOK_LIVE_QUERY` | TikTok LIVE search: rooms, stream URLs, `include_stream_urls: false`, `country: 'gb'` (e.g. `gaming`, which had LIVE rooms in the US in every run) |
| `TEST_TIKTOK_LIVE_TRANSCRIBE` | TikTok LIVE transcription: start, the event stream, get, list, start again, stop. Its value is a streamer who is on air at that moment: a username, a room id or a LIVE URL. Uses credits; the session is stopped at the end |
| `TEST_TWEET_ID` | `getTweetStatement` and `tweetStatement.submit()` (use a tweet with real content, e.g. `1585841080431321088`) |
| `TEST_WATCH_URL` | Watch success path: `watch()` with its scenes, transcript and usage, `watch.submit()` with `include_transcript: false`, and `watchVideo()` (a short video on any supported platform) |

### Test media files

Test fixtures (e.g. `video-test.mp4`) go in `tests/media/`. This directory is git-ignored because we don't version large binary files. To run the file lifecycle tests, place a video or audio file at `tests/media/video-test.mp4`.

### Shared helpers

`tests/helpers.js` provides:
- SDK import logic (local vs packed distribution via `VIDNAVIGATOR_TEST_PACK`)
- `makeClient()` — creates a `VidNavigatorClient` from `.env`
- `withTimeout()` — wraps promises with a deadline
- `assert()` / `pass()` / `fail()` / `summary()` — lightweight test assertions

## Publishing a New Version

### 1. Update the version

Bump the version in **two places** (keep them in sync):

- `vidnavigator/package.json` — the `"version"` field
- `vidnavigator/src/index.ts` — the `SDK_VERSION` constant

### 2. Run all tests

```bash
npm run test:all
```

Make sure unit and integration tests pass. File tests may skip gracefully if the upload API is temporarily unavailable.

### 3. Verify the distribution

This is the critical step. It simulates what a real consumer gets when they `npm install vidnavigator`:

```bash
npm run verify-dist
```

What it does:
1. Builds the SDK (`tsc`)
2. Runs `npm pack` to create `vidnavigator-X.Y.Z.tgz`
3. Creates a temporary `dist-verify/` consumer project
4. Installs the `.tgz` tarball into it (exactly like `npm install`)
5. Runs a smoke test against the installed package (version, exports, health check)
6. Runs the full unit and integration test suites against the packed artifact

If this passes, the tarball is safe to publish.

### 4. Publish

Before publishing, authenticate npm with a valid token (recommended) or interactive login.

#### Recommended: token-based auth

1. In npmjs.com, generate a new access token for your account:
   - Prefer an **Automation** token, or a granular token with publish permission.
   - If your account/package enforces 2FA for publish, the token must support publish without OTP (bypass 2FA) or publish will fail with `E403`.
2. Add the token to your local npm config:

```bash
npm config set //registry.npmjs.org/:_authToken "YOUR_NPM_TOKEN"
```

3. Verify auth:

```bash
npm whoami --registry https://registry.npmjs.org/
```

If this fails (`E401`), token/login is invalid or expired.

#### Publish command

```bash
cd vidnavigator
npm publish --registry https://registry.npmjs.org/
```

Or for a dry run first:

```bash
cd vidnavigator
npm publish --dry-run
```

#### Common publish failures

- `E401 Unauthorized` on `npm whoami`: not authenticated (expired/invalid token).
- `E403 ... Two-factor authentication ... is required`: account/package policy requires publish 2FA, and current token does not satisfy it.
- `E403` when using a scoped package name: token/user may not have publish rights for that scope.
- Accidentally publishing under a different name/scope than intended:
  - Existing package in this repo is `vidnavigator` (unscoped).
  - If you switch to a scoped name like `@scope/vidnavigator`, you are publishing a different package.

### 5. Tag and push

```bash
git add -A
git commit -m "release: vX.Y.Z"
git tag vX.Y.Z
git push && git push --tags
```

## Project Structure

```
vidnavigator-js/
├── vidnavigator/              # The npm package
│   ├── src/                   # TypeScript source
│   │   ├── index.ts           # Client class and all public API methods
│   │   ├── errors.ts          # Error classes (one per HTTP status)
│   │   └── models/            # Typed response models
│   ├── dist/                  # Compiled JS (git-ignored in SDK, included in tarball)
│   ├── package.json           # Package metadata (version lives here)
│   └── README.md              # Public-facing SDK documentation (shown on npm)
├── tests/
│   ├── helpers.js             # Shared setup and assertions
│   ├── unit.test.js           # Offline tests (no API key needed)
│   ├── integration.test.js    # Live endpoint tests
│   ├── files.test.js          # File upload lifecycle tests
│   └── media/                 # Test fixtures (git-ignored)
├── scripts/
│   └── verify-distribution.js # Distribution verification script
├── openapi.json               # OpenAPI spec (source of truth for the API contract)
├── .env                       # API key (git-ignored)
├── .gitignore
├── CONTRIBUTING.md            # This file
├── LICENSE
└── README.md                  # Repo overview
```

## API Spec

The `openapi.json` at the repo root is the source of truth. When the API changes:

1. Update `openapi.json`
2. Update the relevant models in `vidnavigator/src/models/`
3. Update the client methods in `vidnavigator/src/index.ts`
4. Update tests to cover the new fields/endpoints
5. Follow the publishing steps above
