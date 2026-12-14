"""Build Hugo in a clean directory, validate it, and record one immutable snapshot."""
import argparse
from collections import deque
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import shutil
import subprocess
import tempfile
import tomllib
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

from snapshot import ORIGIN, SOURCE, DESTINATION, VERSION, SHA256, REVISION, digest, inventory, require, verify

WEBSITE = Path(__file__).resolve().parents[1]
POLICY = WEBSITE / "sources/policy.json"


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.links = set()
        self.canonicals = []
        self.alternates = []
        self.description = None
        self.title = ""
        self.in_title = False
        self.in_article = False
        self.article = []
        self.in_schema = False
        self.schema = ""
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag in {"script", "iframe", "form", "object"}:
            require(tag == "script" and fields == {"type": "application/ld+json"}, f"Unexpected executable HTML: {tag}")
            self.in_schema = True
        if tag == "article":
            self.in_article = True
        if tag == "title":
            self.in_title = True
        if tag in {"a", "link"} and "href" in fields:
            href = fields["href"]
            require(urlsplit(href).scheme in {"", "https"}, f"Invalid link protocol: {href}")
            self.links.add(href)
            if fields.get("rel") == "canonical":
                self.canonicals.append(href)
            if fields.get("rel") == "alternate" and fields.get("type") == "text/markdown":
                self.alternates.append(href)
        if tag == "meta":
            require(fields.get("name") not in {"robots", "googlebot", "bingbot"},
                    "Use the shared crawler rules instead of per-document crawler overrides")
            if fields.get("name") == "description":
                self.description = fields.get("content")

    def handle_endtag(self, tag):
        if tag == "article":
            self.in_article = False
        if tag == "title":
            self.in_title = False
        if tag == "script":
            self.in_schema = False

    def handle_data(self, data):
        if self.in_article:
            self.article.append(data)
        if self.in_title:
            self.title += data
        if self.in_schema:
            self.schema += data


def tokens(text):
    return re.findall(r"\b[\w]+(?:['-][\w]+)*", text.lower().replace("’", "'"))


def internal(href, files):
    url = urlsplit(href)
    if url.netloc and f"{url.scheme}://{url.netloc}" != ORIGIN:
        return None
    if not url.path:
        return None
    require(url.path.startswith("/"), f"Expected absolute internal path: {href}")
    target = url.path.lstrip("/") + ("index.html" if url.path.endswith("/") else "")
    require(target in files, f"Missing linked resource: {href}")
    return ORIGIN + url.path


def validate(site):
    files = inventory(site)
    pages = {}
    titles = set()
    for html_path in sorted(path for path in files if path.endswith(".html")):
        canonical = ORIGIN + "/" + html_path.removesuffix("index.html")
        md_path = html_path.replace(".html", ".md")
        md_url = ORIGIN + "/" + md_path
        require(md_path in files, f"Missing Markdown for {html_path}")
        page = Page((site / html_path).read_text())
        require(page.canonicals == [canonical] and page.title not in titles and page.title and page.description,
                f"Invalid canonical, title, or description: {html_path}")
        titles.add(page.title)
        require(page.alternates == [md_url] and md_url.replace(ORIGIN, "") in page.links,
                f"Missing discoverable Markdown: {html_path}")
        markdown = (site / md_path).read_text()
        preferred = f"[Preferred HTML]({canonical})"
        require(preferred in markdown, f"Markdown canonical missing: {md_path}")
        body = re.sub(r"^\s*(?:[-*]|\d+\.) +", "", markdown.replace(preferred, ""), flags=re.M)
        content = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", body)
        require(tokens(content) == tokens(" ".join(page.article)), f"Semantic content differs: {html_path}")
        pages[canonical] = {internal(href, files) for href in page.links}
        if canonical == ORIGIN + "/":
            schema = json.loads(page.schema)
            require(schema.get("@context") == "https://schema.org" and schema.get("@type") == "WebSite"
                    and schema.get("url") == canonical and schema.get("name") == "WalletAuth",
                    "Missing or inconsistent homepage structured data")
    reachable = {ORIGIN + "/": 0}
    queue = deque(reachable)
    while queue:
        url = queue.popleft()
        for target in pages[url]:
            if target in pages and target not in reachable:
                reachable[target] = reachable[url] + 1
                queue.append(target)
    require(pages.keys() == reachable.keys() and max(reachable.values()) <= 3, "Orphan or overly deep HTML page")
    sitemap = ET.parse(site / "sitemap.xml").getroot()
    urls = [node.text for node in sitemap.findall("{*}url/{*}loc")]
    require(len(urls) == len(pages) and set(urls) == pages.keys(), "Unexpected sitemap routes")
    require((site / "robots.txt").read_text().strip() == f"User-agent: *\nAllow: /\n\nSitemap: {ORIGIN}/sitemap.xml",
            "Unexpected crawler policy")
    discovery = (site / "llms.txt").read_text()
    links = re.findall(r"^- \[[^\]]+\]\(([^)]+)\):", discovery, re.M)
    require(discovery.startswith("# WalletAuth\n\n> ") and links, "Invalid llms.txt structure")
    for link in links:
        require(link.startswith(ORIGIN + "/") and internal(link, files), f"Invalid discovery link: {link}")
    subprocess.run(["node", WEBSITE / "scripts/check-tokens.mjs", site / "llms.txt",
                    str(json.loads(POLICY.read_text())["llmsTokenBudget"])], check=True)
    return files


def build(output, release_path, revision):
    require(not output.exists() and not output.is_symlink(), "Build output must be fresh")
    require(REVISION.fullmatch(revision), "Invalid source revision")
    version = subprocess.check_output(["hugo", "version"], text=True)
    require(re.search(r"\bv0\.172\.3(?:-|\s)", version), "Use pinned Hugo v0.172.3")
    policy = json.loads(POLICY.read_text())
    release = json.loads(release_path.read_text())
    state = release.get("status")
    require(state in {"verified", "withdrawn", "unavailable"}, "Unexpected release state")
    if state == "verified":
        require(VERSION.fullmatch(release["version"]) and SHA256.fullmatch(release["sha256"]), "Invalid release identity")
        for key in ["github", "skill", "npm", "tarball"]:
            require(urlsplit(release[key]).scheme == "https", f"Invalid release URL: {key}")
    for page in (WEBSITE / "content").rglob("*.md"):
        heading, frontmatter, body = page.read_text().split("+++", 2)
        data = tomllib.loads(frontmatter)
        require(not heading and data["title"] and data["description"], f"Missing metadata: {page}")
        if page.parent.name == "tasks" and page.name != "_index.md":
            for label in ["Objective", "Availability", "Prerequisites", "Expected outcome", "Authorization boundary", "Verify or recover"]:
                require(f"## {label}\n" in body, f"Missing {label} in {page}")
    with tempfile.TemporaryDirectory(prefix="walletauth-hugo-") as directory:
        clean = Path(directory)
        for name in ["content", "layouts", "static"]:
            shutil.copytree(WEBSITE / name, clean / name)
        shutil.copy2(WEBSITE / "hugo.toml", clean)
        (clean / "data").mkdir()
        (clean / "data/release.json").write_text(json.dumps(release))
        subprocess.run(["hugo", "--source", clean, "--destination", output / "site", "--noBuildLock", "--panicOnWarning"],
                       check=True)
    if key := policy.get("indexNowKey"):
        require(re.fullmatch(r"[a-zA-Z0-9-]{8,128}", key), "Invalid public IndexNow key")
        (output / "site/indexnow-key.txt").write_text(key + "\n")
    files = validate(output / "site")
    website_inputs = {p.relative_to(WEBSITE).as_posix(): digest(p.read_bytes())
                      for area in ["content", "layouts", "static"] for p in (WEBSITE / area).rglob("*") if p.is_file()}
    website_inputs["hugo.toml"] = digest((WEBSITE / "hugo.toml").read_bytes())
    manifest = {
        "schema": 1, "origin": ORIGIN, "source": {"repository": SOURCE, "revision": revision}, "destination": DESTINATION,
        "generator": "Hugo 0.172.3", "policy": policy["version"], "release": release,
        "inputs": {"website": digest(json.dumps(website_inputs, sort_keys=True).encode()),
                   "publicationPolicy": digest(POLICY.read_bytes())},
        "files": files, "contentSha256": digest(json.dumps(files, sort_keys=True).encode()),
    }
    verify(output / "site", manifest)
    (output / "publication-manifest.json").write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n")


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("output", type=Path)
    args.add_argument("--release", type=Path, required=True)
    args.add_argument("--revision", required=True)
    options = args.parse_args()
    build(options.output.resolve(), options.release, options.revision)
