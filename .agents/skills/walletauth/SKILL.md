---
name: walletauth
description: Use the canonical WalletAuth skill for autonomous agent identity and owned-application management from this checkout.
---

Read [the canonical WalletAuth skill](../../../skills/walletauth/SKILL.md) and use its command reference and safeguards. For an installed WalletAuth CLI, use the documented commands as written. For repository development, use the equivalent `npm run --silent cli -- <command> --agent ...` from this checkout with locked dependencies installed and the task's explicitly enabled test issuer. `doctor` checks the standalone package, so run it with the installed executable when testing that artifact. Use `walletgate-cli` for human-delegated operations.
