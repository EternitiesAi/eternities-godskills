# A tool contract you can exercise

## Read a job’s progress

A user asks “Has export x42 finished?” Expose a lookup that can answer without starting another export. This example is a tool definition, separate from any transport envelope.

```json
{
  "name": "get_export_status",
  "description": "Read the status of an export visible to the current caller.",
  "inputSchema": {
    "type": "object",
    "properties": {"exportId": {"type": "string", "minLength": 1, "maxLength": 64}},
    "required": ["exportId"],
    "additionalProperties": false
  },
  "outputSchema": {
    "type": "object",
    "properties": {"state": {"enum": ["queued", "running", "ready", "failed"]}},
    "required": ["state"],
    "additionalProperties": false
  }
}
```

Seed a running export for A and a finished export for B. For A, expect exactly the running state for its own ID. Looking up B’s ID must disclose no details to A. A success result containing an undeclared download URL fails this example’s output check. A successful empty object fails too.

## Pin protocol expectations

For revision 2026-07-28, require protocol version and client capabilities on each request. Clients should also include their name and version unless configured to omit them. Use server/discover for up-front discovery when needed. Follow tools/list pagination and call tools/call. Malformed requests and unknown tools produce protocol errors. Domain validation or a failed business operation uses a tool result with isError set. Do not collapse either into an empty success.

If the host supports a request for additional input, preserve opaque request state, send the input responses with a fresh JSON-RPC ID, and check that one logical operation completes. Distinguish that ID from a business idempotency key. Older revisions may have a different lifecycle. Run a separate transcript for each supported combination.
