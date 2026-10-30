# TabPilot — Phases

> **Status:** Draft | **Last updated:** 2026-10-30

TabPilot is a working name for a cross-browser (Chrome + Firefox) AI browsing assistant extension. Phase names below are used verbatim in `feature.md` and `todo.md`.

## Roadmap Summary
| Phase | Name | Goal | Target duration |
|---|---|---|---|
| Phase 1 | Foundation: Cross-Browser Shell and LLM Layer | The extension loads in Chrome and Firefox and can talk to all six LLM providers from a settings screen | ~1 week |
| Phase 2 | Page Control and Agent Loop | A natural-language command can drive generic click/type/scroll/screenshot actions on a real page, with stop and confirmation controls | ~2 weeks |
| Phase 3 | Task Skills: Video, Forms, Quizzes | The three headline tasks (video control, form filling, quiz answering) work reliably through dedicated skills | ~2 weeks |
| Phase 4 | Safety, Hardening and Release | Per-site permissions, injection defenses, site quirks handled, and both store packages ready to submit | ~2 weeks |

*Durations are proposed estimates for a single developer working part-time alongside coursework.*

---

## Phase 1: Foundation: Cross-Browser Shell and LLM Layer
**Goal:** Prove the extension runs on both browsers and that every required LLM provider can be configured and called.

**Scope:**
- WXT + TypeScript + React project that builds for Chrome and Firefox from one codebase
- Manifest V3 for both targets (background service worker on Chrome, background script on Firefox)
- Side panel (Chrome) / sidebar (Firefox) with a basic chat view
- Options page for provider setup, API keys, base URLs and model selection
- Provider layer with three adapters: OpenAI-compatible (OpenAI, OpenRouter, NVIDIA NIM, Ollama), Anthropic (Claude), Gemini
- "Test connection" per provider and live model list where the provider supports it
- Unit-test setup with a mock LLM provider

**Out of scope for this phase:**
- Any interaction with web pages
- Tool calling loop, skills, safety layer

**Deliverables:**
- Installable dev builds for Chrome and Firefox
- Working chat that sends a plain prompt to any configured provider and shows the reply
- Provider settings with secure local key storage

**Dependencies:** API keys (or a local Ollama install) for the providers being tested.

**Exit criteria:** On both browsers, a plain-text prompt returns a response from each of the six providers, and "Test connection" gives a clear error for a bad key, bad URL, or an Ollama origin rejection.

---

## Phase 2: Page Control and Agent Loop
**Goal:** Turn a typed command into a sequence of verified page actions with the user in control.

**Scope:**
- Content script that builds a compact list of interactive elements with stable IDs (shadow DOM and iframes included)
- Page actions: click, type, select, scroll, navigate, wait-for
- Screenshot capture via `tabs.captureVisibleTab`
- Orchestrator that runs the observe, plan, act loop using tool calls
- Loop guards: step limit, repeated-action detection, stop button
- Prompted-JSON fallback for models without native tool calling
- Per-role model routing (planner vs. cheap mapper)
- Step log, dry-run mode and confirmation gate for risky actions

**Out of scope for this phase:**
- Video, form and quiz skills
- Per-site permission prompts and injection hardening (basic confirmation only)

**Deliverables:**
- Generic "do this on the page" agent working on fixture pages and a handful of real sites
- Visible step log with stop and dry-run

**Dependencies:** Phase 1 provider layer and side panel.

**Exit criteria:** On fixture pages, the agent completes a 5+ step task (navigate, fill, click, confirm) on both browsers without manual help, stops immediately when asked, and never submits without confirmation.

---

## Phase 3: Task Skills: Video, Forms, Quizzes
**Goal:** Make the three main use cases dependable by giving them deterministic tools instead of leaving them to the generic loop.

**Scope:**
- Video skill: seek, speed, play/pause, detect end, advance to the next item
- Form skill: local profile, field scanning, LLM field mapping, real input events
- Quiz skill: question/option extraction, structured answers, click-through
- Skill routing in the planner so the right skill is chosen from the command

**Out of scope for this phase:**
- Site-specific compatibility work beyond fixtures and one or two reference sites
- Anything that defeats proctoring or watch-time tracking

**Deliverables:**
- Three skills with fixture-page tests
- Local profile editor in settings

**Dependencies:** Phase 2 snapshot, actions and loop.

**Exit criteria:** "Skip to the last 5 seconds and play the next video" works on the fixture player and a reference site; a fixture form is filled correctly from the profile; a fixture quiz is answered with schema-valid output on every provider.

---

## Phase 4: Safety, Hardening and Release
**Goal:** Make the extension safe to leave running and ready for both stores.

**Scope:**
- Per-site permissions using optional host permissions requested at runtime
- Prompt-injection defenses (untrusted-content framing, tool allowlist, sensitive-field blocking)
- Site compatibility adapters (e.g. YouTube, LMS players)
- Chrome-only trusted-input fallback via `chrome.debugger`
- Run history
- Store packaging, privacy policy, listing assets, Firefox add-on ID and data disclosure

**Out of scope for this phase:**
- New skills beyond video, forms and quizzes
- Cloud sync or accounts

**Deliverables:**
- Release builds for Chrome Web Store and Firefox AMO
- Privacy policy and store listing text

**Dependencies:** Phases 1 to 3 complete.

**Exit criteria:** The injection test suite passes, no host access is granted without a user prompt, and both packages pass store validation (`web-ext lint` and Chrome upload checks).

---

## Future / Not Yet Scheduled
- Recorded macros that can be replayed without the LLM
- Scheduled and background tasks
- Safari support
- Voice commands
- Encrypted cross-device settings sync
- Multi-tab and multi-window task orchestration
