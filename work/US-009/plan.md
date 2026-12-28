# Delivery plan — US-009

WalletAuthDev approved the supplied US-009 scope on 2026-12-28. The branch carries forward the verified US-008 acceptance record `9337d71` on top of upstream `c5c9d8b`.

## Scope

Keep Hugo and Hextra. Use `website/content/` for Home and Get Started, `knowledge/public/` for the Skills, CLI and API pages, and `website/sources/` for the route retirement map and search destinations. Replace the former mounted page collections with the new articles and keep the existing version-verified Skill mirror as distribution files. Expand shared release and issuer facts during the build so HTML, Markdown and indexes use identical inputs. Update the existing public-document path used by the US-008 HTTPS fixture and operator guide. The server, identity UI, CLI implementations, canonical Skill, local adapter, package releases and publication workflow retain their current contracts.

## Verification plan

| Criteria | Evidence |
|---|---|
| AC-01–05 | Exact HTML inventory, no-script navigation, ordered anchors, keyboard and history tests, search and responsive audit |
| AC-06–10 | Verified release and supported target install fixtures, existing executable command coverage, rendered instructions and read results |
| AC-11–14 | Compare method/path and CLI coverage, reuse actual issuer/application/consent fixtures, scan generated assets and transcripts |
| AC-15–18 | Compare the published and new route inventories, verify HTML/Markdown and indexes, rebuild and exercise local transfer and rollback |

Run the full repository verification and validate the exact diff. The live Pages deployment will follow a separately reviewed upstream merge.
