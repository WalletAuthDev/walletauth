"""Validate an exact static publication snapshot without a Hugo dependency."""
import argparse
import hashlib
import json
import re
import shutil
from pathlib import Path

ORIGIN = "https://walletauth.dev"
SOURCE = "WalletAuthDev/walletauth"
DESTINATION = "WalletAuthDev/walletauthdev.github.io"
REVISION = re.compile(r"[0-9a-f]{40}")
SHA256 = re.compile(r"[0-9a-f]{64}")
SCHEMA = 2
VERSION = re.compile(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}")
LEGACY_PATH = re.compile(r"(?:[a-z0-9-]+/)*(?:index\.(?:html|md)|site\.css|robots\.txt|sitemap\.xml|llms\.txt)|indexnow-key\.txt")
LEGACY_REQUIRED = {"index.html", "index.md", "site.css", "robots.txt", "sitemap.xml", "llms.txt"}
PUBLIC_PATH = re.compile(
    r"(?:llms-full\.txt|skill-history\.json|licenses/(?:hextra|flexsearch)\.txt|"
    r"css/compiled/[a-z0-9.-]+\.css|js/[a-z0-9.-]+\.js|[a-z]{2}\.[a-z0-9.-]+\.js|"
    r"(?:[a-z]{2}\.)?search-data(?:\.min)?\.[a-f0-9]{64}\.json|"
    r"skills/walletauth/(?:(?:[0-9]+\.){2}[0-9]+/)?(?:LICENSE|SKILL\.md|references/workflow\.md))"
)
REQUIRED = LEGACY_REQUIRED | {"llms-full.txt", "skill-history.json", "licenses/hextra.txt", "licenses/flexsearch.txt"}

SENSITIVE = re.compile(
    rb"-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:github_pat_|gh[pousr]_|npm_|sk-proj-)[A-Za-z0-9_-]{24,}"
    rb"|(?:private[_ ]?key|client[_ ]?secret|access[_ ]?token|seed[_ ]?phrase)[\"']?\s*[:=]\s*[\"'][A-Za-z0-9_+/=-]{24,}",
    re.I,
)


def require(valid, detail):
    if not valid:
        raise ValueError(detail)


def digest(content):
    return hashlib.sha256(content).hexdigest()


def inventory(site, schema=SCHEMA):
    require(site.is_dir() and not site.is_symlink(), "site must be a real directory")
    files = {}
    for path in sorted(site.rglob("*")):
        name = path.relative_to(site).as_posix()
        require(not path.is_symlink(), f"Symlink in site: {name}")
        if path.is_dir():
            require(all(re.fullmatch(r"[a-z0-9-]+|(?:[0-9]+\.){2}[0-9]+", part) for part in path.relative_to(site).parts),
                    f"Unexpected public directory: {name}")
            continue
        allowed = LEGACY_PATH.fullmatch(name) or (schema == SCHEMA and PUBLIC_PATH.fullmatch(name))
        require(path.is_file() and allowed, f"Unexpected public file: {name}")
        content = path.read_bytes()
        require(len(content) < 4 * 1024 * 1024 and not SENSITIVE.search(content),
                f"Unsafe or oversized public content: {name}")
        if name == "indexnow-key.txt":
            require(re.fullmatch(rb"[a-zA-Z0-9-]{8,128}\n", content), "Invalid public IndexNow verification file")
        files[name] = digest(content)
    required = REQUIRED if schema == SCHEMA else LEGACY_REQUIRED
    require(required <= files.keys(), "Missing required website resources")
    return files


def verify(site, manifest):
    require(set(manifest) == {"schema", "origin", "source", "destination", "generator", "policy",
                             "release", "inputs", "files", "contentSha256"}, "Unsupported manifest fields")
    schema = manifest["schema"]
    require(type(schema) is int and schema in {1, SCHEMA}
            and manifest["origin"] == ORIGIN and manifest["destination"] == DESTINATION
            and manifest["policy"] == "P2-v1" and manifest["generator"] == "Hugo 0.172.3",
            "Unrecognized publication configuration")
    source = manifest["source"]
    require(set(source) == {"repository", "revision"} and source["repository"] == SOURCE
            and REVISION.fullmatch(source["revision"]), "Unapproved source identity")
    release = manifest["release"]
    require(release.get("status") in {"verified", "withdrawn", "unavailable"}, "Unrecognized release state")
    inputs = manifest["inputs"]
    require(set(inputs) == {"website", "publicationPolicy"} and all(SHA256.fullmatch(v) for v in inputs.values()),
            "Unrecognized source digests")
    expected = inventory(site, schema)
    require(expected == manifest["files"], "Snapshot inventory or digest mismatch")
    require(manifest["contentSha256"] == digest(json.dumps(expected, sort_keys=True).encode()),
            "Invalid snapshot digest")
    if schema == SCHEMA:
        from skill_mirror import verify_mirror
        verify_mirror(site, release)
    return expected


def read_manifest(path):
    require(path.is_file() and not path.is_symlink(), "Missing or unsafe publication manifest")
    require(path.stat().st_size < 512 * 1024, "Oversized publication manifest")
    data = path.read_bytes()
    require(not SENSITIVE.search(data), "Sensitive data in publication manifest")
    return json.loads(data)


def transfer(site, manifest_path, destination):
    manifest = read_manifest(manifest_path)
    verify(site, manifest)
    require(manifest["release"]["status"] in {"verified", "withdrawn"}, "Local fixture cannot be published")
    require(destination.is_dir() and not destination.is_symlink(), "Invalid publication checkout")
    target = destination / "site"
    record = destination / "publication-manifest.json"
    if target.exists() or target.is_symlink() or record.exists() or record.is_symlink():
        previous = read_manifest(record)
        verify(target, previous)
        require(previous["schema"] <= manifest["schema"], "Cannot replace a newer snapshot schema")
        previous_version = previous["release"].get("version")
        current_version = manifest["release"].get("version")
        if manifest["release"]["status"] == "verified" and previous_version:
            require(VERSION.fullmatch(previous_version) and VERSION.fullmatch(current_version)
                    and tuple(map(int, current_version.split("."))) >= tuple(map(int, previous_version.split("."))),
                    "Cannot publish an older Skill as the current recommendation")
        if previous["schema"] == SCHEMA:
            from skill_mirror import read_history
            next_history = read_history(site)
            for version, entry in read_history(target).items():
                new_entry = next_history.get(version)
                require(new_entry and new_entry["files"] == entry["files"]
                        and (not entry["removed"] or new_entry["removed"]), "Skill history cannot be omitted or rewritten")
        if previous["contentSha256"] == manifest["contentSha256"] and previous["inputs"] == manifest["inputs"] \
                and previous["release"] == manifest["release"]:
            return False
    staged = destination / ".site-transfer"
    require(not staged.exists() and not staged.is_symlink(), "Incomplete or conflicting transfer directory")
    shutil.copytree(site, staged)
    try:
        verify(staged, manifest)
        if target.exists():
            shutil.rmtree(target)
        staged.rename(target)
        record.write_bytes(manifest_path.read_bytes())
    finally:
        if staged.exists():
            shutil.rmtree(staged)
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["verify", "transfer"])
    parser.add_argument("site", type=Path)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--destination", type=Path)
    args = parser.parse_args()
    if args.mode == "transfer":
        require(args.destination, "A destination checkout is required")
        print("changed" if transfer(args.site, args.manifest, args.destination) else "unchanged")
    else:
        verify(args.site, read_manifest(args.manifest))
