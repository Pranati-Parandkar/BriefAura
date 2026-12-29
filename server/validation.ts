import { z } from 'zod';

/** Deterministic vague-language lexicon flagged during requirement analysis */
const VAGUE_TERMS = [
  'modern',
  'quickly',
  'quick',
  'fast',
  'affordable',
  'cheap',
  'budget-friendly',
  'user-friendly',
  'easy to use',
  'intuitive',
  'seamless',
  'scalable',
  'simple',
  'clean',
  'robust',
  'flexible',
  'best-in-class',
  'cutting-edge',
  'asap',
  'soon',
  'real-time',
  'later',
  'maybe',
  'etc',
  'nicely',
  'smart',
  'lightweight',
];

/** Pairs of terms indicating likely scope or architecture contradictions */
const CONTRADICTION_PAIRS: Array<[RegExp, RegExp, string]> = [
  [/\b(tight budget|low cost|minimal budget|affordable|cheap)\b/i, /\b(native ios|real-time video|ai-powered|enterprise|custom analytics|multi-region)\b/i, 'Budget constraint vs high-complexity scope'],
  [/\b(offline|no internet|local-only)\b/i, /\b(real-time|live sync|instant chat|video call)\b/i, 'Offline capability vs live real-time sync'],
  [/\b(simple|minimal|mvp|no login)\b/i, /\b(role-based|admin moderation|multi-tenant|sso|audit log)\b/i, 'Minimal scope vs complex access governance'],
  [/\b(launch (in )?(1|2|3|4) weeks?|asap|quickly)\b/i, /\b(mobile app|ios and android|payments?|video|marketplace)\b/i, 'Short launch window vs broad multi-feature scope'],
];

export const RequirementCategorySchema = z.enum([
  'confirmed',
  'inferred',
  'missing',
  'conflicting',
]);

export const PrioritySchema = z.enum(['high', 'medium', 'low']);

export const RequirementSchema = z.object({
  id: z.string().min(1),
  category: RequirementCategorySchema,
  title: z.string().min(2),
  description: z.string().min(2),
  evidence: z.string().default('No direct quote'),
  explanation: z.string().optional(),
  priority: PrioritySchema,
  confirmationStatus: z.enum(['pending', 'confirmed', 'rejected']).optional(),
  vagueTerms: z.array(z.string()).optional(),
  contradictionWith: z.array(z.string()).optional(),
  origin: z
    .enum(['ai_extracted', 'human_added', 'human_edited', 'answer_derived'])
    .optional(),
});

export const RequirementPatchSchema = z
  .object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(2000).optional(),
    evidence: z.string().max(2000).optional(),
    explanation: z.string().max(1000).optional(),
    category: RequirementCategorySchema.optional(),
    priority: PrioritySchema.optional(),
    confirmationStatus: z.enum(['pending', 'confirmed', 'rejected']).optional(),
    resolved: z.boolean().optional(),
    resolutionNote: z.string().max(1000).optional(),
  })
  .strict();

export const IntentDiscoverySchema = z.object({
  coreProblem: z.string().default(''),
  targetAudience: z.string().default(''),
  primaryObjectives: z.array(z.string()).default([]),
  expectedOutcomes: z.array(z.string()).default([]),
  possibleFunctionalities: z.array(z.string()).default([]),
  unconfirmedAssumptions: z.array(z.string()).default([]),
});

export const IntentNodeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  kind: z.enum([
    'statement',
    'goal',
    'feature',
    'confirmation',
    'technical',
    'constraint',
    'risk',
  ]),
  summary: z.string(),
  details: z.string(),
  column: z.number().int().min(0).max(3),
});

export const IntentEdgeSchema = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
  label: z.string().optional(),
});

export const QuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(4),
  context: z.string(),
  priority: PrioritySchema,
  priorityBand: z.enum(['P0', 'P1', 'P2']).optional(),
  relatedArea: z.string(),
  options: z.array(z.string()).default([]),
  answer: z.string().optional(),
});

export const ScenarioSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2),
  tagline: z.string(),
  scopeSummary: z.string().optional(),
  complexity: z.enum(['Low', 'Medium', 'High']).optional(),
  timeline: z.string(),
  teamProfile: z.string(),
  budgetBand: z.string(),
  included: z.array(z.string()),
  excluded: z.array(z.string()),
  dependencies: z.array(z.string()).optional(),
  advantages: z.array(z.string()).optional(),
  limitations: z.array(z.string()).optional(),
  tradeoffs: z.string(),
  risks: z.array(z.string()),
  recommendedFor: z.string(),
  isAiSuggestion: z.boolean().optional(),
});

export const AlignmentSchema = z.object({
  id: z.string().min(1),
  topic: z.string().min(2),
  mismatchType: z
    .enum([
      'matching',
      'missing_feature',
      'technical_misunderstanding',
      'scope_mismatch',
      'integration_gap',
      'unresolved_decision',
    ])
    .optional(),
  clientExpectation: z.string(),
  developerInterpretation: z.string(),
  gapRisk: PrioritySchema,
  frictionReason: z.string(),
  agreedResolution: z.string(),
  status: z.enum(['aligned', 'needs_review', 'conflict']),
});

export const AnalyzeOutputSchema = z.object({
  suggestedTitle: z.string().min(1),
  executiveTakeaway: z.string().min(1),
  intentDiscovery: IntentDiscoverySchema.optional(),
  requirements: z.array(RequirementSchema).min(1),
  intentNodes: z.array(IntentNodeSchema),
  intentEdges: z.array(IntentEdgeSchema),
  questions: z.array(QuestionSchema),
  scenarios: z.array(ScenarioSchema),
  alignment: z.array(AlignmentSchema),
});

export const BlueprintSchema = z.object({
  projectTitle: z.string().min(1),
  executiveSummary: z.string().min(1),
  problemStatement: z.string().min(1),
  targetUsers: z.array(z.string()),
  objectives: z.array(z.string()),
  scopeIn: z.array(z.string()),
  scopeOut: z.array(z.string()),
  functionalRequirements: z.array(z.string()),
  nonFunctionalRequirements: z.array(z.string()),
  constraintsAndDependencies: z.array(z.string()).default([]),
  userFlows: z.array(z.string()),
  architectureNotes: z.string(),
  suggestedStack: z.array(z.string()),
  milestones: z.array(
    z.object({
      phase: z.string(),
      duration: z.string(),
      deliverables: z.array(z.string()),
    })
  ),
  risksAndMitigations: z.array(
    z.object({
      risk: z.string(),
      mitigation: z.string(),
    })
  ),
  acceptanceCriteria: z.array(z.string()),
  unresolvedQuestions: z.array(z.string()).default([]),
});

/** Sanitize untrusted document text before injecting inside XML fence delimiters */
export function sanitizeUntrustedText(raw: string, maxLen = 12000): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/<\/?untrusted_client_document[^>]*>/gi, '[stripped-tag]')
    .slice(0, maxLen);
}

/** Find vague terms in a text snippet */
export function detectVagueTerms(text: string): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();
  for (const term of VAGUE_TERMS) {
    const regex = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (regex.test(lower)) {
      found.add(term);
    }
  }
  return Array.from(found);
}

function tokenSet(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const token of a) {
    if (b.has(token)) inter++;
  }
  return inter / (a.size + b.size - inter);
}

/** Deterministic post-processing: ID normalization, vague terms, dedupe, contradiction linking, never auto-confirm AI assumptions */
export function validateAndEnrichRequirements(
  rawReqs: z.infer<typeof RequirementSchema>[],
  rawDescription: string,
  preserveConfirmedIds?: Set<string>
) {
  const kept: z.infer<typeof RequirementSchema>[] = [];
  const seenTokens: Array<{ id: string; tokens: Set<string> }> = [];
  const usedIds = new Set<string>();
  const now = new Date().toISOString();

  rawReqs.forEach((req) => {
    const tokens = tokenSet(`${req.title} ${req.description}`);
    const isDuplicate = seenTokens.some((s) => jaccard(s.tokens, tokens) >= 0.72);
    if (isDuplicate) return;

    const candidateId = req.id ? req.id.trim().toUpperCase() : '';
    let finalId =
      candidateId && /^REQ-\d+$/i.test(candidateId) && !usedIds.has(candidateId)
        ? candidateId
        : '';
    if (!finalId) {
      let counter = kept.length + 1;
      while (usedIds.has(`REQ-${String(counter).padStart(3, '0')}`)) {
        counter += 1;
      }
      finalId = `REQ-${String(counter).padStart(3, '0')}`;
    }
    usedIds.add(finalId);

    const vagueTerms = detectVagueTerms(
      `${req.title} ${req.description} ${req.evidence || ''}`
    );

    // CRITICAL RESPONSIBLE AI RULE: never auto-promote AI-extracted items to confirmed.
    // Only preserve 'confirmed' for IDs previously confirmed by a human reviewer.
    const confirmationStatus: 'pending' | 'confirmed' | 'rejected' =
      req.confirmationStatus === 'rejected'
        ? 'rejected'
        : preserveConfirmedIds?.has(finalId)
          ? 'confirmed'
          : 'pending';

    kept.push({
      ...req,
      id: finalId,
      evidence: req.evidence?.trim() || 'No direct quotation provided',
      explanation:
        req.explanation?.trim() ||
        (req.category === 'confirmed'
          ? 'Directly grounded in the submitted project text.'
          : req.category === 'inferred'
            ? 'Common engineering assumption inferred from context — requires client confirmation.'
            : req.category === 'missing'
              ? 'Important decision omitted from the initial brief.'
              : 'Potential tension or contradiction detected in the brief.'),
      confirmationStatus,
      vagueTerms,
      contradictionWith: [],
      origin: req.origin || 'ai_extracted',
      updatedAt: now,
    } as any);
    seenTokens.push({ id: finalId, tokens });
  });

  // Deterministic contradiction detection across requirements
  for (let i = 0; i < kept.length; i++) {
    for (let j = i + 1; j < kept.length; j++) {
      const a = `${kept[i].title} ${kept[i].description} ${kept[i].evidence}`;
      const b = `${kept[j].title} ${kept[j].description} ${kept[j].evidence}`;
      for (const [patA, patB] of CONTRADICTION_PAIRS) {
        if ((patA.test(a) && patB.test(b)) || (patB.test(a) && patA.test(b))) {
          kept[i].contradictionWith = Array.from(
            new Set([...(kept[i].contradictionWith || []), kept[j].id])
          );
          kept[j].contradictionWith = Array.from(
            new Set([...(kept[j].contradictionWith || []), kept[i].id])
          );
        }
      }
    }
  }

  // Flag high-level brief vagueness notes for logging/telemetry
  const globalVagueTerms = detectVagueTerms(rawDescription);
  return { requirements: kept, globalVagueTerms };
}

/** Map priority to P0/P1/P2 bands deterministically */
export function normalizeQuestions(
  questions: z.infer<typeof QuestionSchema>[]
) {
  return questions.map((q, idx) => ({
    ...q,
    id: q.id || `Q-${String(idx + 1).padStart(2, '0')}`,
    priorityBand:
      q.priorityBand ||
      (q.priority === 'high' ? 'P0' : q.priority === 'medium' ? 'P1' : 'P2'),
  }));
}

export function normalizeScenarios(
  scenarios: z.infer<typeof ScenarioSchema>[]
) {
  return scenarios.map((sc, idx) => ({
    ...sc,
    id: sc.id || `SC-${idx + 1}`,
    complexity:
      sc.complexity || (idx === 0 ? 'Low' : idx === 1 ? 'Medium' : 'High'),
    scopeSummary: sc.scopeSummary || sc.tagline,
    dependencies: sc.dependencies || [],
    advantages: sc.advantages || sc.included.slice(0, 2),
    limitations: sc.limitations || sc.excluded.slice(0, 2),
    isAiSuggestion: true,
  }));
}
