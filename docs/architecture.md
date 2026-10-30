# TabPilot — Architecture

> **Status:** Draft | **Last updated:** 2026-10-30

## 1. System Overview
TabPilot is a client-only WebExtension. A side panel (Chrome `side_panel`) or sidebar (Firefox `sidebar_action`) hosts the chat UI. A background script owns the agent orchestrator, the LLM provider layer and persistent state. A content script injected into pages builds snapshots and performs actions. There is no server: the background script calls provider APIs directly (or a local Ollama server) using the user's own keys.

The design principle is that **the LLM chooses, deterministic code acts**. The model picks a tool or skill (`video.seek_to_end`, `forms.fill`, `page.click`), and the extension executes it with ordinary DOM code, which keeps the common tasks fast, cheap and predictable.

## 2. Architecture Diagram

```mermaid
graph TD
    Panel[Side panel / sidebar UI] <--> BG[Background: orchestrator]
    Options[Options page] --> Store[(storage.local / storage.session)]
    BG --> Store
    BG --> Router[Model router]
    Router --> OAI[OpenAI-compatible adapter]
    Router --> ANT[Anthropic adapter]
    Router --> GEM[Gemini adapter]
    OAI --> P1[OpenAI / OpenRouter / NVIDIA NIM / Ollama]
    ANT --> P2[Claude API]
    GEM --> P3[Gemini API]
    BG <--> CS[Content script per frame]
    CS --> DOM[Page DOM / video / forms]
    BG --> Cap[tabs.captureVisibleTab]
    BG -.Chrome only.-> Dbg[chrome.debugger]
```

## 3. Tech Stack
| Layer | Technology | Rationale |
|---|---|---|
| Extension framework | WXT | One codebase, per-browser manifests, hot reload, handles `sidepanel` vs `sidebar_action` |
| Language | TypeScript | Shared types across panel, background and content script |
| UI | React + Tailwind CSS | Fast iteration for chat and settings UIs; familiar stack |
| State | Zustand (UI) + `storage.local` / `storage.session` | Light UI state; durable settings; run state that survives worker restarts |
| Validation | Zod | Validate tool arguments, model JSON and message payloads |
| LLM access | Native `fetch` in background | No SDK bundle weight; full control over three request formats |
| Testing | Vitest, Playwright, `web-ext` | Unit, Chrome e2e with extension loaded, Firefox run and lint |
| CI | GitHub Actions | Build both targets, run tests, lint, produce zips |
| Distribution | Chrome Web Store, Firefox AMO | Target stores |

*Stack is a recommendation; WXT and React can be swapped without changing the architecture.*

## 4. Component Breakdown

### 4.1 Side panel / sidebar UI
- **Responsibility:** Chat, step log, stop/dry-run controls, confirmation prompts, model picker.
- **Interfaces:** Long-lived port to the background (`run.start`, `run.stop`, `run.event` stream).
- **Depends on:** Background orchestrator.

### 4.2 Options page
- **Responsibility:** Provider setup, test connection, model routing, local profile, site permissions, safety settings, history.
- **Interfaces:** Reads and writes `storage.local`; sends `provider.test` to the background.
- **Depends on:** Storage, provider layer.

### 4.3 Orchestrator (background)
- **Responsibility:** Runs the observe, plan, act loop; enforces step limit, loop guards and confirmation gate; persists run state; streams events to the panel.
- **Interfaces:** Panel port; content-script messages; model router.
- **Depends on:** Model router, tool registry, storage.session.

### 4.4 Model router and provider adapters
- **Responsibility:** Map role to provider and model; translate the internal `chat()` interface to three wire formats; expose capability flags (`supportsTools`, `supportsVision`, `supportsJsonMode`); retry and error normalization.
- **Interfaces:** `chat({role, messages, tools, images, schema}) → {text, toolCalls, usage}`; `listModels(provider)`; `testConnection(provider)`.
- **Depends on:** Provider config in `storage.local`.

### 4.5 Tool registry and skills
- **Responsibility:** Defines the tools offered to the model: `page.*` (click, type, select, scroll, navigate, wait, screenshot), `video.*`, `forms.*`, `quiz.*`, `done`. Each tool has a Zod schema, a risk class and an executor.
- **Interfaces:** `execute(toolCall, ctx) → result`.
- **Depends on:** Content-script bridge, router (for skills that call the mapper or quiz roles).

### 4.6 Content script and DOM layer
- **Responsibility:** Snapshot builder (shadow DOM, iframes), ID map, action executors, video controller, form scanner.
- **Interfaces:** `runtime` messages: `snapshot`, `act`, `video`, `scanForm`.
- **Depends on:** Page DOM only; contains no keys and makes no network calls.

### 4.7 Safety layer
- **Responsibility:** Risk classification, confirmation requests, untrusted-content framing, tool allowlist, sensitive-field blocking, per-origin permission checks.
- **Interfaces:** Called by the orchestrator before each tool execution and when building prompts.
- **Depends on:** Settings, permissions API.

## 5. Data Model
All data is local to the browser profile.

```mermaid
erDiagram
    PROVIDER ||--o{ MODEL_ROLE : serves
    PROVIDER {
        string id
        string kind
        string baseUrl
        string apiKey
        string defaultModel
        boolean enabled
    }
    MODEL_ROLE {
        string role
        string providerId
        string model
    }
    PROFILE {
        string key
        string value
    }
    SITE_GRANT {
        string origin
        string grantedAt
    }
    RUN ||--o{ STEP : contains
    RUN {
        string id
        string command
        string status
        string startedAt
        string tabId
    }
    STEP {
        int index
        string tool
        string args
        string result
        string screenshotRef
    }
```

| Store | Area | Contents |
|---|---|---|
| `storage.local` | Durable | Providers and keys, model roles, profile, site grants, safety settings, optional history |
| `storage.session` | Ephemeral (cleared on browser close) | Active run state, pending confirmations, element ID maps |

## 6. API Design
There is no backend API. Internal messages and outbound provider calls are the interfaces.

**Internal messages (extension):**
| Direction | Message | Purpose | Auth required |
|---|---|---|---|
| Panel → Background | `run.start {command, mode}` | Start a run | No (local) |
| Panel → Background | `run.stop` | Abort the active run | No (local) |
| Panel → Background | `confirm.answer {id, approved}` | Answer a confirmation | No (local) |
| Background → Panel | `run.event {step\|confirm\|done\|error}` | Stream progress | No (local) |
| Options → Background | `provider.test {providerId}` | Test connection | No (local) |
| Background → Content | `snapshot`, `act {tool, args}` | Observe and act | No (local) |

**Outbound provider calls:**
| Method | Endpoint | Purpose | Auth required |
|---|---|---|---|
| POST | `{baseUrl}/chat/completions` | OpenAI, OpenRouter, NVIDIA NIM, Ollama chat | Yes (not for Ollama) |
| GET | `{baseUrl}/models` or Ollama `/api/tags` | List models | Yes (not for Ollama) |
| POST | `api.anthropic.com/v1/messages` | Claude chat with tools and images | Yes |
| POST | `generativelanguage.googleapis.com/.../generateContent` | Gemini chat with function calling | Yes |

## 7. Infrastructure & Deployment
- **Build:** WXT produces `chrome-mv3` and `firefox-mv3` outputs; manifest differences (background `service_worker` vs `scripts`, `side_panel` vs `sidebar_action`, `browser_specific_settings.gecko`) are generated per target.
- **Environments:** local dev with hot reload (`wxt dev`, `wxt dev -b firefox`); CI builds on every push; tagged releases produce store zips.
- **CI/CD:** GitHub Actions runs type-check, unit tests, Playwright e2e on Chrome, Firefox run via `web-ext`, `web-ext lint`, then uploads zip artifacts.
- **Hosting:** none; distribution only through the two stores (and unpacked builds for development).
- **Host permissions:** provider API origins declared; page access requested at runtime as optional host permissions.

## 8. Security Considerations
- **Keys:** stored in `storage.local` only, never `sync`; optional WebCrypto passphrase encryption; sent only to the selected provider; LLM calls happen in the background, never in content scripts.
- **Prompt injection:** page text is framed as untrusted data; tool calls are validated against schemas and an allowlist; password and payment fields are never read; actions the command did not imply need confirmation.
- **Least privilege:** optional per-origin host permissions; `debugger` permission optional and Chrome only.
- **No remote code:** model output is parsed as data (JSON/tool calls), never evaluated.
- **Privacy:** no telemetry; page content leaves the machine only to the user's chosen provider (or stays local with Ollama).
- **Threat highlights:** malicious page steering the agent; key theft by a compromised page (mitigated by keeping keys out of content scripts); over-broad permissions causing store rejection.

## 9. Scalability & Performance
- **Load:** single user, one active run at a time; no server scaling concerns.
- **Bottlenecks:** snapshot size and LLM latency. Keep snapshots under a token budget (viewport-first, form-first), downscale screenshots, and prefer deterministic skills over repeated model calls.
- **Caching:** cache the model list per provider; reuse the form field mapping within a run.
- **Worker lifecycle:** Chrome stops idle service workers; run state is persisted every step and a port to the panel is kept open while a run is active.

## 10. Key Technical Decisions & Tradeoffs
| Decision | Alternatives considered | Why this choice |
|---|---|---|
| Extension only | Electron + CDP; Chromium fork | Works in the user's signed-in browser; far less maintenance; user chose extension only |
| Content-script control as the core | CDP via `chrome.debugger` everywhere | Firefox has no `chrome.debugger`; one code path for both browsers |
| Three adapters (OpenAI-compatible, Anthropic, Gemini) | One adapter per provider; a third-party SDK per provider | Four providers share the OpenAI format; fewer code paths and smaller bundle |
| Deterministic skills + LLM planner | Pure screenshot-driven agent | Cheaper, faster and more predictable for the target tasks |
| DOM/AX-style snapshot with optional screenshot | Screenshots only | Precise element targeting; screenshots only when needed and when the model supports vision |
| WXT | Plasmo; hand-rolled Vite config | Strong Firefox support and per-browser manifest handling |
| Background owns LLM calls | Calls from panel or content script | Keeps keys out of pages; avoids page CORS issues |

## 11. Open Technical Questions
- [ ] Exact snapshot format and token budget (list of elements vs. simplified accessibility tree)
- [ ] Whether the orchestrator should live in the background or the panel page in Firefox, where the background script is persistent
- [ ] How to detect "risky action" reliably across languages and custom buttons
- [ ] Which Ollama models are good enough at tool calling to be recommended by default
