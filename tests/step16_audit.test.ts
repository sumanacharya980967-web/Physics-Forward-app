import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, ChildProcess } from 'node:child_process';

import {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  signProtectedAssetToken,
  verifyProtectedAssetToken,
  sanitizePayload,
  loadDatabase
} from '../server/store';
import { convertToolkitUnit, executeToolkitCalculator } from '../src/utils/toolkitEngine';
import { validateCouponServerSide, computeCheckoutQuote } from '../server/commerce';
import { PaymentGatewayAdapter } from '../server/integrations';

interface TestResult {
  category: 'Unit' | 'API/Integration' | 'Security' | 'E2E' | 'Load';
  name: string;
  passed: boolean;
  detail?: string;
}

const results: TestResult[] = [];

async function runCheck(
  category: TestResult['category'],
  name: string,
  fn: () => Promise<void> | void
) {
  try {
    await fn();
    results.push({ category, name, passed: true });
    console.log(`[PASS] [${category}] ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.stack || err.message : String(err);
    results.push({ category, name, passed: false, detail: msg });
    console.error(`[FAIL] [${category}] ${name}: ${msg}`);
  }
}

async function waitForServer(baseUrl: string, timeoutMs = 25000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for server at ${baseUrl}`);
}

async function apiReq(
  baseUrl: string,
  urlPath: string,
  opts: {
    method?: string;
    token?: string;
    body?: unknown;
    rawBody?: string;
    headers?: Record<string, string>;
  } = {}
) {
  const headers: Record<string, string> = {
    ...(opts.headers || {})
  };
  if (opts.token) {
    headers.Authorization = `Bearer ${opts.token}`;
  }
  let payloadBody: string | undefined;
  if (opts.rawBody !== undefined) {
    payloadBody = opts.rawBody;
    if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
  } else if (opts.body !== undefined) {
    payloadBody = JSON.stringify(opts.body);
    if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: opts.method || 'GET',
    headers,
    body: payloadBody
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, json, text };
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

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

async function main() {
  const unitDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfw-unit-'));
  process.env.PFW_DATA_DIR = unitDataDir;
  process.env.SESSION_SECRET = 'step16-unit-test-secret-32chars!!';

  const unitDb = loadDatabase();

  // =========================================================================
  // 1. UNIT TESTS
  // =========================================================================
  await runCheck('Unit', 'Password hashing & scrypt verification', () => {
    const rec = hashPassword('Physics@2026');
    assert.equal(verifyPassword('Physics@2026', rec), true);
    assert.equal(verifyPassword('WrongPass', rec), false);
    assert.equal(verifyPassword('', rec), false);
  });

  await runCheck('Unit', 'Bearer HMAC token signing & tampering rejection', () => {
    const user = unitDb.users[0];
    const token = signToken(user, 60000, 'sess-unit-1');
    const decoded = verifyToken(token);
    assert.ok(decoded);
    assert.equal(decoded!.sub, user.id);
    assert.equal(decoded!.sid, 'sess-unit-1');
    const tampered = `${token.split('.')[0]}.invalid_sig`;
    assert.equal(verifyToken(tampered), null);
    assert.equal(verifyToken(signToken(user, -1000, 'expired')), null);
  });

  await runCheck('Unit', 'Protected asset signed URL scoping & expiration', () => {
    const t = signProtectedAssetToken({ assetId: 'up-123', userId: 'u-1', ttlMs: 60000 });
    assert.ok(verifyProtectedAssetToken(t, 'up-123'));
    assert.equal(verifyProtectedAssetToken(t, 'up-999'), null);
    assert.equal(verifyProtectedAssetToken('bad.token', 'up-123'), null);
  });

  await runCheck('Unit', 'sanitizePayload blocks XSS vectors & prototype pollution', () => {
    const malicious = JSON.parse(
      '{"name":"<b>Test</b><script>alert(1)</script>","link":"javascript:alert(1)","__proto__":{"polluted":"yes"},"nested":{"constructor":{"prototype":{"hacked":true}},"onmouseover":"evil()"}}'
    );
    const cleaned = sanitizePayload(malicious) as Record<string, any>;
    assert.equal(({} as any).polluted, undefined);
    assert.equal(({} as any).hacked, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(cleaned, '__proto__'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(cleaned.nested, 'constructor'), false);
    assert.ok(!String(cleaned.name).includes('<script>'));
    assert.ok(!String(cleaned.link).toLowerCase().includes('javascript:'));
  });

  await runCheck('Unit', 'Toolkit unit conversion (affine Kelvin & multiplicative) + validation', () => {
    const force = convertToolkitUnit(unitDb.toolkitUnitCategories, {
      categoryId: 'force',
      value: 2,
      fromUnitId: 'N',
      toUnitId: 'dyne'
    });
    assert.equal(force.success, true);
    assert.equal(Math.round(force.outputValue || 0), 200000);

    const temp = convertToolkitUnit(unitDb.toolkitUnitCategories, {
      categoryId: 'temperature',
      value: 100,
      fromUnitId: 'C',
      toUnitId: 'K'
    });
    assert.equal(temp.success, true);
    assert.ok(Math.abs((temp.outputValue || 0) - 373.15) < 0.01);

    const invalidTemp = convertToolkitUnit(unitDb.toolkitUnitCategories, {
      categoryId: 'temperature',
      value: -300,
      fromUnitId: 'C',
      toUnitId: 'K'
    });
    assert.equal(invalidTemp.success, false);
  });

  await runCheck('Unit', 'Toolkit calculator executes structured formulas safely', () => {
    const ohm = unitDb.toolkitCalculators.find(c => c.id === 'calc-ohms') || unitDb.toolkitCalculators[0];
    assert.ok(ohm);
    const inputMap: Record<string, { value: number; unit?: string }> = {};
    ohm.inputs.forEach((inp, idx) => {
      inputMap[inp.id] = { value: idx + 2, unit: inp.defaultUnit || inp.defaultUnitId };
    });
    const res = executeToolkitCalculator(ohm, inputMap, unitDb.toolkitUnitCategories);
    assert.equal(res.success, true);
    assert.ok(res.outputs.length > 0);
    assert.ok(Number.isFinite(res.outputs[0].value));
  });

  await runCheck('Unit', 'Commerce server-side coupon validation & checkout quote', () => {
    const student = unitDb.users.find(u => u.role === 'student')!;
    const paidCourse = unitDb.courses.find(c => !c.isFree && (c.price || 0) > 0)!;
    const activeCoupon = unitDb.coupons.find(c => c.active);
    const quote = computeCheckoutQuote(unitDb, {
      user: student,
      course: paidCourse,
      couponCode: activeCoupon?.code
    });
    assert.ok(quote.finalAmount >= 0);
    assert.equal(quote.courseId, paidCourse.id);
    if (activeCoupon) {
      const check = validateCouponServerSide(unitDb, {
        code: activeCoupon.code,
        userId: student.id,
        course: paidCourse,
        subtotal: paidCourse.price || 1000
      });
      assert.equal(typeof check.discountAmount, 'number');
    }
    const fakeCoupon = validateCouponServerSide(unitDb, {
      code: 'NON_EXISTENT_999',
      userId: student.id,
      course: paidCourse,
      subtotal: 1000
    });
    assert.equal(fakeCoupon.valid, false);
  });

  await runCheck('Unit', 'Stripe webhook signature verification enforces 5-minute replay tolerance', () => {
    const prevSecret = process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET;
    const prevKey = process.env.PAYMENT_GATEWAY_KEY_ID;
    const prevKeySec = process.env.PAYMENT_GATEWAY_KEY_SECRET;
    try {
      process.env.PAYMENT_GATEWAY_KEY_ID = 'pk_test_123';
      process.env.PAYMENT_GATEWAY_KEY_SECRET = 'sk_test_123';
      process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET = 'whsec_test_secret_123';

      const payload = JSON.stringify({ event: 'payment_intent.succeeded', orderId: 'ord-test' });
      const freshTs = Math.floor(Date.now() / 1000);
      const freshSig = crypto
        .createHmac('sha256', 'whsec_test_secret_123')
        .update(`${freshTs}.${payload}`)
        .digest('hex');

      const validRes = PaymentGatewayAdapter.verifyWebhookSignature(payload, {
        'stripe-signature': `t=${freshTs},v1=${freshSig}`
      });
      assert.equal(validRes.verified, true);

      const staleTs = freshTs - 600; // 10 minutes old
      const staleSig = crypto
        .createHmac('sha256', 'whsec_test_secret_123')
        .update(`${staleTs}.${payload}`)
        .digest('hex');
      const replayRes = PaymentGatewayAdapter.verifyWebhookSignature(payload, {
        'stripe-signature': `t=${staleTs},v1=${staleSig}`
      });
      assert.equal(replayRes.verified, false);
      assert.ok(replayRes.reason?.includes('tolerance'));
    } finally {
      if (prevSecret === undefined) delete process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET;
      else process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET = prevSecret;
      if (prevKey === undefined) delete process.env.PAYMENT_GATEWAY_KEY_ID;
      else process.env.PAYMENT_GATEWAY_KEY_ID = prevKey;
      if (prevKeySec === undefined) delete process.env.PAYMENT_GATEWAY_KEY_SECRET;
      else process.env.PAYMENT_GATEWAY_KEY_SECRET = prevKeySec;
    }
  });

  // =========================================================================
  // SPAWN ISOLATED TEST SERVER (DEV/TEST MODE + PROD-FLAG CHECK)
  // =========================================================================
  const net = await import('node:net');
  const getFreePort = () =>
    new Promise<number>((resolve, reject) => {
      const srv = net.createServer();
      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address();
        const p = typeof addr === 'object' && addr ? addr.port : 3199;
        srv.close(() => resolve(p));
      });
      srv.on('error', reject);
    });

  const tsxBin = path.join(process.cwd(), 'node_modules', '.bin', 'tsx');
  const testDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfw-srv-'));
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProc = spawn(tsxBin, ['server.ts'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      PFW_DATA_DIR: testDataDir,
      SESSION_SECRET: 'step16-integration-secret-32chars!',
      NODE_ENV: 'development'
    },
    stdio: 'pipe'
  });

  // Spawn production-mode check server briefly on a separate free port
  const prodDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfw-prod-'));
  const prodPort = await getFreePort();
  const prodUrl = `http://127.0.0.1:${prodPort}`;
  const prodProc = spawn(tsxBin, ['server.ts'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(prodPort),
      PFW_DATA_DIR: prodDataDir,
      SESSION_SECRET: 'step16-prod-check-secret-32chars!!',
      NODE_ENV: 'production'
    },
    stdio: 'pipe'
  });

  let loadSummary = { totalRequests: 0, failures: 0, durationMs: 0, reqPerSec: 0, p50Ms: 0, p95Ms: 0 };

  try {
    await Promise.all([waitForServer(baseUrl), waitForServer(prodUrl)]);

    // =========================================================================
    // 2. SECURITY & REGRESSION CHECKS
    // =========================================================================
    await runCheck('Security', 'HTTP Security headers present, X-Powered-By absent, iframe-compatible CSP', async () => {
      const res = await apiReq(baseUrl, '/api/health');
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('x-powered-by'), null);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
      assert.ok(res.headers.get('permissions-policy'));
      assert.ok(res.headers.get('content-security-policy')?.includes("object-src 'none'"));
      assert.equal(res.headers.get('x-frame-options'), null);
    });

    await runCheck('Security', 'Production mode blocks /api/auth/demo-switch (403) & hides devOtpPreview', async () => {
      const demoRes = await apiReq(prodUrl, '/api/auth/demo-switch', {
        method: 'POST',
        body: { role: 'super_admin' }
      });
      assert.equal(demoRes.status, 403);

      const otpRes = await apiReq(prodUrl, '/api/auth/forgot-password', {
        method: 'POST',
        body: { emailOrPhone: 'suman.acharya.980967@outlook.com' }
      });
      assert.equal(otpRes.status, 200);
      assert.equal(otpRes.json.devOtpPreview, undefined);
    });

    // Sign in seeded personas for security & E2E tests
    const superLogin = await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: 'suman.acharya.980967@outlook.com', password: 'physics123' }
    });
    assert.equal(superLogin.status, 200, 'Super admin login should succeed');
    const adminToken = superLogin.json.token as string;

    const teacherLogin = await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: 'subrata.sir@physicsforward.in', password: 'physics123' }
    });
    assert.equal(teacherLogin.status, 200, 'Teacher login should succeed');
    const teacherToken = teacherLogin.json.token as string;
    const teacherUser = teacherLogin.json.user;

    const studentALogin = await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { emailOrPhone: 'rahul.das@physicsforward.in', password: 'physics123' }
    });
    assert.equal(studentALogin.status, 200, 'Student Rahul login should succeed');
    const studentAToken = studentALogin.json.token as string;
    const studentA = studentALogin.json.user;

    // Register Student B (zero paid enrollments initially except default course-10-madhyamik)
    const regB = await apiReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Audit Student B',
        phone: '9800001122',
        email: 'audit.b@physicsforward.in',
        password: 'PasswordB@123'
      }
    });
    assert.equal(regB.status, 200);
    const studentBToken = regB.json.token as string;
    const studentB = regB.json.user;

    await runCheck('Security', 'Login hides demo password hint & rejects oversized passwords', async () => {
      const bad = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { emailOrPhone: 'audit.b@physicsforward.in', password: 'WrongPassword!' }
      });
      assert.equal(bad.status, 401);
      assert.ok(!String(bad.json.error).includes('physics123'));

      const huge = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { emailOrPhone: 'audit.b@physicsforward.in', password: 'A'.repeat(200) }
      });
      assert.equal(huge.status, 400);

      const weakReg = await apiReq(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: { name: 'Weak Reg', phone: '9800009988', email: 'weak.reg@physicsforward.in', password: '' }
      });
      assert.equal(weakReg.status, 400);
    });

    await runCheck('Security', 'Account lockout after 5 wrong passwords & OTP brute-force invalidation', async () => {
      const regLock = await apiReq(baseUrl, '/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Lockout User',
          phone: '9800003344',
          email: 'lockout@physicsforward.in',
          password: 'ValidPass@123'
        }
      });
      assert.equal(regLock.status, 200);
      const oldToken = regLock.json.token as string;

      for (let i = 0; i < 5; i++) {
        const fail = await apiReq(baseUrl, '/api/auth/login', {
          method: 'POST',
          body: { emailOrPhone: 'lockout@physicsforward.in', password: 'BadPassword!' }
        });
        assert.equal(fail.status, 401);
      }
      const lockedRes = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { emailOrPhone: 'lockout@physicsforward.in', password: 'ValidPass@123' }
      });
      assert.equal(lockedRes.status, 429);

      // OTP brute-force + reset revokes prior active sessions
      const forgot = await apiReq(baseUrl, '/api/auth/forgot-password', {
        method: 'POST',
        body: { emailOrPhone: 'lockout@physicsforward.in' }
      });
      assert.equal(forgot.status, 200);
      const validOtp = forgot.json.devOtpPreview;
      assert.ok(validOtp);

      for (let i = 0; i < 4; i++) {
        const wrongOtp = await apiReq(baseUrl, '/api/auth/reset-password', {
          method: 'POST',
          body: { emailOrPhone: 'lockout@physicsforward.in', otpCode: '000000', newPassword: 'NewPass@123' }
        });
        assert.equal(wrongOtp.status, 400);
      }
      const fifthWrongOtp = await apiReq(baseUrl, '/api/auth/reset-password', {
        method: 'POST',
        body: { emailOrPhone: 'lockout@physicsforward.in', otpCode: '000000', newPassword: 'NewPass@123' }
      });
      assert.equal(fifthWrongOtp.status, 429);

      // Issue fresh OTP and reset password -> old session token must be revoked!
      const forgot2 = await apiReq(baseUrl, '/api/auth/forgot-password', {
        method: 'POST',
        body: { emailOrPhone: 'lockout@physicsforward.in' }
      });
      const resetOk = await apiReq(baseUrl, '/api/auth/reset-password', {
        method: 'POST',
        body: {
          emailOrPhone: 'lockout@physicsforward.in',
          otpCode: forgot2.json.devOtpPreview,
          newPassword: 'ResetSuccess@123'
        }
      });
      assert.equal(resetOk.status, 200);

      const oldSessCheck = await apiReq(baseUrl, '/api/auth/me', { token: oldToken });
      assert.equal(oldSessCheck.status, 401);
    });

    await runCheck('Security', 'Unauthenticated /api/teachers returns 401 & sanitizePublicUser strips lockout fields', async () => {
      const unauth = await apiReq(baseUrl, '/api/teachers');
      assert.equal(unauth.status, 401);

      const authed = await apiReq(baseUrl, '/api/teachers', { token: adminToken });
      assert.equal(authed.status, 200);
      assert.ok(Array.isArray(authed.json));
      authed.json.forEach((u: any) => {
        assert.equal(u.failedLoginAttempts, undefined);
        assert.equal(u.lockedUntil, undefined);
        assert.equal(u.password, undefined);
      });
    });

    await runCheck('Security', 'Mass assignment prevented on /api/students/:id/update (no free paid enrollment or role escalation)', async () => {
      const paidCourse = unitDb.courses.find(c => !c.isFree && c.id !== 'course-10-madhyamik')!;
      const beforeCourses = [...(studentB.enrolledCourseIds || [])];
      const exploit = await apiReq(baseUrl, `/api/students/${studentB.id}/update`, {
        method: 'POST',
        token: studentBToken,
        body: {
          name: 'Student B Updated',
          role: 'super_admin',
          permissions: ['security_config', 'refund_orders'],
          enrolledCourseIds: [...beforeCourses, paidCourse.id],
          enrolledProgramIds: ['prog-jee-neet'],
          currentBatchId: 'batch-12-wbchse',
          mfaEnabled: true
        }
      });
      assert.equal(exploit.status, 200);
      assert.equal(exploit.json.name, 'Student B Updated');
      assert.equal(exploit.json.role, 'student');
      assert.equal(exploit.json.enrolledCourseIds.includes(paidCourse.id), false);
      assert.equal(exploit.json.currentBatchId, undefined);
    });

    await runCheck('Security', 'Cross-user IDOR & RBAC privilege boundaries enforced across roles', async () => {
      // Student -> admin overview
      const stAdmin = await apiReq(baseUrl, '/api/admin/overview', { token: studentAToken });
      assert.equal(stAdmin.status, 403);

      // Student B -> Student A progress & exam attempts
      const crossProg = await apiReq(baseUrl, `/api/progress?studentId=${studentA.id}`, { token: studentBToken });
      assert.equal(crossProg.status, 403);
      const crossAttempts = await apiReq(baseUrl, `/api/exam-attempts/${studentA.id}`, { token: studentBToken });
      assert.equal(crossAttempts.status, 403);

      // Create scoped admins to test permission boundaries
      const cmRes = await apiReq(baseUrl, '/api/admins', {
        method: 'POST',
        token: adminToken,
        body: {
          name: 'Content Mgr Audit',
          email: 'cm.audit@physicsforward.in',
          role: 'content_manager',
          password: 'AuditPass@123'
        }
      });
      assert.equal(cmRes.status, 200);
      const cmLogin = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { emailOrPhone: 'cm.audit@physicsforward.in', password: 'AuditPass@123' }
      });
      const cmToken = cmLogin.json.token as string;

      const finRes = await apiReq(baseUrl, '/api/admins', {
        method: 'POST',
        token: adminToken,
        body: {
          name: 'Finance Admin Audit',
          email: 'fin.audit@physicsforward.in',
          role: 'finance_admin',
          password: 'AuditPass@123'
        }
      });
      assert.equal(finRes.status, 200);
      const finLogin = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: { emailOrPhone: 'fin.audit@physicsforward.in', password: 'AuditPass@123' }
      });
      const finToken = finLogin.json.token as string;

      // content_manager -> refund (403)
      const cmRefund = await apiReq(baseUrl, '/api/orders/ord-nonexistent/refund', {
        method: 'POST',
        token: cmToken,
        body: { reason: 'Unauthorized refund test' }
      });
      assert.equal(cmRefund.status, 403);

      // finance_admin -> security_config /api/admins (403)
      const finSec = await apiReq(baseUrl, '/api/admins', { token: finToken });
      assert.equal(finSec.status, 403);
    });

    await runCheck('Security', 'Unpaid/Guest blocked from paid materials, recordings, exams & doubts stay isolated', async () => {
      // Create paid material + paid recording on an un-enrolled course for Student B
      const targetCourse = unitDb.courses.find(c => c.id !== 'course-10-madhyamik' && !c.isFree)!;
      const matSave = await apiReq(baseUrl, '/api/study-materials', {
        method: 'POST',
        token: adminToken,
        body: {
          title: 'Locked Paid PDF',
          titleBn: 'পেইড নোটস',
          subject: 'Physics',
          chapter: 'Electrostatics',
          category: 'notes',
          courseId: targetCourse.id,
          accessRule: 'enrolled',
          published: true
        }
      });
      assert.equal(matSave.status, 200);
      const lockedMat = matSave.json.find((m: any) => m.title === 'Locked Paid PDF');
      assert.ok(lockedMat);

      const guestMat = await apiReq(baseUrl, `/api/materials/${lockedMat.id}/download`);
      assert.equal(guestMat.status, 403);
      const unpaidMat = await apiReq(baseUrl, `/api/materials/${lockedMat.id}/download`, { token: studentBToken });
      assert.equal(unpaidMat.status, 403);

      const recSave = await apiReq(baseUrl, '/api/recorded-classes', {
        method: 'POST',
        token: adminToken,
        body: {
          title: 'Locked Paid Video',
          titleBn: 'পেইড ভিডিও',
          subject: 'Physics',
          chapter: 'Optics',
          courseId: targetCourse.id,
          accessRule: 'enrolled',
          recordingStatus: 'published',
          videoUrl: 'https://example.com/private.mp4'
        }
      });
      assert.equal(recSave.status, 200);
      const lockedRec = recSave.json.find((r: any) => r.title === 'Locked Paid Video');
      assert.ok(lockedRec);

      const guestRec = await apiReq(baseUrl, `/api/content/signed-access?type=recording&id=${lockedRec.id}`);
      assert.equal(guestRec.status, 403);
      const unpaidRec = await apiReq(baseUrl, `/api/content/signed-access?type=recording&id=${lockedRec.id}`, {
        token: studentBToken
      });
      assert.equal(unpaidRec.status, 403);

      // Doubt isolation: Student A posts doubt, Student B posts doubt -> Student B does NOT see Student A's doubt
      await apiReq(baseUrl, '/api/doubts', {
        method: 'POST',
        token: studentAToken,
        body: { questionText: 'Student A secret doubt' }
      });
      const doubtB = await apiReq(baseUrl, '/api/doubts', {
        method: 'POST',
        token: studentBToken,
        body: { questionText: 'Student B own doubt' }
      });
      assert.equal(doubtB.status, 200);
      assert.ok(Array.isArray(doubtB.json.doubts));
      assert.equal(doubtB.json.doubts.some((d: any) => d.questionText === 'Student A secret doubt'), false);
    });

    await runCheck('Security', 'Upload allowlist + magic bytes block SVG/script spoofing & path traversal', async () => {
      const svgSpoof = await apiReq(baseUrl, '/api/uploads', {
        method: 'POST',
        token: adminToken,
        body: {
          fileName: 'xss.png',
          mimeType: 'image/svg+xml',
          dataBase64: Buffer.from('<svg onload="alert(1)"></svg>').toString('base64')
        }
      });
      assert.equal(svgSpoof.status, 400);

      const fakePng = await apiReq(baseUrl, '/api/uploads', {
        method: 'POST',
        token: adminToken,
        body: {
          fileName: 'fake.png',
          mimeType: 'image/png',
          dataBase64: Buffer.from('<script>alert(1)</script>').toString('base64')
        }
      });
      assert.equal(fakePng.status, 400);

      // Valid PNG header bytes
      const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
      const validPng = await apiReq(baseUrl, '/api/uploads', {
        method: 'POST',
        token: adminToken,
        body: {
          fileName: '../evil"quote.png',
          mimeType: 'image/png',
          dataBase64: pngBytes.toString('base64'),
          visibility: 'public'
        }
      });
      assert.equal(validPng.status, 200);
      assert.equal(validPng.json.asset.mimeType, 'image/png');
      assert.ok(!String(validPng.json.asset.name).includes('..'));

      const fetched = await apiReq(baseUrl, `/api/uploads/${validPng.json.asset.id}`);
      assert.equal(fetched.status, 200);
      assert.equal(fetched.headers.get('content-type'), 'image/png');
      assert.equal(fetched.headers.get('x-content-type-options'), 'nosniff');

      const traversal = await apiReq(baseUrl, '/api/uploads/..%2F..%2Fetc%2Fpasswd');
      assert.ok(traversal.status === 400 || traversal.status === 404);
    });

    await runCheck('Security', 'CMS rejects script injection (400) & malformed JSON returns 400', async () => {
      const cmsXss = await apiReq(baseUrl, '/api/admin/cms/pages', {
        method: 'POST',
        token: adminToken,
        body: {
          title: 'XSS Test',
          slug: 'xss-test-page',
          blocks: [{ id: 'b1', type: 'rich_text', title: 'Hi', body: '<img src=x onerror=alert(1)>' }]
        }
      });
      assert.equal(cmsXss.status, 400);

      const badJson = await apiReq(baseUrl, '/api/auth/login', {
        method: 'POST',
        rawBody: '{"emailOrPhone": "broken"'
      });
      assert.equal(badJson.status, 400);
    });

    await runCheck('Security', 'Payment integrity: forged prices ignored, unverified callbacks & webhooks rejected', async () => {
      const targetCourse = unitDb.courses.find(c => c.id !== 'course-10-madhyamik' && !c.isFree && (c.price || 0) > 0)!;
      const checkout = await apiReq(baseUrl, '/api/orders/checkout', {
        method: 'POST',
        token: studentBToken,
        body: {
          courseId: targetCourse.id,
          finalAmount: 1,
          price: 1,
          amount: 1
        }
      });
      assert.equal(checkout.status, 200);
      assert.ok(checkout.json.order.amount >= 100); // Server authoritative, ignored client price=1

      const forgedVerify = await apiReq(baseUrl, '/api/payments/verify', {
        method: 'POST',
        token: studentBToken,
        body: {
          orderId: checkout.json.order.id,
          gatewayOrderId: 'fake_gw_ord',
          gatewayPaymentId: 'fake_pay',
          signature: 'fake_sig'
        }
      });
      assert.ok(forgedVerify.status === 501 || forgedVerify.status === 400);

      const forgedWebhook = await apiReq(baseUrl, '/api/payments/webhook', {
        method: 'POST',
        body: { event: 'payment.captured', orderId: checkout.json.order.id },
        headers: { 'x-webhook-signature': 'forged' }
      });
      assert.ok(forgedWebhook.status === 501 || forgedWebhook.status === 401);

      // Clean up pending order by confirming via authorized super admin in E2E below or keep order ID!
      (studentB as any)._pendingOrderId = checkout.json.order.id;
      (studentB as any)._paidCourseId = targetCourse.id;
    });

    await runCheck('Security', 'Exam timing bounds, invalid answer maps & duplicate session submission rejected', async () => {
      const expiredExamRes = await apiReq(baseUrl, '/api/exams', {
        method: 'POST',
        token: adminToken,
        body: {
          title: 'Closed Window Exam',
          titleBn: 'সময় শেষ পরীক্ষা',
          subject: 'Physics',
          durationMinutes: 30,
          scheduledStart: new Date(Date.now() - 7200000).toISOString(),
          scheduledEnd: new Date(Date.now() - 3600000).toISOString(),
          status: 'active',
          questions: [
            {
              id: 'q-exp-1',
              questionText: 'SI unit of force?',
              questionTextBn: 'বলের এসআই একক কী?',
              type: 'mcq',
              marks: 2,
              options: [
                { id: 'a', text: 'Newton', textBn: 'নিউটন' },
                { id: 'b', text: 'Joule', textBn: 'জুল' }
              ],
              correctOptionId: 'a',
              topic: 'Mechanics'
            }
          ]
        }
      });
      assert.equal(expiredExamRes.status, 200);
      const closedExam = expiredExamRes.json.find((e: any) => e.title === 'Closed Window Exam');
      assert.ok(closedExam);

      const startClosed = await apiReq(baseUrl, `/api/exams/${closedExam.id}/start`, {
        method: 'POST',
        token: studentAToken,
        body: {}
      });
      assert.equal(startClosed.status, 403);
    });

    // =========================================================================
    // 3. E2E LEARNING JOURNEY WORKFLOW
    // =========================================================================
    await runCheck('E2E', 'Complete student journey: payment confirm -> enrollment -> progress -> practice -> exam -> assignment -> notifications -> toolkit -> i18n -> CMS', async () => {
      const orderId = (studentB as any)._pendingOrderId;
      const paidCourseId = (studentB as any)._paidCourseId;

      // Admin confirms payment -> enrollment activates
      const confirmRes = await apiReq(baseUrl, `/api/orders/${orderId}/verify`, {
        method: 'POST',
        token: adminToken,
        body: { transactionId: 'TXN-AUDIT-1001', note: 'Verified bank UTR' }
      });
      assert.equal(confirmRes.status, 200);
      assert.equal(confirmRes.json.enrollment.status, 'active');

      // Student B now accesses course & records lesson progress
      const course = unitDb.courses.find(c => c.id === paidCourseId)!;
      const firstLessonId = course.syllabus?.[0]?.lessons?.[0]?.id || 'les-audit-1';
      const progRes = await apiReq(baseUrl, '/api/progress', {
        method: 'POST',
        token: studentBToken,
        body: {
          courseId: paidCourseId,
          lessonId: firstLessonId,
          action: 'complete',
          completed: true,
          positionSeconds: 180,
          durationWatchedSeconds: 180,
          lessonTitle: 'Audit Lesson 1'
        }
      });
      assert.equal(progRes.status, 200);

      // Practice check
      const pracList = await apiReq(baseUrl, '/api/practice/questions', { token: studentBToken });
      assert.equal(pracList.status, 200);
      if (Array.isArray(pracList.json) && pracList.json.length > 0) {
        const pq = pracList.json[0];
        const chk = await apiReq(baseUrl, '/api/practice/check', {
          method: 'POST',
          token: studentBToken,
          body: {
            questionId: pq.id,
            answer: pq.options?.[0]?.id || pq.correctAnswer || '0',
            mode: 'practice'
          }
        });
        assert.equal(chk.status, 200);
      }

      // Create & take hybrid MCQ + descriptive exam -> teacher evaluate -> publish results
      const examCreate = await apiReq(baseUrl, '/api/exams', {
        method: 'POST',
        token: adminToken,
        body: {
          title: 'Audit Hybrid Exam',
          titleBn: 'অডিট পরীক্ষা',
          subject: 'Physics',
          courseId: paidCourseId,
          durationMinutes: 20,
          status: 'active',
          resultPublicationMode: 'manual',
          questions: [
            {
              id: 'q-aud-mcq',
              questionText: 'Speed of light?',
              questionTextBn: 'আলোর বেগ?',
              type: 'mcq',
              marks: 4,
              options: [
                { id: 'opt1', text: '3e8 m/s', textBn: '3e8 m/s' },
                { id: 'opt2', text: '3e5 m/s', textBn: '3e5 m/s' }
              ],
              correctOptionId: 'opt1',
              topic: 'Optics'
            },
            {
              id: 'q-aud-desc',
              questionText: 'Explain refraction.',
              questionTextBn: 'প্রতিসরণ ব্যাখ্যা করো।',
              type: 'short_answer',
              marks: 6,
              topic: 'Optics'
            }
          ]
        }
      });
      assert.equal(examCreate.status, 200);
      const hybridExam = examCreate.json.find((e: any) => e.title === 'Audit Hybrid Exam');
      assert.ok(hybridExam);

      const startExam = await apiReq(baseUrl, `/api/exams/${hybridExam.id}/start`, {
        method: 'POST',
        token: studentBToken,
        body: {}
      });
      assert.equal(startExam.status, 200);
      const sessId = startExam.json.session.id;

      // Invalid save-state questionId -> 400
      const badSave = await apiReq(baseUrl, `/api/exams/${hybridExam.id}/save-state`, {
        method: 'POST',
        token: studentBToken,
        body: { sessionId: sessId, answers: { unknown_q: 'x' } }
      });
      assert.equal(badSave.status, 400);

      const goodSave = await apiReq(baseUrl, `/api/exams/${hybridExam.id}/save-state`, {
        method: 'POST',
        token: studentBToken,
        body: { sessionId: sessId, answers: { 'q-aud-mcq': 'opt1', 'q-aud-desc': 'Bending of light' } }
      });
      assert.equal(goodSave.status, 200);

      const submitExam = await apiReq(baseUrl, '/api/exams/submit', {
        method: 'POST',
        token: studentBToken,
        body: {
          examId: hybridExam.id,
          sessionId: sessId,
          answers: { 'q-aud-mcq': 'opt1', 'q-aud-desc': 'Bending of light across media.' }
        }
      });
      assert.equal(submitExam.status, 200);
      const attemptId = submitExam.json.attempt.id;

      // Duplicate submit -> 409
      const dupSubmit = await apiReq(baseUrl, '/api/exams/submit', {
        method: 'POST',
        token: studentBToken,
        body: {
          examId: hybridExam.id,
          sessionId: sessId,
          answers: { 'q-aud-mcq': 'opt1' }
        }
      });
      assert.equal(dupSubmit.status, 409);

      // Admin/Teacher evaluate & publish results
      const evalRes = await apiReq(baseUrl, `/api/exams/attempts/${attemptId}/evaluate`, {
        method: 'POST',
        token: adminToken,
        body: {
          grades: { 'q-aud-desc': { marksAwarded: 5, feedback: 'Clear explanation' } },
          finalize: true
        }
      });
      assert.equal(evalRes.status, 200);
      assert.equal(evalRes.json.attempt.score, 9);

      const pubRes = await apiReq(baseUrl, `/api/exams/${hybridExam.id}/publish-results`, {
        method: 'POST',
        token: adminToken,
        body: { publish: true }
      });
      assert.equal(pubRes.status, 200);

      // Assignment submit + grade
      const asgCreate = await apiReq(baseUrl, '/api/assignments', {
        method: 'POST',
        token: adminToken,
        body: {
          title: 'Audit Assignment',
          titleBn: 'অডিট অ্যাসাইনমেন্ট',
          subject: 'Physics',
          courseId: paidCourseId,
          totalMarks: 20,
          submissionType: 'text',
          deadline: new Date(Date.now() + 86400000).toISOString()
        }
      });
      assert.equal(asgCreate.status, 200);
      const auditAsg = asgCreate.json.find((a: any) => a.title === 'Audit Assignment');
      assert.ok(auditAsg);

      const asgSub = await apiReq(baseUrl, '/api/assignments/submit', {
        method: 'POST',
        token: studentBToken,
        body: { assignmentId: auditAsg.id, responseText: 'Derivation of lens maker formula.' }
      });
      assert.equal(asgSub.status, 200);

      // Notifications fetch + mark read
      const notifCenter = await apiReq(baseUrl, '/api/notifications/center', { token: studentBToken });
      assert.equal(notifCenter.status, 200);
      const firstNotif = notifCenter.json.items?.[0];
      if (firstNotif) {
        const markRead = await apiReq(baseUrl, '/api/notifications/mark-read', {
          method: 'POST',
          token: studentBToken,
          body: { notificationId: firstNotif.id, read: true }
        });
        assert.equal(markRead.status, 200);
      }

      // Toolkit calculate & bookmark
      const calcRes = await apiReq(baseUrl, '/api/toolkit/calculate', {
        method: 'POST',
        token: studentBToken,
        body: { calculatorId: 'calc-ohms', inputs: { I: { value: 3 }, R: { value: 4 } } }
      });
      assert.equal(calcRes.status, 200);
      const bmRes = await apiReq(baseUrl, '/api/toolkit/bookmarks/toggle', {
        method: 'POST',
        token: studentBToken,
        body: { itemType: 'formula', itemId: unitDb.toolkitFormulas[0]?.id || 'tf-1' }
      });
      assert.equal(bmRes.status, 200);

      // Bilingual localization bundle & preference switch
      const locBn = await apiReq(baseUrl, '/api/localization/bundle?lang=bn', { token: studentBToken });
      assert.equal(locBn.status, 200);
      const prefRes = await apiReq(baseUrl, '/api/localization/preference', {
        method: 'POST',
        token: studentBToken,
        body: { preferredLanguage: 'en', fallbackLanguage: 'bn' }
      });
      assert.equal(prefRes.status, 200);

      // CMS public, sitemap.xml, robots.txt
      const cmsPub = await apiReq(baseUrl, '/api/cms/public');
      assert.equal(cmsPub.status, 200);
      const sitemap = await apiReq(baseUrl, '/sitemap.xml');
      assert.equal(sitemap.status, 200);
      assert.ok(sitemap.text.includes('<urlset'));
      const robots = await apiReq(baseUrl, '/robots.txt');
      assert.equal(robots.status, 200);
      assert.ok(robots.text.includes('User-agent'));
    });

    // =========================================================================
    // 4. REAL CONCURRENT LOAD & ATOMIC SAVE STRESS BENCHMARK
    // =========================================================================
    await runCheck('Load', 'Concurrent mixed traffic & atomic DB write benchmark (30 workers, 150 requests)', async () => {
      const totalRequests = 150;
      const concurrency = 30;
      const latencies: number[] = [];
      let failures = 0;
      let cursor = 0;

      const tStart = performance.now();
      const worker = async () => {
        while (true) {
          const idx = cursor++;
          if (idx >= totalRequests) break;
          const reqStart = performance.now();
          let status = 500;
          try {
            if (idx % 4 === 0) {
              const r = await apiReq(baseUrl, '/api/cms/public');
              status = r.status;
            } else if (idx % 4 === 1) {
              const r = await apiReq(baseUrl, '/api/courses');
              status = r.status;
            } else if (idx % 4 === 2) {
              const r = await apiReq(baseUrl, '/api/toolkit/calculate', {
                method: 'POST',
                token: studentBToken,
                body: { calculatorId: 'calc-ohms', inputs: { I: { value: 2 + (idx % 5) }, R: { value: 5 } } }
              });
              status = r.status;
            } else {
              // Authenticated write path triggering atomic saveDatabase under concurrency
              const r = await apiReq(baseUrl, '/api/progress', {
                method: 'POST',
                token: studentBToken,
                body: {
                  courseId: (studentB as any)._paidCourseId,
                  lessonId: 'les-load-' + (idx % 5),
                  action: 'heartbeat',
                  positionSeconds: idx
                }
              });
              status = r.status;
            }
          } catch {
            status = 500;
          }
          const elapsed = performance.now() - reqStart;
          latencies.push(elapsed);
          if (status < 200 || status >= 400) failures++;
        }
      };

      await Promise.all(Array.from({ length: concurrency }, () => worker()));
      const durationMs = performance.now() - tStart;
      latencies.sort((a, b) => a - b);
      loadSummary = {
        totalRequests,
        failures,
        durationMs: Number(durationMs.toFixed(1)),
        reqPerSec: Number(((totalRequests / durationMs) * 1000).toFixed(1)),
        p50Ms: Number(percentile(latencies, 50).toFixed(1)),
        p95Ms: Number(percentile(latencies, 95).toFixed(1))
      };
      console.log('LOAD_METRICS=' + JSON.stringify(loadSummary));
      assert.equal(failures, 0, `Expected 0 failed/5xx requests under concurrent load, got ${failures}`);
    });
  } finally {
    await stopChild(serverProc);
    await stopChild(prodProc);
    fs.rmSync(unitDataDir, { recursive: true, force: true });
    fs.rmSync(testDataDir, { recursive: true, force: true });
    fs.rmSync(prodDataDir, { recursive: true, force: true });
  }

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  console.log(`\nSUMMARY: ${passed}/${results.length} checks passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
