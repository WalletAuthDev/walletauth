+++
title = "Integrate wallet login"
description = "Integrate OpenID Connect on a trusted WalletAuth issuer using an authorized registration."
+++

## Objective

Connect an application to wallet-based login via its issuer’s OpenID Connect configuration.

## Availability

Use an issuer that supports the intended client and grant.

## Prerequisites

Confirm the trusted issuer URL, authorized client registration and exact redirect URI.

## Authorization boundary

Use the scopes the application needs. The issuer authenticates the user and authorizes the client.

## Procedure

Discover issuer metadata at the issuer. Follow the supported Authorization Code flow with PKCE where applicable.

## Expected outcome

The application receives the authorized result for its registration.

## Verify or recover

Verify issuer, client and redirect before handling tokens. Stop on a mismatched or unrecognized configuration.

## Evidence

Check the [protocol reference](/reference/protocols/) and [API boundary](/reference/api/).
