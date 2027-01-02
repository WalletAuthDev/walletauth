"""Build Hugo in a clean directory, validate it, and record one immutable snapshot."""
import argparse
import base64
from collections import deque
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import shlex
import shutil
import subprocess
import tempfile
import tomllib
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

from snapshot import SCHEMA, ORIGIN, SOURCE, DESTINATION, VERSION, SHA256, REVISION, digest, inventory, read_manifest, require, verify

from skill_mirror import stage_mirror
from theme import stage_theme

WEBSITE = Path(__file__).resolve().parents[1]
POLICY = WEBSITE / "sources/policy.json"
PAGES = {"index.html", "get-started/index.html", "skills/index.html", "cli/index.html", "api/index.html"}
CAPABILITIES = ["identity", "authentication", "authorization", "application-management"]
CLI_OPTIONS = {
    "help": "", "--help": "", "version": "", "--version": "",
    "doctor": "--origin --skill-version",
    "setup": "--agent --scope --global --install-cli --tarball --sha256",
    "init": "--origin", "identity": "", "login": "", "logout": "", "request-id": "",
    "token": "--scope",
    "iat": "--request-id --name --redirect --machine --oidc --auth-method --self-operation --jwks-file",
    "create": "--request-id --name --redirect --secret-file --machine --oidc --auth-method --self-operation --jwks-file",
    "list": "", "get": "", "update": "--name --redirect --no-redirects --scope", "delete": "--yes --scope",
}
CLI_SWITCHES = {"--global", "--install-cli", "--machine", "--oidc", "--no-redirects", "--yes"}


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.links = set()
        self.canonicals = []
        self.alternates = []
        self.description = None
        self.title = ""
        self.in_title = False
        self.knowledge_depth = 0
        self.in_heading = False
        self.headings = []
        self.ids = []
        self.article = []
        self.in_schema = False
        self.schema = ""
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        require(tag not in {"iframe", "form", "object"}, f"Unexpected interactive embed: {tag}")
        if tag == "script":
            if fields.get("type") == "application/ld+json":
                self.in_schema = True
            else:
                src = fields.get("src", "")
                require(re.fullmatch(r"/(?:js/|[a-z]{2}\.)[a-z0-9.-]+\.js", src) and fields.get("integrity", "").startswith("sha256-"),
                        "JavaScript must use a fingerprinted local asset")
                self.links.add(src)
        if tag == "h1":
            self.in_heading = True
        if fields.get("id"):
            self.ids.append(fields["id"])
        if tag in {"h2", "h3", "h4", "h5", "h6"}:
            anchor = fields.get("data-hextra-search-id") or fields.get("id")
            if anchor:
                self.headings.append(anchor)
        if tag == "div" and (self.knowledge_depth or fields.get("id") == "walletauth-knowledge"):
            self.knowledge_depth += 1
        if tag == "title":
            self.in_title = True
        if tag in {"a", "link"} and "href" in fields:
            href = fields["href"]
            url = urlsplit(href)
            require(url.scheme in {"", "https"} and (url.scheme == "https" or not url.netloc),
                    f"Invalid link protocol: {href}")
            self.links.add(href)
            if fields.get("rel") == "canonical":
                self.canonicals.append(href)
            if fields.get("rel") == "alternate" and fields.get("type") == "text/markdown":
                self.alternates.append(href)
        if tag == "meta":
            if fields.get("name") in {"robots", "googlebot", "bingbot"}:
                require(fields.get("content") == "index, follow", "Unexpected crawler restriction")
            if fields.get("name") == "description":
                self.description = fields.get("content")

    def handle_endtag(self, tag):
        if tag == "div" and self.knowledge_depth:
            self.knowledge_depth -= 1
        if tag == "h1":
            self.in_heading = False
        if tag == "title":
            self.in_title = False
        if tag == "script":
            self.in_schema = False

    def handle_data(self, data):
        if self.knowledge_depth or self.in_heading:
            self.article.append(data)
        if self.in_title:
            self.title += data
        if self.in_schema:
            self.schema += data


def tokens(text):
    return re.findall(r"\b[\w]+(?:['-][\w]+)*", text.lower().replace("’", "'"))


def internal(href, files, current=None):
    url = urlsplit(href)
    if url.netloc and f"{url.scheme}://{url.netloc}" != ORIGIN:
        return None
    if not url.path:
        return current if url.fragment else None
    require(url.path.startswith("/"), f"Expected absolute internal path: {href}")
    target = url.path.lstrip("/")
    if target not in files:
        target = target.rstrip("/") + "/index.html" if target else "index.html"
    require(target in files, f"Missing linked resource: {href}")
    return ORIGIN + "/" + target.removesuffix("index.html")



def validate_command(command, help_text):
    prefix, operation, *arguments = shlex.split(command)
    error = f"Unverified CLI example: {command}"
    require(prefix == "walletauth" and operation in CLI_OPTIONS, error)
    require(operation in {"help", "--help", "version", "--version"} or re.search(rf"\b{operation}\b", help_text), error)
    if operation == "setup" and arguments[:1] == ["skills"]:
        arguments.pop(0)
    if operation in {"get", "update", "delete"}:
        require(arguments and not arguments[0].startswith("--"), error)
        arguments.pop(0)
    options = CLI_OPTIONS[operation].split()
    while arguments:
        flag = arguments.pop(0)
        require(flag in options, error)
        if flag not in CLI_SWITCHES:
            require(arguments and not arguments[0].startswith("--"), error)
            value = arguments.pop(0)
            if flag == "--skill-version":
                require(VERSION.fullmatch(value), error)


def prepare_content(text, issuer, release, skill_install):
    text = text.replace("<!-- shared:issuer-availability -->", issuer)
    text = text.replace("<!-- shared:skill-install -->", skill_install.strip())
    verified = release["status"] == "verified"
    text = re.sub(r"<!-- verified:start -->\n(.*?)<!-- verified:end -->", r"\1" if verified else "", text, flags=re.S)
    text = text.replace("<!-- release:unavailable -->", "" if verified else release["message"])
    for marker, field in {"VERSION": "version", "SHA256": "sha256", "GITHUB": "github", "NPM": "npm", "TARBALL": "tarball"}.items():
        text = text.replace(f"@RELEASE_{marker}@", release[field] if verified else "matching release")
    return text

def validate(site):
    files = inventory(site)
    pages, headings, links = {}, {}, {}
    require({path for path in files if path.endswith(".html")} == PAGES, "Expected exactly five canonical HTML pages")
    require({path for path in files if path.endswith("index.md")} == {path.replace(".html", ".md") for path in PAGES},
            "Expected exactly five equivalent Markdown pages")
    titles = set()
    help_text = subprocess.check_output(["node", WEBSITE.parent / "distribution/cli/src/walletauth.mjs", "--help"], text=True)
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
        joined_commands = re.sub(r"\\\n[ \t]*", " ", markdown)
        for command in re.findall(r"^(?:env -u AGENT_AUTH_ORIGIN )?(walletauth [^\r\n]+)$", joined_commands, flags=re.M):
            validate_command(command, help_text)
        md_links = re.findall(r"\[[^\]\n]+\]\(([^)\s]+)\)", markdown)
        preferred = f"[Preferred HTML]({canonical})"
        require(preferred in markdown, f"Markdown canonical missing: {md_path}")
        body = re.sub(r"^\s*(?:[-*]|\d+\.) +", "", markdown.replace(preferred, ""), flags=re.M)
        content = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", body)
        content = re.sub(r"^```[a-zA-Z0-9_-]+[ \t]*$", "```", content, flags=re.M)
        content = re.sub(r"(?m)(^#{2,6} .+?) \{#[a-z0-9-]+\}$", r"\1", content)
        require(tokens(content) == tokens(" ".join(page.article)), f"Semantic content differs: {html_path}")
        require(len(page.headings) == len(set(page.headings))
                and all(page.ids.count(anchor) == 1 for anchor in page.headings), f"Invalid heading ID: {html_path}")
        if html_path != "get-started/index.html":
            require([id for id in page.headings if id in CAPABILITIES] == CAPABILITIES, f"Unexpected capability order: {html_path}")
        headings[canonical] = set(page.headings)
        links[canonical] = page.links | set(md_links)
        pages[canonical] = {internal(href, files, canonical) for href in page.links}
        if canonical == ORIGIN + "/":
            schema = json.loads(page.schema)
            require(schema.get("@context") == "https://schema.org" and schema.get("@type") == "WebSite"
                    and schema.get("url") == canonical and schema.get("name") == "WalletAuth",
                    "Missing or inconsistent homepage structured data")
    for canonical, hrefs in links.items():
        for href in hrefs:
            target = internal(href, files, canonical)
            fragment = urlsplit(href).fragment
            if target and fragment:
                target = target.removesuffix("index.md")
                require(fragment in headings.get(target, set()) or fragment == "content", f"Missing anchor: {canonical} → {href}")
    retirements = json.loads((WEBSITE / "sources/retired-urls.json").read_text())
    require(retirements["policy"] == "404" and len(retirements["routes"]) == 34, "Invalid retired route inventory")
    for retired, destination in retirements["routes"].items():
        require(all(retired.lstrip("/") + "index." + suffix not in files for suffix in ("html", "md")), f"Retired route is published: {retired}")
        target = internal(destination, files)
        fragment = urlsplit(destination).fragment
        require(target in pages and (not fragment or fragment in headings[target]), f"Invalid retirement destination: {destination}")
    expected_search = set(PAGES) - {"index.html"}
    search_data = [path for path in files if re.search(r"search-data.*\.json$", path)]
    require(len(search_data) == 1, "Expected one local search index")
    search_routes = set(json.loads((site / search_data[0]).read_text()))
    require(search_routes == {"/" + path.removesuffix("index.html") for path in expected_search}, "Unexpected search routes")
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
    benchmark = json.loads((WEBSITE / "sources/search-benchmark.json").read_text())
    preferred_paths = set()
    for entry in benchmark["preferredAnswers"]:
        path = entry["path"]
        require(path not in preferred_paths, "Near-duplicate search destinations")
        preferred_paths.add(path)
        target = internal(path, files)
        fragment = urlsplit(path).fragment
        require(target in pages and fragment in headings[target], f"Missing preferred answer: {path}")
        answer = (site / urlsplit(path).path.lstrip("/") / "index.md").read_text()
        section = re.search(rf"(?m)^(#{{2,6}}) .+ \{{#{re.escape(fragment)}\}}$", answer)
        remaining = answer[section.end():]
        next_heading = re.search(rf"(?m)^#{{2,{len(section[1])}}} ", remaining)
        opening = (remaining[:next_heading.start()] if next_heading else remaining).lower()
        require(all(term in opening for term in entry["openingTerms"]), f"Missing answer qualification: {path}")
    limits = json.loads(POLICY.read_text())
    for filename, budget in [("index.md", limits["homepageTokenBudget"]), ("llms.txt", limits["llmsTokenBudget"])]:
        subprocess.run(["node", WEBSITE / "scripts/check-tokens.mjs", site / filename, str(budget)], check=True)
    return files


def build(output, release_path, revision, retained=None):
    require(not output.exists() and not output.is_symlink(), "Build output must be fresh")
    require(REVISION.fullmatch(revision), "Invalid source revision")
    version = subprocess.check_output(["hugo", "version"], text=True)
    require(re.search(r"\bv0\.172\.3(?:-|\s)", version), "Use pinned Hugo v0.172.3")
    policy = json.loads(POLICY.read_text())
    release = json.loads(release_path.read_text())
    mirror = release.pop("mirror", {})
    state = release.get("status")
    if retained:
        verify(retained / "site", read_manifest(retained / "publication-manifest.json"))
    require(state in {"verified", "withdrawn", "unavailable"}, "Unexpected release state")
    if state == "verified":
        require(VERSION.fullmatch(release["version"]) and SHA256.fullmatch(release["sha256"]), "Invalid release identity")
        require(all(REVISION.fullmatch(release[key]) for key in ("catalogSHA", "source", "upstream")),
                "Invalid coordinated release revision")
        number = release["version"]
        package = policy["package"]
        catalog = release["catalogSHA"]
        cli = "https://github.com/" + policy["cli"] + "/releases/"
        expected_urls = {
            "github": cli + f"tag/v{number}",
            "skill": f"https://github.com/{policy['skill']}/tree/{catalog}/skills/walletauth",
            "npm": f"https://www.npmjs.com/package/{package}/v/{number}",
            "tarball": cli + f"download/v{number}/{package}-{number}.tgz",
        }
        require(all(release[key] == value for key, value in expected_urls.items()), "Release links differ from the verified version")
    knowledge = WEBSITE.parent / "knowledge/public"
    reference = (base64.b64decode(mirror["references/workflow.md"], validate=True).decode()
                 if state == "verified" else
                 "# Issuer eligibility\n\nAutonomous use is unavailable until a compatible release is verified. Review your local or test issuer's configuration.")
    paragraphs = reference.strip().split("\n\n")
    require(len(paragraphs) >= 2 and paragraphs[0].startswith("# "), "Missing shared issuer statement")
    skill_install = (WEBSITE / "sources/install-skill.md").read_text()
    with tempfile.TemporaryDirectory(prefix="walletauth-hugo-") as directory:
        clean = Path(directory)
        for name in ["content", "layouts", "static"]:
            shutil.copytree(WEBSITE / name, clean / name)
        shutil.copytree(knowledge, clean / "knowledge/public")
        shutil.copy2(WEBSITE / "hugo.toml", clean)
        for content in [clean / "content", clean / "knowledge/public"]:
            for page in content.rglob("*.md"):
                text = prepare_content(page.read_text(), paragraphs[1], release, skill_install)
                heading, frontmatter, _body = text.split("+++", 2)
                data = tomllib.loads(frontmatter)
                require(not heading and data["title"] and data["description"], f"Missing page metadata: {page.name}")
                page.write_text(text)
        stage_theme(clean, policy["hextra"], WEBSITE / "node_modules/flexsearch/dist/flexsearch.bundle.min.js")
        (clean / "data").mkdir()
        (clean / "data/release.json").write_text(json.dumps(release))
        subprocess.run(["hugo", "--source", clean, "--destination", output / "site", "--theme", "hextra",
                        "--noBuildLock", "--printPathWarnings", "--panicOnWarning"], check=True)
    site = output / "site"
    markdown_pages = []
    for page in sorted(site.rglob("index.md")):
        text = re.sub(r"\]\(/(?!/)", f"]({ORIGIN}/", page.read_text()).strip() + "\n"
        page.write_text(text)
        markdown_pages.append(text)
    (site / "llms-full.txt").write_text("# WalletAuth public knowledge\n\n" + "\n---\n\n".join(markdown_pages))
    stage_mirror(site, release, mirror, retained / "site" if retained else None, policy["withdrawnVersions"])
    if key := policy.get("indexNowKey"):
        require(re.fullmatch(r"[a-zA-Z0-9-]{8,128}", key), "Invalid public IndexNow key")
        (output / "site/indexnow-key.txt").write_text(key + "\n")
    files = validate(output / "site")
    website_inputs = {p.relative_to(WEBSITE).as_posix(): digest(p.read_bytes())
                      for area in ["content", "layouts", "static"] for p in (WEBSITE / area).rglob("*") if p.is_file()}
    website_inputs.update({p.relative_to(WEBSITE.parent).as_posix(): digest(p.read_bytes())
                           for p in sorted(knowledge.rglob("*.md"))})
    for name in ["package-lock.json", "scripts/site.py", "scripts/theme.py", "scripts/snapshot.py",
                 "scripts/production.py", "scripts/skill_mirror.py", "sources/install-skill.md",
                 "sources/search-benchmark.json", "sources/retired-urls.json"]:
        website_inputs[name] = digest((WEBSITE / name).read_bytes())
    website_inputs["hugo.toml"] = digest((WEBSITE / "hugo.toml").read_bytes())
    manifest = {
        "schema": SCHEMA, "origin": ORIGIN, "source": {"repository": SOURCE, "revision": revision}, "destination": DESTINATION,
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
    args.add_argument("--retained", type=Path)
    options = args.parse_args()
    build(options.output.resolve(), options.release, options.revision, options.retained)
