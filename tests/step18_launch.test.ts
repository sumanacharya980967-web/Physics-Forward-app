import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, ChildProcess } from 'node:child_process';

interface CheckResult {
  domain: string;
  name: string;
  passed: boolean;
  detail?: string;
}

const results: CheckResult[] = [];

async function runCheck(domain: string, name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    results.push({ domain, name, passed: true });
    console.log(`[PASS] [${domain}] ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.stack || err.message : String(err);
    results.push({ domain, name, passed: false, detail: msg });
    console.error(`[FAIL] [${domain}] ${name}: ${msg}`);
  }
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 3399;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function waitForServer(baseUrl: string, timeoutMs = 25000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${baseUrl}/api/health`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${baseUrl}`);
}

function stopChild(proc: ChildProcess): Promise<void> {
  return new Promise(resolve => {
    if (!proc || proc.killed || proc.exitCode !== null) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      try {
        proc.kill('SIGKILL');
      } catch {
        // ignore
      }
      resolve();
    }, 3000);
    proc.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    proc.kill('SIGTERM');
  });
}

async function apiReq(
  baseUrl: string,
  urlPath: string,
  opts: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
) {
  const headers: Record<string, string> = { ...(opts.headers || {}) };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let bodyStr: string | undefined;
  if (opts.body !== undefined) {
    bodyStr = JSON.stringify(opts.body);
    if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: opts.method || 'GET',
    headers,
    body: bodyStr
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

function assertUtcIso(ts: unknown, label: string) {
  assert.equal(typeof ts, 'string', `${label} should be an ISO string`);
  assert.match(String(ts), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/, `${label} must be UTC ISO-8601`);
}

async function main() {
  const distServerPath = path.join(process.cwd(), 'dist', 'server.cjs');
  assert.ok(fs.existsSync(distServerPath), 'dist/server.cjs must be built before running Step 18 launch tests');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfw-step18-'));
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const adminEmail = 'launch.admin@physicsforward.in';
  const adminPassword = `LaunchAdmin#${crypto.randomBytes(6).toString('hex')}`;
  const sessionSecret = crypto.randomBytes(32).toString('hex');
  const allowedOrigin = 'https://app.physicsforward.in';

  const proc = spawn('node', [distServerPath], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      APP_ENV: 'production',
      LAUNCH_MODE: 'limited_verification',
      MAINTENANCE_MODE: 'false',
      PORT: String(port),
      PFW_DATA_DIR: tmpDir,
      WEBSITE_URL: 'https://physicsforward.in',
      ALLOWED_ORIGINS: `${allowedOrigin},https://physicsforward.in`,
      SESSION_SECRET: sessionSecret,
      CONTENT_SIGNING_SECRET: crypto.randomBytes(32).toString('hex'),
      INITIAL_ADMIN_EMAIL: adminEmail,
      INITIAL_ADMIN_PASSWORD: adminPassword,
      DISABLE_HMR: 'true'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let stderrBuf = '';
  proc.stderr?.on('data', d => {
    stderrBuf += d.toString();
  });

  try {
    await waitForServer(baseUrl);

    // 1. Production Build & Static Bundle Hygiene Checks
    await runCheck('Production Build', 'Compiled static client bundle serves cleanly and blocks server.cjs / .map / .env / data', async () => {
      const homeHtml = await apiReq(baseUrl, '/', { headers: { Accept: 'text/html' } });
      assert.equal(homeHtml.status, 200);
      assert.ok(homeHtml.text.includes('PHYSICS FORWARD'));
      assert.ok(homeHtml.text.includes('<link rel="canonical" href="https://physicsforward.in/"'));

      for (const blockedPath of ['/server.cjs', '/server.cjs.map', '/.env', '/data/database.json']) {
        const res = await apiReq(baseUrl, blockedPath);
        assert.equal(res.status, 404, `Sensitive static path ${blockedPath} must return 404`);
      }

      const assetsDir = path.join(process.cwd(), 'dist', 'assets');
      assert.ok(fs.existsSync(assetsDir), 'dist/assets directory should exist');
      const jsFiles = fs.readdirSync(assetsDir).filter(f => f.endsWith('.js'));
      assert.ok(jsFiles.length > 0, 'Client JS bundle must exist');
      for (const jf of jsFiles) {
        const content = fs.readFileSync(path.join(assetsDir, jf), 'utf8');
        assert.equal(content.includes('physics123'), false, `Client bundle ${jf} must not contain dev password`);
        assert.equal(content.includes(adminPassword), false, `Client bundle ${jf} must not contain prod admin password`);
        assert.equal(content.includes(sessionSecret), false, `Client bundle ${jf} must not contain SESSION_SECRET`);
      }
    });

    // 2. Production Health & Readiness Checks (Non-leaky)
    await runCheck('Health & Readiness', '/api/health & /api/health/ready verify all core subsystems without leaking secrets or paths', async () => {
      const health = await apiReq(baseUrl, '/api/health');
      assert.equal(health.status, 200);
      assert.equal(health.json?.status, 'ok');
      assert.equal(health.json?.environment, 'production');
      assert.equal(health.json?.launchMode, 'limited_verification');
      assert.equal(health.json?.maintenanceMode, false);
      assertUtcIso(health.json?.timestamp, 'health.timestamp');

      const ready = await apiReq(baseUrl, '/api/health/ready');
      assert.equal(ready.status, 200);
      assert.equal(ready.json?.status, 'ready');
      assert.equal(ready.json?.checks?.api?.status, 'ready');
      assert.equal(ready.json?.checks?.database?.status, 'ready');
      assert.equal(ready.json?.checks?.storage?.status, 'ready');
      assert.equal(ready.json?.checks?.auth?.persistentSessionSecret, true);
      assert.equal(ready.json?.checks?.scheduler?.status, 'ready');
      assert.equal(ready.json?.checks?.cms?.status, 'ready');
      assert.equal(ready.json?.checks?.search?.status, 'ready');
      // External services remain honestly unconfigured
      assert.equal(ready.json?.checks?.payments?.gatewayConfigured, false);
      assert.equal(ready.json?.checks?.notifications?.emailConfigured, false);
      assert.equal(ready.json?.checks?.notifications?.pushConfigured, false);
      // Zero filesystem paths or secrets leaked
      assert.equal(ready.text.includes(tmpDir), false, 'Health readiness must not expose PFW_DATA_DIR path');
      assert.equal(ready.text.includes(sessionSecret), false, 'Health readiness must not expose SESSION_SECRET');
    });

    // 3. Production Bootstrap Admin Login, Demo Switch Block & Seed Account Lockout
    let adminToken = '';
    await runCheck('Auth & Bootstrap', 'INITIAL_ADMIN_EMAIL/PASSWORD works, demo-switch blocked (403), default demo password rejected in prod', async () => {
      const demoRes = await apiReq(baseUrl, '/api/auth/demo-switch', {
        method: 'POST',
        body: { role: 'super_admin' }
      });
      assert.equal(demoRes.status, 403, 'Demo switcher must return 403 in production');

      const badSeedLogin = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { emailOrPhone: 'subrata.sir@physicsforward.in', password: 'physics123', portal: 'teacher_panel' }
      });
      assert.equal(badSeedLogin.status, 401, 'Dev default password physics123 must be locked when INITIAL_ADMIN_PASSWORD is set in production');

      const adminLogin = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { emailOrPhone: adminEmail, password: adminPassword, portal: 'admin_portal' }
      });
      assert.equal(adminLogin.status, 200, `Bootstrap admin login failed: ${adminLogin.text}`);
      assert.ok(adminLogin.json?.token);
      adminToken = adminLogin.json.token;

      const mfaChallenge = await apiReq(baseUrl, '/api/auth/admin-mfa/challenge', {
        method: 'POST',
        body: { emailOrPhone: adminEmail }
      });
      assert.equal(mfaChallenge.status, 200);
      assert.equal(mfaChallenge.json?.devOtpPreview, undefined, 'OTP preview must never be exposed in production');
    });

    // 4. CORS Policy Verification
    await runCheck('CORS & Origin Policy', 'Allowed configured origin receives CORS headers; unauthorized cross-origin rejected with 403', async () => {
      const okOriginRes = await apiReq(baseUrl, '/api/health', {
        headers: { Origin: allowedOrigin }
      });
      assert.equal(okOriginRes.status, 200);
      assert.equal(okOriginRes.headers.get('access-control-allow-origin'), allowedOrigin);

      const evilRes = await apiReq(baseUrl, '/api/health', {
        headers: { Origin: 'https://evil-phishing.example.com' }
      });
      assert.equal(evilRes.status, 403, 'Disallowed origin must be rejected when ALLOWED_ORIGINS is configured');
    });

    // 5. Legal & Policy CMS Verification + SEO Origin Verification
    await runCheck('Legal & SEO Pages', 'Privacy, Terms & Refund CMS pages load and /robots.txt + /sitemap.xml use WEBSITE_URL canonical domain', async () => {
      const bundle = await apiReq(baseUrl, '/api/cms/public');
      assert.equal(bundle.status, 200);
      const slugs = new Set((bundle.json?.pages || []).map((p: any) => p.slug));
      assert.ok(slugs.has('privacy-policy'), 'Privacy Policy CMS page must be published');
      assert.ok(slugs.has('terms'), 'Terms CMS page must be published');
      assert.ok(slugs.has('refund-policy'), 'Refund Policy CMS page must be published');

      const robots = await apiReq(baseUrl, '/robots.txt');
      assert.equal(robots.status, 200);
      assert.ok(robots.text.includes('Sitemap: https://physicsforward.in/sitemap.xml'));

      const sitemap = await apiReq(baseUrl, '/sitemap.xml');
      assert.equal(sitemap.status, 200);
      assert.ok(sitemap.text.includes('<loc>https://physicsforward.in/</loc>'));
    });

    // 6. §33 Full End-to-End Production Acceptance Flow
    const uniqueSuffix = Date.now();
    const studentPhone = `98${String(uniqueSuffix).slice(-8)}`;
    const studentPass = 'LaunchStudent#2026';
    let studentToken = '';
    let teacherToken = '';
    let createdCourseId = '';
    let createdBatchId = '';
    let createdAssignmentId = '';
    let createdExamId = '';
    let createdDraftSlug = `step18-hidden-draft-${uniqueSuffix}`;
    let createdPublicPageId = '';

    await runCheck('§33 Guest → Register → Login → Enroll → Learn → Mobile Sync', 'Full student cross-platform flow works against single central production API', async () => {
      // Guest views public website CMS, programs & courses
      const pubProgs = await apiReq(baseUrl, '/api/programs');
      assert.equal(pubProgs.status, 200);
      assert.ok(Array.isArray(pubProgs.json) && pubProgs.json.length > 0);
      const validProgramId = pubProgs.json[0].id;

      // Register new student on Website
      const regRes = await apiReq(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Aritra Launch Student',
          phone: studentPhone,
          email: `aritra.${uniqueSuffix}@physicsforward.in`,
          password: studentPass,
          boardId: 'board-wbbse',
          classId: 'class-10',
          mediumId: 'med-bn',
          portal: 'student_web'
        }
      });
      assert.equal(regRes.status, 200, `Student registration failed: ${regRes.text}`);
      studentToken = regRes.json.token;

      // Login on Mobile App with same unified credentials
      const mobileLogin = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: {
          emailOrPhone: studentPhone,
          password: studentPass,
          portal: 'student_mobile'
        }
      });
      assert.equal(mobileLogin.status, 200);
      const mobileToken = mobileLogin.json.token;

      // Admin creates a free launch verification course + batch so checkout/enrollment activates immediately
      const launchCourseTitle = `Step 18 Launch Physics Course ${uniqueSuffix}`;
      const crsRes = await apiReq(baseUrl, '/api/courses', {
        method: 'POST',
        token: adminToken,
        body: {
          title: launchCourseTitle,
          titleBn: 'স্টেপ ১৮ লঞ্চ পদার্থবিজ্ঞান কোর্স',
          programId: validProgramId,
          boardId: 'board-wbbse',
          classId: 'class-10',
          mediumId: 'med-bn',
          price: 0,
          isFree: true,
          published: true,
          publicationStatus: 'published'
        }
      });
      assert.equal(crsRes.status, 200, `Admin course creation failed: ${crsRes.text}`);
      const createdCourse = (Array.isArray(crsRes.json) ? crsRes.json : []).find((c: any) => c.title === launchCourseTitle);
      assert.ok(createdCourse?.id, 'Created course ID should be returned');
      createdCourseId = createdCourse.id;

      const launchBatchName = `Step 18 Launch Batch ${uniqueSuffix}`;
      const batchRes = await apiReq(baseUrl, '/api/batches', {
        method: 'POST',
        token: adminToken,
        body: {
          name: launchBatchName,
          nameBn: 'স্টেপ ১৮ লঞ্চ ব্যাচ',
          courseId: createdCourseId,
          programId: validProgramId,
          teacherId: 'user-teacher-subrata',
          capacity: 50,
          enrollmentOpen: true,
          workflowStatus: 'published'
        }
      });
      assert.equal(batchRes.status, 200, `Admin batch creation failed: ${batchRes.text}`);
      const createdBatch = (Array.isArray(batchRes.json) ? batchRes.json : []).find((b: any) => b.name === launchBatchName);
      assert.ok(createdBatch?.id, 'Created batch ID should be returned');
      createdBatchId = createdBatch.id;

      // Student enrolls via checkout API
      const enrollRes = await apiReq(baseUrl, '/api/orders/checkout', {
        method: 'POST',
        token: studentToken,
        body: {
          courseId: createdCourseId,
          batchId: createdBatchId,
          paymentMethod: 'free',
          portal: 'student_web'
        }
      });
      assert.equal(enrollRes.status, 200, `Free enrollment failed: ${enrollRes.text}`);
      assert.equal(enrollRes.json?.requiresVerification, false);
      assert.equal(enrollRes.json?.order?.orderStatus, 'paid');

      // Student learns on Website & records progress event
      const progSave = await apiReq(baseUrl, '/api/progress', {
        method: 'POST',
        token: studentToken,
        body: {
          lessonId: 'les-m-1',
          courseId: createdCourseId,
          action: 'complete',
          completed: true,
          platform: 'web'
        }
      });
      assert.equal(progSave.status, 200, `Progress save failed: ${progSave.text}`);

      // Mobile app fetches same account progress & sees synced completion + enrolled course
      const mobileDash = await apiReq(baseUrl, '/api/progress', { token: mobileToken });
      assert.equal(mobileDash.status, 200, `Mobile progress fetch failed: ${mobileDash.text}`);
      assert.ok(
        Array.isArray(mobileDash.json?.completedLessonIds) &&
          mobileDash.json.completedLessonIds.includes('les-m-1'),
        'Website learning progress must sync to Mobile App'
      );
    });

    await runCheck('§33 Teacher Panel → Assignment, Exam & Result + Admin CMS & Course Propagation', 'Teacher & Admin actions propagate across central API', async () => {
      // Admin rotates Teacher password via POST /api/teachers (since prod bootstrap locked dev default password) and assigns Step 18 course/batch
      const teacherPass = 'LaunchTeacher#2026';
      const setPassRes = await apiReq(baseUrl, '/api/teachers', {
        method: 'POST',
        token: adminToken,
        body: {
          id: 'user-teacher-subrata',
          name: 'Subrata Acharya, M.Sc. (Physics)',
          password: teacherPass,
          assignedCourseIds: ['course-10-madhyamik', 'course-11-core', createdCourseId],
          assignedBatchIds: ['batch-madhyamik-2026', 'batch-hs-11-core', createdBatchId]
        }
      });
      assert.equal(setPassRes.status, 200, `Teacher password set failed: ${setPassRes.text}`);

      const tLogin = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { emailOrPhone: 'subrata.sir@physicsforward.in', password: teacherPass, portal: 'teacher_panel' }
      });
      assert.equal(tLogin.status, 200, `Teacher login failed: ${tLogin.text}`);
      teacherToken = tLogin.json.token;

      // Teacher creates an Assignment for the launch batch
      const asgTitle = `Step 18 Ray Optics Problem Set ${uniqueSuffix}`;
      const asgRes = await apiReq(baseUrl, '/api/assignments', {
        method: 'POST',
        token: teacherToken,
        body: {
          title: asgTitle,
          titleBn: 'আলোকবিজ্ঞান সমস্যা সেট',
          courseId: createdCourseId,
          batchId: createdBatchId,
          subject: 'Physics',
          maxMarks: 20,
          dueDate: new Date(Date.now() + 86400000 * 3).toISOString(),
          lifecycleStatus: 'published'
        }
      });
      assert.equal(asgRes.status, 200, `Teacher assignment failed: ${asgRes.text}`);
      const createdAsg = (Array.isArray(asgRes.json) ? asgRes.json : []).find((a: any) => a.title === asgTitle);
      assert.ok(createdAsg?.id, 'Created assignment ID should be returned');
      createdAssignmentId = createdAsg.id;

      // Teacher creates & publishes an Exam for the launch batch
      const exTitle = `Step 18 Launch Verification Quiz ${uniqueSuffix}`;
      const exRes = await apiReq(baseUrl, '/api/exams', {
        method: 'POST',
        token: teacherToken,
        body: {
          title: exTitle,
          titleBn: 'স্টেপ ১৮ কুইজ',
          courseId: createdCourseId,
          batchId: createdBatchId,
          subject: 'Physics',
          durationMinutes: 15,
          totalMarks: 5,
          published: true,
          status: 'active',
          publicationStatus: 'published',
          resultReleaseMode: 'immediate',
          questions: [
            {
              id: `q-l18-${uniqueSuffix}`,
              type: 'mcq',
              questionText: 'What is the SI unit of focal power of a lens?',
              options: [
                { id: 'a', text: 'Dioptre' },
                { id: 'b', text: 'Watt' },
                { id: 'c', text: 'Tesla' },
                { id: 'd', text: 'Joule' }
              ],
              correctOptionId: 'a',
              marks: 5,
              negativeMarks: 0,
              topic: 'Optics',
              difficulty: 'easy'
            }
          ]
        }
      });
      assert.equal(exRes.status, 200, `Teacher exam failed: ${exRes.text}`);
      const createdEx = (Array.isArray(exRes.json) ? exRes.json : []).find((e: any) => e.title === exTitle);
      assert.ok(createdEx?.id, 'Created exam ID should be returned');
      createdExamId = createdEx.id;

      // Student starts & submits Exam, checks result
      const startEx = await apiReq(baseUrl, `/api/exams/${createdExamId}/start`, {
        method: 'POST',
        token: studentToken
      });
      assert.equal(startEx.status, 200, `Student exam start failed: ${startEx.text}`);
      const subEx = await apiReq(baseUrl, '/api/exams/submit', {
        method: 'POST',
        token: studentToken,
        body: {
          examId: createdExamId,
          sessionId: startEx.json.session.id,
          answers: { [`q-l18-${uniqueSuffix}`]: 'a' }
        }
      });
      assert.equal(subEx.status, 200, `Student exam submit failed: ${subEx.text}`);
      assert.equal(subEx.json?.attempt?.score, 5);

      // Admin updates CMS page & creates draft CMS page (verify draft excluded from public & search)
      const draftPage = await apiReq(baseUrl, '/api/admin/cms/pages', {
        method: 'POST',
        token: adminToken,
        body: {
          title: 'Internal Draft Launch Notes',
          slug: createdDraftSlug,
          routePath: `/p/${createdDraftSlug}`,
          pageType: 'custom',
          status: 'draft',
          blocks: [{ id: 'b1', type: 'text', visible: true, order: 1, body: 'Top secret unreleased CMS draft.' }]
        }
      });
      assert.ok(draftPage.status === 200 || draftPage.status === 201, `Draft CMS page failed: ${draftPage.text}`);

      const pubPage = await apiReq(baseUrl, '/api/admin/cms/pages', {
        method: 'POST',
        token: adminToken,
        body: {
          title: 'Step 18 Launch Notice',
          slug: `step18-notice-${uniqueSuffix}`,
          routePath: `/p/step18-notice-${uniqueSuffix}`,
          pageType: 'custom',
          status: 'published',
          blocks: [{ id: 'b2', type: 'text', visible: true, order: 1, body: 'Welcome to PHYSICS FORWARD Production Launch.' }]
        }
      });
      assert.ok(pubPage.status === 200 || pubPage.status === 201, `Published CMS page failed: ${pubPage.text}`);
      createdPublicPageId = pubPage.json.page.id;

      // Verify Search excludes draft CMS page & includes published CMS page & course
      const searchDraft = await apiReq(baseUrl, `/api/student/search?q=${encodeURIComponent('Internal Draft Launch Notes')}`, {
        token: studentToken
      });
      assert.equal(searchDraft.status, 200);
      assert.equal((searchDraft.json?.pages || []).length, 0, 'Draft CMS pages must never appear in student/public search');

      const searchPub = await apiReq(baseUrl, `/api/student/search?q=${encodeURIComponent('Step 18 Launch')}`, {
        token: studentToken
      });
      assert.equal(searchPub.status, 200);
      assert.ok((searchPub.json?.courses || []).some((c: any) => c.id === createdCourseId));
      assert.ok((searchPub.json?.pages || []).some((p: any) => p.id === createdPublicPageId));

      // Verify teacher assignment is visible in student course view
      const stAssignments = await apiReq(baseUrl, '/api/assignments', { token: studentToken });
      assert.equal(stAssignments.status, 200);
      assert.ok((stAssignments.json || []).some((a: any) => a.id === createdAssignmentId));
    });

    // 7. Maintenance Mode Pause & Recovery + System Integrity Check
    await runCheck('Maintenance Mode & Integrity', 'Admin maintenance mode pauses public mutations (503) while keeping Admin & Health active, and system integrity passes', async () => {
      const enableMaint = await apiReq(baseUrl, '/api/settings', {
        method: 'POST',
        token: adminToken,
        body: { maintenanceMode: true }
      });
      assert.equal(enableMaint.status, 200);

      const healthMaint = await apiReq(baseUrl, '/api/health');
      assert.equal(healthMaint.status, 200);
      assert.equal(healthMaint.json?.status, 'maintenance');
      assert.equal(healthMaint.json?.maintenanceMode, true);

      const pausedSignup = await apiReq(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: { name: 'Blocked', phone: '9000011122', password: 'password123' }
      });
      assert.equal(pausedSignup.status, 503, 'Signups must return 503 during maintenance mode');

      // Admin can still disable maintenance mode cleanly
      const disableMaint = await apiReq(baseUrl, '/api/settings', {
        method: 'POST',
        token: adminToken,
        body: { maintenanceMode: false }
      });
      assert.equal(disableMaint.status, 200);

      const integrity = await apiReq(baseUrl, '/api/system/integrity', { token: adminToken });
      assert.equal(integrity.status, 200);
      assert.equal(integrity.json?.healthy, true, `Integrity anomalies: ${JSON.stringify(integrity.json?.anomalies)}`);
    });
  } finally {
    await stopChild(proc);
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup failure
    }
  }

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  console.log(`\nSTEP 18 PRODUCTION LAUNCH SUITE: ${passed}/${results.length} passed, ${failed} failed.`);
  if (stderrBuf.trim()) {
    console.log('Server stderr output:\n' + stderrBuf.trim());
  }
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
