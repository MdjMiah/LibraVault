/**
 * LibraVault — Firebase configuration (OPTIONAL backend).
 *
 * ════════════════════════════════════════════════════════════════════
 *  HOW TO GO LIVE WITH FIREBASE (step by step)
 * ════════════════════════════════════════════════════════════════════
 *  The real web config for project "ebookmela-91093" is filled in
 *  below. The site only goes fully live once the Firebase Console
 *  steps below are done (Auth providers + Firestore + rules +
 *  authorized domains). Until then — or if Firebase is unreachable —
 *  dataService automatically falls back to DEMO MODE: all data lives
 *  in this browser's localStorage with seeded demo content, the demo
 *  logins shown on the /login page work, and nothing breaks.
 *  dataService exports `connectionState` / `getConnectionState()`
 *  with the exact reason + what to enable when in fallback.
 *
 *  Firebase Console checklist for this project:
 *
 *  1. Go to https://console.firebase.google.com and create a project
 *     (e.g. "libravault"). Google Analytics is optional.
 *  2. In the project, click the "</>" (Web) icon to register a web app
 *     (e.g. nickname "LibraVault Web"). You do NOT need Firebase Hosting.
 *  3. Firebase shows a `firebaseConfig` object. Copy its values into
 *     FIREBASE_CONFIG below — apiKey, authDomain, projectId,
 *     storageBucket, messagingSenderId and appId, exactly as shown.
 *     (These web keys are not secret passwords; access is controlled by
 *     the Firestore/Auth rules in step 6.)
 *  4. Enable Authentication: Build → Authentication → Get started →
 *     Sign-in method → enable BOTH "Email/Password" and "Google"
 *     (pick a support email for Google). Then Authentication →
 *     Settings → Authorized domains → add: ebookmela.co.in,
 *     www.ebookmela.co.in and libravault.pages.dev
 *     (localhost / *.firebaseapp.com are already there by default).
 *  5. Enable Firestore: Build → Firestore Database → Create database →
 *     Production mode → pick a region close to your users.
 *  6. Set Firestore rules (Firestore → Rules). A sensible starting point:
 *
 *       rules_version = '2';
 *       service cloud.firestore {
 *         match /databases/{database}/documents {
 *           function isAdmin() {
 *             return request.auth != null &&
 *               exists(/databases/$(database)/documents/users/$(request.auth.uid)) &&
 *               get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
 *           }
 *           // First-admin bootstrap marker: anyone may read it; the very
 *           // first signed-in account creates it (claiming admin), after
 *           // that only an admin may change it.
 *           match /meta/bootstrap {
 *             allow read: if true;
 *             allow create: if request.auth != null &&
 *               request.resource.data.adminUid == request.auth.uid;
 *             allow update, delete: if isAdmin();
 *           }
 *           // Public catalogue / blog / plans / site settings / activity
 *           // (leaderboard): anyone may read, only admins may write
 *           // (activity rows: the owner writes their own).
 *           match /products/{id} { allow read: if true; allow write: if isAdmin(); }
 *           match /posts/{id}    { allow read: if true; allow write: if isAdmin(); }
 *           match /plans/{id}    { allow read: if true; allow write: if isAdmin(); }
 *           match /settings/{id} { allow read: if true; allow write: if isAdmin(); }
 *           match /activity/{id} {
 *             allow read: if true;
 *             allow create, update: if request.auth != null &&
 *               request.resource.data.userId == request.auth.uid;
 *             allow delete: if isAdmin();
 *           }
 *           // Coupons are read at checkout (even by guests); redeeming
 *           // may only bump usedCount by exactly 1.
 *           match /coupons/{id} {
 *             allow read: if true;
 *             allow create, delete: if isAdmin();
 *             allow update: if isAdmin() ||
 *               (request.resource.data.diff(resource.data).affectedKeys().hasOnly(['usedCount']) &&
 *                request.resource.data.usedCount == resource.data.usedCount + 1);
 *           }
 *           match /subscriptions/{id} {
 *             allow read: if request.auth != null &&
 *               (resource.data.userId == request.auth.uid || isAdmin());
 *             allow create: if request.auth != null &&
 *               request.resource.data.userId == request.auth.uid;
 *             allow update: if request.auth != null &&
 *               (resource.data.userId == request.auth.uid || isAdmin());
 *             allow delete: if isAdmin();
 *           }
 *           // A user may read/update their own profile; only admins may
 *           // list users. Self-signup is role 'user' — except the
 *           // bootstrap claimant, who may create themselves as 'admin'.
 *           // Self-updates cannot change role/proUntil (no self-promotion;
 *           // referral/trial Pro grants therefore need an admin or a
 *           // Cloud Function in live mode).
 *           match /users/{id} {
 *             allow get: if request.auth != null && (request.auth.uid == id || isAdmin());
 *             allow list: if isAdmin();
 *             allow create: if request.auth != null && request.auth.uid == id &&
 *               (request.resource.data.role == 'user' ||
 *                (request.resource.data.role == 'admin' &&
 *                 get(/databases/$(database)/documents/meta/bootstrap).data.adminUid == request.auth.uid));
 *             allow update: if isAdmin() ||
 *               (request.auth != null && request.auth.uid == id &&
 *                request.resource.data.role == resource.data.role &&
 *                request.resource.data.proUntil == resource.data.proUntil);
 *             allow delete: if isAdmin();
 *           }
 *           // Donations: anyone may add one (after paying), only admins read.
 *           match /donations/{id} {
 *             allow create: if true;
 *             allow read, update, delete: if isAdmin();
 *           }
 *           // Referrals: the new account creates its own row; both sides
 *           // and admins may read it.
 *           match /referrals/{id} {
 *             allow read: if request.auth != null &&
 *               (resource.data.referrerId == request.auth.uid ||
 *                resource.data.referredUserId == request.auth.uid || isAdmin());
 *             allow create: if request.auth != null &&
 *               request.resource.data.referredUserId == request.auth.uid;
 *             allow update, delete: if isAdmin();
 *           }
 *           // Payment ledger written by the checkout (attempt → success/
 *           // dismissed/failed). Client-written = convenience record only,
 *           // NOT proof of payment; verify live payments server-side.
 *           match /transactions/{id} {
 *             allow create, update: if true;
 *             allow read, delete: if isAdmin();
 *           }
 *           match /{document=**} { allow read, write: if false; }
 *         }
 *       } *
 *  7. Collections used by js/services/dataService.js (created
 *     automatically on first write — you do not need to pre-create them):
 *       users      — one doc per account, doc id = Firebase Auth uid
 *                    { name, email, role: 'admin'|'user'|'pro',
 *                      proUntil, createdAt, lastLoginAt }
 *       products   — shop items { title, desc, price, mrp, category,
 *                      gradient, features[] }
 *       posts      — blog posts { slug, title, excerpt, body, date,
 *                      tag, gradient }
 *       donations  — { name, amount, date, message, email?, paymentId? }
 *       plans      — Pro plans { name, price, currency, durationDays,
 *                      interval, benefits[], active, popular }
 *       subscriptions — { userId, email, planId, planName, amount,
 *                      currency, status, mode, paymentId, startedAt,
 *                      expiresAt, createdAt }
 *       transactions — payment ledger { type: 'pro'|'donation'|'product'|
 *                      'payment', amount, currency, mode, status,
 *                      paymentId, email, date }
 *       coupons    — { code, type, value, active, expiresAt,
 *                      usageLimit, usedCount, createdAt }
 *       referrals  — { referrerId, referredUserId, code, bonusDays,
 *                      status, createdAt }
 *       activity   — daily streak/leaderboard rows, id act_<uid>_<date>
 *       meta       — single doc "bootstrap" { adminClaimed, adminUid,
 *                      claimedAt } marking the first-admin claim
 *       settings   — single doc with id "site" holding site settings
 *                    (siteName, safeMode, adultFilter, announcement,
 *                     donationAmounts, proMonthly, proYearly, currency,
 *                     razorpayMode 'demo'|'test'|'live',
 *                     razorpayTestKeyId, razorpayLiveKeyId,
 *                     paymentMethods {upi,card,netbanking,wallet,emi},
 *                     trialDays, proBenefits {noCountdown, adFree})
 *  8. First admin: after steps 4–6, sign up on the site with your own
 *     email FIRST (before anyone else). The first account claims
 *     meta/bootstrap and becomes 'admin' automatically, and the default
 *     products/posts/plans/settings are seeded. Every later signup is
 *     a normal 'user'. (Manual alternative: Firestore → users → your
 *     doc → set role to 'admin'.)
 *  9. Payments (Admin → Settings, full control): choose Razorpay mode
 *     demo/test/live, paste the matching Key ID (rzp_test_… for test,
 *     rzp_live_… for live), toggle payment methods (UPI/card/
 *     netbanking/wallet/EMI) and currency. Until a key is set for the
 *     chosen mode, checkout runs as a demo modal and no money moves.
 *     ⚠ The Razorpay SECRET key must NEVER go in frontend code or
 *     settings. Live payments need a server that creates the order and
 *     verifies the payment signature — browser checkout alone is not
 *     proof of payment.
 *
 *  If the Firebase SDK fails to load (offline, blocked CDN, bad config),
 *  dataService falls back to demo mode automatically so the site keeps
 *  working instead of breaking.
 * ════════════════════════════════════════════════════════════════════
 */

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDPuFQVV5w1ZGNHzR5ZMOUbvAwBJgwcvus',
  authDomain: 'ebookmela-91093.firebaseapp.com',
  projectId: 'ebookmela-91093',
  storageBucket: 'ebookmela-91093.firebasestorage.app',
  messagingSenderId: '388755087075',
  appId: '1:388755087075:web:7564599dfaedc6128defd6',
  measurementId: 'G-7NFF04CMKD'
};

/** True only when every required config value has been pasted in. */
export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
    FIREBASE_CONFIG.authDomain &&
    FIREBASE_CONFIG.projectId &&
    FIREBASE_CONFIG.appId
  );
}
