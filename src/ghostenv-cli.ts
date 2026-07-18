#!/usr/bin/env tsx
import { execSync, spawn } from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as readline from "readline";
import { fileURLToPath } from "url";
import { SecureKeychain, CodeRefactorer } from "./ghostenv-core.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_NAME = path.basename(process.cwd());
const keychain = new SecureKeychain();

function printBanner() {
  console.log("\x1b[35m%s\x1b[0m", `
   👻  GhostEnv CLI v1.0.0-MVP
   Zero-File Security Engine for local Git hooks
  `);
}

function handleInit() {
  printBanner();
  console.log("⚡ Initializing GhostEnv in this repository...");
  
  const gitDir = path.join(process.cwd(), ".git");
  if (!fs.existsSync(gitDir)) {
    console.log("❌ Error: No .git directory found! Please run 'git init' first.");
    process.exit(1);
  }

  const hooksDir = path.join(gitDir, "hooks");
  if (!fs.existsSync(hooksDir)) {
    fs.mkdirSync(hooksDir, { recursive: true });
  }

  const hookPath = path.join(hooksDir, "pre-commit");
  
  // Script content for the Git pre-commit hook
  const hookContent = `#!/usr/bin/env bash
# 👻 GhostEnv Pre-Commit Hook
# Automatically secure hardcoded credentials via AST refactoring before committing.

# Resolve CLI path
npx tsx "${path.resolve(__filename)}" pre-commit
`;

  fs.writeFileSync(hookPath, hookContent, { mode: 0o755 });
  console.log("✅ Created pre-commit hook: .git/hooks/pre-commit");
  console.log("🔒 Local secure credentials store initialized.");
  console.log("\n\x1b[32m%s\x1b[0m", "✨ GhostEnv successfully initialized! Live code shielding is now ACTIVE.");
}

function getStagedFiles(): string[] {
  try {
    const stdout = execSync("git diff --cached --name-only", { encoding: "utf8" });
    return stdout
      .split("\n")
      .map(f => f.trim())
      .filter(f => f.length > 0 && /\.(js|ts|jsx|tsx)$/.test(f));
  } catch (e) {
    console.log("⚠️ Git staging query failed. Are you in a Git repository?");
    return [];
  }
}

function handleScan(isPreCommit = false) {
  if (!isPreCommit) printBanner();
  
  const files = getStagedFiles();
  if (files.length === 0) {
    console.log("ℹ️ No staged JS/TS files found in Git staging area.");
    return;
  }

  let totalSecrets = 0;
  for (const file of files) {
    const fullPath = path.join(process.cwd(), file);
    if (!fs.existsSync(fullPath)) continue;

    const content = fs.readFileSync(fullPath, "utf8");
    const secrets = CodeRefactorer.scanCode(content, file);
    
    if (secrets.length > 0) {
      console.log(`\n📂 Staged File: \x1b[33m${file}\x1b[0m`);
      secrets.forEach(s => {
        console.log(`   🚨 Found raw secret: [Line ${s.line}] Assigned to: "${s.variableName}"`);
        totalSecrets++;
      });
    }
  }

  if (totalSecrets === 0) {
    console.log("✅ Scan completed. No secrets detected in staged files!");
  }
}

function askQuestion(query: string): Promise<string> {
  return new Promise((resolve) => {
    let inputSource: NodeJS.ReadableStream = process.stdin;
    let outputSource: NodeJS.WritableStream = process.stdout;
    try {
      if (process.platform !== "win32" && fs.existsSync("/dev/tty")) {
        inputSource = fs.createReadStream("/dev/tty");
        outputSource = fs.createWriteStream("/dev/tty");
      } else if (process.platform === "win32") {
        inputSource = fs.createReadStream("CONIN$");
        outputSource = fs.createWriteStream("CONOUT$");
      }
    } catch (e) {
      // Fallback
    }
    const rl = readline.createInterface({
      input: inputSource,
      output: outputSource,
    });
    rl.question(query, (answer) => {
      rl.close();
      if (inputSource !== process.stdin) {
        (inputSource as any).close?.();
      }
      resolve(answer.trim());
    });
  });
}

async function handlePreCommit() {
  printBanner();
  console.log("🔒 Running GhostEnv Git pre-commit security check...");
  
  const files = getStagedFiles();
  if (files.length === 0) {
    console.log("✅ No staged files require shielding. Proceeding with commit.");
    return;
  }

  let totalSecrets = 0;
  const filesWithSecrets: { file: string; secrets: any[]; content: string }[] = [];

  for (const file of files) {
    const fullPath = path.join(process.cwd(), file);
    if (!fs.existsSync(fullPath)) continue;

    const content = fs.readFileSync(fullPath, "utf8");
    const secrets = CodeRefactorer.scanCode(content, file);

    if (secrets.length > 0) {
      filesWithSecrets.push({ file, secrets, content });
      totalSecrets += secrets.length;
    }
  }

  if (totalSecrets === 0) {
    console.log("✅ Pre-commit check clean. Zero secrets exposed.");
    return;
  }

  console.log(`\x1b[33m⚠️ GhostEnv: Detected ${totalSecrets} raw API keys/secrets in staged files!\x1b[0m`);
  
  for (const item of filesWithSecrets) {
    console.log(`\n📂 Staged File: \x1b[33m${item.file}\x1b[0m`);
    item.secrets.forEach(s => {
      console.log(`   🚨 Found raw secret: [Line ${s.line}] Assigned to: "${s.variableName}"`);
    });
  }

  console.log("\n=======================================================");
  console.log("Please select an action:");
  console.log("\x1b[36m[1] Secure Key to OS Keychain & Refactor Code on disk with process.env (Highly Recommended)\x1b[0m");
  console.log("\x1b[33m[2] Ignore / Bypass (Dangerous - potential secret leakage to repository)\x1b[0m");
  console.log("\x1b[31m[3] Abort Commit\x1b[0m");
  console.log("=======================================================");

  const choice = await askQuestion("\nSelection [1-3]: ");

  if (choice === "1") {
    // Generate unified visual diff representation
    console.log("\n\x1b[35m--- Simulated Git Diff --- \x1b[0m");
    for (const item of filesWithSecrets) {
      const lines = item.content.split("\n");
      console.log(`\x1b[36mdiff --git a/${item.file} b/${item.file}\x1b[0m`);
      console.log(`\x1b[36m--- a/${item.file}\x1b[0m`);
      console.log(`\x1b[36m+++ b/${item.file}\x1b[0m`);
      
      item.secrets.forEach(s => {
        const originalLine = lines[s.line - 1] || "";
        const replacement = `process.env.${s.suggestedEnvName}`;
        const refactoredLine = originalLine.replace(s.secretValue, replacement);
        
        console.log(`\x1b[36m@@ -${s.line},1 +${s.line},1 @@\x1b[0m`);
        console.log(`\x1b[31m- ${originalLine}\x1b[0m`);
        console.log(`\x1b[32m+ ${refactoredLine}\x1b[0m`);
      });
    }
    console.log("\x1b[35m--------------------------\x1b[0m\n");

    const confirm = await askQuestion("Confirm apply changes and re-stage? [Y/n]: ");
    if (confirm.toLowerCase() === "n") {
      console.log("❌ Refactoring cancelled. Commit aborted.");
      process.exit(1);
    }

    const executionStart = Date.now();
    let totalSecured = 0;
    let filesUpdated = 0;

    for (const item of filesWithSecrets) {
      const fullPath = path.join(process.cwd(), item.file);
      const serviceName = `ghostenv:${PROJECT_NAME}`;
      
      item.secrets.forEach(s => {
        keychain.setPassword(serviceName, s.suggestedEnvName, s.secretValue);
        totalSecured++;
      });

      const refactored = CodeRefactorer.refactorCode(item.content, item.secrets);
      fs.writeFileSync(fullPath, refactored, "utf8");

      try {
        execSync(`git add "${item.file}"`);
      } catch (e) {
        console.log(`⚠️ Warning: Failed to re-stage ${item.file}`);
      }
      filesUpdated++;
    }

    const duration = Date.now() - executionStart;
    console.log("\n=======================================================");
    console.log("\x1b[32m%s\x1b[0m", `🔒 GhostEnv secured your secrets inside your OS Keychain and cleaned your code seamlessly!`);
    console.log(`📊 Stats:`);
    console.log(`   • Secrets secured: ${totalSecured}`);
    console.log(`   • Files refactored & re-staged: ${filesUpdated}`);
    console.log(`   • Hook execution time: ${duration}ms`);
    console.log("=======================================================");
    process.exit(0);

  } else if (choice === "2") {
    console.log("\n\x1b[33m⚠️ Warning: Bypassing GhostEnv security shield. Secrets will be committed in plain text!\x1b[0m");
    process.exit(0);
  } else {
    console.log("\n❌ Commit aborted.");
    process.exit(1);
  }
}

async function handleRun() {
  printBanner();
  
  // ghostenv run -- [command]
  const runIdx = process.argv.indexOf("run");
  let commandArgs = process.argv.slice(runIdx + 1);
  if (commandArgs[0] === "--") {
    commandArgs = commandArgs.slice(1);
  }

  if (commandArgs.length === 0) {
    console.log("❌ Error: No command specified to run.");
    console.log("Usage: ghostenv run -- [command]");
    console.log("Example: ghostenv run -- npm start");
    process.exit(1);
  }

  const targetCommand = commandArgs[0];
  const targetArgs = commandArgs.slice(1);

  console.log(`🚀 [GhostEnv] Resolving secure credentials for project namespace: \x1b[35mghostenv:${PROJECT_NAME}\x1b[0m`);
  
  const serviceName = `ghostenv:${PROJECT_NAME}`;
  const accounts = keychain.listAccounts(serviceName);
  const secretsEnv: Record<string, string> = {};

  accounts.forEach((acc) => {
    const val = keychain.getPassword(serviceName, acc);
    if (val) {
      secretsEnv[acc] = val;
    }
  });

  if (accounts.length > 0) {
    console.log(`🔒 Loaded and injected \x1b[32m${accounts.length} dynamic credentials\x1b[0m strictly in-memory ($ENV):`);
    accounts.forEach((acc) => {
      console.log(`   🔑 process.env.${acc} = "${secretsEnv[acc].slice(0, 8)}••••••••"`);
    });
  } else {
    console.log(`ℹ️ No credentials found in Keychain for ${serviceName}. Runtime environment remains unchanged.`);
  }

  console.log(`⚡ Spawning original process: \x1b[36m${targetCommand} ${targetArgs.join(" ")}\x1b[0m\n`);

  const child = spawn(targetCommand, targetArgs, {
    stdio: "inherit",
    env: {
      ...process.env,
      ...secretsEnv
    },
    shell: true
  });

  process.on("SIGINT", () => child.kill("SIGINT"));
  process.on("SIGTERM", () => child.kill("SIGTERM"));

  child.on("close", (code) => {
    process.exit(code ?? 0);
  });

  child.on("error", (err) => {
    console.error(`❌ GhostEnv: Failed to start command "${targetCommand}":`, err.message);
    process.exit(1);
  });
}

function handleKeychain() {
  printBanner();
  console.log("🔑 Listing secured credentials in Keychain:");
  const serviceName = `ghostenv:${PROJECT_NAME}`;
  const accounts = keychain.listAccounts(serviceName);

  if (accounts.length === 0) {
    console.log("   (No secrets found in local keychain store for this project)");
    return;
  }

  accounts.forEach(acc => {
    const val = keychain.getPassword(serviceName, acc) || "";
    const masked = val.slice(0, 8) + "•".repeat(Math.max(5, val.length - 12)) + val.slice(-4);
    console.log(`   • \x1b[35m${acc}\x1b[0m: ${masked}`);
  });
}

function handleHelp() {
  printBanner();
  console.log(`
Usage: ghostenv <command>

Commands:
  init          Initialize Git pre-commit hook and secure keychain
  scan          Scan current staged files for secrets without refactoring
  pre-commit    Run the pre-commit hook logic (scans, secures, and refactors)
  run -- [cmd]  Execute any polyglot run command injecting keychain secrets directly in-memory
  keychain      List all secured credentials stored in the local Keychain
  help          Show this helper documentation
  `);
}

// Dispatching
async function main() {
  const command = process.argv[2] || "help";
  switch (command) {
    case "init":
      handleInit();
      break;
    case "scan":
      handleScan();
      break;
    case "pre-commit":
      await handlePreCommit();
      break;
    case "run":
      await handleRun();
      break;
    case "keychain":
      handleKeychain();
      break;
    case "help":
    default:
      handleHelp();
      break;
  }
}

main().catch((err) => {
  console.error("❌ Fatal error in GhostEnv CLI:", err);
  process.exit(1);
});
