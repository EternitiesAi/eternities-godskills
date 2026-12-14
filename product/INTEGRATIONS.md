# Connect an agent to Godskills

Use the same portable product through files, a local MCP process, or its offline
command line. The host supplies the model, actual tools, and authority to act.

## Unified agent library

Use these tools for the full native, bundled upstream and approved private set:

| Tool | Purpose |
| --- | --- |
| `godskills_library` | Page through complete package metadata; optional category, limit and offset |
| `godskills_resolve` | Select eligible methods for a task or explicit IDs, within host capabilities and budget |
| `godskills_read` | Read an exact-version entrypoint or declared resource with hash checks |
| `godskills_context` | Return complete selected instructions once, with a structured selection receipt |

Add `--profile /absolute/host-profile.json` to bind actual capabilities and
preferences. Add `--state-dir /absolute/private-state` to include reviewed
private skills. User, agent and project scope come from that host-owned profile,
never from model tool arguments. The four tools reopen private state for each
request, so a new request sees review, revocation and forgetting.

```json
{
  "mcpServers": {
    "godskills": {
      "command": "node",
      "args": ["/absolute/product/bin/godskills.mjs", "mcp",
        "--profile", "/absolute/agent.json",
        "--state-dir", "/absolute/private-state"]
    }
  }
}
```

Only read operations are exposed by MCP. A private skill cannot approve itself.
Authenticated hosting APIs or explicit CLI operations perform draft/review,
observations and forgetting. [AGENT-LIBRARY.md](AGENT-LIBRARY.md) documents those
contracts, privacy boundaries and the JavaScript host interface.

Unified resources are `godskills://library` (the first metadata page),
`godskills://method/{id}` and `godskills://method/{id}/{+path}` for an exact declared
resource path. Read and selection responses carry hashes and version identity.
Private resources do not advertise a cache TTL. The `godskills-task` prompt now
uses the unified engine.

The five tools documented below retain the original native-catalog workbench
and source-reference registry. There are **nine read-only tools** in total.

## Files

Give the agent `START-HERE.md` and the task. Select an entrypoint under `skills/`
and retain its bundled reference directory. This works without a server or Node.
For native skill discovery, use the verified installer described in `README.md`,
or copy a chosen complete skill folder into the host's documented skill location.

## MCP process configuration

Configure a stdio MCP process with:

```text
command: node
arguments: /absolute/path/to/product/bin/godskills.mjs mcp
```

For hosts with an `mcpServers` JSON configuration, the corresponding entry is:

```json
{
  "mcpServers": {
    "godskills": {
      "command": "node",
      "args": ["/absolute/path/to/product/bin/godskills.mjs", "mcp"]
    }
  }
}
```

Replace the path with the actual installed file. Windows paths can use forward
slashes, for example `C:/Tools/godskills/bin/godskills.mjs`. Configuration syntax
and file location belong to the host; the example is not automatically installed.
Node 24+ is required. No API key or dependency installation is needed.

## Tools

| Tool | Input | Output |
| --- | --- | --- |
| `godskills_search` | Task query; optional category, task type, limit and need | Lexical shortlist with reasons and exclusions |
| `godskills_inspect` | Exact skill ID | Complete entrypoint, provenance and reference pointers |
| `godskills_missions` | Empty object | Curated, ordered mission phases |
| `godskills_plan` | Query, mission or ordered IDs; optional budget | Complete selected entrypoints, selection reasons and deferred items |
| `godskills_sources` | Optional source or local skill ID | Pinned upstream records and observation age |

The default source result is a concise repository overview; supply an ID for
complete selected paths and license evidence. Skill and plan tools put full
instructions in text content once, with structured metadata separately, so a
host does not receive duplicate instruction bodies. Resource reads can return
the full registry when it is actually needed.

All nine tools are read-only and do not invoke external services. Source
observation age is relative to the server's current date. A plan cannot grant a
host permission to act. An explicit `need: "none"` allows a no-skill response.
The other outputs are deterministic for the content snapshot and given inputs.

## Resources and prompts

`resources/list` paginates in groups of 40. It exposes the catalog, missions,
sources, and complete skill entrypoints:

```text
godskills://catalog
godskills://missions
godskills://sources
godskills://skill/api-contract-design-and-evolution
godskills://skill/api-contract-design-and-evolution/references/methods.md
```

Reference reads are allowed only for that skill's declared resources and must
match their SHA-256 digest. Arbitrary file paths, unlisted files and network URLs
are not accepted. `resources/templates/list` describes entrypoints and bundled
references. `prompts/get` accepts `godskills-task` with a `task` string and an
optional string `budget`.

## Protocol compatibility

The implementation supports two explicit revisions:

- **2026-07-28:** each request supplies
  `params._meta["io.modelcontextprotocol/protocolVersion"]` and
  `params._meta["io.modelcontextprotocol/clientCapabilities"]`.
  `server/discover` reports versions and capabilities; successful results carry
  `resultType: "complete"` and server identity. Unsupported modern revisions
  return the protocol version error with supported revisions.
- **2025-11-25:** the client sends `initialize`, then its initialized notification.
  Standard tools, resources and prompts are available after initialization.

Both eras use newline-delimited JSON-RPC over standard input and output. Logging
belongs on standard error. Requests are bounded to 65,536 bytes; malformed frames
produce errors and do not become instructions. End-of-input ends the server.

The server does not advertise subscriptions, model sampling, client filesystem
roots, elicitation, or the beta MCP Skills extension. These are unnecessary for
the implemented read-only library. This is a tested protocol implementation, not
an external certification or a claim that every MCP host has been exercised.

Specification sources:

- [2026 versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover)
- [stdio transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)
- [Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [Legacy lifecycle](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)

## Studio API

The local Studio uses the same verified workbench:

| Route | Purpose |
| --- | --- |
| `GET /api/health` | Readiness and release identity |
| `GET /api/catalog` | Enriched native catalog |
| `GET /api/library` | Bundled upstream package metadata |
| `GET /api/method/:id` | Inspect an exact bundled source entrypoint or declared resource |
| `GET /api/skill/:id` | Complete entrypoint and provenance |
| `GET /api/packs` or `/api/missions` | Curated missions |
| `GET /api/sources` | Shipped upstream registry |
| `GET /api/search?q=...` | Offline shortlist |
| `POST /api/plan` | Compute an in-memory selection and Markdown export |

POST accepts JSON plan options only; it does not mutate files. The server binds
to loopback, validates Host and Origin, serves only approved static assets, and
applies a content security policy. It holds a content snapshot until restarted.
It is designed for one user's local computer, not as an authenticated public
multi-user service. Hosted Lunari integration should add tenant isolation,
authentication, quotas and deployment validation in the hosting application.
