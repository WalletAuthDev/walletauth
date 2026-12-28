+++
title = "API"
description = "The WalletAuth identity-service issuer, browser approval procedures and supported HTTP operations."
+++

Use this reference for an integration that talks to a trusted WalletAuth deployment. For a code sample, start with [OIDC sign-in](#oidc-sign-in). For application reads, see [GET /api/applications](#get-api-applications).

## Origins and callers {#origins}

| Address | Purpose |
| --- | --- |
| `https://walletauth.dev/api/` | Public documentation on the official website. No credential-bearing requests belong here. |
| `https://id.walletauth.dev` | Proposed hosted identity origin for browser sign-in, OAuth and application management. Live availability is pending production verification. |
| `https://id.walletauth.dev/api/auth` | The proposed deployment's exact OIDC issuer, with the path and no trailing slash. |
| `https://id.walletauth.dev/api/` | Existing API prefix. The application collection URL is `https://id.walletauth.dev/api/applications`. |

For a self-hosted deployment, use its configured origin and append `/api/auth` for the exact issuer. The API prefix grants no authority and is never the issuer or token audience. Verify metadata anonymously and require the exact issuer and corresponding endpoint URLs before credential-bearing requests. Identity creation is local to the wallet runtime. A wallet address is a user subject after verified SIWE. A machine token's `sub` is its client ID and can apply only to that registration.

<!-- shared:issuer-availability -->

### Browser views {#browser-views}

| Service-supplied link | Human action |
| --- | --- |
| `/` | Sign in with the selected Ethereum wallet. |
| `/#authorize={id}` | Review and decide OIDC authorization. |
| `/#cli={id}` | Grant or deny delegated CLI permissions. |
| `/#machine={id}` | Review the specific machine registration and operations. |
| `/#approve={id}` | Approve QR sign-in on a second device after comparing the confirmation. |
| `/device` | Match the CLI code, sign in, review permissions and decide access. |

Fragment views are served by the root page. Follow the transaction link returned by the identity service. The browser submits decisions with the bound session. Loading a link alone cannot authorize an operation.

### Request conventions {#request-conventions}

Paths below are relative to the trusted identity origin, written as `$TRUSTED_ORIGIN` in shell examples. Identifiers such as `{id}` and `{client_id}` must come from your own verified transaction or authorized metadata. Fields in angle brackets are redacted values. Examples are transport illustrations and never execute on this site.

`Browser GET` uses the current first-party Secure/HttpOnly cookies where applicable. `Browser JSON` adds the exact `Origin` header and `Content-Type: application/json`. Never export the cookies to automation. `Agent JSON` is for the enabled local or test runtime with those same-origin headers, `X-Walletgate-Agent: 1` and its own protected cookies. `Form` means `Content-Type: application/x-www-form-urlencoded` on a protocol POST. `Bearer` means `Authorization: Bearer <authorized access token>` from that caller. Application write requests with a JSON body use `Content-Type: application/json`. Send `Accept: application/json` for JSON responses. Authorization can redirect the browser instead. Response samples omit credentials and nonessential fields.

### OIDC sign-in {#oidc-sign-in}

1. Register the relying party using an authorized IAT and exact HTTPS callback. The confidential client stores its own credential server-side. An OIDC sign-in authenticates a person to that client and does not give the relying party application-management access.
2. Read [discovery](#get-api-auth-well-known-openid-configuration). Confirm its `issuer`, `authorization_endpoint`, `token_endpoint`, `jwks_uri`, `userinfo_endpoint` and `revocation_endpoint` against the expected identity origin. Keep the issuer exact across restarts.
3. Generate fresh state, a nonce and a PKCE verifier using your OIDC client library. Compute an S256 code challenge. Redirect the user's browser to [authorize](#get-api-auth-oauth2-authorize) with `client_id`, exact `redirect_uri`, `response_type=code`, `scope=openid`, `state`, `nonce`, `code_challenge` and `code_challenge_method=S256`. Add `offline_access` only when continued access is required. The user authenticates and reviews consent at the service-supplied link.
4. At your callback, validate the returned state. On denial, stop. On success exchange the one-time code using the same redirect URI and original PKCE verifier with [token](#post-api-auth-oauth2-token). Authenticate as the registered client. With your OIDC library and the advertised JWKS, verify the ID token signature, exact issuer, expected audience, expiry and nonce. The canonical user subject is the verified lowercase Ethereum address.
5. To read management data, obtain a separate owner or delegated grant with the correct read permission. A relying-party token cannot list applications. With an authorized management token, call [GET /api/applications](#get-api-applications) then read the permitted [item](#get-api-applications-client-id). A read-only grant cannot change the application, a second wallet cannot access the first wallet's application, and a machine can read at most its approved self-registration via the item route.

### Protocols and lifetimes {#protocols}

| Grant and caller | Audience or boundary | Lifetime and renewal |
| --- | --- | --- |
| Authorization Code + PKCE, confidential relying party | `openid` and optional `offline_access` | Code lasts 60 seconds. ID and access tokens last up to 15 minutes. Approved refresh rotates within one seven-day absolute family limit. |
| Authorization Code + PKCE, delegated CLI | `urn:walletgate:management` and approved targets | Access lasts up to 15 minutes. Refresh rotates, with seven days of inactivity and a 30-day maximum grant lifetime. |
| Device Authorization, delegated CLI | `urn:walletgate:management`, same approved targets | Device request lasts five minutes. Honor its interval and `slow_down` response. The approved grant follows the delegated token limits. |
| Client Credentials, machine | `urn:walletgate:self-management`, own client ID and selected operation | Fifteen-minute access token, no refresh or ID token. Permission changes control future issuance. Existing tokens retain their issued permissions until expiry or deletion of the registration. |
| Wallet Session, enabled autonomous runtime | `urn:walletgate:agent-management`, wallet owner and approved scope | Access lasts up to 15 minutes and cannot outlive its session. No refresh token. Reuse the trusted session or sign in again when authorized. |

A replayed rotating refresh credential can invalidate the affected family. Serialize refresh, keep only the latest successful credential and reauthorize if rotation cannot be confirmed. Revocation affects the related family, grant or token within that caller's authority. Browser logout and OAuth revocation are distinct.

### Security and permissions {#security}

Treat approval URLs as interaction handles rather than credentials. Preserve callback URI, browser transaction, state, verifier, issuer and user bindings. Store secrets only with the relying-party service or protected CLI state. Machine requests use approved self-operations. Owner/agent scopes such as `clients:read` and `clients:update` are separate. A delegated management token also needs the per-application permission behind that grant. Registration needs a valid single-use IAT. Confirm issuer, exact target and the irreversible intent before deletion.

### Errors and recovery {#errors}

`400` indicates invalid input, scope, grant or selection. `401` indicates a missing or expired credential or an invalid proof. `403` is an origin, session binding or authority denial. `404` can hide a foreign or unauthorized target. `409` means the interaction, request or authorization changed. Reload or reconcile. `410` means a transaction expired or was consumed. For `429` observe `Retry-After`. For `5xx` check service state and reconcile ambiguous writes. Retry registration only with the same stable request ID and identical metadata. A lost one-time secret cannot be recovered by replay.

## Operation index {#operation-index}

**Identity** · [GET /api/auth/.well-known/openid-configuration](#get-api-auth-well-known-openid-configuration) · [GET /api/auth/oauth2/userinfo](#get-api-auth-oauth2-userinfo) · [POST /api/auth/oauth2/userinfo](#post-api-auth-oauth2-userinfo) · [GET /api/auth/jwks](#get-api-auth-jwks)

**Authentication** · [POST /api/challenge](#post-api-challenge) · [POST /api/verify](#post-api-verify) · [POST /api/logout](#post-api-logout) · [GET /api/session](#get-api-session) · [POST /api/wallet-rpc](#post-api-wallet-rpc) · [POST /api/qr/create](#post-api-qr-create) · [POST /api/qr/inspect](#post-api-qr-inspect) · [POST /api/qr/status](#post-api-qr-status) · [POST /api/qr/cancel](#post-api-qr-cancel) · [POST /api/qr/challenge](#post-api-qr-challenge) · [POST /api/qr/approve](#post-api-qr-approve) · [POST /api/qr/reject](#post-api-qr-reject) · [POST /api/qr/complete](#post-api-qr-complete) · [POST /api/auth/agent/challenge](#post-api-auth-agent-challenge) · [POST /api/auth/agent/verify](#post-api-auth-agent-verify) · [POST /api/auth/agent/logout](#post-api-auth-agent-logout)

**Authorization** · [GET /api/auth/oauth2/authorize](#get-api-auth-oauth2-authorize) · [POST /api/auth/oauth2/authorize](#post-api-auth-oauth2-authorize) · [POST /api/auth/oauth2/token](#post-api-auth-oauth2-token) · [POST /api/auth/oauth2/revoke](#post-api-auth-oauth2-revoke) · [POST /api/auth/device/code](#post-api-auth-device-code) · [POST /api/management/iat](#post-api-management-iat) · [GET /api/management/authorizations](#get-api-management-authorizations) · [POST /api/management/authorizations/{id}](#post-api-management-authorizations-id) · [GET /api/management/machine/authorizations](#get-api-management-machine-authorizations) · [POST /api/management/machine/authorizations/{id}](#post-api-management-machine-authorizations-id) · [GET /api/authorization/{id}](#get-api-authorization-id) · [POST /api/authorization/{id}](#post-api-authorization-id) · [GET /api/management/approval/{id}](#get-api-management-approval-id) · [POST /api/management/approval/{id}](#post-api-management-approval-id) · [GET /api/management/machine/approval/{id}](#get-api-management-machine-approval-id) · [POST /api/management/machine/approval/{id}](#post-api-management-machine-approval-id) · [GET /api/management/device/session](#get-api-management-device-session) · [POST /api/management/device](#post-api-management-device)

**Application Management** · [GET /api/applications](#get-api-applications) · [POST /api/applications](#post-api-applications) · [GET /api/applications/{client_id}](#get-api-applications-client-id) · [PATCH /api/applications/{client_id}](#patch-api-applications-client-id) · [DELETE /api/applications/{client_id}](#delete-api-applications-client-id) · [POST /api/management/machine/registrations](#post-api-management-machine-registrations) · [GET /api/management/machine/registrations/{id}](#get-api-management-machine-registrations-id) · [POST /api/management/machine/registrations/{id}](#post-api-management-machine-registrations-id)

## Identity {#identity}

### GET /api/auth/.well-known/openid-configuration {#get-api-auth-well-known-openid-configuration}

`GET /api/auth/.well-known/openid-configuration`. Anonymous JSON. Discover the exact issuer and authorization, token, UserInfo, revocation, JWKS and device URLs. No parameters. Sample response `200 {"issuer":"https://id.walletauth.dev/api/auth"}` with endpoint and grant metadata. Reject a mismatch before sending credentials.

### GET /api/auth/oauth2/userinfo {#get-api-auth-oauth2-userinfo}

`GET /api/auth/oauth2/userinfo`. Relying-party Bearer with an active `openid` access token. No body or query. Sample response `200 {"sub":"<verified lowercase wallet address>"}`. An expired, revoked or unrelated token returns `401`. Renew within the authorized flow.

### POST /api/auth/oauth2/userinfo {#post-api-auth-oauth2-userinfo}

`POST /api/auth/oauth2/userinfo`. Relying-party Bearer and optional empty form. For a nonempty body use Form without duplicate keys. Sample request body is empty. Example response `200 {"sub":"<verified lowercase wallet address>"}`. Correct `400` form errors and renew after `401`.

### GET /api/auth/jwks {#get-api-auth-jwks}

`GET /api/auth/jwks`. Anonymous JSON. No arguments. Sample response `200 {"keys":[{"kty":"RSA","alg":"RS256","kid":"<key id>"}]}` with public key parameters. Reload once for an unknown `kid` and fail verification if it is absent.

## Authentication {#authentication}

### POST /api/challenge {#post-api-challenge}

`POST /api/challenge`. Browser JSON, start SIWE for the selected wallet. Example `{"address":"<Ethereum address>","chainId":1}`. Success `200` returns `message`, `address`, `expiresAt` and a protected attempt cookie. On `400` correct the address or chain and request a fresh challenge.

### POST /api/verify {#post-api-verify}

`POST /api/verify`. Browser JSON with the attempt cookie from `/api/challenge`. Example `{"message":"<exact SIWE message>","signature":"<wallet signature>"}`. Success `200 {"success":true}` establishes the browser session. On `401` review and sign a fresh challenge at the intended domain.

### POST /api/logout {#post-api-logout}

`POST /api/logout`. Browser JSON with the current session. Example `{}`. Success `200 {"success":true}` clears browser session cookies. On `400` report failure. An agent session uses its own logout route.

### GET /api/session {#get-api-session}

`GET /api/session`. Browser GET with the current session. No body. Example `200 {"address":"<verified wallet address>"}`. A `401` means sign in through the browser on the intended origin.

### POST /api/wallet-rpc {#post-api-wallet-rpc}

`POST /api/wallet-rpc`. Browser JSON on the trusted origin, for `eth_chainId` only. Example `{"method":"eth_chainId","params":[]}`. Success `200 {"result":"0x1"}`. `400` rejects other RPC methods, `503` means no configured RPC, and `502` means unavailable or wrong network. Ask the operator to check its Ethereum Mainnet provider.

### POST /api/qr/create {#post-api-qr-create}

`POST /api/qr/create`. Browser JSON initiating a QR flow. Example `{}`. Success `200` returns `id`, confirmation, `expiresAt`, `state`, `origin` and `approvalUrl` with `/#approve={id}`. It binds the request to the initiating browser and replaces its older request. On `429`, wait and restart.

### POST /api/qr/inspect {#post-api-qr-inspect}

`POST /api/qr/inspect`. Phone Browser JSON. Example `{"id":"<QR id>"}`. Success `200` returns the transaction's `id`, `confirmation`, `expiresAt`, `state` and `origin`, without an authenticated session. On `410`, ask the desktop to start a fresh flow.

### POST /api/qr/status {#post-api-qr-status}

`POST /api/qr/status`. Initiating Browser JSON and its owner cookie. Example `{"id":"<QR id>"}`. Success `200` returns the transaction presentation and `state`, for example `pending` or `approved`. On `410`, restart from the initiating browser. Honor `429` backoff.

### POST /api/qr/cancel {#post-api-qr-cancel}

`POST /api/qr/cancel`. Initiating Browser JSON and its owner cookie. Example `{"id":"<QR id>"}`. Success `200 {"success":true}` removes the transaction. On `410`, treat the request as unavailable and create a new one only if needed.

### POST /api/qr/challenge {#post-api-qr-challenge}

`POST /api/qr/challenge`. Phone Browser JSON for a pending QR transaction. Example `{"id":"<QR id>","address":"<Ethereum address>","chainId":1}`. Success `200` returns presentation fields, normalized `address`, the exact SIWE `message` and a phone-binding cookie. On `410` restart on the desktop.

### POST /api/qr/approve {#post-api-qr-approve}

`POST /api/qr/approve`. Phone Browser JSON and binding cookie. Compare the confirmation before signing. Example `{"id":"<QR id>","message":"<exact SIWE message>","signature":"<wallet signature>","confirmation":"<matching display code>"}`. Success `200 {"success":true}` marks approval for the original desktop. On `401` or `410`, stop and begin a fresh confirmed flow.

### POST /api/qr/reject {#post-api-qr-reject}

`POST /api/qr/reject`. Phone Browser JSON and the binding cookie. Example `{"id":"<QR id>"}`. Success `200 {"success":true}` deletes the pending request. A `410` means the request is already unavailable.

### POST /api/qr/complete {#post-api-qr-complete}

`POST /api/qr/complete`. Initiating Browser JSON with its owner cookie after approval. Example `{"id":"<QR id>"}`. Success `200 {"success":true}` redeems the request once and establishes the desktop session. On `410`, restart; Only the initiating browser can redeem it.

### POST /api/auth/agent/challenge {#post-api-auth-agent-challenge}

`POST /api/auth/agent/challenge`. Enabled Agent JSON for the runtime's wallet. Example `{"address":"<Ethereum address>","chainId":1}`. Success `200` returns the exact SIWE `message`, `address`, `expiresAt` and protected attempt binding. `404` means disabled. `403` means untrusted request. Stop on either.

### POST /api/auth/agent/verify {#post-api-auth-agent-verify}

`POST /api/auth/agent/verify`. Enabled Agent JSON with its attempt cookie. Example `{"message":"<exact agent SIWE message>","signature":"<wallet signature>"}`. Success `200 {"success":true,"expires_at":0}` sets the protected agent session, where the real expiry is an epoch timestamp. On `401`, discard the failed attempt and sign only a fresh challenge.

### POST /api/auth/agent/logout {#post-api-auth-agent-logout}

`POST /api/auth/agent/logout`. Enabled Agent JSON with a protected agent session cookie. Example `{}`. Success `200 {"success":true}` invalidates the session and its authority. On `401`, report that the server did not recognize the session. Do not claim a confirmed revocation.

## Authorization {#authorization}

### GET /api/auth/oauth2/authorize {#get-api-auth-oauth2-authorize}

`GET /api/auth/oauth2/authorize`. Browser navigation for a registered relying party, or CLI PKCE using its distinct resource. Example query `client_id=<id>&response_type=code&redirect_uri=<encoded URI>&scope=openid&state=<state>&nonce=<nonce>&code_challenge=<S256>&code_challenge_method=S256`. The CLI uses `client_id=walletgate-cli`, loopback `/callback`, required `clients:manage offline_access`, optional `clients:register`, `resource=urn:walletgate:management`, and optional `walletgate_label` or `walletgate_replace`. `302` leads to the appropriate consent fragment. Correct `400` parameters before starting again.

### POST /api/auth/oauth2/authorize {#post-api-auth-oauth2-authorize}

`POST /api/auth/oauth2/authorize`. Relying-party browser Form alternative to GET. Put the same OIDC fields in the form body, with no query or duplicates. Supports `prompt=login`, `consent` or `none`, and integer `max_age`, subject to normal validation. `302` leads to `/#authorize={id}` or a protocol redirect. Invalid scope or body returns `400`. Delegated PKCE uses GET.

### POST /api/auth/oauth2/token {#post-api-auth-oauth2-token}

`POST /api/auth/oauth2/token`. Form token exchange. Use the matching client authentication and [grant-specific fields](#token-grant-examples). Responses can include `access_token`, `token_type`, `expires_in`, `scope`, `id_token` or `refresh_token` according to grant. Never log credentials. For `400 invalid_grant` inspect code expiry, original verifier and redirect or restart authorization. For device pending or slow-down, follow the instructed polling interval.

### POST /api/auth/oauth2/revoke {#post-api-auth-oauth2-revoke}

`POST /api/auth/oauth2/revoke`. Form with `token` and optional `token_type_hint`. Authenticate the confidential relying party with its registered client method. The delegated CLI supplies `client_id=walletgate-cli` and typically the refresh credential. Eligible agent uses `client_id=walletgate-agent` for its access token. Example `token=<credential>&token_type_hint=refresh_token`. Successful response `200 {}`. On failure preserve credentials for retry or use the authorized browser revoke view.

### POST /api/auth/device/code {#post-api-auth-device-code}

`POST /api/auth/device/code`. Unauthenticated delegated CLI Form. Example `client_id=walletgate-cli&resource=urn:walletgate:management&scope=clients:manage%20offline_access`. Optionally add `clients:register`, `walletgate_label` and original `walletgate_replace`. `200` returns `device_code`, `user_code`, `verification_uri`, optional `verification_uri_complete`, `expires_in` and `interval`. Show only the public code and URL. `400` means fix client, resource or scopes.

### POST /api/management/iat {#post-api-management-iat}

`POST /api/management/iat`. Delegated Bearer with separate registration consent, or enabled owner Agent Bearer with `clients:register` and exact validated registration metadata. Example delegated JSON `{}`. Agent JSON uses the name, redirects, request ID and optional machine profile shown for registration. `201` returns `initial_access_token` and `expires_at`. Limited to one registration. On `403`, obtain the appropriate explicit authorization. On `429` honor the wait.

### GET /api/management/authorizations {#get-api-management-authorizations}

`GET /api/management/authorizations`. Browser GET with owner SIWE session. The request has no query or body. The response is `200 {"authorizations":[]}` or records with `id`, `label`, permissions, registration, creation, last use, expiry and active status. `401` means restore owner sign-in.

### POST /api/management/authorizations/{id} {#post-api-management-authorizations-id}

`POST /api/management/authorizations/{id}`. Browser JSON with owner session and the selected grant ID from the list. Example `{}`. `200 {"revoked":true}` revokes only that grant. On `404` check the signed-in owner and selected authorization.

### GET /api/management/machine/authorizations {#get-api-management-machine-authorizations}

`GET /api/management/machine/authorizations`. Browser GET for the verified owner. Example `200 {"address":"<owner>","clients":[]}`. Entries include `clientId`, `name`, `operations`, `revision` and a session-bound `review`. A `needsLogin` response requires wallet sign-in.

### POST /api/management/machine/authorizations/{id} {#post-api-management-machine-authorizations-id}

`POST /api/management/machine/authorizations/{id}`. Browser JSON for the same owner and reviewed client ID. Example `{"operations":["read"],"revision":1,"review":"<review handle>"}`. `200 {"saved":true}` changes the approved set. An empty set revokes self-management. On `409`, reload the current permissions and review again.

### GET /api/authorization/{id} {#get-api-authorization-id}

`GET /api/authorization/{id}`. Browser GET with the original authorization binding and sign-in cookie. No body. `200` returns `clientId`, name, verified address, `scopes` and expiry, or `needsLogin`/`fresh`. A `403`/`410` requires restarting from the relying party in the correct browser.

### POST /api/authorization/{id} {#post-api-authorization-id}

`POST /api/authorization/{id}`. Browser JSON after the same session reviewed consent. Example `{"accept":true}` or `false` for denial. `200` returns a redirect result with a validated callback URL. Apply state verification on callback. On `409` review the current session. On `410` start again.

### GET /api/management/approval/{id} {#get-api-management-approval-id}

`GET /api/management/approval/{id}`. Browser GET with login binding and verified owner session. No body. `200` returns requester label, expiry, address, available clients, registration availability and optional replacement, or `needsLogin`. `403`/`410` means use the originating browser or start a new CLI login.

### POST /api/management/approval/{id} {#post-api-management-approval-id}

`POST /api/management/approval/{id}`. Browser JSON with the reviewed owner session and CLI binding. Example `{"accept":true,"registration":false,"permissions":{"example-client-id":["read"]}}`. `200` returns the callback redirect. Refusal returns an OAuth error callback. On `400` review the owner-approved selection, `409` review again, or `410` start over.

### GET /api/management/machine/approval/{id} {#get-api-management-machine-approval-id}

`GET /api/management/machine/approval/{id}`. Browser GET with the verified owner. `200` returns reviewed `input`, `address`, requester and expiry, or `needsLogin`. On `404`, check owner and expiry and start again if appropriate.

### POST /api/management/machine/approval/{id} {#post-api-management-machine-approval-id}

`POST /api/management/machine/approval/{id}`. Browser JSON with the reviewed session. Example `{"accept":true,"operations":["read"]}` using only operations from the request. `200 {"approved":true}` records approval. `401` requires sign-in. `409` requires a fresh review.

### GET /api/management/device/session {#get-api-management-device-session}

`GET /api/management/device/session`. Browser GET from `/device`. No arguments. Sample response `200 {"needsLogin":true}`. Sign in at the same origin before reviewing a code.

### POST /api/management/device {#post-api-management-device}

`POST /api/management/device`. Browser JSON with a verified session. Review `{"action":"review","user_code":"<display code>"}` to receive the request label, owner, available clients and expiry. Decide with `{"action":"decide","user_code":"<display code>","accept":true,"offline":true,"confirmed":true,"registration":false,"permissions":{}}`. Chosen per-app permissions can be supplied. `200` returns approval and status message. `{"action":"release","user_code":"<display code>"}` releases a review where eligible. A `409` requires review, `410` restart, and `429` requires waiting.

### Token grant examples {#token-grant-examples}

Each row is an example Form request to `POST /api/auth/oauth2/token`. Angle brackets are placeholders. The configured identity service issues tokens only after the relevant grant and client checks.

| Grant | Caller and example form |
| --- | --- |
| OIDC Authorization Code | Confidential client authentication, normally Basic. `grant_type=authorization_code&code=<code>&redirect_uri=<exact registered URI>&code_verifier=<original verifier>`. With `openid`, verify the returned ID token. With approved `offline_access`, keep the new refresh credential protected. |
| Delegated Authorization Code | CLI public client. `grant_type=authorization_code&client_id=walletgate-cli&resource=urn:walletgate:management&code=<code>&redirect_uri=<original loopback callback>&code_verifier=<verifier>`. Returns delegated credentials and grant metadata after approval. |
| Refresh Token | Authenticate as the original client. `grant_type=refresh_token&refresh_token=<current refresh credential>`. The delegated CLI also sends its `client_id` and `resource=urn:walletgate:management`. Never widen scope or replay a consumed token. |
| Device Authorization | CLI public client. `grant_type=urn:ietf:params:oauth:grant-type:device_code&client_id=walletgate-cli&device_code=<confidential code>&resource=urn:walletgate:management`. Poll only at the authorized interval and handle denial or expiry without persisting new credentials. |
| Client Credentials | Authenticate with the approved method. `grant_type=client_credentials&resource=urn:walletgate:self-management&scope=clients:read`. For `client_secret_post` include `client_id` and `client_secret` in the form. For `private_key_jwt` use `client_id`, `client_assertion_type=urn:ietf:params:oauth:client-assertion-type:jwt-bearer` and the approved `client_assertion` bound to this token endpoint. Use an established client library. |
| Agent Wallet Session | Enabled agent uses its protected agent session cookie, exact origin, `X-Walletgate-Agent: 1` and Form. `grant_type=urn:walletgate:oauth:grant-type:wallet-session&client_id=walletgate-agent&resource=urn:walletgate:agent-management&scope=clients:read`. Never send a password or client secret for this public runtime. |


## Application Management {#application-management}

### GET /api/applications {#get-api-applications}

`GET /api/applications`. Authorized Agent or delegated Bearer. The former needs `clients:read`. The latter needs the management grant and approved read targets. No query or body. Sample `200 {"applications":[{"clientId":"example-client-id","name":"Demo"}]}` or an empty list. Wrong token returns `401`. Machine credentials cannot list.

### POST /api/applications {#post-api-applications}

`POST /api/applications`. Bearer IAT with explicit registration authority and JSON. Example `{"name":"Demo","redirectUris":["https://example.test/callback"],"requestId":"123e4567-e89b-42d3-a456-426614174000"}`. Add the reviewed `machine` fields below when applicable. `201` includes `application`, `replayed` and a one-time `clientSecret` if issued. A reconciled response exposes public metadata only. On `401` obtain authorized IAT. On an ambiguous result retry only the original ID and metadata.

### GET /api/applications/{client_id} {#get-api-applications-client-id}

`GET /api/applications/{client_id}`. Bearer for this exact authorized ID. Agent `clients:read`, delegated read on target or machine self-read. Example `200 {"application":{"clientId":"example-client-id","name":"Demo","redirectUris":["https://example.test/callback"]}}`. `404` hides a missing or unauthorized app. Check owner, target and grant.

### PATCH /api/applications/{client_id} {#patch-api-applications-client-id}

`PATCH /api/applications/{client_id}`. Application write with authorized Bearer, JSON and `clients:update` or delegated target update. Machine can update only its own approved application. Example `{"name":"Demo","redirectUris":["https://example.test/new-callback"]}` replaces the complete set. `200 {"clientId":"example-client-id","outcome":"updated"}`. On `404` verify authorization. On uncertainty perform an authorized GET.

### DELETE /api/applications/{client_id} {#delete-api-applications-client-id}

`DELETE /api/applications/{client_id}`. Authorized Bearer with delete permission and `X-Walletgate-Confirm-Delete: <same client ID>` after explicit confirmation. No body. Example `200 {"clientId":"example-client-id","outcome":"deleted"}`. Applies only to the authorized exact owned or machine self-target. On `400`/`404`, check confirmation and grant. Verify ambiguous results by an authorized read.

### POST /api/management/machine/registrations {#post-api-management-machine-registrations}

`POST /api/management/machine/registrations`. Delegated Bearer with registration consent and validated registration JSON including `machine`. Example registration fields below. `201` returns `id`, `approval_url` for `/#machine={id}` and `expires_at`. Give the human the generated link. `403` means consent is missing. `429` means wait.

### GET /api/management/machine/registrations/{id} {#get-api-management-machine-registrations-id}

`GET /api/management/machine/registrations/{id}`. Delegated Bearer for the initiating grant. No body and exact transaction ID. Sample `200 {"status":"pending","expires_at":0}` with the actual epoch expiry. On `404`, verify the original grant and expiry before restarting.

### POST /api/management/machine/registrations/{id} {#post-api-management-machine-registrations-id}

`POST /api/management/machine/registrations/{id}`. JSON with the same delegated registration grant after approved review. Example `{}`. `201` returns the protected `initial_access_token` and `expires_at`. On `409`, confirm the transaction is approved and the IAT was not already issued. On `404`, check the original grant and expiry.

### Registration fields and machine profile {#registration-fields}

A registration uses a trimmed display `name` of 1–100 characters, the full `redirectUris` array and a stable UUID `requestId`. OIDC requires 1–10 distinct exact HTTPS redirects, each at most 2,048 characters, on non-loopback hosts. They cannot contain credentials, fragments or wildcards. For self-management, include machine fields like `{"machine":{"authMethod":"client_secret_basic","operations":["read"],"oidc":true}}` alongside the registration. Use `client_secret_post` or `private_key_jwt` only when approved. With `private_key_jwt`, include the validated inline public `jwks` with 1–5 keys. For machine-only registrations set `oidc` to false and use an empty redirect set. A delegated machine registration needs a human-approved request before IAT issuance. For an enabled agent, the IAT is bound to the owner and exact metadata. Keep the stable request ID for reconciliation.
