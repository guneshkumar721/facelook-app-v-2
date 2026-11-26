import { 
  initializeTestEnvironment, 
  assertFails, 
  assertSucceeds, 
  RulesTestEnvironment 
} from '@firebase/rules-unit-testing';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  deleteDoc 
} from 'firebase/firestore';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rulesPath = path.resolve(__dirname, '../firestore.rules');
if (!fs.existsSync(rulesPath)) {
  console.error(`FATAL: firestore.rules not found at ${rulesPath}`);
  process.exit(1);
}
const rules = fs.readFileSync(rulesPath, 'utf8');

const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const [host, portStr] = emulatorHost.split(':');
const port = parseInt(portStr || '8080', 10);

const PROJECT_ID = 'demo-round85-emulator-test';

let testEnv: RulesTestEnvironment;
let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => Promise<void>) {
  const start = Date.now();
  try {
    await fn();
    const duration = Date.now() - start;
    console.log(`  ✓ [PASS] ${name} (${duration}ms)`);
    passed++;
  } catch (err: any) {
    const duration = Date.now() - start;
    console.error(`  ✗ [FAIL] ${name} (${duration}ms) - ${err.message}`);
    failed++;
  }
}

async function main() {
  console.log('================================================================');
  console.log('FACELOOK ROUND 85/91: FIRESTORE EMULATOR RUNTIME SECURITY SUITE');
  console.log(`Target Emulator Host: ${host}:${port}`);
  console.log(`Project ID: ${PROJECT_ID}`);
  console.log('================================================================');

  try {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host,
        port
      }
    });
  } catch (e: any) {
    console.error('FATAL: Could not initialize rules test environment:', e?.message || e);
    process.exit(1);
  }

  const aliceUid = 'alice_user_123';
  const bobUid = 'bob_user_456';
  const eveUid = 'eve_attacker_789';

  const aliceDb = testEnv.authenticatedContext(aliceUid).firestore();
  const bobDb = testEnv.authenticatedContext(bobUid).firestore();
  const eveDb = testEnv.authenticatedContext(eveUid).firestore();
  const unauthDb = testEnv.unauthenticatedContext().firestore();

  console.log('\n--- 1. User Profiles & Authorization ---');
  await runTest('Alice can create and update her own user profile', async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, 'users', aliceUid), {
        id: aliceUid,
        name: 'Alice Cooper',
        email: 'alice@example.com',
        bio: 'Hello world'
      })
    );
  });

  await runTest('Unauthenticated user is DENIED reading Alice profile', async () => {
    await assertFails(getDoc(doc(unauthDb, 'users', aliceUid)));
  });

  await runTest('Authenticated user Bob can read Alice profile', async () => {
    await assertSucceeds(getDoc(doc(bobDb, 'users', aliceUid)));
  });

  await runTest('Eve cannot overwrite Alice user profile or escalate admin role', async () => {
    await assertFails(
      setDoc(doc(eveDb, 'users', aliceUid), {
        id: aliceUid,
        name: 'Hacked by Eve'
      })
    );
    await assertFails(
      setDoc(doc(eveDb, 'users', eveUid), {
        id: eveUid,
        name: 'Eve',
        isAdmin: true
      })
    );
  });

  console.log('\n--- 2. Social Posts, Stories, Reels & Privacy Enforcement ---');
  const postId = 'alice_post_1';
  const friendsPostId = 'alice_friends_post_1';
  const privatePostId = 'alice_onlyme_post_1';

  await runTest('Alice can publish a public post with authorId matching her UID', async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, 'posts', postId), {
        id: postId,
        authorId: aliceUid,
        authorName: 'Alice',
        content: 'Sunny day today!',
        privacy: 'public'
      })
    );
  });

  await runTest('Alice and Bob establish friendship edge; private/friends/public posts enforced', async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, 'users', aliceUid, 'friends', bobUid), {
        id: bobUid,
        name: 'Bob'
      })
    );
    await assertSucceeds(
      setDoc(doc(aliceDb, 'posts', friendsPostId), {
        id: friendsPostId,
        authorId: aliceUid,
        authorName: 'Alice',
        content: 'Friends-only update!',
        privacy: 'friends'
      })
    );
    await assertSucceeds(
      setDoc(doc(aliceDb, 'posts', privatePostId), {
        id: privatePostId,
        authorId: aliceUid,
        authorName: 'Alice',
        content: 'Top secret note',
        privacy: 'only_me'
      })
    );

    // Bob (verified friend) CAN read friends-only post, CANNOT read only_me post
    await assertSucceeds(getDoc(doc(bobDb, 'posts', friendsPostId)));
    await assertFails(getDoc(doc(bobDb, 'posts', privatePostId)));

    // Eve (stranger) CANNOT read friends-only or only_me posts
    await assertFails(getDoc(doc(eveDb, 'posts', friendsPostId)));
    await assertFails(getDoc(doc(eveDb, 'posts', privatePostId)));

    // Unauthenticated user CANNOT read even public post
    await assertFails(getDoc(doc(unauthDb, 'posts', postId)));
  });

  await runTest('Stories and Reels enforce friends and only_me privacy', async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, 'stories', 'st_friends_1'), {
        id: 'st_friends_1',
        authorId: aliceUid,
        authorName: 'Alice',
        text: 'Friend story',
        privacy: 'friends'
      })
    );
    await assertSucceeds(getDoc(doc(bobDb, 'stories', 'st_friends_1')));
    await assertFails(getDoc(doc(eveDb, 'stories', 'st_friends_1')));

    await assertSucceeds(
      setDoc(doc(aliceDb, 'reels', 'reel_private_1'), {
        id: 'reel_private_1',
        authorId: aliceUid,
        authorName: 'Alice',
        caption: 'Private draft reel',
        privacy: 'only_me'
      })
    );
    await assertSucceeds(getDoc(doc(aliceDb, 'reels', 'reel_private_1')));
    await assertFails(getDoc(doc(eveDb, 'reels', 'reel_private_1')));
  });

  await runTest('Eve cannot publish a post spoofing Alice authorId', async () => {
    await assertFails(
      setDoc(doc(eveDb, 'posts', 'spoofed_post_2'), {
        id: 'spoofed_post_2',
        authorId: aliceUid, // spoofing!
        authorName: 'Alice',
        content: 'Fake post',
        privacy: 'public'
      })
    );
  });

  await runTest('Eve cannot delete Alice post', async () => {
    await assertFails(deleteDoc(doc(eveDb, 'posts', postId)));
  });

  await runTest('Bob can like Alice post with his own userId', async () => {
    await assertSucceeds(
      setDoc(doc(bobDb, 'posts', postId, 'likes', bobUid), {
        userId: bobUid,
        reactionType: 'like'
      })
    );
  });

  await runTest('Eve cannot like Alice post using Bob userId', async () => {
    await assertFails(
      setDoc(doc(eveDb, 'posts', postId, 'likes', bobUid), {
        userId: bobUid,
        reactionType: 'like'
      })
    );
  });

  await runTest('Bob can add a comment on Alice post', async () => {
    await assertSucceeds(
      setDoc(doc(bobDb, 'posts', postId, 'comments', 'comment_bob_1'), {
        id: 'comment_bob_1',
        postId: postId,
        authorId: bobUid,
        authorName: 'Bob',
        text: 'Nice picture!'
      })
    );
  });

  await runTest('Eve cannot delete Bob comment on Alice post', async () => {
    await assertFails(deleteDoc(doc(eveDb, 'posts', postId, 'comments', 'comment_bob_1')));
  });

  await runTest('Alice can delete her own post', async () => {
    await assertSucceeds(deleteDoc(doc(aliceDb, 'posts', postId)));
  });

  console.log('\n--- 3. Friend System Permissions ---');
  await runTest('Alice can send a friend request to Bob', async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, 'users', bobUid, 'friendRequests', aliceUid), {
        senderId: aliceUid,
        senderName: 'Alice',
        status: 'pending'
      })
    );
  });

  await runTest('Eve cannot tamper with Alice friend request to Bob', async () => {
    await assertFails(
      setDoc(doc(eveDb, 'users', bobUid, 'friendRequests', aliceUid), {
        senderId: aliceUid,
        senderName: 'Eve Tamper',
        status: 'accepted'
      })
    );
  });

  await runTest('Bob can read his own incoming friend requests', async () => {
    await assertSucceeds(getDoc(doc(bobDb, 'users', bobUid, 'friendRequests', aliceUid)));
  });

  await runTest('Alice or Bob can cancel/remove the friend request', async () => {
    await assertSucceeds(deleteDoc(doc(aliceDb, 'users', bobUid, 'friendRequests', aliceUid)));
  });

  console.log('\n--- 4. Messenger Conversation & Message Security Suite ---');
  const convId = 'conv_alice_bob';

  await runTest('Alice can create a conversation with Bob including both UIDs in participantIds', async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, 'conversations', convId), {
        id: convId,
        participantIds: [aliceUid, bobUid],
        lastMessage: 'Hey Bob!',
        lastSenderId: aliceUid
      })
    );
  });

  await runTest('Alice and Bob can read their private conversation', async () => {
    await assertSucceeds(getDoc(doc(aliceDb, 'conversations', convId)));
    await assertSucceeds(getDoc(doc(bobDb, 'conversations', convId)));
  });

  await runTest('Eve (outsider) is DENIED read access to Alice and Bob conversation', async () => {
    await assertFails(getDoc(doc(eveDb, 'conversations', convId)));
  });

  await runTest('Unauthenticated user is DENIED read access to conversation', async () => {
    await assertFails(getDoc(doc(unauthDb, 'conversations', convId)));
  });

  // Participant sending & reading
  const aliceMsgId = 'msg_alice_1';
  await runTest('Alice can send a message inside the conversation', async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, 'conversations', convId, 'messages', aliceMsgId), {
        id: aliceMsgId,
        conversationId: convId,
        senderId: aliceUid,
        text: 'Hello Bob!'
      })
    );
  });

  await runTest('Bob can read Alice message inside the conversation', async () => {
    await assertSucceeds(getDoc(doc(bobDb, 'conversations', convId, 'messages', aliceMsgId)));
  });

  const bobMsgId = 'msg_bob_1';
  await runTest('Bob can send a reply message inside the conversation', async () => {
    await assertSucceeds(
      setDoc(doc(bobDb, 'conversations', convId, 'messages', bobMsgId), {
        id: bobMsgId,
        conversationId: convId,
        senderId: bobUid,
        text: 'Hey Alice, received!'
      })
    );
  });

  // Outsider restrictions
  await runTest('Eve (outsider) is DENIED reading messages in Alice and Bob conversation', async () => {
    await assertFails(getDoc(doc(eveDb, 'conversations', convId, 'messages', aliceMsgId)));
  });

  await runTest('Eve is DENIED sending a message inside Alice and Bob conversation', async () => {
    await assertFails(
      setDoc(doc(eveDb, 'conversations', convId, 'messages', 'msg_eve_hack'), {
        id: 'msg_eve_hack',
        conversationId: convId,
        senderId: eveUid,
        text: 'I hacked into this room!'
      })
    );
  });

  // Cross-user edit/delete restrictions
  await runTest('Bob (other participant) is DENIED editing Alice message', async () => {
    await assertFails(
      updateDoc(doc(bobDb, 'conversations', convId, 'messages', aliceMsgId), {
        text: 'Alice message modified by Bob'
      })
    );
  });

  await runTest('Bob (other participant) is DENIED deleting Alice message', async () => {
    await assertFails(deleteDoc(doc(bobDb, 'conversations', convId, 'messages', aliceMsgId)));
  });

  await runTest('Alice can edit her own message', async () => {
    await assertSucceeds(
      updateDoc(doc(aliceDb, 'conversations', convId, 'messages', aliceMsgId), {
        text: 'Hello Bob! (edited by Alice)'
      })
    );
  });

  // Unauthenticated user restrictions
  await runTest('Unauthenticated user is DENIED reading messages', async () => {
    await assertFails(getDoc(doc(unauthDb, 'conversations', convId, 'messages', aliceMsgId)));
  });

  await runTest('Unauthenticated user is DENIED sending messages', async () => {
    await assertFails(
      setDoc(doc(unauthDb, 'conversations', convId, 'messages', 'msg_unauth'), {
        id: 'msg_unauth',
        conversationId: convId,
        senderId: 'anon',
        text: 'Spam from unauth'
      })
    );
  });

  // NEGATIVE TEST: Missing / non-existent conversation
  const missingConvId = 'non_existent_conversation_999';
  await runTest('NEGATIVE: Sending message to missing conversation is DENIED', async () => {
    await assertFails(
      setDoc(doc(aliceDb, 'conversations', missingConvId, 'messages', 'msg_missing'), {
        id: 'msg_missing',
        conversationId: missingConvId,
        senderId: aliceUid,
        text: 'Ghost message'
      })
    );
  });

  await runTest('NEGATIVE: Reading messages from missing conversation is DENIED', async () => {
    await assertFails(getDoc(doc(aliceDb, 'conversations', missingConvId, 'messages', 'msg_missing')));
  });

  // NEGATIVE TEST: Invalid / empty participant list
  const invalidConvId = 'conv_invalid_participants';
  await runTest('Setup conversation with empty participant list', async () => {
    // Note: Creating conversation with empty participant list is denied by rules (creator must be in participantIds)
    await assertFails(
      setDoc(doc(aliceDb, 'conversations', invalidConvId), {
        id: invalidConvId,
        participantIds: [],
        lastMessage: 'Invalid room'
      })
    );
  });

  const excludedConvId = 'conv_excluded_user';
  await runTest('Setup conversation excluding Eve', async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, 'conversations', excludedConvId), {
        id: excludedConvId,
        participantIds: [aliceUid], // Eve is not in participants
        lastMessage: 'Solo room'
      })
    );
  });

  await runTest('NEGATIVE: User excluded from participant list is DENIED sending message', async () => {
    await assertFails(
      setDoc(doc(eveDb, 'conversations', excludedConvId, 'messages', 'msg_eve_excluded'), {
        id: 'msg_eve_excluded',
        conversationId: excludedConvId,
        senderId: eveUid,
        text: 'Unauthorized payload'
      })
    );
  });

  // NEGATIVE TEST: Forged senderId
  await runTest('NEGATIVE: Alice cannot send message spoofing Bob as senderId', async () => {
    await assertFails(
      setDoc(doc(aliceDb, 'conversations', convId, 'messages', 'msg_forged_sender'), {
        id: 'msg_forged_sender',
        conversationId: convId,
        senderId: bobUid, // Alice spoofing Bob's UID!
        text: 'Forged sender'
      })
    );
  });

  await runTest('Deleting conversations is blocked to preserve thread audit history', async () => {
    await assertFails(deleteDoc(doc(aliceDb, 'conversations', convId)));
  });

  console.log('\n--- 5. Private Groups & Marketplace Inquiries ---');
  await runTest('Private group denies non-member reads, direct self-join, and posts; allows joinRequest', async () => {
    const privGrpId = 'grp_private_1';
    await assertSucceeds(
      setDoc(doc(aliceDb, 'groups', privGrpId), {
        id: privGrpId,
        name: 'Secret Builders',
        privacy: 'Private',
        creatorId: aliceUid,
        membersCount: 1,
        memberIds: [aliceUid]
      })
    );
    await assertSucceeds(
      setDoc(doc(aliceDb, 'groups', privGrpId, 'posts', 'gp_1'), {
        id: 'gp_1',
        groupId: privGrpId,
        authorId: aliceUid,
        content: 'Private discussion'
      })
    );
    await assertFails(getDoc(doc(eveDb, 'groups', privGrpId)));
    await assertFails(getDoc(doc(eveDb, 'groups', privGrpId, 'posts', 'gp_1')));
    await assertFails(
      updateDoc(doc(eveDb, 'groups', privGrpId), {
        memberIds: [aliceUid, eveUid],
        membersCount: 2
      })
    );
    await assertSucceeds(
      setDoc(doc(bobDb, 'groups', privGrpId, 'joinRequests', bobUid), {
        id: bobUid,
        groupId: privGrpId,
        userId: bobUid,
        userName: 'Bob',
        status: 'pending'
      })
    );
  });

  await runTest('Marketplace privateInquiries are isolated strictly to buyer and seller', async () => {
    const mktId = 'mkt_lock_1';
    await assertSucceeds(
      setDoc(doc(aliceDb, 'marketplace_items', mktId), {
        id: mktId,
        title: 'Studio Camera',
        price: 1200,
        sellerId: aliceUid,
        sellerName: 'Alice'
      })
    );
    await assertSucceeds(
      setDoc(doc(bobDb, 'marketplace_items', mktId, 'privateInquiries', 'inq_1'), {
        id: 'inq_1',
        itemId: mktId,
        buyerId: bobUid,
        sellerId: aliceUid,
        message: 'Would you take $1100?'
      })
    );
    await assertSucceeds(getDoc(doc(aliceDb, 'marketplace_items', mktId, 'privateInquiries', 'inq_1')));
    await assertSucceeds(getDoc(doc(bobDb, 'marketplace_items', mktId, 'privateInquiries', 'inq_1')));
    await assertFails(getDoc(doc(eveDb, 'marketplace_items', mktId, 'privateInquiries', 'inq_1')));
  });

  console.log('\n--- 6. Financial Ledger, Admin & Ads Lockdown ---');
  await runTest('Alice can read and configure her own payout method', async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, 'payoutMethods', aliceUid), {
        id: aliceUid,
        userId: aliceUid,
        type: 'paypal',
        beneficiaryName: 'Alice Cooper',
        accountEmailOrNumber: 'alice@paypal.com'
      })
    );
    await assertSucceeds(getDoc(doc(aliceDb, 'payoutMethods', aliceUid)));
  });

  await runTest('Eve cannot read Alice payout method', async () => {
    await assertFails(getDoc(doc(eveDb, 'payoutMethods', aliceUid)));
  });

  await runTest('Clients are DENIED direct writes to financial/admin collections', async () => {
    await assertFails(setDoc(doc(aliceDb, 'creatorEarnings', aliceUid), { userId: aliceUid, currentBalance: 999999 }));
    await assertFails(setDoc(doc(aliceDb, 'transactions', 'tx_forged'), { creatorId: aliceUid, netAmount: 5000 }));
    await assertFails(setDoc(doc(aliceDb, 'payoutRecords', 'pay_forged'), { userId: aliceUid, amount: 500, status: 'completed' }));
    await assertFails(setDoc(doc(aliceDb, 'paymentOrders', 'ord_forged'), { senderId: aliceUid, status: 'settled' }));
    await assertFails(setDoc(doc(aliceDb, 'financialAuditLogs', 'fa_forged'), { action: 'fake' }));
    await assertFails(setDoc(doc(eveDb, 'admins', eveUid), { uid: eveUid }));
    await assertFails(setDoc(doc(eveDb, 'auditLogs', 'audit_forged'), { action: 'fake' }));
    await assertFails(setDoc(doc(eveDb, 'monetizationSettings', 'eligibilityConfig'), { minimumPayoutThresholdUSD: 0 }));
    await assertFails(setDoc(doc(aliceDb, 'test', 'probe'), { ok: true }));
  });

  await runTest('Non-advertiser Eve is DENIED tampering with Alex ad_campaigns clicks or spend', async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb, 'ad_campaigns', 'ad_1'), {
        id: 'ad_1',
        advertiserId: aliceUid,
        budget: 100,
        spent: 0,
        clicks: 0
      })
    );
    await assertFails(updateDoc(doc(eveDb, 'ad_campaigns', 'ad_1'), { clicks: 999, spent: 999 }));
  });

  console.log('\n================================================================');
  console.log(`EMULATOR TEST SUMMARY: Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  console.log('================================================================');

  await testEnv.clearFirestore();
  await testEnv.cleanup();

  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('All Firestore Emulator rules runtime tests PASSED successfully!\n');
    process.exit(0);
  }
}

main().catch(async (err) => {
  console.error('Unhandled emulator test error:', err);
  if (testEnv) {
    await testEnv.cleanup();
  }
  process.exit(1);
});
