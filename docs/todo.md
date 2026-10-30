# TabPilot — Todo

> **Last updated:** 2026-10-30. Check items off as they're completed; keep this file in sync with actual progress.

## Phase 1: Foundation: Cross-Browser Shell and LLM Layer
- [x] Create the WXT + TypeScript + React + Tailwind project and Git repo
- [x] Configure manifests for Chrome (service worker, `side_panel`) and Firefox (background scripts, `sidebar_action`, gecko ID)
- [x] Add a basic side panel/sidebar with a chat view and a popup fallback
- [x] Define the internal LLM types: messages, tools, images, response, capability flags, error codes
- [x] Build the options page shell with a Providers tab
  - [x] Provider cards with enable toggle, key field, base URL, default model
  - [x] Save to `storage.local` (never `storage.sync`)
  - [x] Optional passphrase encryption for keys (decide scope)
- [x] Implement the OpenAI-compatible adapter (OpenAI, OpenRouter, NVIDIA NIM, Ollama)
  - [x] Chat completion, tool calls, image input
  - [x] Model listing (`/models`, Ollama `/api/tags`)
  - [x] Provider-specific headers (OpenRouter attribution headers)
- [x] Implement the Claude (Anthropic) adapter including the browser-access header
- [x] Implement the Gemini adapter with schema sanitizing for function declarations
- [x] Add retry with backoff, timeouts and normalized errors across adapters
- [x] Add "Test connection" per provider with actionable error messages (including `OLLAMA_ORIGINS` hint)
- [x] Wire the panel chat to send a plain prompt and show the reply
- [x] Set up Vitest with a mock LLM provider and per-adapter contract tests
- [x] Set up GitHub Actions to build both targets and run tests
- [x] Verify the dev build loads and chats on Chrome and Firefox with all six providers

## Phase 2: Page Control and Agent Loop
- [ ] Build static fixture pages (forms, buttons, shadow DOM, iframe, overlay) for testing
- [ ] Implement the content-script snapshot builder
  - [ ] Visible interactive elements with roles, names, values and states
  - [ ] Stable ID map with re-resolution after DOM changes
  - [ ] Open shadow DOM and `all_frames` iframe handling
  - [ ] Exclude password fields; apply size budget (viewport-first)
- [ ] Implement page actions: click, type, select, scroll, navigate, wait-for
  - [ ] Realistic event sequences; native value setter + `input`/`change` for typing
  - [ ] Result codes (`ok`, `not_found`, `blocked`) and settle-wait
- [ ] Implement screenshot capture with downscaling and vision capability check
- [ ] Define the tool registry with Zod schemas and risk classes
- [ ] Implement the orchestrator loop (observe, plan, act)
  - [ ] Step limit, repeated-action detection, error budget
  - [ ] Persist run state in `storage.session`; resume after service-worker restart
  - [ ] Port keep-alive while a run is active
- [ ] Implement the prompted-JSON fallback for models without tool calling (parse, one repair retry)
- [ ] Implement per-role model routing and the Models tab in settings
- [ ] Build the chat UI step log, Stop button and dry-run mode
- [ ] Implement the confirmation gate (risk classifier, confirmation card, approve/deny logging)
- [ ] Write e2e tests (Playwright for Chrome, `web-ext` run for Firefox) using the mock LLM
- [ ] Manual check: a 5+ step task works on both browsers and Stop halts it immediately

## Phase 3: Task Skills: Video, Forms, Quizzes
- [ ] Add a fixture video player page (with a "next" button, playlist and `ended` event)
- [ ] Implement the video skill
  - [ ] Find the main video (including iframes)
  - [ ] Seek to end minus N, play/pause, speed
  - [ ] Detect `ended` and click the "next" control (snapshot first, LLM when ambiguous)
  - [ ] Handle live streams and show the watch-tracking warning
- [ ] Build the local profile editor (key-value, import/export JSON)
- [ ] Implement the form skill
  - [ ] Scan fields (label, type, options, required)
  - [ ] Mapper-model call with a strict `{field_id: value}` schema
  - [ ] Fill with real events; custom dropdown support
  - [ ] Highlight filled fields and list unmatched ones
  - [ ] Re-read validation errors and correct once
- [ ] Implement the quiz skill
  - [ ] Extract questions and options (single, multi-select, free text)
  - [ ] Structured answers with schema validation and one re-ask
  - [ ] Optional screenshot for image-based questions when the model has vision
  - [ ] Click or type answers, move to the next question
- [ ] Add skill routing to the planner prompt and tool list
- [ ] Add fixture tests for each skill and run them against every provider's contract mock
- [ ] Pick one or two reference sites and run 20 trials each for video, form and quiz; record success rates

## Phase 4: Safety, Hardening and Release
- [ ] Implement per-site permissions via optional host permissions and a Sites tab with revoke
- [ ] Implement prompt-injection defenses
  - [ ] Untrusted-content framing in all prompts
  - [ ] Tool allowlist enforcement and schema validation of every call
  - [ ] Block reading password and payment fields
  - [ ] Confirmation for actions the original command did not imply
  - [ ] Build the injection test suite and run it in CI
- [ ] Build the site compatibility adapter registry and add adapters for the chosen reference sites (e.g. YouTube)
- [ ] Add the Chrome-only trusted-input fallback via optional `debugger` permission
- [ ] Add run history (opt-in, size-capped, delete and clear)
- [ ] Performance pass: snapshot time, token budgets, screenshot size
- [ ] Accessibility pass (keyboard, contrast, ARIA live regions, reduced motion)
- [ ] Write the privacy policy, README and acceptable-use note
- [ ] Prepare store assets: icons, screenshots, listing text, permission justifications
- [ ] Set the Firefox add-on ID and data-collection disclosure; run `web-ext lint`
- [ ] Produce release zips for Chrome Web Store and Firefox AMO and submit

## Backlog / Unscheduled
- [ ] Choose the final product name and branding
- [ ] Recorded macros that replay without the LLM
- [ ] Scheduled and background tasks
- [ ] Voice commands
- [ ] Encrypted cross-device settings sync
- [ ] Multi-tab task orchestration
- [ ] Safari support
