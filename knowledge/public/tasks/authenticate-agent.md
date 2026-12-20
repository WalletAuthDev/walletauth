+++
title = "Authenticate an agent"
description = "Sign in with an authorized wallet on an explicitly enabled local or test issuer."
+++

## Objective

Authenticate an agent by proving control of the authorized Ethereum wallet.

## Availability

Use an explicitly enabled WalletAuth local or test issuer.

## Prerequisites

Use a trusted issuer and the matching installed Skill and CLI with an existing authorized identity.

## Authorization boundary

Confirm consent to sign in to this issuer with this wallet before requesting a proof.

## Procedure

Follow the [official Skill](/get-started/skill/) after [checking eligibility](/tasks/evaluate/).

## Expected outcome

A session bound to the expected issuer and wallet identity.

## Verify or recover

Inspect the structured result and stop on unsupported issuer, mismatched identity or revoked session.

## Evidence

Read the [SIWE protocol boundary](/reference/protocols/) and [release evidence](/trust/releases/).
