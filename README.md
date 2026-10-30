# TabPilot

Cross-browser Manifest V3 extension for intelligent, natural-language web page automation powered by user-configured Large Language Models (LLMs).

---

## 1. System Overview

TabPilot converts natural-language user commands into structured, deterministic browser actions. The extension operates completely client-side without any intermediary proxy or hosted backend. All API requests travel directly from the user's browser runtime to the chosen model provider, while credentials, configuration, and execution state remain in local extension storage.

### Core Capabilities

- **Zero-Backend Architecture:** Direct browser-to-API communication with model providers. No intermediary telemetry or server tracking.
- **Unified Provider Abstraction:** Seamless adapter layer for OpenAI, Anthropic Claude, Google Gemini, OpenRouter, NVIDIA NIM, and self-hosted Ollama.
- **Deterministic Observe-Plan-Act Loop:** DOM snapshotting with viewport prioritization, shadow DOM traversal, and synthetic event dispatch.
- **Autonomous Task Skills:** Specialized sub-routines for automated video playback management, intelligent profile-based form filling, and interactive quiz solving.
- **Multi-Layered Safety Engine:** Automatic blinding of sensitive inputs (passwords, credit cards), `<untrusted_web_page_content>` isolation boundaries, execution loop guards, and an interactive confirmation gate for high-risk actions.

---

## 2. Architecture

TabPilot follows the Manifest V3 architecture with strict separation between the background service worker, user interface surfaces (side panel and options dashboard), and in-page content scripts.

```mermaid
flowchart TD
    subgraph UI["User Interface Layer"]
        SP["Side Panel (App.tsx)"]
        OPT["Options Dashboard (OptionsApp.tsx)"]
    end

    subgraph Background["Background Service Worker"]
        SW["Entrypoint (index.ts)"]
        ORCH["Agent Orchestrator"]
        ROUTER["Model Router"]
        GUARDS["Loop Guards"]
        RISK["Risk Classifier"]
        STORAGE["Local Storage Manager"]
    end

    subgraph LLMs["Model Provider Adapters"]
        OAI["OpenAI Adapter"]
        CLAUDE["Anthropic Claude Adapter"]
        GEMINI["Google Gemini Adapter"]
        OLLAMA["Ollama Adapter"]
        OROUTER["OpenRouter Adapter"]
        NIM["NVIDIA NIM Adapter"]
    end

    subgraph Content["Active Tab Content Script"]
        CS["Content Script Listener"]
        SNAP["DOM Snapshot Builder"]
        ACT["Synthetic Action Dispatcher"]
        VID["Video DOM Controller"]
        FORM["Form Scanner & Highlighter"]
        QUIZ["Quiz Scanner"]
    end

    SP <-->|"Chrome Runtime IPC"| SW
    OPT <-->|"Chrome Runtime IPC"| SW
    SW <--> ORCH
    ORCH <--> ROUTER
    ORCH <--> GUARDS
    ORCH <--> RISK
    ORCH <--> STORAGE

    ROUTER <--> OAI
    ROUTER <--> CLAUDE
    ROUTER <--> GEMINI
    ROUTER <--> OLLAMA
    ROUTER <--> OROUTER
    ROUTER <--> NIM

    SW <-->|"Tabs Messaging IPC"| CS
    CS <--> SNAP
    CS <--> ACT
    CS <--> VID
    CS <--> FORM
    CS <--> QUIZ
```

---

## 3. The Observe-Plan-Act Loop

The core execution engine implements an iterative loop that observes current page state, generates structured action plans using the planner model, verifies risk thresholds, and executes actions.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant SidePanel as Side Panel UI
    participant Orchestrator as Agent Orchestrator
    participant Content as Content Script
    participant LLM as Model Provider
    participant Risk as Risk Classifier

    User->>SidePanel: Enter command & click Run
    SidePanel->>Orchestrator: run.start(command)
    Orchestrator->>SidePanel: Emit start event

    loop Observe-Plan-Act Cycle
        Orchestrator->>Content: content.snapshot
        Content->>Content: Build DOM Snapshot (filter, sort, blind)
        Content-->>Orchestrator: PageSnapshot (formatted elements)

        Orchestrator->>LLM: Chat Completion (Observation + Tools)
        LLM-->>Orchestrator: Tool Call or Fallback JSON

        alt Tool Call is "done"
            Orchestrator->>SidePanel: Emit done event
        else Tool Call is Page Action
            Orchestrator->>Risk: assessActionRisk(tool, args, targetText)
            Risk-->>Orchestrator: Risk Assessment (LOW or HIGH)

            opt High-Risk Action (Submit, Purchase, Delete)
                Orchestrator->>SidePanel: Emit confirm event (PendingConfirmation)
                SidePanel->>User: Display Confirmation Card
                User->>SidePanel: Approve or Deny
                SidePanel->>Orchestrator: confirm.answer(approved)
            end

            alt Approved
                Orchestrator->>Content: content.action(tool, args)
                Content->>Content: Dispatch synthetic DOM events
                Content-->>Orchestrator: Execution result (ok / error)
                Orchestrator->>SidePanel: Emit step event (Status: ok)
            else Denied
                Orchestrator->>SidePanel: Emit step event (Status: skipped)
            end
        end
    end
```

---

## 4. Model Providers and Role Routing

TabPilot supports multi-role model routing, allowing distinct LLM configurations for different operational tasks.

```mermaid
flowchart LR
    Task["Incoming Task Context"] --> Router{"Model Router"}

    Router -->|"Role: Planner"| PR["Planning Model (e.g. Claude 3.5 Sonnet / GPT-4o)"]
    Router -->|"Role: Mapper"| MR["Form Mapping Model (e.g. GPT-4o-mini / Gemini Flash)"]
    Router -->|"Role: Quiz"| QR["Quiz Reasoning Model (e.g. Claude 3.5 / Gemini 2.0)"]

    PR --> Adapter{"Provider Adapter"}
    MR --> Adapter
    QR --> Adapter

    Adapter --> OpenAI["OpenAI API"]
    Adapter --> Anthropic["Anthropic Messages API"]
    Adapter --> Gemini["Google Gemini generateContent"]
    Adapter --> Ollama["Ollama Localhost HTTP"]
    Adapter --> OpenRouter["OpenRouter API"]
    Adapter --> NIM["NVIDIA NIM API"]
```

### Provider Matrix

| Provider | Authentication | Tool Calling | Vision Input | Base Endpoint |
|---|---|:---:|:---:|---|
| **OpenAI** | Bearer API Key | Native | Supported | `https://api.openai.com/v1` |
| **Anthropic Claude** | `x-api-key` + Direct Browser Access | Native | Supported | `https://api.anthropic.com/v1` |
| **Google Gemini** | Query Parameter (`?key=`) | Native | Supported | `https://generativelanguage.googleapis.com/v1beta` |
| **OpenRouter** | Bearer API Key + Attribution | Native / Fallback | Supported | `https://openrouter.ai/api/v1` |
| **NVIDIA NIM** | Bearer API Key | Native / Fallback | Model-dependent | `https://integrate.api.nvidia.com/v1` |
| **Ollama** | None (Local CORS verification) | Fallback JSON | Model-dependent | `http://localhost:11434/v1` |

---

## 5. Autonomous Task Skills

Specialized skill modules handle domain-specific web automation tasks with higher reliability than general-purpose multi-step prompting.

### 5.1 Video Automation Skill

The Video Skill inspects the DOM for media playback elements, adjusts streaming states, seeks relative to video duration, and advances playlists when media concludes.

```mermaid
flowchart TD
    Start["video_control Tool Call"] --> Check{"Action Type"}
    
    Check -->|"get_info"| Info["Extract duration, currentTime, rate, isLive"]
    Check -->|"play"| Play["video.play() with autoplay fallback"]
    Check -->|"pause"| Pause["video.pause()"]
    Check -->|"set_rate"| Rate["Clamp speed to [0.0625, 16.0] and apply"]
    Check -->|"seek_to_end"| Seek["Target = max(0, duration - offsetSeconds)"]
    Check -->|"wait_for_end"| Wait["Attach single-use 'ended' listener with timeout"]

    Seek --> LiveCheck{"Is finite duration?"}
    LiveCheck -->|"No (Live Stream)"| LiveErr["Return error: Cannot seek live stream"]
    LiveCheck -->|"Yes"| ApplySeek["video.currentTime = Target"]

    Wait --> EndedEvent{"Event fired or timed out?"}
    EndedEvent -->|"Ended Event"| Complete["Return success to Orchestrator"]
    EndedEvent -->|"Timeout"| TimeErr["Return timeout failure"]
```

### 5.2 Intelligent Form Skill

The Form Skill performs schema extraction, model-driven profile value matching, batch DOM value setting, and validation error analysis.

```mermaid
flowchart TD
    Scan["scanFormFields() in Content Script"] --> Schema["Form Schema: input, select, textarea, options"]
    Schema --> Profile["Load User Profile from Local Storage"]
    Profile --> MapperCall["Call Mapper Model Role with Strict JSON Schema"]
    MapperCall --> Parsed{"JSON Valid?"}
    
    Parsed -->|"No"| Fail["Report mapping failure"]
    Parsed -->|"Yes"| Loop["Iterate Field Mappings"]

    Loop --> FieldType{"Input Type"}
    FieldType -->|"select"| Sel["executeSelect() via native option index"]
    FieldType -->|"checkbox / radio"| Chk["executeClick() on target element"]
    FieldType -->|"text / email / other"| Typ["executeType() via Object.getOwnPropertyDescriptor value setter"]

    Sel --> Next["Next Field"]
    Chk --> Next
    Typ --> Next
    Next --> Loop

    Loop --> Done["Highlight filled fields in green"]
    Done --> Validation["Collect validation errors from DOM"]
    Validation --> Report["Return Fill Result: filled, unmatched, errors"]
```

### 5.3 Quiz Solver Skill

The Quiz Skill automates online assessments by extracting fieldsets, question prompts, and choice inputs, passing them to the quiz model, and executing selection actions.

```mermaid
flowchart TD
    ScanQ["scanQuizQuestions() in Content Script"] --> Questions["Parse fieldsets, legends, radio buttons, checkboxes"]
    Questions --> ImageCheck{"Contains question diagram / image?"}
    
    ImageCheck -->|"Yes and Vision Active"| Capture["Capture Viewport Screenshot via tabs.captureVisibleTab"]
    ImageCheck -->|"No or Text Only"| TextOnly["Format Questions as Text"]

    Capture --> QuizCall["Call Quiz Model Role with Strict JSON Format"]
    TextOnly --> QuizCall

    QuizCall --> Validation{"Valid answers array?"}
    Validation -->|"No"| Repair["Attempt JSON Repair Prompt"]
    Repair --> Validation
    Validation -->|"Yes"| Fill["fillQuizAnswers(): Click matching indices / type text"]
    
    Fill --> AutoAdvance{"advanceAfter enabled?"}
    AutoAdvance -->|"Yes"| ClickNext["Find and click Next / Submit button"]
    AutoAdvance -->|"No"| Finish["Return answered summary"]
    ClickNext --> Finish
```

---

## 6. Safety Architecture and Security Model

TabPilot treats web content as untrusted by design. Automation agents operating on arbitrary web pages are susceptible to prompt injection attacks, unauthorized financial transactions, and credential leaks. TabPilot enforces four protective boundaries:

```mermaid
flowchart TD
    RawDOM["Raw Web Page DOM"] --> Filter["Snapshot Filter & Blinder"]
    
    subgraph Blinding["Sensitive Data Blinding"]
        Filter -->|"type = password"| Drop1["Excluded completely"]
        Filter -->|"name/id matches /cvv|cvc|credit.?card|ssn/i"| Drop2["Excluded completely"]
        Filter -->|"aria-hidden = true or display = none"| Drop3["Excluded completely"]
    end

    Filter --> CleanSnap["Sanitized Interactive Elements"]
    CleanSnap --> Framing["Wrap in <untrusted_web_page_content> tags"]
    
    Framing --> LLM["Planner Model"]
    LLM --> ToolCall["Proposed Tool Call"]

    subgraph Defense["Tool Call Verification"]
        ToolCall --> Allowlist{"Tool in Allowlist?"}
        Allowlist -->|"No"| Reject["Halt: Unknown tool name"]
        Allowlist -->|"Yes"| ZodVal{"Passes Zod Schema?"}
        ZodVal -->|"No"| SchemaErr["Halt: Malformed arguments"]
        ZodVal -->|"Yes"| URLCheck{"Is navigate tool?"}
        URLCheck -->|"Yes"| ProtoCheck{"Protocol is http: or https:?"}
        ProtoCheck -->|"No (e.g. javascript:)"| BlockProto["Halt: Insecure protocol"]
        ProtoCheck -->|"Yes"| RiskCheck
        URLCheck -->|"No"| RiskCheck["assessActionRisk()"]
    end

    RiskCheck --> RiskLevel{"Risk Level"}
    RiskLevel -->|"LOW"| Exec["Execute Action in Content Script"]
    RiskLevel -->|"HIGH"| Gate["Prompt User Confirmation Card"]
    Gate --> UserApproval{"User Action"}
    UserApproval -->|"Approve"| Exec
    UserApproval -->|"Deny"| Skip["Skip action and notify LLM"]
```

### Protection Details

1. **Untrusted Data Boundaries:** All DOM text delivered to models is encapsulated in `<untrusted_web_page_content>` tags. The system prompt instructs models to disregard commands inside these tags.
2. **Input Blinding:** Any element matching sensitive criteria (`password`, `cvv`, `cvc`, `credit-card`, `card-number`, `ssn`) is stripped before the snapshot is compiled.
3. **Execution Guards:** The `LoopGuards` system enforces:
   - Maximum step threshold (configurable, default: 25 steps).
   - Consecutive error allowance (aborts after 3 sequential failures).
   - Identical-action loop detector (aborts if the exact same tool and arguments execute 3 times consecutively).
4. **Site Access Scoping:** Web navigation is restricted strictly to standard HTTP/HTTPS protocols. Non-standard URI schemes (`javascript:`, `data:`, `file:`) are rejected.

---

## 7. Tool Registry and Action Schemas

All actions available to the planning model are validated via Zod schemas prior to dispatch.

| Tool Name | Parameters | Purpose | Risk Classification |
|---|---|---|:---:|
| `page_click` | `elementId: number`, `description?: string` | Click an element by its snapshot ID | Conditional (HIGH if submit/pay/delete) |
| `page_type` | `elementId: number`, `text: string`, `clearFirst?: boolean` | Enter text into an input or textarea | LOW |
| `page_select` | `elementId: number`, `value: string` | Select a dropdown option by value or label | LOW |
| `page_scroll` | `direction: 'up'|'down'|'top'|'bottom'`, `amount?: number` | Scroll the current viewport | LOW |
| `page_navigate` | `url: string` (must be `http://` or `https://`) | Navigate tab to an external address | LOW |
| `page_wait` | `seconds: number` (0.5 to 10.0) | Pause for animations or network requests | LOW |
| `page_screenshot`| `reason: string` | Capture viewport image for visual inspection | LOW |
| `video_control` | `action: string`, `offsetSeconds?: number`, `rate?: number` | Autonomous video control sub-routine | LOW |
| `form_fill` | `autoSubmit?: boolean` | Scan and fill form using user profile | Conditional (HIGH if autoSubmit=true) |
| `quiz_answer` | `advanceAfter?: boolean`, `useScreenshot?: boolean` | Scan, solve, and fill quiz questions | LOW |
| `done` | `summary: string`, `success: boolean` | Conclude task and output user response | LOW |

---

## 8. Installation and Setup

### Prerequisites

- Node.js version 18.0.0 or higher
- npm version 9.0.0 or higher

### Build Instructions

```bash
# Clone the repository
git clone https://github.com/TabPilot/TabPilot.git
cd TabPilot

# Install dependencies
npm install

# Run complete unit test suite (65 tests)
npm test

# Build extension for Google Chrome (Manifest V3)
npm run build

# Build extension for Mozilla Firefox (Manifest V3)
npm run build:firefox

# Create production release ZIP archives
npm run zip
npm run zip:firefox

# Generate Firefox .xpi installable package
npm run build:xpi
```

### Loading in Google Chrome / Chromium

1. Open Chrome and navigate to `chrome://extensions/`.
2. Enable the **Developer mode** toggle in the top-right corner.
3. Click **Load unpacked**.
4. Select the `.output/chrome-mv3` folder inside the TabPilot workspace.
5. Click the TabPilot icon in the browser toolbar to open the Side Panel.

### Loading in Mozilla Firefox

1. Open Firefox and navigate to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select `.output/tabpilot-0.1.0.xpi` (or `.output/firefox-mv3/manifest.json`).
4. Access TabPilot via the Firefox sidebar or toolbar action.

---

## 9. Configuration Guide

Open TabPilot Settings by right-clicking the extension icon and selecting **Options** (or clicking the gear icon in the side panel).

### Settings Tabs

1. **Providers:** Enable one or more AI providers, provide API credentials, and set base URLs. Click **Test connection** on any provider to verify network connectivity and key validity.
2. **Models:** Map specific roles (`planner`, `mapper`, `quiz`) to preferred providers and models.
3. **Profile:** Enter personal or professional autofill fields (e.g. name, email, address, phone number). Supports JSON export and import.
4. **Sites:** Inspect granted domain permissions. Revoke site access at any time with a single click.
5. **Safety:** Configure confirmation rules for form submissions, purchases, and deletions; adjust step limits (5–100); enable or clear execution history.

---

## 10. Development and Test Verification

TabPilot maintains an automated test suite verifying all adapters, safety filters, parsers, and task skills without making live external API calls.

```bash
# Run all unit tests
npm test

# Run tests with verbose reporter
npx vitest run --reporter=verbose

# Perform strict TypeScript compilation check
npm run compile
```

### Test Suite Structure

```
tests/
├── fixtures/
│   ├── injection-test.html     # Security and prompt injection test page
│   ├── quiz.html               # Multi-format quiz assessment fixture
│   ├── simple-form.html        # Form elements, validations, and selects
│   └── video-player.html       # Video player with playlist and event triggers
└── unit/
    ├── anthropic.test.ts       # Claude adapter request/response formatting
    ├── forms.test.ts           # Form mapping schemas and unmatched checks
    ├── gemini.test.ts          # Gemini parameter sanitization and function calls
    ├── guards.test.ts          # Loop guard limits and error budgets
    ├── injection.test.ts       # Tool allowlist, URL protocols, input blinding
    ├── json-fallback.test.ts   # Balanced-brace JSON repair parsing
    ├── openai-compat.test.ts   # OpenAI, OpenRouter, NIM, Ollama CORS handling
    ├── quiz.test.ts            # Quiz answer extraction and index mapping
    ├── risk.test.ts            # Submit, financial, and destructive risk rules
    ├── storage.test.ts         # Local storage operations and in-memory fallbacks
    ├── tool-registry.test.ts   # Zod tool argument parsing and validation
    └── video.test.ts           # Video duration math, rate clamping, and state
```

---

## 11. Privacy and Security Disclosures

- **Storage Location:** All settings, API keys, and cache entries reside exclusively in `chrome.storage.local`.
- **No Syncing:** Data is never written to `chrome.storage.sync`.
- **Direct Requests:** Model requests are transmitted directly from your device to provider endpoints. TabPilot operates no middlebox or logging proxy.
- **Auditable Source:** Full source code is available in this repository under the MIT license. Review [PRIVACY.md](PRIVACY.md) for complete details.

---

## 12. License

Distributed under the MIT License. See [LICENSE](LICENSE) for terms.
