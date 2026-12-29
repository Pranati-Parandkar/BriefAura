import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
export const SESSION_COOKIE_NAME = 'briefaura_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const COMPROMISED_PASSWORDS_LOWER = new Set([
  'password123!',
  'password1234!',
  'qwerty123456!',
  'admin123456!',
  'welcome1234!',
  'letmein12345!',
  'iloveyou123!',
  '1234567890aa!',
  'p@ssw0rd1234',
  'p@ssword1234!',
  'briefaura123!',
  'changeme123!',
  'football123!',
  'sunshine123!',
  'monkey123456!',
]);

export interface StoredUser {
  id: string;
  fullName: string;
  username: string;
  usernameLower: string;
  email: string;
  emailLower: string;
  passwordHash: string; // salt:scryptHex
  emailVerified: boolean;
  verifyTokenHash?: string;
  resetTokenHash?: string;
  resetExpiresAt?: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
}

interface SessionRecord {
  tokenHash: string;
  userId: string;
  expiresAt: string;
}

function ensureAuthFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
  if (!fs.existsSync(SESSIONS_FILE)) {
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
}

export function readUsers(): StoredUser[] {
  ensureAuthFiles();
  try {
    const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJsonAtomic(filePath: string, data: unknown) {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function writeUsers(users: StoredUser[]) {
  ensureAuthFiles();
  writeJsonAtomic(USERS_FILE, users);
}

function readSessions(): SessionRecord[] {
  ensureAuthFiles();
  try {
    const parsed = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSessions(sessions: SessionRecord[]) {
  ensureAuthFiles();
  writeJsonAtomic(SESSIONS_FILE, sessions);
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(stored: string, plain: string): boolean {
  if (!stored || !plain) return false;
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const actual = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function validatePasswordStrength(password: string): { ok: boolean; message: string } {
  if (typeof password !== 'string' || password.length < 12) {
    return { ok: false, message: 'Password must be at least 12 characters long.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { ok: false, message: 'Include at least one uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { ok: false, message: 'Include at least one lowercase letter.' };
  }
  if (!/\d/.test(password)) {
    return { ok: false, message: 'Include at least one number.' };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { ok: false, message: 'Include at least one special character.' };
  }
  if (COMPROMISED_PASSWORDS_LOWER.has(password.toLowerCase())) {
    return {
      ok: false,
      message: 'This password appears on common breach lists. Choose a unique passphrase.',
    };
  }
  return { ok: true, message: 'Strong password.' };
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
  };
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function setSessionCookie(res: Response, rawToken: string) {
  const cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
  res.setHeader('Set-Cookie', cookie);
}

export function clearSessionCookie(res: Response) {
  const cookie = `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
  res.setHeader('Set-Cookie', cookie);
}

export function createSession(userId: string): string {
  const rawToken = generateOpaqueToken();
  const sessions = readSessions().filter(
    (s) => new Date(s.expiresAt).getTime() > Date.now()
  );
  sessions.push({
    tokenHash: hashToken(rawToken),
    userId,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
  });
  writeSessions(sessions);
  return rawToken;
}

export function deleteSessionByCookie(cookieHeader: string | undefined) {
  const token = parseCookies(cookieHeader)[SESSION_COOKIE_NAME];
  if (!token) return;
  const targetHash = hashToken(token);
  const filtered = readSessions().filter((s) => s.tokenHash !== targetHash);
  writeSessions(filtered);
}

export function revokeAllUserSessions(userId: string) {
  const filtered = readSessions().filter((s) => s.userId !== userId);
  writeSessions(filtered);
}

export function getUserFromRequest(req: Request): PublicUser | null {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME];
  if (!token) return null;
  const tokenHash = hashToken(token);
  const session = readSessions().find(
    (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > Date.now()
  );
  if (!session) return null;
  const user = readUsers().find((u) => u.id === session.userId);
  return user ? toPublicUser(user) : null;
}

/** Express middleware verifying authenticated cookie session */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = getUserFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  (req as any).user = user;
  next();
}
