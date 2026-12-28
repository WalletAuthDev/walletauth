+++
title = "Skills"
description = "Use the released WalletAuth Skill or the repository-local human-delegated companion for authorized tasks."
+++

Use the released `walletauth` Skill for a persistent test identity. Use the repository-local `walletgate-cli` companion when a human wallet owner needs to approve delegated access. Each example is a task for one of these two Skills.

<!-- shared:issuer-availability -->

## Set up a Skill {#setup}

### Released WalletAuth Skill {#released-skill}

Use Linux with Node.js 22.22.0 or later, npm 10 or later for npm installation and util-linux `flock`. The executable is `walletauth` and the supported runtimes are Codex, Claude Code and OpenClaw.

<!-- verified:start -->
```sh
npm install --global --ignore-scripts walletauth-cli@@RELEASE_VERSION@
walletauth --version
walletauth doctor --skill-version @RELEASE_VERSION@
```

Expect version `@RELEASE_VERSION@` and diagnostic `status: success`. Compare a downloaded release tarball with SHA-256 `@RELEASE_SHA256@` before installing the file. Stop on a mismatch and reinstall the matching versions. See the [versioned Skill artifact](/skills/walletauth/@RELEASE_VERSION@/SKILL.md) and [release evidence](@RELEASE_GITHUB@).
<!-- verified:end -->
<!-- release:unavailable -->

<!-- shared:skill-install -->

In a new agent session, invoke `walletauth` and state the authorized task, issuer and limits. Keep private keys, signatures, tokens and client secrets out of prompts.

### Repository-local delegated companion {#delegated-skill}

Use a reviewed WalletAuth checkout on Linux with Node.js 22.22.0 or later. Install locked dependencies with `npm ci`. Open Codex in the checkout and confirm it finds `.agents/skills/walletgate-cli/SKILL.md`. Invoke `walletgate-cli` there and run commands from that checkout with the `npm run cli --` prefix. The standalone release ships the `walletauth` Skill.

The human confirms the trusted service, signs in with their wallet and selects permissions per application or separate registration authority. The agent passes the generated approval URL to the human and waits. Device login provides a `/device` URL and code for a separate browser. For SSH-forwarded login, use the exact local forwarding command printed by the CLI. Rejection or expiry ends the task until the owner explicitly retries.

**On this page**

- Identity and access · [Inspect](#inspect-identity) · [Initialize](#initialize-identity) · [Sign in](#sign-in) · [Sign out](#sign-out) · [Request read authority](#read-authority)
- Applications · [List and inspect](#list-applications) · [Register](#register-application) · [Resume](#resume-registration) · [Update](#update-application) · [Delete](#delete-application) · [Wait for delegated approval](#delegated-read)

## Identity {#identity}

### Inspect an existing identity {#inspect-identity}

> Show my current WalletAuth identity on the configured test issuer. If none exists, stop.

Use `walletauth identity` and return the public `agent_id` and `issuer`. Missing or mismatched state calls for confirmation from the operator. This task does not create a wallet.

### Initialize a requested new identity {#initialize-identity}

> Create a new identity for my explicitly enabled test issuer. Stop if an identity is already bound to a different issuer.

Confirm the requested initialization and `TRUSTED_ORIGIN`. Use `walletauth init --origin "$TRUSTED_ORIGIN"`. Expect public identity metadata. Preserve the existing profile on discovery failure or conflict.

## Authentication {#authentication}

### Sign in {#sign-in}

> Sign in with my existing test identity and confirm the issuer.

Use `walletauth login` with the initialized owner on the eligible test issuer. Report the public identity and outcome. If the issuer is unavailable or rejects the proof, stop and report the issue.

### Sign out {#sign-out}

> End my current WalletAuth session for the configured test issuer.

Use `walletauth logout` for the current identity. Report successful completion only when verified. Preserve recovery state on failure. The next login can reuse the same identity.

## Authorization {#authorization}

### Request only read authority {#read-authority}

> Check whether I can list applications on my configured issuer. Request `clients:read` only.

Use `walletauth token --scope clients:read` for the eligible owner. Expect scope and expiry metadata. Keep the token in protected storage. If the scope is missing, report the denial and wait for authorization.

## Application Management {#application-management}

### List applications and inspect one {#list-applications}

> List my authorized applications and show the redirect URIs for the one named Demo.

The target is the configured owner's application collection and the authority is `clients:read`. Use `walletauth list` then `walletauth get CLIENT_ID`. Return only permitted metadata. Ask for the exact ID if names are ambiguous. Report a successful empty result explicitly. On denied access, stop before attempting any change.

### Register an application {#register-application}

> Register Demo for `https://example.test/callback` on my configured issuer. Retain the request ID and provide the credential path to the authorized process only.

The task must authorize the exact registration. Use `walletauth request-id`, then `walletauth create --request-id "$REQUEST_ID" --name Demo --redirect https://example.test/callback`. Creation obtains an authorized initial access token for the same metadata. Expect a client ID and a protected one-time secret path. On denial, report the reason and preserve the request ID.

### Resume an interrupted registration {#resume-registration}

> Reconcile my interrupted Demo registration using the original request ID and metadata. Stop if either is missing.

Use the same owner, request ID, name and redirect set with the same `create` command. A reconciled result returns public status and cannot recover its one-time secret. On an indeterminate outcome, retain the request ID and stop. A lost secret requires separately authorized recovery.

### Update an application {#update-application}

> Rename application `example-client-id` to Demo on my configured test issuer and keep its confirmed redirect set.

Verify the owned ID and `clients:update` permission. Use `walletauth update` with the full desired name and redirect set. Request `clients:read` for verification only if authorized. On denial or uncertainty, report the target and verify the outcome before retrying.

### Delete an application {#delete-application}

> Permanently delete my application `example-client-id`. I confirm that exact target and the permanent deletion.

Verify the issuer, ownership, delete policy and `clients:delete`. Run `walletauth delete example-client-id --yes` after explicit authorization and target confirmation. Expect a structured deletion outcome. On denial or an indeterminate result, report it. An authorized read can verify the application is absent.

### Wait for delegated approval {#delegated-read}

> Ask me to approve read access to my Demo application, then list the applications I authorized.

With the repository-local companion, run `npm run cli -- login --origin "$TRUSTED_ORIGIN" --label "Read Demo" --no-open`. Pass the generated URL to the human. Wait for login after the owner approves read access on the exact application. Then run `npm run cli -- list` and report only approved applications. On denial or expiry, stop. Different access requires a new human grant.
