"""Check the hosted bytes and send separately retryable search notifications."""
import argparse
import json
from pathlib import Path, PurePosixPath
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from snapshot import ORIGIN, digest, read_manifest, require, verify


CONTENT_TYPES = {
    ".html": {"text/html"},
    ".md": {"text/markdown", "text/plain", "application/octet-stream"},
    ".css": {"text/css"},
    ".txt": {"text/plain"},
    ".xml": {"application/xml", "text/xml"},
    ".json": {"application/json"},
    ".js": {"text/javascript", "application/javascript"},
    "LICENSE": {"application/octet-stream", "text/plain"},
}


def check(hosted, manifest, previous):
    for path, checksum in manifest["files"].items():
        public_path = path.removesuffix("index.html") if path.endswith("index.html") else path
        filename = PurePosixPath(path)
        expected_types = CONTENT_TYPES.get(filename.suffix or filename.name, ())
        with urlopen(f"{hosted}/{public_path}", timeout=12) as response:
            require(response.geturl() == f"{hosted}/{public_path}", f"Unexpected production redirect: {path}")
            require(response.headers.get_content_type() in expected_types,
                    f"Unexpected production content type: {path}")
            require(digest(response.read(4 * 1024 * 1024)) == checksum, f"Published bytes differ: {path}")
    with urlopen(hosted.replace("https://", "http://") + "/", timeout=12) as response:
        require(response.geturl() == hosted + "/", "Production HTTP must redirect to the canonical TLS URL")
    removed = previous.get("files", {}).keys() - manifest["files"].keys()
    for path in sorted(removed):
        public_path = path.removesuffix("index.html") if path.endswith("index.html") else path
        try:
            with urlopen(f"{hosted}/{public_path}", timeout=12):
                raise ValueError(f"Removed content is still served: {path}")
        except HTTPError as error:
            if error.code not in {404, 410}:
                raise


def changed_urls(previous, current):
    before = previous.get("files", {})
    after = current["files"]
    return [ORIGIN + "/" + path.removesuffix("index.html") for path in sorted(before.keys() | after.keys())
            if path.endswith("index.html") and before.get(path) != after.get(path)]


def notify(site, previous, manifest):
    key_file = site / "indexnow-key.txt"
    if not key_file.exists():
        print("IndexNow ownership has not been configured.")
        return
    urls = changed_urls(previous, manifest)
    if not urls:
        print("IndexNow has no changed canonical URLs.")
        return
    require(len(urls) <= 10_000, "IndexNow batch exceeds the protocol limit")
    data = json.dumps({"host": "walletauth.dev", "key": key_file.read_text().strip(),
                       "keyLocation": ORIGIN + "/indexnow-key.txt", "urlList": urls}).encode()
    request = Request("https://api.indexnow.org/indexnow", data=data, headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=20) as response:
        require(response.status in {200, 202}, f"IndexNow returned HTTP {response.status}")
    print(f"Submitted {len(urls)} added, changed, or removed canonical URLs")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["verify", "notify"])
    parser.add_argument("--site", type=Path, default=Path("site"))
    parser.add_argument("--manifest", type=Path, default=Path("publication-manifest.json"))
    parser.add_argument("--previous", type=Path)
    args = parser.parse_args()
    manifest = read_manifest(args.manifest)
    verify(args.site, manifest)
    previous = read_manifest(args.previous) if args.previous else {}
    if args.mode == "notify":
        notify(args.site, previous, manifest)
    else:
        for attempt in range(4):
            try:
                check(ORIGIN, manifest, previous)
                break
            except (OSError, ValueError):
                if attempt == 3:
                    raise
                time.sleep(15)
        print(f"Verified {len(manifest['files'])} public files for {manifest['source']['revision']}")
