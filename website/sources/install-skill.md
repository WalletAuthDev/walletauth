Run the command for your runtime from the project root after installing the matching CLI. The complete Skill consists of `SKILL.md`, `LICENSE` and `references/workflow.md`.

```sh
walletauth setup skills --agent codex --scope project
walletauth setup skills --agent claude-code --scope project
walletauth setup skills --agent openclaw --scope project
```

Choose one command. Project scope uses `.agents/skills/walletauth` for Codex, `.claude/skills/walletauth` for Claude Code, and `skills/walletauth` for OpenClaw. User scope is available through `--global` or `--scope user`; it uses each runtime’s approved user directory. Inspect the `skill_path` in the setup result and verify that the three files are present. Reopen the agent session in the selected project and check that it can locate `walletauth`. Setup copies the complete Skill and reports the installed path without initializing a wallet or signing in.
