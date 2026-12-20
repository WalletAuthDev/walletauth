"""Build and verify immutable mirrors of the complete released WalletAuth Skill."""
import base64
import json
import re
import shutil

from snapshot import SHA256, VERSION, digest, require

SKILL = "skills/walletauth"
HISTORY = "skill-history.json"
SKILL_FILES = {"LICENSE", "SKILL.md", "references/workflow.md"}


def read_history(site):
    record = site / HISTORY
    return json.loads(record.read_text()) if record.is_file() else {}


def check_copy(site, root, files, version):
    actual = {p.relative_to(root).as_posix(): digest(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
    require(actual == files, f"Incomplete or modified public Skill at {root.relative_to(site)}")
    text = (root / "SKILL.md").read_text()
    frontmatter = text.split("---\n", 2)[1] if text.startswith("---\n") else ""
    require(frontmatter.startswith("name: walletauth\n") and f'  version: "{version}"\n' in frontmatter,
            "Unexpected published Skill identity or version")
    for relative in files:
        page = root / relative
        if page.suffix == ".md":
            for link in re.findall(r"\[[^\]\n]+\]\(([^)\s]+)\)", page.read_text()):
                if re.match(r"^[a-z]+:", link) or link.startswith("#"):
                    continue
                target = (page.parent / link.split("#", 1)[0]).resolve()
                require(target.is_relative_to(root.resolve()) and target.is_file(), "Broken relative Skill reference")


def verify_mirror(site, release):
    history = read_history(site)
    root = site / SKILL
    for version, record in history.items():
        files = record.get("files", {})
        require(VERSION.fullmatch(version) and set(record) == {"files", "removed"}
                and isinstance(record["removed"], bool) and set(files) == SKILL_FILES
                and all(SHA256.fullmatch(sha) for sha in files.values()), "Invalid public Skill history")
        if record["removed"]:
            require(not (root / version).exists(), "Withdrawn Skill bytes remain accessible")
        else:
            check_copy(site, root / version, files, version)
    verified = release["status"] == "verified"
    current = release.get("version") if verified else None
    if verified:
        require(isinstance(current, str) and VERSION.fullmatch(current) and current in history and history[current] == {"files": release["skillFiles"], "removed": False},
                "Recommended Skill differs from the verified history")
    roots = {p.name for p in root.iterdir() if p.is_dir() and p.name != "references"} if root.exists() else set()
    require(roots == {number for number, record in history.items() if not record["removed"]}, "Unexpected pinned Skill directory")
    current_files = {p.relative_to(root).as_posix(): digest(p.read_bytes()) for p in root.rglob("*")
                     if p.is_file() and not VERSION.fullmatch(p.relative_to(root).parts[0])}
    require(current_files == (history[current]["files"] if current else {}), "Invalid current Skill mirror")


def stage_mirror(site, release, payload, retained, withdrawn):
    history = read_history(retained) if retained else {}
    withdrawn = set(withdrawn)
    if release["status"] == "withdrawn":
        withdrawn.add(release["version"])
    for version, record in history.items():
        if version in withdrawn:
            record["removed"] = True
        if not record["removed"]:
            shutil.copytree(retained / SKILL / version, site / SKILL / version)
    if release["status"] == "verified":
        version = release["version"]
        files = release["skillFiles"]
        expected = {"files": files, "removed": False}
        require(version not in withdrawn and history.get(version, expected) == expected,
                "An existing Skill version cannot be replaced or republished after withdrawal")
        require(set(payload) == SKILL_FILES == set(files), "Incomplete verified Skill payload")
        for relative, encoded in sorted(payload.items()):
            data = base64.b64decode(encoded, validate=True)
            require(digest(data) == files[relative], "Verified Skill payload digest differs")
            for directory in (site / SKILL, site / SKILL / version):
                target = directory / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
        history[version] = expected
    (site / HISTORY).write_text(json.dumps(history, indent=2, sort_keys=True) + "\n")
    verify_mirror(site, release)
