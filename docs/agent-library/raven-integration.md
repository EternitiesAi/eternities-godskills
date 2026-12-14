# Godskills in Lunari One

The Raven chat integration looks up a small set of relevant skills from a local Godskills release. Opening a matching `SKILL.md` is a separate step. Raven still uses the tools already available in the conversation to do and verify the work.

The host implementation lives in the Lunari backend. Its integration tests run with the real release, a scripted model response and isolated account fixtures. This page describes that implementation. A particular deployed instance needs the corresponding backend build. The older proposed surface profile and manual skill importer do not switch it on.

## What reaches a conversation

1. The server checks the signed-in account, agent, project, memory choices, local skill names and offered tools. A person can turn Godskills off. Local skills keep their names even when disabled or restricted to another agent.
2. The [resolver](../../product/lib/skill-engine.mjs) examines the task and suggests up to two eligible IDs. A simple request can proceed without any skill. The full catalog and skill bodies stay out of the initial prompt.
3. Raven can ask `find_godskill` for another task or an exact ID. It uses `read_godskill` to open an offered entrypoint and then any needed reference by its returned path. Reads share a 12,000-token estimate per turn, calculated from UTF-8 bytes. Documents carry no tool authority. Checking a file's hash establishes its identity. Effectiveness requires separate evidence.
4. The agent uses its own tools to perform the work, checks the result and reports what it observed. A read can record one neutral observation for the skill version. A person's feedback on that actual read can change future ranking or attach a specific lesson.

For example, a request to plan a technical SEO audit can lead Raven to a bundled SEO procedure. A separate request to calculate a sum can skip selection. A procedure requiring an absent CLI stays ineligible even if its Markdown is present.

## How a correction becomes reusable

Suppose a person asks Raven to group shift handoffs by owner before deadline. After working through the request, Raven can use `draft_godskill` with a short reusable purpose. The [forge](../../product/lib/skill-forge.mjs) supplies authoring instructions. The host adds the names and outcomes of observed steps, leaving out tool arguments, returned data and held actions. Raven can see where a step failed and describe the recovery.

Raven opens any existing private procedure it wants to revise. It then supplies a complete `SKILL.md`, explicit tool and runtime prerequisites and any short references. Declaring a prerequisite cannot give Raven a new capability. Only the person can review the exact version and accept, reject or remove it. A pending revision leaves the previous approved method active. Acceptance supersedes it for the matching profile. Future reads check approval and content again. The host never publishes drafts to the shared release.

Personalized routing requires persistent private storage and a verified project. A chat with memory off can still use the packaged catalog. Drafts and observations stay separate from that catalog and from each other. Each profile binds the account, agent, project, host profile version, capability set, budget and upstream policy. The underlying model may change between turns. Host-side feedback and review use an authenticated API. A review screen is a separate client feature.

## What informed the design

Hermes Agent's [progressive loading guide](https://github.com/NousResearch/hermes-agent/blob/25295f77dcbfb77e3951de43e5093c14041ea4bd/apps/docs/content/en/user-guide/features/skills.md#L173-L183) separates discovery, body and reference reads. Its [review prompt](https://github.com/NousResearch/hermes-agent/blob/25295f77dcbfb77e3951de43e5093c14041ea4bd/agent/background_review.py#L532-L590) identifies corrections and reusable workflows, including when to revisit a previously opened skill. Hermes [starts a guarded background review](https://github.com/NousResearch/hermes-agent/blob/25295f77dcbfb77e3951de43e5093c14041ea4bd/agent/turn_finalizer.py#L623-L648) and [keeps usage state separate from skill text](https://github.com/NousResearch/hermes-agent/blob/25295f77dcbfb77e3951de43e5093c14041ea4bd/tools/skill_usage.py#L1-L7).

Raven uses an in-conversation drafting tool and a separate owner decision. It has no periodic curator or automatic promotion job. Approval means that the person reviewed that version. Improvement on later tasks still needs evidence.

See [the host API and learning model](selection-and-learning.md) for a standalone example.
