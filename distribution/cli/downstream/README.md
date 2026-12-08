# WalletAuth CLI

The WalletAuth CLI performs autonomous identity, authentication and authorized application management against an enabled compatible WalletAuth issuer. Use an explicitly trusted issuer. The [WalletAuth repository](https://github.com/WalletAuthDev/walletauth) owns source, CLI code, packaging and release workflow templates. This repository distributes reviewed CLI builds. Report defects against the canonical source.

## Install a reviewed version

Select a stable version from the [CLI releases](https://github.com/WalletAuthDev/cli/releases). The release manifest identifies the source commit, GitHub workflow run, supported environment, compatible issuer capabilities, matching skill version and artifact digests. Linux with Node.js 22.22.0 or later, npm 10 or later, and util-linux `flock` is the existing runtime baseline. The examples require a published release and use an explicit version.

Before running an artifact with access to wallet state, download the tarball and manifest and verify the published bytes. Compare the SHA-256 with the reviewed candidate record and verify both files with GitHub CLI. Set `SOURCE_SHA` from the reviewed release record independently of the artifacts.

```bash
for asset in "walletauthdev-walletauth-$VERSION.tgz" release.json; do
  gh attestation verify "$asset" --repo WalletAuthDev/walletauth \
    --signer-workflow WalletAuthDev/walletauth/.github/workflows/release-cli.yml \
    --source-ref refs/heads/main --source-digest "$SOURCE_SHA" --deny-self-hosted-runners
done
sha256sum "walletauthdev-walletauth-$VERSION.tgz"
```

The attestation and reviewed digest establish the expected artifact. Verify npm's published tarball against that same reviewed digest and check the npm provenance before using the registry or exec paths for credential operations. Use the verified local tarball if the execution path cannot be bound to reviewed bytes.

| Method | Command |
|---|---|
| npm registry | `npm install --global --ignore-scripts "@walletauthdev/walletauth@$VERSION"` |
| Isolated on-demand version check | `npm exec --yes --ignore-scripts --package="@walletauthdev/walletauth@$VERSION" -- walletauth --version` |
| Verified GitHub Release asset | `npm install --global --ignore-scripts --allow-remote=root --allow-git=none "$VERIFIED_RELEASE_ASSET_URL"` |
| Previously verified local tarball | `npm install --global --offline --ignore-scripts "./walletauthdev-walletauth-$VERSION.tgz"` |

For the GitHub URL method use npm 11.21.1 as the reference CLI for command-level remote install controls, and set `VERIFIED_RELEASE_ASSET_URL` to the exact HTTPS tarball URL under the selected release's Assets. Put a user-writable npm prefix on your PATH. Run `walletauth --version`, `walletauth --help`, and `walletauth doctor` to inspect the installation. GitHub CLI authentication may be needed for attestation queries. Ordinary CLI installation uses public artifacts.

## Configure and maintain the CLI

Use `walletauth doctor --origin ORIGIN` to check an explicitly trusted compatible local or test issuer. Initialize a new runtime only when authorized with `walletauth init --origin ORIGIN`. Use `walletauth identity` for existing identity. Perform signing, token exchange and owned-application operations through the CLI and keep credentials out of logs.

Install a reviewed compatible version explicitly to upgrade, reinstall, roll back or switch channels. Check compatibility with the existing local state and issuer first. Use a fixed external state root for the same runtime. npm uninstall affects the executable and keeps the runtime state under `${XDG_STATE_HOME:-$HOME/.local/state}/walletgate/`. The server follows its own version lifecycle.

The release records the supported matching Agent Skill. CLI installation and execution are independent of Skill installation.
