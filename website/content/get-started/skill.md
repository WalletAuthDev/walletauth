+++
title = "Start with the WalletAuth Skill"
description = "Retrieve the official WalletAuth Skill and verify its CLI compatibility."
release = true
weight = 10
+++

Get the complete release from the referenced catalog or the pinned website mirror. Keep the Skill directory, license and references together. Use a Linux host with Node.js 22.22 or later, npm 10 or later for npm installation, and util-linux `flock`.

With the matching CLI installed, run its doctor check using the Skill version shown below. Stop on a mismatch. Installation and diagnostics require no wallet initialization or credentials. Check your [issuer eligibility](/tasks/evaluate/) before any sign-in.

The [Skill reference](/reference/skill/) explains the file layout and [release evidence](/trust/releases/) identifies the matching CLI and provenance.

Use the [domain and URL contract](/reference/urls/) to verify the exact issuer and its supported operations. The hosted design does not promise autonomous access. The Skill requires an explicitly enabled local or test issuer.
