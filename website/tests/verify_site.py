import copy
from email.message import Message
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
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
from snapshot import ORIGIN, digest, inventory, read_manifest, transfer, verify

CHROME = sys.argv.pop(1)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class WebsiteTests(unittest.TestCase):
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

            def build(name, value):
                output = scratch / name
                release.write_text(json.dumps(value))
                subprocess.run(["python3", WEBSITE / "scripts/site.py", output, "--release", release, "--revision", "1" * 40],
                               check=True)
                return output

            first = build("first", approval)
            second = build("second", approval)
            manifest_path = first / "publication-manifest.json"
            manifest = read_manifest(manifest_path)
            self.assertEqual(manifest_path.read_bytes(), (second / "publication-manifest.json").read_bytes())
            self.assertEqual(inventory(first / "site"), inventory(second / "site"))
            self.assertIn("v0.1.4", (first / "site/reference/skill/index.md").read_text())

            target = scratch / "destination"
            target.mkdir()
            (target / "README.md").write_text("Infrastructure marker")
            self.assertTrue(transfer(first / "site", manifest_path, target))
            self.assertFalse(transfer(second / "site", manifest_path, target))
            self.assertEqual(verify(target / "site", manifest), manifest["files"])
            self.assertEqual((target / "README.md").read_text(), "Infrastructure marker")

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

            withdrawn = build("withdrawn", {"status": "withdrawn", "version": "0.1.4", "message": "The current recommendation was withdrawn."})
            withdrawn_manifest = read_manifest(withdrawn / "publication-manifest.json")
            self.assertNotIn(approval["tarball"], (withdrawn / "site/reference/skill/index.md").read_text())
            self.assertIn("withdrawn", (withdrawn / "site/trust/releases/index.html").read_text())
            self.assertIn("https://walletauth.dev/trust/releases/", changed_urls(manifest, withdrawn_manifest))
            self.assertEqual(changed_urls(manifest, manifest), [])

            local = build("local", {"status": "unavailable", "message": "Engineering fixture."})
            with self.assertRaisesRegex(ValueError, "fixture"):
                transfer(local / "site", local / "publication-manifest.json", target)

            with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=first / "site")) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                url = f"http://127.0.0.1:{server.server_port}"
                try:
                    for path in ["/", "/llms.txt", "/robots.txt", "/sitemap.xml", "/reference/skill/index.md"]:
                        with urlopen(url + path, timeout=10) as response:
                            self.assertEqual(response.status, 200)
                    subprocess.run(["node", WEBSITE / "tests/audit.mjs", url, CHROME], check=True)
                finally:
                    server.shutdown()
                    thread.join()


if __name__ == "__main__":
    unittest.main()
