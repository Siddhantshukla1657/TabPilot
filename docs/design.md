# TabPilot — Design Document

> **Status:** Draft | **Last updated:** 2026-10-30

## 1. Design Principles
- **Visible, interruptible work:** every action shows up as a step, and Stop is always one click away.
- **Ask before irreversible:** confirmations are clear, specific and impossible to miss.
- **Narrow panel first:** the side panel is about 320 to 420 px wide, so every layout is designed for a narrow column.
- **Plain language over jargon:** errors say what to do ("Ollama is rejecting this extension. Start it with OLLAMA_ORIGINS=…"), not what failed internally.
- **Sensible defaults, power when needed:** one provider and one model gets a user started; routing, profiles and site rules sit in settings.

## 2. User Flows

### 2.1 First-run setup
```mermaid
flowchart LR
    A[Install] --> B[Open panel]
    B --> C{Provider configured?}
    C -->|No| D[Options: choose provider]
    D --> E[Enter key / base URL]
    E --> F[Test connection]
    F -->|OK| G[Chat ready]
    F -->|Fail| H[Show fix hint] --> E
    C -->|Yes| G
```
The panel shows an empty state with a single "Set up a provider" button. Selecting a provider pre-fills its base URL; Test connection reports success with the model count, or the specific failure.

### 2.2 Run a command
```mermaid
flowchart LR
    A[Type command] --> B{Site allowed?}
    B -->|No| C[Ask for site access]
    C -->|Granted| D
    C -->|Denied| X[Stop with explanation]
    B -->|Yes| D[Run: observe, plan, act]
    D --> E{Risky action?}
    E -->|Yes| F[Confirmation card]
    F -->|Approve| D
    F -->|Deny| G[Re-plan or stop]
    E -->|No| D
    D --> H[Done summary]
```
The user types a command, sees steps stream in, can press Stop at any moment, and receives a short summary at the end.

### 2.3 Fill a form
```mermaid
flowchart LR
    A["Fill this form"] --> B[Scan fields]
    B --> C[Map from profile]
    C --> D[Fill and highlight]
    D --> E[Show unmatched fields]
    E --> F[User reviews]
    F --> G[Confirm submit]
```
Filled fields are highlighted on the page; unmatched fields are listed in the panel. Submit always goes through a confirmation card.

### 2.4 Video command
Example: "skip to the last 5 seconds and play the next video."
1. The agent finds the main player and seeks to end minus 5 seconds.
2. It plays and waits for the video to end.
3. It finds the Next control and clicks it, logging each step.
4. If no Next control is found, it stops and asks the user to point to it.

## 3. Key Screens / Views

### 3.1 Chat panel
- **Purpose:** Give commands and watch the agent work.
- **Key elements:** header with model picker and mode toggle (Run / Dry-run); message and step stream; composer with Send/Stop; screenshot button; link to settings.
- **States:** empty state — setup prompt or example commands; loading — "thinking" indicator with elapsed time; error — inline error card with a fix action; populated — transcript of messages, steps and confirmations.

### 3.2 Step log item
- **Purpose:** Show one action and its result.
- **Key elements:** icon for the tool, one-line description (`Click "Next lesson"`), status (running / ok / failed / skipped), expandable details and optional screenshot thumbnail.
- **States:** pending — dimmed; running — spinner; success — check; failed — error text with reason; blocked — waiting for confirmation.

### 3.3 Confirmation card
- **Purpose:** Get explicit approval for a risky action.
- **Key elements:** what will happen in one sentence, target element text, page URL, Approve and Deny buttons, "Always ask for this site" toggle.
- **States:** waiting — card pinned above the composer, composer disabled; approved/denied — collapses into a log entry.

### 3.4 Options: Providers
- **Purpose:** Configure LLM providers.
- **Key elements:** a card per provider (OpenAI, OpenRouter, NVIDIA NIM, Ollama, Gemini, Claude) with enable toggle, key field (masked), base URL, default model dropdown, Test connection button, status badge.
- **States:** empty state — all providers off; loading — fetching model list; error — inline failure reason and fix hint; populated — green status with model count.

### 3.5 Options: Models and routing
- **Purpose:** Assign providers and models to roles.
- **Key elements:** rows for Planner, Form mapper and Quiz answerer, each with provider and model pickers; capability badges (tools, vision).
- **States:** unset roles show "Uses default"; invalid selections show a warning.

### 3.6 Options: Profile
- **Purpose:** Manage the details used for form filling.
- **Key elements:** key-value editor (name, email, college, phone, address, custom keys), import/export as JSON, clear-all button.
- **States:** empty — add-first-field prompt; populated — editable list.

### 3.7 Options: Sites and safety
- **Purpose:** Control where and how the agent may act.
- **Key elements:** list of granted sites with Revoke; toggles for always-confirm categories; history on/off; step limit.
- **States:** empty — "No sites granted yet"; populated — origin list.

### 3.8 Options: History
- **Purpose:** Review past runs.
- **Key elements:** list of runs (command, time, outcome), run detail with steps, delete and clear-all.
- **States:** disabled — explains history is off; empty — no runs yet; populated — list.

## 4. Component Library / Style Guide
| Token | Value | Usage |
|---|---|---|
| Primary color | #4F46E5 (indigo) | Primary actions, focus ring |
| Success | #16A34A | Successful steps, healthy status |
| Warning | #D97706 | Confirmations, cautions |
| Danger | #DC2626 | Stop, errors, destructive actions |
| Surface (light / dark) | #FFFFFF / #111827 | Panel background |
| Muted text (light / dark) | #6B7280 / #9CA3AF | Secondary text and timestamps |
| Font — heading | System UI stack, 600 weight | Section titles |
| Font — body | System UI stack, 14 px / 1.5 | Messages and labels |
| Font — mono | ui-monospace stack, 12 px | Element IDs, URLs, JSON |
| Spacing scale | 4, 8, 12, 16, 24 px | Padding and gaps |
| Radius | 8 px (cards), 6 px (inputs) | Containers and controls |

Theming follows the browser's light/dark preference. Components: Button (primary, secondary, danger), Input, Select, Toggle, Card, Badge, StepItem, ConfirmCard, Toast, Dialog.

## 5. Interaction Patterns
- Steps appear instantly with a "running" state and update in place when they finish.
- Stop is a persistent red button that replaces Send while a run is active; pressing it halts after the current atomic action.
- On the page, the target element gets a brief outline before each click or fill, so the user can see what the agent is touching.
- Form validation in settings is inline and on blur; saved changes confirm with a small toast.
- Dry-run mode shows each planned step with a "Run" button; "Run all remaining" switches back to normal mode.
- Keyboard: Enter sends, Shift+Enter adds a newline, Esc focuses Stop during a run.

## 6. Accessibility
- Target WCAG 2.1 AA: 4.5:1 text contrast in both themes, visible focus rings on every control.
- Full keyboard navigation; logical tab order; confirmation card receives focus when it appears.
- ARIA live region announces new steps and errors; icons never carry meaning alone (always paired with text).
- Respect `prefers-reduced-motion` by removing spinners' animation in favor of static text.

## 7. Responsive / Platform Behavior
- **Chrome:** side panel; Firefox: sidebar; both are narrow columns that scale from about 280 px upward.
- **Fallback:** a popup window with the same layout where side panels are unavailable.
- **Options page:** single column below 720 px, two columns (nav + content) above.
- Chrome-only features (trusted-input fallback) are hidden on Firefox rather than shown disabled.

## 8. Edge Cases & Error States
- Edge case: no provider configured → handled by: empty state with a setup button.
- Edge case: restricted page (browser internal, store pages) → handled by: message that the extension cannot act on this page.
- Edge case: site access not granted → handled by: inline request card before the run starts.
- Error state: invalid API key → handled by: error card with "Open provider settings".
- Error state: provider rate limit → handled by: retry notice with countdown, then error with the provider message.
- Error state: Ollama origin rejected → handled by: fix hint including the `OLLAMA_ORIGINS` value to use.
- Error state: model does not support tools → handled by: automatic prompted-JSON mode with a small notice.
- Error state: page changed during a step → handled by: re-observe and retry once, then report.

## 9. Open Design Questions
- [ ] Final name, logo and icon set
- [ ] Should the on-page highlight be configurable or always on?
- [ ] Do we show token usage and cost estimates in the step log?
- [ ] Layout for very narrow Firefox sidebars (under 300 px)
