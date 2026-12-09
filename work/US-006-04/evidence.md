# Verification evidence — US-006-04

Status: BOOTSTRAP VERIFIED

## Context and provenance

- The maintainer authorized staging of the reviewed local bootstrap tarball, including npm's first-package placeholder. The hosted release workflow and final release approvals are separate.
- The maintainer supplied the authenticated output of `npm stage list walletauth-cli`. The stage receipt below records that observation.
- The cloud session verified the reviewed tarball against `checksums.sha256` and recomputed SHA-1. It matches the shasum in the maintainer's receipt. The local tarball was built from commit `0244a5df00550d50c4579976b98029d87e91dc41`.
- Public `npm owner ls walletauth-cli` verified `walletauthdev` as owner. Public `npm view walletauth-cli versions dist-tags --json` listed only `0.0.0-stage`, which also held the `latest` dist-tag.
- GitHub repository inspection verified `WalletAuthDev/walletauth`, `WalletAuthDev/cli`, and `WalletAuthDev/skills`. The existing downstream `publish.yml` handles GitHub release publication. npm staging for US-006-04 and its stage-only Trusted Publisher configuration are pending.
- The maintainer supplied GitHub App slug `walletauth-release-sync` and App ID `6132462`. The cloud GitHub connector received HTTP 404 from the App lookup. Its installation list exposed only the Codex connector. The maintainer confirmed that the private App is installed on only `WalletAuthDev/cli` and `WalletAuthDev/skills`. Installation-token permission checks in the hosted workflows remain pending.

## First npm stage receipt

```json
{
  "stageId": "32336cc8-9364-4573-9359-149cb32db698",
  "package": "walletauth-cli",
  "version": "0.1.0",
  "status": "staged",
  "tag": "latest",
  "access": "public",
  "stagedAt": "2026-12-08T15:01:13.257Z",
  "stagedBy": "walletauthdev",
  "sha1": "aa5f97a2ac0418d39d44021e1fec30ed76221415",
  "reviewedTarballSha256": "88846365ed5e74f4116a72af5e0400ce90596178ef6f508385748783a3cc9e8b",
  "receiptSource": "Maintainer-supplied authenticated npm stage list output"
}
```

## Acceptance matrix

| AC ID | Result |
|---|---|
| AC-0801 | The registry identifies the unscoped package and confirms maintainer ownership. |
| AC-0808 | Recorded the first stage and matched the receipt's shasum to the reviewed bytes locally. Automated staging evidence remains pending. |
| AC-0811 | The only public version observed was npm's placeholder. Version 0.1.0 remains staged in the maintainer's receipt. |
| AC-0813 | First-package ownership verified. Stage-only Trusted Publishing configuration and live verification remain pending. |

## Known limitations

- The cloud session has no authenticated npm session and relied on the maintainer's receipt for stage status.
- The bootstrap artifact has no hosted attestation. The stage does not establish release-candidate publication readiness or engineering acceptance.
- The session's GitHub integration did not expose the dedicated release GitHub App configuration. GitHub returned HTTP 403 when listing Actions variables and secrets. Confirm the app and its authorized installation scope before live cross-repository validation.
