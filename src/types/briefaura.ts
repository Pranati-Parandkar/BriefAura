export type RequirementCategory =
  | 'confirmed'
  | 'inferred'
  | 'missing'
  | 'conflicting';

export type PriorityLevel = 'high' | 'medium' | 'low';

export type QuestionPriorityBand = 'P0' | 'P1' | 'P2';

export type ConfirmationStatus = 'pending' | 'confirmed' | 'rejected';

export type RequirementOrigin =
  | 'ai_extracted'
  | 'human_added'
  | 'human_edited'
  | 'answer_derived';

export interface RequirementItem {
  id: string;
  category: RequirementCategory;
  title: string;
  description: string;
  evidence: string; // Original client quotation
  explanation?: string; // Why classified this way
  priority: PriorityLevel;
  confirmationStatus?: ConfirmationStatus;
  vagueTerms?: string[];
  contradictionWith?: string[];
  origin?: RequirementOrigin;
  resolved?: boolean;
  resolutionNote?: string;
  updatedAt?: string;
}

export interface IntentNode {
  id: string;
  label: string;
  kind: 'statement' | 'goal' | 'feature' | 'confirmation' | 'technical' | 'constraint' | 'risk';
  summary: string;
  details: string;
  column: number; // 0: Original Statement, 1: Business Goal, 2: Proposed Feature, 3: Needs Confirmation
}

export interface IntentEdge {
  from: string;
  to: string;
  label?: string;
}

export interface IntentDiscovery {
  coreProblem: string;
  targetAudience: string;
  primaryObjectives: string[];
  expectedOutcomes: string[];
  possibleFunctionalities: string[];
  unconfirmedAssumptions: string[];
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  context: string;
  priority: PriorityLevel;
  priorityBand?: QuestionPriorityBand;
  relatedArea: string;
  options: string[];
  answer?: string;
  answeredAt?: string;
  linkedRequirementIds?: string[];
}

export interface ScenarioOption {
  id: string;
  name: string;
  tagline: string;
  scopeSummary?: string;
  complexity?: 'Low' | 'Medium' | 'High';
  timeline: string;
  teamProfile: string;
  budgetBand: string;
  included: string[];
  excluded: string[];
  dependencies?: string[];
  advantages?: string[];
  limitations?: string[];
  tradeoffs: string;
  risks: string[];
  recommendedFor: string;
  isAiSuggestion?: boolean;
}

export type AlignmentMismatchType =
  | 'matching'
  | 'missing_feature'
  | 'technical_misunderstanding'
  | 'scope_mismatch'
  | 'integration_gap'
  | 'unresolved_decision';

export interface AlignmentItem {
  id: string;
  topic: string;
  mismatchType?: AlignmentMismatchType;
  clientExpectation: string;
  developerInterpretation: string;
  gapRisk: PriorityLevel;
  frictionReason: string;
  agreedResolution: string;
  status: 'aligned' | 'needs_review' | 'conflict';
}

export interface MilestoneItem {
  phase: string;
  duration: string;
  deliverables: string[];
}

export interface Blueprint {
  projectTitle: string;
  executiveSummary: string;
  problemStatement: string;
  targetUsers: string[];
  objectives: string[];
  scopeIn: string[];
  scopeOut: string[];
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  constraintsAndDependencies?: string[];
  userFlows: string[];
  architectureNotes: string;
  suggestedStack: string[];
  milestones: MilestoneItem[];
  risksAndMitigations: { risk: string; mitigation: string }[];
  acceptanceCriteria: string[];
  unresolvedQuestions?: string[];
  approvedRequirementIds?: string[];
  selectedScenarioName?: string;
  updatedAt: string;
}

export interface RevisionEntry {
  id: string;
  timestamp: string;
  actor: 'human' | 'ai';
  module: string;
  summary: string;
  targetId?: string;
}

export interface UploadedDocument {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'text' | 'binary';
  textContent?: string;
  base64Data?: string;
}

export interface AuthUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface BriefProject {
  id: string;
  ownerId?: string;
  title: string;
  rawDescription: string;
  clientName?: string;
  targetDomain?: string;
  status: 'draft' | 'analyzed' | 'clarifying' | 'blueprint_ready';
  workflowStep?: string;
  documents: UploadedDocument[];
  executiveTakeaway: string;
  requirements: RequirementItem[];
  intentDiscovery?: IntentDiscovery;
  intentNodes: IntentNode[];
  intentEdges: IntentEdge[];
  questions: ClarificationQuestion[];
  scenarios: ScenarioOption[];
  selectedScenarioId?: string;
  alignment: AlignmentItem[];
  blueprint: Blueprint | null;
  revisionHistory?: RevisionEntry[];
  createdAt: string;
  updatedAt: string;
}

export type AppView =
  | 'home'
  | 'dashboard'
  | 'new-project'
  | 'detective'
  | 'intent-map'
  | 'interview'
  | 'what-if'
  | 'alignment'
  | 'blueprint'
  | 'history'
  | 'settings';

export type StorageMode = 'local-server' | 'fastapi-mongo';

export interface BackendSettings {
  storageMode: StorageMode;
  fastApiBaseUrl: string;
  defaultAuthor: string;
  includeEvidenceInPdf: boolean;
}
