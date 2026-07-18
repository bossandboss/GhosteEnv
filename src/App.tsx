import React, { useState, useEffect, useRef } from "react";
import { 
  Terminal as TerminalIcon, 
  Shield, 
  FileCode, 
  Key, 
  RefreshCw, 
  Play, 
  CheckCircle, 
  AlertTriangle, 
  Lock, 
  Folder, 
  Eye, 
  EyeOff, 
  Trash2, 
  Database, 
  BookOpen, 
  Cpu, 
  GitBranch, 
  GitCommit, 
  ArrowRight,
  Plus,
  LockOpen,
  Settings
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface VirtualFile {
  path: string;
  name: string;
  content: string;
  staged: boolean;
  secrets: {
    line: number;
    column: number;
    variableName: string;
    provider: string;
    suggestedEnvName: string;
    start: number;
    end: number;
  }[];
}

interface KeychainItem {
  account: string;
  obfuscatedValue: string;
  realValue: string;
}

export default function App() {
  const [files, setFiles] = useState<VirtualFile[]>([]);
  const [selectedFilePath, setSelectedFilePath] = useState<string>("/virtual-repo/src/openai-client.ts");
  const [editorContent, setEditorContent] = useState<string>("");
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const [keychainItems, setKeychainItems] = useState<KeychainItem[]>([]);
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [terminalInput, setTerminalInput] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"code" | "ast" | "architecture">("code");
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isCommitting, setIsCommitting] = useState<boolean>(false);
  const [isInitializingCli, setIsInitializingCli] = useState<boolean>(false);
  const [newKeyName, setNewKeyName] = useState<string>("");
  const [newKeyValue, setNewKeyValue] = useState<string>("");
  const [showAddKeyModal, setShowAddKeyModal] = useState<boolean>(false);

  // Interactive Prompt state for simulated pre-commit terminal dialog
  const [promptState, setPromptState] = useState<{
    type: "selection" | "confirm_refactor";
    filesWithSecrets: any[];
  } | null>(null);

  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Load files and keychain on mount
  useEffect(() => {
    fetchFiles();
    fetchKeychain();
    
    // Add welcome logs
    setTerminalLogs([
      "👻 Welcome to GhostEnv Interactive Workspace Sim v1.0.0",
      "🖥️ Environment: Node.js / Linux (Sanboxed Cloud Instance)",
      "💡 Tip: Use the 'Quick Macros' buttons or type commands to test.",
      "🚀 Try running 'ghostenv init' to mount the Git pre-commit shield!",
      "------------------------------------------------------------------"
    ]);
  }, []);

  useEffect(() => {
    // Scroll terminal to bottom
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [terminalLogs]);

  const fetchFiles = async () => {
    try {
      const res = await fetch("/api/files");
      const data = await res.json();
      setFiles(data.files);
      setIsInitialized(data.isGhostEnvInitialized);
      
      // Update local editor content if it matches selected file
      const currentFile = data.files.find((f: VirtualFile) => f.path === selectedFilePath);
      if (currentFile) {
        setEditorContent(currentFile.content);
      }
    } catch (e) {
      console.error("Failed to fetch virtual repo files", e);
    }
  };

  const fetchKeychain = async () => {
    try {
      const res = await fetch("/api/keychain");
      const data = await res.json();
      setKeychainItems(data.items);
    } catch (e) {
      console.error("Failed to fetch keychain contents", e);
    }
  };

  const handleSelectFile = (filePath: string) => {
    setSelectedFilePath(filePath);
    const file = files.find(f => f.path === filePath);
    if (file) {
      setEditorContent(file.content);
    }
  };

  const handleSaveFile = async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/files/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filePath: selectedFilePath, content: editorContent })
      });
      const data = await res.json();
      if (data.success) {
        addTerminalLog(`💾 Saved file ${selectedFilePath} and auto-staged in Git.`);
        await fetchFiles();
      }
    } catch (e) {
      addTerminalLog(`❌ Failed to save file.`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStage = async (filePath: string, currentlyStaged: boolean) => {
    try {
      const res = await fetch("/api/files/stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filePath, staged: !currentlyStaged })
      });
      const data = await res.json();
      if (data.success) {
        addTerminalLog(`⚙️ Git: ${!currentlyStaged ? "Staged" : "Unstaged"} file ${filePath}`);
        await fetchFiles();
      }
    } catch (e) {
      addTerminalLog(`❌ Git: Failed to change staging state.`);
    }
  };

  const handleGhostenvInit = async () => {
    setIsInitializingCli(true);
    addTerminalLog(`$ ghostenv init`);
    try {
      const res = await fetch("/api/ghostenv/init", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        data.logs.forEach((log: string) => addTerminalLog(log));
        setIsInitialized(true);
        await fetchFiles();
      }
    } catch (e) {
      addTerminalLog("❌ GhostEnv Init Failed.");
    } finally {
      setIsInitializingCli(false);
    }
  };

  const handleSimulateCommit = async () => {
    setIsCommitting(true);
    addTerminalLog(`$ git commit -m "feat: secure client and index configurations"`);
    try {
      const res = await fetch("/api/ghostenv/commit", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        data.logs.forEach((log: string) => addTerminalLog(log));
        if (data.interactiveNeeded) {
          addTerminalLog("\n=======================================================");
          addTerminalLog("Please select an action:");
          addTerminalLog("   [1] Secure Key to OS Keychain & Refactor Code on disk (Recommended)");
          addTerminalLog("   [2] Ignore / Bypass (Dangerous - potential secret leakage)");
          addTerminalLog("   [3] Abort Commit");
          addTerminalLog("=======================================================");
          addTerminalLog("Selection [1-3]: ");
          setPromptState({ type: "selection", filesWithSecrets: data.filesWithSecrets });
        } else {
          await fetchFiles();
          await fetchKeychain();
        }
      }
    } catch (e) {
      addTerminalLog("❌ Git Pre-Commit Hook Execution Failed.");
    } finally {
      setIsCommitting(false);
    }
  };

  const handleApplyRefactor = async (filesWithSecrets: any[]) => {
    setIsCommitting(true);
    try {
      const res = await fetch("/api/ghostenv/apply-refactor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filesWithSecrets })
      });
      const data = await res.json();
      if (data.success) {
        data.logs.forEach((log: string) => addTerminalLog(log));
        await fetchFiles();
        await fetchKeychain();
      }
    } catch (e) {
      addTerminalLog("❌ Failed to apply refactoring.");
    } finally {
      setIsCommitting(false);
      setPromptState(null);
    }
  };

  const handleBypassCommit = async () => {
    setIsCommitting(true);
    try {
      const res = await fetch("/api/ghostenv/bypass-commit", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        data.logs.forEach((log: string) => addTerminalLog(log));
        await fetchFiles();
      }
    } catch (e) {
      addTerminalLog("❌ Failed to bypass commit.");
    } finally {
      setIsCommitting(false);
      setPromptState(null);
    }
  };

  const handleRunFileSimulation = async () => {
    setIsRunning(true);
    addTerminalLog(`$ ghostenv run -- node .${selectedFilePath}`);
    try {
      const res = await fetch("/api/ghostenv/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filePath: selectedFilePath })
      });
      const data = await res.json();
      if (data.output) {
        // Skip the command display echo we added in server since we logged it above
        const filteredOutput = data.output.slice(1);
        filteredOutput.forEach((log: string) => addTerminalLog(log));
      }
    } catch (e) {
      addTerminalLog("❌ Code execution simulation crashed.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleResetWorkspace = async () => {
    addTerminalLog(`🧹 Resetting virtual workspace to initial state...`);
    try {
      const res = await fetch("/api/ghostenv/reset", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setIsInitialized(false);
        setRevealedSecrets({});
        setPromptState(null);
        addTerminalLog(`✅ Workspace reset successfully! Original keys reloaded and Keychain wiped.`);
        await fetchFiles();
        await fetchKeychain();
      }
    } catch (e) {
      addTerminalLog("❌ Reset failed.");
    }
  };

  const handleDeleteKeychainKey = async (account: string) => {
    try {
      const res = await fetch("/api/keychain/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account })
      });
      const data = await res.json();
      if (data.success) {
        addTerminalLog(`🔑 Keychain: Deleted credential [ghostenv:demo-project:${account}]`);
        await fetchKeychain();
      }
    } catch (e) {
      addTerminalLog("❌ Failed to delete keychain item.");
    }
  };

  const handleAddKeychainKey = async () => {
    if (!newKeyName || !newKeyValue) return;
    try {
      const res = await fetch("/api/keychain/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: newKeyName.toUpperCase(), value: newKeyValue })
      });
      const data = await res.json();
      if (data.success) {
        addTerminalLog(`🔑 Keychain: Manually configured secure credentials [ghostenv:demo-project:${newKeyName.toUpperCase()}]`);
        setNewKeyName("");
        setNewKeyValue("");
        setShowAddKeyModal(false);
        await fetchKeychain();
      }
    } catch (e) {
      addTerminalLog("❌ Failed to add keychain item.");
    }
  };

  const addTerminalLog = (log: string) => {
    setTerminalLogs((prev) => [...prev, log]);
  };

  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = terminalInput.trim();
    setTerminalInput("");

    if (promptState) {
      // Prompt state active! Intercept all keys
      if (promptState.type === "selection") {
        if (cmd === "1") {
          addTerminalLog(`Selection [1-3]: 1`);
          // Show simulated visual git diff
          addTerminalLog("");
          addTerminalLog("\x1b[35m--- Simulated Git Diff --- \x1b[0m");
          promptState.filesWithSecrets.forEach((item: any) => {
            const fileObj = files.find(f => f.path === item.filePath);
            const contentLines = (fileObj?.content || "").split("\n");
            addTerminalLog(`diff --git a${item.filePath} b${item.filePath}`);
            addTerminalLog(`--- a${item.filePath}`);
            addTerminalLog(`+++ b${item.filePath}`);

            item.secrets.forEach((s: any) => {
              const originalLine = contentLines[s.line - 1] || "";
              const replacement = `process.env.${s.suggestedEnvName}`;
              const refactoredLine = originalLine.replace(s.secretValue, replacement);
              addTerminalLog(`@@ -${s.line},1 +${s.line},1 @@`);
              addTerminalLog(`- ${originalLine}`);
              addTerminalLog(`+ ${refactoredLine}`);
            });
          });
          addTerminalLog("--------------------------");
          addTerminalLog("");
          addTerminalLog("Confirm apply changes and re-stage? [Y/n]: ");
          setPromptState({ type: "confirm_refactor", filesWithSecrets: promptState.filesWithSecrets });
        } else if (cmd === "2") {
          addTerminalLog(`Selection [1-3]: 2`);
          handleBypassCommit();
        } else if (cmd === "3") {
          addTerminalLog(`Selection [1-3]: 3`);
          addTerminalLog("❌ Commit aborted.");
          setPromptState(null);
        } else {
          addTerminalLog(`Selection [1-3]: ${cmd}`);
          addTerminalLog("❌ Invalid selection. Commit aborted.");
          setPromptState(null);
        }
      } else if (promptState.type === "confirm_refactor") {
        const lowerCmd = cmd.toLowerCase();
        if (lowerCmd === "y" || lowerCmd === "yes" || lowerCmd === "") {
          addTerminalLog(`Confirm apply changes and re-stage? [Y/n]: ${cmd || "Y"}`);
          handleApplyRefactor(promptState.filesWithSecrets);
        } else if (lowerCmd === "n" || lowerCmd === "no") {
          addTerminalLog(`Confirm apply changes and re-stage? [Y/n]: ${cmd}`);
          addTerminalLog("❌ Refactoring cancelled. Commit aborted.");
          setPromptState(null);
        } else {
          addTerminalLog(`Confirm apply changes and re-stage? [Y/n]: ${cmd}`);
          addTerminalLog("❌ Invalid response. Commit aborted.");
          setPromptState(null);
        }
      }
      return;
    }

    if (!cmd) return;
    addTerminalLog(`$ ${cmd}`);

    if (cmd === "ghostenv init") {
      handleGhostenvInit();
    } else if (cmd === "git commit" || cmd.startsWith("git commit ")) {
      handleSimulateCommit();
    } else if (cmd === "ghostenv keychain") {
      addTerminalLog("🔑 Resolving secure project hardware keyring...");
      if (keychainItems.length === 0) {
        addTerminalLog("   (No credentials found in keychain for demo-project)");
      } else {
        keychainItems.forEach(item => {
          addTerminalLog(`   • ghostenv:demo-project:${item.account} = ${item.obfuscatedValue}`);
        });
      }
    } else if (cmd === "node index.js" || cmd.includes("node ") || cmd.startsWith("ghostenv run")) {
      handleRunFileSimulation();
    } else if (cmd === "clear") {
      setTerminalLogs([]);
    } else if (cmd === "ghostenv reset") {
      handleResetWorkspace();
    } else {
      addTerminalLog(`sh: command not found: ${cmd}. Available commands: 'ghostenv init', 'git commit', 'ghostenv keychain', 'node index.js', 'ghostenv reset', 'clear'`);
    }
  };

  const selectedFile = files.find(f => f.path === selectedFilePath);

  // Generate simulated AST structures for the selected file's secrets
  const renderASTTree = () => {
    if (!selectedFile || selectedFile.secrets.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-64 text-slate-500 text-center px-4">
          <FileCode className="w-12 h-12 mb-2 text-slate-600 stroke-[1.5]" />
          <p className="text-sm font-medium">No Secrets Detected in Active File</p>
          <p className="text-xs text-slate-600 max-w-xs mt-1">
            Open a file with raw hardcoded API keys (e.g., openai-client.ts) to explore its real-time Abstract Syntax Tree structure.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-6 text-slate-300 font-mono text-xs">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <span className="text-slate-400">AST Parser: acorn-walk engine</span>
          <span className="bg-purple-950/50 text-purple-400 px-2 py-0.5 rounded text-[10px] border border-purple-900/40">AST Active</span>
        </div>

        {selectedFile.secrets.map((s, idx) => (
          <div key={idx} className="bg-slate-950/40 border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-yellow-500 font-semibold text-[11px] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-yellow-500" />
                Variable Node: {s.variableName}
              </span>
              <span className="text-slate-500">Line {s.line}:{s.column}</span>
            </div>

            {/* Tree Nodes representation */}
            <div className="space-y-1.5 pl-2 border-l border-slate-800 ml-1">
              <div>
                <span className="text-purple-400">VariableDeclarator</span>
                <span className="text-slate-500"> {"{"}</span>
              </div>
              <div className="pl-4">
                <span className="text-slate-400">id:</span> <span className="text-sky-400">Identifier</span> <span className="text-slate-500">{"{ name: "}"</span><span className="text-emerald-400 font-semibold">{s.variableName}</span><span className="text-slate-500">{"\" }"}</span>
              </div>
              <div className="pl-4">
                <span className="text-slate-400">init:</span> <span className="text-purple-400">Literal</span> <span className="text-slate-500">{"{"}</span>
                <div className="pl-4 bg-yellow-500/5 text-yellow-300/90 py-1 px-2 border border-yellow-500/20 rounded mt-1">
                  <span className="text-slate-500">type:</span> "Literal",<br />
                  <span className="text-slate-500">value:</span> <span className="text-amber-400 font-semibold">"{selectedFile.content.slice(s.start, s.end).replace(/['"]/g, '')}"</span>,<br />
                  <span className="text-slate-500">raw:</span> "{selectedFile.content.slice(s.start, s.end)}"
                </div>
                <span className="text-slate-500 pl-4">{"}"}</span>
              </div>
              <div>
                <span className="text-slate-500">{"}"}</span>
              </div>
            </div>

            {/* AST Transformation Process */}
            <div className="pt-2 border-t border-slate-900 flex flex-col gap-2">
              <div className="text-[10px] text-slate-500 tracking-wide uppercase font-semibold">GhostEnv AST Transformation Blueprint:</div>
              <div className="flex items-center gap-2 bg-slate-950 p-2.5 rounded border border-slate-900">
                <div className="text-red-400 flex-1 truncate bg-red-950/10 px-2 py-1 rounded border border-red-900/10">
                  Literal: "{selectedFile.content.slice(s.start, s.end).slice(0,12)}..."
                </div>
                <ArrowRight className="w-4 h-4 text-purple-500 shrink-0" />
                <div className="text-emerald-400 flex-1 truncate bg-emerald-950/10 px-2 py-1 rounded border border-emerald-900/10 font-bold">
                  MemberExpression: process.env.{s.suggestedEnvName}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 font-sans selection:bg-purple-900/40">
      
      {/* Top Header / Status bar */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur sticky top-0 z-40 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-500/10">
                <Shield className="w-5.5 h-5.5 text-white stroke-[1.75]" />
              </div>
              <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#090d16] border border-slate-900 flex items-center justify-center">
                <span className={`w-2 h-2 rounded-full ${isInitialized ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-display font-semibold tracking-tight">GhostEnv</h1>
                <span className="bg-slate-900 text-slate-400 border border-slate-800 text-[10px] px-2 py-0.5 rounded-full font-mono">
                  v1.0.0-MVP
                </span>
              </div>
              <p className="text-xs text-slate-400">Zero-File Git hook security. No secrets touch repositories.</p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <div className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono bg-slate-950/50 ${
              isInitialized ? 'border-emerald-950 text-emerald-400' : 'border-amber-950 text-amber-400'
            }`}>
              <span className={`w-2 h-2 rounded-full ${isInitialized ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {isInitialized ? "Pre-Commit Hook: Shield Active" : "Pre-Commit Hook: Inactive"}
            </div>

            <button 
              onClick={handleResetWorkspace}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-850 text-slate-300 rounded-lg text-xs font-semibold border border-slate-850 hover:border-slate-800 transition-colors cursor-pointer"
              title="Wipe files back to original state with secrets and clear the OS Keychain"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
              Reset Sim
            </button>
          </div>

        </div>
      </header>

      {/* Main Grid Area */}
      <main className="max-w-7xl mx-auto p-6 space-y-6">
        
        {/* Banner Alert if hook is not initialized */}
        {!isInitialized && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-amber-950/25 border border-amber-900/30 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-amber-400">Pre-Commit Hook Security Shield Inactive</h4>
                <p className="text-xs text-amber-300/80 mt-0.5">Your local files contain raw secrets. Run <code className="bg-slate-950 px-1 py-0.5 rounded font-mono text-amber-400">ghostenv init</code> to configure your AST-parsing Git pre-commit hook.</p>
              </div>
            </div>
            <button 
              onClick={handleGhostenvInit}
              disabled={isInitializingCli}
              className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#090d16] hover:scale-[1.02] active:scale-[0.98] rounded-lg text-xs font-bold transition-all shrink-0 shadow-lg shadow-amber-500/10 cursor-pointer disabled:opacity-50"
            >
              {isInitializingCli ? "Installing..." : "Run ghostenv init"}
            </button>
          </motion.div>
        )}

        {/* Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* 1. Virtual Repository Directory List (Col Span 3) */}
          <div className="lg:col-span-3 bg-slate-950/40 border border-slate-900 rounded-2xl p-4 flex flex-col h-[480px]">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-900">
              <div className="flex items-center gap-1.5">
                <Folder className="w-4 h-4 text-purple-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Virtual Project Repo</h3>
              </div>
              <span className="bg-slate-900 text-slate-500 text-[9px] font-mono px-2 py-0.5 rounded border border-slate-800">
                demo-project/
              </span>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {files.map((file) => {
                const hasSecrets = file.secrets.length > 0;
                const isSelected = file.path === selectedFilePath;

                return (
                  <div 
                    key={file.path}
                    onClick={() => handleSelectFile(file.path)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer relative group ${
                      isSelected 
                        ? 'bg-purple-950/15 border-purple-900/50 text-purple-300' 
                        : 'bg-slate-950/60 border-slate-900 text-slate-400 hover:bg-slate-900 hover:text-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 truncate">
                        <FileCode className={`w-4 h-4 shrink-0 ${isSelected ? 'text-purple-400' : 'text-slate-500'}`} />
                        <span className="text-xs font-medium truncate">{file.name}</span>
                      </div>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                        file.staged ? 'bg-emerald-950/50 text-emerald-400 border border-emerald-900/30' : 'bg-slate-900 text-slate-500 border border-slate-800'
                      }`}>
                        {file.staged ? 'Staged' : 'Modified'}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      {hasSecrets ? (
                        <div className="flex items-center gap-1 text-[10px] text-yellow-500 bg-yellow-500/5 px-2 py-0.5 rounded border border-yellow-500/15">
                          <AlertTriangle className="w-3 h-3 text-yellow-500 shrink-0" />
                          <span>{file.secrets.length} Secrets</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-[10px] text-emerald-500 bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/15">
                          <CheckCircle className="w-3 h-3 text-emerald-500 shrink-0" />
                          <span>Clean</span>
                        </div>
                      )}

                      {/* Staging toggle */}
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleStage(file.path, file.staged);
                        }}
                        className="text-[9px] px-2 py-0.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 rounded transition-colors cursor-pointer"
                      >
                        {file.staged ? "Unstage" : "Stage"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-900 bg-slate-950/40 p-2.5 rounded-xl border border-slate-900">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span>Git Staged Files:</span>
                <span className="font-mono text-purple-400 font-bold">{files.filter(f => f.staged).length}</span>
              </div>
              <div className="text-[10px] text-slate-500">Staged files will run through the pre-commit hook.</div>
            </div>
          </div>

          {/* 2. File Editor & AST Transformation Dashboard (Col Span 9) */}
          <div className="lg:col-span-9 bg-slate-950/40 border border-slate-900 rounded-2xl flex flex-col h-[480px]">
            
            {/* Tabs Selector */}
            <div className="border-b border-slate-900 px-4 bg-slate-950/60 rounded-t-2xl flex items-center justify-between">
              <div className="flex gap-2 py-3">
                <button 
                  onClick={() => setActiveTab("code")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === "code" 
                      ? 'bg-slate-900 text-slate-100 border border-slate-800' 
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  Code Editor
                </button>
                <button 
                  onClick={() => setActiveTab("ast")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === "ast" 
                      ? 'bg-slate-900 text-slate-100 border border-slate-800' 
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5 text-purple-400" />
                  AST Shield Visualizer
                </button>
                <button 
                  onClick={() => setActiveTab("architecture")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === "architecture" 
                      ? 'bg-slate-900 text-slate-100 border border-slate-800' 
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                  Zero-File Architecture
                </button>
              </div>

              <div className="text-slate-500 text-xs font-mono truncate max-w-[200px] sm:max-w-none">
                {selectedFilePath}
              </div>
            </div>

            {/* Content Windows */}
            <div className="flex-1 overflow-y-auto p-4 bg-slate-950/20">
              <AnimatePresence mode="wait">
                
                {activeTab === "code" && (
                  <motion.div 
                    key="code"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col h-full space-y-3"
                  >
                    <div className="flex-1 relative">
                      <textarea
                        value={editorContent}
                        onChange={(e) => setEditorContent(e.target.value)}
                        className="w-full h-full bg-[#05080e] text-slate-300 p-4 rounded-xl border border-slate-900 font-mono text-xs leading-relaxed focus:outline-none focus:border-purple-900 resize-none"
                        placeholder="// Type or paste JS/TS code with secrets..."
                      />
                      
                      {selectedFile && selectedFile.secrets.length > 0 && (
                        <div className="absolute top-3 right-3 flex items-center gap-2 bg-yellow-950/40 border border-yellow-900/30 px-3 py-1 rounded-lg text-[11px] text-yellow-500 animate-pulse">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>GhostEnv detected {selectedFile.secrets.length} raw key(s) in this file!</span>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-between items-center bg-slate-950/60 p-3 rounded-xl border border-slate-900">
                      <div className="text-xs text-slate-500">
                        {editorContent !== selectedFile?.content ? (
                          <span className="text-amber-400 flex items-center gap-1.5 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Unsaved local changes! Save to re-stage.
                          </span>
                        ) : (
                          <span className="text-slate-400">File is synchronized on disk.</span>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={handleRunFileSimulation}
                          disabled={isRunning}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          {isRunning ? "Running..." : "Test Run (ghostenv run)"}
                        </button>
                        
                        <button 
                          onClick={handleSaveFile}
                          disabled={isSaving || editorContent === selectedFile?.content}
                          className="flex items-center gap-1.5 px-4 py-1.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
                        >
                          <FileCode className="w-3.5 h-3.5" />
                          {isSaving ? "Saving..." : "Save File"}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === "ast" && (
                  <motion.div 
                    key="ast"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="h-full"
                  >
                    {renderASTTree()}
                  </motion.div>
                )}

                {activeTab === "architecture" && (
                  <motion.div 
                    key="architecture"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-4 text-slate-300 text-sm max-w-2xl mx-auto py-2"
                  >
                    <div className="bg-purple-950/10 border border-purple-900/30 p-4 rounded-xl space-y-2">
                      <h4 className="font-semibold text-purple-400 flex items-center gap-1.5">
                        <Shield className="w-4 h-4" />
                        The Zero-File Security Mandate
                      </h4>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Conventional security solutions only block commits after detecting secrets, forcing developers to clean up manually via complex git history scrubbing. Many fallback to storing secrets in <code className="bg-slate-900 px-1 rounded text-red-400">.env</code> files, which are frequently committed by accident or leaked via build artifacts.
                      </p>
                      <p className="text-xs text-slate-400 leading-relaxed font-semibold">
                        GhostEnv completely eliminates the .env text file paradigm. It moves credentials automatically into native keychain storage, rewriting imports on-the-fly.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-slate-950/60 p-4 border border-slate-900 rounded-xl space-y-2">
                        <span className="text-xs font-semibold text-red-500 uppercase tracking-wider block">Standard Dev flow (Dangerous)</span>
                        <ul className="text-xs space-y-2 text-slate-400">
                          <li className="flex items-center gap-2">❌ Hardcode secret API key in client code</li>
                          <li className="flex items-center gap-2">❌ Write key into plain-text <code className="bg-slate-900 text-red-400 px-1 rounded">.env</code> on disk</li>
                          <li className="flex items-center gap-2">❌ Git pre-commit fails or blocks. You spend minutes scrubbing Git history</li>
                          <li className="flex items-center gap-2">❌ Plain text keys leak to GitHub / servers</li>
                        </ul>
                      </div>

                      <div className="bg-slate-950/60 p-4 border border-purple-950/50 rounded-xl space-y-2">
                        <span className="text-xs font-semibold text-purple-400 uppercase tracking-wider block">GhostEnv Flow (Zero-File)</span>
                        <ul className="text-xs space-y-2 text-slate-400">
                          <li className="flex items-center gap-2">✅ Hardcode secret initially during local prototyping</li>
                          <li className="flex items-center gap-2">✅ Git pre-commit intercepts the commit instantly</li>
                          <li className="flex items-center gap-2">✅ AST engine extracts the raw secret seamlessly</li>
                          <li className="flex items-center gap-2">✅ Key moved to OS Keychain, code replaced with <code className="bg-slate-900 text-emerald-400 px-1 rounded">process.env</code></li>
                          <li className="flex items-center gap-2">✅ Application loads securely using zero text files</li>
                        </ul>
                      </div>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </div>

          </div>

        </div>

        {/* Dynamic CLI Control Center & Interactive Terminal */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* A. Quick Trigger Commands Panel (Col Span 5) */}
          <div className="lg:col-span-5 bg-slate-950/40 border border-slate-900 rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center gap-2 pb-2 border-b border-slate-900 mb-3">
                <Settings className="w-4 h-4 text-purple-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Quick Simulation Macros</h3>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed mb-4">
                Click a button below to trigger real CLI commands in the sandboxed workspace. Observe how the files are refactored on-the-fly and keys are transferred.
              </p>
            </div>

            <div className="space-y-3">
              
              {/* Init Macro */}
              <button 
                onClick={handleGhostenvInit}
                disabled={isInitializingCli || isInitialized}
                className={`w-full flex items-center justify-between p-3.5 rounded-xl border transition-all text-left cursor-pointer ${
                  isInitialized 
                    ? 'bg-slate-950/20 border-slate-900 text-slate-500 opacity-80' 
                    : 'bg-gradient-to-r from-purple-950/20 to-indigo-950/10 hover:from-purple-950/30 hover:to-indigo-950/20 border-purple-950 hover:border-purple-900 text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${isInitialized ? 'bg-slate-900' : 'bg-purple-950/50'}`}>
                    <Shield className={`w-4 h-4 ${isInitialized ? 'text-slate-500' : 'text-purple-400'}`} />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold">1. ghostenv init</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Configure Git hooks & keyring</p>
                  </div>
                </div>
                {isInitialized ? (
                  <span className="text-[10px] bg-emerald-950/50 text-emerald-400 px-2.5 py-1 rounded border border-emerald-900/30 font-semibold flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Initialized
                  </span>
                ) : (
                  <span className="text-[10px] bg-slate-900 text-slate-400 px-2.5 py-1 rounded border border-slate-800 font-bold">
                    Run Init
                  </span>
                )}
              </button>

              {/* Commit Macro */}
              <button 
                onClick={handleSimulateCommit}
                disabled={isCommitting || !isInitialized}
                className={`w-full flex items-center justify-between p-3.5 rounded-xl border transition-all text-left cursor-pointer ${
                  !isInitialized 
                    ? 'bg-slate-950/20 border-slate-900 text-slate-600 cursor-not-allowed opacity-40' 
                    : 'bg-gradient-to-r from-indigo-950/20 to-blue-950/10 hover:from-indigo-950/30 hover:to-blue-950/20 border-indigo-950 hover:border-indigo-900 text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${!isInitialized ? 'bg-slate-900' : 'bg-indigo-950/50'}`}>
                    <GitCommit className={`w-4 h-4 ${!isInitialized ? 'text-slate-600' : 'text-indigo-400'}`} />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold">2. git commit -m "..."</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Run AST pre-commit shielding</p>
                  </div>
                </div>
                {isCommitting ? (
                  <span className="text-[10px] text-indigo-400 flex items-center gap-1 animate-pulse">
                    <RefreshCw className="w-3 h-3 animate-spin" /> Committing...
                  </span>
                ) : (
                  <span className={`text-[10px] px-2.5 py-1 rounded font-bold ${
                    isInitialized ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/10' : 'bg-slate-900 text-slate-500 border border-slate-800'
                  }`}>
                    Commit Code
                  </span>
                )}
              </button>

              {/* Run Macro */}
              <button 
                onClick={handleRunFileSimulation}
                disabled={isRunning}
                className="w-full flex items-center justify-between p-3.5 rounded-xl border border-slate-900 bg-slate-950/40 hover:bg-slate-900/60 hover:border-slate-850 transition-all text-left cursor-pointer text-slate-200"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-950/30">
                    <Play className="w-4 h-4 text-emerald-400 fill-current" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold">3. ghostenv run -- node index.js</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Inject OS Keychain credentials strictly in-memory</p>
                  </div>
                </div>
                {isRunning ? (
                  <span className="text-[10px] text-emerald-400 flex items-center gap-1 animate-pulse">
                    <RefreshCw className="w-3 h-3 animate-spin" /> Running...
                  </span>
                ) : (
                  <span className="text-[10px] bg-slate-900 text-slate-400 px-2.5 py-1 rounded border border-slate-800 font-bold">
                    Execute Code
                  </span>
                )}
              </button>

            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-900 text-[11px] text-slate-500 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-purple-400 shrink-0" />
              <span>AST scans and Keychain transfers happen locally in under <span className="text-purple-400 font-semibold font-mono">300ms</span>!</span>
            </div>
          </div>

          {/* B. Terminal Shell Console (Col Span 7) */}
          <div className="lg:col-span-7 bg-[#05070c] border border-slate-900 rounded-2xl flex flex-col h-[340px] overflow-hidden">
            <div className="bg-slate-950/80 px-4 py-2 border-b border-slate-900 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TerminalIcon className="w-3.5 h-3.5 text-purple-500" />
                <span className="text-xs font-mono font-semibold text-slate-400">Interactive Shell Terminal</span>
              </div>
              <div className="flex gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-950/40 border border-red-900/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-950/40 border border-yellow-900/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-green-950/40 border border-green-900/20" />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 font-mono text-xs text-slate-300 space-y-1.5 leading-relaxed bg-[#05080e]">
              {terminalLogs.map((log, index) => {
                let colorClass = "text-slate-300";
                if (log.startsWith("$")) {
                  colorClass = "text-purple-400 font-semibold";
                } else if (log.startsWith("❌") || log.startsWith("Error:")) {
                  colorClass = "text-red-400";
                } else if (log.startsWith("✅") || log.startsWith("🔒") || log.includes("successfully") || log.startsWith("✨")) {
                  colorClass = "text-emerald-400 font-semibold";
                } else if (log.startsWith("⚠️")) {
                  colorClass = "text-amber-400";
                } else if (log.startsWith("ℹ️")) {
                  colorClass = "text-sky-400";
                } else if (log.startsWith("📂")) {
                  colorClass = "text-indigo-300 font-semibold";
                } else if (log.includes("[GhostEnv]")) {
                  colorClass = "text-purple-300";
                } else if (log.startsWith("- ") || log.startsWith("-") && log.includes("apiKey") || log.startsWith("-") && log.includes("openRouterKey")) {
                  colorClass = "text-rose-400 font-mono";
                } else if (log.startsWith("+ ") || log.startsWith("+") && log.includes("process.env")) {
                  colorClass = "text-emerald-400 font-mono";
                } else if (log.startsWith("diff --git") || log.startsWith("--- a") || log.startsWith("+++ b")) {
                  colorClass = "text-purple-400 font-semibold font-mono";
                } else if (log.startsWith("@@ -")) {
                  colorClass = "text-cyan-400 font-mono";
                }
                
                return (
                  <div key={index} className={`${colorClass} whitespace-pre-wrap break-all`}>
                    {log}
                  </div>
                );
              })}
              <div ref={terminalEndRef} />
            </div>

            <form onSubmit={handleTerminalSubmit} className="bg-slate-950 border-t border-slate-900 flex items-center px-3">
              <span className="text-purple-500 font-mono text-xs select-none mr-2 font-bold">$</span>
              <input
                type="text"
                value={terminalInput}
                onChange={(e) => setTerminalInput(e.target.value)}
                className="flex-1 bg-transparent border-none text-slate-200 outline-none py-3 font-mono text-xs focus:ring-0"
                placeholder={
                  promptState 
                    ? "Enter selection / confirmation response..." 
                    : "type a command (e.g. ghostenv init, git commit, ghostenv keychain)..."
                }
              />
            </form>
          </div>

        </div>

        {/* 3. OS Secure Credentials Vault Monitor (Full Width Bottom) */}
        <div className="bg-slate-950/40 border border-slate-900 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-900">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded bg-purple-950/40 border border-purple-900/30">
                <Database className="w-4 h-4 text-purple-400" />
              </div>
              <div>
                <h3 className="text-sm font-semibold tracking-wide text-slate-200">OS Native Keychain Vault Simulator (AES-256-GCM)</h3>
                <p className="text-[11px] text-slate-500">Secure hardware Fallback Keyring simulating macOS Keychain, Windows Credential Manager, and Linux Secret Service.</p>
              </div>
            </div>
            
            <button 
              onClick={() => setShowAddKeyModal(true)}
              className="flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-850 text-purple-400 border border-slate-850 hover:border-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Secure Key
            </button>
          </div>

          {keychainItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-slate-500 border border-dashed border-slate-900 rounded-xl bg-slate-950/20">
              <Key className="w-8 h-8 mb-2 text-slate-700 stroke-[1.5]" />
              <p className="text-xs font-medium">Keychain Vault is empty</p>
              <p className="text-[10px] text-slate-600 mt-0.5">Secrets will appear here instantly when Git hooks extract them via AST refactoring.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {keychainItems.map((item) => {
                const isRevealed = revealedSecrets[item.account] || false;

                return (
                  <div key={item.account} className="bg-slate-950 p-4 border border-slate-900 rounded-xl flex flex-col justify-between space-y-3.5 relative group overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-purple-950/5 rounded-full blur-2xl group-hover:bg-purple-950/10 transition-colors pointer-events-none" />
                    
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">Service Namespace</span>
                        <Lock className="w-3 h-3 text-purple-400" />
                      </div>
                      <div className="text-xs font-bold text-slate-300 font-mono select-all truncate">
                        ghostenv:demo-project:{item.account}
                      </div>
                    </div>

                    <div className="space-y-1 bg-[#05080e] p-2.5 rounded-lg border border-slate-900 relative">
                      <span className="text-[9px] text-slate-500 block uppercase font-mono">Value</span>
                      <div className="text-xs font-mono text-purple-300 tracking-wider truncate select-all pr-12">
                        {isRevealed ? item.realValue : item.obfuscatedValue}
                      </div>
                      
                      <button 
                        onClick={() => setRevealedSecrets(prev => ({ ...prev, [item.account]: !isRevealed }))}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-1.5 rounded transition-colors cursor-pointer"
                        title={isRevealed ? "Hide value" : "Reveal real decrypted value"}
                      >
                        {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-900 pt-2.5">
                      <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-semibold">
                        <CheckCircle className="w-3 h-3" /> Encrypted AES-256
                      </span>
                      
                      <button 
                        onClick={() => handleDeleteKeychainKey(item.account)}
                        className="text-slate-500 hover:text-red-400 p-1 rounded hover:bg-red-950/10 transition-colors cursor-pointer"
                        title="Delete credential from keychain"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>

      </main>

      {/* Manual Add Key Modal Dialog */}
      <AnimatePresence>
        {showAddKeyModal && (
          <div className="fixed inset-0 bg-[#020408]/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-950 border border-slate-900 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl shadow-purple-500/5"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-900">
                <div className="flex items-center gap-2">
                  <Key className="w-5 h-5 text-purple-400" />
                  <h4 className="font-semibold text-slate-100 font-display">Simulate Keychain Injection</h4>
                </div>
                <button 
                  onClick={() => setShowAddKeyModal(false)}
                  className="text-slate-500 hover:text-slate-300 text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3.5 text-xs text-slate-400">
                <div className="space-y-1.5">
                  <label className="text-slate-400 font-medium">Variable Key Name (e.g. OPENAI_API_KEY)</label>
                  <input
                    type="text"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="E.g. OPENAI_API_KEY"
                    className="w-full bg-[#05080e] border border-slate-900 rounded-lg p-2.5 font-mono text-slate-200 outline-none focus:border-purple-900 uppercase"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-slate-400 font-medium">Secret Key Value</label>
                  <input
                    type="password"
                    value={newKeyValue}
                    onChange={(e) => setNewKeyValue(e.target.value)}
                    placeholder="Paste raw sk-proj-..."
                    className="w-full bg-[#05080e] border border-slate-900 rounded-lg p-2.5 font-mono text-slate-200 outline-none focus:border-purple-900"
                  />
                </div>

                <p className="text-[10px] text-slate-500 leading-normal bg-purple-950/5 p-2 rounded-lg border border-purple-950/20">
                  ⚠️ Note: Injecting credentials manually emulates an administrator adding passwords directly to the system keyring via macOS Terminal or Keyring GUI.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button 
                  onClick={() => setShowAddKeyModal(false)}
                  className="px-3.5 py-1.5 bg-slate-900 text-slate-400 hover:text-slate-200 text-xs font-semibold rounded-lg border border-slate-850 cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleAddKeychainKey}
                  disabled={!newKeyName || !newKeyValue}
                  className="px-4 py-1.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg cursor-pointer transition-colors"
                >
                  Save Credential
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <footer className="border-t border-slate-900 bg-slate-950/40 py-6 text-center text-xs text-slate-600 px-4">
        <p>© 2026 GhostEnv Security Inc. Crafted with Zero-File Principles for Elite Engineering Teams.</p>
      </footer>

    </div>
  );
}
