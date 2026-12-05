# Security Summary

**Reviewed Files**: 81
**Issues Resolved**: 12

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unauthenticated Staff Data Exposure | `server.ts` | 4998 | `GET /api/teachers` had no authentication check and `sanitizePublicUser` did not strip `failedLoginAttempts` or `lockedUntil`, exposing staff emails, phones, and lockout metadata publicly. | High | Fixed | Protected `GET /api/teachers` with `requireAdminOrTeacher` and updated `sanitizePublicUser` to strip lockout and internal security fields. |
| Mass Assignment & Privilege Escalation | `server.ts` | 5169 | Self-service updates on `/api/students/:id/update` and admin CRUD endpoints spread untrusted request bodies onto stored records, letting students inject `enrolledCourseIds`, `role`, or `permissions`. | Critical | Fixed | Replaced body spreading with an explicit self-service field whitelist for students and stripped immutable/privilege fields across all entity save handlers. |
| Production Demo Credential & Switch Bypass | `server.ts` | 3393 | `/api/auth/demo-switch` remained callable regardless of `NODE_ENV`, `/api/auth/register` defaulted blank passwords to a demo string, and frontend login/registration forms embedded demo credentials unconditionally. | Critical | Fixed | Disabled `/api/auth/demo-switch` (`403`) in production, enforced 6–128 character passwords on registration, generated random secrets when staff passwords are omitted, and gated demo hints behind `import.meta.env.DEV`. |
| OTP Brute Force & Stale Session Retention | `server.ts` | 3679 | Password-reset OTP verification did not throttle repeated wrong guesses or invalidate prior active user sessions after a password change. | High | Fixed | Added per-account OTP failure tracking (invalidating the challenge after 5 failed tries with `429`) and revoked all existing `db.sessions` entries on password reset. |
| Unsafe File Upload & Spoofed Content Types | `server.ts` | 8500 | Uploads used an extension denylist without inspecting file contents, letting SVG/HTML scripts disguised with an image extension pass validation. | High | Fixed | Switched to a strict allowlist of safe formats, verified leading magic bytes against the claimed extension, normalized filenames, confined disk paths, and enforced canonical MIME headers. |
| Prototype Pollution & Deep Payload Exhaustion | `server/store.ts` | 390 | Recursive payload sanitization copied all own keys including `__proto__`, `constructor`, and `prototype` without a recursion depth guard. | High | Fixed | Blocked dangerous prototype-chain keys in `sanitizePayload` and added a depth cap (`40`) alongside malformed-JSON (`400`) and payload-size (`413`) handlers. |
| Cross-Student Doubt Disclosure | `server.ts` | 11770 | `POST /api/doubts` accepted a client-supplied `studentId` and returned unfiltered doubt records across students. | Medium | Fixed | Bound `studentId` strictly to `req.authUser.id`, capped question length (`4000`), and filtered returned doubts to the authenticated student. |
| Closed-Window Exam Start & Answer Tampering | `server.ts` | 10370 | Non-staff exam starts did not enforce `scheduledStart`/`scheduledEnd` bounds and `save-state` did not strictly validate answer maps. | High | Fixed | Enforced server-side `scheduledStart`/`scheduledEnd` window checks on `/api/exams/:id/start` and validated answer keys and sizes on `save-state` and `submit`. |
| Stripe Webhook Replay Window | `server/integrations.ts` | 76 | Stripe HMAC signatures were verified without checking whether the `t=<timestamp>` header fell within a recent replay tolerance window. | High | Fixed | Enforced a 300-second maximum timestamp drift on Stripe webhook verification, rejecting older signatures even when cryptographically valid. |
| Missing Security Headers & SHA-1 Cache ETag | `server.ts` | 303 | Responses exposed `X-Powered-By`, lacked global `X-Content-Type-Options`/`CSP`/`Referrer-Policy`/`Permissions-Policy` headers, and CMS cache ETags used SHA-1 (`server/cms.ts:1384`). | Medium | Fixed | Disabled `X-Powered-By`, added iFrame-compatible security headers on all responses, and upgraded CMS ETag hashing to SHA-256. |
| Atomic Database Save Race & Transitive Updates | `server/store.ts` | 232 | Concurrent writes reused a single `.tmp` filename causing occasional `ENOENT` rename errors under load; `express` was pinned to an older 4.x release. | Medium | Fixed | Used unique per-write temporary filenames (`pid` + sequence) before atomic rename, cleaned transient memory buckets, and updated `express` to `4.22.1`. |
| Production Bundle & Sourcemap Exposure + Seed Lockout | `server.ts` | 18075 | Production static middleware served `dist/` where `server.cjs` and `.map` bundles lived, while fresh production seed left demo passwords active and lacked explicit `ALLOWED_ORIGINS` CORS checks. | High | Fixed | Removed server `--sourcemap` from build, blocked `/server.cjs`, `*.cjs`, `*.map`, `/.env*`, and `/data/*` with `404` before static serving, enforced `ALLOWED_ORIGINS` CORS, and supported `INITIAL_ADMIN_EMAIL`/`INITIAL_ADMIN_PASSWORD` with random hashes on non-admin seed accounts in production. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Passwords & Sessions | `server/store.ts` | Stores salted `scrypt` password hashes separately from public user objects and issues HMAC-SHA256 bearer tokens tied to active server-side session records. |
| Role & Object Authorization | `server.ts` | Enforces `requireAuth`, granular admin permissions, teacher scope matching, and student enrollment/ownership checks on every protected route. |
| Payment Integrity | `server/commerce.ts` | Computes course prices, taxes, coupons, and final amounts exclusively on the server and keeps paid enrollments inactive until verified payment confirmation. |
| CMS XSS Prevention | `server/cms.ts` | Validates component block schemas, sanitizes rich text, rejects `<script>` / event-handler payloads (`400`), and restricts external redirect destinations. |
| Protected Media Delivery | `server.ts` | Issues short-lived HMAC-signed download tokens scoped to the requesting user and asset ID for private course PDFs, recordings, and diagrams. |
| Audit Trail Integrity | `server.ts` | Appends structured audit records (actor, role, action, target ID, details, timestamp) exclusively through backend handlers with read-only admin access. |

## PoC Verification

### Unauthenticated Teacher & Account Metadata Exposure

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Authentication Check & Excess Account Metadata |
| Impact | High |
| Affected File | `server.ts:4998` |
| Test Scenario | `GET /api/teachers` sent without an `Authorization: Bearer ...` header |

#### How It Was Fixed
Added `requireAdminOrTeacher` middleware to `GET /api/teachers` and updated `sanitizePublicUser` in `server.ts` to omit `failedLoginAttempts`, `lockedUntil`, and credential hashes.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `GET /api/teachers` (`server.ts:4998`) without a bearer token | `req.authUser` remains `undefined` |
| 2 | `requireAdminOrTeacher` checks authentication before entering the route handler | Request is rejected with HTTP `401` |
| 3 | Authenticated call as Super Admin passes `requireAdminOrTeacher` and maps rows through `sanitizePublicUser` | Returns array without `password`, `failedLoginAttempts`, or `lockedUntil` |

#### Conclusion
**Fix Verified** - Unauthenticated callers are blocked at the route boundary and authenticated responses strip internal lockout fields.

---

### Student Self-Update Mass Assignment to Paid Courses & Admin Role

#### Summary
| Field | Value |
|---|---|
| Issue Type | Mass Assignment / Privilege Escalation |
| Impact | Critical |
| Affected File | `server.ts:5169` |
| Test Scenario | `POST /api/students/:id/update` with `{"role":"super_admin","permissions":["refund_orders"],"enrolledCourseIds":["paid-course-id"],"name":"Student B Updated"}` |

#### How It Was Fixed
Replaced unrestricted object assignment with an explicit whitelist for student self-updates (`name`, `phone`, `school`, `city`, `dob`, `avatar`, `boardId`, `classId`, `mediumId`, language preferences), restricting `enrolledCourseIds`, `currentBatchId`, and account status updates strictly to admins with `student_database` permission.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated student sends `POST /api/students/<own-id>/update` (`server.ts:5169`) | Ownership check passes, `isAuthorizedAdmin` evaluates to `false` |
| 2 | Whitelist block (`server.ts:5183-5198`) reads only safe profile attributes (`name` updated) | Sensitive keys (`role`, `permissions`, `enrolledCourseIds`) are ignored |
| 3 | Response returns updated user record | `role` remains `'student'` and paid course is not added to `enrolledCourseIds` |

#### Conclusion
**Fix Verified** - Students can update personal profile fields without escalating privileges or bypassing paid enrollment.

---

### Production Demo Mode Bypass & Default Password Registration

#### Summary
| Field | Value |
|---|---|
| Issue Type | Environment Privilege Bypass & Weak Default Credentials |
| Impact | Critical |
| Affected File | `server.ts:3393`, `server.ts:3437` |
| Test Scenario | `POST /api/auth/demo-switch` (`{"role":"super_admin"}`) under `NODE_ENV=production` and `POST /api/auth/register` with empty password `""` |

#### How It Was Fixed
Blocked `/api/auth/demo-switch` and omitted `devOtpPreview` whenever `NODE_ENV === 'production'`, enforced explicit 6–128 character passwords on `/api/auth/register`, generated random temporary secrets when staff accounts omit an initial password, and gated frontend demo autofill behind `import.meta.env.DEV`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/auth/demo-switch` arrives in a `NODE_ENV=production` process (`server.ts:3393`) | Environment guard triggers immediately and returns HTTP `403` |
| 2 | `POST /api/auth/register` receives `password: ""` (`server.ts:3443`) | Length validation (`6..128`) rejects the payload with HTTP `400` |
| 3 | Production frontend build (`npm run build`) inspects `src/components/auth/AuthModal.tsx` | Vite dead-code eliminates `import.meta.env.DEV` branches from `dist/assets/` |

#### Conclusion
**Fix Verified** - Production deployments neither expose demo role switching nor assign predictable fallback passwords.

---

### OTP Brute-Force & Pre-Reset Session Persistence

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Brute-Force Throttle & Missing Session Revocation |
| Impact | High |
| Affected File | `server.ts:3679` |
| Test Scenario | Five consecutive `POST /api/auth/reset-password` calls with wrong `otpCode: "000000"`, followed by valid OTP reset and reuse of prior bearer token |

#### How It Was Fixed
Tracked failed OTP verification attempts per account in `otpStore` (deleting the challenge after 5 wrong tries and returning `429`) and removed all existing sessions for `user.id` from `db.sessions` upon successful password reset.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Attempts 1–4 submit `otpCode: "000000"` (`server.ts:3679`) | Counter increments and returns HTTP `400` |
| 2 | Attempt 5 triggers the failure cap | OTP challenge is invalidated and handler returns HTTP `429` |
| 3 | Valid reset succeeds and filters out `db.sessions` for `user.id`; old token calls `GET /api/auth/me` | Session middleware finds no active session and returns HTTP `401` |

#### Conclusion
**Fix Verified** - OTP guessing is throttled and invalidated, and all previously issued sessions are revoked after password reset.

---

### Spoofed Script Upload & Path Traversal

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unrestricted File Upload & Path Traversal |
| Impact | High |
| Affected File | `server.ts:8500` |
| Test Scenario | `POST /api/uploads` with SVG-as-PNG payload, `<script>` text-as-PNG payload, and `GET /api/uploads/..%2F..%2Fetc%2Fpasswd` |

#### How It Was Fixed
Replaced extension blocklisting with an allowlist (`ALLOWED_UPLOAD_TYPES`), verified binary file headers (`verifyUploadMagicBytes`), stripped traversal characters from filenames, confined disk paths under `UPLOAD_DIR`, and served files with `X-Content-Type-Options: nosniff`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Upload with `mimeType: "image/svg+xml"` and `fileName: "xss.png"` enters `server.ts:8500` | MIME validation rejects `svg`/`xml` with HTTP `400` |
| 2 | Upload with `mimeType: "image/png"` and `<script>alert(1)</script>` bytes reaches `server.ts:8554` | `verifyUploadMagicBytes` detects missing PNG signature and rejects with HTTP `400` |
| 3 | Traversal attempt `/api/uploads/..%2F..%2Fetc%2Fpasswd` reaches download handler (`server.ts:8740`) | Lookup & `resolveSafeUploadPath` confinement rejects with HTTP `404`/`400` |

#### Conclusion
**Fix Verified** - Disguised scripts, SVG XSS payloads, and filesystem traversal paths are blocked before disk write or read.

---

### Prototype Pollution via JSON Body

#### Summary
| Field | Value |
|---|---|
| Issue Type | Prototype Pollution |
| Impact | High |
| Affected File | `server/store.ts:390` |
| Test Scenario | JSON payload containing `{"__proto__":{"polluted":"yes"},"nested":{"constructor":{"prototype":{"hacked":true}}}}` |

#### How It Was Fixed
Added `BLOCKED_OBJECT_KEYS` (`__proto__`, `constructor`, `prototype`) and a recursion depth limit (`40`) to `sanitizePayload` (`server/store.ts:388-401`), invoked globally in `server.ts:326`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Parsed JSON object enters `sanitizePayload` (`server/store.ts:390`) | Traverses own enumerable keys recursively up to depth `40` |
| 2 | Encounters `__proto__` and `constructor` (`server/store.ts:401`) | `BLOCKED_OBJECT_KEYS.has(k)` skips copying them onto the clean object |
| 3 | Inspect `({}).polluted`, `({}).hacked`, and `Object.hasOwn(cleaned, '__proto__')` | All evaluate to `undefined` / `false` |

#### Conclusion
**Fix Verified** - Prototype-chain keys are discarded during payload sanitization without mutating `Object.prototype`.

---

### Stripe Webhook Replay Beyond Tolerance Window

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Timestamp Replay Protection |
| Impact | High |
| Affected File | `server/integrations.ts:76` |
| Test Scenario | Valid HMAC-SHA256 `stripe-signature` header whose `t=` Unix timestamp is 600 seconds old |

#### How It Was Fixed
Added timestamp parsing and a 300-second (`Math.abs(now - ts) > 300`) check inside `PaymentGatewayAdapter.verifyWebhookSignature` (`server/integrations.ts:133-142`) before accepting signed Stripe webhook events.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `verifyWebhookSignature` receives `stripe-signature: t=<now-600>,v1=<valid_hmac>` | Parses timestamp `t` and signature `v1` |
| 2 | Checks `Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300` (`server/integrations.ts:140`) | Drift (600s) exceeds 300s tolerance |
| 3 | Verification result returned | `{ verified: false, reason: 'Stripe webhook timestamp outside allowed 5-minute tolerance window.' }` |

#### Conclusion
**Fix Verified** - Captured Stripe webhook payloads cannot be replayed after 5 minutes even with an authentic signature.

---

### Closed-Window Exam Access

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Exam Schedule Enforcement |
| Impact | High |
| Affected File | `server.ts:10370` |
| Test Scenario | Student calls `POST /api/exams/:id/start` on an active exam whose `scheduledEnd` timestamp is in the past |

#### How It Was Fixed
Enforced `scheduledStart` and `scheduledEnd` bounds on `/api/exams/:id/start` (`server.ts:10384-10395`) for all non-staff callers, alongside exam status, enrollment eligibility, and `maxAttempts` enforcement.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Student sends `POST /api/exams/:id/start` (`server.ts:10370`) | Exam record is loaded and `isStaff` evaluates to `false` |
| 2 | Server compares `Date.now()` against `Date.parse(exam.scheduledEnd)` (`server.ts:10391`) | Current time is past `scheduledEnd` |
| 3 | Handler exits before creating an `ExamSession` | Returns HTTP `403` (`This exam window has already closed.`) |

#### Conclusion
**Fix Verified** - Students cannot start or obtain exam questions outside the server-configured exam schedule window.

---

### Production Static Bundle Protection & Admin Bootstrap Lockout

#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Build Artifact Exposure & Default Seed Credential Risk |
| Impact | High |
| Affected File | `package.json:8`, `server.ts:18075`, `server/store.ts:840` |
| Test Scenario | `GET /server.cjs`, `GET /server.cjs.map`, `GET /.env`, `GET /data/database.json`, and `POST /api/auth/login` with legacy demo credentials under `NODE_ENV=production` |

#### How It Was Fixed
Removed `--sourcemap` from the `esbuild` production step in `package.json`, inserted a strict pre-static guard in `server.ts` returning HTTP `404` for `/server.cjs`, `*.cjs`, `*.map`, `/.env*`, and `/data/*`, enforced explicit `ALLOWED_ORIGINS` cross-origin validation, and updated `createSeedDatabase` in `server/store.ts` to apply `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` while assigning random CSPRNG hashes to seeded demo accounts in production.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Production HTTP requests target `/server.cjs`, `/.env`, or `/data/database.json` | Pre-static middleware (`server.ts:18075`) intercepts before `express.static(distPath)` and returns `404` |
| 2 | Production DB initializes with `NODE_ENV=production` and `INITIAL_ADMIN_PASSWORD` | `createSeedDatabase` (`server/store.ts:840`) hashes the configured admin secret and locks non-admin demo accounts with random bytes |
| 3 | Attempted login using `physics123` on a seeded account reaches `/api/auth/login` | Password verification fails and returns HTTP `401` |

#### Conclusion
**Fix Verified** - Compiled server code, source maps, environment dotfiles, and development seed credentials are inaccessible in production deployments.

