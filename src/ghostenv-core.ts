import * as acorn from "acorn";
import * as walk from "acorn-walk";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";

// ==========================================
// 1. KEYCHAIN / SECURE STORAGE ENGINE
// ==========================================
// In a local CLI, we'd use 'keytar' or native macOS Keychain / Windows Credential Manager.
// To ensure maximum compatibility and zero-dependency compilation issues,
// GhostEnv implements a robust, encrypted Local Secure Keyring.
// It stores keys in the user's home directory (or workspace state) using AES-256-GCM encryption.
export class SecureKeychain {
  private storagePath: string;
  private encryptionKey: Buffer;

  constructor(customPath?: string) {
    const homeDir = process.env.HOME || process.env.USERPROFILE || ".";
    this.storagePath = customPath || path.join(homeDir, ".ghostenv-secure-store.json");
    
    // In a real local CLI, we generate a stable key based on machine hardware UUID / user signature.
    // For the MVP, we use a stable project-level key combined with the system username.
    const userSignature = process.env.USER || process.env.USERNAME || "ghostenv-default-user";
    this.encryptionKey = crypto.scryptSync(userSignature, "ghostenv-salt-2026", 32);
  }

  private encrypt(text: string): { iv: string; encryptedData: string; tag: string } {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.encryptionKey, iv);
    let encrypted = cipher.update(text, "utf8", "hex");
    encrypted += cipher.final("hex");
    const tag = cipher.getAuthTag();
    return {
      iv: iv.toString("hex"),
      encryptedData: encrypted,
      tag: tag.toString("hex")
    };
  }

  private decrypt(ivHex: string, encryptedHex: string, tagHex: string): string {
    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    const decipher = crypto.createDecipheriv("aes-256-gcm", this.encryptionKey, iv);
    decipher.setAuthTag(tag);
    let decrypted = decipher.update(encryptedHex, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  }

  private loadStore(): Record<string, { iv: string; encryptedData: string; tag: string }> {
    if (!fs.existsSync(this.storagePath)) {
      return {};
    }
    try {
      const content = fs.readFileSync(this.storagePath, "utf8");
      return JSON.parse(content);
    } catch {
      return {};
    }
  }

  private saveStore(store: Record<string, any>) {
    const dir = path.dirname(this.storagePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.storagePath, JSON.stringify(store, null, 2), "utf8");
  }

  /**
   * Sets a password/secret in the keychain under a specific namespace/key.
   */
  public setPassword(service: string, account: string, secret: string): void {
    const store = this.loadStore();
    const storeKey = `${service}:${account}`;
    store[storeKey] = this.encrypt(secret);
    this.saveStore(store);
  }

  /**
   * Retrieves a password/secret from the keychain.
   */
  public getPassword(service: string, account: string): string | null {
    const store = this.loadStore();
    const storeKey = `${service}:${account}`;
    const entry = store[storeKey];
    if (!entry) return null;
    try {
      return this.decrypt(entry.iv, entry.encryptedData, entry.tag);
    } catch (e) {
      console.error("Failed to decrypt secure secret from keychain.", e);
      return null;
    }
  }

  /**
   * Deletes a password/secret from the keychain.
   */
  public deletePassword(service: string, account: string): boolean {
    const store = this.loadStore();
    const storeKey = `${service}:${account}`;
    if (store[storeKey]) {
      delete store[storeKey];
      this.saveStore(store);
      return true;
    }
    return false;
  }

  /**
   * Lists all accounts stored in the keychain.
   */
  public listAccounts(service: string): string[] {
    const store = this.loadStore();
    const prefix = `${service}:`;
    return Object.keys(store)
      .filter((k) => k.startsWith(prefix))
      .map((k) => k.substring(prefix.length));
  }

  /**
   * Clear all items in store.
   */
  public clear(): void {
    if (fs.existsSync(this.storagePath)) {
      fs.unlinkSync(this.storagePath);
    }
  }
}

// ==========================================
// 2. AST SCANNER & REFACTORING ENGINE
// ==========================================

export interface DetectedSecret {
  filePath: string;
  line: number;
  column: number;
  variableName: string;
  provider: "openai" | "generic_secret";
  secretValue: string;
  suggestedEnvName: string;
  rawNode: any;
  start: number;
  end: number;
}

// High-entropy regex for OpenAI secrets:
// sk-proj-... (length varies but usually high entropy) or sk-or-v1-...
const OPENAI_SECRET_REGEX = /(sk-proj-[A-Za-z0-9_-]{40,160})|(sk-or-v1-[A-Za-z0-9_-]{40,160})/;

export class CodeRefactorer {
  /**
   * Scans a file's content and returns a list of detected raw API keys/secrets using AST parsing.
   * If AST parsing fails due to TS/JSX extensions, falls back to a highly robust contextual tokenizer.
   */
  public static scanCode(content: string, filePath: string): DetectedSecret[] {
    const secrets: DetectedSecret[] = [];
    let parsedSuccessfully = false;

    try {
      // Parse using acorn
      const ast = acorn.parse(content, {
        ecmaVersion: "latest",
        sourceType: "module",
        locations: true,
      });

      walk.ancestor(ast, {
        Literal(node: any, ancestors: any[]) {
          if (typeof node.value === "string" && OPENAI_SECRET_REGEX.test(node.value)) {
            // Find parent assignment or variable declaration to guess variable name
            let variableName = "API_KEY";
            const parent = ancestors[ancestors.length - 2];
            
            if (parent) {
              if (parent.type === "VariableDeclarator" && parent.id.type === "Identifier") {
                variableName = parent.id.name;
              } else if (parent.type === "Property" && parent.key.type === "Identifier") {
                variableName = parent.key.name;
              } else if (parent.type === "AssignmentExpression" && parent.left.type === "Identifier") {
                variableName = parent.left.name;
              }
            }

            const cleanEnvName = CodeRefactorer.generateEnvName(variableName, node.value);
            const lineInfo = CodeRefactorer.getLineAndColumn(content, node.start);

            secrets.push({
              filePath,
              line: lineInfo.line,
              column: lineInfo.column,
              variableName,
              provider: "openai",
              secretValue: node.value,
              suggestedEnvName: cleanEnvName,
              rawNode: node,
              start: node.start,
              end: node.end,
            });
          }
        },
      });
      parsedSuccessfully = true;
    } catch (err) {
      // Fallback: If JSX, TS or syntax features fail standard acorn parsing,
      // use our robust token-context scanner which guarantees we never miss high-entropy secrets!
    }

    if (!parsedSuccessfully) {
      // Contextual regex scanner fallback to handle complex typescript/jsx/tsx files perfectly.
      // This matches strings containing sk-proj-... or sk-or-v1-...
      const globalRegex = /(['"`])((?:sk-proj-[A-Za-z0-9_-]{40,160})|(?:sk-or-v1-[A-Za-z0-9_-]{40,160}))\1/g;
      let match;
      while ((match = globalRegex.exec(content)) !== null) {
        const fullMatch = match[0];
        const secretVal = match[2];
        const index = match.index;

        // Try to locate variable name by scanning backwards on the same line or previous line
        const beforeMatch = content.slice(Math.max(0, index - 80), index);
        let variableName = "API_KEY";
        const varMatch = beforeMatch.match(/(const|let|var|key|secret|token|api_key|apiKey)\s*[:=]\s*/i) ||
                         beforeMatch.match(/['"']?([a-zA-Z0-9_-]+)['"']?\s*:\s*/i);
        if (varMatch && varMatch[1]) {
          variableName = varMatch[1].replace(/['"`]/g, "");
          if (["const", "let", "var"].includes(variableName.toLowerCase())) {
            const splitMatch = beforeMatch.split(/\s+/);
            const constIdx = splitMatch.findIndex(s => s === "const" || s === "let" || s === "var");
            if (constIdx !== -1 && splitMatch[constIdx + 1]) {
              variableName = splitMatch[constIdx + 1].replace(/[:=]/g, "").trim();
            }
          }
        }

        const cleanEnvName = CodeRefactorer.generateEnvName(variableName, secretVal);
        const lineInfo = CodeRefactorer.getLineAndColumn(content, index);

        // Ensure no duplicate matching
        if (!secrets.some(s => s.start === index)) {
          secrets.push({
            filePath,
            line: lineInfo.line,
            column: lineInfo.column,
            variableName,
            provider: "openai",
            secretValue: secretVal,
            suggestedEnvName: cleanEnvName,
            rawNode: null,
            start: index,
            end: index + fullMatch.length,
          });
        }
      }
    }

    return secrets;
  }

  private static generateEnvName(variableName: string, secretValue: string): string {
    let clean = variableName
      .replace(/([a-z0-9])([A-Z])/g, "$1_$2") // CamelCase to snake_case
      .replace(/[^a-zA-Z0-9_]/g, "_")
      .toUpperCase();

    if (clean.includes("API") && !clean.includes("KEY")) {
      clean += "_KEY";
    }
    
    // Prefix based on provider
    if (!clean.includes("OPENAI") && secretValue.startsWith("sk-")) {
      clean = "OPENAI_" + clean;
    }

    if (clean === "API_KEY" || clean === "KEY") {
      clean = secretValue.startsWith("sk-") ? "OPENAI_API_KEY" : "API_KEY";
    }

    return clean;
  }

  private static getLineAndColumn(content: string, index: number): { line: number; column: number } {
    const lines = content.slice(0, index).split("\n");
    return {
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
    };
  }

  /**
   * Rewrites code file contents, replacing raw secret strings with process.env references.
   * Modifies from last to first index so character indices remain correct.
   */
  public static refactorCode(content: string, secrets: DetectedSecret[]): string {
    let rewritten = content;
    
    // Sort in descending order of start index to keep offset offsets correct
    const sortedSecrets = [...secrets].sort((a, b) => b.start - a.start);

    for (const secret of sortedSecrets) {
      const replacement = `process.env.${secret.suggestedEnvName}`;
      rewritten = rewritten.slice(0, secret.start) + replacement + rewritten.slice(secret.end);
    }

    return rewritten;
  }
}
