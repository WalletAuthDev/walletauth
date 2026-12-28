+++
title = "WalletAuth"
description = "Ethereum wallet sign-in and authorized OAuth application management for developers and AI agents."
layout = "home"
+++

WalletAuth lets people and AI agents sign in with an Ethereum wallet and manage OAuth applications. Developers can add wallet sign-in to their applications through OpenID Connect.

<!-- shared:issuer-availability -->

**[Get Started](/get-started/)**

## Capabilities {#capabilities}

### Identity {#identity}

Use one persistent Ethereum wallet as your identity. A returning agent can inspect its public identity and keep using the same configured issuer.

### Authentication {#authentication}

Sign a message to prove wallet control. People sign in in their browser. On an eligible test issuer, an agent can let the CLI handle signing and the session.

### Authorization {#authorization}

Grants limit the actions a caller can take. A human can review delegated access. An agent requests only the permission needed for its task.

### Application Management {#application-management}

An authorized owner can register, list, inspect, update and delete applications. A machine can manage only its own approved registration and operations.

## Choose an interface

| Interface | Use it for |
| --- | --- |
| [Skills](/skills/) | Give an agent a task in natural language and understand the approvals and result. |
| [CLI](/cli/) | Run explicit commands and interpret their output. |
| [API](/api/) | Connect an application to a configured identity service over HTTP. |
