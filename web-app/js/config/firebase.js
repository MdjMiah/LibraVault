/**
 * LibraVault — Firebase configuration (OPTIONAL backend).
 *
 * ════════════════════════════════════════════════════════════════════
 *  HOW TO GO LIVE WITH FIREBASE (step by step)
 * ════════════════════════════════════════════════════════════════════
 *  Until you paste a real config below, LibraVault runs in DEMO MODE:
 *  all data (users, products, blog posts, donations, settings) lives
 *  in this browser's localStorage with seeded demo content, and the
 *  demo logins shown on the /login page work. Nothing is sent anywhere.
 *
 *  To switch to a real backend:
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
 *     Sign-in method → enable "Email/Password".
 *  5. Enable Firestore: Build → Firestore Database → Create database →
 *     Production mode → pick a region close to your users.
 *  6. Set Firestore rules (Firestore → Rules). A sensible starting point:
 *
 *       rules_version = '2';
 *       service cloud.firestore {
 *         match /databases/{database}/documents {
 *           function isAdmin() {
 *             return request.auth != null &&
 *               get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
 *           }
 *           // Public catalogue / blog / site settings: anyone may read,
 *           // only admins may write.
 *           match /products/{id} { allow read: if true; allow write: if isAdmin(); }
 *           match /posts/{id}    { allow read: if true; allow write: if isAdmin(); }
 *           match /plans/{id}    { allow read: if true; allow write: if isAdmin(); }
 *           match /subscriptions/{id} {
 *             allow read: if request.auth != null &&
 *               (resource.data.userId == request.auth.uid || isAdmin());
 *             allow create, update: if request.auth != null;
 *             allow delete: if isAdmin();
 *           }
 *           match /settings/{id} { allow read: if true; allow write: if isAdmin(); }
 *           // A user may read/update their own profile; admins manage all.
 *           // NOTE: tighten the self-update rule before launch so users
 *           // cannot promote their own role/proUntil fields.
 *           match /users/{id} {
 *             allow read: if request.auth != null && (request.auth.uid == id || isAdmin());
 *             allow create: if request.auth != null && request.auth.uid == id;
 *             allow update: if request.auth != null && (request.auth.uid == id || isAdmin());
 *             allow delete: if isAdmin();
 *           }
 *           // Donations: anyone may add one (after paying), only admins read.
 *           match /donations/{id} {
 *             allow create: if true;
 *             allow read, update, delete: if isAdmin();
 *           }
 *           // Payment ledger written by the checkout (attempt → success/
 *           // dismissed/failed). Client-written = convenience record only,
 *           // NOT proof of payment; verify live payments server-side.
 *           match /transactions/{id} {
 *             allow create, update: if true;
 *             allow read, delete: if isAdmin();
 *           }
 *         }
 *       }
 *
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
 *       settings   — single doc with id "site" holding site settings
 *                    (siteName, safeMode, adultFilter, announcement,
 *                     donationAmounts, proMonthly, proYearly, currency,
 *                     razorpayMode 'demo'|'test'|'live',
 *                     razorpayTestKeyId, razorpayLiveKeyId,
 *                     paymentMethods {upi,card,netbanking,wallet,emi},
 *                     trialDays, proBenefits {noCountdown, adFree})
 *  8. First admin: sign up on the site with your own email (the first
 *     account created while the users collection is empty becomes
 *     'admin'), or create the account then set its role to 'admin'
 *     manually in Firestore → users → your doc.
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
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: ''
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
