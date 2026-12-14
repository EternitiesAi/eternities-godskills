// A mission describes an ordered handoff, never a chain of mandatory dependencies.
// Keep the actual decisions here, with technical detail in the skill entrypoints.
const step = (id, phase, reason) => ({id, phase, reason});
const recipes = [
  {
    id: 'ship-product',
    title: 'Ship a first version',
    description: 'Turn a customer problem into one usable path with a release decision.',
    steps: [
      step('product-discovery-and-prioritization', 'Discover', 'Choose one customer problem and a test that could disprove the proposed solution.'),
      step('eternities-architect', 'Decide', 'Define who owns state, what can fail and which decisions constrain implementation.'),
      step('eternities-muse', 'Design', 'Set a visual direction for the core journey, including empty and recovery states.'),
      step('eternities-daedalus', 'Build', 'Implement a working slice and exercise the riskiest transition.'),
      step('eternities-herald', 'Release', 'Check reproducibility, rollback and deployment scope before a release decision.'),
    ],
  },
  {
    id: 'design-to-code',
    title: 'Take a design to production',
    description: 'Translate a component into responsive, keyboard-accessible UI and check the result.',
    steps: [
      step('figma-component-implementation', 'Map', 'Match the supplied component states and variants to the existing UI primitives.'),
      step('design-token-migration', 'Align', 'Reconcile colors, type and spacing with the design system.'),
      step('responsive-visual-regression', 'Compare', 'Compare rendered states across representative widths and content extremes.'),
      step('accessibility-audit-and-remediation', 'Verify', 'Walk the complete task with a keyboard, enlarged text and reduced motion.'),
    ],
  },
  {
    id: 'agent-integration',
    title: 'Connect an agent to tools',
    description: 'Specify a tool contract, handle interrupted calls and prove the integration with test doubles.',
    steps: [
      step('mcp-tool-contract-and-conformance', 'Specify', 'Define tool inputs, result types, capabilities and errors.'),
      step('eternities-hermes', 'Integrate', 'Exercise the adapter with bounded timeouts and an honest unavailable state.'),
      step('tool-call-replay-and-recovery', 'Recover', 'Distinguish safe retries from operations with an uncertain remote outcome.'),
      step('eternities-aegis', 'Review', 'Check trust boundaries, access scope and handling of untrusted tool results.'),
    ],
  },
  {
    id: 'skill-review',
    title: 'Evaluate a new skill',
    description: 'Review the source and test whether a method earns its place in an agent’s context.',
    steps: [
      step('agent-skill-intake-and-update', 'Trace', 'Record source identity, revision, rights, dependencies and changed instructions.'),
      step('sovereign-skill-refinery', 'Adapt', 'Isolate the reusable decision rule and state where it fails.'),
      step('agent-context-budgeting', 'Budget', 'Separate essential guidance from material the agent can retrieve later.'),
      step('counterbalanced-agent-evaluation', 'Evaluate', 'Compare matched tasks with and without the method under a declared budget.'),
    ],
  },
  {
    id: 'incident-repair',
    title: 'Repair a duplicate payment',
    description: 'Trace a timeout, reconcile what committed and test the repair without repeating a charge.',
    steps: [
      step('eternities-phoenix', 'Diagnose', 'Reconstruct the commit and response timeline from available evidence.'),
      step('api-rate-limit-recovery', 'Recover', 'Bound retries and isolate operations whose outcome remains unknown.'),
      step('invariant-guard', 'Verify', 'Test that one payment intent can produce at most one completed charge.'),
    ],
  },
  {
    id: 'research-brief',
    title: 'Write an evidence brief',
    description: 'Compare primary sources and preserve disagreements in a readable recommendation.',
    steps: [
      step('eternities-oracle', 'Gather', 'Locate primary evidence and record which claims each source can support.'),
      step('research-source-reconciliation', 'Reconcile', 'Resolve conflicting figures by date, unit, population and scope where possible.'),
      step('eternities-athena', 'Appraise', 'Check alternative explanations and the limits of the study design.'),
      step('eternities-logos', 'Write', 'Tie the recommendation to its evidence and keep uncertainty beside the claim.'),
    ],
  },
  {
    id: 'playable-world',
    title: 'Build a playable world',
    description: 'Develop an original setting, a navigable scene and repeatable generation checks.',
    steps: [
      step('imaginative-concept-development', 'Imagine', 'Find a distinctive interaction that makes this world worth exploring.'),
      step('eternities-muse', 'Compose', 'Choose a focal point, depth cues and a readable visual hierarchy.'),
      step('eternities-arcadia', 'Prototype', 'Build and test camera controls, input, first play and frame pacing.'),
      step('procedural-world-generation-and-validation', 'Validate', 'Check reachability and reproducibility across seeds.'),
    ],
  },
  {
    id: 'video-campaign',
    title: 'Produce a short film in several formats',
    description: 'Carry one story through an edit, captions, reframing and final render checks.',
    steps: [
      step('scene-continuity-and-coverage', 'Storyboard', 'Track camera direction, action and continuity across cuts.'),
      step('eternities-orpheus', 'Mix', 'Align narration and sound to the cut and check speech intelligibility.'),
      step('caption-timing-and-readability', 'Caption', 'Check cue timing, reading speed and collisions with meaningful visuals.'),
      step('multiformat-video-adaptation', 'Reframe', 'Keep the subject and text legible at each target aspect ratio.'),
      step('deterministic-video-composition-and-rendering', 'Render', 'Check frame boundaries, timing and the actual encoded outputs.'),
    ],
  },
  {
    id: 'market-test',
    title: 'Test a business idea',
    description: 'Find the assumption most likely to break the plan and design a small test.',
    steps: [
      step('venture-falsification-and-planning', 'Challenge', 'Name the assumption that would change the decision to invest.'),
      step('user-research-and-usability-study', 'Observe', 'Collect evidence of the customer problem without leading the participant.'),
      step('pricing-and-packaging-experimentation', 'Test', 'Compare offers against a defined willingness-to-pay question.'),
      step('eternities-beacon', 'Measure', 'Match the offer to a channel and define the first meaningful conversion.'),
    ],
  },
  {
    id: 'data-audit',
    title: 'Reconcile a workbook',
    description: 'Trace conflicting rows to their source and deliver a workbook whose formulas still work.',
    steps: [
      step('eternities-atlas', 'Inventory', 'Identify row grain, source coverage and competing definitions in the supplied data.'),
      step('lazy-tabular-transformation-and-validation', 'Transform', 'Make type changes, joins, duplicates and rejected rows auditable.'),
      step('formula-preserving-workbook-engineering', 'Deliver', 'Preserve formulas and verify totals after recalculation.'),
    ],
  },
  {
    id: 'long-project',
    title: 'Resume a multi-agent project',
    description: 'Recover decisions, divide independent work and verify the combined deliverable.',
    steps: [
      step('long-horizon-work-continuity', 'Resume', 'Recover the objective and reconcile unfinished or uncertain actions.'),
      step('agent-context-budgeting', 'Condense', 'Carry forward only the evidence and constraints each worker needs.'),
      step('parallel-agent-integration', 'Integrate', 'Assign clear ownership and check interactions between contributions.'),
      step('completeness-and-consistency-audit', 'Audit', 'Compare the combined output with the original obligations.'),
    ],
  },
  {
    id: 'career-change',
    title: 'Prepare for a new role',
    description: 'Build a truthful application, plan targeted practice and draft a personal introduction.',
    steps: [
      step('job-application-materials-and-interview-preparation', 'Match', 'Map role requirements to evidence from your experience.'),
      step('self-directed-learning-plan', 'Practice', 'Turn one skill gap into practice and feedback before the interview.'),
      step('personal-outreach-and-introductions', 'Connect', 'Draft a short introduction with a specific, realistic ask.'),
    ],
  },
];

// Independent fixture packs and older snapshots may lack some methods.
export function availableMissions(skills) {
  const byId = new Map(skills.map(item => [item.id, item]));
  return recipes.filter(mission => mission.steps.every(step => byId.has(step.id))).map(mission => ({
    ...mission,
    steps: mission.steps.map(step => ({...step})),
    estimatedTokens: mission.steps.reduce((sum, step) => sum + byId.get(step.id).estimatedTokens, 0),
  }));
}
