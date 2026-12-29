import {
  AlignmentItem,
  Blueprint,
  ClarificationQuestion,
  IntentDiscovery,
  IntentEdge,
  IntentNode,
  RequirementItem,
  ScenarioOption,
  UploadedDocument,
} from '../types/briefaura';

export interface AnalyzeResponse {
  suggestedTitle: string;
  executiveTakeaway: string;
  intentDiscovery?: IntentDiscovery;
  requirements: RequirementItem[];
  intentNodes: IntentNode[];
  intentEdges: IntentEdge[];
  questions: ClarificationQuestion[];
  scenarios: ScenarioOption[];
  alignment: AlignmentItem[];
}

const AI_REQUEST_TIMEOUT_MS = 90_000;

async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BriefAura',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(AI_REQUEST_TIMEOUT_MS),
    });
  } catch (err: any) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new Error(
        'The AI request timed out. Please try again with a slightly shorter brief or retry in a moment.'
      );
    }
    throw new Error(
      'Unable to reach the server. Please check your connection and try again.'
    );
  }
  let payload: any = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    throw new Error(
      payload?.error ||
        (typeof payload?.detail === 'string' ? payload.detail : '') ||
        `Request failed with status ${res.status}. Please try again.`
    );
  }
  if (payload === null) {
    throw new Error('Server returned an unexpected empty response.');
  }
  return payload as T;
}

export function extractDocxText(params: {
  fileName: string;
  base64Data: string;
}): Promise<{ fileName: string; textContent: string }> {
  return postJson('/api/extract-docx', params);
}

export function analyzeProjectIdea(params: {
  title: string;
  rawDescription: string;
  targetDomain?: string;
  clientName?: string;
  documents: UploadedDocument[];
}): Promise<AnalyzeResponse> {
  return postJson<AnalyzeResponse>('/api/brief/analyze', params);
}

export function runSmartInterview(params: {
  title: string;
  rawDescription: string;
  requirements: RequirementItem[];
  questions: ClarificationQuestion[];
  mode: 'integrate' | 'followup';
}): Promise<{
  summaryNote: string;
  updatedRequirements: RequirementItem[];
  newQuestions: ClarificationQuestion[];
}> {
  return postJson('/api/brief/interview', params);
}

export function regenerateScenarios(params: {
  title: string;
  rawDescription: string;
  requirements: RequirementItem[];
  customConstraint?: string;
}): Promise<{ scenarios: ScenarioOption[] }> {
  return postJson('/api/brief/scenarios', params);
}

export function runAlignmentCheck(params: {
  title: string;
  rawDescription: string;
  requirements: RequirementItem[];
  questions: ClarificationQuestion[];
}): Promise<{ alignment: AlignmentItem[] }> {
  return postJson('/api/brief/alignment', params);
}

export function generateProjectBlueprint(params: {
  title: string;
  rawDescription: string;
  requirements: RequirementItem[];
  questions: ClarificationQuestion[];
  selectedScenario?: ScenarioOption;
  alignment: AlignmentItem[];
  sectionToRegenerate?: string;
  existingBlueprint?: Blueprint | null;
}): Promise<Blueprint> {
  return postJson<Blueprint>('/api/brief/blueprint', params);
}
