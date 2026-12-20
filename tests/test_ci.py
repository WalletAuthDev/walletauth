"""Exercise the checked-in CI trigger matrix without adding a YAML dependency.

The workflow's `on` value is an inline JSON mapping (valid YAML). Keep that
small boundary machine-readable; reject multiline extensions and other workflows
rather than silently overlooking an additional automatic trigger. GitHub itself
validates workflow execution; these tests do not authenticate human approval.
"""
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]


def triggers(source):
    declarations = re.findall(r"^on:\s*(.*)$", source, re.M)
    if len(declarations) != 1:
        raise ValueError("workflow needs one inline JSON trigger mapping")
    value = declarations[0]
    result = json.loads(value)
    if not isinstance(result, dict):
        raise ValueError("trigger mapping must be an object")
    lines = source.splitlines()
    index = next(i for i, line in enumerate(lines) if line.startswith("on:"))
    for line in lines[index + 1:]:
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if line.startswith((" ", "\t")):
            raise ValueError("multiline trigger extensions are not supported")
        break
    return result


def selected(config, event, action=None, base="main"):
    if event not in config:
        return False
    filters = config[event]
    return base in filters["branches"] and action in filters["types"]


class WorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = (ROOT / ".github/workflows/ci.yml").read_text()

    def test_only_pr_verification_is_automatically_scheduled(self):
        config = triggers(self.source)
        self.assertEqual(set(config), {"pull_request"})
        self.assertEqual(set(config["pull_request"]), {"branches", "types"})
        self.assertEqual(config["pull_request"]["branches"], ["main"])
        self.assertEqual(set(config["pull_request"]["types"]), {"opened", "synchronize", "reopened"})
        scenarios = [
            ("push", None, "feature/story", False),  # pre-approval branch push
            ("push", None, "main", False),  # merge push must not duplicate PR CI
            ("pull_request", "opened", "main", True),
            ("pull_request", "synchronize", "main", True),  # in-scope fix
            ("pull_request", "reopened", "main", True),
            ("pull_request", "opened", "other", False),
            ("pull_request", "edited", "main", False),
            ("pull_request", "closed", "main", False),
            ("pull_request_target", "opened", "main", False),
            ("issue_comment", "created", "main", False),
            ("pull_request_review", "submitted", "main", False),
            ("workflow_dispatch", None, "main", False),
        ]
        for event, action, base, expected in scenarios:
            with self.subTest(event=event, action=action, base=base):
                self.assertEqual(selected(config, event, action, base), expected)

    def test_only_reviewed_workflows_are_present(self):
        files = set((ROOT / ".github/workflows").glob("*.yml"))
        files.update((ROOT / ".github/workflows").glob("*.yaml"))
        release = ROOT / ".github/workflows/release-cli.yml"
        sync = ROOT / ".github/workflows/sync-cli.yml"
        monitor = ROOT / ".github/workflows/release-chain-status.yml"
        website_release = ROOT / ".github/workflows/website-release.yml"
        self.assertEqual(files, {ROOT / ".github/workflows/ci.yml", release, sync, monitor, website_release})
        release_triggers = triggers(release.read_text())
        self.assertEqual(set(release_triggers), {"workflow_dispatch"})
        self.assertFalse(release_triggers["workflow_dispatch"]["inputs"]["stage"]["default"])

    def test_release_chain_monitor_is_scheduled_and_read_only(self):
        monitor = (ROOT / ".github/workflows/release-chain-status.yml").read_text()
        self.assertEqual(triggers(monitor), {"schedule": [{"cron": "17,47 * * * *"}], "workflow_dispatch": {}})
        self.assertIn("github.repository == 'WalletAuthDev/walletauth' && github.ref == 'refs/heads/main'", monitor)
        self.assertIn("python3 scripts/check_release_chain.py", monitor)
        self.assertNotRegex(monitor, r"(?m)^\s+[a-z-]+:\s+write\s*$")

    def test_website_write_credentials_require_protected_main_and_approved_policy(self):
        website = (ROOT / ".github/workflows/website-release.yml").read_text()
        self.assertEqual(set(triggers(website)), {"push", "repository_dispatch", "schedule", "workflow_dispatch"})
        build, transfer = website.split("\n  transfer:\n", 1)
        for job in (build, transfer):
            self.assertIn("github.ref == 'refs/heads/main' && github.ref_protected", job)
            self.assertIn("vars.WEBSITE_PUBLICATION_POLICY == 'P2-v1'", job)
        self.assertIn("knowledge/**", triggers(website)["push"]["paths"])
        self.assertIn('pages_transfer.py "$RUNNER_TEMP/retained"', build)
        self.assertIn('pages_transfer.py "$destination" --publication "$publication"', transfer)
        self.assertIn('.github/scripts/{snapshot,production,skill_mirror}.py', transfer)
        self.assertNotIn('permission-workflows:', transfer)
        self.assertIn("if: steps.publication.outputs.changed == 'true'", transfer)
        pages = (ROOT / "website/distribution/deploy-pages.yml").read_text()
        self.assertIn("vars.WEBSITE_PUBLICATION_POLICY == 'P2-v1'", pages)
        self.assertNotIn("WEBSITE_APP_PRIVATE_KEY", build)
        self.assertIn("environment: website-publication", transfer)
        self.assertIn("repositories: walletauthdev.github.io", transfer)
        self.assertLess(transfer.index("snapshot.py verify"), transfer.index("WEBSITE_APP_PRIVATE_KEY"))
        self.assertNotIn("--force", transfer)

    def test_sync_is_limited_to_protected_main_and_the_cli_repository(self):
        sync = (ROOT / ".github/workflows/sync-cli.yml").read_text()
        config = triggers(sync)
        self.assertEqual(set(config), {"push", "workflow_dispatch"})
        self.assertEqual(config["push"], {
            "branches": ["main"],
            "paths": [
                ".github/workflows/sync-cli.yml", "cli/**", "skills/walletauth/**", "distribution/cli/**",
                "docs/AGENT_CLI_LICENSE.md", "package.json", "package-lock.json", "backend/**",
            ],
        })
        self.assertIn("github.repository == 'WalletAuthDev/walletauth' && github.ref == 'refs/heads/main'", sync)
        self.assertIn("environment: cli-sync", sync)
        self.assertIn("repositories: cli", sync)
        self.assertIn("permission-contents: write", sync)
        self.assertIn("permission-pull-requests: write", sync)
        self.assertNotIn("npm stage publish", sync)
        self.assertNotIn("scripts/verify.sh", sync)
        self.assertNotRegex(sync, r"(?m)^\s+contents:\s+write")

    def test_sync_lints_workflows_before_granting_conditional_write_access(self):
        sync = (ROOT / ".github/workflows/sync-cli.yml").read_text()
        validation = sync.split("- name: Validate the synchronized release workflows", 1)[1].split("- uses:", 1)[0]
        self.assertIn("any(.paths[]?;", sync)
        self.assertIn("if: steps.snapshot.outputs.workflows_changed == 'true'", validation)
        self.assertIn(".github/workflows/publish-coordinated.yml .github/workflows/reconcile-release.yml", validation)
        self.assertLess(validation.index("sha256sum --check"), validation.index('tar -xzf "$archive"'))
        self.assertLess(sync.index(validation), sync.index("actions/create-github-app-token"))
        self.assertIn("permission-workflows: ${{ steps.snapshot.outputs.workflows_changed == 'true' && 'write' || '' }}", sync)

    def test_sync_uses_active_branch_rules_for_native_auto_merge(self):
        sync = (ROOT / ".github/workflows/sync-cli.yml").read_text()
        self.assertEqual(re.findall(r' push origin (.+)', sync), ['"HEAD:refs/heads/$branch"'])
        self.assertIn('branch="walletauth-sync/$GITHUB_SHA"', sync)
        rules = sync.index('gh api "repos/$repository/rules/branches/main"')
        auto_merge = sync.index('gh pr merge "$pr" --repo "$repository" --auto --merge --match-head-commit "$remote"')
        authorization = sync[rules:auto_merge]
        self.assertIn('.type == "pull_request"', authorization)
        self.assertIn('.parameters.strict_required_status_checks_policy == true', authorization)
        self.assertIn('.context == "WalletAuth CLI verification" and .integration_id == 15368', authorization)
        self.assertIn('.allow_auto_merge == true', authorization)
        self.assertNotIn("--admin", sync)

    def test_both_required_checks_still_execute_real_checks(self):
        jobs = dict(re.findall(r"^  ([\w-]+):\n(.*?)(?=^  [\w-]+:\n|\Z)",
                               self.source.split("\njobs:\n", 1)[1], re.M | re.S))
        self.assertEqual(set(jobs), {"verify", "path-scope"})
        self.assertIn("name: Harness and product verification", jobs["verify"])
        self.assertIn("run: bash scripts/verify.sh", jobs["verify"])
        self.assertIn("run: npm ci", jobs["verify"])
        self.assertIn("name: PR path scope", jobs["path-scope"])
        self.assertIn("--discover-scope", jobs["path-scope"])
        self.assertIn("github.event.pull_request.base.sha", jobs["path-scope"])
        self.assertIn("github.event.pull_request.head.sha", jobs["path-scope"])
        for body in jobs.values():
            self.assertNotRegex(body, r"(?m)^\s+if:")
            self.assertNotIn("continue-on-error", body)
        self.assertIn("permissions:\n  contents: read", self.source)
        self.assertNotRegex(self.source, r"permissions:[\s\S]*?\bwrite\b")

    def test_reader_rejects_hidden_or_unrecognized_trigger_shapes(self):
        for source in ('on:\n  push:\n', 'on: {}\n  push:\n', 'on: {}\non: {}\n', 'on: []\n'):
            with self.subTest(source=source):
                with self.assertRaises((ValueError, json.JSONDecodeError)):
                    triggers(source)


if __name__ == "__main__":
    unittest.main()
