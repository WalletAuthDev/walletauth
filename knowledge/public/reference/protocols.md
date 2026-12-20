+++
title = "Protocols and issuer discovery"
description = "Distinguish SIWE, OIDC, and the WalletAuth wallet-session extension."
+++

**SIWE** verifies control of an Ethereum wallet through a signed message with a nonce and trusted origin. It cannot establish whether a human or an agent controls that wallet or verify an email mailbox. [EIP-4361](https://eips.ethereum.org/EIPS/eip-4361).

**OIDC** clients use discovery published by their actual configured issuer. The issuer, protected resource and authorization server are service origins distinct from this publication site. [OpenID Connect Discovery](https://openid.net/specs/openid-connect-discovery-1_0.html).

The `urn:walletgate:oauth:grant-type:wallet-session` grant is a WalletAuth extension for the supported profile. Consult your issuer configuration and applicable [capabilities](/capabilities/).
