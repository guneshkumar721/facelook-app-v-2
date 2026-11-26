import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;

async function testCase(name: string, fn: () => Promise<void>) {
  const start = Date.now();
  try {
    await fn();
    console.log(`  ✓ [PASS] ${name} (${Date.now() - start}ms)`);
    passed++;
  } catch (err: any) {
    console.error(`  ✗ [FAIL] ${name} (${Date.now() - start}ms) - ${err?.message || err}`);
    failed++;
  }
}

async function getUserToken(email: string, password: string): Promise<{ uid: string; token: string } | null> {
  try {
    const app = initializeApp(firebaseConfig, `PaySec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const auth = getAuth(app);
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const token = await cred.user.getIdToken();
    return { uid: cred.user.uid, token };
  } catch {
    return null;
  }
}

async function main() {
  console.log('================================================================');
  console.log('FACELOOK: PAYMENT, PAYOUT & ADMIN SERVER SECURITY TEST SUITE');
  console.log(`Target Server: ${BASE_URL}`);
  console.log('================================================================');

  await testCase('Unauthenticated POST /api/payments/create-intent returns 401', async () => {
    const res = await fetch(`${BASE_URL}/api/payments/create-intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creatorId: 'creator_1', amount: 5 })
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  await testCase('Unauthenticated POST /api/payments/confirm-transaction returns 401', async () => {
    const res = await fetch(`${BASE_URL}/api/payments/confirm-transaction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: 'fl_1', creatorId: 'c1', grossAmount: 5, signature: 'sig', expiresAt: Date.now() + 60000 })
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  await testCase('Unauthenticated POST /api/payouts/request returns 401', async () => {
    const res = await fetch(`${BASE_URL}/api/payouts/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 50, currency: 'USD', payoutMethodType: 'paypal', destinationSummary: 'test@paypal.com' })
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  await testCase('Unauthenticated POST /api/admin/payouts/process returns 401', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/payouts/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payoutId: 'p1', status: 'completed' })
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  await testCase('Unauthenticated POST /api/admin/applications/review returns 401', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/applications/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ applicationId: 'a1', status: 'approved' })
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  await testCase('Unauthenticated POST /api/admin/eligibility-config returns 401', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/eligibility-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: { minFollowers: 0 } })
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  await testCase('Unauthenticated POST /api/admin/moderation/review-report returns 401', async () => {
    const res = await fetch(`${BASE_URL}/api/admin/moderation/review-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportId: 'r1', status: 'resolved' })
    });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  await testCase('Unauthenticated POST /api/ads/ad_1/click returns 401', async () => {
    const res = await fetch(`${BASE_URL}/api/ads/ad_1/click`, { method: 'POST' });
    if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
  });

  await testCase('GET /api/payments/status accurately reports sandboxModeEnabled === false by default', async () => {
    const res = await fetch(`${BASE_URL}/api/payments/status`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: any = await res.json();
    if (data.sandboxModeEnabled !== false) {
      throw new Error(`Expected sandboxModeEnabled=false by default, got ${data.sandboxModeEnabled}`);
    }
  });

  // Authenticate as non-admin Firebase user (alex@facelook.app) if available
  const alex = await getUserToken('alex@facelook.app', 'AlexFacelook2026!');
  if (!alex) {
    console.warn('  ! Skipping authenticated checks: test user alex@facelook.app unavailable');
  } else {
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${alex.token}`
    };

    await testCase('Self-payment attempt (creatorId === sender) is rejected with HTTP 400', async () => {
      const res = await fetch(`${BASE_URL}/api/payments/create-intent`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ creatorId: alex.uid, amount: 10, currency: 'USD', type: 'stars_gift' })
      });
      if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
    });

    await testCase('Non-admin calling /api/admin/* endpoints is rejected with HTTP 403', async () => {
      const endpoints = [
        ['/api/admin/payouts/process', { payoutId: 'p1', status: 'completed' }],
        ['/api/admin/applications/review', { applicationId: 'a1', status: 'approved' }],
        ['/api/admin/eligibility-config', { config: { minFollowers: 1 } }],
        ['/api/admin/moderation/review-report', { reportId: 'r1', status: 'resolved' }],
        ['/api/admin/moderation/review-appeal', { appealId: 'ap1', decision: 'approved' }]
      ] as const;

      for (const [ep, payload] of endpoints) {
        const res = await fetch(`${BASE_URL}${ep}`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        });
        if (res.status !== 403) {
          throw new Error(`${ep} returned HTTP ${res.status} instead of 403`);
        }
      }
    });

    await testCase('Tampered HMAC signature on /api/payments/verify-checkout returns HTTP 403', async () => {
      const res = await fetch(`${BASE_URL}/api/payments/verify-checkout`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          orderId: 'fl_tampered_1',
          creatorId: 'other_creator_uid',
          grossAmount: 10,
          netAmount: 9.5,
          currency: 'USD',
          expiresAt: Date.now() + 60000,
          signature: '0000deadbeef'
        })
      });
      if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
    });

    await testCase('Unconfigured live gateway rejects /api/payments/create-intent when sandbox disabled (HTTP 503)', async () => {
      const statusRes = await fetch(`${BASE_URL}/api/payments/status`);
      const statusData: any = await statusRes.json();
      if (!statusData.liveGatewaysConfigured && !statusData.sandboxModeEnabled) {
        const res = await fetch(`${BASE_URL}/api/payments/create-intent`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ creatorId: 'other_creator_uid', amount: 10, currency: 'USD', type: 'stars_gift' })
        });
        if (res.status !== 503) throw new Error(`Expected 503, got ${res.status}`);
      }
    });
  }

  console.log('================================================================');
  console.log(`PAYMENT SECURITY SUITE SUMMARY: Total=${passed + failed} | Passed=${passed} | Failed=${failed}`);
  console.log('================================================================');
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Unhandled payment security suite error:', err);
  process.exit(1);
});
