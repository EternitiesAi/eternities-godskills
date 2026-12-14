import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { projectBeforeAtlasSuppliedDataRevision } from './helpers/atlas-discovery-revision.mjs';
import { projectBeforeArcadiaAssetRevision, assetIntegrationResource } from './helpers/arcadia-asset-revision.mjs';
import { projectBeforeCohesiveProduct20261015, assertSelectedDirectoryEvolution, maintainedTestCommand } from './helpers/nietzsche-historical-compatibility.mjs';
import { projectCatalogBeforeUsefulnessRelease20261016, projectDirectoryBeforeUsefulnessRelease20261016, universalLunariPack20261102SkillIds, renaissanceSkillIds } from './helpers/usefulness-historical-compatibility.mjs';

const testDirectory = dirname(fileURLToPath(import.meta.url));
const productRoot = resolve(
  process.env.GODSKILLS_PRODUCT_ROOT ?? fileURLToPath(new URL("../product", import.meta.url)),
);
const baselineCatalogUrl = new URL("./core2260-catalog.json", import.meta.url);
const frozenCoreCatalogSha256 = "57d47c0a9692dc21caa0e7909ee6c557cd5ef5cc4e09b968df079cc81f86aecf";
// Preserve the exact historical 68-skill projection while explicitly admitting
// only the explicitly enumerated cognitive, professional and specialist additions.
// Historical fixture bytes stay exact. The later Atlas supplied-data metadata
// correction is checked literally before projecting only those fields back.
const cognitiveSkillIds = [
  "completeness-and-consistency-audit",
  "imaginative-concept-development",
  "interpersonal-understanding-and-dialogue",
  "long-horizon-work-continuity",
  "memory-retention-and-recovery",
  "voice-style-calibration",
];
const professionalSkillIds = [
  "customer-support-triage-and-resolution",
  "structured-hiring-evaluation",
  "user-research-and-usability-study",
];
const nextEightSkillIds = [
  "accessibility-audit-and-remediation",
  "dependency-supply-chain-integrity",
  "narrative-structure-and-revision",
  "operating-cadence-and-decision-accountability",
  "pricing-and-packaging-experimentation",
  "procedural-world-generation-and-validation",
  "schema-migration-and-backfill-safety",
  "service-observability-and-slo-design",
];
const motionVideoSkillIds = [
  "deterministic-video-composition-and-rendering",
  "motion-design-and-animation-engineering",
];
const workflowProductKnowledgeSkillIds = [
  "browser-automation-state-and-verification",
  "git-change-integration-and-recovery",
  "knowledge-base-architecture-and-maintenance",
  "product-discovery-and-prioritization",
];
const apiVendorSkillIds = [
  "api-contract-design-and-evolution",
  "vendor-evaluation-and-exit-planning",
];
const admittedAdditionIds = [...cognitiveSkillIds, ...professionalSkillIds, ...nextEightSkillIds, ...motionVideoSkillIds, ...workflowProductKnowledgeSkillIds, ...apiVendorSkillIds].sort();
const intentionalDiscoveryResource = {
  owner: "eternities-omnibus",
  path: "skills/eternities-omnibus/references/methods.md",
  sha256: "b9f125b0b5b53d6a9875f8ae597b316db37523b10ef872d3dcf69366916a7f5a",
};
// Explicitly scoped next conditional reference; all four historical resource
// hashes, existing scoring metadata and the Omnibus discovery revision remain
// exact. Adding this path does not expand the selected four-method directory.
const intentionalConfigurationResource = {
  owner: "eternities-daedalus",
  path: "skills/eternities-daedalus/references/configuration-lifecycle.md",
  sha256: "8809c3f901722ee7a19cd1ca62def13573290813969c2268b4ac243489907c40",
};
const intentionalResearchProposalResource = {
  owner: "eternities-agora",
  path: "skills/eternities-agora/references/research-funding-proposal.md",
  sha256: "6bd7d41a9af3b40dc041ffeab73b8f692aba16910f4c72253e090ba451eee322",
};
const intentionalEducationalMicrosimulationResource = {
  owner: "evidence-linked-learning-design",
  path: "skills/evidence-linked-learning-design/references/educational-microsimulation.md",
  sha256: "4f42471a7b33b9af45203a54eb82a3c95c6c19106446e0b9097006daff2f3b2e",
};
const intentionalStudySynthesisResources = [
  // This comparison covers only owners in the immutable 68-entry core fixture.
  // The later user-study specialist is checked in its separate method tests.
  {owner:"eternities-logos",path:"skills/eternities-logos/references/staged-literature-synthesis.md",sha256:"ce55918cf0966beab0c4103a8cc2de69c517c7581c22320bfa2009d86b145c78"}
];
const intentionalProspectiveDesignResource = {
  owner: "eternities-athena",
  path: "skills/eternities-athena/references/prospective-comparison-design.md",
  sha256: "f2ec1b06478248f9984c07d3a7399db4a5e36133826079afd28408e3e64749f7",
};
const intentionalSupportTransitionResource = {
  owner: "evidence-linked-learning-design",
  path: "skills/evidence-linked-learning-design/references/support-transition.md",
  sha256: "470484b186df4978ec4c5e817990d25c0a2ad200dbf6ef1bea6441f43372d954",
};
const projectionFields = [
  "id",
  "category",
  "summary",
  "triggers",
  "antiTriggers",
  "taskTypes",
  "related",
  "specializes",
  "maturity",
];

function findRepositoryRoot(start) {
  let cursor = resolve(start);
  while (true) {
    if (existsSync(join(cursor, "package.json")) && existsSync(join(cursor, "product", "catalog.json"))) {
      return cursor;
    }
    const parent = dirname(cursor);
    if (parent === cursor) return null;
    cursor = parent;
  }
}

const repositoryRoot = process.env.GODSKILLS_REPOSITORY_ROOT
  ? resolve(process.env.GODSKILLS_REPOSITORY_ROOT)
  : findRepositoryRoot(testDirectory);

async function readText(path) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
}

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function extractFrontmatter(text) {
  const lines = text.split(/\r?\n/);
  const end = lines.findIndex((line, index) => index > 0 && line === "---");
  assert.notEqual(end, -1, "frontmatter terminator exists");
  return lines.slice(0, end + 1).join("\n") + "\n";
}

function scoringProjection(skills) {
  return skills.map((skill) => Object.fromEntries(
    projectionFields.filter((field) => Object.hasOwn(skill, field)).map((field) => [field, skill[field]]),
  ));
}

function resourceIndex(skill) {
  return new Map((skill.resources ?? []).map((resource) => [resource.path, resource.sha256]));
}

function requires(section, caseId, rules) {
  assert.ok(section, caseId + ": required method section is missing");
  for (const rule of rules) assert.ok(rule.test(section), caseId + ": missing rule " + rule);
}

const [baselineBytes, methodsText, hermesText, hermesMetadataText, cursorText, cliText, mathText,
  mathMetadataText, mathMethodText, daedalusText, daedalusMetadataText, daedalusTestMethodText,
  optionalCiText] = await Promise.all([
  readFile(baselineCatalogUrl),
  readText(join(productRoot, "skills", "eternities-hermes", "references", "methods.md")),
  readText(join(productRoot, "skills", "eternities-hermes", "SKILL.md")),
  readText(join(productRoot, "skills", "eternities-hermes", "skill.json")),
  readText(join(productRoot, "skills", "eternities-hermes", "references", "cursor-paged-task-messages.md")),
  readText(join(productRoot, "skills", "eternities-hermes", "references", "truthful-cli-progress.md")),
  readText(join(productRoot, "skills", "symbolic-mathematics-python", "SKILL.md")),
  readText(join(productRoot, "skills", "symbolic-mathematics-python", "skill.json")),
  readText(join(productRoot, "skills", "symbolic-mathematics-python", "references", "source-grounded-math-specification.md")),
  readText(join(productRoot, "skills", "eternities-daedalus", "SKILL.md")),
  readText(join(productRoot, "skills", "eternities-daedalus", "skill.json")),
  readText(join(productRoot, "skills", "eternities-daedalus", "references", "test-design-and-evidence.md")),
  readText(join(productRoot, "skills", "eternities-daedalus", "references", "optional-model-scenarios-ci.md")),
]);
const baselineCatalog = JSON.parse(baselineBytes.toString("utf8"));
const hermesMetadata = JSON.parse(hermesMetadataText);
const mathMetadata = JSON.parse(mathMetadataText);
const daedalusMetadata = JSON.parse(daedalusMetadataText);
const hermesMethodText = [methodsText, cursorText, cliText].join("\n");
const fourNewResources = [
  {
    owner: "eternities-daedalus",
    path: "skills/eternities-daedalus/references/optional-model-scenarios-ci.md",
    sha256: "982db0a3b6811f7b7fde0fa6b31e06e3df0ed86bbf9dc9826209dc52877b61d8",
  },
  {
    owner: "eternities-hermes",
    path: "skills/eternities-hermes/references/cursor-paged-task-messages.md",
    sha256: "b3135e20f4ff67b3ac5593536eb4b14b59ff3d96608dc26090a6181862e6e2da",
  },
  {
    owner: "eternities-hermes",
    path: "skills/eternities-hermes/references/truthful-cli-progress.md",
    sha256: "d9bd1ebfd44178a4d33f0d1150b460aa4d6fa564177ea0ded1577ce4123c936c",
  },
  {
    owner: "symbolic-mathematics-python",
    path: "skills/symbolic-mathematics-python/references/source-grounded-math-specification.md",
    sha256: "edbbb063b3550619cfe216db64a96611c14839fcf61e2f24f13ca9d2ecebdb20",
  },
];

test("the immutable core2260 fixture is exact through the named cohesive, Atlas and Arcadia projections", async () => {
  assert.equal(sha256(baselineBytes), frozenCoreCatalogSha256);
  const liveCatalog = projectCatalogBeforeUsefulnessRelease20261016(JSON.parse(await readFile(join(productRoot, "catalog.json"), "utf8")));
  assert.equal(baselineCatalog.skills.length, 68);
  const baselineIds = new Set(baselineCatalog.skills.map((skill) => skill.id));
  const liveCore = liveCatalog.skills.filter((skill) => baselineIds.has(skill.id));
  assert.equal(liveCatalog.skills.length, 68 + admittedAdditionIds.length);
  assert.deepEqual(
    liveCatalog.skills.filter((skill) => !baselineIds.has(skill.id)).map((skill) => skill.id),
    admittedAdditionIds,
    "only the exact enumerated specialist additions are outside the frozen core",
  );
  assert.deepEqual(
    liveCore.map((skill) => skill.id),
    baselineCatalog.skills.map((skill) => skill.id),
    "skill membership and array order",
  );
  const historicalAtlas = baselineCatalog.skills.find(skill => skill.id === 'eternities-atlas');
  const historicalArcadia = baselineCatalog.skills.find(skill => skill.id === 'eternities-arcadia');
  assert.deepEqual(scoringProjection(liveCore.map(skill => projectBeforeArcadiaAssetRevision(projectBeforeAtlasSuppliedDataRevision(projectBeforeCohesiveProduct20261015(skill), historicalAtlas), historicalArcadia))), scoringProjection(baselineCatalog.skills));
});

test("historical paths remain exact through the named cohesion projection and prior optional-reference admissions", async () => {
  const liveCatalog = projectCatalogBeforeUsefulnessRelease20261016(JSON.parse(await readFile(join(productRoot, "catalog.json"), "utf8")));
  const baselineById = new Map(baselineCatalog.skills.map((skill) => [skill.id, skill]));
  // The named projection first verifies the exact later fields/resources.
  // Actual new method bodies and independent review bindings are checked by
  // inspectMethodDirectory below; they do not rewrite this historical gold.
  const liveById = new Map(liveCatalog.skills.map((skill) => [skill.id, projectBeforeCohesiveProduct20261015(skill)]));
  const added = [];
  const removed = [];
  const changed = [];

  for (const baselineSkill of baselineCatalog.skills) {
    const liveSkill = liveById.get(baselineSkill.id);
    assert.ok(liveSkill, "missing catalog skill " + baselineSkill.id);
    const before = resourceIndex(baselineSkill);
    const after = resourceIndex(liveSkill);
    for (const [path, digest] of before) {
      if (!after.has(path)) removed.push(baselineSkill.id + ":" + path);
      else if (after.get(path) !== digest) changed.push(baselineSkill.id + ":" + path);
    }
    for (const [path, digest] of after) {
      if (!before.has(path)) added.push({ owner: liveSkill.id, path, sha256: digest });
    }
  }

  const sortResources = (items) => items
    .map((item) => [item.owner, item.path, item.sha256])
    .sort((a, b) => {
      const left = a.join("|");
      const right = b.join("|");
      return left < right ? -1 : left > right ? 1 : 0;
    });
  assert.deepEqual(sortResources(added), sortResources([...fourNewResources, intentionalConfigurationResource, intentionalResearchProposalResource, intentionalEducationalMicrosimulationResource, ...intentionalStudySynthesisResources, intentionalProspectiveDesignResource, intentionalSupportTransitionResource, assetIntegrationResource]));
  assert.deepEqual(removed, []);
  assert.deepEqual(changed, [intentionalDiscoveryResource.owner + ":" + intentionalDiscoveryResource.path]);
  assert.equal(resourceIndex(liveById.get(intentionalDiscoveryResource.owner)).get(intentionalDiscoveryResource.path), intentionalDiscoveryResource.sha256);
  assert.equal(sha256(await readFile(join(productRoot, intentionalDiscoveryResource.path))), intentionalDiscoveryResource.sha256);

  for (const resource of [...fourNewResources, intentionalConfigurationResource, intentionalResearchProposalResource, intentionalEducationalMicrosimulationResource, ...intentionalStudySynthesisResources, intentionalProspectiveDesignResource, intentionalSupportTransitionResource, assetIntegrationResource]) {
    const bytes = await readFile(join(productRoot, resource.path));
    assert.equal(sha256(bytes), resource.sha256, resource.path);
    const metadata = JSON.parse(await readFile(join(productRoot, "skills", resource.owner, "skill.json"), "utf8"));
    const ownerRelativePath = resource.path.slice(("skills/" + resource.owner + "/").length);
    assert.ok(metadata.resources.includes(ownerRelativePath), resource.owner + " does not declare " + ownerRelativePath);
  }
});

test("Hermes and Math retain frontmatter; historical Hermes bytes and current close-out boundaries remain explicit", async () => {
  const canonicalHermesFrontmatter = [
    "---",
    "name: eternities-hermes",
    "description: Design and implement bounded automation or protocol integrations with explicit inputs, effects, failure handling, and close-out evidence.",
    "---",
    "",
  ].join("\n");
  const canonicalMathFrontmatter = [
    "---",
    "name: symbolic-mathematics-python",
    "description: Use when Python-based symbolic derivation or transformation needs explicit domains, assumptions, units, branch handling, singularity review, and independent numeric checks.",
    "---",
    "",
  ].join("\n");
  assert.equal(extractFrontmatter(hermesText), canonicalHermesFrontmatter);
  assert.equal(extractFrontmatter(mathText), canonicalMathFrontmatter);

  // The all-pack October4 refinement intentionally changes Hermes close-out.
  // Keep the old exact expectation on an immutable historical fixture rather
  // than rehashing that history or forbidding every independently reviewed edit.
  const historicalHermes = await readFile(new URL('./fixtures/hermes-pre-refinement-20261004.md', import.meta.url));
  assert.equal(
    sha256(historicalHermes),
    "435d81f1cfaeea64ebb85ad9cd00d1dae22e8bde77edeaa9e009c315e7ce69ba",
    "the historical canonical 55f Hermes body remains byte-for-byte",
  );
  assert.match(hermesText, /Finish at the declared close.out state/);
  assert.match(hermesText, /authorized owner or scheduler, observable running state, bounded resources, and a stop policy/);
  assert.match(hermesText, /never imply background work from a plan or leave an unowned loop/);
  assert.match(hermesText, /Preserve sessions the user wants to keep/);
});

test("conditional method links remain with their owners and B04 is not a Hermes resource", async () => {
  const hermesResources = hermesMetadata.resources;
  assert.deepEqual(hermesResources, [
    "references/methods.md",
    "references/cursor-paged-task-messages.md",
    "references/truthful-cli-progress.md",
  ]);
  assert.match(hermesText, /## Conditional method references/);
  assert.match(hermesText, /Open only the matching reference/);
  assert.match(hermesText, /references\/cursor-paged-task-messages\.md/);
  assert.match(hermesText, /references\/truthful-cli-progress\.md/);
  assert.doesNotMatch(hermesText, /optional-model-scenarios-ci|source-grounded-math-specification/);
  assert.doesNotMatch(hermesResources.join("\n"), /optional-model-scenarios-ci|source-grounded-math-specification/);
  await assert.rejects(access(join(productRoot, "skills", "eternities-hermes", "references", "optional-model-scenarios-ci.md")));

  assert.ok(mathMetadata.resources.includes("references/source-grounded-math-specification.md"));
  assert.match(mathText, /references\/source-grounded-math-specification\.md/);
  assert.doesNotMatch(mathText, /references\/cursor-paged-task-messages\.md|references\/truthful-cli-progress\.md/);

  assert.ok(daedalusMetadata.resources.includes("references/optional-model-scenarios-ci.md"));
  assert.ok(daedalusMetadata.resources.includes("references/test-design-and-evidence.md"));
  assert.match(daedalusText, /optional model scenarios outside required CI/i);
  assert.match(daedalusText, /references\/test-design-and-evidence\.md/);
  assert.doesNotMatch(daedalusText, /references\/cursor-paged-task-messages\.md|references\/truthful-cli-progress\.md|source-grounded-math-specification/);
});

test("selected-method directory preserves original rows and independently binds the admitted new methods", async () => {
  const liveCatalog = JSON.parse(await readFile(join(productRoot, "catalog.json"), "utf8"));
  const { inspectMethodDirectory, renderMethodDirectory } = await import(
    pathToFileURL(join(productRoot, "lib", "method-directory.mjs")).href
  );
  const directory = await inspectMethodDirectory(productRoot, liveCatalog);
  assertSelectedDirectoryEvolution(projectDirectoryBeforeUsefulnessRelease20261016(directory));

  const expectedNewMethods = [
    {
      id: "hermes-running-task-message-checkpoint",
      owner: "eternities-hermes",
      resource: "skills/eternities-hermes/references/cursor-paged-task-messages.md",
      resourceSha256: "b3135e20f4ff67b3ac5593536eb4b14b59ff3d96608dc26090a6181862e6e2da",
      tasks: ["Keep up with new messages from an authorized still-running task using a saved position instead of reloading the whole history"],
      exclusions: ["Not warehouse or table ingestion, durable conversation-memory summarization, decoding bytes within one response, or authority to cancel a task"],
    },
    {
      id: "hermes-authorized-local-process-observation",
      owner: "eternities-hermes",
      resource: "skills/eternities-hermes/references/truthful-cli-progress.md",
      resourceSha256: "d9bd1ebfd44178a4d33f0d1150b460aa4d6fa564177ea0ded1577ce4123c936c",
      tasks: ["Report the state of an already-authorized local command while preserving its output channels and showing progress only from validated signals"],
      exclusions: ["Not visual-only progress UI, accessibility announcements, schema-only producer-event design, or new process launch or cancellation authority"],
    },
    {
      id: "math-supplied-prose-specification-draft",
      owner: "symbolic-mathematics-python",
      resource: "skills/symbolic-mathematics-python/references/source-grounded-math-specification.md",
      resourceSha256: "edbbb063b3550619cfe216db64a96611c14839fcf61e2f24f13ca9d2ecebdb20",
      tasks: ["Turn supplied prose with stated mathematical relations into a source-linked specification draft, leaving unknown units, domains and conflicts for separate review"],
      exclusions: ["Not prose-only outlines, qualitative interview extraction, coordinate or unit-value validation, source-truth appraisal, or solving an already-declared equation"],
    },
    {
      id: "daedalus-optional-model-scenario-ci",
      owner: "eternities-daedalus",
      resource: "skills/eternities-daedalus/references/optional-model-scenarios-ci.md",
      resourceSha256: "982db0a3b6811f7b7fde0fa6b31e06e3df0ed86bbf9dc9826209dc52877b61d8",
      tasks: ["Keep explicitly optional live-model scenarios separate from mandatory deterministic CI while retaining paid-provider and required-acceptance gates"],
      exclusions: ["A required live or paid acceptance test is not optional; this method does not authorize provider calls or qualify CI or merge configuration"],
    },
  ];
  const projection = (method) => ({
    id: method.id,
    owner: method.owner,
    resource: method.resource,
    resourceSha256: method.resourceSha256,
    tasks: method.tasks,
    exclusions: method.exclusions,
  });
  const addedIds = new Set(expectedNewMethods.map((method) => method.id));
  assert.deepEqual(
    directory.methods.filter((method) => addedIds.has(method.id)).map(projection),
    expectedNewMethods,
  );

  const rendered = renderMethodDirectory(directory);
  assert.equal(await readFile(join(productRoot, "METHODS.v1.md"), "utf8"), rendered);
});

test("Daedalus owns optional model scenarios without weakening deterministic required checks", async () => {
  assert.match(optionalCiText, /^# Optional model scenarios outside required CI \(DRAFT\)/);
  assert.match(optionalCiText, /required run makes zero provider calls/i);
  assert.match(optionalCiText, /fails closed if a call is attempted/i);
  assert.match(optionalCiText, /separate command or job that is disabled by default/i);
  assert.match(optionalCiText, /explicit maintainer authorization/i);
  assert.match(optionalCiText, /missing result is not a pass/i);
  assert.match(optionalCiText, /hand the exact repository revision and CI\/policy files to Herald/i);
  assert.match(daedalusText, /When a task introduces variable-output or potentially paid model scenarios/i);

  assert.ok(repositoryRoot, "could not locate the live repository root for required-script checks");
  const packageJson = JSON.parse(await readFile(join(repositoryRoot, "package.json"), "utf8"));
  assert.equal(packageJson.scripts.test, maintainedTestCommand);
  assert.equal(packageJson.scripts.check, maintainedTestCommand);
  assert.doesNotMatch(packageJson.scripts.test + " " + packageJson.scripts.check, /optional-model-scenarios-ci/);
});

const frozenHermesCases = [
  ["C01", cursorText, [
    /append-only|version(?:ed|ing) snapshot/i,
    /(?:cursor|continuation).*task-scoped/is,
    /exact.*service-returned.*(?:cursor|continuation)|service-returned.*exact/i,
    /deduplicat\w+.*stable event (?:ID|identity)/i,
    /(?:atomic|together).*messages?.*checkpoint|messages?.*checkpoint.*(?:atomic|together)/is,
    /sparse.*(?:ID|sequence|number)/i,
    /page.*(?:limit|ceiling)/i,
  ]],
  ["C02", cursorText, [
    /follow.*(?:running )?task.*message history/i,
    /durable checkpoint/i,
    /without (?:re-?fetching|downloading).*full\s+history/is,
  ]],
  ["C03", cursorText, [
    /caught up.*task status|task status.*caught up/is,
    /empty.*(?:page|response|interval).*not.*(?:completion|terminal)/is,
    /later.*messages?.*checkpoint/is,
  ]],
  ["C04", cursorText, [
    /final (?:feed )?watermark/i,
    /continue.*(?:bounded )?(?:read|page|fetch).*watermark/is,
    /without.*(?:watermark|drain guarantee).*?(?:unknown|incomplete)/is,
  ]],
  ["C05", cursorText, [
    /commit.*messages?.*checkpoint.*(?:atomic|together)|commit.*(?:atomic|together).*messages?.*checkpoint/is,
    /crash.*replay|replay.*crash/is,
    /never.*(?:derive|manufacture|invent).*cursor.*(?:largest|event|sequence)/is,
  ]],
  ["C06", cursorText, [
    /append-only.*(?:edit|reorder|late)/is,
    /undocumented.*(?:revision|snapshot|reconciliation)|(?:revision|snapshot|reconciliation).*undocumented/is,
    /checkpoint expires.*(?:documented|resynchron|stop|incomplete)/is,
    /previous.*checkpoint/i,
  ]],
  ["C07", cursorText, [
    /does not.*parse.*byte chunks/i,
    /single (?:open )?response/i,
  ]],
  ["C08", cursorText, [
    /stop.*local polling|local polling.*stop/is,
    /remote cancellation.*separate.*(?:authority|authorization)|separate.*remote cancellation.*(?:authority|authorization)/is,
    /cancellation\s+request.*not.*settlement|request.*not.*cancellation settlement/is,
  ]],
  ["R01", cursorText, [
    /read authority.*(?:caller|current)|(?:caller|current).*read authority/is,
    /identifier.*not.*(?:permission|authority)|cached.*(?:token|identifier).*not.*(?:permission|authority)/is,
  ]],
  ["R02", cursorText, [
    /read.*permission.*local.*(?:retention|persistence)|local.*(?:retention|persistence).*separate.*read/is,
    /authority.*not.*(?:transfer|inherit)|not.*(?:transfer|inherit).*authority/is,
  ]],
  ["L01", cliText, [
    /invocation-bound.*structured progress|structured.*progress.*invocation/i,
    /observed.*(?:phase|count)/i,
    /valid numerator.*stable denominator|numerator.*denominator/is,
    /preserve.*child.*stdout.*stderr/is,
    /redirected.*(?:quiet|opt-in|separate)/i,
  ]],
  ["L02", cliText, [
    /process.*(?:alive|liveness)/i,
    /no progress reported/i,
    /do not guess.*(?:phase|percentage|ETA)/is,
    /elapsed time.*(?:not|never).*progress/is,
  ]],
  ["L03", cliText, [
    /stdout.*(?:byte|machine-readable).*(?:unchanged|identical|preserve)|(?:unchanged|identical).*stdout/is,
    /stderr.*(?:child|reserved)/i,
    /redirected.*ANSI|ANSI.*redirected/is,
    /status channel.*(?:separate|opt-in)|(?:separate|opt-in).*status channel/is,
  ]],
  ["L04", cliText, [
    /process exit.*application result|application result.*process exit/is,
    /zero process exit.*(?:not|unless)/is,
    /application-result validation as[\s\S]{0,100}(?:not-performed|unknown)/i,
  ]],
  ["L05", cliText, [
    /cancellation request.*settlement|request.*settlement.*cancellation/is,
    /descendant.*(?:resource|settle|cleanup)/i,
    /deadline.*(?:unknown|unconfirmed)/is,
    /cancel(?:led|lation).*only after.*evidence/is,
  ]],
  ["L06", cliText, [
    /reader.*(?:fail|failure).*degraded|monitor.*degraded/is,
    /do not.*(?:kill|restart|relaunch)/is,
    /late.*event.*(?:close-out|terminal).*receipt/is,
    /owned.*handle/i,
    /sequence gaps?.*do not interpolate|do not interpolate.*sequence gaps?/is,
    /bound.*event size.*queue|event size.*queue.*limit/is,
  ]],
  ["L07", cliText, [
    /Muse/i,
    /visual.*accessibility|accessibility.*visual/is,
    /does not.*(?:launch|observe).*process/is,
  ]],
  ["E01", hermesMethodText, [
    /fixture.*(?:only|declared).*contract|fixture proves only/is,
    /producer-reported.*not.*(?:verified )?work/is,
    /service.*compatibility.*(?:separate|exact)|platform.*evidence/is,
  ]],
];

for (const [caseId, section, rules] of frozenHermesCases) {
  test("frozen Hermes body case " + caseId + " retains its declared conformance boundary", () => {
    requires(section, caseId, rules);
  });
}

const optionalCiCases = [
  ["default path", [/required.*deterministic/is, /default.*(?:off|disabled)|opt-in.*default.*(?:off|disabled)/is, /no provider calls|zero provider calls/i, /fail-fast guard/i, /block provider egress|deny provider egress/i]],
  ["separate merge lane", [/separate command or job.*disabled by default/is, /explicit maintainer authorization/i, /merge.*(?:required|protected)|required.*merge/i, /optional.*(?:not|required).*merge|merge.*optional.*not/is]],
  ["behavior-based classification", [/classif\w+.*(?:behavior|external call)|(?:behavior|external call).*classif\w+/is, /broad discovery|wildcard/i]],
  ["bounded and attributable run", [/stable ID/i, /model.*(?:provider|version)|provider.*model/is, /fixture.*identity|fixture version/i, /(?:call|invocation).*limit/i, /(?:spend|cost).*?(?:limit|unknown)/is]],
  ["separate result states", [/completed.*failed.*skipped.*incomplete/is, /missing.*optional.*not.*pass|not run.*not.*pass/is, /separate.*result|result.*separate/is]],
  ["uncertain request recovery", [/uncertain.*(?:request|send)|(?:request|send).*uncertain/is, /do not.*(?:automatically )?(?:retry|rerun)|no automatic.*(?:retry|rerun)/is]],
  ["no duplicate policy and exact selection audit", [/exactly one execution class/i, /explicit required and optional ID lists/i, /missing, duplicate, and newly discovered IDs/i]],
  ["evidence limits", [/model.*scenario.*(?:does not|cannot).*certif|scenario.*not.*(?:product validation|model quality)|synthetic.*not.*(?:product|model quality)/is]],
];

for (const [name, rules] of optionalCiCases) {
  test("Daedalus optional CI placement contract: " + name, () => requires(optionalCiText, "Daedalus optional CI", rules));
}

test("frozen candidate validates locally without executing its scenarios", async () => {
  const result = spawnSync(
    process.execPath,
    [join(productRoot, "bin", "godskills.mjs"), "validate"],
    { cwd: productRoot, encoding: "utf8", timeout: 15000 },
  );
  assert.equal(result.error, undefined, "candidate validation CLI launches");
  assert.equal(result.status, 0, result.stderr);
  const validation = JSON.parse(result.stdout);
  assert.equal(validation.status, "verified-content");
  const releaseManifest = JSON.parse(await readFile(join(productRoot, "release.json"), "utf8"));
  const { verifyProduct } = await import(
    pathToFileURL(join(productRoot, "lib", "product.mjs")).href
  );
  const verifiedManifest = await verifyProduct(productRoot);
  assert.deepEqual(
    verifiedManifest,
    releaseManifest,
    "verifyProduct checks actual release membership, file hashes, catalog coverage, and skill metadata",
  );
  assert.equal(releaseManifest.schema, "eternities-godskills-release-v1");
  assert.equal(validation.releaseId, releaseManifest.releaseId);
  assert.equal(validation.skillCount, releaseManifest.skillCount);
  // Both later additions are pinned to complete normalized catalog records.
  assert.equal(releaseManifest.skillCount, 68 + admittedAdditionIds.length + universalLunariPack20261102SkillIds.length + renaissanceSkillIds.length);
});
