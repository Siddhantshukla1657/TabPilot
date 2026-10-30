# TabPilot — Feature List

> **Status:** Draft | **Last updated:** 2026-10-30

## Feature Summary
| # | Feature | Category | Phase | Priority | Status |
|---|---|---|---|---|---|
| 1 | Cross-browser extension shell and side panel | Platform | Phase 1: Foundation: Cross-Browser Shell and LLM Layer | Must-have | Planned |
| 2 | Provider settings and secure key storage | Settings | Phase 1: Foundation: Cross-Browser Shell and LLM Layer | Must-have | Planned |
| 3 | OpenAI-compatible adapter (OpenAI, OpenRouter, NVIDIA NIM, Ollama) | LLM | Phase 1: Foundation: Cross-Browser Shell and LLM Layer | Must-have | Planned |
| 4 | Claude (Anthropic) adapter | LLM | Phase 1: Foundation: Cross-Browser Shell and LLM Layer | Must-have | Planned |
| 5 | Gemini adapter | LLM | Phase 1: Foundation: Cross-Browser Shell and LLM Layer | Must-have | Planned |
| 6 | Page snapshot | Page control | Phase 2: Page Control and Agent Loop | Must-have | Planned |
| 7 | Page actions | Page control | Phase 2: Page Control and Agent Loop | Must-have | Planned |
| 8 | Screenshot capture | Page control | Phase 2: Page Control and Agent Loop | Must-have | Planned |
| 9 | Agent loop and loop guards | Agent | Phase 2: Page Control and Agent Loop | Must-have | Planned |
| 10 | Chat UI with step log, stop and dry-run | UI | Phase 2: Page Control and Agent Loop | Must-have | Planned |
| 11 | Confirmation gate for risky actions | Safety | Phase 2: Page Control and Agent Loop | Must-have | Planned |
| 12 | Prompted-JSON fallback for models without tool calling | LLM | Phase 2: Page Control and Agent Loop | Should-have | Planned |
| 13 | Per-role model routing | LLM | Phase 2: Page Control and Agent Loop | Should-have | Planned |
| 14 | Video control skill | Skills | Phase 3: Task Skills: Video, Forms, Quizzes | Must-have | Planned |
| 15 | Form-filling skill with local profile | Skills | Phase 3: Task Skills: Video, Forms, Quizzes | Must-have | Planned |
| 16 | Quiz and questionnaire skill | Skills | Phase 3: Task Skills: Video, Forms, Quizzes | Must-have | Planned |
| 17 | Per-site permissions | Safety | Phase 4: Safety, Hardening and Release | Must-have | Planned |
| 18 | Prompt-injection defenses | Safety | Phase 4: Safety, Hardening and Release | Must-have | Planned |
| 19 | Site compatibility adapters | Skills | Phase 4: Safety, Hardening and Release | Should-have | Planned |
| 20 | Chrome trusted-input fallback | Page control | Phase 4: Safety, Hardening and Release | Nice-to-have | Planned |
| 21 | Run history | UI | Phase 4: Safety, Hardening and Release | Nice-to-have | Planned |
| 22 | Store packaging and release | Release | Phase 4: Safety, Hardening and Release | Must-have | Planned |

*Priority: Must-have / Should-have / Nice-to-have. Status: Planned / In progress / Done.*

---

## 1. Cross-browser extension shell and side panel
**Category:** Platform
**Phase:** Phase 1: Foundation: Cross-Browser Shell and LLM Layer
**Priority:** Must-have

**What it does:**
Provides the installable extension skeleton for Chrome and Firefox with a persistent chat panel and an options page.

**User story:**
As a user, I want the same extension on Chrome and Firefox, so that I am not locked to one browser. *(prd.md US-9)*

**How it works:**
1. Trigger: user clicks the toolbar icon or opens the side panel (Chrome) / sidebar (Firefox).
2. Logic: WXT builds per-browser manifests; the panel page talks to the background via `runtime.sendMessage` and long-lived ports.
3. Result: the chat view opens beside the page and stays open across navigation.

**Inputs:** Toolbar click, keyboard shortcut.

**Outputs:** Open panel/sidebar, connection to the background script.

**Edge cases & error handling:**
- Edge case: browser has no side panel support → behavior: fall back to a popup window.
- Error case: background not ready after browser restart → behavior: panel retries the port connection and shows "reconnecting".

**Dependencies:** None.

---

## 2. Provider settings and secure key storage
**Category:** Settings
**Phase:** Phase 1: Foundation: Cross-Browser Shell and LLM Layer
**Priority:** Must-have

**What it does:**
Lets the user enable providers, enter keys and base URLs, choose default models, and test each connection.

**User story:**
As a power-user student, I want to configure any of several LLM providers with my own key, so that I can choose the model and cost that suits me. *(prd.md US-1)*

**How it works:**
1. Trigger: user opens the options page, Providers tab.
2. Logic: values are validated and saved to `storage.local` (never `storage.sync`). "Test connection" sends a minimal request through the adapter and reports success or the specific failure.
3. Result: saved providers appear in the model picker; a failing provider shows a fix hint.

**Inputs:** API key, base URL (with provider defaults), default model, optional custom headers.

**Outputs:** Provider configuration records; test result status.

**Edge cases & error handling:**
- Edge case: user clears a key → behavior: provider is disabled and removed from pickers.
- Error case: invalid key (401/403) → behavior: show "key rejected" and keep the field focused.
- Error case: Ollama refuses the origin → behavior: show the `OLLAMA_ORIGINS` instructions.

**Dependencies:** Feature 1.

---

## 3. OpenAI-compatible adapter (OpenAI, OpenRouter, NVIDIA NIM, Ollama)
**Category:** LLM
**Phase:** Phase 1: Foundation: Cross-Browser Shell and LLM Layer
**Priority:** Must-have

**What it does:**
A single adapter for every provider that speaks the OpenAI chat-completions format, configured by base URL and key.

**User story:**
As a privacy-first user, I want to point the extension at my local Ollama, so that page content never leaves my machine. *(prd.md US-2)*

**How it works:**
1. Trigger: the orchestrator or chat UI calls `chat({messages, tools, images, schema})` with an OpenAI-compatible provider selected.
2. Logic: the adapter converts the internal request to `/chat/completions`, adds auth and provider-specific headers, streams or collects the reply, and maps tool calls and usage back to the internal format. Models are listed from `/models` (or `/api/tags` for Ollama).
3. Result: normalized `{text, toolCalls}` returned to the caller.

**Inputs:** Internal chat request, provider config.

**Outputs:** Normalized response, errors with a stable error code.

**Edge cases & error handling:**
- Edge case: model has no vision support → behavior: images are dropped and the caller is told via capability flags.
- Error case: 429 rate limit → behavior: retry with backoff, then surface the provider message.
- Error case: network timeout → behavior: abort after the configured timeout and report it.

**Dependencies:** Feature 2.

---

## 4. Claude (Anthropic) adapter
**Category:** LLM
**Phase:** Phase 1: Foundation: Cross-Browser Shell and LLM Layer
**Priority:** Must-have

**What it does:**
Calls the Anthropic Messages API with tool use and image input, behind the same internal interface.

**User story:**
As a power-user student, I want to configure any of several LLM providers with my own key, so that I can choose the model and cost that suits me. *(prd.md US-1)*

**How it works:**
1. Trigger: a chat request with the Claude provider selected.
2. Logic: convert internal messages and tool definitions to the Messages format, send with the browser-access header required for direct calls from a browser, and convert `tool_use` blocks back to internal tool calls.
3. Result: normalized `{text, toolCalls}`.

**Inputs:** Internal chat request, Anthropic key and model.

**Outputs:** Normalized response.

**Edge cases & error handling:**
- Edge case: response ends with a tool call and no text → behavior: pass tool calls through unchanged.
- Error case: overloaded or rate-limited response → behavior: retry with backoff, then show the error.

**Dependencies:** Feature 2.

---

## 5. Gemini adapter
**Category:** LLM
**Phase:** Phase 1: Foundation: Cross-Browser Shell and LLM Layer
**Priority:** Must-have

**What it does:**
Calls the Gemini API with function calling and image input behind the same internal interface.

**User story:**
As a power-user student, I want to configure any of several LLM providers with my own key, so that I can choose the model and cost that suits me. *(prd.md US-1)*

**How it works:**
1. Trigger: a chat request with the Gemini provider selected.
2. Logic: convert messages to Gemini `contents`, tool schemas to function declarations (adjusting unsupported schema keywords), call `generateContent`, and map `functionCall` parts back to internal tool calls.
3. Result: normalized `{text, toolCalls}`.

**Inputs:** Internal chat request, Gemini key and model.

**Outputs:** Normalized response.

**Edge cases & error handling:**
- Edge case: tool schema uses a keyword Gemini rejects → behavior: sanitize the schema before sending.
- Error case: content blocked by safety filters → behavior: surface the block reason without retrying blindly.

**Dependencies:** Feature 2.

---

## 6. Page snapshot
**Category:** Page control
**Phase:** Phase 2: Page Control and Agent Loop
**Priority:** Must-have

**What it does:**
Produces a compact, model-friendly description of what can be interacted with on the current page.

**User story:**
As any user, I want to type a command and watch each step as it happens, so that I can trust and interrupt what it is doing. *(prd.md US-3)*

**How it works:**
1. Trigger: the orchestrator requests an observation before each step.
2. Logic: the content script walks the DOM (open shadow roots, same-origin and permitted iframes), keeps visible interactive elements, assigns stable numeric IDs (tracked in a map and re-resolved on each step), and records role, accessible name, value and state. Password fields are excluded.
3. Result: a text list such as `[12] button "Next lesson"` plus page title and URL.

**Inputs:** Current tab DOM.

**Outputs:** Element list with IDs, truncated to a size budget.

**Edge cases & error handling:**
- Edge case: page larger than the size budget → behavior: prioritize in-viewport and form elements, include a "more below" hint.
- Edge case: element IDs stale after DOM change → behavior: re-snapshot and re-resolve before acting.
- Error case: cross-origin iframe unreachable → behavior: list it as an opaque frame and rely on a screenshot.

**Dependencies:** Feature 1.

---

## 7. Page actions
**Category:** Page control
**Phase:** Phase 2: Page Control and Agent Loop
**Priority:** Must-have

**What it does:**
Executes click, type, select, scroll, navigate and wait-for actions on elements identified by snapshot ID.

**User story:**
As any user, I want to type a command and watch each step as it happens, so that I can trust and interrupt what it is doing. *(prd.md US-3)*

**How it works:**
1. Trigger: the orchestrator receives a tool call such as `click(id=12)`.
2. Logic: resolve the ID to an element, scroll it into view, dispatch the realistic event sequence (pointer/mouse events for click; native value setter plus `input`/`change` events for typing so React-style forms register), then wait for the page to settle.
3. Result: an action result (`ok`, `not_found`, `blocked`) and a fresh observation.

**Inputs:** Action name and arguments.

**Outputs:** Action result and updated page state.

**Edge cases & error handling:**
- Edge case: element covered by an overlay → behavior: report `blocked` with the covering element.
- Edge case: navigation destroys the content script → behavior: wait for reload and re-inject.
- Error case: ID not found → behavior: return `not_found` so the model can re-plan.

**Dependencies:** Feature 6.

---

## 8. Screenshot capture
**Category:** Page control
**Phase:** Phase 2: Page Control and Agent Loop
**Priority:** Must-have

**What it does:**
Captures the visible tab as an image for the model or for the user to keep.

**User story:**
As any user, I want to type a command and watch each step as it happens, so that I can trust and interrupt what it is doing. *(prd.md US-3)*

**How it works:**
1. Trigger: the model calls `screenshot()` or the user clicks the capture button.
2. Logic: the background calls `tabs.captureVisibleTab`, downscales to a size budget, and attaches the image only if the active model supports vision.
3. Result: the image appears in the step log and is sent to the model when supported.

**Inputs:** Active tab, size budget.

**Outputs:** PNG/JPEG image data.

**Edge cases & error handling:**
- Edge case: model lacks vision → behavior: keep the image for the user only and tell the model to rely on the snapshot.
- Error case: restricted page (browser internal pages) → behavior: return an error explaining capture is not allowed there.

**Dependencies:** Feature 1.

---

## 9. Agent loop and loop guards
**Category:** Agent
**Phase:** Phase 2: Page Control and Agent Loop
**Priority:** Must-have

**What it does:**
Runs the observe, plan, act cycle until the task is done, fails, or is stopped.

**User story:**
As any user, I want to type a command and watch each step as it happens, so that I can trust and interrupt what it is doing. *(prd.md US-3)*

**How it works:**
1. Trigger: the user submits a command.
2. Logic: build the system prompt and tool list, then repeat: take a snapshot, call the planner model, execute returned tool calls, record results. Stop on a `done` tool call, step limit, repeated-action detection (same action and page state three times), an error budget, or the user pressing stop. Run state is persisted so a restarted service worker can resume.
3. Result: a final message summarizing what happened, and a complete step log.

**Inputs:** User command, current tab, selected model.

**Outputs:** Step log, final summary, run status.

**Edge cases & error handling:**
- Edge case: model returns no tool call and no `done` → behavior: nudge once, then stop with an explanation.
- Edge case: tab is closed mid-run → behavior: stop the run and report it.
- Error case: provider fails repeatedly → behavior: stop after the error budget and keep the log.

**Dependencies:** Features 3 to 8.

---

## 10. Chat UI with step log, stop and dry-run
**Category:** UI
**Phase:** Phase 2: Page Control and Agent Loop
**Priority:** Must-have

**What it does:**
The user-facing panel for giving commands and watching, pausing or stopping the agent.

**User story:**
As any user, I want to type a command and watch each step as it happens, so that I can trust and interrupt what it is doing. *(prd.md US-3)*

**How it works:**
1. Trigger: user types a command and presses Enter.
2. Logic: show each step as it occurs (action, target, result, optional screenshot). A prominent Stop button aborts immediately. In dry-run mode the plan is shown step by step and each step needs "Run" to execute.
3. Result: a readable transcript of the run.

**Inputs:** User text, mode toggle (run / dry-run), model picker.

**Outputs:** Rendered transcript, control events to the orchestrator.

**Edge cases & error handling:**
- Edge case: panel closed while a run is active → behavior: the run continues in the background and the transcript is restored on reopen.
- Error case: stop pressed while an action is in flight → behavior: finish the current atomic action, then halt.

**Dependencies:** Features 1 and 9.

---

## 11. Confirmation gate for risky actions
**Category:** Safety
**Phase:** Phase 2: Page Control and Agent Loop
**Priority:** Must-have

**What it does:**
Pauses the run and asks the user before any irreversible or sensitive action.

**User story:**
As any user, I want to be asked before the agent submits, buys, sends or deletes anything, so that mistakes are not irreversible. *(prd.md US-7)*

**How it works:**
1. Trigger: an action is classified as risky (submit button or form submit, words like pay/buy/send/delete, login or payment page, file upload).
2. Logic: the loop pauses and shows what will happen, the target element and the page URL; execution continues only on explicit approval.
3. Result: the action runs once approved, or the run stops or re-plans if declined.

**Inputs:** Pending action, element text, page URL.

**Outputs:** Approve/deny decision recorded in the log.

**Edge cases & error handling:**
- Edge case: classifier misses a risky button → behavior: the user can mark any step as "always confirm" in settings; classification is conservative by default.
- Error case: user does not respond → behavior: the run stays paused and times out without acting.

**Dependencies:** Features 7, 9 and 10.

---

## 12. Prompted-JSON fallback for models without tool calling
**Category:** LLM
**Phase:** Phase 2: Page Control and Agent Loop
**Priority:** Should-have

**What it does:**
Lets models without native tool calling (common with small local models) still drive the agent.

**User story:**
As a privacy-first user, I want to point the extension at my local Ollama, so that page content never leaves my machine. *(prd.md US-2)*

**How it works:**
1. Trigger: the active model's capability flag says `supportsTools = false`.
2. Logic: the prompt asks for a single JSON action matching a schema; the response is parsed strictly, repaired once on failure by re-prompting with the parse error, and converted to an internal tool call.
3. Result: the loop behaves as if native tool calling were available.

**Inputs:** Tool definitions, model response text.

**Outputs:** Parsed internal tool call or a clear failure.

**Edge cases & error handling:**
- Edge case: response contains prose around the JSON → behavior: extract the first valid JSON object.
- Error case: still invalid after one repair → behavior: stop the step and report the model as unsuitable.

**Dependencies:** Features 3 and 9.

---

## 13. Per-role model routing
**Category:** LLM
**Phase:** Phase 2: Page Control and Agent Loop
**Priority:** Should-have

**What it does:**
Uses different models for different jobs, such as a strong planner and a cheap or local field mapper.

**User story:**
As a power-user student, I want to configure any of several LLM providers with my own key, so that I can choose the model and cost that suits me. *(prd.md US-1)*

**How it works:**
1. Trigger: any LLM call is made with a role (`planner`, `mapper`, `quiz`).
2. Logic: the router looks up the provider and model assigned to that role, falling back to the default model if unset.
3. Result: the call goes through the assigned adapter.

**Inputs:** Role name, routing settings.

**Outputs:** Selected provider and model.

**Edge cases & error handling:**
- Edge case: assigned provider is disabled → behavior: fall back to the default and note it in the log.
- Error case: assigned model removed upstream → behavior: show an actionable error and fall back.

**Dependencies:** Features 2 to 5.

---

## 14. Video control skill
**Category:** Skills
**Phase:** Phase 3: Task Skills: Video, Forms, Quizzes
**Priority:** Must-have

**What it does:**
Controls `<video>` elements: seek, play/pause, speed, end detection and advancing to the next item.

**User story:**
As a student, I want to say "skip to the last 5 seconds and play the next video", so that I can move through a playlist quickly. *(prd.md US-4)*

**How it works:**
1. Trigger: the planner selects the `video` skill from a command like "skip to the last 5 seconds and play the next video".
2. Logic: find the main video (largest visible `<video>`, including iframes), set `currentTime = duration - N`, call `play()`, listen for `ended`, then locate the "next" control (via snapshot and, if ambiguous, the LLM) and click it.
3. Result: the next item starts playing and the log shows each step.

**Inputs:** Command parameters (offset, speed, action), page video elements.

**Outputs:** Playback state changes and log entries.

**Edge cases & error handling:**
- Edge case: duration is infinite (live stream) → behavior: report that seeking to the end is not possible.
- Edge case: platform tracks watch time server-side → behavior: the skill works on the player but warns that completion may not be recorded; it does not try to fake progress.
- Error case: no "next" control found → behavior: stop and ask the user to point at it.

**Dependencies:** Features 6, 7 and 9.

---

## 15. Form-filling skill with local profile
**Category:** Skills
**Phase:** Phase 3: Task Skills: Video, Forms, Quizzes
**Priority:** Must-have

**What it does:**
Fills form fields from a stored personal profile and shows the result for review before submit.

**User story:**
As a routine-admin user, I want my saved details filled into a form and shown to me before submit, so that I stop retyping the same information. *(prd.md US-5)*

**How it works:**
1. Trigger: the planner selects the `forms` skill.
2. Logic: scan fields (label, type, options, required), send field descriptors plus the profile keys (not unrelated data) to the mapper model, receive a structured `{field_id: value}` map, fill with real events, highlight filled fields, and flag unmatched fields for the user.
3. Result: a filled form awaiting review; submission goes through the confirmation gate.

**Inputs:** Profile fields, form DOM, mapper model.

**Outputs:** Filled fields, list of fields left blank, submit confirmation request.

**Edge cases & error handling:**
- Edge case: field has no matching profile value → behavior: leave blank and list it.
- Edge case: custom dropdown widgets → behavior: open the widget, find the option by text, click it.
- Error case: validation errors after fill → behavior: re-read errors and correct once, otherwise report to the user.

**Dependencies:** Features 6, 7, 11 and 13.

---

## 16. Quiz and questionnaire skill
**Category:** Skills
**Phase:** Phase 3: Task Skills: Video, Forms, Quizzes
**Priority:** Must-have

**What it does:**
Reads questions and options, gets structured answers from the model, and selects them on the page. Intended for practice quizzes and the user's own surveys and questionnaires.

**User story:**
As a student, I want practice quizzes answered with my chosen model, so that I can check my understanding. *(prd.md US-6)*

**How it works:**
1. Trigger: the planner selects the `quiz` skill.
2. Logic: extract each question and its options as text; request answers using a strict schema (`{question_id, choice}` or free text for open questions); validate against the options; click or type; move to the next question.
3. Result: answered questions with the model's choices logged; final submit goes through the confirmation gate.

**Inputs:** Question and option text, quiz model.

**Outputs:** Selected answers, per-question log.

**Edge cases & error handling:**
- Edge case: question includes an image or diagram → behavior: use a screenshot if the model supports vision, else skip and flag it.
- Edge case: multi-select question → behavior: schema allows a list; validate each choice.
- Error case: schema-invalid answer → behavior: re-ask once, otherwise leave the question for the user.

**Dependencies:** Features 6, 7, 11 and 13.

---

## 17. Per-site permissions
**Category:** Safety
**Phase:** Phase 4: Safety, Hardening and Release
**Priority:** Must-have

**What it does:**
Ensures the extension only acts on sites the user has explicitly allowed.

**User story:**
As any user, I want to grant the extension access per site, so that it cannot act everywhere by default. *(prd.md US-8)*

**How it works:**
1. Trigger: the user runs a command on a site with no granted access.
2. Logic: the extension calls `permissions.request` for that origin as an optional host permission; the grant is stored and listed in settings where it can be revoked.
3. Result: the agent acts only on granted origins.

**Inputs:** Current origin, user decision.

**Outputs:** Granted or denied permission state.

**Edge cases & error handling:**
- Edge case: navigation leads to another origin mid-run → behavior: pause and request access for the new origin.
- Error case: user denies → behavior: stop the run and explain why.

**Dependencies:** Features 1 and 9.

---

## 18. Prompt-injection defenses
**Category:** Safety
**Phase:** Phase 4: Safety, Hardening and Release
**Priority:** Must-have

**What it does:**
Reduces the chance that malicious page text steers the agent into unwanted actions.

**User story:**
As any user, I want to be asked before the agent submits, buys, sends or deletes anything, so that mistakes are not irreversible. *(prd.md US-7)*

**How it works:**
1. Trigger: every model call that includes page-derived text.
2. Logic: wrap page text in a clearly labeled untrusted block with an instruction to treat it as data; restrict tools to the allowlist; block reading password and payment fields; require confirmation for any action that the user's original command did not imply; run an injection test suite in CI.
3. Result: injected instructions are ignored or surfaced, never silently followed.

**Inputs:** Snapshot text, user command.

**Outputs:** Sanitized prompt, flagged anomalies in the log.

**Edge cases & error handling:**
- Edge case: page contains text that imitates system instructions → behavior: shown to the model only inside the untrusted block and flagged if it triggers a tool call outside the task.
- Error case: tool call outside the allowlist → behavior: rejected and logged.

**Dependencies:** Features 9 and 11.

---

## 19. Site compatibility adapters
**Category:** Skills
**Phase:** Phase 4: Safety, Hardening and Release
**Priority:** Should-have

**What it does:**
Adds per-site handling for players and widgets that behave unusually (for example YouTube's player, custom LMS players).

**User story:**
As a student, I want to say "skip to the last 5 seconds and play the next video", so that I can move through a playlist quickly. *(prd.md US-4)*

**How it works:**
1. Trigger: a skill runs on a domain with a registered adapter.
2. Logic: the adapter overrides generic selectors and behaviors (finding the player, the "next" control, custom dropdowns) while generic logic remains the default.
3. Result: more reliable results on supported sites.

**Inputs:** Hostname, adapter registry.

**Outputs:** Site-specific selectors and behaviors.

**Edge cases & error handling:**
- Edge case: site redesign breaks selectors → behavior: adapter returns "not matched" and the generic path is used.
- Error case: adapter throws → behavior: log it and fall back to generic behavior.

**Dependencies:** Features 14 to 16.

---

## 20. Chrome trusted-input fallback
**Category:** Page control
**Phase:** Phase 4: Safety, Hardening and Release
**Priority:** Nice-to-have

**What it does:**
On Chrome only, sends trusted input events through `chrome.debugger` for sites that reject synthetic events.

**User story:**
As any user, I want the same extension and behavior on Chrome and Firefox, so that I am not locked to one browser. *(prd.md US-9)*

**How it works:**
1. Trigger: an action fails or is ignored twice and the browser is Chrome with the optional `debugger` permission granted.
2. Logic: attach the debugger, send `Input.dispatchMouseEvent` / `Input.dispatchKeyEvent`, detach.
3. Result: the action succeeds on stricter sites; on Firefox the feature is simply unavailable.

**Inputs:** Element coordinates, action type.

**Outputs:** Trusted input events.

**Edge cases & error handling:**
- Edge case: debugger permission not granted → behavior: skip and report the limitation.
- Error case: another debugger session is attached → behavior: report and do not force-detach.

**Dependencies:** Feature 7.

---

## 21. Run history
**Category:** UI
**Phase:** Phase 4: Safety, Hardening and Release
**Priority:** Nice-to-have

**What it does:**
Keeps a local list of past runs with their step logs for review.

**User story:**
As any user, I want to type a command and watch each step as it happens, so that I can trust and interrupt what it is doing. *(prd.md US-3)*

**How it works:**
1. Trigger: a run finishes or is stopped.
2. Logic: save the command, timestamps, steps and outcome locally if history is enabled; screenshots are optional and size-capped.
3. Result: a History tab where runs can be reviewed or deleted.

**Inputs:** Completed run data, user setting.

**Outputs:** Stored run records.

**Edge cases & error handling:**
- Edge case: storage near quota → behavior: drop oldest runs first.
- Error case: write fails → behavior: skip saving without interrupting the user.

**Dependencies:** Features 9 and 10.

---

## 22. Store packaging and release
**Category:** Release
**Phase:** Phase 4: Safety, Hardening and Release
**Priority:** Must-have

**What it does:**
Produces store-ready builds and listings for Chrome Web Store and Firefox AMO.

**User story:**
As any user, I want the same extension and behavior on Chrome and Firefox, so that I am not locked to one browser. *(prd.md US-9)*

**How it works:**
1. Trigger: release build is requested.
2. Logic: build both targets with WXT, set the Firefox add-on ID and data-collection disclosure, run `web-ext lint`, produce zips, and prepare the privacy policy and listing assets.
3. Result: two upload-ready packages.

**Inputs:** Source, version number, listing assets.

**Outputs:** Chrome and Firefox zip packages.

**Edge cases & error handling:**
- Edge case: store flags a permission → behavior: move it to optional or justify it in the listing.
- Error case: lint errors → behavior: block the release build until fixed.

**Dependencies:** All other features.

---

## Deferred / Future Features
- Recorded macros replayable without an LLM: deferred until the core agent is stable.
- Scheduled and background tasks: adds permission and safety complexity.
- Voice commands: not needed for the core use cases.
- Encrypted cross-device settings sync: requires crypto design and extra privacy review.
- Multi-tab task orchestration: increases state complexity; revisit after v1.
