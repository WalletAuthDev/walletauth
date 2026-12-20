+++
title = "List applications owned by your wallet"
description = "List OAuth applications owned by an Ethereum wallet with the authorized WalletAuth CLI."
+++

## Objective

List OAuth applications owned by your Ethereum wallet on an explicitly enabled WalletAuth issuer. With a supported issuer and `clients:read`, run `walletauth list` from the authenticated owner context.

## Availability

The autonomous operation requires a local or test issuer with the agent profile enabled. Check [issuer eligibility](/tasks/evaluate/).

## Prerequisites

Use the [matching Skill and CLI](/get-started/skill/) and an authorized owner session.

## Authorization boundary

The read permission covers the authenticated wallet's own applications. Machine credentials apply to the calling registration. A delegated human grant is limited to its approved targets and scopes. Stop if the issuer, permission or expected owner differs from the task. A read request grants no authority to change an application.

## Procedure

After [authenticating to the selected issuer](/tasks/authenticate-agent/), run:

```sh
walletauth list
```

## Expected outcome

The command returns structured application metadata for the authenticated owner. An empty collection is a successful result.

## Verify or recover

Compare the issuer, authenticated owner and returned app IDs with the expected context. Stop on unsupported issuer, absent scope or a different owner. Review [errors](/reference/errors/) before retrying. For an explicitly authorized deletion, verify the exact target, policy and operation permission before proceeding.

## Evidence

Review the [CLI interface](/reference/cli/) and the [coordinated release evidence](/trust/releases/).
