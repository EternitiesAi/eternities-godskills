---
name: mcp-tool-contract-and-conformance
description: "Build an MCP connector around a specific action and verify capability discovery, input and output schemas, authorization and error handling. Use when exposing a service to an MCP host or investigating why a tool behaves differently across clients."
---

# Design and test an MCP tool

Begin with one sentence the user would actually say and the smallest observable action that would satisfy it. Write down the expected effect, evidence of success and a case where the connector must decline. Keep a read-only lookup separate from an operation that changes state.

1. Establish the client, transport, protocol revision and installed SDK surface. Confirm how both sides discover support for tools, resource reads and any optional extensions. Test against the installed implementation. A draft feature in a repository may be absent in a released SDK.
2. Name the tool for its task. Specify input types, required fields, size bounds, omitted values and identifier format. Define what an empty result means and place an explicit limit on each page. Keep a stable machine-readable result alongside human feedback.
3. Derive identity from the authenticated request. Resolve handles and enforce tenant, object and operation access on every call. Avoid credentials, unbounded result bodies and untrusted markup in diagnostics. Tool annotations alone cannot enforce access.
4. Exercise discovery and invocation with a separate client. Walk through pagination, inspect the listed definition, make a successful call and validate the structured result against its declared schema. Check recognition of a missing tool, malformed envelope, invalid domain value, insufficient scope and downstream outage.
5. For writes, define the confirmation surface, duplicate protection and reconciliation query before testing a lost response. Use isolated test records. If only a mock is available, distinguish simulated execution from a live transport test.

Return the versioned contract, implementation changes and redacted request outcomes per client. Record incompatible revisions and any unsupported checks. See [the fixture and revision notes](references/methods.md) for a concrete test matrix.
