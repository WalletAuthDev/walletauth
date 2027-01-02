import base64
import copy
import importlib.util
import shutil
from email.message import Message
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
import re
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen

WEBSITE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEBSITE / "scripts"))
from production import check, changed_urls
from snapshot import DESTINATION, LEGACY_REQUIRED, ORIGIN, SOURCE, digest, inventory, read_manifest, transfer, verify
from skill_mirror import HISTORY, SKILL, SKILL_FILES, stage_mirror, verify_mirror
from pages_transfer import WORKFLOW, VERIFIERS, prepare

CHROME = sys.argv.pop(1)


class QuietHandler(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            # The browser can cancel preloading while navigating between pages.
            pass

    def log_message(self, *args):
        pass


class WebsiteTests(unittest.TestCase):
    def test_cli_examples_follow_the_component_contract(self):
        spec = importlib.util.spec_from_file_location("walletauth_site", WEBSITE / "scripts/site.py")
        builder = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(builder)
        help_text = subprocess.check_output(["node", WEBSITE.parent / "distribution/cli/src/walletauth.mjs", "--help"], text=True)
        builder.validate_command("walletauth list", help_text)
        builder.validate_command("walletauth doctor --skill-version 0.1.4", help_text)
        for obsolete in ["walletauth list --owner 0x0", "walletauth doctor --version 0.1.4"]:
            with self.subTest(obsolete=obsolete), self.assertRaisesRegex(ValueError, "Unverified CLI example"):
                builder.validate_command(obsolete, help_text)

    def test_api_documents_each_reviewed_method(self):
        contract = (WEBSITE.parent / "backlog/US-008.md").read_text().split("## Acceptance criteria")[0]
        expected = {
            (method, path) for methods, paths in re.findall(r"(?m)^\| ((?:GET|POST|PATCH|DELETE)[A-Z, ]*) \| (.*?) \|", contract)
            for method in methods.split(", ") for path in re.findall(r"`(/api/[^`]+)`", paths)
        }
        reference = (WEBSITE.parent / "knowledge/public/api.md").read_text()
        operations = re.findall(r"(?ms)^### (GET|POST|PATCH|DELETE) (/api/\S+) \{#[a-z0-9-]+\}\n+(.*?)(?=^#{2,3} |\Z)", reference)
        observed = [(method, path) for method, path, _ in operations]
        self.assertEqual(len(expected), 46)
        self.assertEqual(len(observed), len(expected))
        self.assertEqual(set(observed), expected)
        for method, path, instructions in operations:
            with self.subTest(method=method, path=path):
                self.assertRegex(instructions, r"`(?:200|201|302)(?:`| )")

    def test_production_check_verifies_extensionless_skill_license(self):
        class Response(BytesIO):
            def __init__(self, url, content_type, body):
                super().__init__(body)
                self.url = url
                self.headers = Message()
                self.headers["Content-Type"] = content_type

            def geturl(self):
                return self.url

        body = b"Skill license"
        for path, content_type in [("skills/walletauth/LICENSE", "text/plain"),
                                   ("skills/walletauth/0.1.4/LICENSE", "application/octet-stream")]:
            with self.subTest(path=path):
                url = ORIGIN + "/" + path
                manifest = {"files": {path: digest(body)}}

                def fetch(requested_url, **_):
                    if requested_url == url:
                        return Response(url, content_type, body)
                    self.assertEqual(requested_url, "http://walletauth.dev/")
                    return Response(ORIGIN + "/", "text/html", b"")

                with patch("production.urlopen", side_effect=fetch):
                    check(ORIGIN, manifest, {})
                with patch("production.urlopen", return_value=Response(url, "text/html", body)):
                    with self.assertRaisesRegex(ValueError, "Unexpected production content type"):
                        check(ORIGIN, manifest, {})
                with patch("production.urlopen", return_value=Response(url, content_type, b"different license")):
                    with self.assertRaisesRegex(ValueError, "Published bytes differ"):
                        check(ORIGIN, manifest, {})

    def test_production_check_rejects_retained_removed_content(self):
        class PageResponse(BytesIO):
            def __init__(self):
                super().__init__(b"valid")
                self.headers = Message()
                self.headers["Content-Type"] = "text/html"

            def geturl(self):
                return ORIGIN + "/"

        current = {"files": {"index.html": digest(b"valid")}}
        previous = {"files": {"index.html": digest(b"old"), "retired/index.html": digest(b"retired")}}

        def removed(url, **_):
            if url.endswith("/retired/"):
                raise HTTPError(url, 404, "Not Found", None, None)
            return PageResponse()

        with patch("production.urlopen", side_effect=removed):
            check(ORIGIN, current, previous)
        with patch("production.urlopen", side_effect=lambda url, **_: PageResponse()):
            with self.assertRaisesRegex(ValueError, "Removed content is still served"):
                check(ORIGIN, current, previous)
        self.assertIn(ORIGIN + "/retired/", changed_urls(previous, current))

    def test_deterministic_snapshot_transfer_and_crawler_access(self):
        with TemporaryDirectory() as directory:
            scratch = Path(directory)
            release = scratch / "release.json"
            approval = {
                "status": "verified", "version": "0.1.4", "source": "2" * 40, "upstream": "3" * 40,
                "catalogSHA": "4" * 40, "sha256": "5" * 64,
                "github": "https://github.com/WalletAuthDev/cli/releases/tag/v0.1.4",
                "skill": "https://github.com/WalletAuthDev/skills/tree/" + "4" * 40 + "/skills/walletauth",
                "npm": "https://www.npmjs.com/package/walletauth-cli/v/0.1.4",
                "tarball": "https://github.com/WalletAuthDev/cli/releases/download/v0.1.4/walletauth-cli-0.1.4.tgz",
            }

            sources = {name: (WEBSITE.parent / "skills/walletauth" / name).read_bytes() for name in SKILL_FILES}
            approval["skillFiles"] = {name: digest(data) for name, data in sources.items()}
            approval["mirror"] = {name: base64.b64encode(data).decode() for name, data in sources.items()}

            def build(name, value, retained=None):
                output = scratch / name
                release.write_text(json.dumps(value))
                args = ["python3", WEBSITE / "scripts/site.py", output, "--release", release, "--revision", "1" * 40]
                if retained:
                    args.extend(["--retained", retained])
                subprocess.run(args, check=True)
                return output

            first = build("first", approval)
            second = build("second", approval)
            manifest_path = first / "publication-manifest.json"
            manifest = read_manifest(manifest_path)
            self.assertEqual(manifest_path.read_bytes(), (second / "publication-manifest.json").read_bytes())
            self.assertEqual(inventory(first / "site"), inventory(second / "site"))
            self.assertIn("0.1.4", (first / "site/skills/index.md").read_text())

            site = first / "site"
            for page in ["get-started/index.md", "skills/index.md", "llms-full.txt"]:
                article = (site / page).read_text()
                self.assertIn("Install the WalletAuth Skill for this project", article)
                self.assertIn("walletauth-cli@0.1.4", article)
                self.assertIn(approval["sha256"], article)
                self.assertIn("Installed, pending host verification", article)
                self.assertIn("openclaw skills check --agent ID", article)
            guide = (site / "get-started/index.md").read_text()
            local_check = "env -u AGENT_AUTH_ORIGIN walletauth doctor --skill-version 0.1.4"
            self.assertLess(guide.index(local_check), guide.index("Next task"))
            self.assertLess(guide.index("Next task"), guide.index("walletauth identity"))
            self.assertIn(local_check, (site / "cli/index.md").read_text())
            for name, expected in sources.items():
                for prefix in (site / SKILL, site / SKILL / "0.1.4"):
                    self.assertEqual((prefix / name).read_bytes(), expected)
            guide = (site / "index.md").read_text()
            shared = sources["references/workflow.md"].decode().split("\n\n")[1]
            self.assertEqual(guide.count(shared), 1)
            self.assertIn("walletauth-cli@0.1.4 and Skill 0.1.4", (site / "llms.txt").read_text())
            self.assertIn("/skills/index.md", (site / "llms.txt").read_text())
            self.assertIn("With `clients:read`, the Skill uses `walletauth list`", (site / "llms-full.txt").read_text())
            self.assertFalse((site / "openapi.json").exists())
            modified = site / SKILL / "0.1.4/SKILL.md"
            modified.write_bytes(b"modified")
            with self.assertRaisesRegex(ValueError, "modified public Skill"):
                verify_mirror(site, manifest["release"])
            modified.write_bytes(sources["SKILL.md"])

            target = scratch / "destination"
            target.mkdir()
            (target / "README.md").write_text("Infrastructure marker")
            (target / WORKFLOW).parent.mkdir(parents=True)
            bootstrap = (WEBSITE / "distribution/deploy-pages.yml").read_bytes()
            (target / WORKFLOW).write_bytes(bootstrap)
            scripts = target / ".github/scripts"
            scripts.mkdir()
            (scripts / "snapshot.py").write_text("# Existing snapshot verifier\n")
            legacy_site = target / "site"
            legacy_site.mkdir()
            for name in LEGACY_REQUIRED:
                (legacy_site / name).write_text("Legacy resource")
            legacy_files = inventory(legacy_site, 1)
            legacy_manifest = {
                "schema": 1, "origin": ORIGIN, "source": {"repository": SOURCE, "revision": "2" * 40},
                "destination": DESTINATION, "generator": "Hugo 0.172.3", "policy": "P2-v1",
                "release": {"status": "verified", "version": "0.1.4"},
                "inputs": {"website": "3" * 64, "publicationPolicy": "4" * 64}, "files": legacy_files,
                "contentSha256": digest(json.dumps(legacy_files, sort_keys=True).encode()),
            }
            (target / "publication-manifest.json").write_text(json.dumps(legacy_manifest))
            legacy_copy = scratch / "legacy-copy"
            shutil.copytree(target, legacy_copy)

            (target / WORKFLOW).write_bytes(bootstrap + b"\n# Unreviewed workflow change\n")
            with self.assertRaisesRegex(ValueError, "differs from the reviewed P2-v1 bootstrap"):
                prepare(first / "site", manifest_path, target)
            self.assertEqual(read_manifest(target / "publication-manifest.json"), legacy_manifest)
            (target / WORKFLOW).write_bytes(bootstrap)
            (scripts / "production.py").symlink_to(target / "README.md")
            with self.assertRaisesRegex(ValueError, "Unsafe Pages verifier"):
                prepare(first / "site", manifest_path, target)
            (scripts / "production.py").unlink()

            self.assertTrue(prepare(first / "site", manifest_path, target))
            self.assertEqual((target / WORKFLOW).read_bytes(), bootstrap)
            for name in VERIFIERS:
                self.assertEqual((scripts / name).read_bytes(), (WEBSITE / "scripts" / name).read_bytes())
            subprocess.run(["python3", scripts / "snapshot.py", "verify", target / "site", target / "publication-manifest.json"], check=True)
            self.assertFalse(prepare(second / "site", second / "publication-manifest.json", target))
            self.assertEqual(verify(target / "site", manifest), manifest["files"])
            self.assertEqual((target / "README.md").read_text(), "Infrastructure marker")
            with self.assertRaisesRegex(ValueError, "newer snapshot schema"):
                transfer(legacy_copy / "site", legacy_copy / "publication-manifest.json", target)

            replacement = copy.deepcopy(approval)
            replacement["version"] = "0.1.5"
            for field in ("github", "npm", "tarball"):
                replacement[field] = approval[field].replace("0.1.4", "0.1.5")
            revised_sources = dict(sources)
            revised_sources["SKILL.md"] = sources["SKILL.md"].replace(b"0.1.4", b"0.1.5")
            old_statement = shared.encode()
            updated_statement = old_statement + b" Check issuer metadata for the selected environment."
            revised_sources["references/workflow.md"] = sources["references/workflow.md"].replace(old_statement, updated_statement)
            replacement["skillFiles"] = {name: digest(data) for name, data in revised_sources.items()}
            replacement["mirror"] = {name: base64.b64encode(data).decode() for name, data in revised_sources.items()}
            advanced_snapshot = build("advanced", replacement, first)
            advanced = advanced_snapshot / "site"
            self.assertEqual((advanced / "index.md").read_bytes().count(updated_statement), 1)
            for name in sources:
                self.assertEqual((advanced / SKILL / "0.1.4" / name).read_bytes(), sources[name])
                self.assertEqual((advanced / SKILL / "0.1.5" / name).read_bytes(), revised_sources[name])
                self.assertEqual((advanced / SKILL / name).read_bytes(), revised_sources[name])
            self.assertTrue(transfer(advanced, advanced_snapshot / "publication-manifest.json", target))
            with self.assertRaisesRegex(ValueError, "older Skill"):
                transfer(first / "site", manifest_path, target)
            conflicting = copy.deepcopy(manifest["release"])
            conflicting["skillFiles"]["references/workflow.md"] = digest(updated_statement)
            with self.assertRaisesRegex(ValueError, "cannot be replaced"):
                stage_mirror(scratch / "conflict", conflicting, approval["mirror"], first / "site", [])

            failed = copy.deepcopy(manifest)
            failed["files"]["index.md"] = "0" * 64
            with self.assertRaisesRegex(ValueError, "digest mismatch"):
                verify(first / "site", failed)
            extra = first / "site" / "secret.env"
            extra.write_text("unknown input")
            with self.assertRaisesRegex(ValueError, "Unexpected public file"):
                inventory(first / "site")
            extra.unlink()
            extra = first / "site" / "indexnow-key.txt"
            extra.write_text("ghp_" + "x" * 40)
            with self.assertRaisesRegex(ValueError, "Unsafe"):
                inventory(first / "site")
            extra.unlink()

            withdrawn = build("withdrawn", {"status": "withdrawn", "version": "0.1.4", "message": "The current recommendation was withdrawn."}, first)
            withdrawn_manifest = read_manifest(withdrawn / "publication-manifest.json")
            self.assertTrue(json.loads((withdrawn / "site" / HISTORY).read_text())["0.1.4"]["removed"])
            self.assertFalse((withdrawn / "site" / SKILL / "0.1.4/SKILL.md").exists())
            withdrawal_target = scratch / "withdrawal-destination"
            withdrawal_target.mkdir()
            self.assertTrue(transfer(first / "site", manifest_path, withdrawal_target))
            self.assertTrue(transfer(withdrawn / "site", withdrawn / "publication-manifest.json", withdrawal_target))
            with self.assertRaisesRegex(ValueError, "history cannot be omitted or rewritten"):
                transfer(first / "site", manifest_path, withdrawal_target)
            self.assertNotIn(approval["tarball"], (withdrawn / "site/skills/index.md").read_text())
            self.assertIn("withdrawn", (withdrawn / "site/get-started/index.html").read_text())
            self.assertIn("https://walletauth.dev/get-started/", changed_urls(manifest, withdrawn_manifest))
            self.assertEqual(changed_urls(manifest, manifest), [])

            local = build("local", {"status": "unavailable", "message": "Engineering fixture."})
            for output in [withdrawn, local]:
                self.assertIn("No verified installation", (output / "site/llms.txt").read_text())
                for page in ["llms.txt", "llms-full.txt", "get-started/index.md", "skills/index.md",
                             "cli/index.md", "index.md", "api/index.md"]:
                    text = (output / "site" / page).read_text()
                    for instruction in ["Install the WalletAuth Skill", "npm install --global",
                                        "walletauth setup skills --agent codex", "walletauth-cli@0.1.4",
                                        "env -u AGENT_AUTH_ORIGIN", approval["sha256"]]:
                        self.assertNotIn(instruction, text, page)
            with self.assertRaisesRegex(ValueError, "fixture"):
                transfer(local / "site", local / "publication-manifest.json", target)

            with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=first / "site")) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                url = f"http://127.0.0.1:{server.server_port}"
                try:
                    for path in ["/", "/llms.txt", "/llms-full.txt", "/robots.txt", "/sitemap.xml",
                                 "/skills/walletauth/SKILL.md", "/skills/walletauth/0.1.4/SKILL.md",
                                 "/skills/index.md", "/get-started/", "/cli/", "/api/"]:
                        with urlopen(url + path, timeout=10) as response:
                            self.assertEqual(response.status, 200)
                    retired = json.loads((WEBSITE / "sources/retired-urls.json").read_text())["routes"]
                    for path in retired:
                        for variant in (path, path + "index.md"):
                            with self.subTest(retired=variant), self.assertRaises(HTTPError) as result:
                                urlopen(url + variant, timeout=10)
                            self.assertEqual(result.exception.code, 404)
                    subprocess.run(["node", WEBSITE / "tests/usage.mjs", url, CHROME], check=True)
                    subprocess.run(["node", WEBSITE / "tests/audit.mjs", url, CHROME], check=True)
                finally:
                    server.shutdown()
                    thread.join()


if __name__ == "__main__":
    unittest.main()
