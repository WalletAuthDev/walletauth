+++
title = "WalletAuth CLI"
description = "Identify the walletauth-cli package and its four approved consumption methods."
release = true
+++

The public npm package is `walletauth-cli` and the executable is `walletauth`. The supported standalone runtime is Linux with Node.js 22.22 or later, npm 10 or later for npm installation, and util-linux `flock`.

## Consumption methods

1. Install the exact approved version from npm into a user-writable prefix.
2. Run the same pinned npm version on demand with `npx` or `npm exec`.
3. Install from the exact verified GitHub Release tarball URL.
4. Download the release tarball, verify SHA-256 and provenance, and install the verified local file.

Find commands, prerequisites and checks in the [CLI distribution documentation](https://github.com/WalletAuthDev/cli#readme). Installation and software-only diagnostics are separate from wallet initialization and authenticated operations. [Official Skill](/reference/skill/)
