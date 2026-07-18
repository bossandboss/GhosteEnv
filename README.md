# 👻 GhostEnv

> **Secure your development secrets inside your native OS Keychain without ever polluting your source code or exposing secrets on Git.**

[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)
[![Git Pre-commit](https://img.shields.io/badge/Git-Pre--commit-orange.svg)](https://git-scm.com/)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

GhostEnv is a revolutionary, polyglot, and 100% language-agnostic tool designed to completely eradicate accidental API key and authentication secret leaks on GitHub. 

Moving away from obsolete background auto-rewriting and language-specific bootstrap injections (like `node -r`), GhostEnv introduces an **Interactive CLI Terminal UX Flow** during Git pre-commits and a **Universal Transient Environment Wrapper** (`ghostenv run`).

---

## 🚀 Key Features

### 1. Interactive Git Pre-Commit Hook
No more silent, background file rewrites. When GhostEnv's AST and regex scanner detects secrets in staged files (`git diff --cached`):
*   **Instant Terminal Interaction**: The commit pauses and displays an interactive CLI prompt directly in your console.
*   **Visual Confirmation (Simulated Git Diff)**: If you select Option `[1]` to secure your keys, GhostEnv simulates and displays the exact code changes via a clean, colorized terminal `git diff` representation.
*   **Final `[Y/n]` Confirmation**: Your files are modified and re-staged (`git add`) only after you give explicit validation.

### 2. Universal Command Execution Wrapper (`ghostenv run`)
GhostEnv eliminates the need for language-specific runtime hooks or custom library imports:
*   **100% Language-Agnostic**: Works with any language, framework, or process runner.
    ```bash
    ghostenv run -- npm start
    ghostenv run -- python main.py
    ghostenv run -- docker-compose up
    ```
*   **In-Memory Enriched Injections**: Right before your target application starts, the wrapper extracts the project's secrets from your OS native credentials manager (macOS Keychain, Windows Credential Manager, Linux Secret Service) and injects them strictly into the transient process memory environment variables ($ENV).
*   **Zero Local Disk Footprint**: Credentials never touch local storage, and they completely evaporate from memory as soon as the child process exits.

### 3. Premium Performance & Logging
*   Ultra-fast execution path (**<300ms** before displaying the terminal interactive prompt).
*   Premium terminal layouts featuring intuitive emojis, clean spacing, and readable status indicators.
*   Full backward compatibility with native operating system keychains.

---

## 🛠️ Architecture Workflow

```
[ Unsecured Code with Raw Keys ] ──> git commit
                                           │
                                           ▼
                            [ GhostEnv Pre-Commit Hook ]
                                           │
                            🚨 Secrets Detected?
                            /                  \
                          YES                  NO
                          /                      \
             [ Interactive CLI Prompt ]       [ Commit Approved ]
                1. Secure & Refactor
                2. Ignore / Bypass
                3. Abort Commit
                          │
                          ▼ (Option 1)
             [ Simulated Git Diff Preview ]
                          │
                  Confirm [Y/n]
                          │
                          ▼
           🔐 Stored in Native OS Keychain
           📝 Replaced with process.env references
           📥 Re-staged automatically (`git add`)
                          │
                          ▼
                  [ Commit Allowed ]
```

---

## 📦 Installation & Setup

1. Install project dependencies:
   ```bash
   npm install
   ```

2. Initialize the Git pre-commit hook and setup the local environment:
   ```bash
   npx tsx src/ghostenv-cli.ts init
   ```

---

## 💡 CLI Usage Guide

### Inspect OS Keychain Storage
To list all secured credentials stored securely for the current project namespace:
```bash
npx tsx src/ghostenv-cli.ts keychain
```

### Run a Security Scan Manually
Scan currently staged files for secrets without performing automatic refactoring or launching terminal prompts:
```bash
npx tsx src/ghostenv-cli.ts scan
```

### Run with Secured In-Memory Environment
Execute your app seamlessly using the universal wrapper to automatically inject OS Keychain credentials at runtime:
```bash
npx tsx src/ghostenv-cli.ts run -- node index.js
```

---

## 🛡️ Refactoring Code Example

**Before GhostEnv (Vulnerable code ready to be leaked):**
```javascript
// src/index.js
const openai = new OpenAI({
  apiKey: "sk-proj-493u2h9a83j11964147us-east1-run-app-secret-key-prod"
});
```

**After GhostEnv Pre-Commit Interception:**
1. The plaintext secret is moved securely into your OS local Keychain.
2. The code file on disk is clean and automatically refactored:
```javascript
// src/index.js
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});
```
3. Running your app with `ghostenv run -- node index.js` injects the key into memory dynamically!

---

## ⚖️ License

Distributed under the **Apache License 2.0**. See the [`LICENSE`](LICENSE) file for the full terms and the [`NOTICE`](NOTICE) file for copyright attribution.

The Apache 2.0 license adds an explicit patent grant and trademark clause on top of a permissive core, giving both you and your users protection against patent litigation.
