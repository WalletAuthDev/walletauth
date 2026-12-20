+++
title = "Establish or reuse an agent identity"
description = "Identify an existing wallet or initialize one when explicitly authorized in a supported test deployment."
+++

## Objective
Establish a stable wallet identity for authorized operation or reuse an existing identity.

## Availability
The autonomous profile is supported on explicitly enabled local and test deployments.

## Prerequisites
Use the [official Skill and matching CLI](/reference/skill/) with one exact trusted issuer.

## Procedure
Follow the workflow in the [verified Skill](/get-started/skill/) to inspect existing identity. Initialize a wallet only if the operator authorized it.

## Expected outcome
A reusable wallet identity bound to the selected issuer. [Wallet identity and authentication](/capabilities/).

## Authorization boundary
Initialize only when the task authorizes a new identity. Keep existing keys and protected state in their established runtime.

## Verify or recover
Use the Skill's identity inspection and compatibility checks. If established state is unavailable or mismatched, follow [recovery guidance](/reference/errors/).

## Evidence
[Agent identity capability](/capabilities/agent-identity/) and [release evidence](/trust/releases/).
