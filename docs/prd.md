# TabPilot — Product Requirements Document

> **Status:** Draft | **Last updated:** 2026-10-30 | **Owner:** Siddhant Shukla

## 1. Overview
TabPilot is a browser extension for Chrome and Firefox that lets you control web pages with plain-language commands: fill forms, answer quizzes, click through pages, take snapshots and control video, for example "skip to the last 5 seconds and play the next video." It works with six LLM providers (OpenAI, OpenRouter, NVIDIA NIM, Ollama, Gemini, Claude) so the user picks the model, cost and privacy level. "TabPilot" is a working name.

## 2. Problem Statement
AI browsers such as Comet automate routine web work, but they ship as whole new browsers, tie you to one model vendor, and are hard to inspect or customize. Many people only need basic to intermediate automation (repetitive forms, practice quizzes, video lectures, routine admin) inside the browser they already use and are signed in to. Doing this by hand is repetitive and slow; doing it with existing tools means either writing Playwright scripts per site or switching browsers. There is no lightweight, provider-agnostic, cross-browser option that works in an existing signed-in profile.

## 3. Goals
- G1: Let a user automate everyday web tasks by typing a command, inside their normal Chrome or Firefox profile.
- G2: Be provider-agnostic, so any of the six LLM backends (including fully local Ollama) can power the same features.
- G3: Make the three core tasks (video control, forms, quizzes) reliable by using deterministic tools, with the LLM used only for judgment.
- G4: Keep the user in control: visible steps, an instant stop, and confirmation before irreversible actions.
- G5: Ship one codebase that passes store review on both Chrome Web Store and Firefox AMO.

## 4. Non-Goals
- Building or forking a browser (Chromium, Electron shell).
- Defeating proctoring, watch-time tracking, CAPTCHAs or other platform integrity controls.
- Fully autonomous long-running agents or unattended background automation (v1).
- Server-side components, accounts, or cloud sync.
- Mobile browsers and Safari.
- Hosting or reselling LLM access; users bring their own keys or local models.

## 5. Target Users / Personas
| Persona | Description | Primary need |
|---|---|---|
| Power-user student/developer | Comfortable with API keys and dev tools; spends hours on course portals, forms and web apps | Save time on repetitive web tasks without leaving their browser |
| Privacy-first local-LLM user | Runs Ollama locally and does not want page content leaving the machine | A capable assistant that works fully offline against a local model |
| Routine-admin user | Fills the same forms (applications, registrations) repeatedly | Reliable form filling from a stored profile with a review step |

## 6. User Stories
- US-1: As a power-user student, I want to configure any of several LLM providers with my own key, so that I can choose the model and cost that suits me.
- US-2: As a privacy-first user, I want to point the extension at my local Ollama, so that page content never leaves my machine.
- US-3: As any user, I want to type a command and watch each step as it happens, so that I can trust and interrupt what it is doing.
- US-4: As a student, I want to say "skip to the last 5 seconds and play the next video", so that I can move through a playlist quickly.
- US-5: As a routine-admin user, I want my saved details filled into a form and shown to me before submit, so that I stop retyping the same information.
- US-6: As a student, I want practice quizzes answered with my chosen model, so that I can check my understanding.
- US-7: As any user, I want to be asked before the agent submits, buys, sends or deletes anything, so that mistakes are not irreversible.
- US-8: As any user, I want to grant the extension access per site, so that it cannot act everywhere by default.
- US-9: As any user, I want the same extension and behavior on Chrome and Firefox, so that I am not locked to one browser.

## 7. Requirements
### 7.1 Functional Requirements
1. The system must run as a Manifest V3 extension on Chrome and Firefox built from one codebase.
2. The system must support OpenAI, OpenRouter, NVIDIA NIM, Ollama, Gemini and Claude as selectable providers (US-1, US-2).
3. The system must store API keys locally only, never in synced storage, and never send them anywhere except the chosen provider.
4. The system must provide a chat interface in the browser side panel/sidebar (US-3).
5. The system must represent the current page to the model as a compact list of interactive elements with stable IDs, including shadow DOM and iframes.
6. The system must support click, type, select, scroll, navigate, wait and screenshot actions.
7. The system must run an observe, plan, act loop with a step limit, repeated-action detection and an immediate stop control (US-3).
8. The system must show every step taken in a log and offer a dry-run mode.
9. The system must require explicit confirmation before submit, purchase, send, delete and any action on login or payment pages (US-7).
10. The system must provide a video skill: seek to end minus N seconds, play/pause, change speed, detect end, advance to next (US-4).
11. The system must provide a form skill that maps a local profile to detected fields and fills them with real input events (US-5).
12. The system must provide a quiz skill that returns structured answers and clicks the chosen options (US-6).
13. The system must fall back to a prompted-JSON action format when a model lacks native tool calling.
14. The system must allow different models for different roles (planner vs. mapper).
15. The system must request site access at runtime per domain instead of broad access at install (US-8).
16. The system must treat all page content as untrusted input and refuse tool calls outside its allowlist.

### 7.2 Non-Functional Requirements
- **Security:** No remote code execution or eval of model output; page text is wrapped as untrusted; password fields are never read.
- **Privacy:** No telemetry in v1; page content is sent only to the user-selected provider; a privacy policy documents this.
- **Performance:** Page snapshot under 300 ms on a typical page; first token displayed within the provider's latency; UI stays responsive during runs.
- **Reliability:** Run state survives Chrome service-worker restarts; a failed provider call shows an actionable error.
- **Compatibility:** Latest two stable versions of Chrome and Firefox (desktop).
- **Accessibility:** Side panel and options page are keyboard navigable and meet WCAG 2.1 AA contrast.
- **Compliance:** Meets Chrome Web Store and Firefox AMO policies (no remote code, data disclosure, privacy policy).

## 8. Success Metrics
| Metric | Target | Timeframe |
|---|---|---|
| Fixture-suite pass rate (Chrome and Firefox) | 100% on each browser | End of Phase 3 |
| Providers passing "test connection" and a plain chat | 6 of 6 | End of Phase 1 |
| Core-skill success on reference tasks (video, form, quiz) | ≥ 90% over 20 runs each | End of Phase 3 |
| Unconfirmed irreversible actions in the safety test suite | 0 | End of Phase 4 |
| Store validation | Both packages accepted without blocking issues | End of Phase 4 |

*All targets are proposed and can be revised after the first real-world trials.*

## 9. Constraints & Assumptions
- Constraint: Single developer working part-time alongside final-year coursework.
- Constraint: No backend; everything runs in the extension and calls provider APIs directly.
- Constraint: Firefox has no `chrome.debugger`, so core features must work with content scripts alone.
- Constraint: Chrome service workers are terminated when idle, so loop state must be persistable.
- Assumption: Users supply their own API keys or run Ollama locally.
- Assumption: Primary use is on sites where the user is already signed in and allowed to automate their own tasks.
- Assumption: "TabPilot" is a placeholder name; a final name will be chosen before store submission.

## 10. Dependencies
- WXT (extension framework), React, TypeScript, webextension polyfill utilities.
- Provider APIs: OpenAI, OpenRouter, NVIDIA NIM, Google Gemini, Anthropic, and a local Ollama server.
- Playwright and `web-ext` for end-to-end testing.
- Chrome Web Store and Firefox AMO for distribution.

## 11. Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Prompt injection from page content causes unwanted actions | High | High | Untrusted-content framing, tool allowlist, confirmation gate, sensitive-field blocking, injection test suite |
| Synthetic clicks rejected by some sites (`isTrusted`) | Medium | Medium | Native-setter input events first; Chrome-only `chrome.debugger` fallback |
| Video platforms track progress server-side, so seeking does not count as watched | High | Medium | Document the limitation; test per platform; no attempt to evade tracking |
| Ollama rejects extension origins | High | Low | Show `OLLAMA_ORIGINS` setup help when connection fails |
| Chrome service worker is killed mid-run | Medium | Medium | Persist run state in `storage.session`; keep a port open while running; resumable steps |
| Provider API differences break tool calling | Medium | Medium | Three adapters behind one interface; prompted-JSON fallback; per-provider contract tests |
| Store rejection (permissions, data disclosure) | Medium | Medium | Optional host permissions, clear privacy policy, run `web-ext lint` early |
| Misuse for graded or proctored assessments | Medium | Medium | State acceptable use in the listing and README; no anti-detection features |

## 12. Open Questions
- [ ] Final product name and branding
- [ ] Should run history be stored by default or opt-in?
- [ ] Is passphrase encryption of API keys required in v1 or acceptable as Phase 4 polish?
- [ ] Which one or two reference sites will be used for video and quiz acceptance tests?
