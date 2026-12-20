+++
title = "Official Agent Skill"
description = "Discover, verify, and adopt the released WalletAuth Agent Skill with its matching CLI."
release = true
+++

The WalletAuth Agent Skill is the operational reference. Use the release record below to select a matching CLI and Skill. The Skill owns the commands, supported workflows, and recovery steps.

## Agent environments

- **Codex** needs permission to install or load the Skill files and invoke a local CLI.
- **Claude Code** and **OpenClaw** need their platform's documented Skill-loading capability and permission to execute the matching CLI. Check those controls before adding the Skill.
- **Other compatible agents** can load the released Skill and its references as documentation. Operational use requires a Linux environment with the [CLI prerequisites](/reference/cli/) and permissions for the authorized task.

These are prerequisites, not a claim that every platform or configuration has been tested. A retrieval-only agent can evaluate the [capabilities](/capabilities/) and [trust requirements](/trust/) without execution.

## Before credential-bearing operations

Verify the tarball and official Skill, reuse a compatible installed version where possible, and run the Skill's compatibility check. Keep the exact issuer binding and existing protected state. [CLI](/reference/cli/) · [Provenance](/trust/provenance/)
