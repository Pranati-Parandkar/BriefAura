import { AuthUser, BackendSettings, BriefProject } from '../types/briefaura';

const SETTINGS_KEY = 'briefaura_settings_v1';

export const DEFAULT_SETTINGS: BackendSettings = {
  storageMode: 'local-server',
  fastApiBaseUrl: '',
  defaultAuthor: 'BriefAura Studio',
  includeEvidenceInPdf: true,
};

export function loadSettings(): BackendSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: BackendSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function getBaseUrl(settings: BackendSettings): string {
  if (settings.storageMode === 'fastapi-mongo' && settings.fastApiBaseUrl.trim()) {
    return settings.fastApiBaseUrl.trim().replace(/\/+$/, '');
  }
  return '';
}

const CSRF_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'BriefAura',
};

function readApiError(data: any, fallback: string): string {
  if (typeof data?.error === 'string' && data.error.trim()) return data.error;
  if (typeof data?.detail === 'string' && data.detail.trim()) return data.detail;
  return fallback;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.user || null;
  } catch {
    return null;
  }
}

export async function registerUser(input: {
  fullName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<{ user: AuthUser; verificationNote?: string }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADERS,
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(readApiError(data, 'Registration failed.'));
  return data;
}

export async function loginUser(input: {
  identifier: string;
  password: string;
}): Promise<{ user: AuthUser }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADERS,
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(readApiError(data, 'Login failed.'));
  return data;
}

export async function logoutUser(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADERS,
  });
}

export async function requestPasswordReset(email: string): Promise<string> {
  const res = await fetch('/api/auth/forgot-password', {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADERS,
    body: JSON.stringify({ email }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(readApiError(data, 'Request failed.'));
  return data?.message || 'Reset instructions queued.';
}

export async function resetUserPassword(token: string, newPassword: string): Promise<void> {
  const res = await fetch('/api/auth/reset-password', {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADERS,
    body: JSON.stringify({ token, newPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(readApiError(data, 'Password reset failed.'));
}

export interface ProjectRepository {
  list(): Promise<BriefProject[]>;
  save(project: BriefProject): Promise<BriefProject>;
  remove(id: string): Promise<void>;
  healthCheck(): Promise<{
    ok: boolean;
    service: string;
    projectsCount?: number;
    groqConfigured?: boolean;
    groqModel?: string;
    mongoConfigured?: boolean;
  }>;
}

export function createProjectRepository(settings: BackendSettings): ProjectRepository {
  const baseUrl = getBaseUrl(settings);

  return {
    async list(): Promise<BriefProject[]> {
      const res = await fetch(`${baseUrl}/api/projects`, {
        credentials: 'include',
      });
      if (!res.ok) return [];
      const data: BriefProject[] = await res.json();
      return Array.isArray(data) ? data : [];
    },

    async save(project: BriefProject): Promise<BriefProject> {
      const updated: BriefProject = {
        ...project,
        updatedAt: new Date().toISOString(),
        createdAt: project.createdAt || new Date().toISOString(),
      };
      const res = await fetch(`${baseUrl}/api/projects`, {
        method: 'POST',
        credentials: 'include',
        headers: CSRF_HEADERS,
        body: JSON.stringify(updated),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(readApiError(err, 'Failed to save project.'));
      }
      return res.json();
    },

    async remove(id: string): Promise<void> {
      const res = await fetch(`${baseUrl}/api/projects/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: CSRF_HEADERS,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(readApiError(err, 'Failed to delete project.'));
      }
    },

    async healthCheck() {
      const res = await fetch(`${baseUrl}/api/health`, { credentials: 'include' });
      if (!res.ok) throw new Error(`Health check failed (HTTP ${res.status})`);
      return res.json();
    },
  };
}

export function clearLocalCache(): void {
  localStorage.removeItem('briefaura_projects_v1');
}
