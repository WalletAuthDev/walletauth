# Delivery plan — US-006-06

WalletAuthDev supplied the complete story and explicitly approved its implementation in chat on 2026-12-15 (Asia/Shanghai). The branch starts from upstream main at `049f0eb` and carries the observed 0.1.4 version-bump merge evidence. The baseline harness passed. The 0.1.4 public release and matching catalog record are available. The Pages repository lookup returned 404.

## Placement and components

- `website/` owns Hugo authoring, site-only tooling and dependencies, publication source policy, fixtures, and destination workflow templates.
- The existing required upstream verification job runs the local website checks. The root release entry point validates a clean protected main build and uses its artifact for transfer.
- The website reads the existing CLI and Skill contracts and reuses release verification. The server, authentication UI, CLI implementation, canonical Skill, repository adapter and package format need no changes.
- Scope is declared in [scope.json](scope.json). Production configuration and publication are independently authorized by the maintainer.

## Verification

| Criteria | Verification |
| --- | --- |
| AC-01–48 | Build and serve Hugo output, verify equivalent Markdown, links, crawlability, SEO and task metadata, run real packaging and local/test agent operations through existing app tests, and audit HTML with pinned Lighthouse. |
| AC-49–80 | Verify allowed sources, protected triggers, exact CLI and Skill evidence, negative fixture paths, deterministic snapshot digests, and local destination transfer. |
| AC-81–90 | Implement deployment and production verifier. Record real deployment and webmaster evidence only after separate authorization. |
| AC-91–97 | Exercise stale, mismatched, withdrawn, and verified retained snapshots and isolate notification failures from deployment. |
| AC-98–104 | Define benchmark corpus, observation schema and metrics. Run external evaluations against a separately authorized published site. |

Run the full repository verification and record actual results before setting QA_PASSED. Compare the complete diff with the scope manifest.
