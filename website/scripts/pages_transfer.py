"""Prepare a reviewed website snapshot and its exact verifier scripts for Pages."""
import argparse
from pathlib import Path

from snapshot import require, transfer

WEBSITE = Path(__file__).resolve().parents[1]
WORKFLOW = Path(".github/workflows/deploy-pages.yml")
VERIFIERS = ("snapshot.py", "production.py", "skill_mirror.py")


def check_workflow(destination):
    path = destination / WORKFLOW
    require(all(not current.is_symlink() for current in (path, path.parent, path.parent.parent)),
            "Unsafe Pages workflow path")
    require(path.is_file() and path.read_bytes() == (WEBSITE / "distribution/deploy-pages.yml").read_bytes(),
            "Pages deployment workflow differs from the reviewed P2-v1 bootstrap")


def prepare(site, manifest, destination):
    check_workflow(destination)
    scripts = destination / ".github/scripts"
    require(scripts.is_dir() and not scripts.is_symlink(), "Unsafe Pages verifier directory")
    expected = {scripts / name: (WEBSITE / "scripts" / name).read_bytes() for name in VERIFIERS}
    for path in expected:
        require(not path.is_symlink() and (not path.exists() or path.is_file()), f"Unsafe Pages verifier: {path.name}")

    changed = transfer(site, manifest, destination)
    if not changed:
        require(all(path.is_file() and path.read_bytes() == data for path, data in expected.items()),
                "Pages verifier drift without a new snapshot")
        return False
    for path, data in expected.items():
        if not path.is_file() or path.read_bytes() != data:
            path.write_bytes(data)
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("destination", type=Path)
    parser.add_argument("--publication", type=Path)
    options = parser.parse_args()
    if options.publication:
        print("changed" if prepare(options.publication / "site", options.publication / "publication-manifest.json",
                                   options.destination) else "unchanged")
    else:
        check_workflow(options.destination)
