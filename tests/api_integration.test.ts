import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://127.0.0.1:3000';
const DATA_DIR = path.resolve(process.cwd(), 'data');

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  PASS  ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  FAIL  ${name}: ${err?.message || err}`);
    failed++;
  }
}

function extractCookiePair(res: Response): string {
  const raw = res.headers.get('set-cookie') || '';
  const first = raw.split(';')[0];
  return first;
}

const csrf = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'BriefAura',
};

const stamp = Date.now();
const userAEmail = `audit_a_${stamp}@example.com`;
const userAName = `audit_a_${stamp}`;
const userBEmail = `audit_b_${stamp}@example.com`;
const userBName = `audit_b_${stamp}`;
const strongPw = `Cedar!Harbor#${stamp}`;
const projAId = `proj-audit-a-${stamp}`;

let cookieA = '';
let cookieB = '';
let userAId = '';
let userBId = '';

async function run() {
  console.log('--- BriefAura Live API & Security Integration Tests ---');

  await test('Health endpoint responds and sets security headers', async () => {
    const res = await fetch(`${BASE}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    const body = await res.json();
    assert.equal(body.ok, true);
  });

  await test('Unauthenticated access to protected routes returns 401', async () => {
    for (const [method, url] of [
      ['GET', '/api/projects'],
      ['GET', '/api/auth/me'],
      ['POST', '/api/projects'],
      ['POST', '/api/brief/analyze'],
      ['PATCH', '/api/requirements/REQ-001'],
      ['POST', '/api/extract-docx'],
    ]) {
      const res = await fetch(`${BASE}${url}`, {
        method,
        headers: csrf,
        body: method === 'GET' ? undefined : JSON.stringify({}),
      });
      assert.equal(res.status, 401, `${method} ${url} should return 401, got ${res.status}`);
    }
  });

  await test('Malformed cookie header returns 401 (no crash)', async () => {
    const res = await fetch(`${BASE}/api/auth/me`, {
      headers: { Cookie: 'briefaura_session=%E0%A4%A' },
    });
    assert.equal(res.status, 401);
  });

  await test('Strict CSRF origin check blocks lookalike subdomain host', async () => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-127.0.0.1.attacker.com',
      },
      body: JSON.stringify({ identifier: 'x', password: 'y' }),
    });
    assert.equal(res.status, 403);
  });

  await test('Register validation rejects weak, mismatched, and compromised passwords', async () => {
    const rWeak = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: csrf,
      body: JSON.stringify({ fullName: 'Test', username: 'u_weak', email: 'w@example.com', password: 'weak', confirmPassword: 'weak' }),
    });
    assert.equal(rWeak.status, 400);

    const rMismatch = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: csrf,
      body: JSON.stringify({ fullName: 'Test', username: 'u_mis', email: 'm@example.com', password: strongPw, confirmPassword: `${strongPw}!` }),
    });
    assert.equal(rMismatch.status, 400);

    const rBreach = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: csrf,
      body: JSON.stringify({ fullName: 'Test', username: 'u_br', email: 'b@example.com', password: 'PASSWORD123!', confirmPassword: 'PASSWORD123!' }),
    });
    assert.equal(rBreach.status, 400);
  });

  await test('Register User A & User B with secure HttpOnly cookie flags', async () => {
    const resA = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: csrf,
      body: JSON.stringify({
        fullName: 'Audit User',
        username: userAName,
        email: userAEmail,
        password: strongPw,
        confirmPassword: strongPw,
      }),
    });
    assert.equal(resA.status, 201);
    const setCookie = resA.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('HttpOnly'), 'Cookie must be HttpOnly');
    assert.ok(setCookie.includes('Secure'), 'Cookie must be Secure');
    assert.ok(setCookie.includes('SameSite=None'), 'Cookie must be SameSite=None');
    assert.ok(setCookie.includes('Partitioned'), 'Cookie must be Partitioned');
    cookieA = extractCookiePair(resA);
    userAId = (await resA.json()).user.id;

    // Duplicate case-insensitive username & email rejected
    const resDupUser = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: csrf,
      body: JSON.stringify({
        fullName: 'Other Name',
        username: userAName.toUpperCase(),
        email: `other_${stamp}@example.com`,
        password: strongPw,
        confirmPassword: strongPw,
      }),
    });
    assert.equal(resDupUser.status, 409);

    const resDupEmail = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: csrf,
      body: JSON.stringify({
        fullName: 'Other Name',
        username: `other_${stamp}`,
        email: userAEmail.toUpperCase(),
        password: strongPw,
        confirmPassword: strongPw,
      }),
    });
    assert.equal(resDupEmail.status, 409);

    // Identical full name with unique username/email succeeds
    const resB = await fetch(`${BASE}/api/auth/register`, {
      method: 'POST',
      headers: csrf,
      body: JSON.stringify({
        fullName: 'Audit User',
        username: userBName,
        email: userBEmail,
        password: strongPw,
        confirmPassword: strongPw,
      }),
    });
    assert.equal(resB.status, 201);
    cookieB = extractCookiePair(resB);
    userBId = (await resB.json()).user.id;
  });

  await test('Private workspace CRUD & strict cross-user isolation', async () => {
    const createRes = await fetch(`${BASE}/api/projects`, {
      method: 'POST',
      headers: { ...csrf, Cookie: cookieA },
      body: JSON.stringify({
        id: projAId,
        title: 'User A Private Brief',
        rawDescription: 'Secret client idea',
        requirements: [
          {
            id: 'REQ-AUDIT-1',
            category: 'inferred',
            title: 'Audit req',
            description: 'Desc',
            evidence: 'Quote',
            priority: 'high',
            confirmationStatus: 'pending',
          },
        ],
        questions: [],
        scenarios: [],
        alignment: [],
        intentNodes: [],
        intentEdges: [],
        documents: [],
        blueprint: null,
      }),
    });
    assert.equal(createRes.status, 201);

    const listB = await (
      await fetch(`${BASE}/api/projects`, { headers: { Cookie: cookieB } })
    ).json();
    assert.equal(listB.some((p: any) => p.id === projAId), false, 'User B must NOT see User A project');

    const getB = await fetch(`${BASE}/api/projects/${projAId}`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(getB.status, 404);

    const putB = await fetch(`${BASE}/api/projects/${projAId}`, {
      method: 'PUT',
      headers: { ...csrf, Cookie: cookieB },
      body: JSON.stringify({ title: 'Hacked' }),
    });
    assert.equal(putB.status, 403);

    const delB = await fetch(`${BASE}/api/projects/${projAId}`, {
      method: 'DELETE',
      headers: { ...csrf, Cookie: cookieB },
    });
    assert.equal(delB.status, 403);

    const scenB = await fetch(`${BASE}/api/projects/${projAId}/scenarios`, {
      method: 'POST',
      headers: { ...csrf, Cookie: cookieB },
      body: JSON.stringify({ rawDescription: 'Cross-user probe' }),
    });
    assert.equal(scenB.status, 403);

    // Invalid extra field rejected on PATCH requirement
    const badPatch = await fetch(`${BASE}/api/requirements/REQ-AUDIT-1`, {
      method: 'PATCH',
      headers: { ...csrf, Cookie: cookieA },
      body: JSON.stringify({ title: 'Ok', ownerId: 'spoof' }),
    });
    assert.equal(badPatch.status, 400);

    // Valid patch succeeds for owner
    const goodPatch = await fetch(`${BASE}/api/requirements/REQ-AUDIT-1`, {
      method: 'PATCH',
      headers: { ...csrf, Cookie: cookieA },
      body: JSON.stringify({ confirmationStatus: 'confirmed' }),
    });
    assert.equal(goodPatch.status, 200);
  });

  await test('DOCX upload rejects invalid non-ZIP signature', async () => {
    const fakeBase64 = Buffer.from('NOT_A_DOCX_FILE').toString('base64');
    const res = await fetch(`${BASE}/api/extract-docx`, {
      method: 'POST',
      headers: { ...csrf, Cookie: cookieA },
      body: JSON.stringify({ fileName: 'fake.docx', base64Data: fakeBase64 }),
    });
    assert.equal(res.status, 400);
  });

  await test('Login, invalid password, logout revokes session, reset token validation', async () => {
    const badLogin = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: csrf,
      body: JSON.stringify({ identifier: userAName, password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    const badReset = await fetch(`${BASE}/api/auth/reset-password`, {
      method: 'POST',
      headers: csrf,
      body: JSON.stringify({ token: 'nonexistent-token-12345', newPassword: strongPw }),
    });
    assert.equal(badReset.status, 400);

    const logoutRes = await fetch(`${BASE}/api/auth/logout`, {
      method: 'POST',
      headers: { ...csrf, Cookie: cookieA },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await fetch(`${BASE}/api/auth/me`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(afterLogout.status, 401);
  });

  // Clean up test records from data/*.json
  for (const [file, filter] of [
    ['projects.json', (p: any) => p.id !== projAId],
    ['users.json', (u: any) => u.id !== userAId && u.id !== userBId],
    ['sessions.json', (s: any) => s.userId !== userAId && s.userId !== userBId],
  ] as const) {
    const full = path.join(DATA_DIR, file);
    if (fs.existsSync(full)) {
      const items = JSON.parse(fs.readFileSync(full, 'utf-8'));
      if (Array.isArray(items)) {
        fs.writeFileSync(full, JSON.stringify(items.filter(filter), null, 2), 'utf-8');
      }
    }
  }

  console.log(`API integration summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

run();
