# 👻 GhostEnv Virtual Workspace

Welcome to your sandboxed mock Git repository.

## Simulation Files
- `/virtual-repo/src/openai-client.ts`: Hardcoded OpenAI project-level API key (`sk-proj-...`).
- `/virtual-repo/src/index.js`: Hardcoded OpenRouter API key (`sk-or-v1-...`).

## Instructions
1. Run `ghostenv init` in the terminal to initialize the pre-commit hook.
2. Stage modified files containing raw secrets.
3. Simulate `git commit` to trigger the pre-commit hook.
4. Watch GhostEnv's AST parse, extract, keychain-save, and refactor the code seamlessly!
