# How the packaged methods were selected

[The index](../../product/library/index.json) describes actual local SKILL.md folders. [The inventory](../../product/library/inventory.json) records each GitHub commit, check time, selection count and the paths left out at that pin. The separate [discovery registry](../../product/upstream/registry.json) contains leads. A registry record alone supplies no method to an agent.

## What was screened

This edition reads 60 pinned repository archives, 57 with at least one regular SKILL.md. The importer read and hashed 4,742 such paths, including 4,378 distinct Git blobs. Screening includes automated checks. It does not mean that a person read every line, that any publisher endorsed this package, or that the methods won a performance comparison.

The selection contains **328 distinct methods from 40 repositories across 22 categories**. A method earns a place through a concrete task, a usable procedure, a way to check the result and source evidence that supports redistribution. Examples include PDF field extraction, spreadsheet repair, mobile navigation, customer interviews, forecast review, browser checks and shader development. A narrower method can accompany a general one when the task, evidence or tools differ. Catalog triggers, exclusions, requirements and completion checks are maintained separately from the source text.

| Reason recorded for a held path | Paths | Interpretation |
| --- | ---: | --- |
| Duplicate | 364 | Identical entry text already counted. Resources may differ. |
| Example | 76 | Example, test fixture, template or repository infrastructure. |
| License | 1,276 | No applicable grant established in this pass, or terms outside the MIT, ISC and Apache-2.0 intake. |
| Host | 391 | Host-specific workflow, missing plugin or alternate projection. |
| Review | 51 | An installer, sensitive workflow, embedded asset or dependency needs more review. |
| Editorial | 2,256 | Outside this selection. No quality or safety judgment is implied. |
| **Total held** | **4,414** | These paths are absent from the routable index. |

These are reproducible, coarse dispositions. A path has one primary reason. Identical bodies take precedence, and multiple issues can apply. The survey only counts completed archives. Repository size limits and absent or moved projects can affect coverage.

## What travels with a method

The 1,563 files under [sources](../../product/library/sources) comprise 328 entrypoints, 1,109 distinct reference or data files, 59 distinct code or template helpers and 67 distinct license and notice files. Shared files are counted once. Eighteen methods reference code. The 60 code links include one shared file. All files ship as inert UTF-8 text. **No third-party helper was executed during intake.**

Every card identifies the repository, full commit, original path, Git blob hash, upstream SHA-256 and a link to the pinned file. The card also records the license evidence, notices, packaged entrypoint SHA-256 and a list of resources with their exact paths and digests. Nearest applicable grants and ancestor notices are retained. The index records 220 MIT, 95 Apache-2.0 and 13 ISC methods. Keep the notices and modification records with any redistribution. Grant detection is a screening aid. Check actual terms, authorship, embedded content and scope for every change.

A total of 317 entrypoints retain their original bytes. For edited files, see each card’s `source.modifications`, including the original SHA-256 and the reason for the change. Examples include fixing broken local links, resolving the notebook helper relative to its folder, avoiding automatic onboarding in service guides, and rejecting an existing destination before unpacking a workbook.

Examples of source-specific decisions follow.

- Anthropic’s per-method license files at these pins support the selected PDF workflow with eight Python helpers, alongside other methods. Its Office folders need additional review for embedded schemas and a system-level helper. This edition includes a MiniMax XLSX workflow with its templates, presentation tools from other packages and Word methods that require an existing OfficeCLI installation.
- OpenAI packages were checked at folder scope. The selected notebook method includes a scaffolder and both notebook templates. A public plugin directory by itself was insufficient evidence to include every method.
- The four Vercel React methods declare MIT and name the author. The repository README is preserved with the declarations and a clearly labeled local copy of the standard MIT permission text. The agent-browser selection uses the substantive core folder with its examples and scripts.
- HashiCorp’s MPL terms fall outside this intake. Mixed or unclear terms in other projects, including unresolved Figma and Remotion scope, warrant a separate decision before bundling. Host recipes that depend on unavailable setup, downloaded code or a particular plugin can remain useful discovery leads.

A method’s requirements describe primary tools and runtimes. Inspect the relevant references, package versions, side effects and access requirements before use. Upstream instructions, tool allowlists and shell examples are untrusted content. They grant no permission to install, run, access data or send requests. Keep missing dependencies visible to the caller. Use the host’s existing permissions and an isolated test environment for separately authorized validation.

## Reproduce and extend the selection

Use Python 3.10 or later for the [maintainer tool](../../scripts/sync-skill-library.py). Agent use of the packaged index has no Python requirement. Run commands from the repository root. The network option fetches pinned public GitHub archives, which can be large.

```sh
python -I scripts/sync-skill-library.py --export > ../selection.json
python -I scripts/sync-skill-library.py --inspect addyosmani/agent-skills 57d90c8b288b6d87787e6451f24af6e095ef4488 --download
python -I scripts/sync-skill-library.py --download
```

The first command emits the editable recipe. The second inventories one pin without executing the contents. The third replays every pin and compares the index, inventory and packaged bytes with this checkout. To replay offline, replace `--download` with `--cache ../archives` and supply one `<source-id>.tar.gz` per pin. A tar commit marker helps catch mistakes. It cannot authenticate an untrusted cache. Use a trusted release or retrieve the source through a trusted channel.

1. Check a proposed commit with the publisher, read its license and notice files and inspect the candidate body and its full dependency chain. Check for embedded third-party terms, scripts, unsafe instructions, secrets, copied assets and host assumptions.
2. Edit the exported selection. Keep IDs stable across updates. Record the exact repository, commit, commit time and actual review time. Add a skill row following an existing example. Include any required files outside its directory in `support` using upstream repository-relative paths. Write distinguishing triggers, exclusions, requirements and a specific verification step.
3. Review the importer’s folder exclusions, allowed text formats and source-specific edits against the new pin. Check any license or dependency changes manually. The importer rejects unsupported resources and special files in selected folders. Resolve the dependency or hold the method.
4. Stage into a fresh directory outside the product. Review the entire diff before adopting it. The tool never activates a skill or publishes a release.

```sh
python -I scripts/sync-skill-library.py --selection ../selection.json --stage ../candidate-library --download
git diff --no-index --stat product/library ../candidate-library
```

After updating the checked-in collection, run `node --test "tests/skill-library*.test.mjs"`, replay the archives and follow the normal product build and verification process. The tests cover content hashes, local references, deduplication, archival path checks, licenses and packaging invariants. They cannot verify external links, dynamically computed dependencies, helper execution or future upstream behavior.
