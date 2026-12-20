"""Stage only the assets and templates of the pinned Hextra theme."""
import os
from pathlib import Path
import shutil
import subprocess
import tarfile

from snapshot import digest, require


def stage_theme(project, pin, flexsearch):
    revision = pin["revision"]
    location = os.environ.get("WALLETAUTH_HEXTRA_ARCHIVE")
    archive = Path(location) if location else project / "hextra.tar.gz"
    if not location:
        subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location", "--max-time", "45",
                        "--output", archive, f"https://codeload.github.com/imfing/hextra/tar.gz/{revision}"], check=True)
    require(digest(archive.read_bytes()) == pin["sha256"], "Hextra archive does not match the pinned SHA-256")
    theme = project / "themes/hextra"
    with tarfile.open(archive, "r:gz") as package:
        for member in package:
            prefix, _, relative = member.name.partition("/")
            parts = Path(relative).parts
            if not parts or parts[0] not in {"assets", "data", "i18n", "layouts", "theme.toml", "hugo.toml", "LICENSE"}:
                continue
            require(prefix == f"hextra-{revision}" and ".." not in parts and not relative.startswith("/"),
                    "Invalid theme path")
            target = theme / relative
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            require(member.isfile(), "Unexpected theme archive member")
            target.parent.mkdir(parents=True, exist_ok=True)
            with package.extractfile(member) as source, target.open("wb") as output:
                shutil.copyfileobj(source, output)
    assets = project / "assets/js"
    assets.mkdir(parents=True)
    shutil.copyfile(flexsearch, assets / "flexsearch.bundle.min.js")
    licenses = project / "static/licenses"
    licenses.mkdir()
    shutil.copyfile(theme / "LICENSE", licenses / "hextra.txt")
    shutil.copyfile(flexsearch.parents[1] / "LICENSE", licenses / "flexsearch.txt")
