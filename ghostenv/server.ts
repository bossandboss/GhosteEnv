import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { SecureKeychain, CodeRefactorer, DetectedSecret } from "./src/ghostenv-core.js";

// Keep a simple in-memory stage set
let stagedFiles = new Set<string>([
  "/virtual-repo/src/openai-client.ts",
  "/virtual-repo/src/index.js"
]);
let isGhostEnvInitialized = false;

// Store original copies to support easy resetting
const ORIGINAL_FILES: Record<string, string> = {
  "/virtual-repo/src/openai-client.ts": `import OpenAI from "openai";

// Initializing the OpenAI SDK client.
// WARNING: Do not share or commit this file with raw secret API keys.
export const openai = new OpenAI({
  apiKey: "sk-proj-PROJ123456789abcdeFGHIJklmnopqrstuvwxyz123456789ABCDEF",
  organization: "org-test123",
});

export async function runQuery() {
  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: "Say Hello World!" }],
  });
  console.log("Result:", completion.choices[0].message.content);
}
`,
  "/virtual-repo/src/index.js": `// Basic service file with hardcoded OpenRouter secret key
const express = require('express');
const app = express();
const PORT = process.env.PORT || 8080;

const openRouterKey = "sk-or-v1-OPEN_ROUTER_SECRET_KEY_1234567890abcdefghijklmnopqrstuvwxyz";

console.log("Starting GhostEnv simulation server...");
console.log("Connecting using OpenRouter Key length:", openRouterKey.length);

app.get('/', (req, res) => {
  res.send('Server running securely.');
});

app.listen(PORT, () => {
  console.log(\`Service active on port \${PORT}\`);
});
`,
  "/virtual-repo/README.md": `# 👻 GhostEnv Virtual Workspace

Welcome to your sandboxed mock Git repository.

## Simulation Files
- \`/virtual-repo/src/openai-client.ts\`: Hardcoded OpenAI project-level API key (\`sk-proj-...\`).
- \`/virtual-repo/src/index.js\`: Hardcoded OpenRouter API key (\`sk-or-v1-...\`).

## Instructions
1. Run \`ghostenv init\` in the terminal to initialize the pre-commit hook.
2. Stage modified files containing raw secrets.
3. Simulate \`git commit\` to trigger the pre-commit hook.
4. Watch GhostEnv's AST parse, extract, keychain-save, and refactor the code seamlessly!
`
};

async function startServer() {
  const app = express();
  app.use(express.json());

  const PORT = 3000;
  const PROJECT_NAME = "demo-project";
  const keychain = new SecureKeychain();

  // Helper to ensure files exist at start or are reset
  function ensureOriginalFiles() {
    Object.entries(ORIGINAL_FILES).forEach(([filePath, content]) => {
      const fullPath = path.join(process.cwd(), filePath);
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      // Only write if doesn't exist to prevent wiping user edits across restarts
      if (!fs.existsSync(fullPath)) {
        fs.writeFileSync(fullPath, content, "utf8");
      }
    });
  }
  ensureOriginalFiles();

  // ==========================================
  // API ROUTES
  // ==========================================

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", initialized: isGhostEnvInitialized });
  });

  // Get files in virtual workspace
  app.get("/api/files", (req, res) => {
    const filePaths = [
      "/virtual-repo/src/openai-client.ts",
      "/virtual-repo/src/index.js",
      "/virtual-repo/README.md"
    ];

    const files = filePaths.map((fp) => {
      const fullPath = path.join(process.cwd(), fp);
      let content = "";
      if (fs.existsSync(fullPath)) {
        content = fs.readFileSync(fullPath, "utf8");
      } else if (ORIGINAL_FILES[fp]) {
        content = ORIGINAL_FILES[fp];
        fs.writeFileSync(fullPath, content, "utf8");
      }

      const secrets = CodeRefactorer.scanCode(content, fp);

      return {
        path: fp,
        name: path.basename(fp),
        content,
        staged: stagedFiles.has(fp),
        secrets: secrets.map(s => ({
          line: s.line,
          column: s.column,
          variableName: s.variableName,
          provider: s.provider,
          suggestedEnvName: s.suggestedEnvName,
          start: s.start,
          end: s.end
        }))
      };
    });

    res.json({ files, isGhostEnvInitialized });
  });

  // Save file content
  app.post("/api/files/save", (req, res) => {
    const { filePath, content } = req.body;
    if (!ORIGINAL_FILES[filePath]) {
      return res.status(400).json({ error: "Invalid virtual file path" });
    }

    const fullPath = path.join(process.cwd(), filePath);
    fs.writeFileSync(fullPath, content, "utf8");

    // Automatically stage edited file
    stagedFiles.add(filePath);

    res.json({ success: true, staged: true });
  });

  // Toggle stage file
  app.post("/api/files/stage", (req, res) => {
    const { filePath, staged } = req.body;
    if (staged) {
      stagedFiles.add(filePath);
    } else {
      stagedFiles.delete(filePath);
    }
    res.json({ success: true, staged: stagedFiles.has(filePath) });
  });

  // Init GhostEnv CLI
  app.post("/api/ghostenv/init", (req, res) => {
    isGhostEnvInitialized = true;
    
    // Create pre-commit script file in virtual-repo
    const hookDir = path.join(process.cwd(), "/virtual-repo/.git/hooks");
    if (!fs.existsSync(hookDir)) {
      fs.mkdirSync(hookDir, { recursive: true });
    }
    const hookPath = path.join(hookDir, "pre-commit");
    const hookContent = `#!/bin/sh
# 👻 GhostEnv Pre-Commit Hook (MVP)
echo "🔒 Running GhostEnv AST Scan..."
npx ghostenv-cli scan --pre-commit
`;
    fs.writeFileSync(hookPath, hookContent, { mode: 0o755 });

    const logs = [
      "✨ GhostEnv CLI Initializing in project [demo-project]...",
      "⚙️ Checking environment capabilities...",
      "🔗 Hooking into Git pre-commit lifecycle...",
      "💾 Created: .git/hooks/pre-commit",
      "🔒 Initialized secure hardware fallback credentials keychain.",
      "🚀 GhostEnv is now fully active! Try editing a file or staging a secret."
    ];

    res.json({ success: true, logs });
  });

  // Reset workspace
  app.post("/api/ghostenv/reset", (req, res) => {
    isGhostEnvInitialized = false;
    keychain.clear();
    stagedFiles = new Set<string>([
      "/virtual-repo/src/openai-client.ts",
      "/virtual-repo/src/index.js"
    ]);

    // Re-write originals
    Object.entries(ORIGINAL_FILES).forEach(([filePath, content]) => {
      const fullPath = path.join(process.cwd(), filePath);
      fs.writeFileSync(fullPath, content, "utf8");
    });

    // Remove pre-commit file
    const hookPath = path.join(process.cwd(), "/virtual-repo/.git/hooks/pre-commit");
    if (fs.existsSync(hookPath)) {
      try {
        fs.unlinkSync(hookPath);
      } catch {}
    }

    res.json({ success: true });
  });

  // Get Keychain details
  app.get("/api/keychain", (req, res) => {
    const serviceName = `ghostenv:${PROJECT_NAME}`;
    const accounts = keychain.listAccounts(serviceName);
    const items = accounts.map((acc) => {
      const val = keychain.getPassword(serviceName, acc) || "";
      // Obfuscate secret for visual feedback
      const obfuscated = val.slice(0, 8) + "•".repeat(Math.max(10, val.length - 12)) + val.slice(-4);
      return {
        account: acc,
        obfuscatedValue: obfuscated,
        realValue: val
      };
    });
    res.json({ items });
  });

  // Delete secret
  app.post("/api/keychain/delete", (req, res) => {
    const { account } = req.body;
    const serviceName = `ghostenv:${PROJECT_NAME}`;
    const success = keychain.deletePassword(serviceName, account);
    res.json({ success });
  });

  // Manually add secret to keychain
  app.post("/api/keychain/add", (req, res) => {
    const { account, value } = req.body;
    const serviceName = `ghostenv:${PROJECT_NAME}`;
    keychain.setPassword(serviceName, account, value);
    res.json({ success: true });
  });

  // Run GhostEnv AST Scan
  app.post("/api/ghostenv/scan", (req, res) => {
    const results: any[] = [];
    stagedFiles.forEach((fp) => {
      const fullPath = path.join(process.cwd(), fp);
      if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, "utf8");
        const scan = CodeRefactorer.scanCode(content, fp);
        if (scan.length > 0) {
          results.push({
            filePath: fp,
            secretsCount: scan.length,
            secrets: scan.map(s => ({
              line: s.line,
              column: s.column,
              variableName: s.variableName,
              suggestedEnvName: s.suggestedEnvName,
              provider: s.provider
            }))
          });
        }
      }
    });
    res.json({ results });
  });

  // Simulate Git Commit trigger
  app.post("/api/ghostenv/commit", (req, res) => {
    const logs: string[] = [];
    const executionStart = Date.now();

    logs.push("🚀 Git: commit initiated. Triggering pre-commit hooks...");
    logs.push("🔒 Running GhostEnv Git pre-commit security check...");

    if (!isGhostEnvInitialized) {
      logs.push("⚠️ GhostEnv is not initialized in this project. Pre-commit hook bypassed!");
      logs.push("✅ Git: Commit completed successfully (without zero-file safeguards).");
      return res.json({ success: true, logs, interactiveNeeded: false, filesUpdated: 0, executionTimeMs: Date.now() - executionStart });
    }

    if (stagedFiles.size === 0) {
      logs.push("ℹ️ No files are currently staged for Git commit.");
      logs.push("✅ Git: Nothing to commit.");
      return res.json({ success: true, logs, interactiveNeeded: false, filesUpdated: 0, executionTimeMs: Date.now() - executionStart });
    }

    // Scan for secrets
    const filesWithSecrets: any[] = [];
    let totalSecrets = 0;

    stagedFiles.forEach((filePath) => {
      const fullPath = path.join(process.cwd(), filePath);
      if (!fs.existsSync(fullPath)) return;

      const content = fs.readFileSync(fullPath, "utf8");
      const secrets = CodeRefactorer.scanCode(content, filePath);
      if (secrets.length > 0) {
        filesWithSecrets.push({
          filePath,
          secrets: secrets.map(s => ({
            line: s.line,
            column: s.column,
            variableName: s.variableName,
            provider: s.provider,
            secretValue: s.secretValue,
            suggestedEnvName: s.suggestedEnvName,
            start: s.start,
            end: s.end
          }))
        });
        totalSecrets += secrets.length;
      }
    });

    if (totalSecrets > 0) {
      logs.push(`⚠️ GhostEnv: Detected ${totalSecrets} raw API keys/secrets in staged files!`);
      filesWithSecrets.forEach((item) => {
        logs.push(`📂 Staged File: ${item.filePath}`);
        item.secrets.forEach((s: any) => {
          logs.push(`   🚨 Found raw secret: [Line ${s.line}] Assigned to: "${s.variableName}"`);
        });
      });

      return res.json({
        success: true,
        interactiveNeeded: true,
        filesWithSecrets,
        totalSecrets,
        logs
      });
    }

    // If clean, complete commit
    logs.push("✅ Pre-commit check clean. Zero secrets exposed.");
    logs.push("✅ Git: Pre-commit hook completed cleanly. Proceeding to create commit...");
    
    // Automatically unstage files after commit
    stagedFiles.clear();

    res.json({
      success: true,
      interactiveNeeded: false,
      logs,
      filesUpdated: 0,
      executionTimeMs: Date.now() - executionStart
    });
  });

  // Apply code refactoring and move secrets to keychain
  app.post("/api/ghostenv/apply-refactor", (req, res) => {
    const { filesWithSecrets } = req.body;
    const logs: string[] = [];
    const executionStart = Date.now();
    let secretsExtracted = 0;
    let filesRefactored = 0;
    const updatedFiles: Record<string, string> = {};

    logs.push("⚡ Initiating Abstract Syntax Tree (AST) node replacement...");
    const serviceName = `ghostenv:${PROJECT_NAME}`;

    if (filesWithSecrets && Array.isArray(filesWithSecrets)) {
      filesWithSecrets.forEach((item: any) => {
        const fullPath = path.join(process.cwd(), item.filePath);
        if (!fs.existsSync(fullPath)) return;

        const content = fs.readFileSync(fullPath, "utf8");
        
        logs.push(`📂 Shielding file: ${item.filePath}`);
        // Save to keychain
        item.secrets.forEach((s: any) => {
          logs.push(`   🔐 Moving key to local keychain [${s.suggestedEnvName}]`);
          keychain.setPassword(serviceName, s.suggestedEnvName, s.secretValue);
          secretsExtracted++;
        });

        // Refactor code
        const refactoredContent = CodeRefactorer.refactorCode(content, item.secrets);
        fs.writeFileSync(fullPath, refactoredContent, "utf8");
        filesRefactored++;
        updatedFiles[item.filePath] = refactoredContent;
        logs.push(`   ✨ Code refactored: replaced secrets with process.env references.`);
      });
    }

    const executionTimeMs = Date.now() - executionStart;

    logs.push("\n=======================================================");
    logs.push("🔒 GhostEnv secured your secrets inside your OS Keychain and cleaned your code seamlessly!");
    logs.push("📊 Stats:");
    logs.push(`   • Secrets secured: ${secretsExtracted}`);
    logs.push(`   • Files refactored & re-staged: ${filesRefactored}`);
    logs.push(`   • Hook execution time: ${executionTimeMs}ms`);
    logs.push("=======================================================");
    logs.push("✅ Git: Pre-commit hook completed cleanly. Proceeding to create commit...");

    // Clear staged files after successful commit simulation
    stagedFiles.clear();

    res.json({
      success: true,
      logs,
      filesUpdated: filesRefactored,
      updatedFiles
    });
  });

  // Bypass GhostEnv warnings and commit raw files
  app.post("/api/ghostenv/bypass-commit", (req, res) => {
    const logs: string[] = [];
    logs.push("⚠️ Warning: Bypassing GhostEnv security shield. Secrets will be committed in plain text!");
    logs.push("✅ Git: Pre-commit hook completed with warning. Proceeding to create commit...");
    logs.push("✅ Git: Commit completed successfully (without zero-file safeguards).");
    
    stagedFiles.clear();
    res.json({ success: true, logs });
  });

  // Run the virtual workspace code simulation
  app.post("/api/ghostenv/run", (req, res) => {
    const { filePath } = req.body;
    if (!filePath) {
      return res.status(400).json({ error: "No file selected to run" });
    }

    const fullPath = path.join(process.cwd(), filePath);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: "File not found" });
    }

    const content = fs.readFileSync(fullPath, "utf8");
    const output: string[] = [];
    const executionStart = Date.now();

    output.push(`$ ghostenv run -- node .${filePath}`);
    output.push(`🚀 [GhostEnv] Resolving secure credentials for project namespace: ghostenv:${PROJECT_NAME}`);

    // Load secrets from keychain to emulate wrapper injection
    const serviceName = `ghostenv:${PROJECT_NAME}`;
    const accounts = keychain.listAccounts(serviceName);
    const injectedVars: string[] = [];

    accounts.forEach((acc) => {
      const val = keychain.getPassword(serviceName, acc);
      if (val) {
        process.env[acc] = val;
        injectedVars.push(acc);
      }
    });

    if (injectedVars.length > 0) {
      output.push(`🔒 Loaded and injected ${injectedVars.length} dynamic credentials strictly in-memory ($ENV):`);
      injectedVars.forEach(v => output.push(`   🔑 process.env.${v} = "${process.env[v]?.slice(0, 8)}••••••••"`));
    } else {
      output.push(`ℹ️ No credentials found in Keychain for ${serviceName}. Runtime environment remains unchanged.`);
    }

    output.push(`⚡ Spawning original process: node .${filePath}`);
    output.push(`\n--- Execution Output ---`);

    try {
      // Simulate running of openai-client.ts or index.js
      if (filePath.endsWith("openai-client.ts")) {
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
          output.push(`Error: OpenAI API key is undefined (process.env.OPENAI_API_KEY is missing!)`);
        } else {
          output.push(`[OpenAI SDK] Initialized Client using API Key: "${apiKey.slice(0, 12)}..."`);
          output.push(`[OpenAI SDK] Dispatching simulated chat completions request to model: gpt-4o`);
          output.push(`[OpenAI SDK] Received 200 OK Response!`);
          output.push(`Result: "Hello there! I am OpenAI's Assistant, authenticated securely from your OS Keychain with Zero-Files!"`);
        }
      } else if (filePath.endsWith("index.js")) {
        const routerKey = process.env.OPENAI_OPEN_ROUTER_KEY || process.env.OPEN_ROUTER_KEY || process.env.OPENROUTERKEY;
        // Search all keychain accounts for matching router key fallback
        let resolvedKey = routerKey;
        if (!resolvedKey) {
          const matchAcc = accounts.find(a => a.toLowerCase().includes("router"));
          if (matchAcc) resolvedKey = keychain.getPassword(serviceName, matchAcc) || undefined;
        }

        if (!resolvedKey) {
          output.push(`Error: OpenRouter API key is undefined (process.env.OPEN_ROUTER_KEY is missing!)`);
        } else {
          output.push(`Starting GhostEnv simulation server...`);
          output.push(`Connecting using OpenRouter Key length: ${resolvedKey.length}`);
          output.push(`Service active on port 8080`);
          output.push(`[Server Logs] Incoming request to GET /`);
          output.push(`[Server Logs] 200 OK - 'Server running securely.'`);
        }
      } else {
        output.push(`File executed successfully. Content length: ${content.length} characters.`);
      }
    } catch (e: any) {
      output.push(`Execution crashed: ${e.message}`);
    }

    const duration = Date.now() - executionStart;
    output.push(`\n--- Finished in ${duration}ms ---`);

    res.json({ output });
  });

  // ==========================================
  // VITE DEV SERVER MIDDLEWARE
  // ==========================================
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GhostEnv dev server active on port ${PORT}`);
  });
}

startServer();
