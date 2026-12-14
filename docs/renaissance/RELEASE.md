# Godskills Renaissance — release notes

Edition date: **13 December 2026, Chicago**. Source observations and machine timestamps use UTC.

## Delivered product

Renaissance makes the existing portable Godskills library usable through a visual Studio, a bounded context composer, curated missions and a local agent interface. It preserves the previous 103 native catalog records and adds 12 original methods with explicit `authored` maturity.

| Surface | Shipped scope |
| --- | --- |
| Native library | 115 skills across 22 categories |
| New methods | 12 authored entrypoints, each with a worked reference and provenance |
| Missions | 12 ordered workflows with selectable phases |
| Source directory | 96 selected skill paths across 34 pinned GitHub repositories |
| Studio | Library, Missions, Atlas, Sources and an ordered context tray |
| Agent interface | Five read-only MCP tools, resources and a task prompt |
| Packaging | Deterministic full exports and selected skill bundles |
| Installation | Verified runtime, selective native installation, backup receipt and rollback |

The runtime and Studio use Node 24+ built-ins, with no runtime dependency installation, API key or hosted model. The separate upstream checker uses public GitHub GET requests when explicitly run. Opening Studio or MCP does not fetch upstream content.

### What changed

- The Studio offers real catalog search, complete entrypoint inspection, relationships, mission phases, budget-aware selection, Markdown/JSON downloads and copyable commands. It uses the same verified workbench as the CLI and MCP process.
- Search uses the new offline lexical context ranking in user-facing surfaces. Existing JavaScript callers retain the historical ranking by default. Plans disclose their selection reasons, exclusions and oversized items; they never return a silently truncated entrypoint.
- Bundles contain complete selected native skill folders and a manifest. They exclude unrelated skills and the user's private task query. An estimated token budget covers entrypoints, not references or the host's entire context.
- The MCP process supports the 2026-07-28 request metadata protocol and 2025-11-25 initialization. Full skill and plan instructions appear once in text content, with structured metadata separately.
- The source directory records immutable commits, selected Git blob identities, observation dates and license evidence. Third-party skill bodies and scripts are not bundled or executed. `check-upstreams.mjs` reports changes without installing them, with at most 50 public API requests per run.
- Installation can select named native skills while installing a complete runtime. Existing unrelated skills remain in place; replacement bytes are journaled in a separate backup directory.
- Native methods now cover skill intake, MCP contracts, context budgets, parallel integration, uncertain tool calls, design tokens, Figma components, responsive regression, React data flow, video formats, caption timing and source reconciliation.

## Verified identities

- Starting commit: `bda1e3dfb2f7281506360d32501530985ee42289`.
- Content release: `aa4fe14e793c19787354e4424abe7cd07ed3a7073b6daf82a6755754f2fe7878`.
- Manifest: 451 hashed product files, plus `release.json`.
- Upstream snapshot closed: `2026-12-14T03:01:57Z`.

The content release identifies the portable pack independently of documentation-only Git commits. The exact machine-readable validation summary is [validation.json](validation.json).

## Validation

| Check | Observed result |
| --- | --- |
| Current portable suite | 529 tests: **528 passed, 0 failed, 1 skipped** |
| Full current repository suite | 2154 tests: 2108 passed, 44 failed, 2 skipped |
| Untouched November baseline, same environment | 2123 tests: 2077 passed, 44 failed, 2 skipped |
| Comparison of failing test names | **Zero additional failures**; inherited failure count unchanged |
| Independent protocol review | 24 stdio requests; 16 modern results checked against the official schema |
| Independent local HTTP review | 22 endpoint, request and rejection checks |
| Browser flows | Chromium desktop and narrow mobile layouts, exports, clipboard, keyboard, filters and tray behavior passed |
| Live source comparison | Cloudflare head and all four selected skill blobs unchanged; zero errors |

The portable skip requires different filesystem volumes. The inherited full-suite failures include Windows-specific paths, original source-warehouse dependencies and historical receipt assumptions. They also fail at the untouched starting commit. The full historical suite is therefore **not green in this Linux environment**. Its failing test names and log digests are retained in the validation summary, rather than being hidden by the current product test command.

The regression comparison caught and corrected an overly broad tool-recovery trigger that displaced notification-delivery routing. It also updated a root README branding assertion while retaining the portable product's full name. A named, digest-bound compatibility transition preserves all 103 prior catalog records; old golden fixtures were not rewritten.

Browser checks used Chromium at widths including 320, 390, 1366 and 1440 pixels. Firefox, Safari and physical mobile devices were not exercised. MCP checks establish the tested protocol behavior; they do not establish universal host compatibility or certification. The temporary installation exercise verified a selective installation and restoration of existing and unrelated bytes through rollback.

## How to run

```sh
node product/bin/godskills.mjs studio
node product/bin/godskills.mjs search "Build a reliable MCP connector" --limit 3
node product/bin/godskills.mjs plan --mission ship-product --budget 6000
node product/bin/godskills.mjs mcp
node product/bin/godskills.mjs validate
node scripts/test-product.mjs
```

The Studio is at `http://127.0.0.1:4321`. Windows users can also launch `product/Start-Godskills.cmd`. The [integration guide](../../product/INTEGRATIONS.md) covers MCP process configuration. [Maintenance](MAINTENANCE.md) explains source checks, accepting updates and release verification.

## Windows workstation delivery

The release was independently verified on the target Windows workstation using Node **24.18.0**. Its portable suite completed with **528 passed, zero failed and one skipped**. The verified installer then upgraded all **115 native skills** and the complete runtime, retaining the previous runtime and replaced native folders in its backup journal.

The installed content identity matches the release above. After installation, the local Studio returned `ready` with that exact identity and 115 skills. The original November checkout and its untracked handoff material remained in place. The development worktree contains the published feature branch.

For the default workstation installation, the runtime is at `%USERPROFILE%\.agents\godskills`. Launch its `Start-Godskills.cmd` when Studio is stopped, then open `http://127.0.0.1:4321`. The installation journal is at `%USERPROFILE%\.agents\godskills-backups\renaissance-20261213-2f405d6\install-receipt.json`. Keep that backup until the upgraded workflows have been used successfully.

This is an on-demand local process. No startup task or background update schedule was created. MCP configuration examples are supplied; an external host has not been automatically reconfigured.

## Boundaries and next development

The twelve new methods are authored, not qualified by task-outcome experiments. Existing instruction reviews likewise do not prove superior task performance. Selection is lexical, and the token estimate is `ceil(UTF-8 bytes / 4)` per entrypoint. Source freshness is tied to the recorded observation, not a continuous live guarantee.

Studio is a local single-user application. This release does not configure an external MCP host, deploy a hosted service, import third-party executable packages, enable a background updater, or run the selected methods. Those decisions remain explicit integrations.

The next product stage should measure task outcomes across representative workloads, deepen the strongest native methods, and build carefully scoped host adapters. The longer direction is described in [VISION.md](VISION.md), with concrete source evidence in [upstream-research.md](upstream-research.md).
