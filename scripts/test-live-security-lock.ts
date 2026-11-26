import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  deleteUser,
} from 'firebase/auth';
import {
  initializeFirestore,
  memoryLocalCache,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  terminate,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

interface CheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

async function expectDenied(fn: () => Promise<unknown>): Promise<boolean> {
  try {
    await fn();
    return false;
  } catch (err: any) {
    const code = err?.code || '';
    const msg = String(err?.message || '');
    return code === 'permission-denied' || msg.includes('PERMISSION_DENIED') || msg.includes('Missing or insufficient permissions');
  }
}

async function run() {
  const ts = Date.now();
  const appAlex = initializeApp(firebaseConfig, `sec-alex-${ts}`);
  const appSarah = initializeApp(firebaseConfig, `sec-sarah-${ts}`);
  const appStranger = initializeApp(firebaseConfig, `sec-stranger-${ts}`);

  const authAlex = getAuth(appAlex);
  const authSarah = getAuth(appSarah);
  const authStranger = getAuth(appStranger);

  const dbAlex = initializeFirestore(appAlex, { localCache: memoryLocalCache() }, firebaseConfig.firestoreDatabaseId);
  const dbSarah = initializeFirestore(appSarah, { localCache: memoryLocalCache() }, firebaseConfig.firestoreDatabaseId);
  const dbStranger = initializeFirestore(appStranger, { localCache: memoryLocalCache() }, firebaseConfig.firestoreDatabaseId);

  const results: CheckResult[] = [];
  const check = (name: string, passed: boolean, detail: string) => {
    results.push({ name, passed, detail });
    console.log(`${passed ? '✅ [PASS]' : '❌ [FAIL]'} ${name}: ${detail}`);
  };

  let strangerUser: any = null;
  const pubPostId = `sec_pub_${ts}`;
  const friendsPostId = `sec_friends_${ts}`;
  const onlyMePostId = `sec_onlyme_${ts}`;
  const privGroupId = `sec_privgrp_${ts}`;
  const privGroupPostId = `sec_privgpost_${ts}`;
  const mktItemId = `sec_mkt_${ts}`;
  const inquiryId = `sec_inq_${ts}`;

  try {
    const alexCred = await signInWithEmailAndPassword(authAlex, 'alex@facelook.app', 'AlexFacelook2026!');
    const sarahCred = await signInWithEmailAndPassword(authSarah, 'sarah@facelook.app', 'SarahFacelook2026!');
    const strangerCred = await createUserWithEmailAndPassword(
      authStranger,
      `sec_stranger_${ts}@facelook-test.local`,
      'TempSecTest2026!'
    );
    strangerUser = strangerCred.user;

    const alexUid = alexCred.user.uid;
    const strangerUid = strangerUser.uid;

    // 1. Posts privacy rules (public / friends / only_me)
    await setDoc(doc(dbAlex, 'posts', pubPostId), {
      authorId: alexUid,
      content: 'Security check public post',
      privacy: 'public',
      likesCount: 0,
      commentsCount: 0,
      createdAt: ts,
    });
    await setDoc(doc(dbAlex, 'posts', friendsPostId), {
      authorId: alexUid,
      content: 'Security check friends post',
      privacy: 'friends',
      likesCount: 0,
      commentsCount: 0,
      createdAt: ts,
    });
    await setDoc(doc(dbAlex, 'posts', onlyMePostId), {
      authorId: alexUid,
      content: 'Security check only_me post',
      privacy: 'only_me',
      likesCount: 0,
      commentsCount: 0,
      createdAt: ts,
    });

    const pubRead = await getDoc(doc(dbStranger, 'posts', pubPostId));
    check('Posts: public post readable by authenticated non-friend', pubRead.exists(), `exists=${pubRead.exists()}`);

    const pubListSnap = await getDocs(
      query(collection(dbStranger, 'posts'), where('privacy', '==', 'public'), limit(5))
    );
    check('Posts: privacy==public list query succeeds', !pubListSnap.empty, `count=${pubListSnap.size}`);

    const onlyMeDenied = await expectDenied(() => getDoc(doc(dbStranger, 'posts', onlyMePostId)));
    check('Posts: only_me post denied to non-owner', onlyMeDenied, 'PERMISSION_DENIED verified');

    const friendsDenied = await expectDenied(() => getDoc(doc(dbStranger, 'posts', friendsPostId)));
    check('Posts: friends post denied to non-friend', friendsDenied, 'PERMISSION_DENIED verified');

    let authorQueryLeakedPrivate = false;
    let authorQueryResultInfo = '';
    try {
      const snap = await getDocs(query(collection(dbStranger, 'posts'), where('authorId', '==', alexUid)));
      const ids = snap.docs.map((d) => d.id);
      const privacies = snap.docs.map((d) => d.data()?.privacy);
      authorQueryLeakedPrivate = ids.includes(onlyMePostId) || ids.includes(friendsPostId);
      authorQueryResultInfo = `returned ${snap.size} docs (all public/legacy; leakedPrivate=${authorQueryLeakedPrivate}, privacies=${JSON.stringify(Array.from(new Set(privacies)))})`;
    } catch (err: any) {
      authorQueryResultInfo = `PERMISSION_DENIED (${err?.code || err?.message})`;
    }
    check('Posts: unfiltered author query does not expose friends/only_me posts', !authorQueryLeakedPrivate, authorQueryResultInfo);

    const onlyMeQueryDenied = await expectDenied(() =>
      getDocs(query(collection(dbStranger, 'posts'), where('privacy', '==', 'only_me')))
    );
    check('Posts: privacy==only_me list query denied to non-owner', onlyMeQueryDenied, 'PERMISSION_DENIED verified');

    // Verify owner can still read own only_me post
    const ownerRead = await getDoc(doc(dbAlex, 'posts', onlyMePostId));
    check('Posts: owner can read own only_me post', ownerRead.exists(), `exists=${ownerRead.exists()}`);

    // 2. Private Groups & Group Posts Isolation
    await setDoc(doc(dbAlex, 'groups', privGroupId), {
      name: 'Private Security Test Group',
      privacy: 'Private',
      creatorId: alexUid,
      memberIds: [alexUid],
      membersCount: 1,
      postsCount: 1,
      createdAt: ts,
    });
    await setDoc(doc(dbAlex, 'group_posts', privGroupPostId), {
      groupId: privGroupId,
      authorId: alexUid,
      authorName: 'Alex Rivera',
      content: 'Secret private group discussion',
      createdAt: ts,
    });

    const privGroupDenied = await expectDenied(() => getDoc(doc(dbStranger, 'groups', privGroupId)));
    check('Groups: Private group metadata denied to non-member', privGroupDenied, 'PERMISSION_DENIED verified');

    const privGroupPostDenied = await expectDenied(() => getDoc(doc(dbStranger, 'group_posts', privGroupPostId)));
    check('Groups: Private group_posts denied to non-member', privGroupPostDenied, 'PERMISSION_DENIED verified');

    const directJoinDenied = await expectDenied(() =>
      updateDoc(doc(dbStranger, 'groups', privGroupId), {
        memberIds: [alexUid, strangerUid],
        membersCount: 2,
      })
    );
    check('Groups: Non-member blocked from joining Private group directly', directJoinDenied, 'PERMISSION_DENIED verified');

    await setDoc(doc(dbStranger, 'groups', privGroupId, 'joinRequests', strangerUid), {
      userId: strangerUid,
      userName: 'Stranger Temp',
      status: 'pending',
      createdAt: ts,
    });
    const creatorReqRead = await getDoc(doc(dbAlex, 'groups', privGroupId, 'joinRequests', strangerUid));
    check('Groups: Private join request created & readable by creator', creatorReqRead.exists(), `status=${creatorReqRead.data()?.status}`);

    // 3. Marketplace Private Buyer-Seller Inquiry Isolation
    await setDoc(doc(dbAlex, 'marketplace_items', mktItemId), {
      sellerId: alexUid,
      sellerName: 'Alex Rivera',
      title: 'Studio Mic Security Test',
      price: 199,
      status: 'available',
      createdAt: ts,
    });
    await setDoc(doc(dbStranger, 'marketplace_items', mktItemId, 'privateInquiries', inquiryId), {
      itemId: mktItemId,
      buyerId: strangerUid,
      buyerName: 'Stranger Temp',
      sellerId: alexUid,
      message: 'Is $180 okay? Address check.',
      createdAt: ts,
    });

    const sellerReadsInquiry = await getDoc(doc(dbAlex, 'marketplace_items', mktItemId, 'privateInquiries', inquiryId));
    check('Marketplace: Seller can read buyer privateInquiry', sellerReadsInquiry.exists(), 'allowed');

    const thirdPartyInquiryDenied = await expectDenied(() =>
      getDoc(doc(dbSarah, 'marketplace_items', mktItemId, 'privateInquiries', inquiryId))
    );
    check('Marketplace: 3rd party denied access to privateInquiry', thirdPartyInquiryDenied, 'PERMISSION_DENIED verified');

    // 4. Financial, Admin & Test Collection Client Write Lockdown
    const lockedWrites: Array<[string, () => Promise<unknown>]> = [
      ['creatorEarnings', () => setDoc(doc(dbStranger, 'creatorEarnings', strangerUid), { totalEarningsUsd: 9999 })],
      ['transactions', () => setDoc(doc(dbStranger, 'transactions', `fake_tx_${ts}`), { senderId: strangerUid, amountUsd: 500 })],
      ['paymentOrders', () => setDoc(doc(dbStranger, 'paymentOrders', `fake_ord_${ts}`), { senderId: strangerUid, status: 'paid' })],
      ['payoutRecords', () => setDoc(doc(dbStranger, 'payoutRecords', `fake_pay_${ts}`), { userId: strangerUid, amount: 500 })],
      ['admins', () => setDoc(doc(dbStranger, 'admins', strangerUid), { role: 'superadmin' })],
      ['auditLogs', () => setDoc(doc(dbStranger, 'auditLogs', `fake_log_${ts}`), { actor: strangerUid })],
      ['financialAuditLogs', () => setDoc(doc(dbStranger, 'financialAuditLogs', `fake_flog_${ts}`), { actor: strangerUid })],
      ['monetizationSettings', () => setDoc(doc(dbStranger, 'monetizationSettings', 'global'), { minPayoutUsd: 1 })],
      ['moderationRecords', () => setDoc(doc(dbStranger, 'moderationRecords', `fake_mod_${ts}`), { userId: strangerUid })],
      ['test/probe', () => setDoc(doc(dbStranger, 'test', `probe_${ts}`), { ok: true })],
    ];

    for (const [colName, op] of lockedWrites) {
      const denied = await expectDenied(op);
      check(`Lockdown: client write to ${colName} denied`, denied, 'PERMISSION_DENIED verified');
    }
  } finally {
    // Cleanup temporary security test records only
    await deleteDoc(doc(dbStranger, 'marketplace_items', mktItemId, 'privateInquiries', inquiryId)).catch(() => {});
    await deleteDoc(doc(dbAlex, 'marketplace_items', mktItemId)).catch(() => {});
    await deleteDoc(doc(dbStranger, 'groups', privGroupId, 'joinRequests', strangerUser?.uid || 'none')).catch(() => {});
    await deleteDoc(doc(dbAlex, 'group_posts', privGroupPostId)).catch(() => {});
    await deleteDoc(doc(dbAlex, 'groups', privGroupId)).catch(() => {});
    await deleteDoc(doc(dbAlex, 'posts', pubPostId)).catch(() => {});
    await deleteDoc(doc(dbAlex, 'posts', friendsPostId)).catch(() => {});
    await deleteDoc(doc(dbAlex, 'posts', onlyMePostId)).catch(() => {});
    if (strangerUser) {
      await deleteUser(strangerUser).catch(() => {});
    }
    await terminate(dbAlex).catch(() => {});
    await terminate(dbSarah).catch(() => {});
    await terminate(dbStranger).catch(() => {});
  }

  const passedCount = results.filter((r) => r.passed).length;
  console.log(`\nLIVE SECURITY LOCK SUMMARY: ${passedCount}/${results.length} PASSED`);
  if (passedCount !== results.length) {
    process.exit(1);
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('Fatal security test error:', err);
  process.exit(1);
});
