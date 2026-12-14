# Package review worksheet

## Compare two revisions

| Evidence | Previous | Candidate | Decision |
| --- | --- | --- | --- |
| Entry instructions | Same blob | Same blob | Keep the previous reading |
| Helper for exports | Writes a local report | Adds a remote upload | Review destination, payload, consent and ability to disable |
| Reference index | Bundled | Reads a moving branch | Pin all required material or keep the last local copy |
| License notice | Skill-local notice | Missing | Recheck scope before reuse |

A request to “update our offline report helper” excludes an upload. Retain the working revision while reviewing a local-only version. The unchanged entrypoint alone cannot justify adopting the package. A Git blob ID names one object. For a portable package inventory, compute a separate digest such as SHA-256 over each file’s original bytes and preserve the path, type and mode alongside it.

## Exercise the review

Try “summarize this local export”, “explain the report format” and “the output directory is read-only”. Expected outcomes are a report, no activation for a conceptual question, and a visible failure with no fallback upload. Record the selected workflow, file changes and network observations where tested.

## If the source is an MCP skill

Establish the exact extension revision supported by both ends. For the beta Skills extension, bind each resource URI, size and digest to the serving origin and held entry. Reject unlisted or changed resources and refresh the entry. Verify cached bytes on use or use a verified immutable cache. A changed resource set invalidates an earlier approval under this extension. A digest supplied by the same server checks consistency while publisher trust requires separate evidence.
