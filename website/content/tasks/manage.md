+++
title = "Manage wallet-owned applications"
description = "Evaluate authorized registration and management through the WalletAuth Skill."
+++

## Objective
Register or manage an application owned by the authenticated wallet.

## Availability
The autonomous workflow requires an issuer that explicitly enables the test or local profile.

## Prerequisites
A trusted issuer, existing authorized identity, matching CLI and [official Skill](/reference/skill/), and applicable scopes.

## Expected outcome
A verified registration or management result for the selected application. [Application capabilities](/capabilities/).

## Authorization boundary
Only perform the requested operation on the authorized target. Deletion requires the configured policy, scope, exact target, and explicit authorization.

## Verify or recover
Use the Skill and [error guide](/reference/errors/) to verify the result. Preserve a request ID across an indeterminate registration.
