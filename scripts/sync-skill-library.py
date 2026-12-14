#!/usr/bin/env python3
"""Screen pinned GitHub archives and stage a cold, reviewable skill collection.

The importer never checks out a repository, extracts an archive, or executes
source content. Its only write target is a new directory outside product/.
"""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import sys
import tarfile
import tempfile
from urllib.parse import quote
from urllib.request import urlopen

PRODUCT = Path(__file__).resolve().parent.parent / "product"
LIBRARY = PRODUCT / "library"
FIELDS = ("id", "title", "category", "summary", "triggers", "antiTriggers", "taskTypes",
          "requirements", "verification")
IDENTITY = ("id", "repository", "commit", "committedAt", "checkedAt")
VERSION = "godskills-library-selection-v1"
MAX_ARCHIVE = 200_000_000
MAX_FILE = 2_000_000
MAX_EXPANDED = 1_000_000_000
CODE = {".py", ".sh", ".js", ".mjs", ".ts", ".tsx", ".ipynb", ".html"}
TEXT = CODE | {".md", ".txt", ".xml", ".json", ".rels", ".template", ".css"}
LEGAL = re.compile(r"(?:licen[cs]e(?:\.\w+)?|notice(?:\.\w+)?|third[-_]party[-_]notices(?:\.\w+)?)", re.I)
IGNORE = re.compile(r"(?:agents/openai\.ya?ml|(?:tests?|evals?|evaluations?)/.*|"
                    r"(?:assets/)?[^/]*\.(?:png|svg)|EVAL\.md)", re.I)
RESERVED = re.compile(r"(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?", re.I)
REASONS = {
    "duplicate": "Identical SKILL.md already counted. Supporting files may differ.",
    "example": "Test, example, fixture, template or infrastructure for an upstream repository.",
    "license": "No applicable text grant confirmed, or terms outside the screened MIT, ISC and Apache-2.0 set.",
    "host": "Host-specific workflow, deferred plugin dependency or alternate host projection.",
    "review": "Installer, sensitive workflow, embedded assets or helper behavior needs additional review.",
    "editorial": "Outside this selection. This is not an assessment of method quality or safety.",
}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def stable(value):
    return (json.dumps(value, indent=2, ensure_ascii=False) + "\n").encode()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def blob(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()


def path_ok(path):
    check(isinstance(path, str) and not re.search(r'[\\:<>"|?*\x00-\x1f]', path)
          and all(v and not v.endswith((".", " ")) and not RESERVED.fullmatch(v)
                  for v in path.split("/")), f"Invalid relative path: {path}")


def slug(value):
    return re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", value) is not None


def identity(source):
    check(slug(source["id"]) and re.fullmatch(r"[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+", source["repository"])
          and source["repository"].split("/")[-1] not in {".", ".."}
          and re.fullmatch(r"[a-f0-9]{40}", source["commit"]), "Expected a GitHub repository and a full commit")
    return {key: source[key] for key in IDENTITY}


def export_selection():
    """The release card is the editable curation record. No second copy of the catalog."""
    inventory = json.loads((LIBRARY / "inventory.json").read_bytes())
    index = json.loads((LIBRARY / "index.json").read_bytes())
    sources = {s["id"]: {**identity(s), "skills": []} for s in inventory["sources"]}
    for card in index["skills"]:
        origin = card["source"]
        row = {key: card[key] for key in FIELDS}
        row["path"] = origin["path"]
        if origin.get("support"):
            row["support"] = origin["support"]
        sources[origin["id"]]["skills"].append(row)
    return {"schema": VERSION, "sources": list(sources.values())}


def archive_stream(source, cache, download):
    """A local archive is user-supplied input. Replay against the release digests to authenticate its bytes."""
    identity(source)
    if cache:
        path = cache / (source["id"] + ".tar.gz")
        check(path.is_file() and not path.is_symlink() and path.stat().st_size <= MAX_ARCHIVE,
              f"Missing, linked or oversized archive: {path}")
        return path.open("rb")
    check(download, "Supply --cache or --download")
    url = f'https://codeload.github.com/{source["repository"]}/tar.gz/{source["commit"]}'
    stream = tempfile.TemporaryFile()
    with urlopen(url, timeout=120) as response:
        check(response.url.startswith("https://codeload.github.com/"), "Unexpected archive host")
        while chunk := response.read(1024 * 1024):
            check(stream.tell() + len(chunk) <= MAX_ARCHIVE, "Archive size limit exceeded")
            stream.write(chunk)
    stream.seek(0)
    return stream


def scan(source, cache, download):
    """Read only ordinary bodies, notices, and selected subtrees, without materializing any source paths."""
    requested = set()
    prefixes = []
    for row in source.get("skills", []):
        path = row["path"]
        path_ok(path)
        check(path.endswith("/SKILL.md"), "Select a complete skill directory")
        prefixes.append(path[:-8])
        for support in row.get("support", []):
            path_ok(support)
            requested.add(support)
    if source["repository"] == "vercel-labs/agent-skills":
        requested.add("README.md")
    files, bodies, paths = {}, {}, set()
    total = 0
    with archive_stream(source, cache, download) as stream, tarfile.open(fileobj=stream, mode="r|gz") as tar:
        for index, member in enumerate(tar):
            total += member.size
            check(0 <= member.size and total <= MAX_EXPANDED and index < 100_000,
                  "Expanded archive limit exceeded")
            if member.isdir():
                continue
            path = member.name.partition("/")[2]
            check(path and path not in paths, f"Duplicate or malformed archive path: {path}")
            paths.add(path)
            entry = path == "SKILL.md" or path.endswith("/SKILL.md")
            selected = path.startswith(tuple(prefixes)) or path in requested
            if not (entry or selected or LEGAL.fullmatch(path.split("/")[-1])):
                continue
            if not member.isfile():
                check(not selected, f"Special file in selected folder: {path}")
                continue
            check(member.size <= MAX_FILE, f"Oversized resource: {path}")
            data = tar.extractfile(member).read()
            check(len(data) == member.size, f"Truncated resource: {path}")
            files[path] = data
            if entry:
                # These strings are evidence only. Never invoke YAML tags or template engines.
                text = data.decode("utf-8", "replace")
                bodies[path] = {"blobSha": blob(data), "bytes": len(data),
                                "frontmatter": bool(re.match(r"^\ufeff?---\r?\n.+?\r?\n---", text, re.S))}
        check(tar.pax_headers.get("comment") == source["commit"], "Archive commit marker mismatch")
    return files, bodies


def evidence(path, files):
    """Respect nearer license files and retain ancestor attribution, including nested project notices."""
    parents = list(PurePosixPath(path).parents)
    notices = sorted((p for p in files if LEGAL.fullmatch(PurePosixPath(p).name)
                      and PurePosixPath(p).parent in parents),
                     key=lambda p: (parents.index(PurePosixPath(p).parent), p))
    licenses = [p for p in notices if p.lower().split("/")[-1].startswith(("license", "licence"))]
    return (licenses[0] if licenses else None), notices


def classify_license(data):
    text = " ".join(data.decode("utf-8", "replace").split())
    if (text.startswith("Apache License Version 2.0") and "END OF TERMS AND CONDITIONS" in text
            and "Grant of Copyright License" in text):
        return "Apache-2.0"
    if ("Permission is hereby granted, free of charge" in text[:600]
            and "Copyright" in text[:500] and "THE SOFTWARE IS PROVIDED" in text):
        return "MIT"
    if text.startswith("ISC License") and "Permission to use, copy, modify, and/or distribute" in text:
        return "ISC"
    return None


# The Vercel repository and these four cards explicitly declare MIT and name
# Vercel as author. Keep that evidence and add the full standard permission
# text. This file is a local notice, not a purported upstream LICENSE blob.
MIT = """MIT License

Attribution: Vercel (author in SKILL.md). Copyright belongs to the respective contributors.
Source: https://github.com/vercel-labs/agent-skills
The repository README and the selected SKILL.md files specify MIT.
Godskills supplies this standard license text for redistribution.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
"""


def adapt(repo, path, data):
    """Small, visible portability and safety edits only. Preserve the original digest separately."""
    text = data.decode("utf-8")
    check(not re.search(r"[\x00\u202a-\u202e\u2066-\u2069]", text), f"Hidden control in {path}")
    check(not text.startswith("version https://git-lfs.github.com/spec/"), f"LFS pointer in {path}")
    reason = None
    if repo == "iOfficeAI/OfficeCLI" and path.endswith("/SKILL.md"):
        reason = "Removed remote shell installation and required a fresh destination."
        text, count = re.subn(r"(?ms)^## (?:Setup|BEFORE YOU START).*?(?=^## )",
            "## Prerequisite\n\nUse an existing, authorized OfficeCLI installation. "
            "Check its version and work on a fresh copy. If unavailable, report the missing tool.\n\n", text, count=1)
        check(count == 1, "OfficeCLI setup changed")
        text = re.sub(r'(?m)^officecli close .*?rm -f .*$', 'test ! -e "$FILE" || exit 1', text)
    if repo == "elevenlabs/skills":
        reason = "Replaced automatic setup with an explicit preconfigured service dependency."
        text = re.sub(r"(?m)^> \*\*Setup, before writing any code:.*$",
            "> Use only the host’s authorized ElevenLabs connection. If unavailable, report that dependency.", text)
        text = re.sub(r"(?ms)^## CLI \(Recommended\).*?(?=^## )", "## CLI\n\nUse a preconfigured ElevenLabs connection only.\n\n", text)
        text = re.sub(r"(?m)^Run `npx -y @elevenlabs/cli@latest onboard init`.*$",
                      "Use the host’s secret manager. Do not request or expose a key in chat.", text)
        text = text.replace("use the `setup-api-key` skill", "report the missing ElevenLabs connection")
    if repo == "MiniMax-AI/skills" and path.endswith("/xlsx_unpack.py"):
        reason = "Refuse an existing output directory instead of deleting its contents."
        text = text.replace("    if os.path.exists(output_dir):\n        shutil.rmtree(output_dir)\n    os.makedirs(output_dir)",
                            "    os.makedirs(output_dir, exist_ok=False)")
        check("    shutil.rmtree(output_dir)\n" not in text, "Unexpected XLSX output removal")
    if repo == "openai/skills" and path.endswith("/jupyter-notebook/SKILL.md"):
        reason = "Resolve the notebook helper from the packaged skill directory."
        text = re.sub(r'(?m)^export CODEX_HOME=.*$', '# Set SKILL_DIR to the folder containing this SKILL.md.', text)
        text = text.replace("$CODEX_HOME/skills/jupyter-notebook", "$SKILL_DIR")
        text = re.sub(r"(?m)^User-scoped skills install.*$", "", text)
    if repo == "vercel-labs/agent-skills" and path.endswith("REFERENCE.md"):
        reason = "Corrected relative links in the compiled guide to included rule files."
        if "/react-best-practices/" in path:
            text = re.sub(r'\]\(\./([a-z-]+\.md)\)', r'](rules/\1)', text)
        if "/react-view-transitions/" in path:
            text = text.replace("](../SKILL.md", "](SKILL.md")
            text = re.sub(r'\]\(([a-z-]+\.md)(?=[#)])', r'](references/\1', text)
    if repo == "MiniMax-AI/skills" and "/shader-dev/" in path and not path.endswith("/SKILL.md"):
        reason = "Corrected the link back to the parent shader guide."
        text = text.replace("](SKILL.md)", "](../SKILL.md)")
    if repo == "android/skills" and path.endswith("/deeplinks-syntheticbackstack.md"):
        reason = "Replaced an unavailable external sample README with the packaged navigation guide."
        text = text.replace("](README.md)", "](../../../../../../SKILL.md)")
    if repo == "wshobson/agents" and path.endswith("/quantized-export/SKILL.md"):
        reason = "Resolved the shared model catalog relative to the selected folder."
        text = text.replace("`references/model-catalog.md`", "`../finetuning-method-selection/references/model-catalog.md`")
    if not reason or text.encode() == data:
        return data, None
    message = "Modified by Godskills. " + reason
    if path.endswith(".py"):
        text = text.replace("\n", "\n# " + message + "\n", 1)
    elif path.endswith("/SKILL.md"):
        text, count = re.subn(r"\n---\r?\n", "\n---\n\n> " + message + "\n", text, count=1)
        check(count == 1, "Expected frontmatter")
    else:
        text = "> " + message + "\n\n" + text
    return text.encode(), reason


def adapt_card(source, row, files, emit):
    repo, sid, commit = source["repository"], source["id"], source["commit"]
    path, card_id = row["path"], row["id"]
    check(slug(card_id) and card_id.startswith("source-" + sid + "-"), f"Bad card identity: {card_id}")
    check(path in files and len(files[path]) > 1000, f"Missing or undersized method: {path}")
    check(re.match(rb"---\r?\n.+?\r?\n---", files[path], re.S), f"Expected skill frontmatter: {path}")
    folder = path[:-8]
    extra = set(row.get("support", []))
    paths = {p for p in files if p.startswith(folder) and not IGNORE.fullmatch(p[len(folder):])}
    license_path, notices = evidence(path, files)
    if (repo == "getsentry/skills" and license_path and files[license_path].strip() ==
            b"Apache License 2.0\n\nThis skill contains original content.\nSee repository root LICENSE for full terms."):
        license_path = "LICENSE"  # local note redirects to the full grant, retain both
    spdx = classify_license(files[license_path]) if license_path else None
    legal = set(notices)
    resources = sorted((paths | extra) - legal - {path})
    local_notice = None
    if repo == "vercel-labs/agent-skills" and not license_path:
        check(b"## License\n\nMIT" in files["README.md"] and b"\nlicense: MIT\n" in files[path]
              and b"author: vercel" in files[path], "Vercel MIT declarations changed")
        license_path, spdx = "README.md", "MIT"
        local_notice = {**emit(sid, "NOTICE-MIT.txt", MIT.encode()), "origin": "local-notice"}
    check(spdx and license_path, f"Review the applicable license: {repo}/{path}")
    prefix = f"https://github.com/{repo}/blob/{commit}/"
    for p in resources:
        check(p in files and not LEGAL.fullmatch(PurePosixPath(p).name)
              and not p.endswith("/SKILL.md"), f"Unexpected or missing dependency: {p}")
        check(PurePosixPath(p).suffix in TEXT or p.endswith("/.rels"), f"Review the required asset: {p}")
        check(all(not part.startswith(".") or part in {".curated", ".github", ".rels"}
                  for part in p.split("/")), f"Hidden dependency: {p}")
        check(not set(p.split("/")) & {"hooks", "node_modules", "__pycache__", ".git"},
              f"Unsafe dependency: {p}")
        nearer, terms = evidence(p, files)
        check((not nearer or nearer in legal) and set(terms).issubset(legal),
              f"Separate license or notice needs review: {p}")
    license_record = {**emit(sid, license_path, files[license_path]), "spdx": spdx,
                      "blobSha": blob(files[license_path]), "url": prefix + quote(license_path)}
    notice_records = [{**emit(sid, p, files[p]), "blobSha": blob(files[p])}
                      for p in notices if p != license_path]
    if local_notice:
        notice_records.append(local_notice)
    modifications = []

    def copy(p):
        original = files[p]
        content, reason = adapt(repo, p, original)
        if reason:
            modifications.append({"path": p, "originalSha256": sha(original), "reason": reason})
        if p.endswith((".json", ".ipynb")):
            obj = json.loads(content)
            if p.endswith("package.json"):
                check("scripts" not in obj and "bin" not in obj, f"Executable package configuration: {p}")
        check(not re.search(rb"(?im)(?:curl .{0,250}\|\s*(?:ba)?sh\b|irm .{0,160}\|\s*iex\b|"
                            rb"LD_PRELOAD|^hooks:\s*|-----BEGIN (?:RSA |EC )?PRIVATE KEY)", content),
              f"Review potentially unsafe resource: {p}")
        return {**emit(sid, p, content), "blobSha": blob(original)}

    entry = copy(path)
    refs = [{**copy(p), "type": "code" if PurePosixPath(p).suffix in CODE else "reference"}
            for p in resources]
    origin = {"id": sid, "repository": repo, "commit": commit, "path": path,
              "url": prefix + quote(path), "blobSha": entry["blobSha"], "sha256": sha(files[path]),
              "license": license_record, "notices": notice_records, "modifications": modifications}
    if extra:
        origin["support"] = sorted(extra)
    return {**{key: row[key] for key in FIELDS}, "kind": "upstream", "maturity": "upstream-screened",
            "entrypoint": entry["path"], "entrypointSha256": entry["sha256"], "bytes": entry["bytes"],
            "estimatedTokens": (entry["bytes"] + 3) // 4, "resources": refs, "source": origin,
            "review": {"license": "evidence-recorded", "content": "screened", "execution": "untested"}}


def disposition(repo, path, files):
    if re.search(r"(^|/)(tests?|fixtures?|evals?|examples?|templates?|\.claude)/", path):
        return "example"
    if (repo == "anthropics/skills" and path.split("/")[1] in {"docx", "pptx", "xlsx", "webapp-testing",
                                                              "skill-creator", "web-artifacts-builder"}):
        return "review"
    if repo in {"heygen-com/hyperframes", "pbakaus/impeccable", "railwayapp/railway-skills"}:
        return "review"
    if repo in {"figma/mcp-server-guide", "remotion-dev/skills", "hashicorp/agent-skills",
                "MicrosoftDocs/Agent-Skills", "NVIDIA/skills", "modelcontextprotocol/inspector",
                "modelcontextprotocol/typescript-sdk"}:
        return "license"
    if repo in {"anthropics/skills", "openai/plugins", "openai/skills"}:
        license_path, _ = evidence(path, files)
        if not license_path or not classify_license(files[license_path]):
            return "license"
    if (repo in {"googleworkspace/cli", "firecrawl/skills", "vercel-labs/agent-browser"} or
            path.startswith(("providers/", "plugins/antigravity/", "plugins/minimax/", "codex/"))):
        return "host"
    return "editorial"


def build(selection, cache, download, base):
    check(selection["schema"] == VERSION, "Unrecognized curation record")
    sources = sorted(selection["sources"], key=lambda s: s["id"])
    ids = [s["id"] for s in sources]
    check(ids and len(ids) == len(set(ids)), "Empty selection or duplicate source id")
    seen, cards, census, packaged = set(), [], [], {}
    all_bodies = {}
    counts = dict.fromkeys(REASONS, 0)

    def emit(sid, name, data):
        path_ok(name)
        data.decode("utf-8")
        rel = "sources/" + sid + "/" + name
        record = {"path": "library/" + rel, "sha256": sha(data), "bytes": len(data)}
        key = rel.casefold()
        if key in packaged:
            check(packaged[key] == record, f"Conflicting output path: {rel}")
        else:
            packaged[key] = record
            if base:
                target = base / rel
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open("xb") as writer:
                    writer.write(data)
        return record

    for s in sources:
        files, bodies = scan(s, cache, download)
        selected = {row["path"] for row in s["skills"]}
        check(len(selected) == len(s["skills"]), "Duplicate selected path")
        for row in sorted(s["skills"], key=lambda r: r["id"]):
            card = adapt_card(s, row, files, emit)
            digest = card["source"]["blobSha"]
            check(digest not in seen, f"Duplicate selected body: {row['id']}")
            seen.add(digest)
            cards.append(card)
        pins = {p: digest["blobSha"] for p, digest in sorted(bodies.items())}
        all_bodies[s["id"]] = pins
        holds = {p: disposition(s["repository"], p, files) for p in pins if p not in selected}
        census.append({**identity(s), "inspected": len(bodies), "bundled": len(selected),
                       "bodyListSha256": sha(stable(pins)), "held": holds})

    check(len(cards) == len({c["id"] for c in cards}), "Duplicate card id")
    cards.sort(key=lambda c: c["id"])
    for s in census:
        buckets = {}
        for path, reason in s["held"].items():
            digest = all_bodies[s["id"]][path]
            if digest in seen:
                reason = "duplicate"
            seen.add(digest)
            counts[reason] += 1
            buckets.setdefault(reason, []).append(path)
        s["held"] = dict(sorted(buckets.items()))
    totals = {"repositories": len(sources), "bundledRepositories": sum(bool(s["skills"]) for s in sources),
              "inspected": sum(s["inspected"] for s in census), "distinctBodies": len(seen),
              "bundled": len(cards), "held": sum(counts.values()), "heldByReason": counts,
              "packagedFiles": len(packaged), "packagedBytes": sum(p["bytes"] for p in packaged.values()),
              "codeResources": len({r["path"] for c in cards for r in c["resources"] if r["type"] == "code"}),
              "referenceResources": len({r["path"] for c in cards for r in c["resources"] if r["type"] == "reference"})}
    index = {"schema": "godskills-agent-library-v1", "authority": "none", "activation": "none",
             "execution": "none", "skills": cards}
    inventory = {"schema": "godskills-library-inventory-v1", "totals": totals, "dispositions": REASONS,
                 "sources": census}
    for name, document in [("index.json", index), ("inventory.json", inventory)]:
        if base:
            (base / name).write_bytes(stable(document))
        else:
            check((LIBRARY / name).read_bytes() == stable(document), f"Replay differs from {name}")
    if not base:
        folder = LIBRARY / "sources"
        stored = set()
        for file in folder.rglob("*"):
            check(not file.is_symlink(), f"Link in packaged tree: {file.name}")
            if file.is_file():
                path = file.relative_to(LIBRARY).as_posix().casefold()
                check(path in packaged and sha(file.read_bytes()) == packaged[path]["sha256"],
                      f"Replay differs from {path}")
                stored.add(path)
        check(stored == set(packaged), "Missing source files")
    print(json.dumps(totals, indent=2))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--export", action="store_true", help="Write an editable selection to stdout")
    cli.add_argument("--selection", type=Path, help="Selection JSON, only for staging")
    cli.add_argument("--stage", type=Path, help="New, empty output path outside the product")
    cli.add_argument("--inspect", nargs=2, metavar=("OWNER/REPO", "COMMIT"), help="Survey one GitHub archive")
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--cache", type=Path, help="Read <source-id>.tar.gz archives locally")
    mode.add_argument("--download", action="store_true", help="Fetch public archives from GitHub")
    args = cli.parse_args()
    if args.export:
        sys.stdout.buffer.write(stable(export_selection()))
        return
    if args.inspect:
        repo, commit = args.inspect
        s = {"id": re.sub("[^a-z0-9]+", "-", repo.lower()).strip("-"), "repository": repo,
             "commit": commit, "committedAt": None, "checkedAt": None}
        files, bodies = scan(s, args.cache, args.download)
        print(json.dumps({**s, "candidates": bodies, "licenseFiles":
                          {p: sha(d) for p, d in files.items() if LEGAL.fullmatch(PurePosixPath(p).name)}}, indent=2))
        return
    check(not args.selection or args.stage, "Custom selections require a fresh --stage output")
    selection = json.loads(args.selection.read_bytes()) if args.selection else export_selection()
    if args.stage:
        target = args.stage.resolve()
        check(not target.is_relative_to(PRODUCT) and not target.exists(), "Use a new path outside product")
        with tempfile.TemporaryDirectory(dir=target.parent) as scratch:
            tree = Path(scratch) / "library"
            tree.mkdir()
            build(selection, args.cache, args.download, tree)
            tree.rename(target)
    else:
        build(selection, args.cache, args.download, None)


if __name__ == "__main__":
    main()
