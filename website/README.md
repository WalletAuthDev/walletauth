# WalletAuth website

The canonical source is `website/` in `WalletAuthDev/walletauth`. Pinned Hugo and Hextra build semantic HTML, equivalent Markdown, a sitemap, robots.txt, a curated `llms.txt`, and the consolidated `llms-full.txt`. `knowledge/public/` is mounted for Skills, CLI and API. Home and Get Started live in `website/content/`. The five articles have matching Markdown and share release facts from the verified build input. Site interaction scripts and search data are served locally. The pinned [llms.txt proposal](https://github.com/AnswerDotAI/llms-txt/tree/005066e8407ace48dc533f188e85133ae4623242) supplies the format. The tokenizer uses locked cl100k_base and Lighthouse uses the locked npm dependency and the repository's Playwright Chromium for hosted checks. A locally supplied Chromium can be selected with `WALLETAUTH_WEBSITE_CHROMIUM`.

## Build and validate locally

Use Linux, Node.js 22 or later, npm, Python 3.11 or later, and the repository's installed root dependencies. Install Chromium with `npx playwright install --with-deps chromium`. Run `bash website/scripts/verify.sh` for the isolated website checks or `bash scripts/verify.sh` for the complete repository gate. The installer pins and checks the official Hugo tarball SHA-256.

For a production-equivalent local build, use a current GitHub CLI with `gh attestation verify` and npm 11.21.1. Access to the public GitHub and npm Sigstore services is required.

```bash
scratch=$(mktemp -d)
bash website/scripts/install-hugo.sh "$scratch/bin"
export PATH="$scratch/bin:$PATH"
npm ci --prefix website --ignore-scripts
node website/scripts/resolve-release.mjs > "$scratch/release.json"
python3 website/scripts/site.py "$scratch/publication" --revision "$(git rev-parse HEAD)" --release "$scratch/release.json"
python3 -m http.server --bind 127.0.0.1 --directory "$scratch/publication/site" 8000
```

The resolver verifies the existing public npm provenance, GitHub attestations, intended artifact bytes and the Skills catalog on its verified main commit. It fails closed if any source is unavailable, staged, draft, inconsistent or superseded. A reviewed `withdrawnVersions` policy entry can remove the current recommendation. The website mirrors only complete verified public Skill releases, preserving each pinned version and exact file inventory. The homepage uses the issuer qualification from that release’s canonical Skill reference. An explicit withdrawal removes the current recommendation and accessible mirror for that version while retaining its digests in the history. The release's pinned source commit, upstream commit, catalog commit, exact release and artifact digest are recorded in the generated manifest. The content hashes exclude the manifest itself. No build timestamp is generated.

## Authorized Pages setup

The installed standing policy is `P2-v1`. A reviewed merge into protected `WalletAuthDev/walletauth/main` triggers the website build when the website or shared public knowledge changes. The workflow verifies release eligibility and publishes the generated site together with the three verifier scripts from that reviewed source revision. The destination runs its installed Pages workflow on the resulting push.

1. In the designated Pages repository, initialize a reviewed `main` with minimal deployment infrastructure. Install `distribution/deploy-pages.yml` as `.github/workflows/deploy-pages.yml` for a new repository, and create `.github/scripts/` with the reviewed verifier. The existing destination already has this bootstrap workflow. Keep changes to the verifier scripts in the upstream repository. Normal publication verifies the bootstrap bytes and writes only `site/`, `publication-manifest.json`, and the three named verifier scripts in `.github/scripts/`.
2. Configure Pages to use GitHub Actions. Verify the custom domain `walletauth.dev` with the GitHub account owner and DNS provider, then verify TLS and enable HTTPS. Restrict the `github-pages` environment to `main`. Ensure other Pages repositories cannot conflict with the canonical origin.
3. Configure an independently scoped GitHub App installed on the destination only with Contents write. Store its ID and private key as `WEBSITE_APP_ID` and `WEBSITE_APP_PRIVATE_KEY` in the upstream `website-publication` environment, restricted to protected `main`. Authorize the generated snapshot advance according to the destination branch policy. A rejection from a protected branch is a blocker and must be resolved with the maintainer.
4. Optionally install the reviewed `distribution/notify-release.yml` in the Skills catalog to signal a successful verified main push. Separately authorize its App only on the canonical repository, with the Contents write permission GitHub requires for repository dispatch. Keep its credentials in the Skills `website-release-signal` environment. The signals carry no authority over publication inputs. The website also reconciles daily and when eligible source or availability records change.
5. Keep `WEBSITE_PUBLICATION_POLICY=P2-v1` in both repositories. The snapshot schema version identifies the file format, including the verified public Skill mirror. Pages verifies the actual public resources after deployment. Use Google Search Console and Bing Webmaster Tools only after their account configuration is authorized. Add a reviewed public `indexNowKey` to the website policy if IndexNow ownership has been configured. The separate `notify-search` job submits changed canonical URLs after verification.

For a local production-equivalent build, pass `--retained <Pages checkout>` to `site.py` to carry the older pinned Skill files forward. The release resolver's JSON is a build input. The snapshot publishes the verified inventory and eligible bytes without including the resolver JSON itself. Index and homepage token counts use `cl100k_base`.

The source job checks the exact destination workflow, verifies the snapshot and prepares the destination commit before requesting the existing App token. Updates to the approved verifier scripts travel with the snapshot in the same commit. An unchanged snapshot skips the push. Reconciliation runs daily at 04:37 UTC and also on an eligible catalog signal. Withdrawals are reviewed in `sources/policy.json`. After a withdrawal, verify that both current and versioned entries have the expected availability and record the deployment evidence.

## Recover or restore

If transfer fails, inspect the source run and the destination policy. For an unchanged verified snapshot, retry Pages deployment in the destination from the retained main snapshot. The destination applies an exact byte check and bounded post-deployment retries. A notification failure can be retried independently and does not roll back a verified deployment.

For a restore, select a retained destination commit and run the source release workflow with its `restore` SHA. The job requires the commit in destination history, verifies the snapshot bytes and rechecks current release eligibility and policy. It transfers the snapshot in a new normal commit. Historical snapshots that no longer match the current eligible CLI and Skill are unsuitable for restoration as current advice.

## External search evaluation

Use the versioned [benchmark](sources/search-benchmark.json) after public deployment. Sample up to three independent fresh sessions per prompt and platform. Record each observation as a JSON line containing `platform`, `mode`, `promptId`, `prompt`, `trial`, `date`, `region`, `freshSession`, `classification`, `citedUrls`, `claims`, and `metrics`. Use `classification: unavailable` where access is unavailable and leave unobservable metrics null.

Use `discovery` when the response finds WalletAuth, `officialCitation` when the answer cites its canonical site or verified repository, `capabilityAccuracy` when material claims match supported functionality, `relevance` when the result answers the prompt, `skillDiscovery` when it identifies the usable official Skill, and `freshness` when it reports a verified current release or correct availability. Direct URL retrieval and domain-restricted queries are ineligible for unbranded discovery. Process observations with `python3 website/scripts/search-report.py observations.jsonl`; it reports each metric using eligible observations as the denominator and counts unavailable observations separately. Evaluate Google Search and Bing Search separately from AI search and record available webmaster reports.
