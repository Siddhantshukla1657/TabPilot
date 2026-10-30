# Privacy Policy for TabPilot

**Last Updated:** October 2026

TabPilot is an open-source, local-first browser extension designed to help you interact with web pages using your own Large Language Model (LLM) API keys. Privacy and data security are core design principles of TabPilot.

---

## 1. Zero Telemetry & No Remote Servers
- **No Third-Party Analytics:** TabPilot does not collect, log, or transmit any analytics, tracking data, or diagnostic metrics to any third-party analytics services.
- **No TabPilot Backend:** TabPilot has no dedicated backend server. All extension code runs entirely inside your browser sandbox.

## 2. API Keys & Authentication
- **Local Storage Only:** All API credentials (e.g. OpenAI, Anthropic, OpenRouter, NVIDIA NIM, Google Gemini, Ollama) are stored strictly in `chrome.storage.local` (or Firefox equivalent) on your local machine.
- **Never Synced:** Credentials are never written to `chrome.storage.sync` or synced across devices via cloud accounts.
- **Direct Communication:** When communicating with AI models, your browser connects directly from your machine to the official API endpoint of your selected provider (or `localhost` for Ollama).

## 3. Web Page Content & Blinding
- **On-Demand Snapshots:** Page snapshots are constructed in memory only when you trigger a command.
- **Sensitive Field Blinding:** Password inputs, CVV codes, credit card numbers, and fields with sensitive autocomplete attributes are strictly excluded and blinded from the page snapshot before being presented to the model.
- **Untrusted Content Framing:** All webpage text is wrapped in `<untrusted_web_page_content>` enclosures to protect against prompt injection and cross-site exfiltration attacks.

## 4. Confirmation Checkpoints
- Irreversible actions—including form submissions, financial transactions/checkout buttons, and account deletion—require explicit user confirmation through an on-screen approval card before execution.

## 5. Execution History
- Task execution logs are disabled by default. If enabled in Settings → Safety, logs are retained locally on your computer with a strict size limit and can be wiped at any time with a single click.

## 6. Open Source
TabPilot's source code is public and auditable. You can inspect all data handling, network calls, and storage operations in the repository.

---
For questions or security disclosures, please open an issue on the GitHub repository.

