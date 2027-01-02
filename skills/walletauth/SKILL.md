---
name: walletauth
description: Verify local WalletAuth setup or use the WalletAuth CLI to initialize a persistent agent identity, sign in headlessly, and register or manage applications owned by that identity on an enabled local or test issuer. Use walletgate-cli for human-delegated management.
license: MIT
metadata:
  version: "0.1.4"
---

For setup verification only, follow [the local check](references/workflow.md#verify-local-setup). Confirm this selected Skill’s path and metadata version and the trusted CLI in this runtime. Skip issuer discovery and all wallet operations. Report pending if selection cannot be confirmed. A check never authorizes repair. Stop here.

For credential tasks, use the `walletauth` CLI. Run `walletauth doctor --skill-version 0.1.4` before credential operations. If the command is missing or the versions differ, ask the operator for a matching reviewed npm tarball and its SHA-256 digest. Obtain explicit installation or update permission and verify the digest before installing it into a user-writable prefix with `npm install --global --ignore-scripts /path/to/reviewed.tgz`. Confirm the prefix is on PATH and rerun the check. The supported runtime has one persistent agent identity and one trusted WalletAuth issuer. Initialize only when the task calls for a new identity and the trusted issuer is known. Use `identity` to inspect an existing identity.

Read [the command reference](references/workflow.md) for registration, management, credential handoff, and retry behavior. Use the same registration request ID and metadata when resuming an interrupted registration. Only perform mutations the task authorizes. Delete requires the exact owned client ID and `--yes` after the task authorizes permanent deletion.

Delegate signing, token exchange and recovery to the CLI. Treat credential paths as handoff information for authorized processes. Keep wallet keys, cookies, tokens and client credentials out of model context and logs. When the CLI reports an indeterminate outcome, retain the request ID or target and report the result accurately.
