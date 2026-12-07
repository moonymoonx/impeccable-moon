import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export type CommandCategory = 'steer' | 'review' | 'finish' | 'live' | 'setup';

export interface CommandEntry {
  id: string;
  category: CommandCategory;
  categoryLabel: string;
  argumentHint: string;
  description: string;
  syntax: string;
  examplePrompt: string;
  referencePath: string;
  symptoms: string[];
  deprecated?: boolean;
}

export interface RuleEntry {
  id: string;
  name: string;
  category: 'slop' | 'quality';
  description: string;
  severity?: string;
}

export interface ProviderEntry {
  provider: string;
  displayName: string;
  configDir: string;
  emitHooks: string | null;
  agentFormat: string | null;
  frontmatterFields: string[];
  versionInMetadata: boolean;
  includeVersion: boolean;
}

export interface SkillLine {
  lineNumber: number;
  text: string;
}

export interface XRayZone {
  id: string;
  label: string;
  startLine: number;
  endLine: number;
  summary: string;
  whyImpeccableDoesIt: string;
  lessonForYourSkills: string;
}

export interface ArchitectureLayer {
  id: 'skill' | 'compiler' | 'engine';
  label: string;
  title: string;
  analogy: string;
  summary: string;
  whatLivesHere: string[];
  whyItMatters: string;
  peekPath: string;
  peekWhy: string;
  peekCode: string;
}

export interface GlossaryItem {
  term: string;
  plainMeaning: string;
  inImpeccable: string;
}

export interface SkillPrinciple {
  id: string;
  title: string;
  beginnerHabit: string;
  impeccableWay: string;
  repoExamplePath: string;
  repoExampleSummary: string;
  repoExcerpt: string;
}

export interface SkillArchetype {
  id: string;
  label: string;
  defaultName: string;
  defaultGoal: string;
  playbooks: string[];
  antiPatterns: string[];
  checkIdea: string;
}

export interface ContextBudgetSample {
  id: string;
  label: string;
  playbookFile: string;
  skillBytes: number;
  craftFloorBytes: number;
  playbookBytes: number;
  totalReferenceBytes: number;
  loadedBytes: number;
  savedPercent: number;
}

export interface InstinctDrillOption {
  id: string;
  command: string;
  note: string;
}

export interface InstinctDrill {
  id: string;
  scenario: string;
  answer: string;
  examplePrompt: string;
  options: InstinctDrillOption[];
}

export interface RepoCounts {
  commands: number;
  rules: number;
  slopRules: number;
  qualityRules: number;
  referenceFiles: number;
  agentFiles: number;
  crates: number;
  providers: number;
  engineVersion: string;
  skillLines: number;
}

export interface RepoSnapshot {
  counts: RepoCounts;
  commands: CommandEntry[];
  rules: RuleEntry[];
  providers: ProviderEntry[];
  skillLines: SkillLine[];
  xrayZones: XRayZone[];
  layers: ArchitectureLayer[];
  glossary: GlossaryItem[];
  principles: SkillPrinciple[];
  archetypes: SkillArchetype[];
  contextSamples: ContextBudgetSample[];
  instinctDrills: InstinctDrill[];
}

interface RawCommandMeta {
  description: string;
  argumentHint?: string;
}

interface CommandBlueprint {
  category: CommandCategory;
  examplePrompt: string;
  symptoms: string[];
  deprecated?: boolean;
}

const CATEGORY_LABELS: Record<CommandCategory, string> = {
  steer: 'Steer',
  review: 'Review',
  finish: 'Finish',
  live: 'Iterate live',
  setup: 'Plan and setup',
};

const COMMAND_BLUEPRINTS: Record<string, CommandBlueprint> = {
  bolder: {
    category: 'steer',
    examplePrompt: '/impeccable bolder the pricing comparison section',
    symptoms: ['bland', 'generic', 'safe', 'flat', 'boring', 'pop'],
  },
  quieter: {
    category: 'steer',
    examplePrompt: '/impeccable quieter the dashboard summary cards',
    symptoms: ['loud', 'noisy', 'busy', 'aggressive', 'overstimulating'],
  },
  distill: {
    category: 'steer',
    examplePrompt: '/impeccable distill the project settings page',
    symptoms: ['cluttered', 'complex', 'too many buttons', 'simplify'],
  },
  colorize: {
    category: 'steer',
    examplePrompt: '/impeccable colorize the analytics overview',
    symptoms: ['gray', 'monochrome', 'dull', 'washed out', 'color'],
  },
  typeset: {
    category: 'steer',
    examplePrompt: '/impeccable typeset the documentation article header',
    symptoms: ['fonts', 'typography', 'hierarchy', 'unreadable', 'headings'],
  },
  layout: {
    category: 'steer',
    examplePrompt: '/impeccable layout the onboarding checklist grid',
    symptoms: ['spacing', 'alignment', 'cramped', 'grid', 'rhythm'],
  },
  animate: {
    category: 'steer',
    examplePrompt: '/impeccable animate the tab switch and drawer open',
    symptoms: ['motion', 'transitions', 'hover', 'static', 'stiff'],
  },
  delight: {
    category: 'steer',
    examplePrompt: '/impeccable delight the empty inbox state',
    symptoms: ['personality', 'dry', 'memorable', 'joy', 'micro-interaction'],
  },
  overdrive: {
    category: 'steer',
    examplePrompt: '/impeccable overdrive the interactive product gallery',
    symptoms: ['ambitious', 'shader', 'physics', 'scroll', 'wow'],
  },
  critique: {
    category: 'review',
    examplePrompt: '/impeccable critique the checkout summary',
    symptoms: ['ux review', 'feedback', 'score', 'hierarchy', 'usability'],
  },
  audit: {
    category: 'review',
    examplePrompt: '/impeccable audit the navigation and forms',
    symptoms: ['accessibility', 'contrast', 'performance', 'responsive', 'a11y'],
  },
  polish: {
    category: 'finish',
    examplePrompt: '/impeccable polish the account page before launch',
    symptoms: ['finishing touches', 'alignment', 'pre-launch', 'ship'],
  },
  harden: {
    category: 'finish',
    examplePrompt: '/impeccable harden the billing form',
    symptoms: ['errors', 'edge cases', 'overflow', 'i18n', 'long text'],
  },
  clarify: {
    category: 'finish',
    examplePrompt: '/impeccable clarify the export modal copy',
    symptoms: ['copy', 'labels', 'error messages', 'wording', 'confusing'],
  },
  adapt: {
    category: 'finish',
    examplePrompt: '/impeccable adapt the data table for mobile viewports',
    symptoms: ['mobile', 'tablet', 'responsive', 'breakpoints', 'small screen'],
  },
  optimize: {
    category: 'finish',
    examplePrompt: '/impeccable optimize the image gallery route',
    symptoms: ['slow', 'laggy', 'bundle size', 'performance', 'jank'],
  },
  onboard: {
    category: 'finish',
    examplePrompt: '/impeccable onboard a new team with zero projects yet',
    symptoms: ['empty state', 'first run', 'welcome', 'setup flow'],
  },
  live: {
    category: 'live',
    examplePrompt: '/impeccable live',
    symptoms: ['browser', 'variants', 'pick element', 'visual', 'hmr'],
  },
  generate: {
    category: 'live',
    examplePrompt: '/impeccable generate 3 bolder variants of the hero card',
    symptoms: ['variants', 'alternatives', 'compare', 'options'],
  },
  shape: {
    category: 'setup',
    examplePrompt: '/impeccable shape a team permissions editor',
    symptoms: ['plan', 'spec', 'wireframe', 'before coding', 'ux plan'],
  },
  init: {
    category: 'setup',
    examplePrompt: '/impeccable init',
    symptoms: ['setup', 'product.md', 'start project', 'onboarding'],
  },
  document: {
    category: 'setup',
    examplePrompt: '/impeccable document',
    symptoms: ['design system', 'design.md', 'tokens', 'colors', 'brand'],
  },
  extract: {
    category: 'setup',
    examplePrompt: '/impeccable extract the repeated badge and button styles',
    symptoms: ['components', 'tokens', 'reuse', 'cleanup', 'drift'],
  },
  craft: {
    category: 'setup',
    examplePrompt: 'Build a landing page for this developer tool using Impeccable',
    symptoms: ['deprecated', 'alias', 'new work'],
    deprecated: true,
  },
};

const COMMAND_ORDER = [
  'init',
  'document',
  'shape',
  'extract',
  'critique',
  'audit',
  'bolder',
  'quieter',
  'distill',
  'colorize',
  'typeset',
  'layout',
  'animate',
  'delight',
  'overdrive',
  'polish',
  'harden',
  'clarify',
  'adapt',
  'optimize',
  'onboard',
  'live',
  'generate',
  'craft',
];

function resolveRepoRoot(): string {
  const candidates = [
    path.resolve(process.cwd(), '..'),
    process.cwd(),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..'),
  ];
  for (const candidate of candidates) {
    if (existsSync(path.join(candidate, 'skill/scripts/command-metadata.json'))) {
      return candidate;
    }
  }
  throw new Error('Could not locate impeccable-moon repository root from build context.');
}

function takeLines(filePath: string, start: number, end: number): string {
  const raw = readFileSync(filePath, 'utf8');
  return raw
    .split('\n')
    .slice(start - 1, end)
    .join('\n');
}

export async function loadRepoSnapshot(): Promise<RepoSnapshot> {
  const root = resolveRepoRoot();

  const commandMetaPath = path.join(root, 'skill/scripts/command-metadata.json');
  const rawCommands = JSON.parse(readFileSync(commandMetaPath, 'utf8')) as Record<string, RawCommandMeta>;

  const commands: CommandEntry[] = COMMAND_ORDER.filter((id) => Boolean(rawCommands[id])).map((id) => {
    const meta = rawCommands[id];
    const blueprint = COMMAND_BLUEPRINTS[id] ?? {
      category: 'setup',
      examplePrompt: `/impeccable ${id}`,
      symptoms: [],
    };
    const hint = meta.argumentHint ? ` ${meta.argumentHint}` : '';
    return {
      id,
      category: blueprint.category,
      categoryLabel: CATEGORY_LABELS[blueprint.category],
      argumentHint: meta.argumentHint ?? '',
      description: meta.description,
      syntax: `/impeccable ${id}${hint}`,
      examplePrompt: blueprint.examplePrompt,
      referencePath: `skill/reference/${id}.md`,
      symptoms: blueprint.symptoms,
      deprecated: blueprint.deprecated,
    };
  });

  const rulesPath = path.join(root, 'crates/live/assets/antipatterns.json');
  const rules = JSON.parse(readFileSync(rulesPath, 'utf8')) as RuleEntry[];
  const slopRules = rules.filter((r) => r.category === 'slop').length;
  const qualityRules = rules.filter((r) => r.category === 'quality').length;

  const skillSrcPath = path.join(root, 'skill/SKILL.src.md');
  const skillRaw = readFileSync(skillSrcPath, 'utf8').trimEnd();
  const skillLines: SkillLine[] = skillRaw.split('\n').map((text, index) => ({
    lineNumber: index + 1,
    text,
  }));

  const providersModuleUrl = pathToFileURL(path.join(root, 'scripts/lib/transformers/providers.js')).href;
  const providersModule = (await import(providersModuleUrl)) as {
    PROVIDERS: Record<
      string,
      {
        provider: string;
        displayName: string;
        configDir: string;
        emitHooks?: string;
        agentFormat?: string;
        frontmatterFields?: string[];
        versionInMetadata?: boolean;
        includeVersion?: boolean;
      }
    >;
  };

  const providers: ProviderEntry[] = Object.values(providersModule.PROVIDERS).map((item) => ({
    provider: item.provider,
    displayName: item.displayName,
    configDir: item.configDir,
    emitHooks: item.emitHooks ?? null,
    agentFormat: item.agentFormat ?? null,
    frontmatterFields: item.frontmatterFields ?? [],
    versionInMetadata: Boolean(item.versionInMetadata),
    includeVersion: item.includeVersion !== false,
  }));

  const referenceFiles = readdirSync(path.join(root, 'skill/reference')).filter((f) => f.endsWith('.md')).length;
  const agentFiles = readdirSync(path.join(root, 'skill/agents')).filter((f) => f.endsWith('.md')).length;
  const crates = readdirSync(path.join(root, 'crates'), { withFileTypes: true }).filter((d) => d.isDirectory()).length;
  const engineVersion = readFileSync(path.join(root, 'ENGINE_VERSION'), 'utf8').trim();

  const xrayZones: XRayZone[] = [
    {
      id: 'frontmatter',
      label: 'Frontmatter, lines 1 to 11',
      startLine: 1,
      endLine: 11,
      summary:
        'A YAML header tells the AI tool when to load this skill automatically, what arguments it accepts, and which tools it can run without pausing.',
      whyImpeccableDoesIt:
        'Includes a shorter claude-code-description because Claude Code caps skill listing budgets, plus template tags like {{scripts_path}} that the compiler swaps per tool.',
      lessonForYourSkills:
        'Write a concrete description starting with "Use when..." and list non-goals ("Not for backend-only tasks") so the model triggers your skill accurately.',
    },
    {
      id: 'principles',
      label: 'Core principles, lines 13 to 20',
      startLine: 13,
      endLine: 20,
      summary:
        'Sets hard boundaries before any subcommand runs. It requires honoring the user brief, checking rendered pixels, and separating light polish from full redesign.',
      whyImpeccableDoesIt:
        'Prevents an AI assistant from ignoring a user request or quietly replacing an established brand palette with its own habit.',
      lessonForYourSkills:
        'Put 3 to 5 non-negotiable rules near the top of SKILL.md instead of burying them inside long prose.',
    },
    {
      id: 'setup',
      label: 'Setup and context, lines 22 to 28',
      startLine: 22,
      endLine: 28,
      summary:
        'Instructs the agent to load project memory in PRODUCT.md and DESIGN.md once, load the exact command playbook, and read craft-floor.md before any UI edit.',
      whyImpeccableDoesIt:
        `Keeps the main file at ${skillLines.length} lines while loading deep playbooks only when the user asks for that command.`,
      lessonForYourSkills:
        'Use progressive disclosure. Keep SKILL.md as a fast router and move step-by-step checklists into separate reference/*.md files.',
    },
    {
      id: 'modes',
      label: 'Surface modes, lines 30 to 37',
      startLine: 30,
      endLine: 37,
      summary:
        'Divides every interface into four modes, Persuade, Operate, Read, and Experience, so a documentation page is never styled like a marketing hero.',
      whyImpeccableDoesIt:
        'Matches ambition to user intent. Dashboards need fast scanning; essays need comfortable reading width.',
      lessonForYourSkills:
        'Give your skill explicit modes or categories so the AI stops applying one rigid template to every situation.',
    },
    {
      id: 'commands',
      label: 'Command table, lines 39 to 66',
      startLine: 39,
      endLine: 66,
      summary:
        'Maps single-word design verbs such as bolder, quieter, distill, harden, and audit straight to dedicated Markdown playbook files.',
      whyImpeccableDoesIt:
        'Replaces vague requests like "make it pop" with shared, exact vocabulary linked to step-by-step engineering checklists.',
      lessonForYourSkills:
        'Turn common user requests into named verbs with a routing table instead of expecting users to write long instructions.',
    },
    {
      id: 'routing',
      label: 'Routing and utilities, lines 68 to 71',
      startLine: 68,
      endLine: 71,
      summary:
        'Defines fallback behavior when no command is named, plus utility verbs for pinning shortcuts, configuring hooks, and checking setup drift.',
      whyImpeccableDoesIt:
        'Stops the agent from guessing randomly when invoked bare, and isolates maintenance tasks like doctor from design edits.',
      lessonForYourSkills:
        'Always specify what your skill should do when a user invokes it with no arguments or unclear input.',
    },
  ];

  const layers: ArchitectureLayer[] = [
    {
      id: 'skill',
      label: 'Layer 1: Skill',
      title: 'Modular Markdown skill',
      analogy:
        'Think of SKILL.md as a kitchen expeditor. It reads the order ticket, checks house rules in PRODUCT.md, and hands the cook only the recipe card needed for this dish.',
      summary:
        `Instead of stuffing hundreds of kilobytes of instructions into every prompt, Impeccable loads a ${skillLines.length}-line router upfront and pulls playbooks on demand.`,
      whatLivesHere: [
        `skill/SKILL.src.md (${skillLines.length}-line source router)`,
        `${referenceFiles} focused Markdown playbooks under skill/reference/`,
        `${agentFiles} specialized reviewer roles under skill/agents/`,
      ],
      whyItMatters:
        'Long prompts waste tokens and dilute attention. Splitting instructions into small focused files makes models follow rules far more reliably.',
      peekPath: 'skill/reference/bolder.md',
      peekWhy:
        'Notice how a single command playbook defines scope limits ("Everything else stays") and a concrete check ("The skeleton test") before suggesting edits.',
      peekCode: takeLines(path.join(root, 'skill/reference/bolder.md'), 1, 28),
    },
    {
      id: 'compiler',
      label: 'Layer 2: Compiler',
      title: 'Multi-tool compiler',
      analogy:
        'Like writing one manuscript and exporting clean editions for Kindle, paperback, and print without maintaining twenty separate copies by hand.',
      summary:
        `Every AI coding tool expects different folder paths, YAML fields, and hook manifests. A Node build pipeline transforms one source tree into ${providers.length} native builds.`,
      whatLivesHere: [
        'scripts/build.js (orchestrates transforms, budgets, and zips)',
        `scripts/lib/transformers/providers.js (${providers.length} tool specs)`,
        'scripts/lib/transformers/hooks.js (writes edit-time detector hooks)',
      ],
      whyItMatters:
        'Teams copy-paste skills between Claude, Gemini, and Cursor until copies drift out of sync. A transformer script keeps one source of truth.',
      peekPath: 'scripts/lib/transformers/providers.js',
      peekWhy:
        'Each tool config declares only its differences: config folder, allowed YAML frontmatter keys, and hook file path.',
      peekCode: takeLines(path.join(root, 'scripts/lib/transformers/providers.js'), 18, 58),
    },
    {
      id: 'engine',
      label: 'Layer 3: Engine',
      title: 'Deterministic Rust and WASM engine',
      analogy:
        'A mechanical spellchecker paired with an editor. You do not pay an LLM to count pixel spacing when deterministic math gives an instant, repeatable answer.',
      summary:
        `A static binary written in Rust (v${engineVersion} across ${crates} crates) compiles both to a native CLI and to WebAssembly so the exact same ${rules.length} checks run in terminal, CI, editor hooks, and Chrome.`,
      whatLivesHere: [
        `crates/ (${crates} Rust crates for CLI, HTML cascade, CDP browser, and WASM)`,
        `crates/live/assets/antipatterns.json (${rules.length} deterministic rules)`,
        'skill/scripts/impeccable (thin launcher executing the static binary)',
      ],
      whyItMatters:
        'LLMs excel at taste and layout judgment; deterministic code excels at contrast ratios, heading order, and banned patterns with zero hallucinations.',
      peekPath: 'crates/cli/src/main.rs',
      peekWhy:
        'One static binary acts as the router for every skill verb: context, detect, shot, live, and hooks.',
      peekCode: takeLines(path.join(root, 'crates/cli/src/main.rs'), 1, 36),
    },
  ];

  const glossary: GlossaryItem[] = [
    {
      term: 'YAML frontmatter',
      plainMeaning:
        'A short key-value block wrapped between --- lines at the top of a Markdown file that gives tools structured metadata.',
      inImpeccable:
        'Holds skill name, trigger description, argument hints, and tool permissions in skill/SKILL.src.md.',
    },
    {
      term: 'Progressive disclosure',
      plainMeaning:
        'Loading only a small table of contents first, then reading detailed files only when a specific task requires them.',
      inImpeccable:
        `Keeps SKILL.src.md at ${skillLines.length} lines while holding ${referenceFiles} deep playbooks in skill/reference/ until needed.`,
    },
    {
      term: 'AI coding tool / harness',
      plainMeaning:
        'The host app wrapping an AI model with tools, file editing, and slash commands, such as Claude Code, Gemini CLI, Grok Build, or Antigravity.',
      inImpeccable:
        `scripts/build.js compiles one skill source into ${providers.length} tool-specific folders.`,
    },
    {
      term: 'Deterministic rules vs. LLM judgment',
      plainMeaning:
        'Code checks return the exact same yes or no answer every run, while an AI model weighs context and user taste.',
      inImpeccable:
        `Pairs ${rules.length} Rust detector rules with subjective critique and audit playbooks.`,
    },
    {
      term: 'WebAssembly (WASM)',
      plainMeaning:
        'A portable binary format that lets fast compiled Rust code run safely right inside a web browser tab.',
      inImpeccable:
        'Compiles crates/core into the live-mode browser overlay and Chrome extension with no duplicate JS rule code.',
    },
    {
      term: 'Lifecycle edit hook',
      plainMeaning:
        'An automatic trigger the coding tool runs right after editing a file, before the assistant claims the task is complete.',
      inImpeccable:
        'Runs impeccable hook on modified UI files and feeds detector findings back to the model automatically.',
    },
  ];

  const principles: SkillPrinciple[] = [
    {
      id: 'scope-router',
      title: '1. Keep SKILL.md a compact router, never a giant wall of text',
      beginnerHabit:
        'Pasting every checklist, edge case, and example into one 1,500-line prompt so the AI forgets rules in the middle.',
      impeccableWay:
        'Keep the entrypoint under 100 lines: identity, hard bans, setup step, and a table linking to focused reference/*.md files.',
      repoExamplePath: 'skill/SKILL.src.md',
      repoExampleSummary: `${skillLines.length} lines long; routes to ${referenceFiles} reference files, with craft-floor.md loaded before UI edits.`,
      repoExcerpt: takeLines(skillSrcPath, 39, 67),
    },
    {
      id: 'sharp-description',
      title: '2. Write trigger-ready descriptions with explicit boundaries',
      beginnerHabit:
        'Writing a vague one-liner like "Helps with frontend design" that fires on backend scripts or never triggers at all.',
      impeccableWay:
        'Open the description with "Use when..." covering concrete tasks and end with "Not for..." exclusions.',
      repoExamplePath: 'skill/SKILL.src.md',
      repoExampleSummary: 'Lines 1 to 11 balance breadth with explicit non-UI exclusions.',
      repoExcerpt: takeLines(skillSrcPath, 1, 11),
    },
    {
      id: 'durable-memory',
      title: '3. Separate reusable rules from per-project memory',
      beginnerHabit:
        'Re-explaining your brand colors, target audience, and tech stack at the start of every single chat.',
      impeccableWay:
        'Add an init step that interviews the user once and saves project truth in durable repo files (PRODUCT.md and DESIGN.md).',
      repoExamplePath: 'PRODUCT.md',
      repoExampleSummary: 'Captures users, positioning, and brand bans once so every later command reads them automatically.',
      repoExcerpt: takeLines(path.join(root, 'PRODUCT.md'), 1, 24),
    },
    {
      id: 'named-verbs',
      title: '4. Give users named verbs instead of vague adjectives',
      beginnerHabit:
        'Letting users type "make it cleaner" or "fix the vibe" so the model has to guess which ten things to change.',
      impeccableWay:
        'Expose crisp commands (distill, bolder, harden, clarify) where each verb enforces strict scope and definition of done.',
      repoExamplePath: 'skill/scripts/command-metadata.json',
      repoExampleSummary: 'Defines machine-readable command descriptions, argument hints, and trigger keywords.',
      repoExcerpt: takeLines(commandMetaPath, 38, 65),
    },
    {
      id: 'deterministic-floor',
      title: '5. Move mechanical checks out of prose into code',
      beginnerHabit:
        'Repeating "please check color contrast and font sizes" in prose and hoping the model remembers every time.',
      impeccableWay:
        'Pair subjective AI guidance with a small deterministic script or linter that prints exact file-and-line failures.',
      repoExamplePath: 'crates/live/assets/antipatterns.json',
      repoExampleSummary: `${rules.length} objective checks compiled once and reused in CLI, CI, hooks, and browser.`,
      repoExcerpt: takeLines(rulesPath, 1, 25),
    },
    {
      id: 'verify-artifact',
      title: '6. End every playbook with a real verification step',
      beginnerHabit:
        'Stopping as soon as the code compiles without inspecting the output the actual user sees.',
      impeccableWay:
        'Require checking the rendered artifact (screenshot, URL scan, or test output) before declaring any edit done.',
      repoExamplePath: 'skill/reference/craft-floor.md',
      repoExampleSummary: 'Sets a visual and functional verification checklist loaded immediately before any UI edit.',
      repoExcerpt: takeLines(path.join(root, 'skill/reference/craft-floor.md'), 1, 18),
    },
  ];

  const archetypes: SkillArchetype[] = [
    {
      id: 'ui-guard',
      label: 'UI / Design Guard',
      defaultName: 'interface-craft',
      defaultGoal: 'Review and refine web UI components to match our brand tokens and accessibility floor without clutter.',
      playbooks: ['init.md', 'critique.md', 'polish.md', 'harden.md'],
      antiPatterns: ['generic fonts', 'low contrast text', 'nested boxes', 'broken mobile wrapping'],
      checkIdea: 'scripts/check-ui.mjs (verify HTML headings, missing alt text, and design token compliance)',
    },
    {
      id: 'editorial-writer',
      label: 'Editorial Writer',
      defaultName: 'clear-prose',
      defaultGoal: 'Draft and edit technical docs, release notes, and guides in plain active language with zero AI filler.',
      playbooks: ['draft.md', 'unslop.md', 'clarify.md', 'verify-claims.md'],
      antiPatterns: ['em-dash overuse', 'buzzword adjectives', 'hedging filler', 'unverified numbers'],
      checkIdea: 'scripts/lint-prose.mjs (flag banned filler words, long sentences, and broken relative links)',
    },
    {
      id: 'learning-tutor',
      label: 'Research & Tutor',
      defaultName: 'concept-unpacker',
      defaultGoal: 'Explore an unfamiliar codebase, trace how its layers connect, and explain it clearly for a growing builder.',
      playbooks: ['map-repo.md', 'explain-layer.md', 'glossary.md', 'build-exercise.md'],
      antiPatterns: ['invented file paths', 'jargon without analogies', 'skipping concrete examples'],
      checkIdea: 'scripts/verify-paths.mjs (confirm every cited symbol and file path exists on disk)',
    },
    {
      id: 'workflow-automator',
      label: 'Workflow Automator',
      defaultName: 'release-prep',
      defaultGoal: 'Validate project changes, run regression suites, and assemble clean release notes with zero missed steps.',
      playbooks: ['preflight.md', 'test-gate.md', 'changelog.md', 'publish.md'],
      antiPatterns: ['unverified "it works" claims', 'skipping failing tests', 'modifying unrelated files'],
      checkIdea: 'scripts/preflight.mjs (check clean git status, tests passing, and version consistency)',
    },
  ];

  const refDir = path.join(root, 'skill/reference');
  const refFilesList = readdirSync(refDir).filter((f) => f.endsWith('.md'));
  const skillBytes = statSync(skillSrcPath).size;
  const craftFloorBytes = statSync(path.join(refDir, 'craft-floor.md')).size;
  const totalReferenceBytes = refFilesList.reduce(
    (sum, file) => sum + statSync(path.join(refDir, file)).size,
    0,
  );
  const fullBundleBytes = skillBytes + totalReferenceBytes;

  const sampleIds = ['bolder', 'polish', 'init', 'audit', 'critique', 'live'];
  const contextSamples: ContextBudgetSample[] = sampleIds.map((id) => {
    const playbookFile = `skill/reference/${id}.md`;
    const playbookBytes = statSync(path.join(root, playbookFile)).size;
    const loadedBytes = skillBytes + craftFloorBytes + playbookBytes;
    const savedPercent = Math.round((1 - loadedBytes / fullBundleBytes) * 100);
    return {
      id,
      label: `/impeccable ${id}`,
      playbookFile,
      skillBytes,
      craftFloorBytes,
      playbookBytes,
      totalReferenceBytes,
      loadedBytes,
      savedPercent,
    };
  });

  const instinctDrills: InstinctDrill[] = [
    {
      id: 'bland-pricing',
      scenario:
        'Your pricing table sits on a white background with balanced spacing, and the numbers are clear, yet the section feels generic next to the rest of the page.',
      answer: 'bolder',
      examplePrompt: '/impeccable bolder the pricing table',
      options: [
        {
          id: 'bolder',
          command: '/impeccable bolder',
          note: 'Correct. bolder amplifies visual presence using the page design system without rebuilding unrelated sections.',
        },
        {
          id: 'overdrive',
          command: '/impeccable overdrive',
          note: 'Too aggressive here. overdrive adds shaders, spring physics, or scroll effects rather than strengthening existing hierarchy.',
        },
        {
          id: 'harden',
          command: '/impeccable harden',
          note: 'Wrong layer. harden fixes error states, long text wrapping, and internationalization edge cases.',
        },
      ],
    },
    {
      id: 'pre-ship-check',
      scenario:
        'Before opening a pull request on a new checkout form, you want a P0 to P3 technical check for color contrast, keyboard focus rings, and mobile responsiveness.',
      answer: 'audit',
      examplePrompt: '/impeccable audit the checkout form',
      options: [
        {
          id: 'audit',
          command: '/impeccable audit',
          note: 'Correct. audit runs technical accessibility, contrast, performance, and responsive checks ranked P0 through P3.',
        },
        {
          id: 'critique',
          command: '/impeccable critique',
          note: 'Close, though different focus. critique evaluates UX hierarchy, copy clarity, and usability heuristics rather than technical P0 checks.',
        },
        {
          id: 'polish',
          command: '/impeccable polish',
          note: 'polish performs visual alignment and micro-detail cleanup rather than generating a scored technical issue report.',
        },
      ],
    },
    {
      id: 'long-translations',
      scenario:
        'German labels wrap onto three lines and break card alignment, while empty API responses leave a blank panel with no retry path.',
      answer: 'harden',
      examplePrompt: '/impeccable harden the account settings panel',
      options: [
        {
          id: 'harden',
          command: '/impeccable harden',
          note: 'Correct. harden handles text overflow, localization expansion, missing data states, and error recovery.',
        },
        {
          id: 'distill',
          command: '/impeccable distill',
          note: 'distill removes unnecessary complexity and chrome rather than fixing error handling or localization stress.',
        },
        {
          id: 'clarify',
          command: '/impeccable clarify',
          note: 'clarify rewrites confusing wording, whereas this bug involves container overflow and fallback recovery.',
        },
      ],
    },
  ];

  return {
    counts: {
      commands: commands.length,
      rules: rules.length,
      slopRules,
      qualityRules,
      referenceFiles,
      agentFiles,
      crates,
      providers: providers.length,
      engineVersion,
      skillLines: skillLines.length,
    },
    commands,
    rules,
    providers,
    skillLines,
    xrayZones,
    layers,
    glossary,
    principles,
    archetypes,
    contextSamples,
    instinctDrills,
  };
}
